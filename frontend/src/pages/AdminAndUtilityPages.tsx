import {
  Activity,
  Bell,
  CheckCheck,
  FileCheck2,
  FlaskConical,
  Scale,
  ShieldCheck,
  Users,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { NavLink } from 'react-router-dom';
import { DemoDisclaimerBanner } from '../components/StatusBadges';
import { useApp } from '../context/AppContext';
import { t, tEnum } from '../i18n/translations';
import { apiRequest } from '../lib/api';

function AdminSubNav() {
  const { lang } = useApp();
  const tr = (en: string, ta: string) => (lang === 'ta' ? ta : en);
  const tabs = [
    { to: '/admin', label: tr('1. Admin Overview & Logs', '1. நிர்வாகப் பார்வை & பதிவுகள்'), end: true },
    { to: '/admin/moderation', label: tr('2. Report Moderation Queue', '2. புகார் மதிப்பாய்வு வரிசை') },
    { to: '/admin/appeals', label: tr('3. Driver Appeal Review', '3. ஓட்டுநர் மேல்முறையீடு') },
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

// Screen 40: Administrator Dashboard
export function AdminDashboardPage() {
  const { lang } = useApp();
  const tr = (en: string, ta: string) => (lang === 'ta' ? ta : en);
  const [overview, setOverview] = useState<any | null>(null);
  const [users, setUsers] = useState<any[]>([]);
  const [logs, setLogs] = useState<any | null>(null);
  const [error, setError] = useState('');

  const load = () => {
    Promise.all([apiRequest('/admin/overview'), apiRequest('/admin/users'), apiRequest('/admin/logs')])
      .then(([ov, us, lg]) => {
        setOverview(ov);
        setUsers(us.users || []);
        setLogs(lg);
      })
      .catch((err) => setError(err.message));
  };

  useEffect(() => {
    load();
  }, []);

  const toggleUserStatus = async (id: string, curr: string) => {
    await apiRequest(`/admin/users/${id}/status`, {
      method: 'PUT',
      body: JSON.stringify({ accountStatus: curr === 'active' ? 'suspended' : 'active' }),
    });
    load();
  };

  if (error) return <div className="velo-card p-6 text-xs text-crimson-300">{error}</div>;

  return (
    <div className="space-y-5">
      <div>
        <span className="text-xs font-bold uppercase tracking-wider text-violet-400">{tr('Role-Restricted Operations', 'பங்கு-வரம்பிடப்பட்ட செயல்பாடுகள்')}</span>
        <h1 className="font-display font-bold text-2xl">{t(lang, 'admin_title')}</h1>
        <p className="text-xs text-[var(--text-muted)]">{overview?.privacyPolicy}</p>
      </div>
      <AdminSubNav />

      {overview && (
        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="velo-card p-4">
            <span className="text-xs text-[var(--text-muted)]">{tr('Pending Appeals', 'நிலுவை மேல்முறையீடுகள்')}</span>
            <strong className="block text-2xl font-display text-amber-400">{overview.pendingAppealsCount}</strong>
          </div>
          <div className="velo-card p-4">
            <span className="text-xs text-[var(--text-muted)]">{tr('Duplicate Flags', 'நகல் குறியீடுகள்')}</span>
            <strong className="block text-2xl font-display text-violet-400">{overview.duplicateFlagsCount}</strong>
          </div>
          <div className="velo-card p-4">
            <span className="text-xs text-[var(--text-muted)]">{tr('Registered Accounts', 'பதிவு செய்யப்பட்ட கணக்குகள்')}</span>
            <strong className="block text-2xl font-display">{users.length}</strong>
          </div>
          <div className="velo-card p-4">
            <span className="text-xs text-[var(--text-muted)]">{tr('Emergency Records', 'அவசரப் பதிவுகள்')}</span>
            <strong className="block text-2xl font-display text-crimson-400">{logs?.emergencies?.length || 0}</strong>
          </div>
        </div>
      )}

      <div className="grid lg:grid-cols-2 gap-6">
        <div className="velo-card p-5 space-y-3">
          <h2 className="font-display font-bold text-sm flex items-center gap-2">
            <Activity className="w-4 h-4 text-violet-400" />
            {tr('Integration & Adapter Health', 'ஒருங்கிணைப்பு & அடாப்டர் நிலை')}
          </h2>
          {overview?.integrationStatus &&
            Object.entries(overview.integrationStatus).map(([k, v]: [string, any]) => (
              <div key={k} className="velo-elevated p-3 text-xs flex justify-between items-center gap-2">
                <span className="font-semibold capitalize">{k.replace(/([A-Z])/g, ' $1')}</span>
                <span className="text-right text-[var(--text-muted)]">{v.label}</span>
              </div>
            ))}
        </div>

        <div className="velo-card p-5 space-y-3">
          <h2 className="font-display font-bold text-sm flex items-center gap-2">
            <Users className="w-4 h-4 text-violet-400" />
            {tr('User & Guardian Account Status', 'பயனர் & பாதுகாவலர் கணக்கு நிலை')}
          </h2>
          <div className="space-y-2 max-h-72 overflow-y-auto">
            {users.map((u) => (
              <div key={u.id} className="velo-elevated p-3 text-xs flex items-center justify-between gap-2">
                <div>
                  <strong>{u.full_name || u.email}</strong>
                  <span className="block text-[var(--text-muted)]">{u.email} • {u.role}</span>
                </div>
                <button onClick={() => toggleUserStatus(u.id, u.account_status)} className="velo-btn-secondary text-[11px] py-1 px-2.5">
                  {u.account_status}
                </button>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="velo-card p-5 space-y-3">
        <h2 className="font-display font-bold text-sm flex items-center gap-2">
          <ShieldCheck className="w-4 h-4 text-emerald-400" />
          {tr('Administrative Audit Trail', 'நிர்வாகத் தணிக்கை வரிசை')}
        </h2>
        <div className="space-y-2 max-h-60 overflow-y-auto text-xs">
          {(logs?.auditLogs || []).map((a: any) => (
            <div key={a.id} className="velo-elevated p-2.5 flex justify-between gap-2">
              <span><strong>{a.action}</strong> ({a.actor_role}) → {a.target_type}</span>
              <span className="text-[var(--text-muted)]">{a.created_at}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

// Screen 41: Report Moderation Screen
export function ReportModerationPage() {
  const { lang } = useApp();
  const tr = (en: string, ta: string) => (lang === 'ta' ? ta : en);
  const [data, setData] = useState<any | null>(null);
  const [rationaleMap, setRationaleMap] = useState<Record<string, string>>({});
  const [msg, setMsg] = useState('');

  const load = () => {
    apiRequest('/admin/moderation/reports').then(setData).catch(() => {});
  };

  useEffect(() => {
    load();
  }, []);

  const reviewReport = async (id: string, decision: string) => {
    const rationale = rationaleMap[id] || `Moderator marked report as ${decision} after review.`;
    await apiRequest(`/admin/moderation/reports/${id}/review`, {
      method: 'POST',
      body: JSON.stringify({ decision, rationale }),
    });
    setMsg(tr(`Report updated to ${tEnum(lang, decision)}.`, `புகார் ${tEnum(lang, decision)} நிலைக்கு மாற்றப்பட்டது.`));
    load();
  };

  return (
    <div className="space-y-5">
      <div>
        <h1 className="font-display font-bold text-2xl">{t(lang, 'admin_mod_title')}</h1>
        <p className="text-xs text-[var(--text-muted)]">{tr('Aggregated community insights update only when reports are corroborated through moderation.', 'மதிப்பாய்வு மூலம் உறுதிப்படுத்தப்பட்ட பின்னரே சமூகப் பாதுகாப்புப் புள்ளிகள் புதுப்பிக்கப்படும்.')}</p>
      </div>
      <AdminSubNav />

      {msg && <div className="rounded-xl bg-emerald-500/15 border border-emerald-500/30 p-3 text-xs text-emerald-300">{msg}</div>}

      {data?.duplicates?.length > 0 && (
        <div className="velo-card p-4 space-y-2">
          <h2 className="font-display font-bold text-sm text-amber-300">{tr('Rule-Based Duplicate Flags', 'விதி அடிப்படையிலான நகல் குறியீடுகள்')}</h2>
          {data.duplicates.map((d: any) => (
            <div key={d.id} className="velo-elevated p-3 text-xs">
              <strong>{d.report_code}</strong> {tr('matches', 'பொருந்துகிறது')} <strong>{d.matched_code}</strong> ({Math.round(d.similarity_score * 100)}% {tr('similarity', 'ஒற்றுமை')}) — {d.reason}
            </div>
          ))}
        </div>
      )}

      <div className="space-y-3">
        {(data?.reports || []).map((r: any) => (
          <div key={r.id} className="velo-card p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="text-xs">
                <strong className="font-mono text-violet-300 mr-2">{r.tracking_code}</strong>
                <span className="font-bold capitalize">{r.category.replace(/_/g, ' ')}</span>
                <span className="text-[var(--text-muted)] ml-2">• {r.location_name}</span>
              </div>
              <span className="rounded-full bg-[var(--bg-elevated)] px-3 py-1 text-xs font-bold uppercase">
                {tEnum(lang, r.status)}
              </span>
            </div>
            <p className="text-xs text-[var(--text-muted)]">{r.description}</p>
            <div className="flex flex-wrap gap-2">
              <input
                value={rationaleMap[r.id] || ''}
                onChange={(e) => setRationaleMap({ ...rationaleMap, [r.id]: e.target.value })}
                placeholder={tr('Moderator rationale...', 'மதிப்பாய்வாளர் காரணம்...')}
                className="velo-input flex-1 min-w-[200px] text-xs"
              />
              <button onClick={() => reviewReport(r.id, 'corroborated')} className="velo-btn-primary text-xs py-2">
                <FileCheck2 className="w-4 h-4" />
                {tr('Corroborate', 'உறுதிப்படுத்து')}
              </button>
              <button onClick={() => reviewReport(r.id, 'info_requested')} className="velo-btn-secondary text-xs py-2">{tr('Request Info', 'தகவல் கோரு')}</button>
              <button onClick={() => reviewReport(r.id, 'rejected')} className="velo-btn-secondary text-xs py-2 text-crimson-400">{tr('Reject', 'நிராகரி')}</button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

// Screen 42: Driver Appeal Review Screen
export function DriverAppealReviewPage() {
  const { lang } = useApp();
  const tr = (en: string, ta: string) => (lang === 'ta' ? ta : en);
  const [appeals, setAppeals] = useState<any[]>([]);
  const [notes, setNotes] = useState<Record<string, string>>({});

  const load = () => {
    apiRequest<{ appeals: any[] }>('/admin/appeals').then((r) => setAppeals(r.appeals || [])).catch(() => {});
  };

  useEffect(() => {
    load();
  }, []);

  const decide = async (id: string, status: 'upheld' | 'rejected') => {
    await apiRequest(`/admin/appeals/${id}/decide`, {
      method: 'POST',
      body: JSON.stringify({ status, reviewerNotes: notes[id] || `Appeal ${status} by moderator.` }),
    });
    load();
  };

  return (
    <div className="space-y-5">
      <div>
        <h1 className="font-display font-bold text-2xl">{t(lang, 'admin_appeal_title')}</h1>
        <p className="text-xs text-[var(--text-muted)]">{tr('Fair dispute resolution workflow for drivers and participating transport providers.', 'ஓட்டுநர்கள் மற்றும் போக்குவரத்து சேவையாளர்களுக்கான நியாயமான மேல்முறையீட்டுத் தீர்வு.')}</p>
      </div>
      <AdminSubNav />

      <div className="space-y-3">
        {appeals.map((a) => (
          <div key={a.id} className="velo-card p-5 space-y-3 text-xs">
            <div className="flex justify-between items-center">
              <div>
                <strong className="text-sm">{a.driver_name} ({a.driver_code})</strong>
                <span className="block text-[var(--text-muted)]">{tr('Submitted by', 'சமர்ப்பித்தவர்')}: {a.submitted_by}</span>
              </div>
              <span className="rounded-full bg-amber-500/20 text-amber-300 px-3 py-1 font-bold uppercase">{tEnum(lang, a.status)}</span>
            </div>
            <p>{a.appeal_reason}</p>
            {a.supporting_details && <p className="text-[var(--text-muted)]">{tr('Evidence ref', 'ஆதாரக் குறிப்பு')}: {a.supporting_details}</p>}
            {a.status === 'pending' && (
              <div className="flex flex-wrap gap-2 pt-2">
                <input
                  value={notes[a.id] || ''}
                  onChange={(e) => setNotes({ ...notes, [a.id]: e.target.value })}
                  placeholder={tr('Reviewer notes...', 'மதிப்பாய்வாளர் குறிப்புகள்...')}
                  className="velo-input flex-1 text-xs"
                />
                <button onClick={() => decide(a.id, 'upheld')} className="velo-btn-primary text-xs">
                  <Scale className="w-4 h-4" />
                  {tr('Uphold Appeal', 'மேல்முறையீட்டை ஏற்றுக்கொள்')}
                </button>
                <button onClick={() => decide(a.id, 'rejected')} className="velo-btn-secondary text-xs text-crimson-400">{tr('Reject Appeal', 'மேல்முறையீட்டை நிராகரி')}</button>
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

// Screen 43: Notifications Centre
export function NotificationsCentrePage() {
  const { refreshNotifications, lang } = useApp();
  const tr = (en: string, ta: string) => (lang === 'ta' ? ta : en);
  const [notifications, setNotifications] = useState<any[]>([]);

  const load = () => {
    apiRequest<{ notifications: any[] }>('/notifications').then((r) => setNotifications(r.notifications || []));
  };

  useEffect(() => {
    load();
  }, []);

  const markAllRead = async () => {
    await apiRequest('/notifications/read-all', { method: 'POST' });
    await refreshNotifications();
    load();
  };

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="font-display font-bold text-2xl">{t(lang, 'notif_title')}</h1>
          <p className="text-xs text-[var(--text-muted)]">{tr('In-app alerts and simulated Email/SMS/Push dispatch logs.', 'ஆப்-உள் எச்சரிக்கைகள் மற்றும் மாதிரி மின்னஞ்சல்/SMS/Push பதிவுகள்.')}</p>
        </div>
        <button onClick={markAllRead} className="velo-btn-secondary text-xs">
          <CheckCheck className="w-4 h-4 text-emerald-400" />
          {t(lang, 'notif_mark_all')}
        </button>
      </div>

      <div className="space-y-3">
        {notifications.map((n) => (
          <div key={n.id} className={`velo-card p-4 flex items-start justify-between gap-3 ${n.is_read ? 'opacity-75' : 'border-violet-500/40'}`}>
            <div className="flex items-start gap-3">
              <Bell className="w-4 h-4 text-violet-400 mt-0.5 shrink-0" />
              <div className="text-xs space-y-1">
                <strong className="text-sm block">{n.title}</strong>
                <p className="text-[var(--text-muted)]">{n.message}</p>
                <span className="text-[10px] text-[var(--text-muted)]">{n.created_at} • {tr('Channel', 'வழி')}: {n.channel}</span>
              </div>
            </div>
            {!n.is_read && <span className="w-2.5 h-2.5 rounded-full bg-violet-500 shrink-0 mt-1" />}
          </div>
        ))}
      </div>
    </div>
  );
}

// Screen 44: Demo Simulation Control Panel
export function DemoSimulatorPage() {
  const { activeJourney, refreshJourneyAndEmergency, refreshNotifications, lang } = useApp();
  const tr = (en: string, ta: string) => (lang === 'ta' ? ta : en);
  const [log, setLog] = useState<string[]>([]);

  const runAction = async (action: string, label: string) => {
    const res = await apiRequest<any>('/demo/simulate', {
      method: 'POST',
      body: JSON.stringify({ action }),
    });
    await Promise.all([refreshJourneyAndEmergency(), refreshNotifications()]);
    setLog((prev) => [`[${new Date().toLocaleTimeString()}] ${label} -> ${res.risk?.journeyStatus || res.message || tr('Done', 'முடிந்தது')}`, ...prev]);
  };

  const triggerSosDemo = async () => {
    await apiRequest('/emergency/sos', {
      method: 'POST',
      body: JSON.stringify({ silentMode: false, lat: 13.005, lng: 80.225, locationLabel: 'Simulated SOS Location', locationIsLive: false }),
    });
    await Promise.all([refreshJourneyAndEmergency(), refreshNotifications()]);
    setLog((prev) => [`[${new Date().toLocaleTimeString()}] ${tr('SOS Emergency Triggered (Demo)', 'SOS அவசரம் தொடங்கப்பட்டது (மாதிரி)')}`, ...prev]);
  };

  return (
    <div className="space-y-5">
      <div>
        <h1 className="font-display font-bold text-2xl flex items-center gap-2">
          <FlaskConical className="w-6 h-6 text-violet-400" />
          {t(lang, 'demo_sim_title')}
        </h1>
        <p className="text-xs text-[var(--text-muted)]">
          {tr('Simulate end-to-end journey events, anomalies, guardian notifications, SOS cascade, and safe arrival without external APIs.', 'வெளிப்புற API-கள் இல்லாமல் பயண நிகழ்வுகள், அசாதாரணங்கள், பாதுகாவலர் அறிவிப்புகள் மற்றும் SOS ஆகியவற்றை உருவகப்படுத்தவும்.')}
        </p>
      </div>

      <DemoDisclaimerBanner text={tr('All triggers here generate explicitly labelled SIMULATED GPS telemetry and sample notifications for demonstration.', 'இங்கு உள்ள அனைத்து நிகழ்வுகளும் செயல்விளக்கத்திற்காக உருவாக்கப்படும் மாதிரித் தரவுகளாகும்.')} />

      <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
        <button onClick={() => runAction('start_demo', tr('Start Demo Journey', 'மாதிரிப் பயணத்தைத் தொடங்கு'))} className="velo-btn-primary text-xs py-3">{tr('1. Start Demo Journey', '1. மாதிரிப் பயணத்தைத் தொடங்கு')}</button>
        <button onClick={() => runAction('advance_route', tr('Move Along Route', 'பாதையில் நகர்'))} className="velo-btn-secondary text-xs py-3">{tr('2. Simulate Route Movement', '2. வழித்தட நகர்வை உருவகப்படுத்து')}</button>
        <button onClick={() => runAction('route_deviation', tr('Simulate Route Deviation', 'பாதை மாற்றத்தை உருவகப்படுத்து'))} className="velo-btn-secondary text-xs py-3">{tr('3. Trigger Route Deviation', '3. பாதை மாற்றத்தை இயக்கு')}</button>
        <button onClick={() => runAction('unexpected_stop', tr('Simulate Unexpected Stop', 'திடீர் நிறுத்தத்தை உருவகப்படுத்து'))} className="velo-btn-secondary text-xs py-3">{tr('4. Trigger Unexpected Stop', '4. திடீர் நிறுத்தத்தை இயக்கு')}</button>
        <button onClick={() => runAction('eta_delay', tr('Simulate ETA Delay', 'நேரத் தாமதத்தை உருவகப்படுத்து'))} className="velo-btn-secondary text-xs py-3">{tr('5. Trigger ETA Delay (+18m)', '5. வருகை தாமதத்தை இயக்கு (+18m)')}</button>
        <button onClick={() => runAction('gps_interruption', tr('Simulate GPS Drop', 'GPS துண்டிப்பை உருவகப்படுத்து'))} className="velo-btn-secondary text-xs py-3">{tr('6. Trigger GPS Interruption', '6. GPS தடங்கலை இயக்கு')}</button>
        <button onClick={triggerSosDemo} className="velo-btn-sos text-xs py-3">{tr('7. Trigger SOS Activation', '7. SOS செயலாக்கத்தைத் தூண்டு')}</button>
        <button onClick={() => runAction('safe_arrival', tr('Simulate Safe Arrival', 'பாதுகாப்பான வருகையை உருவகப்படுத்து'))} className="velo-btn-primary text-xs py-3 bg-emerald-600 hover:bg-emerald-500">{tr('8. Simulate Safe Arrival', '8. பாதுகாப்பான வருகையை இயக்கு')}</button>
        <button onClick={() => runAction('reset_demo', tr('Reset Demo Dataset', 'மாதிரித் தரவை மீட்டமை'))} className="velo-btn-secondary text-xs py-3 text-amber-300">{tr('9. Reset Demo Database', '9. மாதிரித் தரவுத்தளத்தை மீட்டமை')}</button>
      </div>

      <div className="grid lg:grid-cols-2 gap-6">
        <div className="velo-card p-5 space-y-2 text-xs">
          <h2 className="font-display font-bold text-sm">{tr('Current Active Journey State', 'தற்போதைய செயலில் உள்ள பயண நிலை')}</h2>
          {activeJourney ? (
            <>
              <p>{tr('Route', 'வழித்தடம்')}: <strong>{activeJourney.origin_name} → {activeJourney.destination_name}</strong></p>
              <p>{tr('Status', 'நிலை')}: <strong className="uppercase">{tEnum(lang, activeJourney.status)}</strong> ({tr('Risk', 'இடர்')}: {tEnum(lang, activeJourney.risk_level)})</p>
              <p>{tr('Breadcrumbs recorded', 'பதிவான புள்ளிகள்')}: <strong>{activeJourney.locations?.length || 0}</strong></p>
            </>
          ) : (
            <p className="text-[var(--text-muted)]">{tr('No active journey. Click "1. Start Demo Journey" above.', 'செயலில் உள்ள பயணம் இல்லை. மேலே உள்ள "1. மாதிரிப் பயணத்தைத் தொடங்கு" என்பதைக் கிளிக் செய்யவும்.')}</p>
          )}
        </div>

        <div className="velo-card p-5 space-y-2 text-xs">
          <h2 className="font-display font-bold text-sm">{tr('Simulation Event Output Log', 'உருவகப்படுத்துதல் நிகழ்வுப் பதிவு')}</h2>
          <div className="space-y-1.5 max-h-48 overflow-y-auto font-mono text-[11px]">
            {log.length === 0 ? (
              <p className="text-[var(--text-muted)]">{tr('Trigger any simulation event to see live API feedback.', 'நேரலை API பதிலைக் காண எந்தவொரு நிகழ்வையும் இயக்கவும்.')}</p>
            ) : (
              log.map((entry, i) => <div key={i} className="velo-elevated p-2">{entry}</div>)
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
