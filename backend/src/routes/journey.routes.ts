import { Router } from 'express';
import { v4 as uuidv4 } from 'uuid';
import { z } from 'zod';
import { getDb } from '../db/database.js';
import { authenticate, logAudit, type AuthedRequest } from '../middleware/auth.js';
import { dispatchNotification } from '../services/notificationService.js';
import { emitToUsers } from '../services/realtime.js';
import { assessJourneyRisk, haversineKm, type LatLng } from '../services/riskEngine.js';

const router = Router();

function getAuthorisedGuardianUserIds(passengerId: string, journeyId: string): string[] {
  const db = getDb();
  const rows = db
    .prepare(`
      SELECT DISTINCT g.guardian_user_id
      FROM guardians g
      JOIN guardian_permissions gp ON gp.guardian_id = g.id
      WHERE g.passenger_id = ?
        AND g.status = 'active'
        AND g.guardian_user_id IS NOT NULL
        AND gp.is_active = 1
        AND gp.can_receive_alerts = 1
        AND (gp.journey_id IS NULL OR gp.journey_id = ?)
    `)
    .all(passengerId, journeyId) as Array<{ guardian_user_id: string }>;
  return rows.map((r) => r.guardian_user_id);
}

const createJourneySchema = z.object({
  originName: z.string().min(2),
  originLat: z.number(),
  originLng: z.number(),
  destinationName: z.string().min(2),
  destinationLat: z.number(),
  destinationLng: z.number(),
  transportMode: z.enum(['cab', 'auto', 'bus', 'metro', 'train', 'personal', 'walking']),
  vehicleId: z.string().nullable().optional(),
  driverId: z.string().nullable().optional(),
  vehicleRegManual: z.string().nullable().optional(),
  driverNameManual: z.string().nullable().optional(),
  distanceKm: z.number().nonnegative(),
  estimatedDurationMin: z.number().int().positive(),
  estimatedFareInr: z.number().nonnegative().optional(),
  waypoints: z.array(z.object({ lat: z.number(), lng: z.number() })).min(2),
  guardianIds: z.array(z.string()).default([]),
  sharingScope: z.enum(['this_journey', 'recurring', 'temporary']).default('this_journey'),
  isSimulated: z.boolean().default(true),
  checklist: z.array(z.string()).default([]),
});

