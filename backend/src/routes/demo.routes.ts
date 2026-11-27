import { Router } from 'express';
import { v4 as uuidv4 } from 'uuid';
import { env } from '../config/env.js';
import { getDb } from '../db/database.js';
import { DEMO_IDS, seedDatabase } from '../db/seed.js';
import { authenticate, type AuthedRequest } from '../middleware/auth.js';
import { dispatchNotification } from '../services/notificationService.js';
import { emitToUsers } from '../services/realtime.js';
import { assessJourneyRisk, type LatLng } from '../services/riskEngine.js';
import { hydrateJourney } from './journey.routes.js';

const router = Router();

router.use(authenticate);

function getActiveOrCreateDemoJourney(userId: string): Record<string, unknown> {
  const db = getDb();
  let journey = db
    .prepare("SELECT * FROM journeys WHERE passenger_id = ? AND status IN ('active', 'attention_required', 'checkin_requested', 'emergency') ORDER BY created_at DESC LIMIT 1")
    .get(userId) as Record<string, unknown> | undefined;

  if (!journey) {
    const journeyId = uuidv4();
    const waypoints: LatLng[] = [
      { lat: 13.0096, lng: 80.2132 }, // Guindy Metro
      { lat: 13.0012, lng: 80.2310 },
      { lat: 12.9950, lng: 80.2410 },
      { lat: 12.9896, lng: 80.2484 }, // Tidel Park
    ];
    const etaIso = new Date(Date.now() + 20 * 60000).toISOString();

    db.prepare(`
      INSERT INTO journeys (id, passenger_id, origin_name, origin_lat, origin_lng, destination_name, destination_lat, destination_lng, transport_mode, vehicle_id, driver_id, vehicle_reg_manual, driver_name_manual, status, risk_level, risk_explanation, distance_km, estimated_duration_min, estimated_fare_inr, eta_iso, started_at, is_simulated)
      VALUES (?, ?, 'Guindy Metro Station', 13.0096, 80.2132, 'Tidel Park, Taramani', 12.9896, 80.2484, 'cab', ?, ?, 'TN09AB1234', 'Karthik Venkatesh (Demo)', 'active', 'normal', ?, 5.8, 20, 165, ?, datetime('now'), 1)
    `).run(journeyId, userId, DEMO_IDS.vehicleGreen, DEMO_IDS.driverGreen, JSON.stringify(['Demo simulation journey started along Guindy -> Tidel Park corridor.']), etaIso);

    db.prepare("INSERT INTO journey_routes (id, journey_id, route_label, waypoints, is_selected) VALUES (?, ?, 'Demo Arterial Route', ?, 1)").run(
      uuidv4(),
      journeyId,
      JSON.stringify(waypoints)
    );
    db.prepare("INSERT INTO journey_locations (id, journey_id, lat, lng, speed_kmh, source, battery_percent) VALUES (?, ?, 13.0096, 80.2132, 26, 'simulated', 88)").run(
      uuidv4(),
      journeyId
    );
    db.prepare("INSERT INTO journey_events (id, journey_id, event_type, title, description, severity) VALUES (?, ?, 'started', 'Demo Journey Started', 'Simulated telemetry initiated for Guindy Metro -> Tidel Park.', 'info')").run(
      uuidv4(),
      journeyId
    );

    // Notify linked active guardians
    const guardians = db.prepare("SELECT id, guardian_user_id FROM guardians WHERE passenger_id = ? AND status = 'active'").all(userId) as Array<{
      id: string;
      guardian_user_id: string | null;
    }>;
    for (const g of guardians) {
      db.prepare(`
        INSERT INTO guardian_permissions (id, passenger_id, guardian_id, journey_id, sharing_scope, is_active, can_view_live_location, can_view_route, can_view_driver_vehicle, can_view_timeline, can_receive_alerts)
        VALUES (?, ?, ?, ?, 'this_journey', 1, 1, 1, 1, 1, 1)
      `).run(uuidv4(), userId, g.id, journeyId);
      if (g.guardian_user_id) {
        dispatchNotification({
          userId: g.guardian_user_id,
          title: 'Demo Journey Shared',
          message: 'Passenger started a simulated demo journey from Guindy Metro to Tidel Park.',
          category: 'journey_started',
          severity: 'info',
          relatedEntityType: 'journey',
          relatedEntityId: journeyId,
        });
      }
    }

    journey = db.prepare('SELECT * FROM journeys WHERE id = ?').get(journeyId) as Record<string, unknown>;
  }

  return journey;
}

