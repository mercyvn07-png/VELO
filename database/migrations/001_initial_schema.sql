-- ==============================================================================
-- VELO — All-in-One Women's Travel Safety Platform
-- Supabase / PostgreSQL Initial Schema & Row-Level Security (RLS) Migration
-- ==============================================================================

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- 1. users
CREATE TABLE IF NOT EXISTS users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  email TEXT UNIQUE NOT NULL,
  phone TEXT UNIQUE,
  password_hash TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('passenger', 'guardian', 'admin')) DEFAULT 'passenger',
  is_verified BOOLEAN NOT NULL DEFAULT FALSE,
  otp_verified BOOLEAN NOT NULL DEFAULT FALSE,
  account_status TEXT NOT NULL CHECK (account_status IN ('active', 'suspended', 'deleted')) DEFAULT 'active',
  onboarding_completed BOOLEAN NOT NULL DEFAULT FALSE,
  privacy_accepted_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. user_profiles
CREATE TABLE IF NOT EXISTS user_profiles (
  user_id UUID PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  full_name TEXT NOT NULL,
  display_name TEXT,
  avatar_url TEXT,
  city TEXT DEFAULT 'Chennai',
  emergency_pin_hash TEXT,
  safe_arrival_pin TEXT DEFAULT '2580',
  blood_group TEXT,
  medical_notes TEXT,
  preferred_language TEXT NOT NULL DEFAULT 'en' CHECK (preferred_language IN ('en', 'ta')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 3. user_preferences
CREATE TABLE IF NOT EXISTS user_preferences (
  user_id UUID PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  theme TEXT NOT NULL DEFAULT 'dark' CHECK (theme IN ('light', 'dark')),
  high_contrast BOOLEAN NOT NULL DEFAULT FALSE,
  font_scale TEXT NOT NULL DEFAULT 'normal' CHECK (font_scale IN ('normal', 'large', 'xl')),
  voice_assisted BOOLEAN NOT NULL DEFAULT FALSE,
  preferred_modes JSONB NOT NULL DEFAULT '["cab","auto","metro"]'::jsonb,
  default_guardian_sharing BOOLEAN NOT NULL DEFAULT TRUE,
  checkin_interval_minutes INTEGER NOT NULL DEFAULT 10,
  location_consent_granted BOOLEAN NOT NULL DEFAULT FALSE,
  location_consent_at TIMESTAMPTZ,
  notification_channels JSONB NOT NULL DEFAULT '{"in_app":true,"email":true,"sms":false,"push":true}'::jsonb,
  escalation_wait_seconds INTEGER NOT NULL DEFAULT 60,
  data_retention_days INTEGER NOT NULL DEFAULT 90,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 4. emergency_contacts
CREATE TABLE IF NOT EXISTS emergency_contacts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  phone TEXT NOT NULL,
  email TEXT,
  relationship TEXT NOT NULL,
  priority_order INTEGER NOT NULL DEFAULT 1,
  is_primary BOOLEAN NOT NULL DEFAULT FALSE,
  verification_status TEXT NOT NULL DEFAULT 'verified' CHECK (verification_status IN ('pending', 'verified')),
  notify_on_sos BOOLEAN NOT NULL DEFAULT TRUE,
  notify_on_anomaly BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_emergency_contacts_user ON emergency_contacts(user_id, priority_order);

-- 5. guardians
CREATE TABLE IF NOT EXISTS guardians (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  passenger_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  guardian_user_id UUID REFERENCES users(id) ON DELETE SET NULL,
  guardian_name TEXT NOT NULL,
  guardian_phone TEXT NOT NULL,
  guardian_email TEXT,
  relationship TEXT NOT NULL,
  tier TEXT NOT NULL DEFAULT 'primary' CHECK (tier IN ('primary', 'secondary')),
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'paused', 'revoked')),
  last_viewed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_guardians_passenger ON guardians(passenger_id);
CREATE INDEX IF NOT EXISTS idx_guardians_user ON guardians(guardian_user_id);

-- 6. guardian_invitations
CREATE TABLE IF NOT EXISTS guardian_invitations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  passenger_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  guardian_id UUID REFERENCES guardians(id) ON DELETE CASCADE,
  invitee_name TEXT NOT NULL,
  invitee_phone TEXT NOT NULL,
  invitee_email TEXT,
  relationship TEXT NOT NULL,
  tier TEXT NOT NULL DEFAULT 'primary' CHECK (tier IN ('primary', 'secondary')),
  invite_code TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'accepted', 'rejected', 'expired', 'revoked')),
  responded_at TIMESTAMPTZ,
  expires_at TIMESTAMPTZ NOT NULL DEFAULT (NOW() + INTERVAL '7 days'),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_guardian_invitations_passenger ON guardian_invitations(passenger_id, status);

