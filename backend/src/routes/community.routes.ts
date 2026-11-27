import { Router } from 'express';
import { v4 as uuidv4 } from 'uuid';
import { z } from 'zod';
import { getDb } from '../db/database.js';
import { authenticate, logAudit, type AuthedRequest } from '../middleware/auth.js';
import { checkReportQualityAndDuplicates, type ExistingReportCandidate } from '../services/duplicateDetector.js';

const router = Router();

const reportSchema = z.object({
  category: z.enum([
    'harassment',
    'unsafe_transport',
    'suspicious_event',
    'driver_complaint',
    'vehicle_complaint',
    'overcharging',
    'unsafe_pickup',
    'unsafe_dropoff',
    'other',
  ]),
  transportMode: z.enum(['cab', 'auto', 'bus', 'metro', 'train', 'personal', 'walking', 'other']),
  locationName: z.string().min(2).max(150),
  lat: z.number().min(-90).max(90),
  lng: z.number().min(-180).max(180),
  incidentAt: z.string(),
  description: z.string().min(5).max(1500),
  language: z.enum(['en', 'ta']).default('en'),
  vehicleReg: z.string().max(30).optional().or(z.literal('')),
  driverRef: z.string().max(80).optional().or(z.literal('')),
  isAnonymous: z.boolean().default(false),
  evidenceNote: z.string().max(300).optional(),
  evidenceFileName: z.string().max(150).optional(),
});

router.post('/reports', authenticate, (req: AuthedRequest, res) => {
  const parsed = reportSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid report submission', details: parsed.error.flatten() });
    return;
  }

  const d = parsed.data;
  const db = getDb();

  const existing = db
    .prepare('SELECT id, tracking_code, category, location_name, lat, lng, incident_at, description, vehicle_reg FROM incident_reports')
    .all() as unknown as ExistingReportCandidate[];

  const quality = checkReportQualityAndDuplicates(
    {
      category: d.category,
      locationName: d.locationName,
      lat: d.lat,
      lng: d.lng,
      incidentAt: d.incidentAt,
      description: d.description,
      vehicleReg: d.vehicleReg || undefined,
    },
    existing
  );

  if (quality.isIncompleteOrSpam) {
    res.status(400).json({
      error: quality.spamReason || 'Report appears incomplete.',
      code: 'INCOMPLETE_OR_SPAM',
    });
    return;
  }

  const id = uuidv4();
  const trackingCode = `VELO-RPT-${Math.floor(10000 + Math.random() * 89999)}`;
  const initialStatus = quality.isLikelyDuplicate ? 'under_review' : 'received';

  db.prepare(`
    INSERT INTO incident_reports (
      id, tracking_code, reporter_id, is_anonymous, language, category, transport_mode,
      location_name, lat, lng, incident_at, description, vehicle_reg, driver_ref,
      status, duplicate_flag, confidence_score, is_demo_record
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0)
  `).run(
    id,
    trackingCode,
    d.isAnonymous ? null : req.user!.id,
    d.isAnonymous ? 1 : 0,
    d.language,
    d.category,
    d.transportMode,
    d.locationName,
    d.lat,
    d.lng,
    d.incidentAt,
    d.description,
    d.vehicleReg || null,
    d.driverRef || null,
    initialStatus,
    quality.isLikelyDuplicate ? 1 : 0,
    quality.isLikelyDuplicate ? 0.35 : 0.55
  );

  if (d.evidenceFileName || d.evidenceNote) {
    db.prepare(`
      INSERT INTO incident_evidence (id, report_id, uploader_id, evidence_type, file_name, notes)
      VALUES (?, ?, ?, 'user_attachment', ?, ?)
    `).run(uuidv4(), id, d.isAnonymous ? null : req.user!.id, d.evidenceFileName || 'note_attachment.txt', d.evidenceNote || null);
  }

  for (const m of quality.matches) {
    db.prepare(`
      INSERT INTO report_duplicates (id, report_id, matched_report_id, similarity_score, reason)
      VALUES (?, ?, ?, ?, ?)
    `).run(uuidv4(), id, m.matchedReportId, m.similarityScore, m.reason);
  }

  logAudit(req.user!.id, req.user!.role, 'COMMUNITY_REPORT_SUBMITTED', 'incident_report', id, {
    trackingCode,
    duplicateFlag: quality.isLikelyDuplicate,
  });

  res.status(201).json({
    id,
    trackingCode,
    status: initialStatus,
    duplicateFlag: quality.isLikelyDuplicate,
    duplicateMatches: quality.matches,
    message: quality.isLikelyDuplicate
      ? 'Report received and flagged for moderator duplicate verification before updating public insights.'
      : 'Report received with unique tracking ID. Aggregated community insights update only after review.',
  });
});

