import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  LocateFixed,
  MapPin,
  Navigation,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { MapPanel } from '../components/MapPanel';
import { DemoDisclaimerBanner, EmptyState, RiskStatusBadge } from '../components/StatusBadges';
import { useApp } from '../context/AppContext';
import { t, tEnum } from '../i18n/translations';
import { apiRequest } from '../lib/api';

function JourneySubNav() {
  const { lang } = useApp();
  const tabs = [
    { to: '/app/journey', label: t(lang, 'jg_tab_1'), end: true },
    { to: '/app/journey/timeline', label: t(lang, 'jg_tab_2') },
    { to: '/app/journey/anomalies', label: t(lang, 'jg_tab_3') },
    { to: '/app/journey/safe-stops', label: t(lang, 'jg_tab_4') },
    { to: '/app/journey/arrival', label: t(lang, 'jg_tab_5') },
  ];
  return (
    <div className="flex flex-wrap gap-2 pb-2 border-b border-[var(--border-subtle)]">
      {tabs.map((tab) => (
        <NavLink
          key={tab.to}
          to={tab.to}
          end={tab.end}
          className={({ isActive }) =>
            `rounded-xl px-3.5 py-2 text-xs font-semibold transition ${
              isActive
                ? 'bg-violet-600 text-white'
                : 'bg-[var(--bg-elevated)] text-[var(--text-muted)] hover:text-[var(--text-primary)]'
            }`
          }
        >
          {tab.label}
        </NavLink>
      ))}
    </div>
  );
}

