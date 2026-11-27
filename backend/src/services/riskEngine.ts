export interface LatLng {
  lat: number;
  lng: number;
}

export function haversineKm(a: LatLng, b: LatLng): number {
  const R = 6371;
  const dLat = ((b.lat - a.lat) * Math.PI) / 180;
  const dLng = ((b.lng - a.lng) * Math.PI) / 180;
  const sinLat = Math.sin(dLat / 2);
  const sinLng = Math.sin(dLng / 2);
  const c =
    2 *
    Math.asin(
      Math.sqrt(
        sinLat * sinLat +
          Math.cos((a.lat * Math.PI) / 180) * Math.cos((b.lat * Math.PI) / 180) * sinLng * sinLng
      )
    );
  return R * c;
}

export function minDistanceToRouteKm(point: LatLng, route: LatLng[]): number {
  if (route.length === 0) return 0;
  let minDist = Infinity;
  for (const wp of route) {
    const d = haversineKm(point, wp);
    if (d < minDist) minDist = d;
  }
  return minDist;
}

export interface RiskInput {
  currentPoint: LatLng;
  plannedRoute: LatLng[];
  destination: LatLng;
  speedKmh?: number;
  minutesSinceLastUpdate?: number;
  stationaryMinutes?: number;
  etaDelayMinutes?: number;
  transportChanged?: boolean;
  gpsInterrupted?: boolean;
  nearbyCorroboratedReports?: number;
  hourOfDay: number;
  unansweredCheckins?: number;
  activeSos?: boolean;
}

export interface RiskAssessment {
  journeyStatus: 'active' | 'attention_required' | 'checkin_requested' | 'emergency';
  riskLevel: 'normal' | 'low' | 'moderate' | 'elevated' | 'critical';
  score: number;
  reasons: string[];
  signals: string[];
  recommendedAction: string;
  detectedAnomalies: Array<{
    anomalyType: string;
    severity: 'low' | 'moderate' | 'high' | 'critical';
    explanation: string;
    recommendedAction: string;
  }>;
}

/**
 * Explainable rule-based JourneyGuard risk engine.
 * Never assumes a single deviation or delay automatically means danger;
 * prompts the passenger for confirmation when appropriate.
 */
export function assessJourneyRisk(input: RiskInput): RiskAssessment {
  if (input.activeSos) {
    return {
      journeyStatus: 'emergency',
      riskLevel: 'critical',
      score: 100,
      reasons: ['SOS emergency activation is currently active.'],
      signals: ['sos_activated'],
      recommendedAction: 'Coordinate with authorised guardians and dial 112 if immediate emergency assistance is needed.',
      detectedAnomalies: [],
    };
  }

  let score = 0;
  const reasons: string[] = [];
  const signals: string[] = [];
  const detectedAnomalies: RiskAssessment['detectedAnomalies'] = [];

  const deviationKm = minDistanceToRouteKm(input.currentPoint, input.plannedRoute);
  if (deviationKm > 0.65) {
    score += 30;
    signals.push('route_deviation');
    const msg = `Current path is ${deviationKm.toFixed(2)} km away from the planned route. Diversions can happen due to traffic, so please confirm if this change is expected.`;
    reasons.push(msg);
    detectedAnomalies.push({
      anomalyType: 'route_deviation',
      severity: deviationKm > 1.5 ? 'high' : 'moderate',
      explanation: msg,
      recommendedAction: 'Confirm whether this route change was agreed with the driver or request a Safe Stop.',
    });
  }

  if ((input.stationaryMinutes ?? 0) >= 6) {
    score += 22;
    signals.push('unexpected_stop');
    const msg = `Vehicle appears stationary for ${input.stationaryMinutes} minutes away from destination.`;
    reasons.push(msg);
    detectedAnomalies.push({
      anomalyType: 'unexpected_stop',
      severity: (input.stationaryMinutes ?? 0) >= 12 ? 'high' : 'moderate',
      explanation: msg,
      recommendedAction: 'Respond to the VELO check-in prompt so guardians know whether this is routine traffic.',
    });
  }

  if ((input.etaDelayMinutes ?? 0) >= 15) {
    score += 15;
    signals.push('significant_delay');
    const msg = `Estimated arrival is delayed by ${input.etaDelayMinutes} minutes compared to the planned schedule.`;
    reasons.push(msg);
    detectedAnomalies.push({
      anomalyType: 'significant_delay',
      severity: 'low',
      explanation: msg,
      recommendedAction: 'Review updated ETA and keep guardian sharing active.',
    });
  }

  if (input.transportChanged) {
    score += 25;
    signals.push('unexpected_transport_change');
    const msg = 'Transport mode or vehicle details changed mid-journey.';
    reasons.push(msg);
    detectedAnomalies.push({
      anomalyType: 'transport_change',
      severity: 'moderate',
      explanation: msg,
      recommendedAction: 'Verify the new vehicle plate in Verify Transport and notify SafeCircle.',
    });
  }

  if (input.gpsInterrupted || (input.minutesSinceLastUpdate ?? 0) >= 5) {
    score += 18;
    signals.push('connectivity_or_gps_interruption');
    const msg = 'Location updates were interrupted. This may reflect cellular/GPS signal loss rather than an emergency.';
    reasons.push(msg);
    detectedAnomalies.push({
      anomalyType: 'location_interruption',
      severity: 'moderate',
      explanation: msg,
      recommendedAction: 'Check network signal; last known coordinates are preserved for guardians.',
    });
  }

  if ((input.nearbyCorroboratedReports ?? 0) > 0) {
    score += 10;
    signals.push('community_context');
    reasons.push(`${input.nearbyCorroboratedReports} corroborated community safety note(s) exist near this corridor.`);
  }

  if (input.hourOfDay >= 21 || input.hourOfDay < 5) {
    score += 8;
    signals.push('late_hours_context');
    reasons.push('Late-evening/early-morning travel window: heightened check-in readiness applied.');
  }

  if ((input.unansweredCheckins ?? 0) > 0) {
    score += 20;
    signals.push('unanswered_checkin');
    reasons.push('A previous safety check-in prompt has not yet been answered.');
  }

  let riskLevel: RiskAssessment['riskLevel'] = 'normal';
  let journeyStatus: RiskAssessment['journeyStatus'] = 'active';
  let recommendedAction = 'Journey telemetry looks consistent with your planned route.';

  if (score >= 55) {
    riskLevel = 'elevated';
    journeyStatus = 'checkin_requested';
    recommendedAction = 'Multiple unusual signals detected. Please confirm your status or tap SOS if you need assistance.';
  } else if (score >= 30) {
    riskLevel = 'moderate';
    journeyStatus = 'checkin_requested';
    recommendedAction = 'Check-in requested: confirm whether this route change or stop is expected.';
  } else if (score >= 15) {
    riskLevel = 'low';
    journeyStatus = 'attention_required';
    recommendedAction = 'Minor schedule or signal variation noticed. Stay aware and view nearby Safe Stops if needed.';
  }

  if (reasons.length === 0) {
    reasons.push('Current location, speed, and timing align with the planned route.');
  }

  return {
    journeyStatus,
    riskLevel,
    score: Math.min(100, score),
    reasons,
    signals,
    recommendedAction,
    detectedAnomalies,
  };
}
