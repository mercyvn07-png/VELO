import {
  Accessibility,
  Eye,
  Globe,
  History,
  Lock,
  Phone,
  Shield,
  Trash2,
  User,
  Volume2,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { useApp } from '../context/AppContext';
import { t, tEnum } from '../i18n/translations';
import { apiRequest } from '../lib/api';

function SafetySubNav() {
  const { lang } = useApp();
  const tabs = [
    { to: '/app/safety-centre', label: t(lang, 'sc_centre_tab_1'), end: true },
    { to: '/app/safety-centre/history', label: t(lang, 'sc_centre_tab_2') },
    { to: '/app/safety-centre/privacy', label: t(lang, 'sc_centre_tab_3') },
    { to: '/app/safety-centre/accessibility', label: t(lang, 'sc_centre_tab_4') },
    { to: '/app/safety-centre/language', label: t(lang, 'sc_centre_tab_5') },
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

// Screen 34: Personal Safety Centre & Directory
export function PersonalSafetyCentrePage() {
  const { lang } = useApp();
  const tr = (en: string, ta: string) => (lang === 'ta' ? ta : en);
  const [locations, setLocations] = useState<any[]>([]);
  const [notice, setNotice] = useState('');

  useEffect(() => {
    apiRequest<{ locations: any[]; notice: string }>('/community/safety-directory')
      .then((res) => {
        setLocations(res.locations || []);
        setNotice(res.notice || '');
      })
      .catch(() => {});
  }, []);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="font-display font-bold text-2xl">{t(lang, 'sc_centre_title')}</h1>
          <p className="text-xs text-[var(--text-muted)]">{t(lang, 'sc_centre_sub')}</p>
        </div>
        <Link to="/app/sos/contacts" className="velo-btn-primary text-xs">
          {tr('Manage Trusted Contacts', 'நம்பிக்கையான தொடர்புகளை நிர்வகி')}
        </Link>
      </div>
      <SafetySubNav />

      {notice && <p className="text-xs text-violet-300">{notice}</p>}

      <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
        {locations.map((loc) => (
          <div key={loc.id} className="velo-card p-4 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="rounded-full bg-violet-500/15 text-violet-300 px-2.5 py-0.5 text-[10px] font-bold uppercase">
                {loc.category.replace('_', ' ')}
              </span>
              <span
                className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                  loc.data_source_type === 'verified_official'
                    ? 'bg-emerald-500/20 text-emerald-300'
                    : 'bg-[var(--bg-elevated)] text-[var(--text-muted)]'
                }`}
              >
                {loc.data_source_type === 'verified_official' ? tr('Official Helpline', 'அதிகாரப்பூர்வ உதவி எண்') : tr('Demo Directory', 'மாதிரிப் பட்டியல்')}
              </span>
            </div>
            <h3 className="font-display font-bold text-sm">{loc.name}</h3>
            <p className="text-xs text-[var(--text-muted)]">{loc.address}</p>
            {loc.phone && (
              <a href={`tel:${loc.phone.split('/')[0].trim()}`} className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-400 hover:underline">
                <Phone className="w-3.5 h-3.5" />
                {loc.phone}
              </a>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

// Screen 35: Travel History
export function TravelHistoryPage() {
  const { lang } = useApp();
  const tr = (en: string, ta: string) => (lang === 'ta' ? ta : en);
  const [journeys, setJourneys] = useState<any[]>([]);

  useEffect(() => {
    apiRequest<{ journeys: any[] }>('/journeys/history').then((r) => setJourneys(r.journeys || [])).catch(() => {});
  }, []);

  return (
    <div className="space-y-5">
      <div>
        <h1 className="font-display font-bold text-2xl">{t(lang, 'history_title')}</h1>
        <p className="text-xs text-[var(--text-muted)]">{tr('Past journeys, transport modes, durations, and safe arrival confirmations.', 'முந்தைய பயணங்கள், போக்குவரத்து வகைகள் மற்றும் பாதுகாப்பான வருகை உறுதிப்படுத்தல்கள்.')}</p>
      </div>
      <SafetySubNav />

      <div className="space-y-3">
        {journeys.map((j) => (
          <div key={j.id} className="velo-card p-4 flex flex-wrap items-center justify-between gap-3 text-xs">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <History className="w-4 h-4 text-violet-400" />
                <strong className="text-sm">{j.origin_name} → {j.destination_name}</strong>
              </div>
              <p className="text-[var(--text-muted)]">
                {tr('Mode', 'வகை')}: <span className="font-semibold">{tEnum(lang, j.transport_mode)}</span> • {j.distance_km} km • {tr('Started', 'தொடங்கியது')}: {j.started_at || j.created_at}
              </p>
            </div>
            <div className="flex items-center gap-2">
              <span className="rounded-full bg-[var(--bg-elevated)] px-3 py-1 font-bold uppercase">{tEnum(lang, j.status)}</span>
              {j.safe_arrival_pin_verified ? (
                <span className="rounded-full bg-emerald-500/20 text-emerald-300 px-2.5 py-1 font-semibold">{tr('PIN Verified', 'PIN சரிபார்க்கப்பட்டது')}</span>
              ) : null}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

// Screen 36: Privacy Dashboard
export function PrivacyDashboardPage() {
  const { logout, lang } = useApp();
  const tr = (en: string, ta: string) => (lang === 'ta' ? ta : en);
  const navigate = useNavigate();
  const [meData, setMeData] = useState<any | null>(null);
  const [locationConsent, setLocationConsent] = useState(true);
  const [retentionDays, setRetentionDays] = useState(90);
  const [savedMsg, setSavedMsg] = useState('');

  const load = () => {
    apiRequest<any>('/auth/me').then((d) => {
      setMeData(d);
      setLocationConsent(Boolean(d.preferences?.location_consent_granted));
      setRetentionDays(d.preferences?.data_retention_days || 90);
    });
  };

  useEffect(() => {
    load();
  }, []);

  const savePrivacy = async () => {
    await apiRequest('/auth/preferences', {
      method: 'PUT',
      body: JSON.stringify({ locationConsentGranted: locationConsent, dataRetentionDays: retentionDays }),
    });
    setSavedMsg(tr('Privacy & retention settings updated.', 'தனியுரிமை & தரவு சேமிப்பு அமைப்புகள் புதுப்பிக்கப்பட்டன.'));
    load();
  };

  const deleteAccount = async () => {
    if (!window.confirm(tr('Delete your VELO account and all personal records permanently?', 'உங்கள் VELO கணக்கு மற்றும் தனிப்பட்ட தரவுகளை நிரந்தரமாக நீக்கவா?'))) return;
    await apiRequest('/auth/account', { method: 'DELETE' });
    logout();
    navigate('/');
  };

  return (
    <div className="space-y-5">
      <div>
        <h1 className="font-display font-bold text-2xl">{t(lang, 'privacy_title')}</h1>
        <p className="text-xs text-[var(--text-muted)]">{tr('Inspect permissions, consent records, retention limits, and who viewed your shared journeys.', 'அனுமதிகள், ஒப்புதல் பதிவுகள் மற்றும் உங்கள் பயணத்தை யார் பார்த்தார்கள் என்பதைச் சரிபார்க்கவும்.')}</p>
      </div>
      <SafetySubNav />

      {savedMsg && <div className="rounded-xl bg-emerald-500/15 border border-emerald-500/30 p-3 text-xs text-emerald-300">{savedMsg}</div>}

      <div className="grid lg:grid-cols-2 gap-6">
        <div className="velo-card p-5 space-y-4">
          <h2 className="font-display font-bold text-sm flex items-center gap-2">
            <Lock className="w-4 h-4 text-violet-400" />
            {tr('Permissions & Retention', 'அனுமதிகள் & தரவு சேமிப்பு')}
          </h2>
          <label className="velo-elevated p-3 flex items-center justify-between text-xs cursor-pointer">
            <span>{tr('Location Monitoring Consent', 'இருப்பிடக் கண்காணிப்பு ஒப்புதல்')}</span>
            <input type="checkbox" checked={locationConsent} onChange={(e) => setLocationConsent(e.target.checked)} />
          </label>
          <div>
            <label className="block text-xs font-semibold mb-1">{tr('Travel History Retention (Days)', 'பயண வரலாறு சேமிப்பு (நாட்கள்)')}</label>
            <select value={retentionDays} onChange={(e) => setRetentionDays(Number(e.target.value))} className="velo-input text-xs">
              <option value={7}>{tr('7 days (Strict minimisation)', '7 நாட்கள் (குறைந்தபட்ச சேமிப்பு)')}</option>
              <option value={30}>{tr('30 days', '30 நாட்கள்')}</option>
              <option value={90}>{tr('90 days', '90 நாட்கள்')}</option>
              <option value={365}>{tr('365 days', '365 நாட்கள்')}</option>
            </select>
          </div>
          <div className="flex flex-wrap gap-2">
            <button onClick={savePrivacy} className="velo-btn-primary text-xs">{tr('Save Privacy Preferences', 'தனியுரிமை அமைப்புகளைச் சேமி')}</button>
            <button onClick={deleteAccount} className="velo-btn-secondary text-xs text-crimson-400">
              <Trash2 className="w-4 h-4" />
              {tr('Delete Account & Data', 'கணக்கு & தரவை நீக்கு')}
            </button>
          </div>
        </div>

        <div className="velo-card p-5 space-y-3">
          <h2 className="font-display font-bold text-sm flex items-center gap-2">
            <Eye className="w-4 h-4 text-violet-400" />
            {tr('Data Access Audit History', 'தரவு அணுகல் தணிக்கை வரலாறு')}
          </h2>
          <div className="space-y-2 max-h-64 overflow-y-auto text-xs">
            {(meData?.accessHistory || []).length === 0 ? (
              <p className="text-[var(--text-muted)]">{tr('No external guardian or admin views logged yet.', 'வெளிப்புறப் பாதுகாவலர் அல்லது நிர்வாகி பார்வைகள் எதுவும் பதிவாகவில்லை.')}</p>
            ) : (
              meData.accessHistory.map((log: any) => (
                <div key={log.id} className="velo-elevated p-2.5">
                  <strong>{log.actor_name || log.actor_user_id}</strong> {tr('viewed', 'பார்த்தது')} {log.resource_type}
                  <span className="block text-[11px] text-[var(--text-muted)]">{log.purpose} • {log.created_at}</span>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

// Screen 37: Accessibility Settings
export function AccessibilitySettingsPage() {
  const { theme, setTheme, highContrast, setHighContrast, fontScale, setFontScale, speakGuidance, lang } = useApp();
  const tr = (en: string, ta: string) => (lang === 'ta' ? ta : en);
  const [saved, setSaved] = useState('');

  const persist = async (next: { theme?: 'light' | 'dark'; highContrast?: boolean; fontScale?: 'normal' | 'large' | 'xl' }) => {
    await apiRequest('/auth/preferences', { method: 'PUT', body: JSON.stringify(next) });
    setSaved(tr('Accessibility preferences saved.', 'அணுகல்தன்மை விருப்பங்கள் சேமிக்கப்பட்டன.'));
  };

  return (
    <div className="space-y-5">
      <div>
        <h1 className="font-display font-bold text-2xl">{t(lang, 'access_title')}</h1>
        <p className="text-xs text-[var(--text-muted)]">{tr('Adjust contrast, readable typography scaling, theme, and voice-assisted safety guidance.', 'மாறுபாடு, எழுத்து அளவு, வண்ணத் தீம் மற்றும் குரல் வழிகாட்டுதலை அமைக்கவும்.')}</p>
      </div>
      <SafetySubNav />

      {saved && <div className="rounded-xl bg-emerald-500/15 border border-emerald-500/30 p-3 text-xs text-emerald-300">{saved}</div>}

      <div className="max-w-xl velo-card p-6 space-y-5">
        <div className="flex items-center justify-between">
          <div className="text-xs">
            <strong className="text-sm block">{tr('Colour Theme', 'வண்ணத் தீம்')}</strong>
            <span className="text-[var(--text-muted)]">{tr('Switch between deep navy Dark Mode and clean Light Mode', 'இருள் மற்றும் ஒளி வண்ண முறைகளுக்கு இடையே மாறவும்')}</span>
          </div>
          <div className="flex gap-2">
            <button
              onClick={() => {
                setTheme('dark');
                persist({ theme: 'dark' });
              }}
              className={`px-3 py-1.5 rounded-xl text-xs font-semibold ${theme === 'dark' ? 'bg-violet-600 text-white' : 'bg-[var(--bg-elevated)]'}`}
            >
              {tr('Dark', 'இருள்')}
            </button>
            <button
              onClick={() => {
                setTheme('light');
                persist({ theme: 'light' });
              }}
              className={`px-3 py-1.5 rounded-xl text-xs font-semibold ${theme === 'light' ? 'bg-violet-600 text-white' : 'bg-[var(--bg-elevated)]'}`}
            >
              {tr('Light', 'ஒளி')}
            </button>
          </div>
        </div>

        <label className="velo-elevated p-4 flex items-center justify-between cursor-pointer text-xs">
          <div>
            <strong className="text-sm block">{tr('High-Contrast Mode', 'உயர் மாறுபாடு முறை')}</strong>
            <span className="text-[var(--text-muted)]">{tr('Maximise borders and text contrast for outdoor readability', 'வெளிப்புறத் தெளிவிற்கு உயர் எழுத்து மாறுபாடு')}</span>
          </div>
          <input
            type="checkbox"
            checked={highContrast}
            onChange={(e) => {
              setHighContrast(e.target.checked);
              persist({ highContrast: e.target.checked });
            }}
          />
        </label>

        <div className="space-y-2">
          <strong className="text-sm block">{tr('Text Size Scaling', 'எழுத்து அளவு')}</strong>
          <div className="grid grid-cols-3 gap-2">
            {([
              { id: 'normal', en: 'Normal', ta: 'சாதாரணம்' },
              { id: 'large', en: 'Large', ta: 'பெரியது' },
              { id: 'xl', en: 'XL', ta: 'மிகப் பெரியது' },
            ] as const).map((s) => (
              <button
                key={s.id}
                onClick={() => {
                  setFontScale(s.id);
                  persist({ fontScale: s.id });
                }}
                className={`py-2 rounded-xl text-xs font-semibold ${fontScale === s.id ? 'bg-violet-600 text-white' : 'bg-[var(--bg-elevated)]'}`}
              >
                {tr(s.en, s.ta)}
              </button>
            ))}
          </div>
        </div>

        <button
          onClick={() =>
            speakGuidance(
              lang === 'ta'
                ? 'வேலோ குரல் உதவி செயலில் உள்ளது. அவசர உதவிக்கு எப்போதும் SOS பொத்தானை அழுத்தவும்.'
                : 'VELO voice assistance active. Tap the SOS button anytime for emergency coordination.'
            )
          }
          className="velo-btn-secondary w-full text-xs"
        >
          <Volume2 className="w-4 h-4 text-violet-400" />
          {tr('Test Voice-Assisted Safety Prompt', 'குரல் வழிப் பாதுகாப்பு அறிவிப்பைச் சோதி')}
        </button>
      </div>
    </div>
  );
}

// Screen 38: Language Settings
export function LanguageSettingsPage() {
  const { lang, setLang, refreshSession } = useApp();
  const tr = (en: string, ta: string) => (lang === 'ta' ? ta : en);
  const [saved, setSaved] = useState('');

  const chooseLang = async (next: 'en' | 'ta') => {
    setLang(next);
    await apiRequest('/auth/profile', { method: 'PUT', body: JSON.stringify({ preferredLanguage: next }) });
    await refreshSession();
    setSaved(next === 'ta' ? 'மொழி தமிழ் என மாற்றப்பட்டது.' : 'Language updated to English.');
  };

  return (
    <div className="space-y-5">
      <div>
        <h1 className="font-display font-bold text-2xl">{t(lang, 'lang_title')}</h1>
        <p className="text-xs text-[var(--text-muted)]">{t(lang, 'lang_sub')}</p>
      </div>
      <SafetySubNav />

      {saved && <div className="rounded-xl bg-emerald-500/15 border border-emerald-500/30 p-3 text-xs text-emerald-300">{saved}</div>}

      <div className="max-w-lg velo-card p-6 space-y-4">
        <div className="grid grid-cols-2 gap-3">
          <button
            onClick={() => chooseLang('en')}
            className={`p-4 rounded-2xl border text-left transition ${lang === 'en' ? 'border-violet-500 bg-violet-500/15' : 'border-[var(--border-subtle)] bg-[var(--bg-elevated)]'}`}
          >
            <Globe className="w-5 h-5 text-violet-400 mb-2" />
            <strong className="block text-sm">English</strong>
            <span className="text-xs text-[var(--text-muted)]">Full UI &amp; reporting</span>
          </button>
          <button
            onClick={() => chooseLang('ta')}
            className={`p-4 rounded-2xl border text-left transition ${lang === 'ta' ? 'border-violet-500 bg-violet-500/15' : 'border-[var(--border-subtle)] bg-[var(--bg-elevated)]'}`}
          >
            <Globe className="w-5 h-5 text-violet-400 mb-2" />
            <strong className="block text-sm">தமிழ் (Tamil)</strong>
            <span className="text-xs text-[var(--text-muted)]">தமிழ் இடைமுகம் &amp; புகார்கள்</span>
          </button>
        </div>
        <p className="text-xs text-[var(--text-muted)]">
          {tr('Architecture note: Additional locales (Hindi, Telugu, Kannada, Malayalam) can be registered by extending the translation table in i18n/translations.ts.', 'கட்டமைப்புக் குறிப்பு: கூடுதல் இந்திய மொழிகளை i18n/translations.ts அட்டவணையில் சேர்ப்பதன் மூலம் விரிவுபடுத்தலாம்.')}
        </p>
      </div>
    </div>
  );
}

// Screen 39: User Profile & Settings
export function UserProfilePage() {
  const { user, refreshSession, lang } = useApp();
  const tr = (en: string, ta: string) => (lang === 'ta' ? ta : en);
  const [fullName, setFullName] = useState(user?.fullName || '');
  const [phone, setPhone] = useState(user?.phone || '');
  const [city, setCity] = useState(user?.city || 'Chennai');
  const [safeArrivalPin, setSafeArrivalPin] = useState(user?.safeArrivalPin || '2580');
  const [bloodGroup, setBloodGroup] = useState(user?.bloodGroup || '');
  const [medicalNotes, setMedicalNotes] = useState(user?.medicalNotes || '');
  const [saved, setSaved] = useState('');

  const saveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    await apiRequest('/auth/profile', {
      method: 'PUT',
      body: JSON.stringify({ fullName, phone, city, safeArrivalPin, bloodGroup, medicalNotes }),
    });
    await refreshSession();
    setSaved(tr('Profile & Safe Arrival PIN updated.', 'சுயவிவரம் & பாதுகாப்பான வருகை PIN புதுப்பிக்கப்பட்டது.'));
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="font-display font-bold text-2xl">{t(lang, 'profile_title')}</h1>
          <p className="text-xs text-[var(--text-muted)]">{t(lang, 'profile_sub')}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link to="/app/safety-centre/accessibility" className="velo-btn-secondary text-xs">
            <Accessibility className="w-4 h-4" />
            {tr('Accessibility', 'அணுகல்தன்மை')}
          </Link>
          <Link to="/app/safety-centre/language" className="velo-btn-secondary text-xs">
            <Globe className="w-4 h-4" />
            {tr('Language', 'மொழி')}
          </Link>
          <Link to="/app/safety-centre/privacy" className="velo-btn-secondary text-xs">
            <Shield className="w-4 h-4" />
            {tr('Privacy', 'தனியுரிமை')}
          </Link>
          <Link to="/app/transparency" className="velo-btn-secondary text-xs">
            {tr('Integration Audit', 'ஒருங்கிணைப்புத் தணிக்கை')}
          </Link>
        </div>
      </div>

      {saved && <div className="rounded-xl bg-emerald-500/15 border border-emerald-500/30 p-3 text-xs text-emerald-300">{saved}</div>}

      <form onSubmit={saveProfile} className="max-w-xl velo-card p-6 space-y-4">
        <div className="flex items-center gap-3 pb-3 border-b border-[var(--border-subtle)]">
          <div className="w-12 h-12 rounded-2xl bg-violet-600/20 text-violet-300 flex items-center justify-center">
            <User className="w-6 h-6" />
          </div>
          <div>
            <strong className="block text-base">{user?.fullName}</strong>
            <span className="text-xs text-[var(--text-muted)]">{user?.email} • {tr('Role', 'பங்கு')}: {user?.role}</span>
          </div>
        </div>

        <div className="grid sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-semibold mb-1">{tr('Full Name', 'முழுப் பெயர்')}</label>
            <input value={fullName} onChange={(e) => setFullName(e.target.value)} className="velo-input" />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">{tr('Phone', 'தொலைபேசி')}</label>
            <input value={phone} onChange={(e) => setPhone(e.target.value)} className="velo-input" />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">{tr('City', 'நகரம்')}</label>
            <input value={city} onChange={(e) => setCity(e.target.value)} className="velo-input" />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">{tr('Safe Arrival PIN (4 digits)', 'பாதுகாப்பான வருகை PIN (4 இலக்கங்கள்)')}</label>
            <input value={safeArrivalPin} onChange={(e) => setSafeArrivalPin(e.target.value)} maxLength={4} pattern="\d{4}" className="velo-input font-mono" />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">{tr('Blood Group (Emergency Card)', 'இரத்த வகை (அவசர அட்டை)')}</label>
            <input value={bloodGroup} onChange={(e) => setBloodGroup(e.target.value)} className="velo-input" />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">{tr('Medical Notes (Optional)', 'மருத்துவக் குறிப்புகள் (விருப்பம்)')}</label>
            <input value={medicalNotes} onChange={(e) => setMedicalNotes(e.target.value)} className="velo-input" />
          </div>
        </div>

        <button type="submit" className="velo-btn-primary">{t(lang, 'save_profile')}</button>
      </form>
    </div>
  );
}
