import bcrypt from 'bcryptjs';
import { Router } from 'express';
import { v4 as uuidv4 } from 'uuid';
import { z } from 'zod';
import { getDb } from '../db/database.js';
import { authenticate, logAudit, signToken, type AuthedRequest } from '../middleware/auth.js';

const router = Router();

const registerSchema = z.object({
  email: z.string().email(),
  phone: z.string().min(8).max(20).optional(),
  password: z.string().min(8),
  fullName: z.string().min(2).max(100),
  role: z.enum(['passenger', 'guardian']).default('passenger'),
  preferredLanguage: z.enum(['en', 'ta']).default('en'),
  privacyAccepted: z.literal(true),
});

router.post('/register', (req, res) => {
  const parsed = registerSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid registration data', details: parsed.error.flatten() });
    return;
  }

  const { email, phone, password, fullName, role, preferredLanguage } = parsed.data;
  const db = getDb();

  const existing = db.prepare('SELECT id FROM users WHERE email = ? OR (phone IS NOT NULL AND phone = ?)').get(email, phone || null);
  if (existing) {
    res.status(409).json({ error: 'An account with this email or phone already exists' });
    return;
  }

  const userId = uuidv4();
  const hash = bcrypt.hashSync(password, 10);

  db.prepare(`
    INSERT INTO users (id, email, phone, password_hash, role, is_verified, otp_verified, onboarding_completed, privacy_accepted_at)
    VALUES (?, ?, ?, ?, ?, 0, 0, 0, datetime('now'))
  `).run(userId, email.toLowerCase(), phone || null, hash, role);

  db.prepare(`
    INSERT INTO user_profiles (user_id, full_name, display_name, preferred_language)
    VALUES (?, ?, ?, ?)
  `).run(userId, fullName, fullName.split(' ')[0], preferredLanguage);

  db.prepare(`
    INSERT INTO user_preferences (user_id) VALUES (?)
  `).run(userId);

  db.prepare(`
    INSERT INTO consent_records (id, user_id, consent_type, granted, purpose)
    VALUES (?, ?, 'privacy_terms', 1, 'Accepted VELO privacy policy and terms during sign-up')
  `).run(uuidv4(), userId);

  logAudit(userId, role, 'USER_REGISTERED', 'user', userId, { role });

  const token = signToken({ id: userId, email: email.toLowerCase(), role, fullName });
  res.status(201).json({
    token,
    user: { id: userId, email: email.toLowerCase(), phone, role, fullName, onboardingCompleted: false, otpVerified: false },
    demoOtpHint: 'Demo OTP verification accepts 123456 (no live SMS gateway configured)',
  });
});

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
});

router.post('/login', (req, res) => {
  const parsed = loginSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Valid email and password are required' });
    return;
  }

  const db = getDb();
  const user = db
    .prepare(`
      SELECT u.*, p.full_name, p.display_name, p.city, p.preferred_language, p.safe_arrival_pin, p.blood_group, p.medical_notes
      FROM users u
      LEFT JOIN user_profiles p ON p.user_id = u.id
      WHERE u.email = ? AND u.account_status = 'active'
    `)
    .get(parsed.data.email.toLowerCase()) as Record<string, unknown> | undefined;

  if (!user || !bcrypt.compareSync(parsed.data.password, String(user.password_hash))) {
    res.status(401).json({ error: 'Invalid email or password' });
    return;
  }

  const token = signToken({
    id: String(user.id),
    email: String(user.email),
    role: user.role as 'passenger' | 'guardian' | 'admin',
    fullName: String(user.full_name || user.email),
  });

  logAudit(String(user.id), String(user.role), 'USER_LOGIN', 'user', String(user.id));

  const prefs = db.prepare('SELECT * FROM user_preferences WHERE user_id = ?').get(String(user.id));

  res.json({
    token,
    user: {
      id: user.id,
      email: user.email,
      phone: user.phone,
      role: user.role,
      fullName: user.full_name,
      displayName: user.display_name,
      city: user.city,
      preferredLanguage: user.preferred_language,
      safeArrivalPin: user.safe_arrival_pin,
      bloodGroup: user.blood_group,
      medicalNotes: user.medical_notes,
      onboardingCompleted: Boolean(user.onboarding_completed),
      otpVerified: Boolean(user.otp_verified),
    },
    preferences: prefs,
  });
});

