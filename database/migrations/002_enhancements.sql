-- ==============================================================================
-- VELO Enhancement Migration (002)
-- Adds Saved/Recent Locations, LegalAid FIR Drafts & Resources, EmpowerHer,
-- and Emergency Location/Escalation Telemetry columns.
-- ==============================================================================

ALTER TABLE emergency_events
  ADD COLUMN IF NOT EXISTS last_accuracy_m DOUBLE PRECISION,
  ADD COLUMN IF NOT EXISTS last_location_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS location_freshness TEXT NOT NULL DEFAULT 'unavailable' CHECK (location_freshness IN ('current', 'delayed', 'unavailable')),
  ADD COLUMN IF NOT EXISTS escalation_interval_sec INTEGER NOT NULL DEFAULT 60,
  ADD COLUMN IF NOT EXISTS network_status TEXT NOT NULL DEFAULT 'online',
  ADD COLUMN IF NOT EXISTS battery_percent INTEGER;

ALTER TABLE emergency_acknowledgements
  ADD COLUMN IF NOT EXISTS attempt_status TEXT NOT NULL DEFAULT 'notification_attempted'
    CHECK (attempt_status IN ('alert_initiated', 'notification_attempted', 'delivered_confirmed', 'acknowledged', 'escalation_in_progress', 'delivery_failed'));

CREATE TABLE IF NOT EXISTS saved_places (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  label TEXT NOT NULL,
  category TEXT NOT NULL CHECK (category IN ('home', 'college', 'workplace', 'custom')) DEFAULT 'custom',
  address TEXT NOT NULL,
  lat DOUBLE PRECISION NOT NULL,
  lng DOUBLE PRECISION NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS recent_locations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  address TEXT NOT NULL,
  lat DOUBLE PRECISION NOT NULL,
  lng DOUBLE PRECISION NOT NULL,
  source TEXT NOT NULL DEFAULT 'manual',
  used_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS fir_drafts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  incident_type TEXT NOT NULL,
  incident_date TEXT NOT NULL,
  incident_time TEXT NOT NULL,
  incident_location TEXT NOT NULL,
  nearest_station_name TEXT,
  user_description TEXT NOT NULL,
  witness_info TEXT,
  evidence_refs JSONB NOT NULL DEFAULT '[]'::jsonb,
  requested_assistance TEXT,
  complainant_name TEXT,
  complainant_contact TEXT,
  draft_text TEXT NOT NULL,
  official_reference_number TEXT,
  consent_to_share_with_guardian BOOLEAN NOT NULL DEFAULT FALSE,
  status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'ready', 'submitted_externally')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS legal_resources (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title TEXT NOT NULL,
  category TEXT NOT NULL,
  jurisdiction TEXT NOT NULL,
  summary TEXT NOT NULL,
  guidance_steps JSONB NOT NULL DEFAULT '[]'::jsonb,
  official_url TEXT,
  helpline TEXT,
  source_name TEXT NOT NULL,
  last_reviewed_date TEXT NOT NULL,
  is_demo_directory BOOLEAN NOT NULL DEFAULT FALSE
);

CREATE TABLE IF NOT EXISTS empower_opportunities (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title TEXT NOT NULL,
  category TEXT NOT NULL CHECK (category IN ('scholarship', 'upskilling', 'mobility_grant', 'entrepreneurship', 'community_network')),
  provider TEXT NOT NULL,
  city_or_scope TEXT NOT NULL,
  summary TEXT NOT NULL,
  eligibility TEXT NOT NULL,
  apply_url TEXT,
  deadline_label TEXT,
  is_demo_listing BOOLEAN NOT NULL DEFAULT TRUE
);

CREATE TABLE IF NOT EXISTS empower_bookmarks (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  opportunity_id UUID NOT NULL REFERENCES empower_opportunities(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(user_id, opportunity_id)
);
