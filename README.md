# VELO — All-in-One Women's Travel Safety Platform

> **Tagline:** Every Journey. Every Woman. Safer.

VELO is an integrated, transport-independent women's travel safety ecosystem supporting the entire journey lifecycle: pre-travel planning, fare fairness verification, OCR vehicle & driver intelligence, JourneyGuard anomaly monitoring, consent-based SafeCircle guardian sharing, emergency SOS cascade coordination, multilingual (English & தமிழ்) community safety intelligence, and personal safety & moderation controls.

---

## Quick Start (Zero-Credential Demo Mode)

### Prerequisites
- Node.js `v22+` (uses built-in `node:sqlite` for zero-config relational storage)
- npm `10+`

### 1. Environment Setup
```bash
cp .env.example .env
```
By default, `VELO_DEMO_MODE=true` and `DB_MODE=sqlite` so the entire application runs locally without requiring external API keys.

### 2. Install Dependencies
```bash
npm --prefix backend install
npm --prefix frontend install
```

### 3. Seed Demo Data (Optional — server also auto-seeds on first start)
```bash
npm run seed
```

### 4. Run Backend & Frontend
In two terminals:
```bash
npm run dev:backend   # Express API + SSE on http://localhost:4000
npm run dev:frontend  # Vite React App on http://localhost:5173
```

### 5. Run Automated Tests & Builds
```bash
npm run test:backend
npm run typecheck
npm run build
```

---

## Demo Accounts

| Role | Email | Password | Notes |
| --- | --- | --- | --- |
| **Passenger** | `ananya@velo.demo` | `VeloDemo@2026` | Safe Arrival PIN: `2580` |
| **Authorised Guardian (Primary)** | `meera@velo.demo` | `VeloDemo@2026` | Separate Guardian Dashboard |
| **Authorised Guardian (Secondary)** | `kavya@velo.demo` | `VeloDemo@2026` | Escalation Tier 2 Guardian |
| **Administrator / Moderator** | `admin@velo.demo` | `VeloAdmin@2026` | Moderation, Appeals & Audit Logs |

- **Demo OTP Verification Code:** `123456`
- **Demo Password Reset Code:** `VELO-RESET-2026`
- **Demo Vehicle Plates:**
  - `TN09AB1234` (**Green** — Info available, no unresolved warnings)
  - `TN01CD5678` (**Yellow** — Fare complaint under review)
  - `TN10EF9012` (**Red** — Simulated provider restriction notice)
  - `TN22XY4321` (**Grey** — Insufficient information)

---

## Database Setup

### Option A: Local Zero-Config Relational Engine (Default)
Uses Node's built-in `node:sqlite` (`backend/data/velo.db`) initialized automatically with all **30 relational tables**, foreign keys, and indexes matching the PostgreSQL schema.

### Option B: Supabase PostgreSQL + Row-Level Security (RLS)
1. Create a Supabase project.
2. Run [`database/migrations/001_initial_schema.sql`](database/migrations/001_initial_schema.sql) in the Supabase SQL Editor to create all 30 tables, indexes, and RLS policies.
3. Configure `DB_MODE=supabase`, `SUPABASE_URL`, `SUPABASE_ANON_KEY`, and `SUPABASE_SERVICE_ROLE_KEY` in `.env`.

---

## Genuinely Integrated vs. Simulated Features

### Genuinely Integrated
- **Authentication & RBAC:** JWT signing, `bcryptjs` password hashing, strict role checks (`passenger`, `guardian`, `admin`).
- **Relational Persistence (30 Tables):** Real CRUD, foreign keys, consent records, access logs, and audit logs.
- **Consent-Gated SafeCircle Access:** Guardian dashboard APIs enforce active passenger consent flags and log every guardian view in `access_logs`.
- **Explainable JourneyGuard Risk Engine:** Deterministic haversine route-deviation, stop-duration, ETA delay, and signal-interruption rules.
- **Tesseract.js OCR:** Real client-side optical character recognition on camera captures, uploaded plate images, and sample plates.
- **Leaflet + OpenStreetMap:** Interactive map selection, planned vs. actual polylines, safe stop pins, and coarsened community heatmaps.
- **Real-Time SSE Stream:** Server-Sent Events (`/api/v1/notifications/stream`) pushing live journey updates, SOS alerts, and notifications.
- **Rule-Based Duplicate Detector:** Jaccard similarity + spatial/temporal proximity checks for community reports.
- **Accessibility & Multilingual UI:** Dark/Light/High-Contrast themes, font scaling (`normal`/`large`/`xl`), browser `speechSynthesis`, and English/Tamil (`தமிழ்`) interface.
- **Offline Fallback Queue:** LocalStorage queueing for SOS drafts and incident drafts when offline.

### Clearly Labelled Simulated / Demo Features (No External Credentials Configured)
- **Simulated GPS Telemetry:** Demo simulator coordinates (`source: 'simulated'`) are explicitly badged as simulated.
- **Vehicle & Driver Registry (`Vahan` / `Uber` / `Ola`):** Uses adapter pattern (`DemoRegistryAdapter`); never claims official government or aggregator verification without live credentials.
- **Transport Fares & Schedules:** Uses local heuristic demo benchmarks (`VELO Demo Fare Estimator`).
- **External SMS / Email / Push Gateways:** Logged in-app as simulated external dispatches unless `SMTP_*` or `SMS_*` credentials are provided.
- **India 112 Emergency Services:** Provides `tel:112` / `sms:` shortcuts and an Emergency Information Card; VELO is **not** connected directly to police CAD dispatch APIs.

---

## Known Limitations & Future Roadmap
- Smartphones cannot actively stream GPS once completely powered off; VELO mitigates this by preserving the last known coordinates and timestamp before signal loss.
- Future integrations: Authorised Vahan/Parivahan API adapter, GTFS real-time metro/bus feeds, Twilio/MSG91 SMS dispatch, and privacy-preserving federated analytics.
