import bcrypt from 'bcryptjs';
import { DatabaseSync } from 'node:sqlite';
import { getDb } from './database.js';

export const DEMO_IDS = {
  passengerId: '11111111-1111-4111-8111-111111111101',
  guardianPrimaryId: '11111111-1111-4111-8111-111111111102',
  guardianSecondaryId: '11111111-1111-4111-8111-111111111103',
  adminId: '11111111-1111-4111-8111-111111111104',
  guardianRel1: '22222222-2222-4222-8222-222222222201',
  guardianRel2: '22222222-2222-4222-8222-222222222202',
  providerCab: '33333333-3333-4333-8333-333333333301',
  providerAuto: '33333333-3333-4333-8333-333333333302',
  providerMetro: '33333333-3333-4333-8333-333333333303',
  vehicleGreen: '44444444-4444-4444-8444-444444444401',
  vehicleYellow: '44444444-4444-4444-8444-444444444402',
  vehicleRed: '44444444-4444-4444-8444-444444444403',
  vehicleGrey: '44444444-4444-4444-8444-444444444404',
  driverGreen: '55555555-5555-4555-8555-555555555501',
  driverYellow: '55555555-5555-4555-8555-555555555502',
  driverRed: '55555555-5555-4555-8555-555555555503',
  driverGrey: '55555555-5555-4555-8555-555555555504',
};

