import { Router } from 'express';
import { v4 as uuidv4 } from 'uuid';
import { z } from 'zod';
import { getDb } from '../db/database.js';
import { authenticate, logAccess, logAudit, requireRole, type AuthedRequest } from '../middleware/auth.js';
import { dispatchNotification } from '../services/notificationService.js';
import { hydrateJourney } from './journey.routes.js';

const router = Router();

// Passenger: list guardians, invitations, permissions
router.get('/guardians', authenticate, (req: AuthedRequest, res) => {
  const db = getDb();
  const guardians = db
    .prepare(`
      SELECT g.*,
        (SELECT gp.is_active FROM guardian_permissions gp WHERE gp.guardian_id = g.id ORDER BY gp.created_at DESC LIMIT 1) as sharing_active,
        (SELECT gp.sharing_scope FROM guardian_permissions gp WHERE gp.guardian_id = g.id ORDER BY gp.created_at DESC LIMIT 1) as sharing_scope,
        (SELECT gp.can_view_live_location FROM guardian_permissions gp WHERE gp.guardian_id = g.id ORDER BY gp.created_at DESC LIMIT 1) as can_view_live_location,
        (SELECT gp.can_view_driver_vehicle FROM guardian_permissions gp WHERE gp.guardian_id = g.id ORDER BY gp.created_at DESC LIMIT 1) as can_view_driver_vehicle,
        (SELECT gp.can_view_timeline FROM guardian_permissions gp WHERE gp.guardian_id = g.id ORDER BY gp.created_at DESC LIMIT 1) as can_view_timeline
      FROM guardians g
      WHERE g.passenger_id = ? AND g.status != 'revoked'
      ORDER BY g.tier ASC, g.created_at ASC
    `)
    .all(req.user!.id);

  const invitations = db
    .prepare('SELECT * FROM guardian_invitations WHERE passenger_id = ? ORDER BY created_at DESC')
    .all(req.user!.id);

  res.json({ guardians, invitations });
});

const inviteSchema = z.object({
  inviteeName: z.string().min(2).max(100),
  inviteePhone: z.string().min(8).max(20),
  inviteeEmail: z.string().email().optional().or(z.literal('')),
  relationship: z.string().min(2).max(50),
  tier: z.enum(['primary', 'secondary']).default('secondary'),
});

router.post('/invitations', authenticate, (req: AuthedRequest, res) => {
  const parsed = inviteSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid guardian invitation details' });
    return;
  }

  const d = parsed.data;
  const db = getDb();
  const inviteId = uuidv4();
  const inviteCode = `VELO-${Math.floor(1000 + Math.random() * 9000)}`;
  const expiresAt = new Date(Date.now() + 7 * 86400000).toISOString();

  // Check if a registered guardian account already matches email or phone
  const existingAccount = db
    .prepare("SELECT id FROM users WHERE (email = ? AND ? != '') OR (phone = ?)")
    .get(d.inviteeEmail || '', d.inviteeEmail || '', d.inviteePhone) as { id: string } | undefined;

  db.prepare(`
    INSERT INTO guardian_invitations (id, passenger_id, invitee_name, invitee_phone, invitee_email, relationship, tier, invite_code, status, expires_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'pending', ?)
  `).run(inviteId, req.user!.id, d.inviteeName, d.inviteePhone, d.inviteeEmail || null, d.relationship, d.tier, inviteCode, expiresAt);

  if (existingAccount) {
    dispatchNotification({
      userId: existingAccount.id,
      title: `SafeCircle Invitation from ${req.user!.fullName}`,
      message: `${req.user!.fullName} invited you as a ${d.tier} guardian. Invite code: ${inviteCode}.`,
      category: 'guardian_invitation',
      severity: 'info',
      relatedEntityType: 'invitation',
      relatedEntityId: inviteId,
    });
  }

  logAudit(req.user!.id, req.user!.role, 'GUARDIAN_INVITED', 'guardian_invitation', inviteId, { tier: d.tier });

  res.status(201).json({
    id: inviteId,
    inviteCode,
    status: 'pending',
    message: 'Guardian invitation created. Note: Guardians cannot view journeys until they accept and you explicitly grant sharing.',
  });
});

