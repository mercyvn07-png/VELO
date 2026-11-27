# VELO REST & SSE API Reference (`/api/v1`)

All protected endpoints require `Authorization: Bearer <jwt_token>`.

## Health & Integration Status
- `GET /api/v1/health` — Returns service health, `demoMode`, and adapter integration status.

## Authentication, Profile & Privacy (`/api/v1/auth`)
- `POST /auth/register` — Register passenger or guardian (`privacyAccepted: true` required).
- `POST /auth/login` — Authenticate and receive JWT + profile + preferences.
- `POST /auth/verify-otp` — Verify phone OTP (Demo OTP: `123456`).
- `POST /auth/forgot-password` — Request password reset instructions.
- `POST /auth/reset-password` — Reset password using demo reset code (`VELO-RESET-2026`).
- `GET /auth/me` — Fetch user profile, preferences, `consent_records`, and `access_logs`.
- `PUT /auth/profile` — Update profile, Safe Arrival PIN, language, onboarding flag.
- `PUT /auth/preferences` — Update theme, high contrast, font scale, location consent, retention days.
- `DELETE /auth/account` — Permanently delete user account and personal data.

## Smart Travel Planner (`/api/v1/planner`)
- `GET /planner/places` — Sample Chennai demonstration hubs.
- `POST /planner/analyze` — Compute safer route options, transport mode comparisons, safe pickups, risk briefing, and mode checklists.
- `POST /planner/fare-check` — Evaluate quoted fare vs. indicative estimate and detect possible overcharging.

## Driver & Vehicle Intelligence (`/api/v1/verify`)
- `GET /verify/demo-records` — List sample demo vehicles & drivers across Green/Yellow/Red/Grey statuses.
- `POST /verify/lookup` — Normalize & validate plate format and query adapter registry.
- `GET /verify/qr/:qrToken` — Lookup driver/vehicle via QR identity token.
- `GET /verify/drivers/:driverId` — Fetch driver profile, verification audit records, feedback history, and appeals.
- `POST /verify/drivers/:driverId/feedback` — Submit positive feedback or complaint (`under_review` by default).
- `POST /verify/drivers/:driverId/appeals` — Submit driver/provider appeal for moderator review.

## JourneyGuard (`/api/v1/journeys`)
- `POST /journeys` — Activate journey monitoring, store planned route, and notify selected guardians.
- `GET /journeys/active` — Retrieve passenger's active hydrated journey.
- `GET /journeys/history` — List passenger's historical journeys.
- `GET /journeys/:id` — Retrieve hydrated journey details (owner or admin only).
- `GET /journeys/:id/safe-stops` — Nearest public transit hubs, hospitals, and police stations.
- `POST /journeys/:id/location` — Ingest GPS breadcrumb, evaluate explainable risk rules, emit SSE & guardian alerts.
- `POST /journeys/:id/checkin` — Respond to anomaly check-in (`safe_ok` or `needs_help`).
- `POST /journeys/:id/arrive` — Confirm safe arrival (optional Safe Arrival PIN) and close temporary sharing.

## SafeCircle Guardians (`/api/v1/safecircle`)
- `GET /safecircle/guardians` — List passenger's guardians, permissions, and invitations.
- `POST /safecircle/invitations` — Invite a guardian with primary/secondary tier.
- `POST /safecircle/invitations/:id/respond` — Accept, reject, or revoke invitation.
- `PUT /safecircle/guardians/:id/permissions` — Toggle granular visibility flags, pause, or revoke access.
- `GET /safecircle/guardian/dashboard` — Separate guardian dashboard (strictly consent-gated).
- `GET /safecircle/guardian/journeys/:journeyId` — View shared live journey (records `access_logs`).
- `POST /safecircle/guardian/acknowledge` — Acknowledge SOS or JourneyGuard alert.

## Emergency & SOS (`/api/v1/emergency`)
- `GET /emergency/contacts` / `POST /emergency/contacts` / `DELETE /emergency/contacts/:id` — Manage cascade contacts.
- `POST /emergency/sos` — Activate SOS (supports `silentMode`), build Emergency Card, notify Tier 1 cascade.
- `POST /emergency/sos/:id/escalate` — Escalate unacknowledged SOS to Tier 2 secondary contacts/guardians.
- `POST /emergency/sos/:id/resolve` — Cancel as false alarm or mark emergency resolved.
- `POST /emergency/sos/offline-sync` — Sync locally queued offline SOS drafts.
- `GET /emergency/status` — Active SOS, history, and India 112 fallback guidance.

## Community Safety Intelligence (`/api/v1/community`)
- `POST /community/reports` — Submit EN/TA report; runs rule-based spam & duplicate checks.
- `GET /community/my-reports` — List user's own reports.
- `GET /community/track/:trackingCode` — Track report status and moderation reviews.
- `GET /community/insights` — Privacy-preserving coarsened heatmap & aggregated corridor trends.
- `GET /community/safety-directory` — Official helplines and demo safety locations.

## Notifications & Real-Time Stream (`/api/v1/notifications`)
- `GET /notifications/stream` — Server-Sent Events (SSE) stream for live updates.
- `GET /notifications` — Fetch notifications and unread count.
- `POST /notifications/:id/read` / `POST /notifications/read-all` — Mark read.

## Administrator & Moderation (`/api/v1/admin`, role: `admin`)
- `GET /admin/overview` — System counts, integration health, audit log trigger.
- `GET /admin/users` / `PUT /admin/users/:id/status` — Manage account status.
- `GET /admin/moderation/reports` / `POST /admin/moderation/reports/:id/review` — Moderate reports & duplicate flags.
- `GET /admin/appeals` / `POST /admin/appeals/:id/decide` — Review driver appeals.
- `GET /admin/logs` — View `audit_logs`, `access_logs`, and `emergency_events`.

## Demo Simulator (`/api/v1/demo`)
- `POST /demo/simulate` — Actions: `start_demo`, `advance_route`, `route_deviation`, `unexpected_stop`, `eta_delay`, `gps_interruption`, `safe_arrival`, `reset_demo`.
