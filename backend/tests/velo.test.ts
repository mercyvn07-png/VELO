import assert from 'node:assert/strict';
import http from 'node:http';
import { DatabaseSync } from 'node:sqlite';
import { after, before, describe, it } from 'node:test';
import { createApp } from '../src/app.js';
import { setDbForTesting } from '../src/db/database.js';
import { seedDatabase } from '../src/db/seed.js';
import { initSqliteSchema } from '../src/db/sqliteSchema.js';

let server: http.Server;
let baseUrl: string;
let passengerToken: string;
let guardianToken: string;
let adminToken: string;

async function api(path: string, options: RequestInit = {}, token?: string) {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(options.headers as Record<string, string> | undefined),
  };
  if (token) headers.Authorization = `Bearer ${token}`;
  const res = await fetch(`${baseUrl}${path}`, { ...options, headers });
  const data = (await res.json()) as Record<string, any>;
  return { status: res.status, data };
}

before(async () => {
  const db = new DatabaseSync(':memory:');
  initSqliteSchema(db);
  seedDatabase(db, true);
  setDbForTesting(db);

  const app = createApp();
  await new Promise<void>((resolve) => {
    server = app.listen(0, () => {
      const addr = server.address();
      if (addr && typeof addr === 'object') {
        baseUrl = `http://127.0.0.1:${addr.port}/api/v1`;
      }
      resolve();
    });
  });
});

after(async () => {
  await new Promise<void>((resolve) => server.close(() => resolve()));
});