export function ensureReferenceData(db: DatabaseSync): void {
  const legalCount = (db.prepare('SELECT COUNT(*) as cnt FROM legal_resources').get() as { cnt: number }).cnt;
  if (legalCount === 0) {
    const insertLegal = db.prepare(`
      INSERT INTO legal_resources (id, title, category, jurisdiction, summary, guidance_steps, official_url, helpline, source_name, last_reviewed_date, is_demo_directory)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    insertLegal.run(
      'leg-1',
      'Zero FIR & Cognizable Offence Filing Rights',
      'women_rights',
      'India (Pan-India)',
      'Under Indian criminal procedure (BNSS / Section 173), any police station can register a Zero FIR regardless of where the incident occurred and transfer it to the jurisdictional station.',
      JSON.stringify([
        'Request a free copy of the registered FIR as your statutory right.',
        'For sexual offences or harassment, a woman officer should record the statement where feasible.',
        'If a station refuses to register a complaint, you may approach the Superintendent of Police or file online via state citizen portals.',
      ]),
      'https://digitalpolice.gov.in/',
      '112 / 181',
      'Bharatiya Nagarik Suraksha Sanhita (BNSS) Public Reference — Informational Only',
      '2026-10-01',
      0
    );
    insertLegal.run(
      'leg-2',
      'Reporting Harassment & Cyber-Enabled Abuse',
      'reporting_harassment',
      'India (Pan-India)',
      'Covers street harassment, stalking, voyeurism, transit intimidation, and online/messaging threats linked to travel.',
      JSON.stringify([
        'Preserve screenshots, ride receipts, vehicle registration details, and timestamps without altering originals.',
        'Use 112 for immediate safety or 181 (Women Helpline) / 1091 for support.',
        'For digital harassment or blackmail, report via cybercrime.gov.in or dial 1930.',
      ]),
      'https://cybercrime.gov.in/',
      '181 / 1930',
      'Ministry of Home Affairs & NCW Public Portal Reference — Informational Only',
      '2026-10-01',
      0
    );
    insertLegal.run(
      'leg-3',
      'Tamil Nadu Police Citizen Portal & Kavalan Support',
      'official_portal',
      'Tamil Nadu, India',
      'Official Tamil Nadu Police online complaint & citizen verification channels and All Women Police Stations (AWPS).',
      JSON.stringify([
        'Use the Tamil Nadu Police Citizen Portal for online complaints and lost document/status inquiries.',
        'Visit the nearest All Women Police Station (AWPS) for dedicated women-led intake.',
      ]),
      'https://eservices.tnpolice.gov.in/',
      '112 / 1091',
      'Tamil Nadu Police Public Citizen Services',
      '2026-10-01',
      0
    );
    insertLegal.run(
      'leg-4',
      'One Stop Centre (Sakhi) & NALSA Free Legal Aid',
      'legal_aid_and_schemes',
      'India (Pan-India)',
      'Sakhi One Stop Centres provide integrated medical, legal, counselling, and temporary shelter support; NALSA/SLSA provide free legal representation to women.',
      JSON.stringify([
        'Call 181 to locate the nearest Sakhi One Stop Centre in your district.',
        'Contact NALSA Toll-Free Helpline 15100 for free legal aid eligibility and panel advocate assignment.',
      ]),
      'https://nalsa.gov.in/',
      '15100 / 181',
      'NALSA & Ministry of Women and Child Development Public Directory',
      '2026-10-01',
      0
    );
    insertLegal.run(
      'leg-5',
      'Sample NGO & Commuter Support Directory (Chennai Demo)',
      'ngo_directory',
      'Chennai, Tamil Nadu',
      'Illustrative women legal-counselling & commuter support contacts for prototype demonstration.',
      JSON.stringify([
        'Verify operating hours directly before visiting.',
        'Combine with official 181 / NALSA 15100 channels for statutory support.',
      ]),
      null,
      '181 (Official Referral)',
      'VELO Demo Support Directory (Illustrative)',
      '2026-10-01',
      1
    );
  }

  const empowerCount = (db.prepare('SELECT COUNT(*) as cnt FROM empower_opportunities').get() as { cnt: number }).cnt;
  if (empowerCount === 0) {
    const insertEmp = db.prepare(`
      INSERT INTO empower_opportunities (id, title, category, provider, city_or_scope, summary, eligibility, apply_url, deadline_label, is_demo_listing)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 1)
    `);
    insertEmp.run(
      'emp-1',
      'SafeTransit Women Mobility & Night-Shift Commute Stipend (Demo)',
      'mobility_grant',
      'VELO Community Mobility Fund (Demo)',
      'Chennai / Metro Cities',
      'Monthly verified transit pass subsidy supporting women students and early-career workers travelling during evening shifts.',
      'Women students & apprentices commuting >5 km regularly.',
      'https://www.ncs.gov.in/',
      'Rolling (Demo Listing)'
    );
    insertEmp.run(
      'emp-2',
      'Digital & Tech Career Upskilling Cohort for Women (Demo)',
      'upskilling',
      'SkillIndia / FutureSkills Reference (Demo)',
      'Pan-India (Online + Hybrid)',
      'Self-paced full-stack, data analytics, and workplace readiness workshops with flexible evening sessions.',
      'Open to women learners 18+ seeking career entry or re-entry.',
      'https://www.skillindiadigital.gov.in/',
      'Open Batch (Demo Listing)'
    );
    insertEmp.run(
      'emp-3',
      'STEM & First-Generation Women Merit Scholarship (Demo)',
      'scholarship',
      'National Scholarship Portal Reference (Demo)',
      'Pan-India',
      'Tuition and hostel/commute support grant for women pursuing undergraduate engineering, science, or vocational diplomas.',
      'Enrolled women students meeting merit & income criteria.',
      'https://scholarships.gov.in/',
      'Annual Cycle (Demo Listing)'
    );
    insertEmp.run(
      'emp-4',
      'Women Transport & Micro-Enterprise Independence Grant (Demo)',
      'entrepreneurship',
      'Stand-Up / Mudra Support Reference (Demo)',
      'Tamil Nadu & Pan-India',
      'Guidance on collateral-free micro-credit, EV two-wheeler/auto ownership pathways, and independent business registration.',
      'Aspiring women entrepreneurs & self-employed mobility workers.',
      'https://www.udyamimitra.in/',
      'Ongoing (Demo Listing)'
    );
    insertEmp.run(
      'emp-5',
      'Chennai Women Commuter Peer Network & Mentorship Circle (Demo)',
      'community_network',
      'VELO Peer Empowerment Collective (Demo)',
      'Chennai',
      'Weekly verified peer circles sharing safe commute tips, campus-to-metro buddy matching guidelines, and career mentorship.',
      'Women commuters & students in Chennai.',
      null,
      'Weekly Meetups (Demo Listing)'
    );
  }
}

export function seedDatabase(db: DatabaseSync, force = false): void {
  const existing = db.prepare('SELECT COUNT(*) as cnt FROM users').get() as { cnt: number };
  if (existing.cnt > 0 && !force) {
    ensureReferenceData(db);
    return;
  }

  if (force) {
    db.exec(`
      DELETE FROM empower_bookmarks;
      DELETE FROM empower_opportunities;
      DELETE FROM legal_resources;
      DELETE FROM fir_drafts;
      DELETE FROM recent_locations;
      DELETE FROM saved_places;
      DELETE FROM audit_logs;
      DELETE FROM access_logs;
      DELETE FROM consent_records;
      DELETE FROM notifications;
      DELETE FROM emergency_acknowledgements;
      DELETE FROM emergency_events;
      DELETE FROM community_insights;
      DELETE FROM report_duplicates;
      DELETE FROM report_reviews;
      DELETE FROM incident_evidence;
      DELETE FROM incident_reports;
      DELETE FROM safety_locations;
      DELETE FROM journey_anomalies;
      DELETE FROM journey_events;
      DELETE FROM journey_locations;
      DELETE FROM journey_routes;
      DELETE FROM journeys;
      DELETE FROM driver_appeals;
      DELETE FROM driver_feedback;
      DELETE FROM driver_verification_records;
      DELETE FROM driver_records;
      DELETE FROM vehicle_records;
      DELETE FROM transport_providers;
      DELETE FROM guardian_permissions;
      DELETE FROM guardian_invitations;
      DELETE FROM guardians;
      DELETE FROM emergency_contacts;
      DELETE FROM user_preferences;
      DELETE FROM user_profiles;
      DELETE FROM users;
    `);
  }

  const passHash = bcrypt.hashSync('VeloDemo@2026', 10);
  const adminHash = bcrypt.hashSync('VeloAdmin@2026', 10);

  const insertUser = db.prepare(`
    INSERT INTO users (id, email, phone, password_hash, role, is_verified, otp_verified, account_status, onboarding_completed, privacy_accepted_at)
    VALUES (?, ?, ?, ?, ?, 1, 1, 'active', 1, datetime('now'))
  `);
  insertUser.run(DEMO_IDS.passengerId, 'ananya@velo.demo', '+919840011223', passHash, 'passenger');
  insertUser.run(DEMO_IDS.guardianPrimaryId, 'meera@velo.demo', '+919840044556', passHash, 'guardian');
  insertUser.run(DEMO_IDS.guardianSecondaryId, 'kavya@velo.demo', '+919840077889', passHash, 'guardian');
  insertUser.run(DEMO_IDS.adminId, 'admin@velo.demo', '+919840099000', adminHash, 'admin');

  const insertProfile = db.prepare(`
    INSERT INTO user_profiles (user_id, full_name, display_name, city, safe_arrival_pin, blood_group, medical_notes, preferred_language)
    VALUES (?, ?, ?, 'Chennai', ?, ?, ?, 'en')
  `);
  insertProfile.run(DEMO_IDS.passengerId, 'Ananya Krishnan', 'Ananya K.', '2580', 'O+', 'No known allergies (Demo Profile)');
  insertProfile.run(DEMO_IDS.guardianPrimaryId, 'Meera Krishnan', 'Meera (Amma)', '1122', 'A+', 'Authorised Primary Guardian');
  insertProfile.run(DEMO_IDS.guardianSecondaryId, 'Kavya Subramanian', 'Kavya S.', '3344', 'B+', 'Authorised Secondary Guardian');
  insertProfile.run(DEMO_IDS.adminId, 'Priya Natarajan', 'Moderator Priya', '9900', null, 'VELO Safety Operations Moderator');

  const insertPref = db.prepare(`
    INSERT INTO user_preferences (user_id, theme, high_contrast, font_scale, voice_assisted, location_consent_granted, location_consent_at)
    VALUES (?, 'dark', 0, 'normal', 0, 1, datetime('now'))
  `);
  insertPref.run(DEMO_IDS.passengerId);
  insertPref.run(DEMO_IDS.guardianPrimaryId);
  insertPref.run(DEMO_IDS.guardianSecondaryId);
  insertPref.run(DEMO_IDS.adminId);

  // Emergency Contacts for Ananya
  const insertContact = db.prepare(`
    INSERT INTO emergency_contacts (id, user_id, name, phone, email, relationship, priority_order, is_primary, verification_status)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'verified')
  `);
  insertContact.run('ec-1', DEMO_IDS.passengerId, 'Meera Krishnan', '+919840044556', 'meera@velo.demo', 'Mother', 1, 1);
  insertContact.run('ec-2', DEMO_IDS.passengerId, 'Kavya Subramanian', '+919840077889', 'kavya@velo.demo', 'Colleague', 2, 0);

  // Guardians & Permissions
  const insertGuardian = db.prepare(`
    INSERT INTO guardians (id, passenger_id, guardian_user_id, guardian_name, guardian_phone, guardian_email, relationship, tier, status)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'active')
  `);
  insertGuardian.run(DEMO_IDS.guardianRel1, DEMO_IDS.passengerId, DEMO_IDS.guardianPrimaryId, 'Meera Krishnan', '+919840044556', 'meera@velo.demo', 'Mother', 'primary');
  insertGuardian.run(DEMO_IDS.guardianRel2, DEMO_IDS.passengerId, DEMO_IDS.guardianSecondaryId, 'Kavya Subramanian', '+919840077889', 'kavya@velo.demo', 'Colleague', 'secondary');

  db.prepare(`
    INSERT INTO guardian_invitations (id, passenger_id, guardian_id, invitee_name, invitee_phone, invitee_email, relationship, tier, invite_code, status, responded_at, expires_at)
    VALUES ('inv-1', ?, ?, 'Meera Krishnan', '+919840044556', 'meera@velo.demo', 'Mother', 'primary', 'VELO-9042', 'accepted', datetime('now', '-5 days'), datetime('now', '+2 days')),
           ('inv-2', ?, ?, 'Kavya Subramanian', '+919840077889', 'kavya@velo.demo', 'Colleague', 'secondary', 'VELO-4418', 'accepted', datetime('now', '-3 days'), datetime('now', '+4 days')),
           ('inv-3', ?, NULL, 'Divya Ramesh', '+919841223344', 'divya@example.demo', 'Sister', 'secondary', 'VELO-7731', 'pending', NULL, datetime('now', '+6 days'))
  `).run(DEMO_IDS.passengerId, DEMO_IDS.guardianRel1, DEMO_IDS.passengerId, DEMO_IDS.guardianRel2, DEMO_IDS.passengerId);

  db.prepare(`
    INSERT INTO guardian_permissions (id, passenger_id, guardian_id, journey_id, sharing_scope, is_active, can_view_live_location, can_view_route, can_view_driver_vehicle, can_view_timeline, can_receive_alerts)
    VALUES ('perm-1', ?, ?, NULL, 'recurring', 1, 1, 1, 1, 1, 1),
           ('perm-2', ?, ?, NULL, 'this_journey', 1, 1, 1, 1, 1, 1)
  `).run(DEMO_IDS.passengerId, DEMO_IDS.guardianRel1, DEMO_IDS.passengerId, DEMO_IDS.guardianRel2);

  // Transport Providers (Explicitly Demo Adapters)
  const insertProvider = db.prepare(`
    INSERT INTO transport_providers (id, name, mode, adapter_type, integration_status, disclaimer)
    VALUES (?, ?, ?, 'demo_adapter', 'demo_only', ?)
  `);
  insertProvider.run(DEMO_IDS.providerCab, 'CityCab Demo Aggregator', 'cab', 'Fictional demonstration provider. No live Uber/Ola/Rapido private database connection.');
  insertProvider.run(DEMO_IDS.providerAuto, 'MetroLink Auto Co-op (Demo)', 'auto', 'Fictional demonstration cooperative registry.');
  insertProvider.run(DEMO_IDS.providerMetro, 'Chennai Metro Rail (Demo Schedule)', 'metro', 'Simulated schedule reference; check official CMRL channels for live timings.');

  // Vehicles (All 4 Statuses: green, yellow, red, grey)
  const insertVehicle = db.prepare(`
    INSERT INTO vehicle_records (id, registration_number, vehicle_type, make_model, colour, provider_id, verification_status, verification_source, is_demo_record, status_explanation, last_verified_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1, ?, datetime('now', '-2 hours'))
  `);
  insertVehicle.run(DEMO_IDS.vehicleGreen, 'TN09AB1234', 'cab', 'Maruti Dzire Tour S', 'White', DEMO_IDS.providerCab, 'green', 'VELO Demo Registry Adapter', 'Demo registry match available; permit and fitness fields present in demo dataset with no unresolved safety warnings.');
  insertVehicle.run(DEMO_IDS.vehicleYellow, 'TN01CD5678', 'auto', 'Bajaj RE Compact', 'Yellow/Black', DEMO_IDS.providerAuto, 'yellow', 'VELO Demo Registry Adapter', 'Information incomplete or a recent fare/route complaint is currently under moderator review.');
  insertVehicle.run(DEMO_IDS.vehicleRed, 'TN10EF9012', 'cab', 'Hyundai Xcent', 'Silver', DEMO_IDS.providerCab, 'red', 'VELO Demo Authorised Restriction Feed', 'Demo safety warning: simulated authorised provider suspension notice for repeated corroborated policy breaches.');
  insertVehicle.run(DEMO_IDS.vehicleGrey, 'TN22XY4321', 'cab', 'Tata Tigor', 'White', null, 'grey', 'Insufficient Source Data', 'Insufficient verified information in available sources to assess this vehicle.');

  // Drivers
  const insertDriver = db.prepare(`
    INSERT INTO driver_records (id, driver_code, full_name, photo_url, provider_id, vehicle_id, qr_token, status_code, status_explanation, is_demo_record, positive_feedback_count, complaints_received, complaints_under_review, corroborated_incidents, resolved_complaints, disputed_complaints)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?, ?, ?, ?, ?)
  `);
  insertDriver.run(DEMO_IDS.driverGreen, 'DRV-DEMO-101', 'Karthik Venkatesh (Demo)', null, DEMO_IDS.providerCab, DEMO_IDS.vehicleGreen, 'VELO-QR-TN09AB1234', 'green', 'Demo profile verified in sample partner registry; 42 positive passenger check-ins and 0 unresolved complaints.', 42, 1, 0, 0, 1, 0);
  insertDriver.run(DEMO_IDS.driverYellow, 'DRV-DEMO-204', 'Murugan Selvam (Demo)', null, DEMO_IDS.providerAuto, DEMO_IDS.vehicleYellow, 'VELO-QR-TN01CD5678', 'yellow', '1 recent fare-dispute report is currently under review; unverified reports are never treated as established guilt.', 18, 2, 1, 0, 1, 0);
  insertDriver.run(DEMO_IDS.driverRed, 'DRV-DEMO-309', 'Ramesh Kumar (Demo)', null, DEMO_IDS.providerCab, DEMO_IDS.vehicleRed, 'VELO-QR-TN10EF9012', 'red', 'Simulated provider suspension active after 2 corroborated safety incidents.', 4, 4, 1, 2, 0, 1);
  insertDriver.run(DEMO_IDS.driverGrey, 'DRV-DEMO-415', 'Unlinked Demo Record', null, null, DEMO_IDS.vehicleGrey, 'VELO-QR-TN22XY4321', 'grey', 'Driver details unavailable in demo sources; verify badge and share live journey before boarding.', 0, 0, 0, 0, 0, 0);

  db.prepare(`
    INSERT INTO driver_verification_records (id, driver_id, vehicle_id, source_name, source_type, result_status, notes)
    VALUES ('dvr-1', ?, ?, 'VELO Demo Partner Registry', 'demo_registry', 'green', 'Sample badge & vehicle link matched in local demo dataset.'),
           ('dvr-2', ?, ?, 'VELO Demo Partner Registry', 'demo_registry', 'yellow', 'Pending review of fare-dispute complaint.'),
           ('dvr-3', ?, ?, 'Simulated Provider Safety Feed', 'demo_registry', 'red', 'Simulated restriction notice for demonstration of Red status workflow.')
  `).run(DEMO_IDS.driverGreen, DEMO_IDS.vehicleGreen, DEMO_IDS.driverYellow, DEMO_IDS.vehicleYellow, DEMO_IDS.driverRed, DEMO_IDS.vehicleRed);

  db.prepare(`
    INSERT INTO driver_feedback (id, driver_id, author_user_id, feedback_type, category, summary, review_status, confidence_score, is_demo_record)
    VALUES ('dfb-1', ?, ?, 'positive', 'safe_driving', 'Followed main lit arterial road and confirmed drop-off at Metro gate. (Demo)', 'verified_positive', 0.95, 1),
           ('dfb-2', ?, ?, 'complaint', 'overcharging', 'Quoted Rs. 80 above standard estimate; currently under review. (Demo)', 'under_review', 0.55, 1),
           ('dfb-3', ?, ?, 'complaint', 'route_deviation', 'Unexplained deviation away from main road corroborated by trip telemetry. (Demo)', 'corroborated', 0.90, 1)
  `).run(DEMO_IDS.driverGreen, DEMO_IDS.passengerId, DEMO_IDS.driverYellow, DEMO_IDS.passengerId, DEMO_IDS.driverRed, DEMO_IDS.passengerId);

  db.prepare(`
    INSERT INTO driver_appeals (id, driver_id, feedback_id, submitted_by, appeal_reason, supporting_details, status)
    VALUES ('app-1', ?, 'dfb-2', 'Murugan Selvam (Demo Driver)', 'Traffic police diversion near Guindy flyover increased route distance by 2.4 km.', 'Attached sample meter log reference #DEMO-882.', 'pending')
  `).run(DEMO_IDS.driverYellow);

  // Safety Locations in Chennai (Demo Directory + Official 112 Helpline)
  const insertLoc = db.prepare(`
    INSERT INTO safety_locations (id, name, category, address, city, lat, lng, phone, open_24x7, well_lit, data_source_type)
    VALUES (?, ?, ?, ?, 'Chennai', ?, ?, ?, 1, 1, ?)
  `);
  insertLoc.run('sl-1', 'Guindy Metro Station (Main Gate)', 'transit_hub', 'GST Road, Guindy, Chennai', 13.0096, 80.2132, '044-22334455', 'demo_directory');
  insertLoc.run('sl-2', 'Apollo Specialty Hospital, OMR', 'hospital', 'Perungudi, OMR, Chennai', 12.9612, 80.2468, '044-24961111', 'demo_directory');
  insertLoc.run('sl-3', 'Adyar All Women Police Station', 'police_station', 'LB Road, Adyar, Chennai', 13.0012, 80.2565, '112 / 044-24410000', 'demo_directory');
  insertLoc.run('sl-4', 'T. Nagar Bus Terminus Safe Pickup Zone', 'safe_pickup', 'South Usman Road, T. Nagar, Chennai', 13.0418, 80.2341, null, 'demo_directory');
  insertLoc.run('sl-5', 'Chennai Central Railway Police Help Desk', 'police_station', 'Park Town, Chennai', 13.0827, 80.2707, '112 / 1512', 'demo_directory');
  insertLoc.run('sl-6', 'Kauvery Hospital, Alwarpet', 'hospital', 'TTK Road, Alwarpet, Chennai', 13.0338, 80.2528, '044-40006000', 'demo_directory');
  insertLoc.run('sl-7', 'Tidel Park Main Security Gate Pickup', 'safe_pickup', 'Rajiv Gandhi Salai (OMR), Taramani, Chennai', 12.9896, 80.2484, null, 'demo_directory');
  insertLoc.run('sl-8', 'National Emergency Response (112 India)', 'helpline', 'Pan-India Emergency Helpline (Manual Dial)', 13.0600, 80.2400, '112', 'verified_official');
  insertLoc.run('sl-9', 'Women Helpline (181 / 1091)', 'helpline', 'India Women Safety Helpline (Manual Dial)', 13.0600, 80.2400, '181', 'verified_official');

  // Historical Completed Journey for Travel History
  db.prepare(`
    INSERT INTO journeys (id, passenger_id, origin_name, origin_lat, origin_lng, destination_name, destination_lat, destination_lng, transport_mode, vehicle_id, driver_id, status, risk_level, risk_explanation, distance_km, estimated_duration_min, estimated_fare_inr, started_at, completed_at, safe_arrival_pin_verified, is_simulated)
    VALUES ('jrn-hist-1', ?, 'Guindy Metro Station', 13.0096, 80.2132, 'Tidel Park, Taramani', 12.9896, 80.2484, 'cab', ?, ?, 'completed', 'normal', '["All route and timing checks remained within normal bounds (Demo)"]', 5.8, 18, 165, datetime('now', '-2 days'), datetime('now', '-2 days', '+19 minutes'), 1, 1)
  `).run(DEMO_IDS.passengerId, DEMO_IDS.vehicleGreen, DEMO_IDS.driverGreen);

  db.prepare(`
    INSERT INTO journey_events (id, journey_id, event_type, title, description, severity, created_at)
    VALUES ('je-h1', 'jrn-hist-1', 'started', 'Journey Started', 'Monitoring started for Guindy Metro -> Tidel Park (Demo)', 'info', datetime('now', '-2 days')),
           ('je-h2', 'jrn-hist-1', 'vehicle_verified', 'Vehicle Checked', 'TN09AB1234 matched Demo Registry (Green)', 'success', datetime('now', '-2 days', '+1 minutes')),
           ('je-h3', 'jrn-hist-1', 'arrived', 'Safe Arrival Confirmed', 'Passenger verified Safe Arrival PIN; temporary sharing closed.', 'success', datetime('now', '-2 days', '+19 minutes'))
  `).run();

  // Sample Community Reports (Demo Data — En & Ta)
  const insertReport = db.prepare(`
    INSERT INTO incident_reports (id, tracking_code, reporter_id, is_anonymous, language, category, transport_mode, location_name, lat, lng, incident_at, description, vehicle_reg, status, duplicate_flag, confidence_score, is_demo_record)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1)
  `);
  insertReport.run('rep-1', 'VELO-RPT-1001', DEMO_IDS.passengerId, 0, 'en', 'unsafe_pickup', 'auto', 'Guindy Industrial Estate Outer Gate', 13.0120, 80.2105, '2026-11-20T21:15:00Z', 'Streetlights along the side lane near the outer gate were non-functional after 9 PM; commuters advised to board from Metro main gate. (Sample Demo Report)', null, 'corroborated', 0, 0.88);
  insertReport.run('rep-2', 'VELO-RPT-1002', null, 1, 'ta', 'overcharging', 'auto', 'T. Nagar Bus Terminus', 13.0418, 80.2341, '2026-11-22T20:40:00Z', 'மீட்டர் கட்டணத்தை விட ₹120 கூடுதலாக கேட்டார்; பயணிகள் கவனமாக இருக்கவும். (மாதிரி புகார்)', 'TN01CD5678', 'under_review', 0, 0.62);
  insertReport.run('rep-3', 'VELO-RPT-1003', null, 1, 'en', 'harassment', 'bus', 'Velachery Vijayanagar Junction', 12.9791, 80.2212, '2026-11-23T22:05:00Z', 'Poorly lit bus bay with loitering near footbridge late evening; multiple commuters requested better lighting. (Sample Demo Report)', null, 'corroborated', 0, 0.85);
  insertReport.run('rep-4', 'VELO-RPT-1004', null, 1, 'en', 'unsafe_pickup', 'auto', 'Guindy Industrial Estate Outer Gate', 13.0122, 80.2108, '2026-11-20T21:20:00Z', 'Streetlights near Guindy industrial outer gate are broken at night, making pickup unsafe. (Sample Duplicate Demo Report)', null, 'under_review', 1, 0.50);

  db.prepare(`
    INSERT INTO report_duplicates (id, report_id, matched_report_id, similarity_score, reason)
    VALUES ('dup-1', 'rep-4', 'rep-1', 0.78, 'Same category (unsafe_pickup), <50m spatial distance, within 1 hour, and high keyword overlap.')
  `).run();

  db.prepare(`
    INSERT INTO community_insights (id, area_name, center_lat, center_lng, dominant_category, corroborated_count, total_reports_window, confidence_level, trend_summary, time_window)
    VALUES ('ci-1', 'Guindy Transit Corridor (Demo)', 13.0110, 80.2120, 'unsafe_pickup', 2, 3, 'high', 'Aggregated demo trend: commuters prefer well-lit Guindy Metro Main Gate over side lanes after 21:00.', '30d'),
           ('ci-2', 'Velachery Vijayanagar Bay (Demo)', 12.9791, 80.2212, 'harassment', 2, 2, 'medium', 'Aggregated demo trend: lighting audit requested near evening bus stop.', '30d'),
           ('ci-3', 'T. Nagar Terminus Zone (Demo)', 13.0418, 80.2341, 'overcharging', 1, 2, 'medium', 'Aggregated demo trend: occasional late-evening auto fare disputes reported.', '30d')
  `).run();

  // Sample Notifications
  db.prepare(`
    INSERT INTO notifications (id, user_id, title, message, category, severity, channel, is_read)
    VALUES ('n-1', ?, 'Welcome to VELO Demo Mode', 'Demo mode is active. Simulated GPS, sample drivers, and sample alerts are clearly labelled.', 'system', 'info', 'in_app', 0),
           ('n-2', ?, 'SafeCircle Ready', 'Meera Krishnan & Kavya Subramanian have accepted your guardian invitations.', 'safecircle', 'success', 'in_app', 0),
           ('n-3', ?, 'SafeCircle Connected', 'You are an authorised primary guardian for Ananya Krishnan. You can only view journeys she explicitly shares.', 'safecircle', 'info', 'in_app', 0)
  `).run(DEMO_IDS.passengerId, DEMO_IDS.passengerId, DEMO_IDS.guardianPrimaryId);

  // Sample Consent & Audit Logs
  db.prepare(`
    INSERT INTO consent_records (id, user_id, consent_type, granted, target_id, purpose)
    VALUES ('con-1', ?, 'location_monitoring', 1, NULL, 'Consent granted during demo onboarding for JourneyGuard monitoring'),
           ('con-2', ?, 'guardian_sharing', 1, ?, 'Recurring journey sharing consent granted to primary guardian Meera Krishnan')
  `).run(DEMO_IDS.passengerId, DEMO_IDS.passengerId, DEMO_IDS.guardianRel1);

  db.prepare(`
    INSERT INTO audit_logs (id, actor_user_id, actor_role, action, target_type, target_id, details)
    VALUES ('aud-1', ?, 'admin', 'SEED_DEMO_DATASET', 'system', 'velo_demo', '{"note":"Initial demonstration dataset seeded with clearly labelled demo records"}')
  `).run(DEMO_IDS.adminId);

  // Saved Places & Recent Locations for Demo Passenger
  db.prepare(`
    INSERT INTO saved_places (id, user_id, label, category, address, lat, lng)
    VALUES ('sp-home', ?, 'Home (Adyar)', 'home', 'LB Road, Adyar, Chennai', 13.0012, 80.2565),
           ('sp-work', ?, 'Workplace (Tidel Park)', 'workplace', 'Tidel Park, Taramani, Chennai', 12.9896, 80.2484),
           ('sp-college', ?, 'College / Study Hub (Guindy)', 'college', 'Anna University / Guindy, Chennai', 13.0108, 80.2354)
  `).run(DEMO_IDS.passengerId, DEMO_IDS.passengerId, DEMO_IDS.passengerId);

  db.prepare(`
    INSERT INTO recent_locations (id, user_id, address, lat, lng, source)
    VALUES ('rl-1', ?, 'Guindy Metro Station, Chennai', 13.0096, 80.2132, 'saved'),
           ('rl-2', ?, 'T. Nagar Bus Terminus, Chennai', 13.0418, 80.2341, 'search')
  `).run(DEMO_IDS.passengerId, DEMO_IDS.passengerId);

  ensureReferenceData(db);
}

// Run when invoked directly via `npm run seed`
const isMain = process.argv[1]?.endsWith('seed.ts') || process.argv[1]?.endsWith('seed.js');
if (isMain) {
  const db = getDb();
  seedDatabase(db, true);
  console.log('VELO demo database seeded successfully.');
}
