import { Router } from 'express';
import { v4 as uuidv4 } from 'uuid';
import { z } from 'zod';
import { integrationStatus } from '../config/env.js';
import { getDb } from '../db/database.js';
import { authenticate, logAudit, requireRole, type AuthedRequest } from '../middleware/auth.js';
import { dispatchNotification } from '../services/notificationService.js';

const router = Router();

router.use(authenticate, requireRole('admin'));

router.get('/overview', (req: AuthedRequest, res) => {
  const db = getDb();
  const userStats = db.prepare('SELECT role, account_status, COUNT(*) as count FROM users GROUP BY role, account_status').all();
  const reportStats = db.prepare('SELECT status, COUNT(*) as count FROM incident_reports GROUP BY status').all();
  const emergencyStats = db.prepare('SELECT status, COUNT(*) as count FROM emergency_events GROUP BY status').all();
  const pendingAppeals = db.prepare("SELECT COUNT(*) as cnt FROM driver_appeals WHERE status IN ('pending', 'in_review')").get() as { cnt: number };
  const duplicateFlags = db.prepare('SELECT COUNT(*) as cnt FROM report_duplicates').get() as { cnt: number };

  logAudit(req.user!.id, req.user!.role, 'ADMIN_VIEWED_OVERVIEW', 'system', null);

  res.json({
    userStats,
    reportStats,
    emergencyStats,
    pendingAppealsCount: pendingAppeals.cnt,
    duplicateFlagsCount: duplicateFlags.cnt,
    integrationStatus,
    privacyPolicy: 'Administrators cannot casually browse private live passenger journeys without recorded legitimate operational justification.',
  });
});

router.get('/users', (_req, res) => {
  const db = getDb();
  const users = db
    .prepare(`
      SELECT u.id, u.email, u.phone, u.role, u.account_status, u.is_verified, u.created_at, p.full_name, p.city
      FROM users u
      LEFT JOIN user_profiles p ON p.user_id = u.id
      ORDER BY u.created_at DESC
    `)
    .all();
  res.json({ users });
});

router.put('/users/:id/status', (req: AuthedRequest, res) => {
  const status = String(req.body?.accountStatus || '');
  if (!['active', 'suspended'].includes(status)) {
    res.status(400).json({ error: 'accountStatus must be active or suspended' });
    return;
  }
  const db = getDb();
  db.prepare("UPDATE users SET account_status = ?, updated_at = datetime('now') WHERE id = ?").run(status, req.params.id);
  logAudit(req.user!.id, req.user!.role, 'ADMIN_UPDATED_USER_STATUS', 'user', req.params.id, { status });
  res.json({ updated: true, status });
});

router.get('/moderation/reports', (_req, res) => {
  const db = getDb();
  const reports = db
    .prepare(`
      SELECT r.*,
        (SELECT COUNT(*) FROM report_duplicates rd WHERE rd.report_id = r.id) as duplicate_matches_count
      FROM incident_reports r
      ORDER BY CASE WHEN r.status IN ('received', 'under_review') THEN 0 ELSE 1 END, r.created_at DESC
    `)
    .all();

  const duplicates = db
    .prepare(`
      SELECT rd.*, r1.tracking_code as report_code, r2.tracking_code as matched_code
      FROM report_duplicates rd
      JOIN incident_reports r1 ON r1.id = rd.report_id
      JOIN incident_reports r2 ON r2.id = rd.matched_report_id
      ORDER BY rd.created_at DESC
    `)
    .all();

  res.json({ reports, duplicates });
});

const reviewSchema = z.object({
  decision: z.enum(['under_review', 'info_requested', 'corroborated', 'resolved', 'disputed', 'rejected']),
  rationale: z.string().min(5).max(500),
});