// Screen 15: Active Journey Map
export function ActiveJourneyMapPage() {
  const { activeJourney, refreshJourneyAndEmergency, batteryLevel, isOnline, lang } = useApp();
  const tr = (en: string, ta: string) => (lang === 'ta' ? ta : en);
  const navigate = useNavigate();
  const [geoMsg, setGeoMsg] = useState('');

  const sendBrowserGps = () => {
    if (!activeJourney) return;
    if (!navigator.geolocation) {
      setGeoMsg(tr('Geolocation API unavailable in this browser.', 'இந்த உலாவியில் இருப்பிட API கிடைக்கவில்லை.'));
      return;
    }
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        await apiRequest(`/journeys/${activeJourney.id}/location`, {
          method: 'POST',
          body: JSON.stringify({
            lat: pos.coords.latitude,
            lng: pos.coords.longitude,
            accuracyM: pos.coords.accuracy,
            source: 'browser_gps',
            networkStatus: isOnline ? 'online' : 'offline',
            batteryPercent: batteryLevel ?? undefined,
          }),
        });
        setGeoMsg(`${tr('Recorded live browser GPS', 'உலாவி நேரலை GPS பதிவு செய்யப்பட்டது')} (${pos.coords.latitude.toFixed(4)}, ${pos.coords.longitude.toFixed(4)})`);
        await refreshJourneyAndEmergency();
      },
      () => setGeoMsg(tr('Device GPS permission denied or unavailable; use Demo Simulator below.', 'சாதன GPS அனுமதி மறுக்கப்பட்டது அல்லது கிடைக்கவில்லை; கீழே உள்ள மாதிரி உருவகப்படுத்தியைப் பயன்படுத்தவும்.'))
    );
  };

  const triggerSim = async (action: string) => {
    await apiRequest('/demo/simulate', { method: 'POST', body: JSON.stringify({ action }) });
    await refreshJourneyAndEmergency();
  };

  if (!activeJourney) {
    return (
      <div className="space-y-5">
        <JourneySubNav />
        <EmptyState
          title={t(lang, 'jg_no_active')}
          description={t(lang, 'jg_no_active_desc')}
          action={
            <div className="flex flex-wrap gap-2 justify-center">
              <Link to="/app/plan" className="velo-btn-primary text-xs">{tr('Plan New Journey', 'புதிய பயணம் திட்டமிடு')}</Link>
              <button onClick={() => triggerSim('start_demo')} className="velo-btn-secondary text-xs">{t(lang, 'home_demo_trip')}</button>
            </div>
          }
        />
      </div>
    );
  }

  const locations = activeJourney.locations || [];
  const latest = locations[locations.length - 1] || { lat: activeJourney.origin_lat, lng: activeJourney.origin_lng };
  const waypoints = activeJourney.route?.waypoints || [];
  const pendingAnomalies = (activeJourney.anomalies || []).filter((a: any) => a.passenger_response === 'pending');

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <div className="flex items-center gap-2.5 flex-wrap">
            <h1 className="font-display font-bold text-2xl">{t(lang, 'jg_title')}</h1>
            <RiskStatusBadge status={activeJourney.status} riskLevel={activeJourney.risk_level} />
          </div>
          <p className="text-xs text-[var(--text-muted)] mt-1">
            {activeJourney.origin_name} → {activeJourney.destination_name} • {tr('Mode', 'வகை')}: {tEnum(lang, activeJourney.transport_mode)}
          </p>
        </div>
        <div className="flex gap-2">
          <button onClick={sendBrowserGps} className="velo-btn-secondary text-xs">
            <LocateFixed className="w-4 h-4 text-emerald-400" />
            {t(lang, 'jg_update_gps')}
          </button>
          <button onClick={() => navigate('/app/journey/arrival')} className="velo-btn-primary text-xs">
            <CheckCircle2 className="w-4 h-4" />
            {t(lang, 'jg_safe_arrival')}
          </button>
        </div>
      </div>

      <JourneySubNav />

      {activeJourney.is_simulated ? (
        <DemoDisclaimerBanner text={tr('Telemetry below uses SIMULATED GPS coordinates for demonstration. Never confuse simulated pins with live satellite tracking.', 'கீழே உள்ள தகவல்கள் செயல்விளக்கத்திற்கான மாதிரி (SIMULATED) GPS ஆயத்தொலைவுகள். இவற்றை நேரலை செயற்கைக்கோள் கண்காணிப்பாகக் கருத வேண்டாம்.')} />
      ) : null}

      {pendingAnomalies.length > 0 && (
        <div className="rounded-2xl border border-amber-500/40 bg-amber-500/15 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            <AlertTriangle className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
            <div className="text-xs">
              <p className="font-bold text-amber-300">{tr('JourneyGuard Check-in Requested', 'JourneyGuard உறுதிப்படுத்தல் கோரப்பட்டது')}</p>
              <p className="text-[var(--text-muted)]">{pendingAnomalies[0].explanation}</p>
            </div>
          </div>
          <Link to="/app/journey/anomalies" className="velo-btn-primary text-xs shrink-0">
            {tr('Respond to Check-in', 'உறுதிப்படுத்தலுக்குப் பதிலளி')}
          </Link>
        </div>
      )}

      {geoMsg && <div className="text-xs text-violet-300">{geoMsg}</div>}

      <div className="grid lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-3">
          <MapPanel
            center={[latest.lat, latest.lng]}
            zoom={13}
            heightClass="h-80 md:h-[420px]"
            plannedRoute={waypoints}
            actualTrack={locations}
            markers={[
              { lat: activeJourney.origin_lat, lng: activeJourney.origin_lng, label: `${tr('Start', 'தொடக்கம்')}: ${activeJourney.origin_name}`, type: 'safe' },
              { lat: activeJourney.destination_lat, lng: activeJourney.destination_lng, label: `${tr('Destination', 'சேருமிடம்')}: ${activeJourney.destination_name}`, type: 'default' },
              {
                lat: latest.lat,
                lng: latest.lng,
                label: `${tr('Current', 'தற்போது')} (${latest.source === 'simulated' ? tr('Simulated', 'மாதிரி') : tr('Device GPS', 'சாதன GPS')})`,
                sublabel: `${tr('Updated', 'புதுப்பிப்பு')}: ${latest.recorded_at || tr('Just now', 'இப்போது')}`,
                type: 'live',
              },
            ]}
          />
          <div className="flex flex-wrap gap-2">
            <button onClick={() => triggerSim('advance_route')} className="velo-btn-secondary text-xs">{tr('Simulate Move Along Route', 'பாதையில் நகர்வை உருவகப்படுத்து')}</button>
            <button onClick={() => triggerSim('route_deviation')} className="velo-btn-secondary text-xs">{tr('Simulate Deviation', 'பாதை மாற்றத்தை உருவகப்படுத்து')}</button>
            <button onClick={() => triggerSim('unexpected_stop')} className="velo-btn-secondary text-xs">{tr('Simulate Unexpected Stop', 'திடீர் நிறுத்தத்தை உருவகப்படுத்து')}</button>
            <button onClick={() => triggerSim('gps_interruption')} className="velo-btn-secondary text-xs">{tr('Simulate GPS Drop', 'GPS துண்டிப்பை உருவகப்படுத்து')}</button>
          </div>
        </div>

        <div className="space-y-4">
          <div className="velo-card p-5 space-y-3">
            <h2 className="font-display font-bold text-sm">{tr('Telemetry & Context', 'பயணத் தரவு & சூழல்')}</h2>
            <div className="grid grid-cols-2 gap-2.5 text-xs">
              <div className="velo-elevated p-3">
                <span className="text-[var(--text-muted)] block">{tr('Distance', 'தூரம்')}</span>
                <strong>{activeJourney.distance_km} km</strong>
              </div>
              <div className="velo-elevated p-3">
                <span className="text-[var(--text-muted)] block">{tr('ETA', 'வருகை')}</span>
                <strong>{activeJourney.eta_iso ? new Date(activeJourney.eta_iso).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : '--'}</strong>
              </div>
              <div className="velo-elevated p-3">
                <span className="text-[var(--text-muted)] block">{tr('Source', 'ஆதாரம்')}</span>
                <strong>{latest.source === 'simulated' ? tr('Simulated GPS', 'மாதிரி GPS') : tr('Browser GPS', 'உலாவி GPS')}</strong>
              </div>
              <div className="velo-elevated p-3">
                <span className="text-[var(--text-muted)] block">{tr('Connectivity', 'இணைப்பு')}</span>
                <strong>{tEnum(lang, latest.network_status || 'online')}</strong>
              </div>
            </div>

            <div className="velo-elevated p-3 text-xs space-y-1">
              <span className="font-semibold block">{tr('Explainable Risk Assessment', 'விளக்கமான இடர் மதிப்பீடு')}</span>
              {(activeJourney.risk_explanation || []).map((reason: string, idx: number) => (
                <p key={idx} className="text-[var(--text-muted)]">• {reason}</p>
              ))}
            </div>

            {(activeJourney.vehicle_reg_manual || activeJourney.vehicle) && (
              <div className="velo-elevated p-3 text-xs">
                <span className="text-[var(--text-muted)] block">{tr('Vehicle & Driver', 'வாகனம் & ஓட்டுநர்')}</span>
                <strong>{activeJourney.vehicle?.registration_number || activeJourney.vehicle_reg_manual}</strong>
                <span className="block text-[var(--text-muted)]">{activeJourney.driver?.full_name || activeJourney.driver_name_manual || tr('Manual Entry', 'கைமுறை உள்ளீடு')}</span>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

// Screen 16: Journey Event Timeline
export function JourneyTimelinePage() {
  const { activeJourney, lang } = useApp();
  const tr = (en: string, ta: string) => (lang === 'ta' ? ta : en);
  const events = activeJourney?.events || [];

  return (
    <div className="space-y-5">
      <div>
        <h1 className="font-display font-bold text-2xl">{t(lang, 'jg_timeline_title')}</h1>
        <p className="text-xs text-[var(--text-muted)]">{tr('Chronological audit trail of monitoring events, verifications, alerts, and notifications.', 'கண்காணிப்பு நிகழ்வுகள், சரிபார்ப்புகள் மற்றும் எச்சரிக்கைகளின் காலவரிசைப் பதிவு.')}</p>
      </div>
      <JourneySubNav />

      {!activeJourney ? (
        <EmptyState title={tr('No Active Timeline', 'செயலில் உள்ள நிகழ்வு வரிசை இல்லை')} description={tr('Start a journey to inspect its live chronological event timeline.', 'நேரலை நிகழ்வு வரிசையைப் பார்க்க பயணத்தைத் தொடங்குங்கள்.')} />
      ) : (
        <div className="velo-card p-5 space-y-4">
          {events.map((ev: any) => (
            <div key={ev.id} className="flex items-start gap-3 pb-3 border-b border-[var(--border-subtle)] last:border-0 last:pb-0">
              <div className="w-8 h-8 rounded-xl bg-violet-500/15 text-violet-400 flex items-center justify-center shrink-0">
                <Clock className="w-4 h-4" />
              </div>
              <div className="flex-1 text-xs space-y-0.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <strong className="text-sm">{ev.title}</strong>
                  <span className="text-[11px] text-[var(--text-muted)]">{ev.created_at}</span>
                </div>
                <p className="text-[var(--text-muted)]">{ev.description}</p>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

// Screen 17: Journey Anomaly Alert & Explainable Risk Response
export function JourneyAnomaliesPage() {
  const { activeJourney, refreshJourneyAndEmergency, lang } = useApp();
  const tr = (en: string, ta: string) => (lang === 'ta' ? ta : en);
  const navigate = useNavigate();

  const respond = async (anomalyId: string | undefined, response: 'safe_ok' | 'needs_help') => {
    if (!activeJourney) return;
    await apiRequest(`/journeys/${activeJourney.id}/checkin`, {
      method: 'POST',
      body: JSON.stringify({
        anomalyId,
        response,
        note: response === 'safe_ok' ? 'Passenger confirmed route/stop is expected' : 'Passenger requested help',
      }),
    });
    await refreshJourneyAndEmergency();
    if (response === 'needs_help') {
      navigate('/app/sos');
    }
  };

  return (
    <div className="space-y-5">
      <div>
        <h1 className="font-display font-bold text-2xl">{t(lang, 'jg_anomaly_title')}</h1>
        <p className="text-xs text-[var(--text-muted)]">
          {tr('VELO does not automatically assume a diversion means danger. Review the signals and confirm whether you need assistance.', 'பாதை மாற்றம் எப்போதும் ஆபத்து என்று VELO தானாக முடிவெடுக்காது. சமிக்ஞைகளைச் சரிபார்த்து உதவி தேவையா என உறுதிப்படுத்தவும்.')}
        </p>
      </div>
      <JourneySubNav />

      {!activeJourney ? (
        <EmptyState title={tr('No Active Journey', 'செயலில் உள்ள பயணம் இல்லை')} description={tr('Anomalies appear here when JourneyGuard detects route deviations, unexpected stops, or signal drops.', 'பாதை மாற்றம், திடீர் நிறுத்தம் அல்லது சிக்னல் துண்டிப்பு ஏற்படும்போது இங்கே தோன்றும்.')} />
      ) : (
        <div className="space-y-4">
          <div className="velo-card p-5 space-y-2">
            <h2 className="font-display font-bold text-sm flex items-center gap-2">
              <ShieldAlert className="w-4 h-4 text-violet-400" />
              {tr('Current Risk Engine Reasons', 'தற்போதைய இடர் காரணிகள்')}
            </h2>
            {(activeJourney.risk_explanation || []).map((r: string, i: number) => (
              <p key={i} className="text-xs text-[var(--text-muted)]">• {r}</p>
            ))}
          </div>

          {(activeJourney.anomalies || []).length === 0 ? (
            <div className="velo-card p-6 text-xs text-emerald-300 flex items-center gap-2">
              <ShieldCheck className="w-5 h-5" />
              {tr('No anomalies detected on this journey so far.', 'இதுவரை இந்தப் பயணத்தில் எந்த அசாதாரண நிலையும் கண்டறியப்படவில்லை.')}
            </div>
          ) : (
            activeJourney.anomalies.map((anom: any) => (
              <div key={anom.id} className="velo-card p-5 space-y-3 border-amber-500/30">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-display font-bold text-base capitalize">{anom.anomaly_type.replace(/_/g, ' ')}</span>
                  <span className="rounded-full bg-amber-500/20 text-amber-300 px-3 py-1 text-xs font-bold uppercase">
                    {tEnum(lang, anom.severity)} • {tEnum(lang, anom.passenger_response)}
                  </span>
                </div>
                <p className="text-xs text-[var(--text-primary)]">{anom.explanation}</p>
                <p className="text-xs text-[var(--text-muted)]">{tr('Recommended action', 'பரிந்துரைக்கப்பட்ட செயல்')}: {anom.recommended_action}</p>
                {anom.passenger_response === 'pending' && (
                  <div className="flex flex-wrap gap-2 pt-2">
                    <button onClick={() => respond(anom.id, 'safe_ok')} className="velo-btn-primary text-xs">
                      <CheckCircle2 className="w-4 h-4" />
                      {tr("I'm Safe (Expected Diversion/Stop)", 'நான் பாதுகாப்பாக உள்ளேன் (எதிர்பார்த்த மாற்றம்)')}
                    </button>
                    <button onClick={() => respond(anom.id, 'needs_help')} className="velo-btn-sos text-xs">
                      {tr('Request Assistance / Open SOS', 'உதவி கோரு / SOS திற')}
                    </button>
                  </div>
                )}
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
}

// Screen 18: Safe Stop Suggestions
export function SafeStopsPage() {
  const { activeJourney, lang } = useApp();
  const tr = (en: string, ta: string) => (lang === 'ta' ? ta : en);
  const [stops, setStops] = useState<any[]>([]);
  const [refPoint, setRefPoint] = useState<any>(null);

  useEffect(() => {
    if (activeJourney) {
      apiRequest<{ safeStops: any[]; referencePoint: any }>(`/journeys/${activeJourney.id}/safe-stops`)
        .then((res) => {
          setStops(res.safeStops || []);
          setRefPoint(res.referencePoint);
        })
        .catch(() => {});
    } else {
      apiRequest<{ locations: any[] }>('/community/safety-directory')
        .then((res) => setStops((res.locations || []).filter((l) => l.category !== 'helpline')))
        .catch(() => {});
    }
  }, [activeJourney]);

  return (
    <div className="space-y-5">
      <div>
        <h1 className="font-display font-bold text-2xl">{t(lang, 'jg_stops_title')}</h1>
        <p className="text-xs text-[var(--text-muted)]">{tr('Public transit hubs, hospitals, and police assistance points near your journey.', 'உங்கள் பயணத்திற்கு அருகிலுள்ள பொதுப் போக்குவரத்து மையங்கள், மருத்துவமனைகள் மற்றும் காவல் உதவி மையங்கள்.')}</p>
      </div>
      <JourneySubNav />

      <div className="grid lg:grid-cols-2 gap-6">
        <MapPanel
          center={refPoint ? [refPoint.lat, refPoint.lng] : [13.0096, 80.228]}
          zoom={13}
          markers={stops.map((s) => ({
            lat: s.lat,
            lng: s.lng,
            label: s.name,
            sublabel: `${s.category.replace('_', ' ')} • ${s.phone || tr('Public landmark', 'பொது அடையாளம்')}`,
            type: 'safe',
          }))}
        />
        <div className="space-y-3">
          {stops.map((s) => (
            <div key={s.id} className="velo-card p-4 flex items-start justify-between gap-3">
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <MapPin className="w-4 h-4 text-emerald-400" />
                  <h3 className="font-display font-bold text-sm">{s.name}</h3>
                </div>
                <p className="text-xs text-[var(--text-muted)]">{s.address}</p>
                {s.phone && <p className="text-xs text-violet-300">{tr('Contact', 'தொடர்பு')}: {s.phone}</p>}
              </div>
              {s.distanceKm !== undefined && <span className="text-xs font-bold text-violet-400">{s.distanceKm} km</span>}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

// Screen 19: Safe Arrival Screen
export function SafeArrivalPage() {
  const { activeJourney, user, refreshJourneyAndEmergency, lang } = useApp();
  const tr = (en: string, ta: string) => (lang === 'ta' ? ta : en);
  const navigate = useNavigate();
  const [pin, setPin] = useState(user?.safeArrivalPin || '2580');
  const [proximityConfirmed, setProximityConfirmed] = useState(true);
  const [error, setError] = useState('');
  const [done, setDone] = useState(false);

  const confirmArrival = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeJourney) return;
    setError('');
    try {
      await apiRequest(`/journeys/${activeJourney.id}/arrive`, {
        method: 'POST',
        body: JSON.stringify({ pin: pin || undefined, proximityConfirmed }),
      });
      await refreshJourneyAndEmergency();
      setDone(true);
    } catch (err: any) {
      setError(err.message);
    }
  };

  return (
    <div className="space-y-5">
      <div>
        <h1 className="font-display font-bold text-2xl">{t(lang, 'jg_arrival_title')}</h1>
        <p className="text-xs text-[var(--text-muted)]">{tr('Confirm arrival with your Safe Arrival PIN to close JourneyGuard and end temporary guardian sharing.', 'பயணத்தை நிறைவு செய்யவும் தற்காலிகப் பகிர்வை முடிக்கவும் பாதுகாப்பான வருகை PIN-ஐ உறுதிப்படுத்தவும்.')}</p>
      </div>
      <JourneySubNav />

      {done ? (
        <div className="velo-card p-8 text-center space-y-4">
          <div className="w-14 h-14 rounded-2xl bg-emerald-500/20 text-emerald-400 mx-auto flex items-center justify-center">
            <ShieldCheck className="w-8 h-8" />
          </div>
          <h2 className="font-display font-bold text-xl">{tr('Safe Arrival Recorded', 'பாதுகாப்பான வருகை பதிவு செய்யப்பட்டது')}</h2>
          <p className="text-xs text-[var(--text-muted)] max-w-md mx-auto">
            {tr('Your authorised SafeCircle guardians have been notified of your safe arrival, and temporary journey-only sharing permissions have been closed.', 'அங்கீகரிக்கப்பட்ட SafeCircle பாதுகாவலர்களுக்கு உங்கள் பாதுகாப்பான வருகை தெரிவிக்கப்பட்டு, தற்காலிகப் பகிர்வு அனுமதி முடிக்கப்பட்டது.')}
          </p>
          <button onClick={() => navigate('/app/home')} className="velo-btn-primary">{tr('Return to Home', 'முகப்புக்குத் திரும்பு')}</button>
        </div>
      ) : !activeJourney ? (
        <EmptyState title={tr('No Active Journey to Complete', 'முடிக்க வேண்டிய செயலில் உள்ள பயணம் இல்லை')} description={tr('Start a journey first to test Safe Arrival confirmation.', 'பாதுகாப்பான வருகையைச் சோதிக்க முதலில் பயணத்தைத் தொடங்குங்கள்.')} />
      ) : (
        <form onSubmit={confirmArrival} className="max-w-md velo-card p-6 space-y-4">
          {error && <div className="rounded-xl bg-crimson-500/15 border border-crimson-500/30 p-3 text-xs text-crimson-300">{error}</div>}
          <div className="velo-elevated p-3 text-xs">
            <span className="text-[var(--text-muted)] block">{tr('Destination', 'சேருமிடம்')}</span>
            <strong>{activeJourney.destination_name}</strong>
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">{tr('Safe Arrival PIN (Demo default: 2580)', 'பாதுகாப்பான வருகை PIN (மாதிரி: 2580)')}</label>
            <input value={pin} onChange={(e) => setPin(e.target.value)} maxLength={4} className="velo-input font-mono text-center tracking-widest text-lg" />
          </div>
          <label className="flex items-center gap-2 text-xs cursor-pointer">
            <input type="checkbox" checked={proximityConfirmed} onChange={(e) => setProximityConfirmed(e.target.checked)} />
            {tr('Destination proximity verified', 'சேருமிட அருகமை உறுதி செய்யப்பட்டது')}
          </label>
          <button type="submit" className="w-full velo-btn-primary">
            <Navigation className="w-4 h-4" />
            {tr('Confirm Safe Arrival & End Sharing', 'பாதுகாப்பான வருகையை உறுதிப்படுத்தி பகிர்வை முடி')}
          </button>
        </form>
      )}
    </div>
  );
}