-- 7. guardian_permissions
CREATE TABLE IF NOT EXISTS guardian_permissions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  passenger_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  guardian_id UUID NOT NULL REFERENCES guardians(id) ON DELETE CASCADE,
  journey_id UUID,
  sharing_scope TEXT NOT NULL DEFAULT 'this_journey' CHECK (sharing_scope IN ('this_journey', 'recurring', 'temporary')),
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  can_view_live_location BOOLEAN NOT NULL DEFAULT TRUE,
  can_view_route BOOLEAN NOT NULL DEFAULT TRUE,
  can_view_driver_vehicle BOOLEAN NOT NULL DEFAULT TRUE,
  can_view_timeline BOOLEAN NOT NULL DEFAULT TRUE,
  can_receive_alerts BOOLEAN NOT NULL DEFAULT TRUE,
  expires_at TIMESTAMPTZ,
  revoked_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_guardian_permissions_lookup ON guardian_permissions(guardian_id, is_active);

-- 8. transport_providers
CREATE TABLE IF NOT EXISTS transport_providers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  mode TEXT NOT NULL,
  adapter_type TEXT NOT NULL DEFAULT 'demo_adapter' CHECK (adapter_type IN ('demo_adapter', 'vahan_authorised', 'transit_gtfs', 'partner_webhook')),
  integration_status TEXT NOT NULL DEFAULT 'demo_only' CHECK (integration_status IN ('connected', 'demo_only', 'unavailable')),
  disclaimer TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 9. vehicle_records