router.post('/', authenticate, (req: AuthedRequest, res) => {
  const parsed = createJourneySchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid journey activation data', details: parsed.error.flatten() });
    return;
  }

  const d = parsed.data;
  const db = getDb();

  // Check location consent
  const prefs = db.prepare('SELECT location_consent_granted FROM user_preferences WHERE user_id = ?').get(req.user!.id) as
    | { location_consent_granted: number }
    | undefined;
  if (!prefs?.location_consent_granted) {
    db.prepare("UPDATE user_preferences SET location_consent_granted = 1, location_consent_at = datetime('now') WHERE user_id = ?").run(req.user!.id);
    db.prepare(`
      INSERT INTO consent_records (id, user_id, consent_type, granted, purpose)
      VALUES (?, ?, 'location_monitoring', 1, 'Location monitoring consent confirmed upon journey activation')
    `).run(uuidv4(), req.user!.id);
  }

  // Complete any lingering active journeys for clean single-active-journey demo UX
  db.prepare(`
    UPDATE journeys SET status = 'completed', completed_at = datetime('now'), updated_at = datetime('now')
    WHERE passenger_id = ? AND status IN ('active', 'attention_required', 'checkin_requested')
  `).run(req.user!.id);

  const journeyId = uuidv4();
  const etaIso = new Date(Date.now() + d.estimatedDurationMin * 60000).toISOString();

  db.prepare(`
    INSERT INTO journeys (
      id, passenger_id, origin_name, origin_lat, origin_lng, destination_name, destination_lat, destination_lng,
      transport_mode, vehicle_id, driver_id, vehicle_reg_manual, driver_name_manual,
      status, risk_level, risk_explanation, distance_km, estimated_duration_min, estimated_fare_inr,
      eta_iso, started_at, is_simulated
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'active', 'normal', ?, ?, ?, ?, ?, datetime('now'), ?)
  `).run(
    journeyId,
    req.user!.id,
    d.originName,
    d.originLat,
    d.originLng,
    d.destinationName,
    d.destinationLat,
    d.destinationLng,
    d.transportMode,
    d.vehicleId || null,
    d.driverId || null,
    d.vehicleRegManual || null,
    d.driverNameManual || null,
    JSON.stringify(['Journey started. Initial telemetry aligned with planned route.']),
    d.distanceKm,
    d.estimatedDurationMin,
    d.estimatedFareInr ?? null,
    etaIso,
    d.isSimulated ? 1 : 0
  );

  db.prepare(`
    INSERT INTO journey_routes (id, journey_id, route_label, waypoints, checklist, is_selected)
    VALUES (?, ?, 'Active Planned Route', ?, ?, 1)
  `).run(uuidv4(), journeyId, JSON.stringify(d.waypoints), JSON.stringify(d.checklist));

  // Initial location breadcrumb at origin
  db.prepare(`
    INSERT INTO journey_locations (id, journey_id, lat, lng, speed_kmh, accuracy_m, source, network_status, battery_percent)
    VALUES (?, ?, ?, ?, 0, 12, ?, 'online', 86)
  `).run(uuidv4(), journeyId, d.originLat, d.originLng, d.isSimulated ? 'simulated' : 'browser_gps');

  db.prepare(`
    INSERT INTO journey_events (id, journey_id, event_type, title, description, severity)
    VALUES (?, ?, 'started', 'Journey Monitoring Started', ?, 'info')
  `).run(uuidv4(), journeyId, `${d.originName} -> ${d.destinationName} via ${d.transportMode.toUpperCase()}`);

  if (d.vehicleId || d.vehicleRegManual) {
    db.prepare(`
      INSERT INTO journey_events (id, journey_id, event_type, title, description, severity)
      VALUES (?, ?, 'vehicle_verified', 'Transport Details Linked', ?, 'success')
    `).run(uuidv4(), journeyId, `Vehicle: ${d.vehicleRegManual || 'Registry Linked'}`);
  }

  // Create journey-scoped guardian permissions
  for (const guardianId of d.guardianIds) {
    const gRow = db
      .prepare("SELECT id, guardian_user_id, guardian_name FROM guardians WHERE id = ? AND passenger_id = ? AND status = 'active'")
      .get(guardianId, req.user!.id) as { id: string; guardian_user_id: string | null; guardian_name: string } | undefined;
    if (!gRow) continue;

    db.prepare(`
      INSERT INTO guardian_permissions (id, passenger_id, guardian_id, journey_id, sharing_scope, is_active, can_view_live_location, can_view_route, can_view_driver_vehicle, can_view_timeline, can_receive_alerts)
      VALUES (?, ?, ?, ?, ?, 1, 1, 1, 1, 1, 1)
    `).run(uuidv4(), req.user!.id, guardianId, journeyId, d.sharingScope);

    db.prepare(`
      INSERT INTO consent_records (id, user_id, consent_type, granted, target_id, purpose)
      VALUES (?, ?, 'journey_guardian_sharing', 1, ?, ?)
    `).run(uuidv4(), req.user!.id, guardianId, `Authorised sharing for journey ${journeyId} (${d.sharingScope})`);

    db.prepare(`
      INSERT INTO journey_events (id, journey_id, event_type, title, description, severity)
      VALUES (?, ?, 'guardian_notified', 'SafeCircle Notified', ?, 'info')
    `).run(uuidv4(), journeyId, `Authorised guardian ${gRow.guardian_name} notified of journey start.`);

    if (gRow.guardian_user_id) {
      dispatchNotification({
        userId: gRow.guardian_user_id,
        title: `${req.user!.fullName} started a shared journey`,
        message: `${d.originName} -> ${d.destinationName} (${d.transportMode.toUpperCase()}). ${d.isSimulated ? '[Demo Simulation]' : ''}`,
        category: 'journey_started',
        severity: 'info',
        relatedEntityType: 'journey',
        relatedEntityId: journeyId,
      });
    }
  }

  logAudit(req.user!.id, req.user!.role, 'JOURNEY_STARTED', 'journey', journeyId, { mode: d.transportMode, guardians: d.guardianIds.length });

  res.status(201).json({ journeyId, status: 'active', etaIso });
});