router.post('/simulate', (req: AuthedRequest, res) => {
  if (!env.demoMode) {
    res.status(403).json({ error: 'Demo simulator is disabled when VELO_DEMO_MODE=false' });
    return;
  }

  const action = String(req.body?.action || '');
  const db = getDb();

  if (action === 'reset_demo') {
    seedDatabase(db, true);
    res.json({ reset: true, message: 'Demo database reset to clean initial state.' });
    return;
  }

  const journey = getActiveOrCreateDemoJourney(req.user!.id);
  const journeyId = String(journey.id);
  const routeRow = db.prepare('SELECT waypoints FROM journey_routes WHERE journey_id = ? LIMIT 1').get(journeyId) as
    | { waypoints: string }
    | undefined;
  const waypoints: LatLng[] = routeRow ? JSON.parse(routeRow.waypoints) : [{ lat: 13.0096, lng: 80.2132 }, { lat: 12.9896, lng: 80.2484 }];

  const guardianUsers = db
    .prepare("SELECT DISTINCT g.guardian_user_id FROM guardians g JOIN guardian_permissions gp ON gp.guardian_id = g.id WHERE g.passenger_id = ? AND g.status = 'active' AND gp.is_active = 1 AND g.guardian_user_id IS NOT NULL")
    .all(req.user!.id)
    .map((r: unknown) => (r as { guardian_user_id: string }).guardian_user_id);

  let lat = 13.0012;
  let lng = 80.2310;
  let stationaryMinutes = 0;
  let etaDelayMinutes = 0;
  let gpsInterrupted = false;
  let speedKmh = 28;

  if (action === 'start_demo') {
    res.json({ action, message: 'Demo journey active (Simulated GPS)', journey: hydrateJourney(journeyId) });
    return;
  } else if (action === 'advance_route') {
    const locs = db.prepare('SELECT COUNT(*) as cnt FROM journey_locations WHERE journey_id = ?').get(journeyId) as { cnt: number };
    const idx = Math.min(waypoints.length - 1, locs.cnt % waypoints.length);
    lat = waypoints[idx].lat;
    lng = waypoints[idx].lng;
    db.prepare("INSERT INTO journey_events (id, journey_id, event_type, title, description, severity) VALUES (?, ?, 'location_updated', 'Simulated Route Progress', 'Vehicle moved along planned arterial route (Demo).', 'info')").run(
      uuidv4(),
      journeyId
    );
  } else if (action === 'route_deviation') {
    lat = 13.0215; // ~1.7 km off Guindy -> Tidel Park corridor
    lng = 80.2225;
  } else if (action === 'unexpected_stop') {
    lat = 12.9965;
    lng = 80.2360;
    speedKmh = 0;
    stationaryMinutes = 9;
  } else if (action === 'eta_delay') {
    lat = 12.9980;
    lng = 80.2340;
    etaDelayMinutes = 18;
    const newEta = new Date(Date.now() + 38 * 60000).toISOString();
    db.prepare('UPDATE journeys SET eta_iso = ? WHERE id = ?').run(newEta, journeyId);
  } else if (action === 'gps_interruption') {
    lat = 13.0012;
    lng = 80.2310;
    gpsInterrupted = true;
  } else if (action === 'safe_arrival') {
    db.prepare("UPDATE journeys SET status = 'completed', risk_level = 'normal', completed_at = datetime('now'), safe_arrival_pin_verified = 1 WHERE id = ?").run(journeyId);
    db.prepare("INSERT INTO journey_events (id, journey_id, event_type, title, description, severity) VALUES (?, ?, 'arrived', 'Simulated Safe Arrival', 'Passenger arrived safely at destination (Demo Simulation).', 'success')").run(
      uuidv4(),
      journeyId
    );
    for (const guId of guardianUsers) {
      dispatchNotification({
        userId: guId,
        title: `Safe Arrival (Demo): ${req.user!.fullName}`,
        message: 'Simulated journey completed safely.',
        category: 'safe_arrival',
        severity: 'success',
        relatedEntityType: 'journey',
        relatedEntityId: journeyId,
      });
    }
    res.json({ action, journey: hydrateJourney(journeyId) });
    return;
  } else {
    res.status(400).json({ error: 'Unknown simulation action' });
    return;
  }

  db.prepare(`
    INSERT INTO journey_locations (id, journey_id, lat, lng, speed_kmh, accuracy_m, source, network_status, battery_percent)
    VALUES (?, ?, ?, ?, ?, 18, 'simulated', ?, 79)
  `).run(uuidv4(), journeyId, lat, lng, speedKmh, gpsInterrupted ? 'interrupted' : 'online');

  const risk = assessJourneyRisk({
    currentPoint: { lat, lng },
    plannedRoute: waypoints,
    destination: { lat: Number(journey.destination_lat), lng: Number(journey.destination_lng) },
    speedKmh,
    stationaryMinutes,
    etaDelayMinutes,
    gpsInterrupted,
    hourOfDay: new Date().getHours(),
  });

  db.prepare("UPDATE journeys SET status = ?, risk_level = ?, risk_explanation = ?, updated_at = datetime('now') WHERE id = ?").run(
    risk.journeyStatus,
    risk.riskLevel,
    JSON.stringify(risk.reasons),
    journeyId
  );

  for (const anom of risk.detectedAnomalies) {
    db.prepare(`
      INSERT INTO journey_anomalies (id, journey_id, anomaly_type, severity, explanation, contributing_signals, recommended_action, passenger_response)
      VALUES (?, ?, ?, ?, ?, ?, ?, 'pending')
    `).run(uuidv4(), journeyId, anom.anomalyType, anom.severity, anom.explanation, JSON.stringify(risk.signals), anom.recommendedAction);

    db.prepare(`
      INSERT INTO journey_events (id, journey_id, event_type, title, description, severity)
      VALUES (?, ?, ?, ?, ?, ?)
    `).run(uuidv4(), journeyId, anom.anomalyType, `[Demo] ${anom.anomalyType.replace('_', ' ')}`, anom.explanation, anom.severity === 'high' ? 'alert' : 'warning');
  }

  emitToUsers([req.user!.id, ...guardianUsers], 'journey_update', { journeyId, action, risk });

  if (risk.detectedAnomalies.length > 0) {
    for (const guId of guardianUsers) {
      dispatchNotification({
        userId: guId,
        title: `[Demo Simulation] ${risk.detectedAnomalies[0].anomalyType.replace('_', ' ')}`,
        message: risk.detectedAnomalies[0].explanation,
        category: risk.detectedAnomalies[0].anomalyType,
        severity: gpsInterrupted ? 'warning' : 'alert',
        relatedEntityType: 'journey',
        relatedEntityId: journeyId,
      });
    }
  }

  res.json({ action, risk, journey: hydrateJourney(journeyId) });
});

export default router;
