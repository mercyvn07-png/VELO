import { Router } from 'express';
import { v4 as uuidv4 } from 'uuid';
import { z } from 'zod';
import { getDb } from '../db/database.js';
import { authenticate, logAudit, type AuthedRequest } from '../middleware/auth.js';
import { haversineKm } from '../services/riskEngine.js';

const router = Router();

router.get('/resources', authenticate, (_req, res) => {
  const db = getDb();
  const rows = db.prepare('SELECT * FROM legal_resources ORDER BY is_demo_directory ASC, id ASC').all() as Array<Record<string, unknown>>;
  const resources = rows.map((r) => ({
    ...r,
    guidance_steps: JSON.parse(String(r.guidance_steps || '[]')),
    is_demo_directory: Boolean(r.is_demo_directory),
  }));

  res.json({
    disclaimer:
      'Informational guidance only — not professional legal advice. Consult a qualified advocate or NALSA (15100) for legal representation.',
    officialChannels: [
      { name: 'National Emergency Helpline', value: '112', url: 'https://112.gov.in/' },
      { name: 'Women Helpline (Sakhi / OSC)', value: '181', url: 'https://wcd.gov.in/' },
      { name: 'National Cyber Crime Reporting Portal', value: '1930', url: 'https://cybercrime.gov.in/' },
      { name: 'National Commission for Women (NCW)', value: '7827170170', url: 'https://www.ncw.gov.in/' },
      { name: 'NALSA Free Legal Aid', value: '15100', url: 'https://nalsa.gov.in/' },
      { name: 'Tamil Nadu Police Citizen Portal', value: '112 / 1091', url: 'https://eservices.tnpolice.gov.in/' },
    ],
    resources,
  });
});

router.get('/police-stations', authenticate, (req, res) => {
  const lat = req.query.lat ? Number(req.query.lat) : 13.0096;
  const lng = req.query.lng ? Number(req.query.lng) : 80.228;
  const db = getDb();
  const stations = db
    .prepare("SELECT * FROM safety_locations WHERE category = 'police_station'")
    .all() as Array<Record<string, unknown>>;

  const sorted = stations
    .map((s) => ({
      ...s,
      distanceKm: Number(haversineKm({ lat, lng }, { lat: Number(s.lat), lng: Number(s.lng) }).toFixed(2)),
    }))
    .sort((a, b) => a.distanceKm - b.distanceKm);

  res.json({
    stations: sorted,
    notice: 'Station directory entries are sample local references; confirm exact jurisdictional station or file a Zero FIR at any nearby station.',
  });
});

// Strict private access: only draft owner may read/modify/delete their FIR drafts
router.get('/drafts', authenticate, (req: AuthedRequest, res) => {
  const db = getDb();
  const rows = db
    .prepare('SELECT * FROM fir_drafts WHERE user_id = ? ORDER BY updated_at DESC')
    .all(req.user!.id) as Array<Record<string, unknown>>;

  const drafts = rows.map((d) => ({
    ...d,
    evidence_refs: JSON.parse(String(d.evidence_refs || '[]')),
    consent_to_share_with_guardian: Boolean(d.consent_to_share_with_guardian),
  }));
  res.json({ drafts });
});

function buildNeutralComplaintDraft(input: {
  incidentType: string;
  incidentDate: string;
  incidentTime: string;
  incidentLocation: string;
  nearestStationName?: string | null;
  userDescription: string;
  witnessInfo?: string | null;
  evidenceRefs: string[];
  requestedAssistance?: string | null;
  complainantName?: string | null;
  complainantContact?: string | null;
}): string {
  // Strictly preserves user's own account; never fabricates details or unprovided legal sections.
  const lines = [
    '====================================================================',
    'COMPLAINT / FIR PREPARATION DRAFT (USER-PREPARED DOCUMENT)',
    'NOTICE: This is a user-edited preparation draft, NOT a registered FIR.',
    'Submit officially in person at a police station or via an authorised portal.',
    '====================================================================',
    '',
    `To: The Officer-in-Charge, ${input.nearestStationName?.trim() || '[Jurisdictional / Nearest Police Station]'}`,
    `Subject: Written complaint regarding ${input.incidentType}`,
    '',
    '1. Complainant Details (Voluntarily Provided):',
    `   Name: ${input.complainantName?.trim() || '[Optional / To be filled]'}`,
    `   Contact: ${input.complainantContact?.trim() || '[Optional / To be filled]'}`,
    '',
    '2. Incident Date, Time & Location:',
    `   Date: ${input.incidentDate}`,
    `   Time: ${input.incidentTime}`,
    `   Location: ${input.incidentLocation}`,
    '',
    "3. Account of Incident (In Complainant's Own Words):",
    input.userDescription.trim(),
    '',
    '4. Witness Information (If Available):',
    `   ${input.witnessInfo?.trim() || 'None listed by complainant at this time.'}`,
    '',
    '5. Supporting Evidence References (If Available):',
    input.evidenceRefs.length > 0
      ? input.evidenceRefs.map((e, i) => `   ${i + 1}. ${e}`).join('\n')
      : '   None attached at this time.',
    '',
    '6. Assistance / Action Requested by Complainant:',
    `   ${input.requestedAssistance?.trim() || 'Kindly register this complaint, take appropriate lawful action, and provide an acknowledgement / copy.'}`,
    '',
    'Signature of Complainant: ________________________',
    `Prepared on: ${new Date().toISOString().slice(0, 10)}`,
  ];
  return lines.join('\n');
}