// Accept / Reject invitation (by guardian user or via invite code)
router.post('/invitations/:id/respond', authenticate, (req: AuthedRequest, res) => {
  const action = String(req.body?.action || '');
  if (!['accept', 'reject', 'revoke'].includes(action)) {
    res.status(400).json({ error: 'Action must be accept, reject, or revoke' });
    return;
  }

  const db = getDb();
  const inv = db.prepare('SELECT * FROM guardian_invitations WHERE id = ?').get(req.params.id) as Record<string, unknown> | undefined;
  if (!inv) {
    res.status(404).json({ error: 'Invitation not found' });
    return;
  }

  if (action === 'revoke') {
    if (inv.passenger_id !== req.user!.id) {
      res.status(403).json({ error: 'Only the passenger can revoke this invitation' });
      return;
    }
    db.prepare("UPDATE guardian_invitations SET status = 'revoked', responded_at = datetime('now') WHERE id = ?").run(req.params.id);
    res.json({ status: 'revoked' });
    return;
  }

  const newStatus = action === 'accept' ? 'accepted' : 'rejected';
  let guardianId = inv.guardian_id as string | null;

  if (action === 'accept' && !guardianId) {
    guardianId = uuidv4();
    const guardianUserId = req.user!.role === 'guardian' || inv.passenger_id !== req.user!.id ? req.user!.id : null;
    db.prepare(`
      INSERT INTO guardians (id, passenger_id, guardian_user_id, guardian_name, guardian_phone, guardian_email, relationship, tier, status)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'active')
    `).run(
      guardianId,
      String(inv.passenger_id),
      guardianUserId,
      String(inv.invitee_name),
      String(inv.invitee_phone),
      inv.invitee_email ? String(inv.invitee_email) : null,
      String(inv.relationship),
      String(inv.tier)
    );

    // Default to inactive sharing until passenger explicitly enables it!
    db.prepare(`
      INSERT INTO guardian_permissions (id, passenger_id, guardian_id, sharing_scope, is_active, can_view_live_location, can_view_route, can_view_driver_vehicle, can_view_timeline, can_receive_alerts)
      VALUES (?, ?, ?, 'this_journey', 0, 1, 1, 1, 1, 1)
    `).run(uuidv4(), String(inv.passenger_id), guardianId);
  }

  db.prepare(`
    UPDATE guardian_invitations SET status = ?, guardian_id = ?, responded_at = datetime('now') WHERE id = ?
  `).run(newStatus, guardianId, req.params.id);

  dispatchNotification({
    userId: String(inv.passenger_id),
    title: `Guardian Invitation ${newStatus}`,
    message: `${inv.invitee_name} ${newStatus} your SafeCircle invitation.`,
    category: 'safecircle',
    severity: action === 'accept' ? 'success' : 'info',
  });

  res.json({ status: newStatus, guardianId });
});

