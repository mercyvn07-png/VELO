import { DatabaseSync } from 'node:sqlite';

export function initSqliteSchema(db: DatabaseSync): void {
  db.exec(`
    PRAGMA foreign_keys = ON;
    PRAGMA journal_mode = WAL;

    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      email TEXT UNIQUE NOT NULL,
      phone TEXT UNIQUE,
      password_hash TEXT NOT NULL,
      role TEXT NOT NULL CHECK (role IN ('passenger', 'guardian', 'admin')) DEFAULT 'passenger',
      is_verified INTEGER NOT NULL DEFAULT 0,
      otp_verified INTEGER NOT NULL DEFAULT 0,
      account_status TEXT NOT NULL CHECK (account_status IN ('active', 'suspended', 'deleted')) DEFAULT 'active',
      onboarding_completed INTEGER NOT NULL DEFAULT 0,
      privacy_accepted_at TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS user_profiles (
      user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
      full_name TEXT NOT NULL,
      display_name TEXT,
      avatar_url TEXT,
      city TEXT DEFAULT 'Chennai',
      emergency_pin_hash TEXT,
      safe_arrival_pin TEXT DEFAULT '2580',
      blood_group TEXT,
      medical_notes TEXT,
      preferred_language TEXT NOT NULL DEFAULT 'en' CHECK (preferred_language IN ('en', 'ta')),
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS user_preferences (
      user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
      theme TEXT NOT NULL DEFAULT 'dark' CHECK (theme IN ('light', 'dark')),
      high_contrast INTEGER NOT NULL DEFAULT 0,
      font_scale TEXT NOT NULL DEFAULT 'normal' CHECK (font_scale IN ('normal', 'large', 'xl')),
      voice_assisted INTEGER NOT NULL DEFAULT 0,
      preferred_modes TEXT NOT NULL DEFAULT '["cab","auto","metro"]',
      default_guardian_sharing INTEGER NOT NULL DEFAULT 1,
      checkin_interval_minutes INTEGER NOT NULL DEFAULT 10,
      location_consent_granted INTEGER NOT NULL DEFAULT 0,
      location_consent_at TEXT,
      notification_channels TEXT NOT NULL DEFAULT '{"in_app":true,"email":true,"sms":false,"push":true}',
      escalation_wait_seconds INTEGER NOT NULL DEFAULT 60,
      data_retention_days INTEGER NOT NULL DEFAULT 90,
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS emergency_contacts (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      name TEXT NOT NULL,
      phone TEXT NOT NULL,
      email TEXT,
      relationship TEXT NOT NULL,
      priority_order INTEGER NOT NULL DEFAULT 1,
      is_primary INTEGER NOT NULL DEFAULT 0,
      verification_status TEXT NOT NULL DEFAULT 'verified' CHECK (verification_status IN ('pending', 'verified')),
      notify_on_sos INTEGER NOT NULL DEFAULT 1,
      notify_on_anomaly INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
    CREATE INDEX IF NOT EXISTS idx_emergency_contacts_user ON emergency_contacts(user_id, priority_order);

    CREATE TABLE IF NOT EXISTS guardians (
      id TEXT PRIMARY KEY,
      passenger_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      guardian_user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
      guardian_name TEXT NOT NULL,
      guardian_phone TEXT NOT NULL,
      guardian_email TEXT,
      relationship TEXT NOT NULL,
      tier TEXT NOT NULL DEFAULT 'primary' CHECK (tier IN ('primary', 'secondary')),
      status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'paused', 'revoked')),
      last_viewed_at TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
    CREATE INDEX IF NOT EXISTS idx_guardians_passenger ON guardians(passenger_id);
    CREATE INDEX IF NOT EXISTS idx_guardians_user ON guardians(guardian_user_id);

    CREATE TABLE IF NOT EXISTS guardian_invitations (
      id TEXT PRIMARY KEY,
      passenger_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      guardian_id TEXT REFERENCES guardians(id) ON DELETE CASCADE,
      invitee_name TEXT NOT NULL,
      invitee_phone TEXT NOT NULL,
      invitee_email TEXT,
      relationship TEXT NOT NULL,
      tier TEXT NOT NULL DEFAULT 'primary' CHECK (tier IN ('primary', 'secondary')),
      invite_code TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'accepted', 'rejected', 'expired', 'revoked')),
      responded_at TEXT,
      expires_at TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS guardian_permissions (
      id TEXT PRIMARY KEY,
      passenger_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      guardian_id TEXT NOT NULL REFERENCES guardians(id) ON DELETE CASCADE,
      journey_id TEXT,
      sharing_scope TEXT NOT NULL DEFAULT 'this_journey' CHECK (sharing_scope IN ('this_journey', 'recurring', 'temporary')),
      is_active INTEGER NOT NULL DEFAULT 1,
      can_view_live_location INTEGER NOT NULL DEFAULT 1,
      can_view_route INTEGER NOT NULL DEFAULT 1,
      can_view_driver_vehicle INTEGER NOT NULL DEFAULT 1,
      can_view_timeline INTEGER NOT NULL DEFAULT 1,
      can_receive_alerts INTEGER NOT NULL DEFAULT 1,
      expires_at TEXT,
      revoked_at TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS transport_providers (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      mode TEXT NOT NULL,
      adapter_type TEXT NOT NULL DEFAULT 'demo_adapter',
      integration_status TEXT NOT NULL DEFAULT 'demo_only',
      disclaimer TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS vehicle_records (
      id TEXT PRIMARY KEY,
      registration_number TEXT UNIQUE NOT NULL,
      vehicle_type TEXT NOT NULL,
      make_model TEXT NOT NULL,
      colour TEXT,
      provider_id TEXT REFERENCES transport_providers(id) ON DELETE SET NULL,
      verification_status TEXT NOT NULL DEFAULT 'grey' CHECK (verification_status IN ('green', 'yellow', 'red', 'grey')),
      verification_source TEXT NOT NULL,
      is_demo_record INTEGER NOT NULL DEFAULT 1,
      status_explanation TEXT NOT NULL,
      last_verified_at TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS driver_records (
      id TEXT PRIMARY KEY,
      driver_code TEXT UNIQUE NOT NULL,
      full_name TEXT NOT NULL,
      photo_url TEXT,
      provider_id TEXT REFERENCES transport_providers(id) ON DELETE SET NULL,
      vehicle_id TEXT REFERENCES vehicle_records(id) ON DELETE SET NULL,
      qr_token TEXT UNIQUE,
      status_code TEXT NOT NULL DEFAULT 'grey' CHECK (status_code IN ('green', 'yellow', 'red', 'grey')),
      status_explanation TEXT NOT NULL,
      is_demo_record INTEGER NOT NULL DEFAULT 1,
      positive_feedback_count INTEGER NOT NULL DEFAULT 0,
      complaints_received INTEGER NOT NULL DEFAULT 0,
      complaints_under_review INTEGER NOT NULL DEFAULT 0,
      corroborated_incidents INTEGER NOT NULL DEFAULT 0,
      resolved_complaints INTEGER NOT NULL DEFAULT 0,
      disputed_complaints INTEGER NOT NULL DEFAULT 0,
      last_updated_at TEXT NOT NULL DEFAULT (datetime('now')),
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS driver_verification_records (
      id TEXT PRIMARY KEY,
      driver_id TEXT NOT NULL REFERENCES driver_records(id) ON DELETE CASCADE,
      vehicle_id TEXT REFERENCES vehicle_records(id) ON DELETE SET NULL,
      source_name TEXT NOT NULL,
      source_type TEXT NOT NULL,
      result_status TEXT NOT NULL CHECK (result_status IN ('green', 'yellow', 'red', 'grey')),
      notes TEXT NOT NULL,
      verified_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS driver_feedback (
      id TEXT PRIMARY KEY,
      driver_id TEXT NOT NULL REFERENCES driver_records(id) ON DELETE CASCADE,
      author_user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
      feedback_type TEXT NOT NULL CHECK (feedback_type IN ('positive', 'complaint')),
      category TEXT NOT NULL,
      summary TEXT NOT NULL,
      review_status TEXT NOT NULL DEFAULT 'under_review',
      confidence_score REAL NOT NULL DEFAULT 0.5,
      is_demo_record INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS driver_appeals (
      id TEXT PRIMARY KEY,
      driver_id TEXT NOT NULL REFERENCES driver_records(id) ON DELETE CASCADE,
      feedback_id TEXT REFERENCES driver_feedback(id) ON DELETE SET NULL,
      submitted_by TEXT NOT NULL,
      appeal_reason TEXT NOT NULL,
      supporting_details TEXT,
      status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'in_review', 'upheld', 'rejected')),
      reviewer_notes TEXT,
      reviewed_by TEXT REFERENCES users(id) ON DELETE SET NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS journeys (
      id TEXT PRIMARY KEY,
      passenger_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      origin_name TEXT NOT NULL,
      origin_lat REAL NOT NULL,
      origin_lng REAL NOT NULL,
      destination_name TEXT NOT NULL,
      destination_lat REAL NOT NULL,
      destination_lng REAL NOT NULL,
      transport_mode TEXT NOT NULL,
      vehicle_id TEXT REFERENCES vehicle_records(id) ON DELETE SET NULL,
      driver_id TEXT REFERENCES driver_records(id) ON DELETE SET NULL,
      vehicle_reg_manual TEXT,
      driver_name_manual TEXT,
      status TEXT NOT NULL DEFAULT 'planned' CHECK (status IN ('planned', 'active', 'attention_required', 'checkin_requested', 'emergency', 'completed', 'cancelled')),
      risk_level TEXT NOT NULL DEFAULT 'normal' CHECK (risk_level IN ('normal', 'low', 'moderate', 'elevated', 'critical')),
      risk_explanation TEXT NOT NULL DEFAULT '[]',
      distance_km REAL NOT NULL DEFAULT 0,
      estimated_duration_min INTEGER NOT NULL DEFAULT 0,
      estimated_fare_inr REAL,
      quoted_fare_inr REAL,
      eta_iso TEXT,
      started_at TEXT,
      completed_at TEXT,
      safe_arrival_pin_verified INTEGER NOT NULL DEFAULT 0,
      is_simulated INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
    CREATE INDEX IF NOT EXISTS idx_journeys_passenger_status ON journeys(passenger_id, status);

    CREATE TABLE IF NOT EXISTS journey_routes (
      id TEXT PRIMARY KEY,
      journey_id TEXT NOT NULL REFERENCES journeys(id) ON DELETE CASCADE,
      route_label TEXT NOT NULL,
      waypoints TEXT NOT NULL,
      safety_notes TEXT NOT NULL DEFAULT '[]',
      safe_pickups TEXT NOT NULL DEFAULT '[]',
      checklist TEXT NOT NULL DEFAULT '[]',
      is_selected INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS journey_locations (
      id TEXT PRIMARY KEY,
      journey_id TEXT NOT NULL REFERENCES journeys(id) ON DELETE CASCADE,
      lat REAL NOT NULL,
      lng REAL NOT NULL,
      speed_kmh REAL,
      heading REAL,
      accuracy_m REAL,
      source TEXT NOT NULL DEFAULT 'simulated' CHECK (source IN ('browser_gps', 'simulated')),
      network_status TEXT NOT NULL DEFAULT 'online',
      battery_percent INTEGER,
      recorded_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
    CREATE INDEX IF NOT EXISTS idx_journey_locations_time ON journey_locations(journey_id, recorded_at DESC);

    CREATE TABLE IF NOT EXISTS journey_events (
      id TEXT PRIMARY KEY,
      journey_id TEXT NOT NULL REFERENCES journeys(id) ON DELETE CASCADE,
      event_type TEXT NOT NULL,
      title TEXT NOT NULL,
      description TEXT NOT NULL,
      severity TEXT NOT NULL DEFAULT 'info' CHECK (severity IN ('info', 'warning', 'alert', 'critical', 'success')),
      metadata TEXT NOT NULL DEFAULT '{}',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS journey_anomalies (
      id TEXT PRIMARY KEY,
      journey_id TEXT NOT NULL REFERENCES journeys(id) ON DELETE CASCADE,
      anomaly_type TEXT NOT NULL,
      severity TEXT NOT NULL CHECK (severity IN ('low', 'moderate', 'high', 'critical')),
      explanation TEXT NOT NULL,
      contributing_signals TEXT NOT NULL DEFAULT '[]',
      recommended_action TEXT NOT NULL,
      passenger_response TEXT NOT NULL DEFAULT 'pending' CHECK (passenger_response IN ('pending', 'safe_ok', 'needs_help', 'dismissed')),
      responded_at TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS safety_locations (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      category TEXT NOT NULL CHECK (category IN ('police_station', 'hospital', 'transit_hub', 'safe_pickup', 'public_facility', 'helpline')),
      address TEXT NOT NULL,
      city TEXT NOT NULL DEFAULT 'Chennai',
      lat REAL NOT NULL,
      lng REAL NOT NULL,
      phone TEXT,
      open_24x7 INTEGER NOT NULL DEFAULT 1,
      well_lit INTEGER NOT NULL DEFAULT 1,
      data_source_type TEXT NOT NULL DEFAULT 'demo_directory',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS incident_reports (
      id TEXT PRIMARY KEY,
      tracking_code TEXT UNIQUE NOT NULL,
      reporter_id TEXT REFERENCES users(id) ON DELETE SET NULL,
      is_anonymous INTEGER NOT NULL DEFAULT 0,
      language TEXT NOT NULL DEFAULT 'en' CHECK (language IN ('en', 'ta')),
      category TEXT NOT NULL,
      transport_mode TEXT NOT NULL,
      location_name TEXT NOT NULL,
      lat REAL NOT NULL,
      lng REAL NOT NULL,
      incident_at TEXT NOT NULL,
      description TEXT NOT NULL,
      vehicle_reg TEXT,
      driver_ref TEXT,
      status TEXT NOT NULL DEFAULT 'received' CHECK (status IN ('received', 'under_review', 'info_requested', 'corroborated', 'resolved', 'disputed', 'rejected')),
      duplicate_flag INTEGER NOT NULL DEFAULT 0,
      confidence_score REAL NOT NULL DEFAULT 0.4,
      is_demo_record INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS incident_evidence (
      id TEXT PRIMARY KEY,
      report_id TEXT NOT NULL REFERENCES incident_reports(id) ON DELETE CASCADE,
      uploader_id TEXT REFERENCES users(id) ON DELETE SET NULL,
      evidence_type TEXT NOT NULL,
      file_name TEXT NOT NULL,
      notes TEXT,
      retention_policy TEXT NOT NULL DEFAULT 'user_controlled',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS report_reviews (
      id TEXT PRIMARY KEY,
      report_id TEXT NOT NULL REFERENCES incident_reports(id) ON DELETE CASCADE,
      moderator_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      decision TEXT NOT NULL,
      rationale TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS report_duplicates (
      id TEXT PRIMARY KEY,
      report_id TEXT NOT NULL REFERENCES incident_reports(id) ON DELETE CASCADE,
      matched_report_id TEXT NOT NULL REFERENCES incident_reports(id) ON DELETE CASCADE,
      similarity_score REAL NOT NULL,
      reason TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS community_insights (
      id TEXT PRIMARY KEY,
      area_name TEXT NOT NULL,
      center_lat REAL NOT NULL,
      center_lng REAL NOT NULL,
      dominant_category TEXT NOT NULL,
      corroborated_count INTEGER NOT NULL DEFAULT 0,
      total_reports_window INTEGER NOT NULL DEFAULT 0,
      confidence_level TEXT NOT NULL CHECK (confidence_level IN ('low', 'medium', 'high')),
      trend_summary TEXT NOT NULL,
      time_window TEXT NOT NULL DEFAULT '30d',
      last_updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS emergency_events (
      id TEXT PRIMARY KEY,
      passenger_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      journey_id TEXT REFERENCES journeys(id) ON DELETE SET NULL,
      status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('pending_countdown', 'active', 'cancelled_false_alarm', 'resolved')),
      silent_mode INTEGER NOT NULL DEFAULT 0,
      last_lat REAL,
      last_lng REAL,
      last_location_label TEXT,
      location_is_live INTEGER NOT NULL DEFAULT 0,
      escalation_stage INTEGER NOT NULL DEFAULT 1,
      triggered_at TEXT NOT NULL DEFAULT (datetime('now')),
      resolved_at TEXT,
      notes TEXT
    );

    CREATE TABLE IF NOT EXISTS emergency_acknowledgements (
      id TEXT PRIMARY KEY,
      emergency_event_id TEXT NOT NULL REFERENCES emergency_events(id) ON DELETE CASCADE,
      recipient_name TEXT NOT NULL,
      recipient_contact TEXT NOT NULL,
      recipient_type TEXT NOT NULL CHECK (recipient_type IN ('guardian', 'emergency_contact')),
      cascade_tier INTEGER NOT NULL DEFAULT 1,
      delivery_status TEXT NOT NULL DEFAULT 'dispatched',
      acknowledged INTEGER NOT NULL DEFAULT 0,
      acknowledged_at TEXT,
      response_note TEXT,
      notified_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS notifications (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      title TEXT NOT NULL,
      message TEXT NOT NULL,
      category TEXT NOT NULL,
      severity TEXT NOT NULL DEFAULT 'info' CHECK (severity IN ('info', 'warning', 'alert', 'critical', 'success')),
      channel TEXT NOT NULL DEFAULT 'in_app',
      related_entity_type TEXT,
      related_entity_id TEXT,
      is_read INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
    CREATE INDEX IF NOT EXISTS idx_notifications_user_read ON notifications(user_id, is_read, created_at DESC);

    CREATE TABLE IF NOT EXISTS consent_records (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      consent_type TEXT NOT NULL,
      granted INTEGER NOT NULL,
      target_id TEXT,
      purpose TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS access_logs (
      id TEXT PRIMARY KEY,
      actor_user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      subject_user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      resource_type TEXT NOT NULL,
      resource_id TEXT,
      purpose TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS audit_logs (
      id TEXT PRIMARY KEY,
      actor_user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
      actor_role TEXT NOT NULL,
      action TEXT NOT NULL,
      target_type TEXT NOT NULL,
      target_id TEXT,
      details TEXT NOT NULL DEFAULT '{}',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS saved_places (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      label TEXT NOT NULL,
      category TEXT NOT NULL CHECK (category IN ('home', 'college', 'workplace', 'custom')) DEFAULT 'custom',
      address TEXT NOT NULL,
      lat REAL NOT NULL,
      lng REAL NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
    CREATE INDEX IF NOT EXISTS idx_saved_places_user ON saved_places(user_id);

    CREATE TABLE IF NOT EXISTS recent_locations (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      address TEXT NOT NULL,
      lat REAL NOT NULL,
      lng REAL NOT NULL,
      source TEXT NOT NULL DEFAULT 'manual',
      used_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
    CREATE INDEX IF NOT EXISTS idx_recent_locations_user ON recent_locations(user_id, used_at DESC);

    CREATE TABLE IF NOT EXISTS fir_drafts (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      incident_type TEXT NOT NULL,
      incident_date TEXT NOT NULL,
      incident_time TEXT NOT NULL,
      incident_location TEXT NOT NULL,
      nearest_station_name TEXT,
      user_description TEXT NOT NULL,
      witness_info TEXT,
      evidence_refs TEXT NOT NULL DEFAULT '[]',
      requested_assistance TEXT,
      complainant_name TEXT,
      complainant_contact TEXT,
      draft_text TEXT NOT NULL,
      official_reference_number TEXT,
      consent_to_share_with_guardian INTEGER NOT NULL DEFAULT 0,
      status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'ready', 'submitted_externally')),
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
    CREATE INDEX IF NOT EXISTS idx_fir_drafts_user ON fir_drafts(user_id, updated_at DESC);

    CREATE TABLE IF NOT EXISTS legal_resources (
      id TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      category TEXT NOT NULL,
      jurisdiction TEXT NOT NULL,
      summary TEXT NOT NULL,
      guidance_steps TEXT NOT NULL DEFAULT '[]',
      official_url TEXT,
      helpline TEXT,
      source_name TEXT NOT NULL,
      last_reviewed_date TEXT NOT NULL,
      is_demo_directory INTEGER NOT NULL DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS empower_opportunities (
      id TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      category TEXT NOT NULL CHECK (category IN ('scholarship', 'upskilling', 'mobility_grant', 'entrepreneurship', 'community_network')),
      provider TEXT NOT NULL,
      city_or_scope TEXT NOT NULL,
      summary TEXT NOT NULL,
      eligibility TEXT NOT NULL,
      apply_url TEXT,
      deadline_label TEXT,
      is_demo_listing INTEGER NOT NULL DEFAULT 1
    );

    CREATE TABLE IF NOT EXISTS empower_bookmarks (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      opportunity_id TEXT NOT NULL REFERENCES empower_opportunities(id) ON DELETE CASCADE,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      UNIQUE(user_id, opportunity_id)
    );
  `);

  // Non-destructive column upgrades for existing SQLite databases
  const ensureColumn = (table: string, col: string, ddl: string) => {
    const cols = db.prepare(`PRAGMA table_info(${table})`).all() as Array<{ name: string }>;
    if (!cols.some((c) => c.name === col)) {
      db.exec(`ALTER TABLE ${table} ADD COLUMN ${ddl}`);
    }
  };

  ensureColumn('emergency_events', 'last_accuracy_m', 'last_accuracy_m REAL');
  ensureColumn('emergency_events', 'last_location_at', 'last_location_at TEXT');
  ensureColumn('emergency_events', 'location_freshness', "location_freshness TEXT NOT NULL DEFAULT 'unavailable'");
  ensureColumn('emergency_events', 'escalation_interval_sec', 'escalation_interval_sec INTEGER NOT NULL DEFAULT 60');
  ensureColumn('emergency_events', 'network_status', "network_status TEXT NOT NULL DEFAULT 'online'");
  ensureColumn('emergency_events', 'battery_percent', 'battery_percent INTEGER');
  ensureColumn('emergency_acknowledgements', 'attempt_status', "attempt_status TEXT NOT NULL DEFAULT 'notification_attempted'");
}