router.get('/active', authenticate, (req: AuthedRequest, res) => {
  const db = getDb();
  const journey = db
    .prepare(`
      SELECT * FROM journeys
      WHERE passenger_id = ? AND status IN ('active', 'attention_required', 'checkin_requested', 'emergency')
      ORDER BY created_at DESC LIMIT 1
    `)
    .get(req.user!.id) as Record<string, unknown> | undefined;

  if (!journey) {
    res.json({ activeJourney: null });
    return;
  }

  const details = hydrateJourney(String(journey.id));
  res.json({ activeJourney: details });
});

router.get('/history', authenticate, (req: AuthedRequest, res) => {
  const db = getDb();
  const journeys = db
    .prepare('SELECT * FROM journeys WHERE passenger_id = ? ORDER BY created_at DESC LIMIT 50')
    .all(req.user!.id);
  res.json({ journeys });
});

router.get('/:id', authenticate, (req: AuthedRequest, res) => {
  const db = getDb();
  const journey = db.prepare('SELECT * FROM journeys WHERE id = ?').get(req.params.id) as Record<string, unknown> | undefined;
  if (!journey) {
    res.status(404).json({ error: 'Journey not found' });
    return;
  }
  if (journey.passenger_id !== req.user!.id && req.user!.role !== 'admin') {
    res.status(403).json({ error: 'Not authorised to view this journey' });
    return;
  }
  res.json({ journey: hydrateJourney(req.params.id) });
});

router.get('/:id/safe-stops', authenticate, (req, res) => {
  const db = getDb();
  const journey = db.prepare('SELECT * FROM journeys WHERE id = ?').get(req.params.id) as Record<string, unknown> | undefined;
  if (!journey) {
    res.status(404).json({ error: 'Journey not found' });
    return;
  }

  const latestLoc = db
    .prepare('SELECT lat, lng FROM journey_locations WHERE journey_id = ? ORDER BY recorded_at DESC LIMIT 1')
    .get(req.params.id) as { lat: number; lng: number } | undefined;

  const refPoint = latestLoc || { lat: Number(journey.origin_lat), lng: Number(journey.origin_lng) };
  const stops = db.prepare("SELECT * FROM safety_locations WHERE category != 'helpline'").all() as Array<Record<string, unknown>>;

  const enriched = stops
    .map((s) => ({
      ...s,
      distanceKm: Number(haversineKm(refPoint, { lat: Number(s.lat), lng: Number(s.lng) }).toFixed(2)),
    }))
    .sort((a, b) => a.distanceKm - b.distanceKm);

  res.json({ referencePoint: refPoint, safeStops: enriched });
});

const locationUpdateSchema = z.object({
  lat: z.number().min(-90).max(90),
  lng: z.number().min(-180).max(180),
  speedKmh: z.number().nonnegative().optional(),
  accuracyM: z.number().nonnegative().optional(),
  source: z.enum(['browser_gps', 'simulated']).default('browser_gps'),
  networkStatus: z.string().default('online'),
  batteryPercent: z.number().int().min(0).max(100).optional(),
  stationaryMinutes: z.number().nonnegative().optional(),
  etaDelayMinutes: z.number().nonnegative().optional(),
  transportChanged: z.boolean().optional(),
  gpsInterrupted: z.boolean().optional(),
});