// Passenger updates sharing permissions or pauses/revokes guardian
router.put('/guardians/:id/permissions', authenticate, (req: AuthedRequest, res) => {
  const schema = z.object({
    status: z.enum(['active', 'paused', 'revoked']).optional(),
    tier: z.enum(['primary', 'secondary']).optional(),
    isActive: z.boolean().optional(),
    sharingScope: z.enum(['this_journey', 'recurring', 'temporary']).optional(),
    canViewLiveLocation: z.boolean().optional(),
    canViewRoute: z.boolean().optional(),
    canViewDriverVehicle: z.boolean().optional(),
    canViewTimeline: z.boolean().optional(),
    canReceiveAlerts: z.boolean().optional(),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid guardian permissions payload' });
    return;
  }

  const db = getDb();
  const guardian = db.prepare('SELECT * FROM guardians WHERE id = ? AND passenger_id = ?').get(req.params.id, req.user!.id) as
    | Record<string, string | number | null>
    | undefined;
  if (!guardian) {
    res.status(404).json({ error: 'Guardian relationship not found' });
    return;
  }

  const d = parsed.data;
  if (d.status || d.tier) {
    db.prepare("UPDATE guardians SET status = ?, tier = ?, updated_at = datetime('now') WHERE id = ?").run(
      d.status ?? guardian.status,
      d.tier ?? guardian.tier,
      req.params.id
    );
  }

  if (d.status === 'revoked') {
    db.prepare("UPDATE guardian_permissions SET is_active = 0, revoked_at = datetime('now') WHERE guardian_id = ?").run(req.params.id);
    db.prepare(`
      INSERT INTO consent_records (id, user_id, consent_type, granted, target_id, purpose)
      VALUES (?, ?, 'guardian_access_revoked', 0, ?, 'Passenger revoked guardian sharing access')
    `).run(uuidv4(), req.user!.id, req.params.id);
    res.json({ revoked: true });
    return;
  }

  const existingPerm = db
    .prepare('SELECT * FROM guardian_permissions WHERE guardian_id = ? ORDER BY created_at DESC LIMIT 1')
    .get(req.params.id) as Record<string, string | number | null> | undefined;

  if (existingPerm) {
    db.prepare(`
      UPDATE guardian_permissions
      SET is_active = ?, sharing_scope = ?, can_view_live_location = ?, can_view_route = ?,
          can_view_driver_vehicle = ?, can_view_timeline = ?, can_receive_alerts = ?, updated_at = datetime('now')
      WHERE id = ?
    `).run(
      d.isActive !== undefined ? (d.isActive ? 1 : 0) : existingPerm.is_active,
      d.sharingScope ?? existingPerm.sharing_scope,
      d.canViewLiveLocation !== undefined ? (d.canViewLiveLocation ? 1 : 0) : existingPerm.can_view_live_location,
      d.canViewRoute !== undefined ? (d.canViewRoute ? 1 : 0) : existingPerm.can_view_route,
      d.canViewDriverVehicle !== undefined ? (d.canViewDriverVehicle ? 1 : 0) : existingPerm.can_view_driver_vehicle,
      d.canViewTimeline !== undefined ? (d.canViewTimeline ? 1 : 0) : existingPerm.can_view_timeline,
      d.canReceiveAlerts !== undefined ? (d.canReceiveAlerts ? 1 : 0) : existingPerm.can_receive_alerts,
      String(existingPerm.id)
    );
  }

  if (d.isActive !== undefined) {
    db.prepare(`
      INSERT INTO consent_records (id, user_id, consent_type, granted, target_id, purpose)
      VALUES (?, ?, 'guardian_sharing_toggle', ?, ?, 'Passenger updated guardian sharing permission')
    `).run(uuidv4(), req.user!.id, d.isActive ? 1 : 0, req.params.id);
  }

  res.json({ updated: true });
});

// Separate Guardian Dashboard (strictly consent-gated)
router.get('/guardian/dashboard', authenticate, requireRole('guardian', 'admin'), (req: AuthedRequest, res) => {
  const db = getDb();

  // Pending invitations addressed to this guardian's email or phone
  const me = db.prepare('SELECT email, phone FROM users WHERE id = ?').get(req.user!.id) as { email: string; phone: string | null };
  const pendingInvitations = db
    .prepare(`
      SELECT gi.*, up.full_name as passenger_name
      FROM guardian_invitations gi
      JOIN user_profiles up ON up.user_id = gi.passenger_id
      WHERE gi.status = 'pending' AND (LOWER(gi.invitee_email) = LOWER(?) OR (gi.invitee_phone = ? AND ? IS NOT NULL))
    `)
    .all(me.email, me.phone || '', me.phone);

  // Linked passengers where this guardian is active
  const links = db
    .prepare(`
      SELECT g.*, up.full_name as passenger_name, up.city as passenger_city, u.phone as passenger_phone
      FROM guardians g
      JOIN users u ON u.id = g.passenger_id
      JOIN user_profiles up ON up.user_id = g.passenger_id
      WHERE g.guardian_user_id = ? AND g.status != 'revoked'
    `)
    .all(req.user!.id) as Array<Record<string, unknown>>;

  const sharedJourneys = [];
  for (const link of links) {
    if (link.status !== 'active') continue;
    const activeJourney = db
      .prepare(`
        SELECT j.id FROM journeys j
        WHERE j.passenger_id = ? AND j.status IN ('active', 'attention_required', 'checkin_requested', 'emergency')
        ORDER BY j.created_at DESC LIMIT 1
      `)
      .get(String(link.passenger_id)) as { id: string } | undefined;

    if (!activeJourney) continue;

    // Check explicit active permission for this journey or recurring
    const perm = db
      .prepare(`
        SELECT * FROM guardian_permissions
        WHERE guardian_id = ? AND is_active = 1 AND (journey_id = ? OR journey_id IS NULL)
        ORDER BY journey_id DESC LIMIT 1
      `)
      .get(String(link.id), activeJourney.id) as Record<string, unknown> | undefined;

    if (!perm) continue;

    const full = hydrateJourney(activeJourney.id);
    if (!full) continue;

    // Filter fields strictly according to passenger consent flags
    sharedJourneys.push({
      passengerId: link.passenger_id,
      passengerName: link.passenger_name,
      passengerPhone: link.passenger_phone,
      tier: link.tier,
      permissions: perm,
      journey: {
        id: full.id,
        origin_name: full.origin_name,
        origin_lat: full.origin_lat,
        origin_lng: full.origin_lng,
        destination_name: full.destination_name,
        destination_lat: full.destination_lat,
        destination_lng: full.destination_lng,
        transport_mode: full.transport_mode,
        status: full.status,
        risk_level: full.risk_level,
        risk_explanation: full.risk_explanation,
        eta_iso: full.eta_iso,
        is_simulated: full.is_simulated,
        locations: perm.can_view_live_location ? full.locations : [],
        route: perm.can_view_route ? full.route : null,
        vehicle: perm.can_view_driver_vehicle ? full.vehicle : null,
        driver: perm.can_view_driver_vehicle ? full.driver : null,
        vehicle_reg_manual: perm.can_view_driver_vehicle ? full.vehicle_reg_manual : null,
        driver_name_manual: perm.can_view_driver_vehicle ? full.driver_name_manual : null,
        events: perm.can_view_timeline ? full.events : [],
        anomalies: perm.can_receive_alerts ? full.anomalies : [],
      },
    });
  }

  // Also fetch recent SOS alerts needing guardian acknowledgement
  const emergencyAlerts = db
    .prepare(`
      SELECT ee.*, up.full_name as passenger_name, ea.id as ack_id, ea.acknowledged, ea.acknowledged_at
      FROM emergency_events ee
      JOIN user_profiles up ON up.user_id = ee.passenger_id
      JOIN guardians g ON g.passenger_id = ee.passenger_id AND g.guardian_user_id = ? AND g.status = 'active'
      LEFT JOIN emergency_acknowledgements ea ON ea.emergency_event_id = ee.id
      WHERE ee.status = 'active'
      ORDER BY ee.triggered_at DESC
    `)
    .all(req.user!.id);

  res.json({
    pendingInvitations,
    linkedPassengers: links,
    sharedJourneys,
    emergencyAlerts,
  });
});

router.get('/guardian/journeys/:journeyId', authenticate, requireRole('guardian', 'admin'), (req: AuthedRequest, res) => {
  const db = getDb();
  const journey = db.prepare('SELECT * FROM journeys WHERE id = ?').get(req.params.journeyId) as Record<string, unknown> | undefined;
  if (!journey) {
    res.status(404).json({ error: 'Journey not found' });
    return;
  }

  const link = db
    .prepare(`
      SELECT g.*, gp.is_active, gp.can_view_live_location, gp.can_view_route, gp.can_view_driver_vehicle, gp.can_view_timeline
      FROM guardians g
      JOIN guardian_permissions gp ON gp.guardian_id = g.id
      WHERE g.passenger_id = ? AND g.guardian_user_id = ? AND g.status = 'active' AND gp.is_active = 1
        AND (gp.journey_id = ? OR gp.journey_id IS NULL)
      ORDER BY gp.journey_id DESC LIMIT 1
    `)
    .get(String(journey.passenger_id), req.user!.id, req.params.journeyId) as Record<string, unknown> | undefined;

  if (!link) {
    res.status(403).json({ error: 'Access denied: passenger has not authorised active sharing for this journey.' });
    return;
  }

  db.prepare("UPDATE guardians SET last_viewed_at = datetime('now') WHERE id = ?").run(String(link.id));
  logAccess(req.user!.id, String(journey.passenger_id), 'shared_journey', req.params.journeyId, 'Authorised SafeCircle Guardian View');

  const full = hydrateJourney(req.params.journeyId)!;
  const passengerProfile = db.prepare('SELECT full_name, city FROM user_profiles WHERE user_id = ?').get(String(journey.passenger_id));

  res.json({
    passenger: passengerProfile,
    permissions: link,
    journey: {
      ...full,
      locations: link.can_view_live_location ? full.locations : [],
      route: link.can_view_route ? full.route : null,
      vehicle: link.can_view_driver_vehicle ? full.vehicle : null,
      driver: link.can_view_driver_vehicle ? full.driver : null,
      events: link.can_view_timeline ? full.events : [],
    },
  });
});

// Guardian acknowledges an alert or journey event
router.post('/guardian/acknowledge', authenticate, requireRole('guardian', 'admin'), (req: AuthedRequest, res) => {
  const schema = z.object({
    emergencyEventId: z.string().optional(),
    journeyId: z.string().optional(),
    note: z.string().max(250).optional(),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid acknowledgement payload' });
    return;
  }

  const db = getDb();
  if (parsed.data.emergencyEventId) {
    db.prepare(`
      UPDATE emergency_acknowledgements
      SET acknowledged = 1, acknowledged_at = datetime('now'), response_note = ?
      WHERE emergency_event_id = ? AND acknowledged = 0
    `).run(parsed.data.note || `Acknowledged by ${req.user!.fullName}`, parsed.data.emergencyEventId);

    const ev = db.prepare('SELECT passenger_id FROM emergency_events WHERE id = ?').get(parsed.data.emergencyEventId) as
      | { passenger_id: string }
      | undefined;
    if (ev) {
      dispatchNotification({
        userId: ev.passenger_id,
        title: `Guardian Acknowledged SOS`,
        message: `${req.user!.fullName} acknowledged your emergency alert.`,
        category: 'sos_acknowledgement',
        severity: 'success',
        relatedEntityType: 'emergency',
        relatedEntityId: parsed.data.emergencyEventId,
      });
    }
  }

  if (parsed.data.journeyId) {
    const j = db.prepare('SELECT passenger_id FROM journeys WHERE id = ?').get(parsed.data.journeyId) as
      | { passenger_id: string }
      | undefined;
    if (j) {
      db.prepare(`
        INSERT INTO journey_events (id, journey_id, event_type, title, description, severity)
        VALUES (?, ?, 'guardian_acknowledged', 'Guardian Acknowledged Alert', ?, 'info')
      `).run(uuidv4(), parsed.data.journeyId, `${req.user!.fullName} viewed and acknowledged the alert.`);
      dispatchNotification({
        userId: j.passenger_id,
        title: `Guardian Acknowledged Update`,
        message: `${req.user!.fullName} confirmed seeing your JourneyGuard alert.`,
        category: 'guardian_ack',
        severity: 'info',
      });
    }
  }

  res.json({ acknowledged: true, acknowledgedAt: new Date().toISOString() });
});

export default router;
