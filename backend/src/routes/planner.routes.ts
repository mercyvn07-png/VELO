import { Router } from 'express';
import { z } from 'zod';
import { getDb } from '../db/database.js';
import { authenticate, type AuthedRequest } from '../middleware/auth.js';
import { haversineKm } from '../services/riskEngine.js';

const router = Router();

export const DEMO_PLACES = [
  { id: 'pl-guindy', name: 'Guindy Metro Station', area: 'Guindy', lat: 13.0096, lng: 80.2132, lighting: 'Well-lit transit hub', footfall: 'High' },
  { id: 'pl-tidel', name: 'Tidel Park (OMR)', area: 'Taramani', lat: 12.9896, lng: 80.2484, lighting: 'Well-lit IT corridor', footfall: 'High' },
  { id: 'pl-tnagar', name: 'T. Nagar Bus Terminus', area: 'T. Nagar', lat: 13.0418, lng: 80.2341, lighting: 'Busy commercial hub', footfall: 'High' },
  { id: 'pl-adyar', name: 'Adyar Depot / LB Road', area: 'Adyar', lat: 13.0012, lng: 80.2565, lighting: 'Main arterial road', footfall: 'Medium-High' },
  { id: 'pl-velachery', name: 'Velachery MRTS Station', area: 'Velachery', lat: 12.9791, lng: 80.2212, lighting: 'Mixed — use main gate after 21:00', footfall: 'Medium' },
  { id: 'pl-central', name: 'Chennai Central Railway Station', area: 'Park Town', lat: 13.0827, lng: 80.2707, lighting: '24x7 Railway Police presence', footfall: 'Very High' },
  { id: 'pl-annasalai', name: 'Thousand Lights Metro (Anna Salai)', area: 'Anna Salai', lat: 13.0588, lng: 80.2581, lighting: 'Well-lit main road', footfall: 'High' },
];

const MODE_CHECKLISTS: Record<string, Array<{ id: string; text: string }>> = {
  cab: [
    { id: 'c1', text: 'Verify vehicle registration plate via VELO Verify Transport before opening the door.' },
    { id: 'c2', text: 'Confirm driver name and trip PIN with the driver verbally from outside the cab.' },
    { id: 'c3', text: 'Check child-lock and rear-door handles before seating.' },
    { id: 'c4', text: 'Share active journey with at least one SafeCircle guardian.' },
  ],
  auto: [
    { id: 'a1', text: 'Capture or enter the yellow-black plate number in Verify Transport.' },
    { id: 'a2', text: 'Confirm estimated fare range in Fare Fairness Checker before boarding.' },
    { id: 'a3', text: 'Sit on the kerbside side when possible and keep JourneyGuard active.' },
  ],
  bus: [
    { id: 'b1', text: 'Board at well-lit, busy bus bays rather than isolated stops.' },
    { id: 'b2', text: 'Prefer front/women-reserved seating near the conductor or exit.' },
    { id: 'b3', text: 'Identify the next Safe Stop transit hub ahead of your destination.' },
  ],
  metro: [
    { id: 'm1', text: 'Use designated women-only coach (first coach) during late hours.' },
    { id: 'm2', text: 'Plan your last-mile pickup from the lit main station gate.' },
  ],
  train: [
    { id: 't1', text: 'Board women-designated compartments near station security booths.' },
    { id: 't2', text: 'Keep 1512 (Railway Helpline) and 112 accessible on your Emergency Card.' },
  ],
  personal: [
    { id: 'p1', text: 'Share ETA and planned route with SafeCircle before starting.' },
    { id: 'p2', text: 'Verify fuel/battery level and avoid unlit shortcuts.' },
  ],
  walking: [
    { id: 'w1', text: 'Stay on well-lit arterial pavements with open shops or transit visibility.' },
    { id: 'w2', text: 'Enable short check-in intervals (5 min) in JourneyGuard.' },
  ],
};

