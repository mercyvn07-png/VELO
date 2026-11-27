import { Router } from 'express';
import { v4 as uuidv4 } from 'uuid';
import { z } from 'zod';
import { env } from '../config/env.js';
import { getDb } from '../db/database.js';
import { authenticate, logAudit, type AuthedRequest } from '../middleware/auth.js';
import { dispatchNotification } from '../services/notificationService.js';
import { emitToUsers } from '../services/realtime.js';

const router = Router();

// Emergency Contacts CRUD
router.get('/contacts', authenticate, (req: AuthedRequest, res) => {
  const db = getDb();
  const contacts = db
    .prepare('SELECT * FROM emergency_contacts WHERE user_id = ? ORDER BY is_primary DESC, priority_order ASC')
    .all(req.user!.id);
  res.json({ contacts });
});

const contactSchema = z.object({
  name: z.string().min(2).max(100),
  phone: z.string().min(8).max(20),
  email: z.string().email().optional().or(z.literal('')),
  relationship: z.string().min(2).max(60),
  isPrimary: z.boolean().default(false),
  priorityOrder: z.number().int().min(1).max(10).default(2),
});

router.post('/contacts', authenticate, (req: AuthedRequest, res) => {
  const parsed = contactSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid emergency contact details' });
    return;
  }

  const d = parsed.data;
  const db = getDb();
  const id = uuidv4();

  if (d.isPrimary) {
    db.prepare('UPDATE emergency_contacts SET is_primary = 0 WHERE user_id = ?').run(req.user!.id);
  }

  db.prepare(`
    INSERT INTO emergency_contacts (id, user_id, name, phone, email, relationship, priority_order, is_primary, verification_status)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'verified')
  `).run(id, req.user!.id, d.name, d.phone, d.email || null, d.relationship, d.isPrimary ? 1 : d.priorityOrder, d.isPrimary ? 1 : 0);

  res.status(201).json({ id, created: true });
});

router.delete('/contacts/:id', authenticate, (req: AuthedRequest, res) => {
  const db = getDb();
  db.prepare('DELETE FROM emergency_contacts WHERE id = ? AND user_id = ?').run(req.params.id, req.user!.id);
  res.json({ deleted: true });
});

// Trigger SOS Emergency
const sosSchema = z.object({
  journeyId: z.string().nullable().optional(),
  silentMode: z.boolean().default(false),
  lat: z.number().nullable().optional(),
  lng: z.number().nullable().optional(),
  accuracyM: z.number().nonnegative().nullable().optional(),
  locationLabel: z.string().optional(),
  locationIsLive: z.boolean().default(true),
  locationFreshness: z.enum(['current', 'delayed', 'unavailable']).optional(),
  lastLocationAt: z.string().optional(),
  networkStatus: z.string().optional(),
  batteryPercent: z.number().int().min(0).max(100).nullable().optional(),
  escalationIntervalSec: z.number().int().min(15).max(300).optional(),
  notes: z.string().max(400).optional(),
});

