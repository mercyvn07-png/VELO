import {
  AlertOctagon,
  CheckCircle2,
  Eye,
  Lock,
  PauseCircle,
  PlayCircle,
  ShieldCheck,
  Trash2,
  UserPlus,
  Users,
  XCircle,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, NavLink, useNavigate, useParams } from 'react-router-dom';
import { MapPanel } from '../components/MapPanel';
import { DemoDisclaimerBanner, EmptyState, RiskStatusBadge } from '../components/StatusBadges';
import { useApp } from '../context/AppContext';
import { t, tEnum } from '../i18n/translations';
import { apiRequest } from '../lib/api';

function SafeCircleSubNav() {
  const { lang } = useApp();
  const tabs = [
    { to: '/app/safecircle', label: t(lang, 'sc_tab_1'), end: true },
    { to: '/app/safecircle/add', label: t(lang, 'sc_tab_2') },
    { to: '/app/safecircle/invitations', label: t(lang, 'sc_tab_3') },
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

// Screen 20: SafeCircle Guardian Management
export function SafeCircleManagePage() {
  const { lang } = useApp();
  const tr = (en: string, ta: string) => (lang === 'ta' ? ta : en);
  const [guardians, setGuardians] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  const load = () => {
    apiRequest<{ guardians: any[] }>('/safecircle/guardians')
      .then((res) => setGuardians(res.guardians || []))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    load();
  }, []);

  const updatePerm = async (guardianId: string, body: Record<string, unknown>) => {
    await apiRequest(`/safecircle/guardians/${guardianId}/permissions`, {
      method: 'PUT',
      body: JSON.stringify(body),
    });
    load();
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="font-display font-bold text-2xl">{t(lang, 'sc_title')}</h1>
          <p className="text-xs text-[var(--text-muted)]">{t(lang, 'sc_sub')}</p>
        </div>
        <Link to="/app/safecircle/add" className="velo-btn-primary text-xs">
          <UserPlus className="w-4 h-4" />
          {t(lang, 'sc_add_btn')}
        </Link>
      </div>
      <SafeCircleSubNav />

      {loading ? (
        <div className="velo-card p-6 text-xs text-[var(--text-muted)]">{tr('Loading SafeCircle...', 'SafeCircle ஏற்றப்படுகிறது...')}</div>
      ) : guardians.length === 0 ? (
        <EmptyState
          title={tr('No Guardians Linked Yet', 'பாதுகாவலர்கள் யாரும் இணைக்கப்படவில்லை')}
          description={tr('Invite a trusted parent, partner, or friend. They can never view your location unless they accept and you explicitly enable sharing.', 'நம்பிக்கையான பெற்றோர், துணை அல்லது நண்பரை அழைக்கவும். அவர்கள் ஏற்று நீங்கள் அனுமதித்தால் மட்டுமே உங்கள் இருப்பிடத்தைப் பார்க்க முடியும்.')}
          action={<Link to="/app/safecircle/add" className="velo-btn-primary text-xs">{tr('Invite First Guardian', 'முதல் பாதுகாவலரை அழை')}</Link>}
        />
      ) : (
        <div className="grid md:grid-cols-2 gap-4">
          {guardians.map((g) => (
            <div key={g.id} className="velo-card p-5 space-y-4">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="font-display font-bold text-base">{g.guardian_name}</h3>
                    <span className="rounded-full bg-violet-500/15 text-violet-300 px-2.5 py-0.5 text-[10px] font-bold uppercase">
                      {tEnum(lang, g.tier)}
                    </span>
                  </div>
                  <p className="text-xs text-[var(--text-muted)]">
                    {g.relationship} • {g.guardian_phone}
                  </p>
                  <p className="text-[11px] text-[var(--text-muted)] mt-1">
                    {tr('Last viewed', 'கடைசியாகப் பார்த்தது')}: {g.last_viewed_at || tr('Not viewed yet', 'இன்னும் பார்க்கவில்லை')}
                  </p>
                </div>
                <span
                  className={`rounded-full px-2.5 py-1 text-[10px] font-bold uppercase ${
                    g.status === 'active' && g.sharing_active ? 'bg-emerald-500/15 text-emerald-300' : 'bg-amber-500/15 text-amber-300'
                  }`}
                >
                  {g.status === 'paused' ? tr('Paused', 'இடைநிறுத்தப்பட்டது') : g.sharing_active ? tr('Sharing Active', 'பகிர்வு செயலில்') : tr('Sharing Off', 'பகிர்வு முடக்கப்பட்டது')}
                </span>
              </div>

              <div className="grid grid-cols-2 gap-2 text-xs">
                {[
                  { key: 'canViewLiveLocation', val: g.can_view_live_location, label: tr('Live Location', 'நேரலை இருப்பிடம்') },
                  { key: 'canViewDriverVehicle', val: g.can_view_driver_vehicle, label: tr('Driver & Plate', 'ஓட்டுநர் & வாகன எண்') },
                  { key: 'canViewTimeline', val: g.can_view_timeline, label: tr('Event Timeline', 'நிகழ்வு வரிசை') },
                ].map((perm) => (
                  <label key={perm.key} className="velo-elevated p-2.5 flex items-center justify-between cursor-pointer">
                    <span>{perm.label}</span>
                    <input
                      type="checkbox"
                      checked={Boolean(perm.val)}
                      onChange={(e) => updatePerm(g.id, { [perm.key]: e.target.checked })}
                    />
                  </label>
                ))}
              </div>

              <div className="flex flex-wrap gap-2 pt-2 border-t border-[var(--border-subtle)]">
                <button
                  onClick={() => updatePerm(g.id, { isActive: !g.sharing_active, status: 'active' })}
                  className="velo-btn-secondary text-xs flex-1"
                >
                  {g.sharing_active ? <PauseCircle className="w-4 h-4 text-amber-400" /> : <PlayCircle className="w-4 h-4 text-emerald-400" />}
                  {g.sharing_active ? t(lang, 'sc_pause') : t(lang, 'sc_enable')}
                </button>
                <button
                  onClick={() => updatePerm(g.id, { status: 'revoked' })}
                  className="velo-btn-secondary text-xs text-crimson-400"
                >
                  <Trash2 className="w-4 h-4" />
                  {t(lang, 'sc_revoke')}
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

// Screen 21: Add Guardian
export function AddGuardianPage() {
  const { lang } = useApp();
  const tr = (en: string, ta: string) => (lang === 'ta' ? ta : en);
  const navigate = useNavigate();
  const [inviteeName, setInviteeName] = useState('');
  const [inviteePhone, setInviteePhone] = useState('+91');
  const [inviteeEmail, setInviteeEmail] = useState('');
  const [relationship, setRelationship] = useState('Mother');
  const [tier, setTier] = useState<'primary' | 'secondary'>('primary');
  const [result, setResult] = useState<any | null>(null);
  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    try {
      const res = await apiRequest('/safecircle/invitations', {
        method: 'POST',
        body: JSON.stringify({ inviteeName, inviteePhone, inviteeEmail, relationship, tier }),
      });
      setResult(res);
    } catch (err: any) {
      setError(err.message);
    }
  };

  return (
    <div className="space-y-5">
      <div>
        <h1 className="font-display font-bold text-2xl">{t(lang, 'sc_add_title')}</h1>
        <p className="text-xs text-[var(--text-muted)]">{tr('Send a SafeCircle invitation. Guardians cannot track you silently or without explicit consent.', 'SafeCircle அழைப்பை அனுப்பவும். உங்கள் வெளிப்படையான ஒப்புதல் இல்லாமல் பாதுகாவலர்கள் கண்காணிக்க முடியாது.')}</p>
      </div>
      <SafeCircleSubNav />

      {error && <div className="rounded-xl bg-crimson-500/15 border border-crimson-500/30 p-3 text-xs text-crimson-300">{error}</div>}

      {result ? (
        <div className="max-w-md velo-card p-6 space-y-3">
          <CheckCircle2 className="w-8 h-8 text-emerald-400" />
          <h2 className="font-display font-bold text-lg">{tr('Invitation Sent', 'அழைப்பு அனுப்பப்பட்டது')}</h2>
          <p className="text-xs text-[var(--text-muted)]">{result.message}</p>
          <div className="velo-elevated p-3 text-xs">
            {tr('Invite Code', 'அழைப்புக் குறியீடு')}: <strong className="font-mono text-violet-300">{result.inviteCode}</strong>
          </div>
          <button onClick={() => navigate('/app/safecircle/invitations')} className="velo-btn-primary text-xs w-full">
            {tr('View Invitation Status', 'அழைப்பு நிலையைப் பார்')}
          </button>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="max-w-lg velo-card p-6 space-y-4">
          <div>
            <label className="block text-xs font-semibold mb-1">{tr('Guardian Name', 'பாதுகாவலர் பெயர்')}</label>
            <input required value={inviteeName} onChange={(e) => setInviteeName(e.target.value)} className="velo-input" placeholder={tr('e.g. Meera Krishnan', 'எ.கா. மீரா கிருஷ்ணன்')} />
          </div>
          <div className="grid sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold mb-1">{tr('Phone Number', 'தொலைபேசி எண்')}</label>
              <input required value={inviteePhone} onChange={(e) => setInviteePhone(e.target.value)} className="velo-input" />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">{tr('Email (if registered)', 'மின்னஞ்சல் (பதிவு செய்திருந்தால்)')}</label>
              <input type="email" value={inviteeEmail} onChange={(e) => setInviteeEmail(e.target.value)} className="velo-input" placeholder="meera@velo.demo" />
            </div>
          </div>
          <div className="grid sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold mb-1">{tr('Relationship', 'உறவு')}</label>
              <input required value={relationship} onChange={(e) => setRelationship(e.target.value)} className="velo-input" />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">{tr('Escalation Tier', 'அவசர நிலை வரிசை')}</label>
              <select value={tier} onChange={(e) => setTier(e.target.value as any)} className="velo-input">
                <option value="primary">{tr('Primary Guardian (Notified first)', 'முதன்மைப் பாதுகாவலர் (முதலில் அறிவிப்பு)')}</option>
                <option value="secondary">{tr('Secondary Guardian (Cascade backup)', 'இரண்டாம் நிலைப் பாதுகாவலர்')}</option>
              </select>
            </div>
          </div>
          <button type="submit" className="velo-btn-primary w-full">
            <UserPlus className="w-4 h-4" />
            {tr('Send Guardian Invitation', 'பாதுகாவலர் அழைப்பை அனுப்பு')}
          </button>
        </form>
      )}
    </div>
  );
}

// Screen 22: Guardian Invitation Status
export function GuardianInvitationsPage() {
  const { lang } = useApp();
  const tr = (en: string, ta: string) => (lang === 'ta' ? ta : en);
  const [invitations, setInvitations] = useState<any[]>([]);

  const load = () => {
    apiRequest<{ invitations: any[] }>('/safecircle/guardians').then((res) => setInvitations(res.invitations || []));
  };

  useEffect(() => {
    load();
  }, []);

  const respond = async (id: string, action: 'revoke' | 'accept' | 'reject') => {
    await apiRequest(`/safecircle/invitations/${id}/respond`, { method: 'POST', body: JSON.stringify({ action }) });
    load();
  };

  return (
    <div className="space-y-5">
      <div>
        <h1 className="font-display font-bold text-2xl">{t(lang, 'sc_inv_title')}</h1>
        <p className="text-xs text-[var(--text-muted)]">{tr('Track pending, accepted, rejected, or revoked SafeCircle invitations.', 'நிலுவையில் உள்ள, ஏற்கப்பட்ட, நிராகரிக்கப்பட்ட அல்லது ரத்து செய்யப்பட்ட அழைப்புகளைக் கண்காணிக்கவும்.')}</p>
      </div>
      <SafeCircleSubNav />

      <div className="space-y-3">
        {invitations.map((inv) => (
          <div key={inv.id} className="velo-card p-4 flex flex-wrap items-center justify-between gap-3">
            <div className="text-xs space-y-1">
              <div className="flex items-center gap-2">
                <strong className="text-sm">{inv.invitee_name}</strong>
                <span className="font-mono text-violet-300">{inv.invite_code}</span>
              </div>
              <p className="text-[var(--text-muted)]">{inv.relationship} • {inv.invitee_phone} • {tr('Tier', 'நிலை')}: {tEnum(lang, inv.tier)}</p>
            </div>
            <div className="flex items-center gap-2">
              <span className="rounded-full bg-[var(--bg-elevated)] px-3 py-1 text-xs font-bold uppercase">{tEnum(lang, inv.status)}</span>
              {inv.status === 'pending' && (
                <button onClick={() => respond(inv.id, 'revoke')} className="velo-btn-secondary text-xs text-crimson-400">
                  <XCircle className="w-4 h-4" />
                  {t(lang, 'sc_revoke')}
                </button>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

// Screen 23: Separate Guardian Dashboard (Role-gated)
export function GuardianDashboardPage() {
  const { lang } = useApp();
  const tr = (en: string, ta: string) => (lang === 'ta' ? ta : en);
  const [data, setData] = useState<any | null>(null);
  const [error, setError] = useState('');

  const load = () => {
    apiRequest('/safecircle/guardian/dashboard')
      .then(setData)
      .catch((err) => setError(err.message));
  };

  useEffect(() => {
    load();
  }, []);

  const respondInvite = async (id: string, action: 'accept' | 'reject') => {
    await apiRequest(`/safecircle/invitations/${id}/respond`, { method: 'POST', body: JSON.stringify({ action }) });
    load();
  };

  const acknowledgeSos = async (emergencyEventId: string) => {
    await apiRequest('/safecircle/guardian/acknowledge', {
      method: 'POST',
      body: JSON.stringify({ emergencyEventId, note: 'Guardian acknowledged emergency alert via Guardian Dashboard' }),
    });
    load();
  };

  if (error) return <div className="velo-card p-6 text-xs text-crimson-300">{error}</div>;
  if (!data) return <div className="velo-card p-6 text-xs text-[var(--text-muted)]">{tr('Loading Guardian Dashboard...', 'பாதுகாவலர் முகப்பு ஏற்றப்படுகிறது...')}</div>;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <span className="text-xs font-bold uppercase tracking-wider text-violet-400">{t(lang, 'gd_workspace')}</span>
          <h1 className="font-display font-bold text-2xl">{t(lang, 'gd_title')}</h1>
          <p className="text-xs text-[var(--text-muted)]">
            {t(lang, 'gd_sub')}
          </p>
        </div>
        <Lock className="w-5 h-5 text-emerald-400" />
      </div>

      <DemoDisclaimerBanner text={tr("Consent-gated view: every guardian view is recorded in the passenger's access log.", 'ஒப்புதல் அடிப்படையிலான பார்வை: பாதுகாவலர் பார்க்கும் ஒவ்வொரு முறையும் பயணியின் அணுகல் பதிவில் பதிவு செய்யப்படும்.')} />

      {data.emergencyAlerts?.length > 0 && (
        <div className="space-y-3">
          {data.emergencyAlerts.map((em: any) => (
            <div key={em.id} className="rounded-2xl border border-crimson-500/50 bg-crimson-600/15 p-4 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-start gap-3">
                <AlertOctagon className="w-6 h-6 text-crimson-400 animate-pulse shrink-0" />
                <div className="text-xs">
                  <p className="font-bold text-crimson-300 text-sm">{tr('SOS Active', 'SOS செயலில்')}: {em.passenger_name}</p>
                  <p className="text-[var(--text-muted)]">{tr('Last location', 'கடைசி இருப்பிடம்')}: {em.last_location_label} • {tr('Triggered', 'தொடங்கிய நேரம்')}: {em.triggered_at}</p>
                </div>
              </div>
              {em.acknowledged ? (
                <span className="rounded-full bg-emerald-500/20 text-emerald-300 px-3 py-1 text-xs font-bold">{tr('Acknowledged', 'உறுதிப்படுத்தப்பட்டது')}</span>
              ) : (
                <button onClick={() => acknowledgeSos(em.id)} className="velo-btn-sos text-xs">
                  {t(lang, 'gd_ack_sos')}
                </button>
              )}
            </div>
          ))}
        </div>
      )}

      {data.pendingInvitations?.length > 0 && (
        <div className="velo-card p-5 space-y-3">
          <h2 className="font-display font-bold text-sm">{tr('Pending Guardian Invitations', 'நிலுவையில் உள்ள அழைப்புகள்')}</h2>
          {data.pendingInvitations.map((inv: any) => (
            <div key={inv.id} className="velo-elevated p-3 flex flex-wrap items-center justify-between gap-2 text-xs">
              <span>
                <strong>{inv.passenger_name}</strong> {tr(`invited you as ${tEnum(lang, inv.tier)} guardian (${inv.relationship})`, `உங்களை ${tEnum(lang, inv.tier)} பாதுகாவலராக அழைத்துள்ளார் (${inv.relationship})`)}
              </span>
              <div className="flex gap-2">
                <button onClick={() => respondInvite(inv.id, 'accept')} className="velo-btn-primary text-xs py-1.5 px-3">{tr('Accept', 'ஏற்றுக்கொள்')}</button>
                <button onClick={() => respondInvite(inv.id, 'reject')} className="velo-btn-secondary text-xs py-1.5 px-3">{tr('Decline', 'நிராகரி')}</button>
              </div>
            </div>
          ))}
        </div>
      )}

      <div className="space-y-3">
        <h2 className="font-display font-bold text-base flex items-center gap-2">
          <Eye className="w-4 h-4 text-violet-400" />
          {tr('Authorised Live Journeys', 'அனுமதிக்கப்பட்ட நேரலைப் பயணங்கள்')} ({data.sharedJourneys?.length || 0})
        </h2>

        {data.sharedJourneys?.length === 0 ? (
          <EmptyState
            title={tr('No Shared Journeys Active Right Now', 'தற்போது பகிரப்பட்ட பயணங்கள் எதுவுமில்லை')}
            description={tr('Connected passengers have no active journeys shared with you at this moment. Guardians cannot start tracking remotely.', 'இணைக்கப்பட்ட பயணிகள் தற்போது எந்தப் பயணத்தையும் பகிரவில்லை. பாதுகாவலர்கள் தொலைவிலிருந்து கண்காணிப்பைத் தொடங்க முடியாது.')}
          />
        ) : (
          <div className="grid md:grid-cols-2 gap-4">
            {data.sharedJourneys.map((sj: any) => (
              <div key={sj.journey.id} className="velo-card p-5 space-y-3">
                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="font-display font-bold text-base">{sj.passengerName}</h3>
                    <p className="text-xs text-[var(--text-muted)]">
                      {sj.journey.origin_name} → {sj.journey.destination_name}
                    </p>
                  </div>
                  <RiskStatusBadge status={sj.journey.status} riskLevel={sj.journey.risk_level} />
                </div>
                <p className="text-xs text-[var(--text-muted)]">
                  {tr('Mode', 'வகை')}: {tEnum(lang, sj.journey.transport_mode)} • {sj.journey.is_simulated ? tr('Simulated Telemetry', 'மாதிரித் தரவு') : tr('Device GPS', 'சாதன GPS')}
                </p>
                <Link to={`/guardian/journey/${sj.journey.id}`} className="velo-btn-primary text-xs w-full">
                  {t(lang, 'gd_view_live')}
                </Link>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="velo-card p-5 space-y-2">
        <h2 className="font-display font-bold text-sm flex items-center gap-2">
          <Users className="w-4 h-4 text-violet-400" />
          {tr('Connected Passengers', 'இணைக்கப்பட்ட பயணிகள்')}
        </h2>
        {data.linkedPassengers?.map((lp: any) => (
          <div key={lp.id} className="velo-elevated p-3 text-xs flex justify-between">
            <span><strong>{lp.passenger_name}</strong> ({lp.passenger_city})</span>
            <span className="uppercase text-violet-300">{tEnum(lang, lp.tier)} • {tEnum(lang, lp.status)}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

// Screen 24: Guardian Live Journey View
export function GuardianLiveJourneyPage() {
  const { lang } = useApp();
  const tr = (en: string, ta: string) => (lang === 'ta' ? ta : en);
  const { journeyId } = useParams();
  const [data, setData] = useState<any | null>(null);
  const [error, setError] = useState('');
  const [acked, setAcked] = useState(false);

  useEffect(() => {
    if (journeyId) {
      apiRequest(`/safecircle/guardian/journeys/${journeyId}`)
        .then(setData)
        .catch((err) => setError(err.message));
    }
  }, [journeyId]);

  const acknowledgeAlert = async () => {
    await apiRequest('/safecircle/guardian/acknowledge', {
      method: 'POST',
      body: JSON.stringify({ journeyId, note: 'Guardian viewed and acknowledged update' }),
    });
    setAcked(true);
  };

  if (error) return <div className="velo-card p-6 text-xs text-crimson-300">{error}</div>;
  if (!data) return <div className="velo-card p-6 text-xs text-[var(--text-muted)]">{tr('Loading Authorised Live View...', 'அனுமதிக்கப்பட்ட நேரலைக் காட்சி ஏற்றப்படுகிறது...')}</div>;

  const j = data.journey;
  const locations = j.locations || [];
  const latest = locations[locations.length - 1] || { lat: j.origin_lat, lng: j.origin_lng };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="font-display font-bold text-2xl">{tr('Guardian View', 'பாதுகாவலர் பார்வை')}: {data.passenger?.full_name}</h1>
          <p className="text-xs text-[var(--text-muted)]">{j.origin_name} → {j.destination_name}</p>
        </div>
        <div className="flex gap-2">
          <RiskStatusBadge status={j.status} riskLevel={j.risk_level} />
          <button onClick={acknowledgeAlert} disabled={acked} className="velo-btn-primary text-xs">
            <ShieldCheck className="w-4 h-4" />
            {acked ? tr('Acknowledged', 'உறுதிப்படுத்தப்பட்டது') : tr('Acknowledge Alert', 'எச்சரிக்கையை உறுதிப்படுத்து')}
          </button>
        </div>
      </div>

      {latest.network_status === 'interrupted' && (
        <div className="rounded-xl border border-amber-500/40 bg-amber-500/15 p-3 text-xs text-amber-200">
          {tr('Connectivity / GPS Notice: Location sharing experienced a signal interruption. This indicates connectivity loss, not automatically an emergency.', 'இணைப்பு / GPS அறிவிப்பு: இருப்பிடப் பகிர்வில் சிக்னல் தடங்கல் ஏற்பட்டது. இது இணையத் துண்டிப்பே தவிர தானாக அவசர நிலையாகாது.')}
        </div>
      )}

      <div className="grid lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2">
          {data.permissions?.can_view_live_location ? (
            <MapPanel
              center={[latest.lat, latest.lng]}
              zoom={13}
              heightClass="h-80 md:h-[420px]"
              plannedRoute={j.route?.waypoints || []}
              actualTrack={locations}
              markers={[
                { lat: j.origin_lat, lng: j.origin_lng, label: `${tr('Origin', 'தொடக்கம்')}: ${j.origin_name}`, type: 'safe' },
                { lat: j.destination_lat, lng: j.destination_lng, label: `${tr('Destination', 'சேருமிடம்')}: ${j.destination_name}`, type: 'default' },
                { lat: latest.lat, lng: latest.lng, label: tr('Shared Position', 'பகிரப்பட்ட இடம்'), sublabel: latest.recorded_at, type: 'live' },
              ]}
            />
          ) : (
            <div className="velo-card p-8 text-xs text-[var(--text-muted)]">{tr('Passenger has disabled live location visibility for this share.', 'பயணி இந்தப் பகிர்விற்கு நேரலை இருப்பிடக் காட்சியை முடக்கியுள்ளார்.')}</div>
          )}
        </div>

        <div className="space-y-4">
          <div className="velo-card p-4 space-y-2 text-xs">
            <h2 className="font-display font-bold text-sm">{tr('Authorised Details', 'அனுமதிக்கப்பட்ட விவரங்கள்')}</h2>
            <p>{tr('Mode', 'வகை')}: <strong>{tEnum(lang, j.transport_mode)}</strong></p>
            <p>{tr('ETA', 'வருகை')}: <strong>{j.eta_iso ? new Date(j.eta_iso).toLocaleTimeString() : '--'}</strong></p>
            {data.permissions?.can_view_driver_vehicle && (
              <>
                <p>{tr('Vehicle', 'வாகனம்')}: <strong>{j.vehicle?.registration_number || j.vehicle_reg_manual || tr('Not provided', 'வழங்கப்படவில்லை')}</strong></p>
                <p>{tr('Driver', 'ஓட்டுநர்')}: <strong>{j.driver?.full_name || j.driver_name_manual || tr('Not provided', 'வழங்கப்படவில்லை')}</strong></p>
              </>
            )}
          </div>

          {data.permissions?.can_view_timeline && (
            <div className="velo-card p-4 space-y-2">
              <h2 className="font-display font-bold text-sm">{tr('Shared Event Timeline', 'பகிரப்பட்ட நிகழ்வு வரிசை')}</h2>
              <div className="space-y-2 max-h-60 overflow-y-auto">
                {(j.events || []).map((ev: any) => (
                  <div key={ev.id} className="velo-elevated p-2.5 text-xs">
                    <strong className="block">{ev.title}</strong>
                    <span className="text-[var(--text-muted)]">{ev.description}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