router.get('/my-reports', authenticate, (req: AuthedRequest, res) => {
  const db = getDb();
  const reports = db
    .prepare('SELECT * FROM incident_reports WHERE reporter_id = ? ORDER BY created_at DESC')
    .all(req.user!.id);
  res.json({ reports });
});

router.get('/track/:trackingCode', authenticate, (req, res) => {
  const db = getDb();
  const report = db
    .prepare('SELECT id, tracking_code, category, transport_mode, location_name, incident_at, status, duplicate_flag, language, created_at, updated_at FROM incident_reports WHERE tracking_code = ?')
    .get(req.params.trackingCode.toUpperCase()) as Record<string, unknown> | undefined;

  if (!report) {
    res.status(404).json({ error: 'Report tracking code not found' });
    return;
  }

  const reviews = db
    .prepare('SELECT decision, rationale, created_at FROM report_reviews WHERE report_id = ? ORDER BY created_at DESC')
    .all(String(report.id));

  res.json({ report, reviews });
});

// Privacy-preserving aggregated community insights & heatmap (NO raw reporter identities!)
router.get('/insights', authenticate, (req, res) => {
  const category = typeof req.query.category === 'string' ? req.query.category : undefined;
  const db = getDb();

  let insights = db.prepare('SELECT * FROM community_insights ORDER BY corroborated_count DESC').all() as Array<Record<string, unknown>>;
  if (category && category !== 'all') {
    insights = insights.filter((i) => i.dominant_category === category);
  }

  // Aggregated category summary across corroborated/reviewed reports only (privacy-preserving)
  const categoryCounts = db
    .prepare(`
      SELECT category, COUNT(*) as count
      FROM incident_reports
      WHERE status IN ('corroborated', 'resolved')
      GROUP BY category
    `)
    .all();

  const statusCounts = db
    .prepare(`
      SELECT status, COUNT(*) as count
      FROM incident_reports
      GROUP BY status
    `)
    .all();

  // Anonymised coarse heatmap points (rounded coords, no descriptions or reporter IDs)
  const heatmapPoints = db
    .prepare(`
      SELECT ROUND(lat, 3) as lat, ROUND(lng, 3) as lng, category, status, COUNT(*) as report_count, MAX(updated_at) as last_updated
      FROM incident_reports
      WHERE status IN ('corroborated', 'resolved', 'under_review')
      GROUP BY ROUND(lat, 3), ROUND(lng, 3), category, status
    `)
    .all();

  res.json({
    privacyNotice: 'Public heatmap shows only aggregated, coarsened coordinates and verification status. Reporter identities and raw narratives are never exposed publicly.',
    insights,
    categoryCounts,
    statusCounts,
    heatmapPoints,
  });
});

router.get('/safety-directory', authenticate, (_req, res) => {
  const db = getDb();
  const locations = db.prepare('SELECT * FROM safety_locations ORDER BY data_source_type DESC, category ASC').all();
  res.json({
    locations,
    notice: 'Official helplines (112, 181) are distinguished from sample Chennai demonstration directory entries.',
  });
});

export default router;