router.post('/sos', authenticate, (req: AuthedRequest, res) => {
  const parsed = sosSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid SOS trigger payload' });
    return;
  }

  const d = parsed.data;
  const db = getDb();
  const eventId = uuidv4();

  const prefs = db
    .prepare('SELECT escalation_wait_seconds FROM user_preferences WHERE user_id = ?')
    .get(req.user!.id) as { escalation_wait_seconds: number } | undefined;
  const escalationIntervalSec = d.escalationIntervalSec ?? prefs?.escalation_wait_seconds ?? 60;

  let journeyId = d.journeyId || null;
  let lat = d.lat ?? null;
  let lng = d.lng ?? null;
  let accuracyM = d.accuracyM ?? null;
  let lastLocationAt = d.lastLocationAt || null;
  let locationIsLive = d.locationIsLive;
  let locationLabel = d.locationLabel || 'Last known position';

  const activeJourney = journeyId
    ? (db.prepare('SELECT * FROM journeys WHERE id = ? AND passenger_id = ?').get(journeyId, req.user!.id) as Record<string, unknown> | undefined)
    : (db
        .prepare("SELECT * FROM journeys WHERE passenger_id = ? AND status IN ('active', 'attention_required', 'checkin_requested') ORDER BY created_at DESC LIMIT 1")
        .get(req.user!.id) as Record<string, unknown> | undefined);

  if (activeJourney) {
    journeyId = String(activeJourney.id);
    const lastLoc = db
      .prepare('SELECT lat, lng, accuracy_m, source, recorded_at FROM journey_locations WHERE journey_id = ? ORDER BY recorded_at DESC LIMIT 1')
      .get(journeyId) as { lat: number; lng: number; accuracy_m: number | null; source: string; recorded_at: string } | undefined;
    if (lat === null && lastLoc) {
      lat = lastLoc.lat;
      lng = lastLoc.lng;
      accuracyM = lastLoc.accuracy_m;
      lastLocationAt = lastLoc.recorded_at;
      locationIsLive = lastLoc.source === 'browser_gps';
    }
    locationLabel = `${activeJourney.origin_name} -> ${activeJourney.destination_name}`;

    db.prepare("UPDATE journeys SET status = 'emergency', risk_level = 'critical', updated_at = datetime('now') WHERE id = ?").run(journeyId);
    db.prepare(`
      INSERT INTO journey_events (id, journey_id, event_type, title, description, severity)
      VALUES (?, ?, 'sos_activated', ?, ?, 'critical')
    `).run(
      uuidv4(),
      journeyId,
      d.silentMode ? 'Silent SOS Activated' : 'SOS Emergency Activated',
      'Emergency information card prepared and sequential escalation started.'
    );
  }

  const freshness: 'current' | 'delayed' | 'unavailable' =
    d.locationFreshness || (lat === null || lng === null ? 'unavailable' : locationIsLive ? 'current' : 'delayed');
  const resolvedLastLocAt = lat !== null && lng !== null ? lastLocationAt || new Date().toISOString() : null;

  db.prepare(`
    INSERT INTO emergency_events (
      id, passenger_id, journey_id, status, silent_mode, last_lat, last_lng, last_accuracy_m,
      last_location_at, location_freshness, last_location_label, location_is_live,
      escalation_stage, escalation_interval_sec, network_status, battery_percent, notes
    )
    VALUES (?, ?, ?, 'active', ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?, ?, ?)
  `).run(
    eventId,
    req.user!.id,
    journeyId,
    d.silentMode ? 1 : 0,
    lat,
    lng,
    accuracyM,
    resolvedLastLocAt,
    freshness,
    locationLabel,
    locationIsLive ? 1 : 0,
    escalationIntervalSec,
    d.networkStatus || 'online',
    d.batteryPercent ?? null,
    d.notes || null
  );

  // Ordered sequential contact escalation (1st contact notified first)
  const contacts = db
    .prepare('SELECT * FROM emergency_contacts WHERE user_id = ? ORDER BY is_primary DESC, priority_order ASC')
    .all(req.user!.id) as Array<Record<string, unknown>>;

  const guardians = db
    .prepare("SELECT * FROM guardians WHERE passenger_id = ? AND status = 'active' ORDER BY CASE WHEN tier = 'primary' THEN 0 ELSE 1 END, created_at ASC")
    .all(req.user!.id) as Array<Record<string, unknown>>;

  const notifiedGuardianUsers: string[] = [];
  const seenPhones = new Set<string>();
  let tierCounter = 0;

  const enqueueRecipient = (
    name: string,
    phone: string,
    type: 'guardian' | 'emergency_contact',
    guardianUserId: string | null
  ) => {
    const normPhone = phone.replace(/\s+/g, '');
    if (seenPhones.has(normPhone)) return;
    seenPhones.add(normPhone);
    tierCounter += 1;

    const isFirstTier = tierCounter === 1;
    let deliveryStatus = 'queued_cascade';
    let attemptStatus = 'alert_initiated';

    if (isFirstTier) {
      if (guardianUserId) {
        dispatchNotification({
          userId: guardianUserId,
          title: `URGENT SOS: ${req.user!.fullName}`,
          message: `${req.user!.fullName} activated VELO SOS${d.silentMode ? ' (Silent Mode)' : ''}. Open Guardian Dashboard to view authorised emergency card and acknowledge.`,
          category: 'sos_alert',
          severity: 'critical',
          relatedEntityType: 'emergency',
          relatedEntityId: eventId,
        });
        notifiedGuardianUsers.push(guardianUserId);
        deliveryStatus = env.smsApiKey ? 'delivered_sms_and_in_app' : 'in_app_dispatched_sms_simulated';
        attemptStatus = 'delivered_confirmed';
      } else {
        deliveryStatus = env.smsApiKey ? 'sms_dispatched' : 'notification_attempted_sms_simulated';
        attemptStatus = env.smsApiKey ? 'delivered_confirmed' : 'notification_attempted';
      }
    }

    db.prepare(`
      INSERT INTO emergency_acknowledgements (
        id, emergency_event_id, recipient_name, recipient_contact, recipient_type, cascade_tier, delivery_status, attempt_status
      )
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `).run(uuidv4(), eventId, name, phone, type, tierCounter, deliveryStatus, attemptStatus);
  };

  for (const c of contacts) {
    const matchedGuardian = guardians.find(
      (g) => String(g.guardian_phone).replace(/\s+/g, '') === String(c.phone).replace(/\s+/g, '')
    );
    enqueueRecipient(
      String(c.name),
      String(c.phone),
      'emergency_contact',
      matchedGuardian?.guardian_user_id ? String(matchedGuardian.guardian_user_id) : null
    );
  }

  for (const g of guardians) {
    enqueueRecipient(
      String(g.guardian_name),
      String(g.guardian_phone),
      'guardian',
      g.guardian_user_id ? String(g.guardian_user_id) : null
    );
  }

  emitToUsers([req.user!.id, ...notifiedGuardianUsers], 'sos_activated', {
    emergencyEventId: eventId,
    journeyId,
    silentMode: d.silentMode,
  });
  logAudit(req.user!.id, req.user!.role, 'SOS_ACTIVATED', 'emergency_event', eventId, {
    silentMode: d.silentMode,
    journeyId,
    freshness,
  });

  res.status(201).json(hydrateEmergency(eventId));
});