const createDraftSchema = z.object({
  incidentType: z.string().min(2).max(120),
  incidentDate: z.string().min(4).max(40),
  incidentTime: z.string().min(2).max(40),
  incidentLocation: z.string().min(2).max(200),
  nearestStationName: z.string().max(150).optional().nullable(),
  userDescription: z.string().min(10).max(4000),
  witnessInfo: z.string().max(500).optional().nullable(),
  evidenceRefs: z.array(z.string().max(200)).default([]),
  requestedAssistance: z.string().max(500).optional().nullable(),
  complainantName: z.string().max(120).optional().nullable(),
  complainantContact: z.string().max(120).optional().nullable(),
  consentToShareWithGuardian: z.boolean().default(false),
});

router.post('/drafts', authenticate, (req: AuthedRequest, res) => {
  const parsed = createDraftSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid FIR draft details', details: parsed.error.flatten() });
    return;
  }

  const d = parsed.data;
  const db = getDb();
  const id = uuidv4();
  const draftText = buildNeutralComplaintDraft(d);

  db.prepare(`
    INSERT INTO fir_drafts (
      id, user_id, incident_type, incident_date, incident_time, incident_location,
      nearest_station_name, user_description, witness_info, evidence_refs,
      requested_assistance, complainant_name, complainant_contact, draft_text,
      consent_to_share_with_guardian, status
    )
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'draft')
  `).run(
    id,
    req.user!.id,
    d.incidentType,
    d.incidentDate,
    d.incidentTime,
    d.incidentLocation,
    d.nearestStationName || null,
    d.userDescription,
    d.witnessInfo || null,
    JSON.stringify(d.evidenceRefs),
    d.requestedAssistance || null,
    d.complainantName || null,
    d.complainantContact || null,
    draftText,
    d.consentToShareWithGuardian ? 1 : 0
  );

  logAudit(req.user!.id, req.user!.role, 'FIR_DRAFT_CREATED', 'fir_draft', id);

  const created = db.prepare('SELECT * FROM fir_drafts WHERE id = ?').get(id) as Record<string, unknown>;
  res.status(201).json({
    draft: {
      ...created,
      evidence_refs: d.evidenceRefs,
      consent_to_share_with_guardian: Boolean(created.consent_to_share_with_guardian),
    },
    disclaimer: 'This generated draft is NOT a registered FIR. Review, edit, and submit only through official channels.',
  });
});

router.put('/drafts/:id', authenticate, (req: AuthedRequest, res) => {
  const schema = z.object({
    draftText: z.string().min(10).max(8000).optional(),
    officialReferenceNumber: z.string().max(120).optional().nullable(),
    status: z.enum(['draft', 'ready', 'submitted_externally']).optional(),
    consentToShareWithGuardian: z.boolean().optional(),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid draft update payload' });
    return;
  }

  const db = getDb();
  const existing = db.prepare('SELECT * FROM fir_drafts WHERE id = ? AND user_id = ?').get(req.params.id, req.user!.id) as
    | Record<string, string | number | null>
    | undefined;
  if (!existing) {
    res.status(404).json({ error: 'Draft not found' });
    return;
  }

  const d = parsed.data;
  const nextStatus =
    d.status ?? (d.officialReferenceNumber ? 'submitted_externally' : String(existing.status));

  db.prepare(`
    UPDATE fir_drafts
    SET draft_text = ?, official_reference_number = ?, status = ?, consent_to_share_with_guardian = ?, updated_at = datetime('now')
    WHERE id = ? AND user_id = ?
  `).run(
    d.draftText ?? existing.draft_text,
    d.officialReferenceNumber !== undefined ? d.officialReferenceNumber : existing.official_reference_number,
    nextStatus,
    d.consentToShareWithGuardian !== undefined ? (d.consentToShareWithGuardian ? 1 : 0) : existing.consent_to_share_with_guardian,
    req.params.id,
    req.user!.id
  );

  const updated = db.prepare('SELECT * FROM fir_drafts WHERE id = ?').get(req.params.id) as Record<string, unknown>;
  res.json({
    draft: {
      ...updated,
      evidence_refs: JSON.parse(String(updated.evidence_refs || '[]')),
      consent_to_share_with_guardian: Boolean(updated.consent_to_share_with_guardian),
    },
  });
});

router.delete('/drafts/:id', authenticate, (req: AuthedRequest, res) => {
  const db = getDb();
  const info = db.prepare('DELETE FROM fir_drafts WHERE id = ? AND user_id = ?').run(req.params.id, req.user!.id);
  if (info.changes === 0) {
    res.status(404).json({ error: 'Draft not found' });
    return;
  }
  logAudit(req.user!.id, req.user!.role, 'FIR_DRAFT_DELETED', 'fir_draft', req.params.id);
  res.json({ deleted: true });
});

export default router;