router.get('/places', (_req, res) => {
  res.json({ places: DEMO_PLACES, note: 'Sample Chennai demonstration locations; manual map coordinates are also supported.' });
});

const planSchema = z.object({
  originName: z.string().min(2),
  originLat: z.number().min(-90).max(90),
  originLng: z.number().min(-180).max(180),
  destinationName: z.string().min(2),
  destinationLat: z.number().min(-90).max(90),
  destinationLng: z.number().min(-180).max(180),
  travelTimeIso: z.string().optional(),
  travelDate: z.string().optional(),
  departureTime: z.string().optional(),
  preferredMode: z.enum(['cab', 'auto', 'bus', 'metro', 'train', 'personal', 'walking']).default('cab'),
  priority: z.enum(['balanced', 'fastest', 'lowest_cost', 'lighting_activity']).default('balanced'),
  stopsCount: z.number().int().min(0).max(5).default(0),
  preferences: z.array(z.string()).default([]),
});

router.post('/analyze', authenticate, (req: AuthedRequest, res) => {
  const parsed = planSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid journey plan parameters', details: parsed.error.flatten() });
    return;
  }

  const d = parsed.data;
  const straightKm = Math.max(0.8, haversineKm({ lat: d.originLat, lng: d.originLng }, { lat: d.destinationLat, lng: d.destinationLng }));
  const roadKm = Number((straightKm * 1.28 + d.stopsCount * 0.6).toFixed(2));

  let travelDate = new Date();
  if (d.travelDate && d.departureTime) {
    const combined = new Date(`${d.travelDate}T${d.departureTime}`);
    if (!Number.isNaN(combined.getTime())) travelDate = combined;
  } else if (d.travelTimeIso) {
    const parsedDt = new Date(d.travelTimeIso);
    if (!Number.isNaN(parsedDt.getTime())) travelDate = parsedDt;
  }
  const hour = travelDate.getHours();
  const isLate = hour >= 21 || hour < 5;

  const db = getDb();
  const insights = db.prepare('SELECT * FROM community_insights').all() as Array<Record<string, unknown>>;
  const safetyLocations = db.prepare('SELECT * FROM safety_locations').all() as Array<Record<string, unknown>>;

  const corridorInsights = insights.filter((ci) => {
    const distOrigin = haversineKm({ lat: d.originLat, lng: d.originLng }, { lat: Number(ci.center_lat), lng: Number(ci.center_lng) });
    const distDest = haversineKm({ lat: d.destinationLat, lng: d.destinationLng }, { lat: Number(ci.center_lat), lng: Number(ci.center_lng) });
    return distOrigin <= 3.5 || distDest <= 3.5;
  });

  // Safe pickups near origin
  const safePickups = safetyLocations
    .map((loc) => ({
      ...loc,
      distanceFromOriginKm: Number(haversineKm({ lat: d.originLat, lng: d.originLng }, { lat: Number(loc.lat), lng: Number(loc.lng) }).toFixed(2)),
    }))
    .sort((a, b) => a.distanceFromOriginKm - b.distanceFromOriginKm)
    .slice(0, 4);

  const supportLocationsAlongRoute = safetyLocations.filter((loc) => {
    if (loc.category === 'helpline') return false;
    const d1 = haversineKm({ lat: d.originLat, lng: d.originLng }, { lat: Number(loc.lat), lng: Number(loc.lng) });
    const d2 = haversineKm({ lat: d.destinationLat, lng: d.destinationLng }, { lat: Number(loc.lat), lng: Number(loc.lng) });
    return Math.min(d1, d2) <= 3.0;
  }).length;

  // Build route waypoints (Primary Arterial vs Direct)
  const midLat = (d.originLat + d.destinationLat) / 2;
  const midLng = (d.originLng + d.destinationLng) / 2;
  const primaryWaypoints = [
    { lat: d.originLat, lng: d.originLng },
    { lat: Number((midLat + 0.0045).toFixed(5)), lng: Number((midLng + 0.0035).toFixed(5)) },
    { lat: d.destinationLat, lng: d.destinationLng },
  ];
  const alternateWaypoints = [
    { lat: d.originLat, lng: d.originLng },
    { lat: Number((midLat - 0.005).toFixed(5)), lng: Number((midLng - 0.004).toFixed(5)) },
    { lat: d.destinationLat, lng: d.destinationLng },
  ];

  const arterialDur = Math.round(roadKm * 3.1 + 4);
  const directDur = Math.round(roadKm * 2.8 + 3);
  const calcEta = (mins: number) => new Date(travelDate.getTime() + mins * 60000).toISOString();

  const routeOptions = [
    {
      id: 'route-arterial',
      label:
        d.priority === 'fastest'
          ? 'Primary Lit Arterial Route'
          : 'Primary Lit Arterial Route (Recommended for Visibility)',
      distanceKm: roadKm,
      durationMin: arterialDur,
      etaIso: calcEta(arterialDur),
      waypoints: primaryWaypoints,
      explanation:
        'Prioritises main arterial corridors with higher public activity, transit access, and verified/demo support landmarks. No route can be guaranteed risk-free.',
      scorecardFactors: {
        lightingInfo: isLate ? 'Main arterial street-lighting reported (Demo reference)' : 'Daylight / main arterial',
        publicActivity: 'Moderate-High commuter & commercial presence',
        routeAccessibility: 'Paved arterial road with bus/metro access',
        supportLocationsCount: supportLocationsAlongRoute,
      },
      safetyContext: [
        isLate ? 'Late-hours travel: prefer lit arterial pickups and keep SafeCircle enabled.' : 'Daytime/evening corridor with steady commuter visibility.',
        `${supportLocationsAlongRoute} support/assistance landmarks mapped within 3 km of corridor.`,
        corridorInsights.length > 0
          ? `${corridorInsights.length} aggregated community insight(s) flagged near this corridor for awareness.`
          : 'No high-frequency corroborated incident clusters recorded near this corridor in demo dataset.',
      ],
    },
    {
      id: 'route-direct',
      label: d.priority === 'fastest' ? 'Shortest Interior Route (Fastest Estimate)' : 'Shortest Interior Route',
      distanceKm: Number((roadKm * 0.91).toFixed(2)),
      durationMin: directDur,
      etaIso: calcEta(directDur),
      waypoints: alternateWaypoints,
      explanation:
        'Slightly shorter distance via interior streets; lower late-night footfall and fewer transit hubs than the arterial option.',
      scorecardFactors: {
        lightingInfo: 'Mixed interior street lighting (verify locally)',
        publicActivity: isLate ? 'Lower late-evening activity' : 'Moderate daytime neighbourhood activity',
        routeAccessibility: 'Narrower interior streets; fewer public transit stops',
        supportLocationsCount: Math.max(1, supportLocationsAlongRoute - 1),
      },
      safetyContext: ['Best suited to daytime hours when interior streets have regular footfall.'],
    },
  ];

  const nowIso = new Date().toISOString();
  const baseComparisons = [
    {
      mode: 'metro',
      label: 'Metro Rail + Last-Mile',
      estimatedFareInr: Math.min(60, Math.max(20, Math.round(roadKm * 4.5))),
      fareType: 'Indicative demo tariff (not live CMRL feed)',
      durationMin: Math.round(roadKm * 2.2 + 8),
      etaIso: calcEta(Math.round(roadKm * 2.2 + 8)),
      distanceKm: roadKm,
      walkingDistanceKm: 0.7,
      availabilityStatus: isLate && hour >= 23 ? 'Limited late-night frequency (Demo)' : 'Available every ~7-10 min (Demo)',
      transfers: 1,
      routeSummary: 'Dedicated women-coach option + lit station gates',
      safetyNotes: 'High station surveillance and structured exits; plan last-mile pickup.',
      scorecardFactors: {
        accessibility: 'Step-free lifts at major stations (Demo)',
        lighting: 'Well-lit concourse & platforms',
        publicActivity: 'High commuter presence',
        supportLocations: supportLocationsAlongRoute,
      },
      dataSource: 'VELO Demo Transit Tariff Table',
      lastUpdated: nowIso,
    },
    {
      mode: 'cab',
      label: 'App / Meter Cab',
      estimatedFareInr: Math.round(60 + roadKm * 18 * (isLate ? 1.15 : 1)),
      fareType: 'Estimated demo range (not live aggregator price)',
      durationMin: arterialDur,
      etaIso: calcEta(arterialDur),
      distanceKm: roadKm,
      walkingDistanceKm: 0.1,
      availabilityStatus: 'Estimated available (Demo — live fleet API not connected)',
      transfers: 0,
      routeSummary: 'Door-to-door arterial route',
      safetyNotes: 'Verify number plate & driver ID via Verify Transport before boarding.',
      scorecardFactors: {
        accessibility: 'Door-to-door pickup & drop',
        lighting: 'Depends on chosen Safe Pickup gate',
        publicActivity: 'Private cabin — use SafeCircle sharing',
        supportLocations: supportLocationsAlongRoute,
      },
      dataSource: 'VELO Demo Fare Estimator',
      lastUpdated: nowIso,
    },
    {
      mode: 'auto',
      label: 'Auto-Rickshaw',
      estimatedFareInr: Math.round(40 + roadKm * 15 * (isLate ? 1.2 : 1)),
      fareType: 'Estimated demo range',
      durationMin: Math.round(roadKm * 3.3 + 5),
      etaIso: calcEta(Math.round(roadKm * 3.3 + 5)),
      distanceKm: roadKm,
      walkingDistanceKm: 0.15,
      availabilityStatus: 'Estimated available at hubs (Demo)',
      transfers: 0,
      routeSummary: 'Direct short-to-medium haul',
      safetyNotes: 'Check quoted fare against Fare Fairness Checker before boarding.',
      scorecardFactors: {
        accessibility: 'Curbside boarding; open sides for visibility',
        lighting: 'Depends on arterial road lighting',
        publicActivity: 'Follows busy local streets',
        supportLocations: supportLocationsAlongRoute,
      },
      dataSource: 'VELO Demo Fare Estimator',
      lastUpdated: nowIso,
    },
    {
      mode: 'bus',
      label: 'City Bus',
      estimatedFareInr: Math.min(35, Math.max(10, Math.round(roadKm * 2.2))),
      fareType: 'Indicative demo tariff',
      durationMin: Math.round(roadKm * 4.2 + 10),
      etaIso: calcEta(Math.round(roadKm * 4.2 + 10)),
      distanceKm: roadKm,
      walkingDistanceKm: 0.5,
      availabilityStatus: isLate ? 'Reduced late-evening service (Demo)' : 'Frequent arterial routes (Demo)',
      transfers: roadKm > 8 ? 1 : 0,
      routeSummary: 'Main arterial bus bays',
      safetyNotes: 'Prefer well-lit main terminus bays during evening hours.',
      scorecardFactors: {
        accessibility: 'Main road stops; check low-floor availability',
        lighting: 'Varies by bus shelter',
        publicActivity: 'Shared public passengers + conductor',
        supportLocations: supportLocationsAlongRoute,
      },
      dataSource: 'VELO Demo Transit Table',
      lastUpdated: nowIso,
    },
    {
      mode: 'train',
      label: 'Suburban / MRTS Rail',
      estimatedFareInr: Math.min(25, Math.max(10, Math.round(roadKm * 1.5))),
      fareType: 'Indicative demo tariff',
      durationMin: Math.round(roadKm * 2.6 + 9),
      etaIso: calcEta(Math.round(roadKm * 2.6 + 9)),
      distanceKm: roadKm,
      walkingDistanceKm: 0.85,
      availabilityStatus: 'Scheduled corridor departures (Demo)',
      transfers: 1,
      routeSummary: 'Station-to-station with women coaches',
      safetyNotes: 'Board women-designated compartments near station security booths.',
      scorecardFactors: {
        accessibility: 'Footbridge / ramp access varies by station',
        lighting: 'Station platforms lit; check approach lane',
        publicActivity: 'High during peak hours; lower late night',
        supportLocations: supportLocationsAlongRoute,
      },
      dataSource: 'VELO Demo Transit Table',
      lastUpdated: nowIso,
    },
    {
      mode: 'personal',
      label: 'Personal Vehicle',
      estimatedFareInr: Math.round(roadKm * 7),
      fareType: 'Estimated fuel/running cost',
      durationMin: Math.round(roadKm * 2.9),
      etaIso: calcEta(Math.round(roadKm * 2.9)),
      distanceKm: roadKm,
      walkingDistanceKm: 0,
      availabilityStatus: 'Immediate (Your vehicle)',
      transfers: 0,
      routeSummary: 'Self-driven arterial route',
      safetyNotes: 'Keep SafeCircle sharing active and review safe stop locations.',
      scorecardFactors: {
        accessibility: 'Direct point-to-point',
        lighting: 'Arterial corridor preferred',
        publicActivity: 'Arterial traffic presence',
        supportLocations: supportLocationsAlongRoute,
      },
      dataSource: 'VELO Cost Heuristic',
      lastUpdated: nowIso,
    },
    {
      mode: 'walking',
      label: 'Walking Connection',
      estimatedFareInr: 0,
      fareType: 'No fare',
      durationMin: Math.round(roadKm * 12),
      etaIso: calcEta(Math.round(roadKm * 12)),
      distanceKm: roadKm,
      walkingDistanceKm: roadKm,
      availabilityStatus: 'Always available (Best for <1.5 km)',
      transfers: 0,
      routeSummary: 'Recommended only for short (<1.5 km) well-lit links',
      safetyNotes: roadKm > 2 ? 'Long distance for walking; consider Metro/Cab instead.' : 'Use lit main pavements.',
      scorecardFactors: {
        accessibility: 'Check pavement continuity',
        lighting: isLate ? 'Requires verified lit pavements' : 'Daylight visibility',
        publicActivity: 'Stay on active main roads',
        supportLocations: supportLocationsAlongRoute,
      },
      dataSource: 'VELO Walking Heuristic',
      lastUpdated: nowIso,
    },
  ];

  const transportComparisons = [...baseComparisons].sort((a, b) => {
    if (d.priority === 'fastest') return a.durationMin - b.durationMin;
    if (d.priority === 'lowest_cost') return a.estimatedFareInr - b.estimatedFareInr;
    if (d.priority === 'lighting_activity') {
      const rank = (m: string) => (m === 'metro' ? 0 : m === 'cab' ? 1 : m === 'bus' ? 2 : m === 'auto' ? 3 : 4);
      return rank(a.mode) - rank(b.mode);
    }
    return 0;
  });

  const contacts = db.prepare('SELECT id, name, relationship, is_primary FROM emergency_contacts WHERE user_id = ?').all(req.user!.id);
  const guardians = db
    .prepare("SELECT id, guardian_name, tier, status FROM guardians WHERE passenger_id = ? AND status = 'active'")
    .all(req.user!.id);

  const briefing = {
    routeOverview: `${d.originName} -> ${d.destinationName} (${roadKm} km)`,
    departureIso: travelDate.toISOString(),
    estimatedArrivalIso: routeOptions[0].etaIso,
    estimatedDurationMin: routeOptions[0].durationMin,
    isLateHours: isLate,
    priorityUsed: d.priority,
    corridorInsights,
    suggestedSafeStops: safePickups,
    supportLocationsCount: supportLocationsAlongRoute,
    precautions: [
      'Confirm vehicle registration plate before entering.',
      isLate ? 'Late-hours travel: choose well-lit pickup gates and 10-min check-ins.' : 'Keep location consent active for JourneyGuard continuity.',
      'No route can be guaranteed completely safe; compare options using your priorities and use Safe Stops or SOS whenever needed.',
    ],
    guardianSharingReady: guardians.length > 0,
    activeGuardiansCount: guardians.length,
    emergencyContactsReady: contacts.length > 0,
    emergencyContactsCount: contacts.length,
  };

  res.json({
    disclaimer: 'Fare estimates, ETAs, and transit availability use clearly labelled VELO Demo Mode heuristics unless live provider APIs are connected. Never treats estimates as guaranteed safety.',
    distanceKm: roadKm,
    departureIso: travelDate.toISOString(),
    routeOptions,
    transportComparisons,
    safePickups,
    briefing,
    checklist: MODE_CHECKLISTS[d.preferredMode] || MODE_CHECKLISTS.cab,
    allChecklists: MODE_CHECKLISTS,
  });
});

