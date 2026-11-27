import { Router } from 'express';
import { v4 as uuidv4 } from 'uuid';
import { z } from 'zod';
import { getDb } from '../db/database.js';
import { authenticate, logAudit, type AuthedRequest } from '../middleware/auth.js';
import { isValidIndianPlateFormat, lookupTransportByPlate, normalizePlate } from '../services/transportAdapters.js';

const router = Router();

router.get('/demo-records', authenticate, (_req, res) => {
  const db = getDb();
  const vehicles = db
    .prepare(`
      SELECT v.*, d.id as driver_id, d.full_name as driver_name, d.driver_code, d.status_code as driver_status, d.qr_token, tp.name as provider_name
      FROM vehicle_records v
      LEFT JOIN driver_records d ON d.vehicle_id = v.id
      LEFT JOIN transport_providers tp ON tp.id = v.provider_id
      ORDER BY v.registration_number ASC
    `)
    .all();

  res.json({
    isDemoData: true,
    notice: 'Fictional demonstration vehicles and drivers across Green, Yellow, Red, and Grey statuses.',
    records: vehicles,
  });
});

router.post('/lookup', authenticate, (req: AuthedRequest, res) => {
  const rawPlate = String(req.body?.registrationNumber || '').trim();
  if (!rawPlate) {
    res.status(400).json({ error: 'Vehicle registration number is required' });
    return;
  }

  const normalized = normalizePlate(rawPlate);
  const formatValid = isValidIndianPlateFormat(normalized);
  const result = lookupTransportByPlate(normalized);

  logAudit(req.user!.id, req.user!.role, 'VEHICLE_LOOKUP', 'vehicle', normalized, {
    found: result.found,
    statusCode: result.statusCode,
  });

  res.json({
    ...result,
    formatValid,
    formatHint: formatValid ? 'Matches standard Indian registration format' : 'Unusual registration format — verify characters carefully',
  });
});

router.get('/qr/:qrToken', authenticate, (req, res) => {
  const db = getDb();
  const driver = db.prepare('SELECT * FROM driver_records WHERE qr_token = ?').get(req.params.qrToken) as
    | Record<string, unknown>
    | undefined;
  if (!driver) {
    res.status(404).json({ error: 'QR token not found in demo or authorised registries' });
    return;
  }
  const vehicle = driver.vehicle_id
    ? (db.prepare('SELECT * FROM vehicle_records WHERE id = ?').get(String(driver.vehicle_id)) as Record<string, unknown>)
    : null;
  if (!vehicle) {
    res.json({ driver, vehicle: null, statusCode: driver.status_code, isDemoData: Boolean(driver.is_demo_record) });
    return;
  }
  const lookup = lookupTransportByPlate(String(vehicle.registration_number));
  res.json(lookup);
});

router.get('/drivers/:driverId', authenticate, (req, res) => {
  const db = getDb();
  const driver = db.prepare('SELECT * FROM driver_records WHERE id = ?').get(req.params.driverId) as Record<string, unknown> | undefined;
  if (!driver) {
    res.status(404).json({ error: 'Driver record not found' });
    return;
  }
  const vehicle = driver.vehicle_id ? db.prepare('SELECT * FROM vehicle_records WHERE id = ?').get(String(driver.vehicle_id)) : null;
  const verifications = db
    .prepare('SELECT * FROM driver_verification_records WHERE driver_id = ? ORDER BY verified_at DESC')
    .all(req.params.driverId);
  const feedback = db
    .prepare('SELECT * FROM driver_feedback WHERE driver_id = ? ORDER BY created_at DESC')
    .all(req.params.driverId);
  const appeals = db
    .prepare('SELECT * FROM driver_appeals WHERE driver_id = ? ORDER BY created_at DESC')
    .all(req.params.driverId);

  res.json({
    driver,
    vehicle,
    verifications,
    feedback,
    appeals,
    policyNote: 'Unverified complaints remain marked under review and are never presented as established facts.',
  });
});

router.post('/drivers/:driverId/feedback', authenticate, (req: AuthedRequest, res) => {
  const schema = z.object({
    feedbackType: z.enum(['positive', 'complaint']),
    category: z.string().min(2).max(60),
    summary: z.string().min(10).max(500),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid feedback payload' });
    return;
  }

  const db = getDb();
  const driver = db.prepare('SELECT * FROM driver_records WHERE id = ?').get(req.params.driverId) as Record<string, unknown> | undefined;
  if (!driver) {
    res.status(404).json({ error: 'Driver record not found' });
    return;
  }

  const id = uuidv4();
  const reviewStatus = parsed.data.feedbackType === 'positive' ? 'verified_positive' : 'under_review';
  db.prepare(`
    INSERT INTO driver_feedback (id, driver_id, author_user_id, feedback_type, category, summary, review_status, confidence_score, is_demo_record)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, 0)
  `).run(id, req.params.driverId, req.user!.id, parsed.data.feedbackType, parsed.data.category, parsed.data.summary, reviewStatus, parsed.data.feedbackType === 'positive' ? 0.85 : 0.45);

  if (parsed.data.feedbackType === 'positive') {
    db.prepare("UPDATE driver_records SET positive_feedback_count = positive_feedback_count + 1, last_updated_at = datetime('now') WHERE id = ?").run(req.params.driverId);
  } else {
    db.prepare("UPDATE driver_records SET complaints_received = complaints_received + 1, complaints_under_review = complaints_under_review + 1, last_updated_at = datetime('now') WHERE id = ?").run(req.params.driverId);
  }

  res.status(201).json({
    id,
    reviewStatus,
    message:
      parsed.data.feedbackType === 'complaint'
        ? 'Feedback logged as Under Review. VELO requires review/corroboration before changing restriction statuses.'
        : 'Positive feedback recorded.',
  });
});

router.post('/drivers/:driverId/appeals', authenticate, (req: AuthedRequest, res) => {
  const schema = z.object({
    feedbackId: z.string().optional(),
    submittedBy: z.string().min(2).max(100),
    appealReason: z.string().min(10).max(600),
    supportingDetails: z.string().max(600).optional(),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid appeal submission' });
    return;
  }

  const db = getDb();
  const id = uuidv4();
  db.prepare(`
    INSERT INTO driver_appeals (id, driver_id, feedback_id, submitted_by, appeal_reason, supporting_details, status)
    VALUES (?, ?, ?, ?, ?, ?, 'pending')
  `).run(id, req.params.driverId, parsed.data.feedbackId || null, parsed.data.submittedBy, parsed.data.appealReason, parsed.data.supportingDetails || null);

  if (parsed.data.feedbackId) {
    db.prepare("UPDATE driver_feedback SET review_status = 'disputed' WHERE id = ?").run(parsed.data.feedbackId);
    db.prepare('UPDATE driver_records SET disputed_complaints = disputed_complaints + 1 WHERE id = ?').run(req.params.driverId);
  }

  logAudit(req.user!.id, req.user!.role, 'DRIVER_APPEAL_SUBMITTED', 'driver_appeal', id, { driverId: req.params.driverId });

  res.status(201).json({ id, status: 'pending', message: 'Appeal submitted for moderator review.' });
});

export default router;