router.post('/verify-otp', authenticate, (req: AuthedRequest, res) => {
  const otp = String(req.body?.otp || '').trim();
  if (otp !== '123456' && !/^\d{6}$/.test(otp)) {
    res.status(400).json({ error: 'Enter a valid 6-digit OTP (Demo OTP: 123456)' });
    return;
  }
  const db = getDb();
  db.prepare("UPDATE users SET otp_verified = 1, is_verified = 1, updated_at = datetime('now') WHERE id = ?").run(req.user!.id);
  res.json({ verified: true, message: 'Phone OTP verified (Demo verification)' });
});

router.post('/forgot-password', (req, res) => {
  const email = String(req.body?.email || '').trim().toLowerCase();
  if (!email) {
    res.status(400).json({ error: 'Email is required' });
    return;
  }
  // Never reveal account existence in production-like responses, while showing demo instruction
  res.json({
    accepted: true,
    message: 'If this account exists, a password reset code has been queued. (Demo Mode: no live email server configured; use reset code VELO-RESET-2026).',
  });
});

router.post('/reset-password', (req, res) => {
  const schema = z.object({
    email: z.string().email(),
    resetCode: z.string().min(4),
    newPassword: z.string().min(8),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid reset payload' });
    return;
  }
  if (parsed.data.resetCode !== 'VELO-RESET-2026') {
    res.status(400).json({ error: 'Invalid demo reset code (use VELO-RESET-2026)' });
    return;
  }
  const db = getDb();
  const hash = bcrypt.hashSync(parsed.data.newPassword, 10);
  const info = db.prepare("UPDATE users SET password_hash = ?, updated_at = datetime('now') WHERE email = ?").run(hash, parsed.data.email.toLowerCase());
  if (info.changes === 0) {
    res.status(404).json({ error: 'Account not found' });
    return;
  }
  res.json({ reset: true, message: 'Password updated successfully' });
});

router.get('/me', authenticate, (req: AuthedRequest, res) => {
  const db = getDb();
  const user = db
    .prepare(`
      SELECT u.id, u.email, u.phone, u.role, u.is_verified, u.otp_verified, u.onboarding_completed, u.privacy_accepted_at, u.created_at,
             p.full_name, p.display_name, p.city, p.safe_arrival_pin, p.blood_group, p.medical_notes, p.preferred_language
      FROM users u
      LEFT JOIN user_profiles p ON p.user_id = u.id
      WHERE u.id = ?
    `)
    .get(req.user!.id) as Record<string, unknown> | undefined;

  const preferences = db.prepare('SELECT * FROM user_preferences WHERE user_id = ?').get(req.user!.id);
  const consents = db
    .prepare('SELECT * FROM consent_records WHERE user_id = ? ORDER BY created_at DESC LIMIT 20')
    .all(req.user!.id);
  const accessHistory = db
    .prepare(`
      SELECT a.*, up.full_name as actor_name
      FROM access_logs a
      LEFT JOIN user_profiles up ON up.user_id = a.actor_user_id
      WHERE a.subject_user_id = ?
      ORDER BY a.created_at DESC
      LIMIT 25
    `)
    .all(req.user!.id);

  res.json({ user, preferences, consents, accessHistory });
});

router.put('/profile', authenticate, (req: AuthedRequest, res) => {
  const schema = z.object({
    fullName: z.string().min(2).max(100).optional(),
    displayName: z.string().max(60).optional(),
    phone: z.string().max(20).optional(),
    city: z.string().max(60).optional(),
    safeArrivalPin: z.string().regex(/^\d{4}$/).optional(),
    bloodGroup: z.string().max(10).nullable().optional(),
    medicalNotes: z.string().max(300).nullable().optional(),
    preferredLanguage: z.enum(['en', 'ta']).optional(),
    onboardingCompleted: z.boolean().optional(),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid profile update', details: parsed.error.flatten() });
    return;
  }

  const d = parsed.data;
  const db = getDb();
  if (d.phone !== undefined) {
    db.prepare("UPDATE users SET phone = ?, updated_at = datetime('now') WHERE id = ?").run(d.phone, req.user!.id);
  }
  if (d.onboardingCompleted !== undefined) {
    db.prepare("UPDATE users SET onboarding_completed = ?, updated_at = datetime('now') WHERE id = ?").run(d.onboardingCompleted ? 1 : 0, req.user!.id);
  }

  const current = db.prepare('SELECT * FROM user_profiles WHERE user_id = ?').get(req.user!.id) as Record<string, string | number | null>;
  db.prepare(`
    UPDATE user_profiles
    SET full_name = ?, display_name = ?, city = ?, safe_arrival_pin = ?, blood_group = ?, medical_notes = ?, preferred_language = ?, updated_at = datetime('now')
    WHERE user_id = ?
  `).run(
    d.fullName ?? current.full_name,
    d.displayName ?? current.display_name,
    d.city ?? current.city,
    d.safeArrivalPin ?? current.safe_arrival_pin,
    d.bloodGroup !== undefined ? d.bloodGroup : current.blood_group,
    d.medicalNotes !== undefined ? d.medicalNotes : current.medical_notes,
    d.preferredLanguage ?? current.preferred_language,
    req.user!.id
  );

  res.json({ updated: true });
});

router.put('/preferences', authenticate, (req: AuthedRequest, res) => {
  const schema = z.object({
    theme: z.enum(['light', 'dark']).optional(),
    highContrast: z.boolean().optional(),
    fontScale: z.enum(['normal', 'large', 'xl']).optional(),
    voiceAssisted: z.boolean().optional(),
    preferredModes: z.array(z.string()).optional(),
    defaultGuardianSharing: z.boolean().optional(),
    checkinIntervalMinutes: z.number().int().min(3).max(60).optional(),
    locationConsentGranted: z.boolean().optional(),
    notificationChannels: z.record(z.boolean()).optional(),
    escalationWaitSeconds: z.number().int().min(15).max(300).optional(),
    dataRetentionDays: z.number().int().min(7).max(365).optional(),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid preferences payload' });
    return;
  }

  const d = parsed.data;
  const db = getDb();
  const curr = db.prepare('SELECT * FROM user_preferences WHERE user_id = ?').get(req.user!.id) as Record<string, string | number | null>;

  db.prepare(`
    UPDATE user_preferences
    SET theme = ?, high_contrast = ?, font_scale = ?, voice_assisted = ?, preferred_modes = ?,
        default_guardian_sharing = ?, checkin_interval_minutes = ?, location_consent_granted = ?,
        location_consent_at = CASE WHEN ? = 1 THEN datetime('now') ELSE location_consent_at END,
        notification_channels = ?, escalation_wait_seconds = ?, data_retention_days = ?, updated_at = datetime('now')
    WHERE user_id = ?
  `).run(
    d.theme ?? curr.theme,
    d.highContrast !== undefined ? (d.highContrast ? 1 : 0) : curr.high_contrast,
    d.fontScale ?? curr.font_scale,
    d.voiceAssisted !== undefined ? (d.voiceAssisted ? 1 : 0) : curr.voice_assisted,
    d.preferredModes ? JSON.stringify(d.preferredModes) : curr.preferred_modes,
    d.defaultGuardianSharing !== undefined ? (d.defaultGuardianSharing ? 1 : 0) : curr.default_guardian_sharing,
    d.checkinIntervalMinutes ?? curr.checkin_interval_minutes,
    d.locationConsentGranted !== undefined ? (d.locationConsentGranted ? 1 : 0) : curr.location_consent_granted,
    d.locationConsentGranted ? 1 : 0,
    d.notificationChannels ? JSON.stringify(d.notificationChannels) : curr.notification_channels,
    d.escalationWaitSeconds ?? curr.escalation_wait_seconds,
    d.dataRetentionDays ?? curr.data_retention_days,
    req.user!.id
  );

  if (d.locationConsentGranted !== undefined) {
    db.prepare(`
      INSERT INTO consent_records (id, user_id, consent_type, granted, purpose)
      VALUES (?, ?, 'location_monitoring', ?, 'User updated location permission preference')
    `).run(uuidv4(), req.user!.id, d.locationConsentGranted ? 1 : 0);
  }

  const updated = db.prepare('SELECT * FROM user_preferences WHERE user_id = ?').get(req.user!.id);
  res.json({ preferences: updated });
});

router.delete('/account', authenticate, (req: AuthedRequest, res) => {
  const db = getDb();
  logAudit(req.user!.id, req.user!.role, 'ACCOUNT_DELETED', 'user', req.user!.id);
  db.prepare('DELETE FROM users WHERE id = ?').run(req.user!.id);
  res.json({ deleted: true, message: 'Account and associated personal records removed.' });
});

export default router;
