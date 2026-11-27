import { env } from '../config/env.js';
import { getDb } from '../db/database.js';

export interface VerificationLookupResult {
  registrationNumber: string;
  found: boolean;
  isOfficialVerification: boolean;
  isDemoData: boolean;
  sourceLabel: string;
  disclaimer: string;
  statusCode: 'green' | 'yellow' | 'red' | 'grey';
  statusExplanation: string;
  vehicle: Record<string, unknown> | null;
  driver: Record<string, unknown> | null;
  provider: Record<string, unknown> | null;
  feedbackHistory: Array<Record<string, unknown>>;
  appeals: Array<Record<string, unknown>>;
}

export function normalizePlate(plate: string): string {
  return plate.toUpperCase().replace(/[^A-Z0-9]/g, '');
}

export function isValidIndianPlateFormat(plate: string): boolean {
  const clean = normalizePlate(plate);
  // Standard Indian format e.g. TN09AB1234 or BH series e.g. 22BH1234AA
  return /^[A-Z]{2}[0-9]{1,2}[A-Z]{1,3}[0-9]{3,4}$/.test(clean) || /^[0-9]{2}BH[0-9]{4}[A-Z]{1,2}$/.test(clean);
}

/**
 * Adapter-based vehicle & driver lookup.
 * Checks local demo registry when no authorised Vahan/partner credentials exist.
 * Never claims a vehicle is officially verified when using demo or absent sources.
 */
export function lookupTransportByPlate(rawPlate: string): VerificationLookupResult {
  const plate = normalizePlate(rawPlate);
  const db = getDb();

  const vehicle = db
    .prepare("SELECT * FROM vehicle_records WHERE UPPER(REPLACE(registration_number, ' ', '')) = ?")
    .get(plate) as Record<string, unknown> | undefined;

  if (!vehicle) {
    return {
      registrationNumber: plate,
      found: false,
      isOfficialVerification: false,
      isDemoData: true,
      sourceLabel: env.vahanApiKey
        ? 'Authorised Vahan Adapter (No Match)'
        : 'Demo Registry Adapter (No Match — Live Vahan API not connected)',
      disclaimer:
        'VELO cannot verify unregistered plates without an authorised transport authority API. Treat as insufficient information (Grey).',
      statusCode: 'grey',
      statusExplanation:
        'Insufficient information to assess this vehicle. No authorised registration record or demo entry matched.',
      vehicle: null,
      driver: null,
      provider: null,
      feedbackHistory: [],
      appeals: [],
    };
  }

  const driver = db
    .prepare('SELECT * FROM driver_records WHERE vehicle_id = ?')
    .get(vehicle.id as string) as Record<string, unknown> | undefined;

  const provider = vehicle.provider_id
    ? (db.prepare('SELECT * FROM transport_providers WHERE id = ?').get(vehicle.provider_id as string) as
        | Record<string, unknown>
        | undefined)
    : undefined;

  const feedbackHistory = driver
    ? (db
        .prepare('SELECT * FROM driver_feedback WHERE driver_id = ? ORDER BY created_at DESC')
        .all(driver.id as string) as Array<Record<string, unknown>>)
    : [];

  const appeals = driver
    ? (db
        .prepare('SELECT * FROM driver_appeals WHERE driver_id = ? ORDER BY created_at DESC')
        .all(driver.id as string) as Array<Record<string, unknown>>)
    : [];

  const isDemo = Boolean(vehicle.is_demo_record);

  return {
    registrationNumber: plate,
    found: true,
    isOfficialVerification: !isDemo && Boolean(env.vahanApiKey),
    isDemoData: isDemo,
    sourceLabel: isDemo
      ? `${vehicle.verification_source} (DEMO RECORD — Not live Vahan/Uber/Ola data)`
      : String(vehicle.verification_source),
    disclaimer: isDemo
      ? 'This record is from VELO Demo Mode for prototype evaluation. Never treat demo data as an official government or aggregator verification.'
      : 'Verified through configured authorised provider.',
    statusCode: (vehicle.verification_status as 'green' | 'yellow' | 'red' | 'grey') || 'grey',
    statusExplanation: String(vehicle.status_explanation),
    vehicle,
    driver: driver || null,
    provider: provider || null,
    feedbackHistory,
    appeals,
  };
}