router.post('/moderation/reports/:id/review', (req: AuthedRequest, res) => {
  const parsed = reviewSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid review decision' });
    return;
  }

  const db = getDb();
  const report = db.prepare('SELECT * FROM incident_reports WHERE id = ?').get(req.params.id) as Record<string, unknown> | undefined;
  if (!report) {
    res.status(404).json({ error: 'Report not found' });
    return;
  }

  const { decision, rationale } = parsed.data;
  db.prepare("UPDATE incident_reports SET status = ?, updated_at = datetime('now') WHERE id = ?").run(decision, req.params.id);
  db.prepare(`
    INSERT INTO report_reviews (id, report_id, moderator_id, decision, rationale)
    VALUES (?, ?, ?, ?, ?)
  `).run(uuidv4(), req.params.id, req.user!.id, decision, rationale);

  // Only update aggregated community_insights if corroborated!
  if (decision === 'corroborated') {
    const existingInsight = db
      .prepare('SELECT * FROM community_insights WHERE dominant_category = ? LIMIT 1')
      .get(String(report.category)) as Record<string, unknown> | undefined;
    if (existingInsight) {
      db.prepare(`
        UPDATE community_insights
        SET corroborated_count = corroborated_count + 1, total_reports_window = total_reports_window + 1, last_updated_at = datetime('now')
        WHERE id = ?
      `).run(String(existingInsight.id));
    } else {
      db.prepare(`
        INSERT INTO community_insights (id, area_name, center_lat, center_lng, dominant_category, corroborated_count, total_reports_window, confidence_level, trend_summary)
        VALUES (?, ?, ?, ?, ?, 1, 1, 'medium', ?)
      `).run(
        uuidv4(),
        String(report.location_name),
        Number(report.lat),
        Number(report.lng),
        String(report.category),
        `Moderator corroborated ${report.category} trend near ${report.location_name}.`
      );
    }
  }

  if (report.reporter_id) {
    dispatchNotification({
      userId: String(report.reporter_id),
      title: `Report ${report.tracking_code} Updated`,
      message: `Status changed to ${decision.replace('_', ' ')}: ${rationale}`,
      category: 'report_status',
      severity: decision === 'corroborated' ? 'success' : 'info',
      relatedEntityType: 'incident_report',
      relatedEntityId: req.params.id,
    });
  }

  logAudit(req.user!.id, req.user!.role, 'MODERATOR_REVIEWED_REPORT', 'incident_report', req.params.id, { decision });
  res.json({ updated: true, status: decision });
});

router.get('/appeals', (_req, res) => {
  const db = getDb();
  const appeals = db
    .prepare(`
      SELECT a.*, d.full_name as driver_name, d.driver_code
      FROM driver_appeals a
      JOIN driver_records d ON d.id = a.driver_id
      ORDER BY a.created_at DESC
    `)
    .all();
  res.json({ appeals });
});

router.post('/appeals/:id/decide', (req: AuthedRequest, res) => {
  const schema = z.object({
    status: z.enum(['in_review', 'upheld', 'rejected']),
    reviewerNotes: z.string().min(5).max(500),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid appeal decision' });
    return;
  }

  const db = getDb();
  const appeal = db.prepare('SELECT * FROM driver_appeals WHERE id = ?').get(req.params.id) as Record<string, unknown> | undefined;
  if (!appeal) {
    res.status(404).json({ error: 'Appeal not found' });
    return;
  }

  db.prepare(`
    UPDATE driver_appeals SET status = ?, reviewer_notes = ?, reviewed_by = ?, updated_at = datetime('now') WHERE id = ?
  `).run(parsed.data.status, parsed.data.reviewerNotes, req.user!.id, req.params.id);

  if (parsed.data.status === 'upheld' && appeal.feedback_id) {
    db.prepare("UPDATE driver_feedback SET review_status = 'resolved' WHERE id = ?").run(String(appeal.feedback_id));
    db.prepare(`
      UPDATE driver_records
      SET complaints_under_review = MAX(0, complaints_under_review - 1), resolved_complaints = resolved_complaints + 1, status_code = 'green',
          status_explanation = 'Complaint resolved after appeal review.', last_updated_at = datetime('now')
      WHERE id = ?
    `).run(String(appeal.driver_id));
  }

  logAudit(req.user!.id, req.user!.role, 'ADMIN_DECIDED_APPEAL', 'driver_appeal', req.params.id, { status: parsed.data.status });
  res.json({ updated: true, status: parsed.data.status });
});

router.get('/logs', (_req, res) => {
  const db = getDb();
  const auditLogs = db.prepare('SELECT * FROM audit_logs ORDER BY created_at DESC LIMIT 60').all();
  const accessLogs = db
    .prepare(`
      SELECT al.*, p1.full_name as actor_name, p2.full_name as subject_name
      FROM access_logs al
      LEFT JOIN user_profiles p1 ON p1.user_id = al.actor_user_id
      LEFT JOIN user_profiles p2 ON p2.user_id = al.subject_user_id
      ORDER BY al.created_at DESC LIMIT 60
    `)
    .all();
  const emergencies = db
    .prepare(`
      SELECT ee.*, up.full_name as passenger_name
      FROM emergency_events ee
      JOIN user_profiles up ON up.user_id = ee.passenger_id
      ORDER BY ee.triggered_at DESC LIMIT 30
    `)
    .all();

  res.json({ auditLogs, accessLogs, emergencies });
});

export default router;