describe('VELO End-to-End API Integration Suite', () => {
  it('authenticates passenger, guardian, and admin accounts and blocks unauthenticated requests', async () => {
    const unauth = await api('/journeys/active');
    assert.equal(unauth.status, 401);

    const pLogin = await api('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email: 'ananya@velo.demo', password: 'VeloDemo@2026' }),
    });
    assert.equal(pLogin.status, 200);
    assert.equal(pLogin.data.user.role, 'passenger');
    passengerToken = pLogin.data.token;

    const gLogin = await api('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email: 'meera@velo.demo', password: 'VeloDemo@2026' }),
    });
    assert.equal(gLogin.status, 200);
    assert.equal(gLogin.data.user.role, 'guardian');
    guardianToken = gLogin.data.token;

    const aLogin = await api('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email: 'admin@velo.demo', password: 'VeloAdmin@2026' }),
    });
    assert.equal(aLogin.status, 200);
    assert.equal(aLogin.data.user.role, 'admin');
    adminToken = aLogin.data.token;
  });

  it('registers a new passenger, enforces password length, and verifies demo OTP', async () => {
    const bad = await api('/auth/register', {
      method: 'POST',
      body: JSON.stringify({ email: 'bad@velo.demo', password: '123', fullName: 'X', privacyAccepted: true }),
    });
    assert.equal(bad.status, 400);

    const reg = await api('/auth/register', {
      method: 'POST',
      body: JSON.stringify({
        email: 'newuser@velo.demo',
        phone: '+919900112233',
        password: 'StrongPassword@1',
        fullName: 'Lakshmi Sundaram',
        role: 'passenger',
        preferredLanguage: 'ta',
        privacyAccepted: true,
      }),
    });
    assert.equal(reg.status, 201);
    const otpRes = await api('/auth/verify-otp', { method: 'POST', body: JSON.stringify({ otp: '123456' }) }, reg.data.token);
    assert.equal(otpRes.status, 200);
    assert.equal(otpRes.data.verified, true);
  });

  it('plans a journey, checks fare fairness, and verifies demo vehicle plates cleanly', async () => {
    const plan = await api(
      '/planner/analyze',
      {
        method: 'POST',
        body: JSON.stringify({
          originName: 'Guindy Metro Station',
          originLat: 13.0096,
          originLng: 80.2132,
          destinationName: 'Tidel Park, Taramani',
          destinationLat: 12.9896,
          destinationLng: 80.2484,
          preferredMode: 'cab',
        }),
      },
      passengerToken
    );
    assert.equal(plan.status, 200);
    assert.ok(plan.data.transportComparisons.length >= 5);
    assert.ok(plan.data.routeOptions.length >= 2);

    const fare = await api(
      '/planner/fare-check',
      {
        method: 'POST',
        body: JSON.stringify({ mode: 'auto', distanceKm: 5, quotedFareInr: 250, additionalChargesInr: 0, isNightHours: false }),
      },
      passengerToken
    );
    assert.equal(fare.status, 200);
    assert.equal(fare.data.warningLevel, 'possible_overcharge');

    const greenPlate = await api('/verify/lookup', { method: 'POST', body: JSON.stringify({ registrationNumber: 'TN 09 AB 1234' }) }, passengerToken);
    assert.equal(greenPlate.status, 200);
    assert.equal(greenPlate.data.statusCode, 'green');
    assert.equal(greenPlate.data.isOfficialVerification, false);

    const unknownPlate = await api('/verify/lookup', { method: 'POST', body: JSON.stringify({ registrationNumber: 'TN99ZZ0000' }) }, passengerToken);
    assert.equal(unknownPlate.status, 200);
    assert.equal(unknownPlate.data.statusCode, 'grey');
  });

  it('runs JourneyGuard lifecycle: start -> consent-gated Guardian view -> deviation anomaly -> check-in -> safe arrival', async () => {
    const start = await api(
      '/journeys',
      {
        method: 'POST',
        body: JSON.stringify({
          originName: 'Guindy Metro Station',
          originLat: 13.0096,
          originLng: 80.2132,
          destinationName: 'Tidel Park',
          destinationLat: 12.9896,
          destinationLng: 80.2484,
          transportMode: 'cab',
          vehicleRegManual: 'TN09AB1234',
          distanceKm: 5.8,
          estimatedDurationMin: 20,
          waypoints: [
            { lat: 13.0096, lng: 80.2132 },
            { lat: 12.9896, lng: 80.2484 },
          ],
          guardianIds: ['22222222-2222-4222-8222-222222222201'],
          sharingScope: 'this_journey',
          isSimulated: true,
        }),
      },
      passengerToken
    );
    assert.equal(start.status, 201);
    const journeyId = start.data.journeyId;

    // Guardian can view authorised shared journey
    const gDash = await api('/safecircle/guardian/dashboard', {}, guardianToken);
    assert.equal(gDash.status, 200);
    assert.equal(gDash.data.sharedJourneys.length, 1);

    // Passenger role cannot access guardian dashboard
    const forbiddenDash = await api('/safecircle/guardian/dashboard', {}, passengerToken);
    assert.equal(forbiddenDash.status, 403);

    // Simulate route deviation
    const dev = await api(
      `/journeys/${journeyId}/location`,
      {
        method: 'POST',
        body: JSON.stringify({ lat: 13.025, lng: 80.22, source: 'simulated', speedKmh: 30 }),
      },
      passengerToken
    );
    assert.equal(dev.status, 200);
    assert.equal(dev.data.risk.journeyStatus, 'checkin_requested');
    assert.ok(dev.data.risk.detectedAnomalies.length >= 1);

    // Passenger confirms safe check-in
    const checkin = await api(
      `/journeys/${journeyId}/checkin`,
      { method: 'POST', body: JSON.stringify({ response: 'safe_ok', note: 'Traffic diversion' }) },
      passengerToken
    );
    assert.equal(checkin.status, 200);
    assert.equal(checkin.data.journey.status, 'active');

    // Safe Arrival with wrong PIN fails, correct PIN succeeds
    const wrongPin = await api(`/journeys/${journeyId}/arrive`, { method: 'POST', body: JSON.stringify({ pin: '0000' }) }, passengerToken);
    assert.equal(wrongPin.status, 400);

    const arrive = await api(`/journeys/${journeyId}/arrive`, { method: 'POST', body: JSON.stringify({ pin: '2580', proximityConfirmed: true }) }, passengerToken);
    assert.equal(arrive.status, 200);
    assert.equal(arrive.data.completed, true);
  });

  it('activates SOS, notifies cascade, allows guardian acknowledgement, and resolves', async () => {
    const sos = await api(
      '/emergency/sos',
      {
        method: 'POST',
        body: JSON.stringify({ silentMode: true, lat: 13.005, lng: 80.225, locationLabel: 'Near Guindy', locationIsLive: true }),
      },
      passengerToken
    );
    assert.equal(sos.status, 201);
    assert.equal(sos.data.status, 'active');
    assert.ok(sos.data.acknowledgements.length >= 2);

    const ack = await api(
      '/safecircle/guardian/acknowledge',
      { method: 'POST', body: JSON.stringify({ emergencyEventId: sos.data.id, note: 'Calling Ananya now' }) },
      guardianToken
    );
    assert.equal(ack.status, 200);

    const resolve = await api(`/emergency/sos/${sos.data.id}/resolve`, { method: 'POST', body: JSON.stringify({ falseAlarm: false }) }, passengerToken);
    assert.equal(resolve.status, 200);
    assert.equal(resolve.data.status, 'resolved');
  });

  it('submits community reports in English/Tamil, detects duplicates, and enforces admin moderation', async () => {
    const first = await api(
      '/community/reports',
      {
        method: 'POST',
        body: JSON.stringify({
          category: 'unsafe_pickup',
          transportMode: 'auto',
          locationName: 'Adyar Signal Corner',
          lat: 13.0012,
          lng: 80.2565,
          incidentAt: '2026-11-25T21:00:00Z',
          description: 'Streetlights near the Adyar corner stop were completely out tonight making pickup difficult.',
          language: 'en',
        }),
      },
      passengerToken
    );
    assert.equal(first.status, 201);
    assert.equal(first.data.duplicateFlag, false);

    // Near-duplicate submission triggers duplicate detector
    const dup = await api(
      '/community/reports',
      {
        method: 'POST',
        body: JSON.stringify({
          category: 'unsafe_pickup',
          transportMode: 'auto',
          locationName: 'Adyar Signal Corner',
          lat: 13.0013,
          lng: 80.2566,
          incidentAt: '2026-11-25T21:15:00Z',
          description: 'Streetlights near the Adyar corner stop were completely out tonight making pickup difficult and dark.',
          language: 'en',
        }),
      },
      passengerToken
    );
    assert.equal(dup.status, 201);
    assert.equal(dup.data.duplicateFlag, true);

    // Non-admin blocked from moderation
    const blocked = await api('/admin/overview', {}, passengerToken);
    assert.equal(blocked.status, 403);

    // Admin moderates first report to corroborated
    const review = await api(
      `/admin/moderation/reports/${first.data.id}/review`,
      { method: 'POST', body: JSON.stringify({ decision: 'corroborated', rationale: 'Verified by multiple lighting checks.' }) },
      adminToken
    );
    assert.equal(review.status, 200);
    assert.equal(review.data.status, 'corroborated');
  });

  it('supports sequential SOS escalation, last-known-location telemetry, and honest delivery states', async () => {
    const sos = await api(
      '/emergency/sos',
      {
        method: 'POST',
        body: JSON.stringify({
          silentMode: true,
          lat: 13.0085,
          lng: 80.2201,
          accuracyM: 22,
          locationLabel: 'Guindy Arterial Road',
          locationIsLive: true,
          networkStatus: '4g',
          batteryPercent: 18,
          escalationIntervalSec: 30,
        }),
      },
      passengerToken
    );
    assert.equal(sos.status, 201);
    assert.equal(sos.data.escalation_stage, 1);
    assert.equal(sos.data.battery_percent, 18);
    assert.equal(sos.data.emergencyCard.locationFreshness, 'current');
    assert.equal(sos.data.acknowledgements[0].attempt_status, 'delivered_confirmed');
    assert.equal(sos.data.acknowledgements[1].attempt_status, 'alert_initiated');

    // Escalate sequentially to contact #2
    const esc = await api(`/emergency/sos/${sos.data.id}/escalate`, { method: 'POST' }, passengerToken);
    assert.equal(esc.status, 200);
    assert.equal(esc.data.escalation_stage, 2);
    assert.equal(esc.data.acknowledgements[0].attempt_status, 'escalation_in_progress');

    // Simulate signal drop during SOS
    const drop = await api(
      `/emergency/sos/${sos.data.id}/telemetry`,
      {
        method: 'POST',
        body: JSON.stringify({ trackingInterrupted: true, networkStatus: 'offline', batteryPercent: 14 }),
      },
      passengerToken
    );
    assert.equal(drop.status, 200);
    assert.equal(drop.data.location_is_live, 0);
    assert.equal(drop.data.location_freshness, 'delayed');

    // Mark delivery_failed on contact #2
    const secondAckId = drop.data.acknowledgements[1].id;
    const failed = await api(
      `/emergency/sos/${sos.data.id}/acknowledgements/${secondAckId}/status`,
      { method: 'POST', body: JSON.stringify({ attemptStatus: 'delivery_failed' }) },
      passengerToken
    );
    assert.equal(failed.status, 200);
    assert.equal(failed.data.acknowledgements[1].attempt_status, 'delivery_failed');

    await api(`/emergency/sos/${sos.data.id}/resolve`, { method: 'POST', body: JSON.stringify({ falseAlarm: false }) }, passengerToken);
  });

  it('creates private LegalAid FIR drafts without inventing details, allows editing/ref recording, and blocks unauthorized access', async () => {
    const res = await api('/legalaid/resources', {}, passengerToken);
    assert.equal(res.status, 200);
    assert.ok(res.data.resources.length >= 4);

    const stations = await api('/legalaid/police-stations?lat=13.0096&lng=80.2132', {}, passengerToken);
    assert.equal(stations.status, 200);
    assert.ok(stations.data.stations.length >= 1);

    const created = await api(
      '/legalaid/drafts',
      {
        method: 'POST',
        body: JSON.stringify({
          incidentType: 'Transit Harassment',
          incidentDate: '2026-11-27',
          incidentTime: '20:15',
          incidentLocation: 'Guindy Metro Gate 2',
          userDescription: 'A stranger followed me from the platform exit towards the main road and refused to step back.',
          evidenceRefs: ['Metro CCTV Gate 2 timestamp 20:15'],
        }),
      },
      passengerToken
    );
    assert.equal(created.status, 201);
    assert.ok(created.data.draft.draft_text.includes('NOT a registered FIR'));
    assert.ok(created.data.draft.draft_text.includes('refused to step back'));

    // Guardian cannot access passenger private FIR drafts
    const gDrafts = await api('/legalaid/drafts', {}, guardianToken);
    assert.equal(gDrafts.status, 200);
    assert.equal(gDrafts.data.drafts.length, 0);

    // Edit draft & record official reference number
    const updated = await api(
      `/legalaid/drafts/${created.data.draft.id}`,
      {
        method: 'PUT',
        body: JSON.stringify({ officialReferenceNumber: 'CSR/2026/991' }),
      },
      passengerToken
    );
    assert.equal(updated.status, 200);
    assert.equal(updated.data.draft.status, 'submitted_externally');

    const del = await api(`/legalaid/drafts/${created.data.draft.id}`, { method: 'DELETE' }, passengerToken);
    assert.equal(del.status, 200);
  });

  it('manages saved/recent locations, Mobility Scorecard ETA/walking distance, EmpowerHer, and health transparency audit', async () => {
    const saved = await api('/locations/saved', {}, passengerToken);
    assert.equal(saved.status, 200);
    assert.ok(saved.data.places.length >= 3);

    const addSaved = await api(
      '/locations/saved',
      {
        method: 'POST',
        body: JSON.stringify({ label: 'Library', category: 'custom', address: 'Anna Centenary Library', lat: 13.0169, lng: 80.2397 }),
      },
      passengerToken
    );
    assert.equal(addSaved.status, 201);

    const recent = await api(
      '/locations/recent',
      { method: 'POST', body: JSON.stringify({ address: 'Anna Centenary Library', lat: 13.0169, lng: 80.2397, source: 'saved' }) },
      passengerToken
    );
    assert.equal(recent.status, 201);

    const scorecard = await api(
      '/planner/analyze',
      {
        method: 'POST',
        body: JSON.stringify({
          originName: 'Guindy Metro Station',
          originLat: 13.0096,
          originLng: 80.2132,
          destinationName: 'Tidel Park',
          destinationLat: 12.9896,
          destinationLng: 80.2484,
          travelDate: '2026-11-27',
          departureTime: '21:30',
          priority: 'lowest_cost',
        }),
      },
      passengerToken
    );
    assert.equal(scorecard.status, 200);
    assert.ok(scorecard.data.briefing.estimatedArrivalIso);
    assert.ok(scorecard.data.transportComparisons[0].walkingDistanceKm !== undefined);
    assert.equal(scorecard.data.transportComparisons[0].estimatedFareInr, 0);

    const emp = await api('/empower/opportunities', {}, passengerToken);
    assert.equal(emp.status, 200);
    assert.ok(emp.data.opportunities.length >= 4);
    const bm = await api(`/empower/opportunities/${emp.data.opportunities[0].id}/bookmark`, { method: 'POST' }, passengerToken);
    assert.equal(bm.status, 200);
    assert.equal(bm.data.bookmarked, true);

    const health = await api('/health');
    assert.equal(health.status, 200);
    assert.ok(Array.isArray(health.data.featureAudit));
    assert.ok(health.data.featureAudit.length >= 8);
  });
});