// Update telemetry (last-known location, battery, network) during active SOS
router.post('/sos/:id/telemetry', authenticate, (req: AuthedRequest, res) => {
  const schema = z.object({
    lat: z.number().nullable().optional(),
    lng: z.number().nullable().optional(),
    accuracyM: z.number().nonnegative().nullable().optional(),
    locationIsLive: z.boolean().optional(),
    locationFreshness: z.enum(['current', 'delayed', 'unavailable']).optional(),
    networkStatus: z.string().optional(),
    batteryPercent: z.number().int().min(0).max(100).nullable().optional(),
    trackingInterrupted: z.boolean().optional(),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid telemetry payload' });
    return;
  }

  const db = getDb();
  const ev = db.prepare('SELECT * FROM emergency_events WHERE id = ? AND passenger_id = ?').get(req.params.id, req.user!.id) as
    | Record<string, unknown>
    | undefined;
  if (!ev) {
    res.status(404).json({ error: 'Emergency event not found' });
    return;
  }

  const d = parsed.data;
  const hasNewCoords = d.lat !== undefined && d.lat !== null && d.lng !== undefined && d.lng !== null;
  const nextLat = hasNewCoords ? d.lat! : (ev.last_lat as number | null);
  const nextLng = hasNewCoords ? d.lng! : (ev.last_lng as number | null);
  const nextFreshness =
    d.locationFreshness ||
    (d.trackingInterrupted ? 'delayed' : hasNewCoords && d.locationIsLive !== false ? 'current' : (ev.location_freshness as string));

  db.prepare(`
    UPDATE emergency_events
    SET last_lat = ?, last_lng = ?, last_accuracy_m = ?,
        last_location_at = CASE WHEN ? = 1 THEN datetime('now') ELSE last_location_at END,
        location_freshness = ?, location_is_live = ?, network_status = ?, battery_percent = ?
    WHERE id = ?
  `).run(
    nextLat,
    nextLng,
    d.accuracyM ?? (ev.last_accuracy_m as number | null),
    hasNewCoords ? 1 : 0,
    nextFreshness,
    d.trackingInterrupted ? 0 : d.locationIsLive !== undefined ? (d.locationIsLive ? 1 : 0) : (ev.location_is_live as number),
    d.networkStatus ?? (ev.network_status as string),
    d.batteryPercent ?? (ev.battery_percent as number | null),
    req.params.id
  );

  if (d.trackingInterrupted) {
    const guardians = db
      .prepare("SELECT guardian_user_id FROM guardians WHERE passenger_id = ? AND status = 'active' AND guardian_user_id IS NOT NULL")
      .all(req.user!.id) as Array<{ guardian_user_id: string }>;
    for (const g of guardians) {
      dispatchNotification({
        userId: g.guardian_user_id,
        title: `Tracking Interrupted: ${req.user!.fullName}`,
        message: 'Live location updates stopped during active SOS. Last known coordinates & timestamp are preserved.',
        category: 'location_interruption',
        severity: 'warning',
        relatedEntityType: 'emergency',
        relatedEntityId: req.params.id,
      });
    }
  }

  res.json(hydrateEmergency(req.params.id));
});

// Escalate unacknowledged SOS sequentially to the next contact tier
router.post('/sos/:id/escalate', authenticate, (req: AuthedRequest, res) => {
  const db = getDb();
  const ev = db.prepare('SELECT * FROM emergency_events WHERE id = ? AND passenger_id = ?').get(req.params.id, req.user!.id) as
    | Record<string, unknown>
    | undefined;
  if (!ev) {
    res.status(404).json({ error: 'Emergency event not found' });
    return;
  }

  const nextStage = Number(ev.escalation_stage || 1) + 1;
  const targetAck = db
    .prepare('SELECT * FROM emergency_acknowledgements WHERE emergency_event_id = ? AND cascade_tier >= ? AND acknowledged = 0 ORDER BY cascade_tier ASC LIMIT 1')
    .get(req.params.id, nextStage) as Record<string, unknown> | undefined;

  if (!targetAck) {
    res.json({ ...hydrateEmergency(req.params.id), escalationComplete: true });
    return;
  }

  const targetTier = Number(targetAck.cascade_tier);
  db.prepare('UPDATE emergency_events SET escalation_stage = ? WHERE id = ?').run(targetTier, req.params.id);

  db.prepare(`
    UPDATE emergency_acknowledgements
    SET attempt_status = CASE WHEN acknowledged = 0 THEN 'escalation_in_progress' ELSE attempt_status END
    WHERE emergency_event_id = ? AND cascade_tier < ?
  `).run(req.params.id, targetTier);

  const matchedGuardian = db
    .prepare("SELECT guardian_user_id FROM guardians WHERE passenger_id = ? AND status = 'active' AND REPLACE(guardian_phone, ' ', '') = REPLACE(?, ' ', '') AND guardian_user_id IS NOT NULL")
    .get(req.user!.id, String(targetAck.recipient_contact)) as { guardian_user_id: string } | undefined;

  let nextDeliveryStatus = env.smsApiKey ? 'sms_escalated' : 'notification_attempted_sms_simulated';
  let nextAttemptStatus = env.smsApiKey ? 'delivered_confirmed' : 'notification_attempted';

  if (matchedGuardian) {
    dispatchNotification({
      userId: matchedGuardian.guardian_user_id,
      title: `ESCALATED SOS (Tier ${targetTier}): ${req.user!.fullName}`,
      message: `Previous contact did not acknowledge within the configured window. Escalated to you.`,
      category: 'sos_escalation',
      severity: 'critical',
      relatedEntityType: 'emergency',
      relatedEntityId: req.params.id,
    });
    nextDeliveryStatus = env.smsApiKey ? 'delivered_sms_and_in_app' : 'in_app_dispatched_sms_simulated';
    nextAttemptStatus = 'delivered_confirmed';
  }

  db.prepare(`
    UPDATE emergency_acknowledgements
    SET delivery_status = ?, attempt_status = ?, notified_at = datetime('now')
    WHERE id = ?
  `).run(nextDeliveryStatus, nextAttemptStatus, String(targetAck.id));

  res.json(hydrateEmergency(req.params.id));
});

// Record acknowledgement or failed delivery status for a recipient
router.post('/sos/:id/acknowledgements/:ackId/status', authenticate, (req: AuthedRequest, res) => {
  const schema = z.object({
    attemptStatus: z.enum(['acknowledged', 'delivery_failed', 'notification_attempted']),
    note: z.string().max(250).optional(),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid acknowledgement status update' });
    return;
  }

  const db = getDb();
  const ev = db.prepare('SELECT id FROM emergency_events WHERE id = ? AND passenger_id = ?').get(req.params.id, req.user!.id);
  if (!ev) {
    res.status(404).json({ error: 'Emergency event not found' });
    return;
  }

  const isAck = parsed.data.attemptStatus === 'acknowledged';
  db.prepare(`
    UPDATE emergency_acknowledgements
    SET attempt_status = ?,
        acknowledged = ?,
        acknowledged_at = CASE WHEN ? = 1 THEN datetime('now') ELSE acknowledged_at END,
        delivery_status = ?,
        response_note = COALESCE(?, response_note)
    WHERE id = ? AND emergency_event_id = ?
  `).run(
    parsed.data.attemptStatus,
    isAck ? 1 : 0,
    isAck ? 1 : 0,
    parsed.data.attemptStatus === 'delivery_failed' ? 'delivery_failed' : isAck ? 'acknowledged' : 'notification_attempted',
    parsed.data.note || null,
    req.params.ackId,
    req.params.id
  );

  res.json(hydrateEmergency(req.params.id));
});

// Cancel (False Alarm) or Resolve SOS
router.post('/sos/:id/resolve', authenticate, (req: AuthedRequest, res) => {
  const resolution = req.body?.falseAlarm ? 'cancelled_false_alarm' : 'resolved';
  const db = getDb();
  const ev = db.prepare('SELECT * FROM emergency_events WHERE id = ? AND passenger_id = ?').get(req.params.id, req.user!.id) as
    | Record<string, unknown>
    | undefined;
  if (!ev) {
    res.status(404).json({ error: 'Emergency event not found' });
    return;
  }

  db.prepare("UPDATE emergency_events SET status = ?, resolved_at = datetime('now') WHERE id = ?").run(resolution, req.params.id);

  if (ev.journey_id) {
    db.prepare("UPDATE journeys SET status = 'active', risk_level = 'normal', updated_at = datetime('now') WHERE id = ? AND status = 'emergency'").run(
      String(ev.journey_id)
    );
    db.prepare(`
      INSERT INTO journey_events (id, journey_id, event_type, title, description, severity)
      VALUES (?, ?, 'sos_resolved', ?, ?, 'info')
    `).run(
      uuidv4(),
      String(ev.journey_id),
      resolution === 'cancelled_false_alarm' ? 'SOS Cancelled (False Alarm)' : 'Emergency Marked Resolved',
      'Passenger confirmed they are safe and closed the emergency.'
    );
  }

  logAudit(req.user!.id, req.user!.role, 'SOS_RESOLVED', 'emergency_event', req.params.id, { resolution });
  res.json(hydrateEmergency(req.params.id));
});

// Offline SOS Sync Endpoint
router.post('/sos/offline-sync', authenticate, (req: AuthedRequest, res) => {
  const items = Array.isArray(req.body?.queuedEvents) ? req.body.queuedEvents : [];
  const syncedIds: string[] = [];
  const db = getDb();

  for (const item of items) {
    const id = uuidv4();
    db.prepare(`
      INSERT INTO emergency_events (id, passenger_id, status, silent_mode, last_lat, last_lng, last_location_at, location_freshness, last_location_label, location_is_live, network_status, notes, triggered_at)
      VALUES (?, ?, 'resolved', ?, ?, ?, ?, 'delayed', ?, 0, 'offline_synced', ?, ?)
    `).run(
      id,
      req.user!.id,
      item.silentMode ? 1 : 0,
      item.lat ?? null,
      item.lng ?? null,
      item.triggeredAt || new Date().toISOString(),
      item.locationLabel || 'Queued offline event',
      `Synced offline emergency draft: ${item.notes || 'No extra note'}`,
      item.triggeredAt || new Date().toISOString()
    );
    syncedIds.push(id);
  }

  res.json({ syncedCount: syncedIds.length, syncedIds });
});

router.get('/status', authenticate, (req: AuthedRequest, res) => {
  const db = getDb();
  const active = db
    .prepare("SELECT id FROM emergency_events WHERE passenger_id = ? AND status = 'active' ORDER BY triggered_at DESC LIMIT 1")
    .get(req.user!.id) as { id: string } | undefined;

  const history = db
    .prepare('SELECT * FROM emergency_events WHERE passenger_id = ? ORDER BY triggered_at DESC LIMIT 20')
    .all(req.user!.id);

  res.json({
    activeEmergency: active ? hydrateEmergency(active.id) : null,
    history,
    smsProviderConfigured: Boolean(env.smsApiKey),
    indiaEmergencyGuidance: {
      nationalNumber: '112',
      womenHelpline: '181',
      policeHelpline: '100',
      railwayHelpline: '1512',
      cyberCrimeHelpline: '1930',
      disclaimer:
        'VELO prepares an Emergency Information Card and device dial/SMS shortcuts. VELO is NOT directly connected to police CAD/112 dispatch systems.',
      powerOffLimitation:
        'No standard smartphone web/mobile app can actively transmit live GPS once a phone is completely powered off. VELO preserves your last known coordinates and timestamp before signal loss.',
    },
  });
});

function hydrateEmergency(eventId: string): Record<string, unknown> | null {
  const db = getDb();
  const ev = db.prepare('SELECT * FROM emergency_events WHERE id = ?').get(eventId) as Record<string, unknown> | undefined;
  if (!ev) return null;

  const acknowledgements = db
    .prepare('SELECT * FROM emergency_acknowledgements WHERE emergency_event_id = ? ORDER BY cascade_tier ASC')
    .all(eventId);
  const profile = db
    .prepare('SELECT full_name, blood_group, medical_notes, city FROM user_profiles WHERE user_id = ?')
    .get(String(ev.passenger_id));
  const user = db.prepare('SELECT phone FROM users WHERE id = ?').get(String(ev.passenger_id));
  const journey = ev.journey_id
    ? db.prepare('SELECT * FROM journeys WHERE id = ?').get(String(ev.journey_id))
    : null;
  const vehicle = journey && (journey as Record<string, unknown>).vehicle_id
    ? db.prepare('SELECT * FROM vehicle_records WHERE id = ?').get(String((journey as Record<string, unknown>).vehicle_id))
    : null;
  const driver = journey && (journey as Record<string, unknown>).driver_id
    ? db.prepare('SELECT * FROM driver_records WHERE id = ?').get(String((journey as Record<string, unknown>).driver_id))
    : null;
  const timeline = ev.journey_id
    ? db.prepare('SELECT * FROM journey_events WHERE journey_id = ? ORDER BY created_at DESC LIMIT 10').all(String(ev.journey_id))
    : [];

  return {
    ...ev,
    acknowledgements,
    emergencyCard: {
      passengerName: (profile as Record<string, unknown> | undefined)?.full_name,
      passengerPhone: (user as Record<string, unknown> | undefined)?.phone,
      bloodGroup: (profile as Record<string, unknown> | undefined)?.blood_group,
      medicalNotes: (profile as Record<string, unknown> | undefined)?.medical_notes,
      lastKnownLat: ev.last_lat,
      lastKnownLng: ev.last_lng,
      lastAccuracyM: ev.last_accuracy_m,
      lastLocationAt: ev.last_location_at,
      locationFreshness: ev.location_freshness,
      locationIsLive: Boolean(ev.location_is_live),
      locationLabel: ev.last_location_label,
      networkStatus: ev.network_status,
      batteryPercent: ev.battery_percent,
      triggeredAt: ev.triggered_at,
      journey,
      vehicle,
      driver,
      timeline,
    },
  };
}

export default router;
