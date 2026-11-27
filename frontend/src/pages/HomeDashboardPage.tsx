import {
  AlertOctagon,
  BatteryWarning,
  CheckCircle2,
  Compass,
  History,
  Navigation,
  PhoneCall,
  Scale,
  Sparkles,
  Users,
  VolumeX,
  WifiOff,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { DemoDisclaimerBanner, IntegrationBadge, RiskStatusBadge } from '../components/StatusBadges';
import { useApp } from '../context/AppContext';
import { t, tEnum } from '../i18n/translations';
import { apiRequest } from '../lib/api';

// Screen 5: Clean, Minimal Home Dashboard (Focused Emergency UI when SOS active)
export function HomeDashboardPage() {
  const {
    user,
    lang,
    activeJourney,
    activeEmergency,
    isOnline,
    batteryLevel,
    triggerOneTapSos,
    refreshJourneyAndEmergency,
  } = useApp();
  const navigate = useNavigate();

  const [recentJourney, setRecentJourney] = useState<any | null>(null);
  const [silentSos, setSilentSos] = useState(false);
  const [sosCountdown, setSosCountdown] = useState<number | null>(null);
  const [sosNotice, setSosNotice] = useState('');

  useEffect(() => {
    apiRequest<{ journeys: any[] }>('/journeys/history')
      .then((res) => {
        const completed = (res.journeys || []).find((j) => j.status === 'completed');
        setRecentJourney(completed || res.journeys?.[0] || null);
      })
      .catch(() => {});
  }, [activeJourney]);

  useEffect(() => {
    if (sosCountdown === null) return;
    if (sosCountdown === 0) {
      setSosCountdown(null);
      fireSos();
      return;
    }
    const timer = setTimeout(() => setSosCountdown((c) => (c !== null ? c - 1 : null)), 1000);
    return () => clearTimeout(timer);
  }, [sosCountdown]);

  const fireSos = async () => {
    const res = await triggerOneTapSos({ silentMode: silentSos });
    if (res.offlineQueued) {
      setSosNotice(t(lang, 'offline_banner_home'));
    } else {
      navigate('/app/sos/status');
    }
  };

  const resolveActiveEmergency = async () => {
    if (!activeEmergency) return;
    await apiRequest(`/emergency/sos/${activeEmergency.id}/resolve`, {
      method: 'POST',
      body: JSON.stringify({ falseAlarm: false }),
    });
    await refreshJourneyAndEmergency();
  };

  // Focused Distraction-Free Emergency UI during an active SOS
  if (activeEmergency) {
    const card = activeEmergency.emergencyCard || {};
    return (
      <div className="max-w-2xl mx-auto space-y-5">
        <div className="rounded-2xl border-2 border-crimson-500 bg-crimson-600/15 p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <AlertOctagon className="w-8 h-8 text-crimson-400 animate-pulse" />
              <div>
                <span className="text-xs font-bold uppercase tracking-wider text-crimson-300">
                  {t(lang, 'emergency_mode_active', { tier: activeEmergency.escalation_stage })}
                </span>
                <h1 className="font-display font-extrabold text-2xl">{t(lang, 'assistance_requested')}</h1>
              </div>
            </div>
            <button onClick={resolveActiveEmergency} className="velo-btn-primary text-xs">
              <CheckCircle2 className="w-4 h-4" />
              {t(lang, 'im_safe_resolve')}
            </button>
          </div>

          <div className="grid sm:grid-cols-2 gap-3 text-xs">
            <div className="velo-elevated p-3.5">
              <span className="text-[var(--text-muted)] block">
                {card.locationIsLive ? t(lang, 'current_location') : t(lang, 'last_known_location')} ({tEnum(lang, card.locationFreshness || 'delayed')})
              </span>
              <strong className="block mt-0.5">
                {card.lastKnownLat ? `${card.lastKnownLat}, ${card.lastKnownLng}` : tEnum(lang, 'unavailable')}
                {card.lastAccuracyM ? ` (±${Math.round(card.lastAccuracyM)}m)` : ''}
              </strong>
              <span className="text-[11px] text-[var(--text-muted)]">
                {card.lastLocationAt || activeEmergency.triggered_at}
              </span>
            </div>
            <div className="velo-elevated p-3.5">
              <span className="text-[var(--text-muted)] block">{t(lang, 'device_telemetry')}</span>
              <strong className="block mt-0.5">
                {isOnline ? t(lang, 'online') : t(lang, 'offline_fallback')} • {batteryLevel !== null ? `${batteryLevel}%` : '--'}
              </strong>
              <span className="text-[11px] text-[var(--text-muted)]">
                {(activeEmergency.acknowledgements || []).length}
              </span>
            </div>
          </div>

          <div className="flex flex-wrap gap-3">
            <a href="tel:112" className="velo-btn-sos flex-1">
              <PhoneCall className="w-4 h-4" />
              {t(lang, 'call_112_emergency')}
            </a>
            <Link to="/app/sos/status" className="velo-btn-secondary flex-1 text-center">
              {t(lang, 'open_full_cascade')}
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="font-display font-bold text-2xl sm:text-3xl">
            {t(lang, 'hello_user', { name: user?.displayName || user?.fullName || '' })}
          </h1>
          <p className="text-sm text-[var(--text-muted)]">{t(lang, 'tagline')}</p>
        </div>
        <div className="flex items-center gap-2">
          <IntegrationBadge classification="partially_integrated" />
          <Link to="/app/transparency" className="text-xs font-semibold text-violet-400 hover:underline">
            {t(lang, 'integration_audit')}
          </Link>
        </div>
      </div>

      {!isOnline && (
        <div className="rounded-xl border border-amber-500/40 bg-amber-500/15 p-3.5 text-xs flex items-center gap-2.5">
          <WifiOff className="w-4 h-4 text-amber-400 shrink-0" />
          <span>{t(lang, 'offline_banner_home')}</span>
        </div>
      )}

      {batteryLevel !== null && batteryLevel <= 20 && (
        <div className="rounded-xl border border-amber-500/40 bg-amber-500/15 p-3.5 text-xs flex items-center gap-2.5">
          <BatteryWarning className="w-4 h-4 text-amber-400 shrink-0" />
          <span>{t(lang, 'low_battery_banner', { level: batteryLevel })}</span>
        </div>
      )}

      {sosNotice && <div className="rounded-xl bg-amber-500/15 border border-amber-500/30 p-3 text-xs text-amber-200">{sosNotice}</div>}

      <div className="grid lg:grid-cols-5 gap-4">
        <div className="lg:col-span-3 velo-card p-6 flex flex-col justify-between gap-5">
          <div className="space-y-2">
            <span className="text-xs font-bold uppercase tracking-wider text-violet-400">{t(lang, 'home_indep_travel')}</span>
            <h2 className="font-display font-bold text-xl">{t(lang, 'home_plan_title')}</h2>
            <p className="text-xs text-[var(--text-muted)]">{t(lang, 'home_plan_desc')}</p>
          </div>
          <div className="flex flex-wrap gap-2.5">
            <Link to="/app/plan" className="velo-btn-primary">
              <Compass className="w-4 h-4" />
              {t(lang, 'plan_start')}
            </Link>
            <Link to="/app/verify" className="velo-btn-secondary text-xs">
              {t(lang, 'verify_plate')}
            </Link>
          </div>
        </div>

        <div className="lg:col-span-2 velo-card p-5 border-crimson-500/35 flex flex-col justify-between gap-3">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-bold uppercase tracking-wider text-crimson-400">{t(lang, 'home_onetap_sos')}</span>
            <label className="inline-flex items-center gap-1.5 text-[11px] text-[var(--text-muted)] cursor-pointer">
              <VolumeX className="w-3.5 h-3.5" />
              <input type="checkbox" checked={silentSos} onChange={(e) => setSilentSos(e.target.checked)} />
              {t(lang, 'discreet')}
            </label>
          </div>

          {sosCountdown !== null ? (
            <div className="space-y-2 text-center">
              <p className="text-xs font-semibold text-crimson-300">{t(lang, 'alerting_cascade_in', { sec: sosCountdown })}</p>
              <div className="flex gap-2">
                <button onClick={() => setSosCountdown(null)} className="velo-btn-secondary flex-1 text-xs">{t(lang, 'cancel')}</button>
                <button onClick={() => { setSosCountdown(null); fireSos(); }} className="velo-btn-sos flex-1 text-xs">{t(lang, 'send_now')}</button>
              </div>
            </div>
          ) : (
            <button onClick={() => setSosCountdown(3)} className="velo-btn-sos w-full py-4 text-base">
              <AlertOctagon className="w-5 h-5" />
              {t(lang, 'request_emergency_help')}
            </button>
          )}

          <div className="flex items-center justify-between text-[11px] text-[var(--text-muted)]">
            <a href="tel:112" className="text-crimson-300 font-semibold hover:underline">{t(lang, 'dial_112')}</a>
            <Link to="/app/sos/contacts" className="hover:underline">{t(lang, 'configure_contacts')}</Link>
          </div>
        </div>
      </div>

      {activeJourney && (
        <div className="velo-card p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-violet-500/35">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <Navigation className="w-4 h-4 text-violet-400" />
              <span className="text-xs font-bold uppercase text-violet-400">{t(lang, 'active_journeyguard')}</span>
              <RiskStatusBadge status={activeJourney.status} riskLevel={activeJourney.risk_level} />
            </div>
            <p className="font-display font-bold text-base">
              {activeJourney.origin_name} → {activeJourney.destination_name}
            </p>
          </div>
          <Link to="/app/journey" className="velo-btn-primary text-xs shrink-0">
            {t(lang, 'open_live_map')}
          </Link>
        </div>
      )}

      <div className="grid sm:grid-cols-3 gap-4">
        <Link to="/app/safecircle" className="velo-card p-5 space-y-2 hover:border-violet-500/40 transition">
          <Users className="w-5 h-5 text-violet-400" />
          <h3 className="font-display font-bold text-base">{t(lang, 'nav_safecircle')}</h3>
          <p className="text-xs text-[var(--text-muted)]">{t(lang, 'home_safecircle_desc')}</p>
        </Link>

        <Link to="/app/legalaid" className="velo-card p-5 space-y-2 hover:border-violet-500/40 transition">
          <Scale className="w-5 h-5 text-emerald-400" />
          <h3 className="font-display font-bold text-base">LegalAid</h3>
          <p className="text-xs text-[var(--text-muted)]">{t(lang, 'home_legalaid_desc')}</p>
        </Link>

        <Link to="/app/empower" className="velo-card p-5 space-y-2 hover:border-violet-500/40 transition">
          <Sparkles className="w-5 h-5 text-violet-300" />
          <h3 className="font-display font-bold text-base">EmpowerHer</h3>
          <p className="text-xs text-[var(--text-muted)]">{t(lang, 'home_empower_desc')}</p>
        </Link>
      </div>

      {recentJourney && (
        <div className="velo-card p-4 flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="flex items-center gap-2.5">
            <History className="w-4 h-4 text-[var(--text-muted)]" />
            <span>
              <strong>{t(lang, 'recent_journey_label')}</strong> {recentJourney.origin_name} → {recentJourney.destination_name} ({tEnum(lang, recentJourney.transport_mode)}, {tEnum(lang, recentJourney.status)})
            </span>
          </div>
          <Link to="/app/safety-centre/history" className="text-violet-400 font-semibold hover:underline">
            {t(lang, 'view_travel_history')}
          </Link>
        </div>
      )}

      <DemoDisclaimerBanner />
    </div>
  );
}