CREATE TABLE IF NOT EXISTS vehicle_records (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  registration_number TEXT UNIQUE NOT NULL,
  vehicle_type TEXT NOT NULL,
  make_model TEXT NOT NULL,
  colour TEXT,
  provider_id UUID REFERENCES transport_providers(id) ON DELETE SET NULL,
  verification_status TEXT NOT NULL DEFAULT 'grey' CHECK (verification_status IN ('green', 'yellow', 'red', 'grey')),
  verification_source TEXT NOT NULL,
  is_demo_record BOOLEAN NOT NULL DEFAULT TRUE,
  status_explanation TEXT NOT NULL,
  last_verified_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_vehicle_reg ON vehicle_records(registration_number);

-- 10. driver_records
CREATE TABLE IF NOT EXISTS driver_records (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  driver_code TEXT UNIQUE NOT NULL,
  full_name TEXT NOT NULL,
  photo_url TEXT,
  provider_id UUID REFERENCES transport_providers(id) ON DELETE SET NULL,
  vehicle_id UUID REFERENCES vehicle_records(id) ON DELETE SET NULL,
  qr_token TEXT UNIQUE,
  status_code TEXT NOT NULL DEFAULT 'grey' CHECK (status_code IN ('green', 'yellow', 'red', 'grey')),
  status_explanation TEXT NOT NULL,
  is_demo_record BOOLEAN NOT NULL DEFAULT TRUE,
  positive_feedback_count INTEGER NOT NULL DEFAULT 0,
  complaints_received INTEGER NOT NULL DEFAULT 0,
  complaints_under_review INTEGER NOT NULL DEFAULT 0,
  corroborated_incidents INTEGER NOT NULL DEFAULT 0,
  resolved_complaints INTEGER NOT NULL DEFAULT 0,
  disputed_complaints INTEGER NOT NULL DEFAULT 0,
  last_updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 11. driver_verification_records
CREATE TABLE IF NOT EXISTS driver_verification_records (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  driver_id UUID NOT NULL REFERENCES driver_records(id) ON DELETE CASCADE,
  vehicle_id UUID REFERENCES vehicle_records(id) ON DELETE SET NULL,
  source_name TEXT NOT NULL,
  source_type TEXT NOT NULL CHECK (source_type IN ('demo_registry', 'authorised_api', 'provider_partner')),
  result_status TEXT NOT NULL CHECK (result_status IN ('green', 'yellow', 'red', 'grey')),
  notes TEXT NOT NULL,
  verified_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 12. driver_feedback
CREATE TABLE IF NOT EXISTS driver_feedback (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  driver_id UUID NOT NULL REFERENCES driver_records(id) ON DELETE CASCADE,
  author_user_id UUID REFERENCES users(id) ON DELETE SET NULL,
  feedback_type TEXT NOT NULL CHECK (feedback_type IN ('positive', 'complaint')),
  category TEXT NOT NULL,
  summary TEXT NOT NULL,
  review_status TEXT NOT NULL DEFAULT 'under_review' CHECK (review_status IN ('verified_positive', 'under_review', 'corroborated', 'resolved', 'disputed', 'rejected')),
  confidence_score NUMERIC(4,2) NOT NULL DEFAULT 0.50,
  is_demo_record BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 13. driver_appeals
CREATE TABLE IF NOT EXISTS driver_appeals (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  driver_id UUID NOT NULL REFERENCES driver_records(id) ON DELETE CASCADE,
  feedback_id UUID REFERENCES driver_feedback(id) ON DELETE SET NULL,
  submitted_by TEXT NOT NULL,
  appeal_reason TEXT NOT NULL,
  supporting_details TEXT,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'in_review', 'upheld', 'rejected')),
  reviewer_notes TEXT,
  reviewed_by UUID REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 14. journeys
CREATE TABLE IF NOT EXISTS journeys (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  passenger_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  origin_name TEXT NOT NULL,
  origin_lat DOUBLE PRECISION NOT NULL,
  origin_lng DOUBLE PRECISION NOT NULL,
  destination_name TEXT NOT NULL,
  destination_lat DOUBLE PRECISION NOT NULL,
  destination_lng DOUBLE PRECISION NOT NULL,
  transport_mode TEXT NOT NULL,
  vehicle_id UUID REFERENCES vehicle_records(id) ON DELETE SET NULL,
  driver_id UUID REFERENCES driver_records(id) ON DELETE SET NULL,
  vehicle_reg_manual TEXT,
  driver_name_manual TEXT,
  status TEXT NOT NULL DEFAULT 'planned' CHECK (status IN ('planned', 'active', 'attention_required', 'checkin_requested', 'emergency', 'completed', 'cancelled')),
  risk_level TEXT NOT NULL DEFAULT 'normal' CHECK (risk_level IN ('normal', 'low', 'moderate', 'elevated', 'critical')),
  risk_explanation JSONB NOT NULL DEFAULT '[]'::jsonb,
  distance_km NUMERIC(8,2) NOT NULL DEFAULT 0,
  estimated_duration_min INTEGER NOT NULL DEFAULT 0,
  estimated_fare_inr NUMERIC(10,2),
  quoted_fare_inr NUMERIC(10,2),
  eta_iso TIMESTAMPTZ,
  started_at TIMESTAMPTZ,
  completed_at TIMESTAMPTZ,
  safe_arrival_pin_verified BOOLEAN NOT NULL DEFAULT FALSE,
  is_simulated BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_journeys_passenger_status ON journeys(passenger_id, status);

-- 15. journey_routes
CREATE TABLE IF NOT EXISTS journey_routes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  journey_id UUID NOT NULL REFERENCES journeys(id) ON DELETE CASCADE,
  route_label TEXT NOT NULL,
  waypoints JSONB NOT NULL,
  safety_notes JSONB NOT NULL DEFAULT '[]'::jsonb,
  safe_pickups JSONB NOT NULL DEFAULT '[]'::jsonb,
  checklist JSONB NOT NULL DEFAULT '[]'::jsonb,
  is_selected BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 16. journey_locations
CREATE TABLE IF NOT EXISTS journey_locations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  journey_id UUID NOT NULL REFERENCES journeys(id) ON DELETE CASCADE,
  lat DOUBLE PRECISION NOT NULL,
  lng DOUBLE PRECISION NOT NULL,
  speed_kmh NUMERIC(6,2),
  heading NUMERIC(6,2),
  accuracy_m NUMERIC(6,2),
  source TEXT NOT NULL DEFAULT 'simulated' CHECK (source IN ('browser_gps', 'simulated')),
  network_status TEXT NOT NULL DEFAULT 'online',
  battery_percent INTEGER,
  recorded_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_journey_locations_time ON journey_locations(journey_id, recorded_at DESC);

-- 17. journey_events
CREATE TABLE IF NOT EXISTS journey_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  journey_id UUID NOT NULL REFERENCES journeys(id) ON DELETE CASCADE,
  event_type TEXT NOT NULL,
  title TEXT NOT NULL,
  description TEXT NOT NULL,
  severity TEXT NOT NULL DEFAULT 'info' CHECK (severity IN ('info', 'warning', 'alert', 'critical', 'success')),
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_journey_events_journey ON journey_events(journey_id, created_at ASC);

-- 18. journey_anomalies
CREATE TABLE IF NOT EXISTS journey_anomalies (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  journey_id UUID NOT NULL REFERENCES journeys(id) ON DELETE CASCADE,
  anomaly_type TEXT NOT NULL,
  severity TEXT NOT NULL CHECK (severity IN ('low', 'moderate', 'high', 'critical')),
  explanation TEXT NOT NULL,
  contributing_signals JSONB NOT NULL DEFAULT '[]'::jsonb,
  recommended_action TEXT NOT NULL,
  passenger_response TEXT NOT NULL DEFAULT 'pending' CHECK (passenger_response IN ('pending', 'safe_ok', 'needs_help', 'dismissed')),
  responded_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 19. safety_locations
CREATE TABLE IF NOT EXISTS safety_locations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  category TEXT NOT NULL CHECK (category IN ('police_station', 'hospital', 'transit_hub', 'safe_pickup', 'public_facility', 'helpline')),
  address TEXT NOT NULL,
  city TEXT NOT NULL DEFAULT 'Chennai',
  lat DOUBLE PRECISION NOT NULL,
  lng DOUBLE PRECISION NOT NULL,
  phone TEXT,
  open_24x7 BOOLEAN NOT NULL DEFAULT TRUE,
  well_lit BOOLEAN NOT NULL DEFAULT TRUE,
  data_source_type TEXT NOT NULL DEFAULT 'demo_directory' CHECK (data_source_type IN ('verified_official', 'demo_directory')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 20. incident_reports
CREATE TABLE IF NOT EXISTS incident_reports (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tracking_code TEXT UNIQUE NOT NULL,
  reporter_id UUID REFERENCES users(id) ON DELETE SET NULL,
  is_anonymous BOOLEAN NOT NULL DEFAULT FALSE,
  language TEXT NOT NULL DEFAULT 'en' CHECK (language IN ('en', 'ta')),
  category TEXT NOT NULL,
  transport_mode TEXT NOT NULL,
  location_name TEXT NOT NULL,
  lat DOUBLE PRECISION NOT NULL,
  lng DOUBLE PRECISION NOT NULL,
  incident_at TIMESTAMPTZ NOT NULL,
  description TEXT NOT NULL,
  vehicle_reg TEXT,
  driver_ref TEXT,
  status TEXT NOT NULL DEFAULT 'received' CHECK (status IN ('received', 'under_review', 'info_requested', 'corroborated', 'resolved', 'disputed', 'rejected')),
  duplicate_flag BOOLEAN NOT NULL DEFAULT FALSE,
  confidence_score NUMERIC(4,2) NOT NULL DEFAULT 0.40,
  is_demo_record BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_incident_reports_status ON incident_reports(status, created_at DESC);

-- 21. incident_evidence
CREATE TABLE IF NOT EXISTS incident_evidence (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  report_id UUID NOT NULL REFERENCES incident_reports(id) ON DELETE CASCADE,
  uploader_id UUID REFERENCES users(id) ON DELETE SET NULL,
  evidence_type TEXT NOT NULL,
  file_name TEXT NOT NULL,
  notes TEXT,
  retention_policy TEXT NOT NULL DEFAULT 'user_controlled',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 22. report_reviews
CREATE TABLE IF NOT EXISTS report_reviews (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  report_id UUID NOT NULL REFERENCES incident_reports(id) ON DELETE CASCADE,
  moderator_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  decision TEXT NOT NULL,
  rationale TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 23. report_duplicates
CREATE TABLE IF NOT EXISTS report_duplicates (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  report_id UUID NOT NULL REFERENCES incident_reports(id) ON DELETE CASCADE,
  matched_report_id UUID NOT NULL REFERENCES incident_reports(id) ON DELETE CASCADE,
  similarity_score NUMERIC(4,2) NOT NULL,
  reason TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 24. community_insights
CREATE TABLE IF NOT EXISTS community_insights (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  area_name TEXT NOT NULL,
  center_lat DOUBLE PRECISION NOT NULL,
  center_lng DOUBLE PRECISION NOT NULL,
  dominant_category TEXT NOT NULL,
  corroborated_count INTEGER NOT NULL DEFAULT 0,
  total_reports_window INTEGER NOT NULL DEFAULT 0,
  confidence_level TEXT NOT NULL CHECK (confidence_level IN ('low', 'medium', 'high')),
  trend_summary TEXT NOT NULL,
  time_window TEXT NOT NULL DEFAULT '30d',
  last_updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 25. emergency_events
CREATE TABLE IF NOT EXISTS emergency_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  passenger_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  journey_id UUID REFERENCES journeys(id) ON DELETE SET NULL,
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('pending_countdown', 'active', 'cancelled_false_alarm', 'resolved')),
  silent_mode BOOLEAN NOT NULL DEFAULT FALSE,
  last_lat DOUBLE PRECISION,
  last_lng DOUBLE PRECISION,
  last_location_label TEXT,
  location_is_live BOOLEAN NOT NULL DEFAULT FALSE,
  escalation_stage INTEGER NOT NULL DEFAULT 1,
  triggered_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  resolved_at TIMESTAMPTZ,
  notes TEXT
);

-- 26. emergency_acknowledgements
CREATE TABLE IF NOT EXISTS emergency_acknowledgements (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  emergency_event_id UUID NOT NULL REFERENCES emergency_events(id) ON DELETE CASCADE,
  recipient_name TEXT NOT NULL,
  recipient_contact TEXT NOT NULL,
  recipient_type TEXT NOT NULL CHECK (recipient_type IN ('guardian', 'emergency_contact')),
  cascade_tier INTEGER NOT NULL DEFAULT 1,
  delivery_status TEXT NOT NULL DEFAULT 'dispatched',
  acknowledged BOOLEAN NOT NULL DEFAULT FALSE,
  acknowledged_at TIMESTAMPTZ,
  response_note TEXT,
  notified_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 27. notifications
CREATE TABLE IF NOT EXISTS notifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  message TEXT NOT NULL,
  category TEXT NOT NULL,
  severity TEXT NOT NULL DEFAULT 'info' CHECK (severity IN ('info', 'warning', 'alert', 'critical', 'success')),
  channel TEXT NOT NULL DEFAULT 'in_app',
  related_entity_type TEXT,
  related_entity_id UUID,
  is_read BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_notifications_user_read ON notifications(user_id, is_read, created_at DESC);

-- 28. consent_records
CREATE TABLE IF NOT EXISTS consent_records (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  consent_type TEXT NOT NULL,
  granted BOOLEAN NOT NULL,
  target_id UUID,
  purpose TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 29. access_logs
CREATE TABLE IF NOT EXISTS access_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  subject_user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  resource_type TEXT NOT NULL,
  resource_id UUID,
  purpose TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 30. audit_logs
CREATE TABLE IF NOT EXISTS audit_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_user_id UUID REFERENCES users(id) ON DELETE SET NULL,
  actor_role TEXT NOT NULL,
  action TEXT NOT NULL,
  target_type TEXT NOT NULL,
  target_id TEXT,
  details JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ==============================================================================
-- ROW-LEVEL SECURITY (RLS) POLICIES FOR SUPABASE
-- ==============================================================================
ALTER TABLE users ENABLE ROW LEVEL SECURITY;
ALTER TABLE user_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE user_preferences ENABLE ROW LEVEL SECURITY;
ALTER TABLE emergency_contacts ENABLE ROW LEVEL SECURITY;
ALTER TABLE guardians ENABLE ROW LEVEL SECURITY;
ALTER TABLE guardian_permissions ENABLE ROW LEVEL SECURITY;
ALTER TABLE journeys ENABLE ROW LEVEL SECURITY;
ALTER TABLE journey_locations ENABLE ROW LEVEL SECURITY;
ALTER TABLE emergency_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE consent_records ENABLE ROW LEVEL SECURITY;
ALTER TABLE access_logs ENABLE ROW LEVEL SECURITY;

-- Example RLS Policies (Passenger owns data; Guardian sees only explicitly authorised active sharing)
CREATE POLICY passenger_own_journeys ON journeys
  FOR ALL USING (auth.uid() = passenger_id);

CREATE POLICY guardian_authorised_journeys ON journeys
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM guardian_permissions gp
      JOIN guardians g ON g.id = gp.guardian_id
      WHERE g.guardian_user_id = auth.uid()
        AND g.passenger_id = journeys.passenger_id
        AND g.status = 'active'
        AND gp.is_active = TRUE
        AND (gp.journey_id IS NULL OR gp.journey_id = journeys.id)
    )
  );

CREATE POLICY user_own_notifications ON notifications
  FOR ALL USING (auth.uid() = user_id);
