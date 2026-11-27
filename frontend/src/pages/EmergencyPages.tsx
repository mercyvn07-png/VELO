import {
  AlertOctagon,
  BatteryWarning,
  CheckCircle2,
  CreditCard,
  FastForward,
  LocateFixed,
  PhoneCall,
  Plus,
  ShieldAlert,
  Trash2,
  VolumeX,
  Wifi,
  WifiOff,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import { IntegrationBadge } from '../components/StatusBadges';
import { useApp } from '../context/AppContext';
import { t, tEnum } from '../i18n/translations';
import { apiRequest, getOfflineSosQueue } from '../lib/api';

function SosSubNav() {
  const { lang } = useApp();
  const tabs = [
    { to: '/app/sos', label: t(lang, 'sos_tab_1'), end: true },
    { to: '/app/sos/status', label: t(lang, 'sos_tab_2') },
    { to: '/app/sos/contacts', label: t(lang, 'sos_tab_3') },
    { to: '/app/sos/card', label: t(lang, 'sos_tab_4') },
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
                ? 'bg-crimson-600 text-white'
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

// Screen 25: One-Tap Emergency SOS Screen
export function EmergencySosPage() {
  const {
    activeEmergency,
    isOnline,
    networkType,
    batteryLevel,
    triggerOneTapSos,
    lang,
  } = useApp();
  const tr = (en: string, ta: string) => (lang === 'ta' ? ta : en);
  const navigate = useNavigate();
  const [silentMode, setSilentMode] = useState(false);
  const [notes, setNotes] = useState('');
  const [countdown, setCountdown] = useState<number | null>(null);
  const [offlineSaved, setOfflineSaved] = useState(false);

  useEffect(() => {
    if (countdown === null) return;
    if (countdown === 0) {
      setCountdown(null);
      executeSos();
      return;
    }
    const t = setTimeout(() => setCountdown((c) => (c !== null ? c - 1 : null)), 1000);
    return () => clearTimeout(t);
  }, [countdown]);

  const executeSos = async () => {
    const res = await triggerOneTapSos({ silentMode, notes });
    if (res.offlineQueued) {
      setOfflineSaved(true);
      return;
    }
    navigate('/app/sos/status');
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="font-display font-bold text-2xl text-crimson-400">{t(lang, 'sos_title')}</h1>
          <p className="text-xs text-[var(--text-muted)]">
            {t(lang, 'sos_sub')}
          </p>
        </div>
        <IntegrationBadge classification="partially_integrated" label={tr('In-App Cascade Live • SMS Simulated • 112 Dial', 'ஆப்-உள் சங்கிலி நேரலை • SMS மாதிரி • 112 அழைப்பு')} />
      </div>
      <SosSubNav />

      {!isOnline && (
        <div className="rounded-xl border border-amber-500/40 bg-amber-500/15 p-4 text-xs flex items-start gap-2.5">
          <WifiOff className="w-5 h-5 text-amber-400 shrink-0" />
          <div>
            <p className="font-bold text-amber-300">{tr('Poor / No Network Fallback Active', 'பலவீனமான / இணையம் இல்லாத மாற்று முறை')}</p>
            <p className="text-[var(--text-muted)]">
              {tr('Internet is unavailable. VELO will NOT claim your alert was transmitted online; it saves your SOS draft locally with last known coordinates and opens direct 112 dial/SMS options.', 'இணையம் இல்லை. எச்சரிக்கை இணையத்தில் அனுப்பப்பட்டது என்று VELO பொய்யாகக் கூறாது; கடைசி இருப்பிடத்தைச் சேமித்து 112 அழைப்பு/SMS வழிகளைத் திறக்கும்.')}
            </p>
          </div>
        </div>
      )}

      {batteryLevel !== null && batteryLevel <= 20 && (
        <div className="rounded-xl border border-amber-500/40 bg-amber-500/15 p-3.5 text-xs flex items-center gap-2.5">
          <BatteryWarning className="w-4 h-4 text-amber-400 shrink-0" />
          <span>{tr(`Low battery (${batteryLevel}%). Triggering SOS captures your latest location before power loss.`, `குறைந்த பேட்டரி (${batteryLevel}%). SOS அழுத்தினால் மின்சாரம் தீரும் முன் கடைசி இருப்பிடம் சேமிக்கப்படும்.`)}</span>
        </div>
      )}

      {offlineSaved && (
        <div className="rounded-xl bg-amber-500/15 border border-amber-500/30 p-4 text-xs text-amber-200">
          {tr(`SOS draft saved locally (${getOfflineSosQueue().length} queued) because connectivity is unavailable. It will sync once online. Use Call 112 below for voice emergency help now.`, `இணையம் இல்லாததால் SOS வரைவு சாதனத்தில் சேமிக்கப்பட்டது (${getOfflineSosQueue().length} வரிசையில்). இணையம் வந்ததும் ஒத்திசைக்கப்படும். அவசர உதவிக்கு கீழே 112-ஐ அழைக்கவும்.`)}
        </div>
      )}

      <div className="grid lg:grid-cols-2 gap-6">
        <div className="velo-card p-6 space-y-5 border-crimson-500/30">
          {activeEmergency ? (
            <div className="space-y-4 text-center">
              <AlertOctagon className="w-12 h-12 text-crimson-500 mx-auto animate-pulse" />
              <h2 className="font-display font-bold text-xl">{tr('SOS is Currently Active', 'SOS தற்போது செயலில் உள்ளது')}</h2>
              <button onClick={() => navigate('/app/sos/status')} className="velo-btn-sos w-full">
                {tr('Open Emergency Status Dashboard', 'அவசர நிலைப் பலகையைத் திற')}
              </button>
            </div>
          ) : countdown !== null ? (
            <div className="text-center space-y-4 py-4">
              <div className="w-24 h-24 rounded-full bg-crimson-600/20 border-4 border-crimson-500 mx-auto flex items-center justify-center font-display font-extrabold text-3xl text-crimson-400">
                {countdown}
              </div>
              <p className="text-sm font-semibold">{tr('Sending SOS & notifying first emergency contact...', 'SOS அனுப்பப்படுகிறது & முதல் அவசரத் தொடர்புக்கு அறிவிக்கப்படுகிறது...')}</p>
              <div className="flex gap-2">
                <button onClick={() => setCountdown(null)} className="velo-btn-secondary flex-1">
                  {tr('Cancel Accidental Tap', 'தவறான தட்டலை ரத்து செய்')}
                </button>
                <button onClick={() => { setCountdown(null); executeSos(); }} className="velo-btn-sos flex-1">
                  {tr('Send Immediately', 'உடனே அனுப்பு')}
                </button>
              </div>
            </div>
          ) : (
            <>
              <div className="flex items-center justify-between text-xs velo-elevated p-3">
                <span>{tr('Network', 'இணையம்')}: <strong>{isOnline ? `${tr('Online', 'இணைப்பில்')} (${networkType || tr('connected', 'இணைந்தது')})` : tr('Offline', 'இணையம் இல்லை')}</strong></span>
                <span>{tr('Battery', 'பேட்டரி')}: <strong>{batteryLevel !== null ? `${batteryLevel}%` : tr('Unsupported', 'ஆதரிக்கப்படவில்லை')}</strong></span>
              </div>

              <label className="velo-elevated p-3.5 flex items-center justify-between cursor-pointer text-xs">
                <span className="flex items-center gap-2 font-semibold">
                  <VolumeX className="w-4 h-4 text-violet-400" />
                  {tr('Discreet / Silent SOS Mode', 'மௌன / ரகசிய SOS முறை')}
                </span>
                <input type="checkbox" checked={silentMode} onChange={(e) => setSilentMode(e.target.checked)} />
              </label>

              <textarea
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder={tr('Optional note for contacts (e.g., stopped near flyover)...', 'தொடர்புகளுக்கான குறிப்பு (எ.கா. மேம்பாலம் அருகே நிறுத்தப்பட்டது)...')}
                className="velo-input text-xs"
                rows={2}
              />

              <div className="grid sm:grid-cols-2 gap-3">
                <button onClick={() => setCountdown(3)} className="velo-btn-sos py-4 text-base">
                  <AlertOctagon className="w-5 h-5" />
                  {t(lang, 'sos_btn_guard')}
                </button>
                <button onClick={executeSos} className="velo-btn-secondary border-crimson-500/40 text-crimson-300 py-4 text-sm">
                  {t(lang, 'sos_btn_now')}
                </button>
              </div>
            </>
          )}
        </div>

        <div className="velo-card p-6 space-y-4">
          <h2 className="font-display font-bold text-base flex items-center gap-2">
            <PhoneCall className="w-5 h-5 text-crimson-400" />
            {t(lang, 'sos_helplines_title')}
          </h2>
          <div className="grid grid-cols-2 gap-3">
            <a href="tel:112" className="velo-btn-sos text-center">
              <PhoneCall className="w-4 h-4" />
              {tr('112 (National Emergency)', '112 (தேசிய அவசர எண்)')}
            </a>
            <a href="tel:181" className="velo-btn-secondary text-center">
              <PhoneCall className="w-4 h-4 text-violet-400" />
              {tr('181 (Women Helpline)', '181 (மகளிர் உதவி எண்)')}
            </a>
            <a href="tel:1091" className="velo-btn-secondary text-center text-xs">
              {tr('1091 (Women Police)', '1091 (மகளிர் காவல்)')}
            </a>
            <a href="tel:1512" className="velo-btn-secondary text-center text-xs">
              {tr('1512 (Railway Helpline)', '1512 (ரயில்வே உதவி)')}
            </a>
          </div>
          <div className="velo-elevated p-3.5 text-xs space-y-1.5 text-[var(--text-muted)]">
            <p className="font-semibold text-[var(--text-primary)]">{tr('Honest Integration & Power-Off Limitation', 'உண்மையான இணைப்பு & மின்-துண்டிப்பு வரம்பு')}</p>
            <p>• {tr('VELO is NOT directly connected to police CAD dispatch systems; helpline buttons open your device phone dialler.', 'VELO நேரடியாகக் காவல்துறை CAD அமைப்புடன் இணைக்கப்படவில்லை; உதவி எண் பொத்தான்கள் உங்கள் தொலைபேசி டயலரைத் திறக்கும்.')}</p>
            <p>• {tr('External SMS/Email notifications are simulated unless provider credentials are configured; unconfirmed messages are never marked delivered.', 'சேவையாளர் விவரங்கள் அமைக்கப்படாத வரை வெளிப்புற SMS/மின்னஞ்சல் மாதிரியே; உறுதிப்படுத்தப்படாத செய்திகள் சென்றடைந்ததாகக் காட்டப்படாது.')}</p>
            <p>• {tr('Smartphones cannot transmit GPS once completely powered off. VELO preserves your last recorded coordinates and timestamp.', 'தொலைபேசி முழுமையாக அணைந்த பிறகு GPS அனுப்ப முடியாது. கடைசியாகப் பதிவான இருப்பிடத்தையும் நேரத்தையும் VELO பாதுகாக்கும்.')}</p>
          </div>
        </div>
      </div>
    </div>
  );
}

// Screen 26: Emergency Status Dashboard with Sequential Escalation & Telemetry
export function EmergencyStatusPage() {
  const { isOnline, networkType, batteryLevel, refreshJourneyAndEmergency, lang } = useApp();
  const tr = (en: string, ta: string) => (lang === 'ta' ? ta : en);
  const [statusData, setStatusData] = useState<any | null>(null);
  const [autoEscSec, setAutoEscSec] = useState<number | null>(null);

  const load = () => {
    apiRequest('/emergency/status').then(setStatusData).catch(() => {});
  };

  useEffect(() => {
    load();
  }, []);

  const active = statusData?.activeEmergency;

  // Configurable sequential escalation countdown when unacknowledged
  useEffect(() => {
    if (!active) {
      setAutoEscSec(null);
      return;
    }
    const hasUnackedNext = (active.acknowledgements || []).some((a: any) => !a.acknowledged && a.cascade_tier > active.escalation_stage);
    const currentAcked = (active.acknowledgements || []).some((a: any) => a.cascade_tier === active.escalation_stage && a.acknowledged);
    if (!hasUnackedNext || currentAcked) {
      setAutoEscSec(null);
      return;
    }
    const interval = Number(active.escalation_interval_sec || 60);
    setAutoEscSec((prev) => (prev === null ? interval : prev));
  }, [active?.id, active?.escalation_stage, active?.acknowledgements]);

  useEffect(() => {
    if (autoEscSec === null) return;
    if (autoEscSec <= 0) {
      escalate(active.id);
      return;
    }
    const t = setTimeout(() => setAutoEscSec((s) => (s !== null ? s - 1 : null)), 1000);
    return () => clearTimeout(t);
  }, [autoEscSec]);

  const escalate = async (id: string) => {
    await apiRequest(`/emergency/sos/${id}/escalate`, { method: 'POST' });
    setAutoEscSec(null);
    load();
  };

  const updateAckStatus = async (eventId: string, ackId: string, attemptStatus: 'acknowledged' | 'delivery_failed') => {
    await apiRequest(`/emergency/sos/${eventId}/acknowledgements/${ackId}/status`, {
      method: 'POST',
      body: JSON.stringify({ attemptStatus }),
    });
    load();
  };

  const simulateTrackingDrop = async (eventId: string) => {
    await apiRequest(`/emergency/sos/${eventId}/telemetry`, {
      method: 'POST',
      body: JSON.stringify({
        trackingInterrupted: true,
        locationIsLive: false,
        locationFreshness: 'delayed',
        networkStatus: isOnline ? 'poor_signal' : 'offline',
        batteryPercent: batteryLevel,
      }),
    });
    load();
  };

  const refreshGpsNow = async (eventId: string) => {
    if (!navigator.geolocation) return;
    navigator.geolocation.getCurrentPosition(async (pos) => {
      await apiRequest(`/emergency/sos/${eventId}/telemetry`, {
        method: 'POST',
        body: JSON.stringify({
          lat: Number(pos.coords.latitude.toFixed(5)),
          lng: Number(pos.coords.longitude.toFixed(5)),
          accuracyM: Math.round(pos.coords.accuracy),
          locationIsLive: true,
          locationFreshness: 'current',
          networkStatus: isOnline ? networkType || 'online' : 'offline',
          batteryPercent: batteryLevel,
        }),
      });
      load();
    });
  };

  const resolve = async (id: string, falseAlarm: boolean) => {
    await apiRequest(`/emergency/sos/${id}/resolve`, {
      method: 'POST',
      body: JSON.stringify({ falseAlarm }),
    });
    await refreshJourneyAndEmergency();
    load();
  };

  const attemptLabel: Record<string, { text: string; cls: string }> = {
    alert_initiated: { text: tr('Alert Initiated (Queued)', 'எச்சரிக்கை தொடங்கப்பட்டது (வரிசையில்)'), cls: 'bg-slate-500/20 text-slate-300' },
    notification_attempted: { text: tr('Notification Attempted (Unconfirmed / Simulated SMS)', 'அறிவிப்பு முயற்சி (உறுதிப்படுத்தப்படாத / மாதிரி SMS)'), cls: 'bg-amber-500/20 text-amber-300' },
    delivered_confirmed: { text: tr('In-App Delivered Confirmed', 'ஆப்-உள் செய்தி சென்றடைந்தது'), cls: 'bg-sky-500/20 text-sky-300' },
    acknowledged: { text: tr('Contact Acknowledged', 'தொடர்பாளர் உறுதிப்படுத்தினார்'), cls: 'bg-emerald-500/20 text-emerald-300' },
    escalation_in_progress: { text: tr('Escalation In Progress', 'அடுத்த தொடர்புக்குச் செல்கிறது'), cls: 'bg-orange-500/20 text-orange-300' },
    delivery_failed: { text: tr('Delivery Failed', 'அனுப்புதல் தோல்வி'), cls: 'bg-crimson-500/20 text-crimson-300' },
  };

  return (
    <div className="space-y-5">
      <div>
        <h1 className="font-display font-bold text-2xl">{t(lang, 'sos_status_title')}</h1>
        <p className="text-xs text-[var(--text-muted)]">
          {tr('Live view of emergency state, last known location freshness, sequential escalation, and device telemetry.', 'அவசர நிலை, கடைசி இருப்பிடத் தெளிவு, வரிசைப்படியான எச்சரிக்கை மற்றும் சாதனத் தரவின் நேரலைக் காட்சி.')}
        </p>
      </div>
      <SosSubNav />

      {!active ? (
        <div className="velo-card p-6 space-y-4">
          <div className="flex items-center gap-2 text-emerald-400 font-semibold text-sm">
            <CheckCircle2 className="w-5 h-5" />
            {tr('No Active SOS Emergency', 'தற்போது செயலில் உள்ள SOS இல்லை')}
          </div>
          <div className="space-y-2">
            <h3 className="text-xs font-bold uppercase tracking-wider text-[var(--text-muted)]">{tr('Recent Emergency Event Log', 'சமீபத்திய அவசர நிகழ்வுப் பதிவு')}</h3>
            {(statusData?.history || []).length === 0 ? (
              <p className="text-xs text-[var(--text-muted)]">{tr('No previous emergency events recorded.', 'முந்தைய அவசர நிகழ்வுகள் எதுவும் பதிவாகவில்லை.')}</p>
            ) : (
              statusData.history.map((h: any) => (
                <div key={h.id} className="velo-elevated p-3 text-xs flex justify-between">
                  <span>{h.last_location_label} • {h.triggered_at}</span>
                  <span className="uppercase font-semibold">{tEnum(lang, h.status)}</span>
                </div>
              ))
            )}
          </div>
        </div>
      ) : (
        <div className="velo-card p-6 space-y-5 border-crimson-500/50">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <span className="text-xs font-bold uppercase text-crimson-400">
                {tr(`SOS ACTIVE • Sequential Tier ${active.escalation_stage}`, `SOS செயலில் • வரிசை நிலை ${active.escalation_stage}`)} {active.silent_mode ? tr('• Discreet Mode', '• ரகசிய முறை') : ''}
              </span>
              <h2 className="font-display font-bold text-xl">{active.last_location_label}</h2>
              <p className="text-xs text-[var(--text-muted)]">{tr('Triggered', 'தொடங்கிய நேரம்')}: {active.triggered_at}</p>
            </div>
            <div className="flex flex-wrap gap-2">
              <button onClick={() => resolve(active.id, true)} className="velo-btn-secondary text-xs">
                {tr('False Alarm', 'தவறான எச்சரிக்கை')}
              </button>
              <button onClick={() => resolve(active.id, false)} className="velo-btn-primary text-xs">
                <CheckCircle2 className="w-4 h-4" />
                {tr("I'm Safe — Resolve", 'நான் பாதுகாப்பாக உள்ளேன் — முடி')}
              </button>
            </div>
          </div>

          {/* Last-Known Location + Telemetry Cards */}
          <div className="grid md:grid-cols-3 gap-3 text-xs">
            <div className="velo-elevated p-3.5 space-y-1">
              <div className="flex items-center justify-between">
                <span className="font-bold text-amber-300">
                  {active.location_is_live ? tr('Current Location', 'தற்போதைய இருப்பிடம்') : t(lang, 'home_last_known')}
                </span>
                <span className="uppercase text-[10px] font-bold px-2 py-0.5 rounded bg-[var(--bg-card)]">
                  {tEnum(lang, active.location_freshness || 'delayed')}
                </span>
              </div>
              <p className="font-mono font-semibold">
                {active.last_lat ? `${active.last_lat}, ${active.last_lng}` : tr('Coordinates unavailable', 'ஆயத்தொலைவுகள் கிடைக்கவில்லை')}
              </p>
              <p className="text-[11px] text-[var(--text-muted)]">
                {tr('Timestamp', 'நேர முத்திரை')}: {active.last_location_at || active.triggered_at}
                {active.last_accuracy_m ? ` • ${tr('Accuracy', 'துல்லியம்')}: ±${Math.round(active.last_accuracy_m)}m` : ''}
              </p>
              <div className="flex gap-1.5 pt-1">
                <button onClick={() => refreshGpsNow(active.id)} className="velo-btn-secondary text-[10px] py-1 px-2">
                  <LocateFixed className="w-3 h-3" /> {tr('Refresh GPS', 'GPS புதுப்பி')}
                </button>
                <button onClick={() => simulateTrackingDrop(active.id)} className="velo-btn-secondary text-[10px] py-1 px-2">
                  {tr('Simulate Signal Drop', 'சிக்னல் துண்டிப்பை உருவகப்படுத்து')}
                </button>
              </div>
            </div>

            <div className="velo-elevated p-3.5 space-y-1">
              <span className="font-bold flex items-center gap-1.5">
                {isOnline ? <Wifi className="w-3.5 h-3.5 text-emerald-400" /> : <WifiOff className="w-3.5 h-3.5 text-amber-400" />}
                {tr('Network & Battery', 'இணையம் & பேட்டரி')}
              </span>
              <p>{tr('Connectivity', 'இணைப்பு')}: <strong>{isOnline ? `${tr('Online', 'இணைப்பில்')} (${networkType || tr('active', 'செயலில்')})` : tr('Offline', 'இணையம் இல்லை')}</strong></p>
              <p>{tr('Battery', 'பேட்டரி')}: <strong>{batteryLevel !== null ? `${batteryLevel}%` : `${active.battery_percent ?? 'N/A'}`}</strong></p>
              {!active.location_is_live && (
                <p className="text-[11px] text-amber-300">{tr('Tracking interrupted or simulated — never represented as live GPS.', 'கண்காணிப்பு தடைபட்டுள்ளது அல்லது மாதிரியாக உள்ளது — நேரலை GPS அல்ல.')}</p>
              )}
            </div>

            <div className="velo-elevated p-3.5 space-y-2">
              <span className="font-bold block">{tr('Emergency Actions', 'அவசர நடவடிக்கைகள்')}</span>
              <a href="tel:112" className="velo-btn-sos w-full text-xs py-2">
                <PhoneCall className="w-3.5 h-3.5" /> {tr('Call 112 (Emergency)', '112 அழைப்பு (அவசரம்)')}
              </a>
              <button onClick={() => escalate(active.id)} className="velo-btn-secondary w-full text-xs py-1.5">
                <FastForward className="w-3.5 h-3.5" />
                {tr('Escalate to Next Contact', 'அடுத்த தொடர்புக்கு அனுப்பு')} {autoEscSec !== null ? `(${autoEscSec}s)` : ''}
              </button>
            </div>
          </div>

          {/* Sequential Contact Escalation Status */}
          <div className="space-y-2">
            <h3 className="text-xs font-bold uppercase tracking-wider text-[var(--text-muted)]">
              {tr(`Sequential Contact Escalation (${active.escalation_interval_sec || 60}s window)`, `வரிசைப்படியான தொடர்பு அறிவிப்பு (${active.escalation_interval_sec || 60} வினாடி இடைவெளி)`)}
            </h3>
            {(active.acknowledgements || []).map((ack: any) => {
              const badge = attemptLabel[ack.attempt_status] || attemptLabel.notification_attempted;
              return (
                <div key={ack.id} className="velo-elevated p-3 flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div>
                    <strong className="block">
                      #{ack.cascade_tier} {ack.recipient_name} ({ack.recipient_type.replace('_', ' ')})
                    </strong>
                    <span className="text-[var(--text-muted)]">
                      {ack.recipient_contact} • {tr('Channel', 'வழி')}: {ack.delivery_status}
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className={`rounded-full px-3 py-1 font-bold ${badge.cls}`}>{badge.text}</span>
                    {!ack.acknowledged && (
                      <>
                        <button
                          onClick={() => updateAckStatus(active.id, ack.id, 'acknowledged')}
                          className="velo-btn-secondary text-[10px] py-1 px-2"
                        >
                          {tr('Confirm Ack', 'உறுதிப்படுத்து')}
                        </button>
                        <button
                          onClick={() => updateAckStatus(active.id, ack.id, 'delivery_failed')}
                          className="velo-btn-secondary text-[10px] py-1 px-2 text-crimson-300"
                        >
                          {tr('Mark Failed', 'தோல்வி எனக் குறி')}
                        </button>
                      </>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}

// Screen 27: Emergency Contact Management
export function EmergencyContactsPage() {
  const { lang } = useApp();
  const tr = (en: string, ta: string) => (lang === 'ta' ? ta : en);
  const [contacts, setContacts] = useState<any[]>([]);
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('+91');
  const [relationship, setRelationship] = useState('Sister');
  const [isPrimary, setIsPrimary] = useState(false);

  const load = () => {
    apiRequest<{ contacts: any[] }>('/emergency/contacts').then((r) => setContacts(r.contacts || []));
  };

  useEffect(() => {
    load();
  }, []);

  const addContact = async (e: React.FormEvent) => {
    e.preventDefault();
    await apiRequest('/emergency/contacts', {
      method: 'POST',
      body: JSON.stringify({ name, phone, relationship, isPrimary, priorityOrder: isPrimary ? 1 : contacts.length + 1 }),
    });
    setName('');
    setPhone('+91');
    load();
  };

  const remove = async (id: string) => {
    await apiRequest(`/emergency/contacts/${id}`, { method: 'DELETE' });
    load();
  };

  return (
    <div className="space-y-5">
      <div>
        <h1 className="font-display font-bold text-2xl">{t(lang, 'sos_contacts_title')}</h1>
        <p className="text-xs text-[var(--text-muted)]">{tr('Contacts are notified sequentially starting with Priority 1 until acknowledged.', 'முன்னுரிமை 1 முதல் வரிசையாகப் பதிலளிக்கும் வரை தொடர்புகளுக்கு அறிவிக்கப்படும்.')}</p>
      </div>
      <SosSubNav />

      <div className="grid lg:grid-cols-2 gap-6">
        <form onSubmit={addContact} className="velo-card p-5 space-y-3">
          <h2 className="font-display font-bold text-sm">{tr('Add Emergency Contact', 'அவசரத் தொடர்பு சேர்க்க')}</h2>
          <input required value={name} onChange={(e) => setName(e.target.value)} placeholder={tr('Full Name', 'முழுப் பெயர்')} className="velo-input" />
          <input required value={phone} onChange={(e) => setPhone(e.target.value)} placeholder={tr('Phone (+91...)', 'தொலைபேசி (+91...)')} className="velo-input" />
          <input required value={relationship} onChange={(e) => setRelationship(e.target.value)} placeholder={tr('Relationship', 'உறவு')} className="velo-input" />
          <label className="flex items-center gap-2 text-xs cursor-pointer">
            <input type="checkbox" checked={isPrimary} onChange={(e) => setIsPrimary(e.target.checked)} />
            {tr('Set as Primary (Tier 1) Contact', 'முதன்மை (நிலை 1) தொடர்பாக அமை')}
          </label>
          <button type="submit" className="velo-btn-primary text-xs w-full">
            <Plus className="w-4 h-4" />
            {tr('Save Emergency Contact', 'அவசரத் தொடர்பைச் சேமி')}
          </button>
        </form>

        <div className="space-y-3">
          {contacts.map((c) => (
            <div key={c.id} className="velo-card p-4 flex items-center justify-between gap-3">
              <div className="text-xs space-y-0.5">
                <div className="flex items-center gap-2">
                  <strong className="text-sm">{c.name}</strong>
                  {c.is_primary ? (
                    <span className="rounded-full bg-crimson-500/20 text-crimson-300 px-2 py-0.5 text-[10px] font-bold">{tr('PRIMARY', 'முதன்மை')}</span>
                  ) : null}
                </div>
                <p className="text-[var(--text-muted)]">{c.relationship} • {c.phone}</p>
              </div>
              <button onClick={() => remove(c.id)} className="p-2 rounded-xl hover:bg-crimson-500/15 text-crimson-400">
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

// Screen 28: Emergency Information Card
export function EmergencyCardPage() {
  const { user, activeJourney, activeEmergency, lang } = useApp();
  const tr = (en: string, ta: string) => (lang === 'ta' ? ta : en);
  const card = activeEmergency?.emergencyCard;
  const lastLoc = activeJourney?.locations?.[activeJourney.locations.length - 1];
  const lat = card?.lastKnownLat ?? lastLoc?.lat ?? activeJourney?.origin_lat;
  const lng = card?.lastKnownLng ?? lastLoc?.lng ?? activeJourney?.origin_lng;

  const preparedSms = encodeURIComponent(
    `VELO SOS: ${user?.fullName}. Last location: ${lat ?? 'unknown'}, ${lng ?? 'unknown'}. Route: ${
      activeJourney ? `${activeJourney.origin_name} to ${activeJourney.destination_name}` : 'N/A'
    }. Vehicle: ${activeJourney?.vehicle_reg_manual || 'N/A'}.`
  );

  return (
    <div className="space-y-5">
      <div>
        <h1 className="font-display font-bold text-2xl">{t(lang, 'sos_card_title')}</h1>
        <p className="text-xs text-[var(--text-muted)]">{tr('Structured emergency summary shared only with authorised contacts and ready for 112 calls/SMS.', 'அங்கீகரிக்கப்பட்ட தொடர்புகளுடன் மட்டும் பகிரப்படும் மற்றும் 112 அழைப்பு/SMS-க்குத் தயாராக உள்ள அவசரச் சுருக்கம்.')}</p>
      </div>
      <SosSubNav />

      <div className="max-w-xl velo-card p-6 space-y-4 border-crimson-500/40">
        <div className="flex items-center justify-between border-b border-[var(--border-subtle)] pb-3">
          <div className="flex items-center gap-2">
            <CreditCard className="w-5 h-5 text-crimson-400" />
            <h2 className="font-display font-bold text-lg">{card?.passengerName || user?.fullName}</h2>
          </div>
          <span className="rounded-full bg-crimson-500/20 text-crimson-300 px-3 py-1 text-xs font-bold">{tr('EMERGENCY CARD', 'அவசர அட்டை')}</span>
        </div>

        <div className="grid grid-cols-2 gap-3 text-xs">
          <div className="velo-elevated p-3">
            <span className="text-[var(--text-muted)] block">{tr('Phone', 'தொலைபேசி')}</span>
            <strong>{card?.passengerPhone || user?.phone || tr('Not set', 'அமைக்கப்படவில்லை')}</strong>
          </div>
          <div className="velo-elevated p-3">
            <span className="text-[var(--text-muted)] block">{tr('Blood Group', 'இரத்த வகை')}</span>
            <strong>{card?.bloodGroup || user?.bloodGroup || tr('Not set', 'அமைக்கப்படவில்லை')}</strong>
          </div>
          <div className="velo-elevated p-3 col-span-2">
            <span className="text-[var(--text-muted)] block">
              {card?.locationIsLive ? tr('Current Coordinates', 'தற்போதைய ஆயத்தொலைவுகள்') : t(lang, 'home_last_known')}
            </span>
            <strong>
              {lat ? `${lat}, ${lng}` : tr('No journey GPS recorded yet', 'இன்னும் பயண GPS பதிவாகவில்லை')}
              {card?.lastLocationAt ? ` • ${card.lastLocationAt}` : ''}
            </strong>
          </div>
          <div className="velo-elevated p-3 col-span-2">
            <span className="text-[var(--text-muted)] block">{tr('Journey & Transport', 'பயணம் & வாகனம்')}</span>
            <strong>
              {activeJourney
                ? `${activeJourney.origin_name} → ${activeJourney.destination_name} (${tEnum(lang, activeJourney.transport_mode)} • ${
                    activeJourney.vehicle_reg_manual || tr('No plate entered', 'வாகன எண் இல்லை')
                  })`
                : tr('No active journey', 'செயலில் உள்ள பயணம் இல்லை')}
            </strong>
          </div>
          <div className="velo-elevated p-3 col-span-2">
            <span className="text-[var(--text-muted)] block">{tr('Medical Notes', 'மருத்துவக் குறிப்புகள்')}</span>
            <strong>{card?.medicalNotes || user?.medicalNotes || tr('None listed', 'குறிப்புகள் இல்லை')}</strong>
          </div>
        </div>

        <div className="flex flex-wrap gap-2 pt-2">
          <a href="tel:112" className="velo-btn-sos text-xs flex-1">
            <PhoneCall className="w-4 h-4" />
            {tr('Dial 112', '112 அழைப்பு')}
          </a>
          <a href={`sms:?body=${preparedSms}`} className="velo-btn-secondary text-xs flex-1">
            <ShieldAlert className="w-4 h-4 text-violet-400" />
            {tr('Open Prepared SMS', 'தயார் SMS திற')}
          </a>
        </div>
      </div>
    </div>
  );
}