router.post('/:id/location', authenticate, (req: AuthedRequest, res) => {
  const parsed = locationUpdateSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid location update' });
    return;
  }

  const db = getDb();
  const journey = db.prepare('SELECT * FROM journeys WHERE id = ?').get(req.params.id) as Record<string, unknown> | undefined;
  if (!journey || journey.passenger_id !== req.user!.id) {
    res.status(404).json({ error: 'Active journey not found' });
    return;
  }

  const d = parsed.data;
  db.prepare(`
    INSERT INTO journey_locations (id, journey_id, lat, lng, speed_kmh, accuracy_m, source, network_status, battery_percent)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(uuidv4(), req.params.id, d.lat, d.lng, d.speedKmh ?? 24, d.accuracyM ?? 15, d.source, d.networkStatus, d.batteryPercent ?? 82);

  const routeRow = db.prepare('SELECT waypoints FROM journey_routes WHERE journey_id = ? AND is_selected = 1 LIMIT 1').get(req.params.id) as
    | { waypoints: string }
    | undefined;
  const waypoints: LatLng[] = routeRow ? JSON.parse(routeRow.waypoints) : [{ lat: Number(journey.origin_lat), lng: Number(journey.origin_lng) }, { lat: Number(journey.destination_lat), lng: Number(journey.destination_lng) }];

  const pendingAnomalies = db
    .prepare("SELECT COUNT(*) as cnt FROM journey_anomalies WHERE journey_id = ? AND passenger_response = 'pending'")
    .get(req.params.id) as { cnt: number };

  const risk = assessJourneyRisk({
    currentPoint: { lat: d.lat, lng: d.lng },
    plannedRoute: waypoints,
    destination: { lat: Number(journey.destination_lat), lng: Number(journey.destination_lng) },
    speedKmh: d.speedKmh,
    stationaryMinutes: d.stationaryMinutes,
    etaDelayMinutes: d.etaDelayMinutes,
    transportChanged: d.transportChanged,
    gpsInterrupted: d.gpsInterrupted,
    hourOfDay: new Date().getHours(),
    unansweredCheckins: pendingAnomalies.cnt,
    activeSos: journey.status === 'emergency',
  });

  if (journey.status !== 'emergency') {
    db.prepare(`
      UPDATE journeys SET status = ?, risk_level = ?, risk_explanation = ?, updated_at = datetime('now') WHERE id = ?
    `).run(risk.journeyStatus, risk.riskLevel, JSON.stringify(risk.reasons), req.params.id);
  }

  for (const anom of risk.detectedAnomalies) {
    db.prepare(`
      INSERT INTO journey_anomalies (id, journey_id, anomaly_type, severity, explanation, contributing_signals, recommended_action, passenger_response)
      VALUES (?, ?, ?, ?, ?, ?, ?, 'pending')
    `).run(uuidv4(), req.params.id, anom.anomalyType, anom.severity, anom.explanation, JSON.stringify(risk.signals), anom.recommendedAction);

    db.prepare(`
      INSERT INTO journey_events (id, journey_id, event_type, title, description, severity)
      VALUES (?, ?, ?, ?, ?, ?)
    `).run(
      uuidv4(),
      req.params.id,
      anom.anomalyType,
      anom.anomalyType === 'location_interruption'
        ? 'Connectivity / GPS Update Interrupted'
        : anom.anomalyType === 'route_deviation'
        ? 'Route Deviation Noticed'
        : anom.anomalyType === 'unexpected_stop'
        ? 'Unexpected Stop Detected'
        : 'Journey Attention Notice',
      anom.explanation,
      anom.severity === 'high' ? 'alert' : 'warning'
    );
  }

  const guardianUsers = getAuthorisedGuardianUserIds(req.user!.id, req.params.id);
  emitToUsers([req.user!.id, ...guardianUsers], 'journey_update', {
    journeyId: req.params.id,
    location: { lat: d.lat, lng: d.lng, source: d.source, batteryPercent: d.batteryPercent ?? 82, networkStatus: d.networkStatus },
    risk,
  });

  if (risk.detectedAnomalies.length > 0) {
    for (const guId of guardianUsers) {
      const firstAnom = risk.detectedAnomalies[0];
      const isConnectivity = firstAnom.anomalyType === 'location_interruption';
      dispatchNotification({
        userId: guId,
        title: isConnectivity
          ? `Connectivity Notice: ${req.user!.fullName}`
          : `JourneyGuard Check-in: ${req.user!.fullName}`,
        message: isConnectivity
          ? 'Location updates interrupted (connectivity/GPS issue — not automatically an emergency). Last known position preserved.'
          : firstAnom.explanation,
        category: firstAnom.anomalyType,
        severity: isConnectivity ? 'warning' : 'alert',
        relatedEntityType: 'journey',
        relatedEntityId: req.params.id,
      });
    }
  }

  res.json({ updated: true, risk, journey: hydrateJourney(req.params.id) });
});

router.post('/:id/checkin', authenticate, (req: AuthedRequest, res) => {
  const schema = z.object({
    anomalyId: z.string().optional(),
    response: z.enum(['safe_ok', 'needs_help']),
    note: z.string().max(250).optional(),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid check-in response' });
    return;
  }

  const db = getDb();
  const journey = db.prepare('SELECT * FROM journeys WHERE id = ? AND passenger_id = ?').get(req.params.id, req.user!.id) as
    | Record<string, unknown>
    | undefined;
  if (!journey) {
    res.status(404).json({ error: 'Journey not found' });
    return;
  }

  if (parsed.data.anomalyId) {
    db.prepare(`
      UPDATE journey_anomalies SET passenger_response = ?, responded_at = datetime('now') WHERE id = ? AND journey_id = ?
    `).run(parsed.data.response, parsed.data.anomalyId, req.params.id);
  } else {
    db.prepare(`
      UPDATE journey_anomalies SET passenger_response = ?, responded_at = datetime('now') WHERE journey_id = ? AND passenger_response = 'pending'
    `).run(parsed.data.response, req.params.id);
  }

  if (parsed.data.response === 'safe_ok') {
    db.prepare(`
      UPDATE journeys SET status = 'active', risk_level = 'normal', risk_explanation = ?, updated_at = datetime('now') WHERE id = ?
    `).run(JSON.stringify(['Passenger confirmed everything is fine during safety check-in.']), req.params.id);

    db.prepare(`
      INSERT INTO journey_events (id, journey_id, event_type, title, description, severity)
      VALUES (?, ?, 'checkin_confirmed', 'Passenger Confirmed Safe', ?, 'success')
    `).run(uuidv4(), req.params.id, parsed.data.note || 'Passenger confirmed the route change/stop is expected.');

    const guardianUsers = getAuthorisedGuardianUserIds(req.user!.id, req.params.id);
    for (const guId of guardianUsers) {
      dispatchNotification({
        userId: guId,
        title: `${req.user!.fullName} confirmed Safe Check-in`,
        message: 'Passenger responded that everything is okay.',
        category: 'checkin_confirmed',
        severity: 'success',
        relatedEntityType: 'journey',
        relatedEntityId: req.params.id,
      });
    }
  } else {
    db.prepare(`
      INSERT INTO journey_events (id, journey_id, event_type, title, description, severity)
      VALUES (?, ?, 'checkin_needs_help', 'Passenger Requested Assistance', ?, 'critical')
    `).run(uuidv4(), req.params.id, parsed.data.note || 'Passenger indicated assistance may be needed.');
  }

  res.json({ updated: true, journey: hydrateJourney(req.params.id) });
});

router.post('/:id/arrive', authenticate, (req: AuthedRequest, res) => {
  const schema = z.object({
    pin: z.string().optional(),
    proximityConfirmed: z.boolean().default(false),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid arrival confirmation' });
    return;
  }

  const db = getDb();
  const journey = db.prepare('SELECT * FROM journeys WHERE id = ? AND passenger_id = ?').get(req.params.id, req.user!.id) as
    | Record<string, unknown>
    | undefined;
  if (!journey) {
    res.status(404).json({ error: 'Journey not found' });
    return;
  }

  const profile = db.prepare('SELECT safe_arrival_pin FROM user_profiles WHERE user_id = ?').get(req.user!.id) as
    | { safe_arrival_pin: string }
    | undefined;

  let pinVerified = false;
  if (parsed.data.pin) {
    if (profile?.safe_arrival_pin && parsed.data.pin !== profile.safe_arrival_pin) {
      res.status(400).json({ error: `Safe Arrival PIN did not match (Demo default PIN: ${profile.safe_arrival_pin})` });
      return;
    }
    pinVerified = true;
  }

  db.prepare(`
    UPDATE journeys
    SET status = 'completed', risk_level = 'normal', completed_at = datetime('now'), safe_arrival_pin_verified = ?, updated_at = datetime('now')
    WHERE id = ?
  `).run(pinVerified ? 1 : 0, req.params.id);

  db.prepare(`
    INSERT INTO journey_events (id, journey_id, event_type, title, description, severity)
    VALUES (?, ?, 'arrived', 'Safe Arrival Confirmed', ?, 'success')
  `).run(
    uuidv4(),
    req.params.id,
    `Passenger confirmed safe arrival${pinVerified ? ' with Safe Arrival PIN' : ''}${parsed.data.proximityConfirmed ? ' (destination proximity matched)' : ''}. Temporary sharing ended.`
  );

  // End temporary / this_journey guardian sharing
  const guardianUsers = getAuthorisedGuardianUserIds(req.user!.id, req.params.id);
  db.prepare(`
    UPDATE guardian_permissions
    SET is_active = 0, revoked_at = datetime('now'), updated_at = datetime('now')
    WHERE passenger_id = ? AND (journey_id = ? OR sharing_scope IN ('this_journey', 'temporary')) AND sharing_scope != 'recurring'
  `).run(req.user!.id, req.params.id);

  for (const guId of guardianUsers) {
    dispatchNotification({
      userId: guId,
      title: `Safe Arrival: ${req.user!.fullName}`,
      message: `${req.user!.fullName} has arrived safely at ${journey.destination_name}. Temporary journey sharing is now closed.`,
      category: 'safe_arrival',
      severity: 'success',
      relatedEntityType: 'journey',
      relatedEntityId: req.params.id,
    });
  }

  emitToUsers([req.user!.id, ...guardianUsers], 'journey_completed', { journeyId: req.params.id });
  logAudit(req.user!.id, req.user!.role, 'JOURNEY_SAFE_ARRIVAL', 'journey', req.params.id, { pinVerified });

  res.json({ completed: true, pinVerified, journey: hydrateJourney(req.params.id) });
});

export function hydrateJourney(journeyId: string): Record<string, unknown> | null {
  const db = getDb();
  const journey = db.prepare('SELECT * FROM journeys WHERE id = ?').get(journeyId) as Record<string, unknown> | undefined;
  if (!journey) return null;

  const route = db.prepare('SELECT * FROM journey_routes WHERE journey_id = ? AND is_selected = 1 LIMIT 1').get(journeyId) as
    | Record<string, unknown>
    | undefined;
  const locations = db
    .prepare('SELECT * FROM journey_locations WHERE journey_id = ? ORDER BY recorded_at ASC')
    .all(journeyId);
  const events = db
    .prepare('SELECT * FROM journey_events WHERE journey_id = ? ORDER BY created_at ASC')
    .all(journeyId);
  const anomalies = db
    .prepare('SELECT * FROM journey_anomalies WHERE journey_id = ? ORDER BY created_at DESC')
    .all(journeyId);
  const vehicle = journey.vehicle_id
    ? db.prepare('SELECT * FROM vehicle_records WHERE id = ?').get(String(journey.vehicle_id))
    : null;
  const driver = journey.driver_id
    ? db.prepare('SELECT * FROM driver_records WHERE id = ?').get(String(journey.driver_id))
    : null;

  return {
    ...journey,
    risk_explanation: JSON.parse(String(journey.risk_explanation || '[]')),
    route: route
      ? {
          ...route,
          waypoints: JSON.parse(String(route.waypoints || '[]')),
          checklist: JSON.parse(String(route.checklist || '[]')),
        }
      : null,
    locations,
    events,
    anomalies: anomalies.map((a: Record<string, unknown>) => ({
      ...a,
      contributing_signals: JSON.parse(String(a.contributing_signals || '[]')),
    })),
    vehicle,
    driver,
  };
}

export default router;
