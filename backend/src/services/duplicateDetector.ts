import { haversineKm } from './riskEngine.js';

export interface ExistingReportCandidate {
  id: string;
  tracking_code: string;
  category: string;
  location_name: string;
  lat: number;
  lng: number;
  incident_at: string;
  description: string;
  vehicle_reg?: string | null;
}

export interface DuplicateCheckResult {
  isLikelyDuplicate: boolean;
  isIncompleteOrSpam: boolean;
  spamReason?: string;
  matches: Array<{
    matchedReportId: string;
    matchedTrackingCode: string;
    similarityScore: number;
    reason: string;
  }>;
}

function tokenize(text: string): Set<string> {
  return new Set(
    text
      .toLowerCase()
      .replace(/[^\p{L}\p{N}\s]/gu, ' ')
      .split(/\s+/)
      .filter((w) => w.length > 2)
  );
}

function jaccardSimilarity(a: Set<string>, b: Set<string>): number {
  if (a.size === 0 || b.size === 0) return 0;
  let intersection = 0;
  for (const item of a) {
    if (b.has(item)) intersection++;
  }
  const union = a.size + b.size - intersection;
  return union === 0 ? 0 : intersection / union;
}

export function checkReportQualityAndDuplicates(
  incoming: {
    category: string;
    locationName: string;
    lat: number;
    lng: number;
    incidentAt: string;
    description: string;
    vehicleReg?: string;
  },
  existingReports: ExistingReportCandidate[]
): DuplicateCheckResult {
  const trimmed = incoming.description.trim();
  const uniqueTokens = tokenize(trimmed);

  // Incomplete or low-effort spam heuristic
  if (trimmed.length < 15 || uniqueTokens.size < 3) {
    return {
      isLikelyDuplicate: false,
      isIncompleteOrSpam: true,
      spamReason: 'Description is too brief (<15 chars or <3 meaningful words) for reliable moderation.',
      matches: [],
    };
  }
  if (/(.)\1{6,}/.test(trimmed)) {
    return {
      isLikelyDuplicate: false,
      isIncompleteOrSpam: true,
      spamReason: 'Repeated character pattern detected; flagged for spam review.',
      matches: [],
    };
  }

  const matches: DuplicateCheckResult['matches'] = [];
  const incomingTime = new Date(incoming.incidentAt).getTime();

  for (const candidate of existingReports) {
    const distanceKm = haversineKm(
      { lat: incoming.lat, lng: incoming.lng },
      { lat: candidate.lat, lng: candidate.lng }
    );
    const candidateTime = new Date(candidate.incident_at).getTime();
    const hoursApart = Math.abs(incomingTime - candidateTime) / (1000 * 60 * 60);
    const textSim = jaccardSimilarity(uniqueTokens, tokenize(candidate.description));
    const sameCategory = candidate.category === incoming.category;
    const sameVehicle =
      Boolean(incoming.vehicleReg) &&
      Boolean(candidate.vehicle_reg) &&
      incoming.vehicleReg!.trim().toUpperCase() === candidate.vehicle_reg!.trim().toUpperCase();

    let score = textSim * 0.55;
    if (sameCategory) score += 0.2;
    if (distanceKm <= 0.35) score += 0.15;
    if (hoursApart <= 2) score += 0.1;
    if (sameVehicle) score += 0.2;
    score = Math.min(1, Number(score.toFixed(2)));

    if (score >= 0.55) {
      const reasons: string[] = [];
      if (sameCategory) reasons.push(`same category (${incoming.category})`);
      if (distanceKm <= 0.35) reasons.push(`${Math.round(distanceKm * 1000)}m apart`);
      if (hoursApart <= 2) reasons.push(`within ${hoursApart.toFixed(1)}h`);
      if (sameVehicle) reasons.push('matching vehicle plate');
      reasons.push(`${Math.round(textSim * 100)}% text overlap`);

      matches.push({
        matchedReportId: candidate.id,
        matchedTrackingCode: candidate.tracking_code,
        similarityScore: score,
        reason: reasons.join(', '),
      });
    }
  }

  return {
    isLikelyDuplicate: matches.length > 0,
    isIncompleteOrSpam: false,
    matches: matches.sort((a, b) => b.similarityScore - a.similarityScore),
  };
}
