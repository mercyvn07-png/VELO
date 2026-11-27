import dotenv from 'dotenv';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.resolve(__dirname, '../../../.env') });

export const env = {
  nodeEnv: process.env.NODE_ENV || 'development',
  port: Number(process.env.PORT || 4000),
  frontendUrl: process.env.FRONTEND_URL || 'http://localhost:5173',
  corsOrigin: process.env.CORS_ORIGIN || 'http://localhost:5173',
  jwtSecret: process.env.JWT_SECRET || 'velo-dev-secret-change-in-production-2026',
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '7d',
  demoMode: process.env.VELO_DEMO_MODE !== 'false',
  dbMode: (process.env.DB_MODE || 'sqlite') as 'sqlite' | 'supabase',
  sqliteDbPath: process.env.SQLITE_DB_PATH
    ? path.resolve(process.cwd(), process.env.SQLITE_DB_PATH)
    : path.resolve(__dirname, '../../data/velo.db'),
  supabaseUrl: process.env.SUPABASE_URL || '',
  supabaseAnonKey: process.env.SUPABASE_ANON_KEY || '',
  supabaseServiceRoleKey: process.env.SUPABASE_SERVICE_ROLE_KEY || '',
  vahanApiKey: process.env.VAHAN_AUTHORISED_API_KEY || '',
  vahanEndpoint: process.env.VAHAN_AUTHORISED_ENDPOINT || '',
  openRouteApiKey: process.env.OPENROUTE_SERVICE_API_KEY || '',
  smtpHost: process.env.SMTP_HOST || '',
  smsApiKey: process.env.SMS_API_KEY || '',
};

export type IntegrationClassification =
  | 'fully_integrated'
  | 'partially_integrated'
  | 'simulated'
  | 'unavailable';

export const integrationStatus = {
  database: env.dbMode === 'supabase' && env.supabaseUrl && env.supabaseServiceRoleKey
    ? { status: 'connected', classification: 'fully_integrated' as IntegrationClassification, label: 'Supabase PostgreSQL' }
    : { status: 'local_relational', classification: 'fully_integrated' as IntegrationClassification, label: 'Local SQLite Relational Engine (35 tables)' },
  authenticationRbac: {
    status: 'connected',
    classification: 'fully_integrated' as IntegrationClassification,
    label: 'JWT Authentication, Password Hashing & Role-Based Access Control',
  },
  journeyGuardEngine: {
    status: 'connected',
    classification: 'fully_integrated' as IntegrationClassification,
    label: 'Explainable Rule-Based JourneyGuard & SSE Real-Time Stream',
  },
  browserGeolocationAndMaps: {
    status: 'connected',
    classification: 'partially_integrated' as IntegrationClassification,
    label: 'Leaflet + OpenStreetMap + Device GPS + Nominatim Geocoder (subject to browser/network availability)',
  },
  ocrPlateScanner: {
    status: 'connected',
    classification: 'fully_integrated' as IntegrationClassification,
    label: 'Tesseract.js Client-Side OCR with Manual Confirmation',
  },
  legalAidFirAssistant: {
    status: 'connected',
    classification: 'partially_integrated' as IntegrationClassification,
    label: 'Private Editable FIR Draft Generator & Legal Awareness Directory (Manual Police/Portal Submission Only)',
  },
  vahanVehicleRegistry: env.vahanApiKey
    ? { status: 'connected', classification: 'fully_integrated' as IntegrationClassification, label: 'Authorised Vahan Registry' }
    : { status: 'demo_only', classification: 'simulated' as IntegrationClassification, label: 'Demo Registry Adapter (No Vahan / Ride-Share API credentials)' },
  routingAndLiveTransit: env.openRouteApiKey
    ? { status: 'connected', classification: 'partially_integrated' as IntegrationClassification, label: 'OpenRouteService + Heuristic Scorecard' }
    : { status: 'demo_only', classification: 'simulated' as IntegrationClassification, label: 'Heuristic Mobility & Fare Estimator (Demo Mode)' },
  smsGateway: env.smsApiKey
    ? { status: 'connected', classification: 'fully_integrated' as IntegrationClassification, label: 'Configured SMS Gateway' }
    : { status: 'demo_only', classification: 'simulated' as IntegrationClassification, label: 'In-App SSE Alerts Live; External SMS Simulated (No SMS credentials)' },
  emailGateway: env.smtpHost
    ? { status: 'connected', classification: 'fully_integrated' as IntegrationClassification, label: 'Configured SMTP Server' }
    : { status: 'demo_only', classification: 'simulated' as IntegrationClassification, label: 'Simulated Email Dispatch Log (No SMTP credentials)' },
  emergencyServices112: {
    status: 'manual_dial_only',
    classification: 'unavailable' as IntegrationClassification,
    label: 'Direct Police CAD Dispatch Unavailable — Uses Device 112/181 Dial & Prepared Info Card',
  },
  firOnlinePortalSubmission: {
    status: 'manual_only',
    classification: 'unavailable' as IntegrationClassification,
    label: 'Direct e-FIR API Submission Unavailable — Generates Downloadable Draft & Links to Official Portals',
  },
};

export const featureAuditCatalog = [
  { feature: 'User Auth, RBAC & Privacy Consent Logs', classification: 'fully_integrated' as IntegrationClassification, notes: 'JWT + bcryptjs + SQLite/Supabase schema + access_logs' },
  { feature: 'One-Tap SOS & Sequential Contact Escalation', classification: 'partially_integrated' as IntegrationClassification, notes: 'In-app SSE cascade & acknowledgement live; external SMS delivery is simulated without provider credentials' },
  { feature: 'Last-Known Location, Network & Battery Telemetry', classification: 'fully_integrated' as IntegrationClassification, notes: 'Browser Geolocation, Network & Battery APIs with honest freshness & fallback' },
  { feature: 'India 112 / 181 Direct Police Dispatch', classification: 'unavailable' as IntegrationClassification, notes: 'No authorised police CAD integration; triggers device phone dialler & SMS app' },
  { feature: 'LegalAid Incident-to-FIR Draft & Export', classification: 'partially_integrated' as IntegrationClassification, notes: 'Private draft generation & download integrated; official submission is manual on government portals/stations' },
  { feature: 'Vehicle Plate OCR (Tesseract.js)', classification: 'fully_integrated' as IntegrationClassification, notes: 'Client-side OCR from camera/upload with manual correction' },
  { feature: 'Official Vahan / Uber / Ola Driver Verification', classification: 'simulated' as IntegrationClassification, notes: 'Adapter architecture ready; runs against clearly labelled demo registry' },
  { feature: 'Live Transit Availability & Fares', classification: 'simulated' as IntegrationClassification, notes: 'Heuristic demo fare & schedule estimates with clear labels' },
  { feature: 'Location Picker (GPS, Map Pin, Saved/Recent, Address Search)', classification: 'partially_integrated' as IntegrationClassification, notes: 'Saved/recent/GPS/Leaflet map pin integrated; address search uses OSM Nominatim with demo fallback' },
  { feature: 'EmpowerHer Opportunities Directory', classification: 'simulated' as IntegrationClassification, notes: 'Curated sample & reference directory with bookmark persistence' },
];