router.post('/fare-check', authenticate, (req, res) => {
  const schema = z.object({
    mode: z.enum(['cab', 'auto', 'bus', 'metro', 'train']),
    distanceKm: z.number().positive().max(300),
    quotedFareInr: z.number().nonnegative(),
    additionalChargesInr: z.number().nonnegative().default(0),
    isNightHours: z.boolean().default(false),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid fare checker inputs' });
    return;
  }

  const { mode, distanceKm, quotedFareInr, additionalChargesInr, isNightHours } = parsed.data;
  const rates: Record<string, { base: number; perKm: number; label: string }> = {
    auto: { base: 40, perKm: 15, label: 'Indicative demo auto rate (Rs. 40 base + Rs. 15/km)' },
    cab: { base: 60, perKm: 18, label: 'Indicative demo cab rate (Rs. 60 base + Rs. 18/km)' },
    bus: { base: 10, perKm: 2.2, label: 'Indicative demo city bus band' },
    metro: { base: 10, perKm: 4.5, label: 'Indicative demo metro band' },
    train: { base: 10, perKm: 1.5, label: 'Indicative demo suburban rail band' },
  };

  const r = rates[mode];
  const nightMultiplier = isNightHours && (mode === 'auto' || mode === 'cab') ? 1.25 : 1;
  const expectedBase = (r.base + distanceKm * r.perKm) * nightMultiplier;
  const expectedTotal = Math.round(expectedBase + additionalChargesInr);
  const differenceInr = Math.round(quotedFareInr - expectedTotal);
  const percentDiff = expectedTotal > 0 ? Math.round((differenceInr / expectedTotal) * 100) : 0;

  let warningLevel: 'fair' | 'slightly_high' | 'possible_overcharge' = 'fair';
  let summary = 'Quoted fare aligns closely with the indicative demo range.';
  if (percentDiff >= 30 || differenceInr >= 80) {
    warningLevel = 'possible_overcharge';
    summary = `Possible overcharging: quoted fare is Rs. ${differenceInr} (${percentDiff}%) above the indicative estimate.`;
  } else if (percentDiff >= 12) {
    warningLevel = 'slightly_high';
    summary = `Slightly above typical estimate (+Rs. ${differenceInr}); could reflect traffic surge or waiting time.`;
  }

  res.json({
    mode,
    distanceKm,
    quotedFareInr,
    additionalChargesInr,
    expectedFareInr: expectedTotal,
    differenceInr,
    percentDiff,
    warningLevel,
    summary,
    calculationExplanation: `${r.label}${isNightHours ? ' + 25% late-hours allowance' : ''} + Rs. ${additionalChargesInr} extras = Rs. ${expectedTotal}.`,
    sourceNotice: 'Indicative estimate only — not an official government meter tariff feed.',
  });
});

export default router;
