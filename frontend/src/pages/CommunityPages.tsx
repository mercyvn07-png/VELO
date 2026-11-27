import { AlertTriangle, FileText, MapPin, Search, ShieldCheck, Sparkles } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, NavLink, useParams, useSearchParams } from 'react-router-dom';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { MapPanel } from '../components/MapPanel';
import { DemoDisclaimerBanner } from '../components/StatusBadges';
import { COMPLAINT_TEMPLATES_TA, t, tEnum } from '../i18n/translations';
import { apiRequest, saveOfflineReportDraft } from '../lib/api';
import { useApp } from '../context/AppContext';

function CommunitySubNav() {
  const { lang } = useApp();
  const tabs = [
    { to: '/app/community', label: t(lang, 'cm_tab_1'), end: true },
    { to: '/app/community/map', label: t(lang, 'cm_tab_2') },
    { to: '/app/community/report', label: t(lang, 'cm_tab_3') },
    { to: '/app/community/my-reports', label: t(lang, 'cm_tab_4') },
    { to: '/app/community/track', label: t(lang, 'cm_tab_5') },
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

// Screen 33: Community Intelligence Dashboard
export function CommunityDashboardPage() {
  const { lang } = useApp();
  const tr = (en: string, ta: string) => (lang === 'ta' ? ta : en);
  const [data, setData] = useState<any | null>(null);

  useEffect(() => {
    apiRequest('/community/insights').then(setData).catch(() => {});
  }, []);

  const chartData = (data?.categoryCounts || []).map((c: any) => ({
    name: String(c.category).replace(/_/g, ' '),
    count: c.count,
  }));

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="font-display font-bold text-2xl">{t(lang, 'cm_title')}</h1>
          <p className="text-xs text-[var(--text-muted)]">{t(lang, 'cm_sub')}</p>
        </div>
        <Link to="/app/community/report" className="velo-btn-primary text-xs">
          {t(lang, 'cm_report_btn')}
        </Link>
      </div>
      <CommunitySubNav />
      <DemoDisclaimerBanner text={tr('Sample community reports and area clusters are labelled Demo. Raw individual submissions are never published to the public map.', 'மாதிரி சமூகப் புகார்கள் மற்றும் பகுதித் தொகுப்புகள் Demo எனக் குறிக்கப்பட்டுள்ளன. தனிப்பட்ட புகார்கள் பொது வரைபடத்தில் வெளியிடப்படாது.')} />

      <div className="grid lg:grid-cols-2 gap-6">
        <div className="velo-card p-5 space-y-3">
          <h2 className="font-display font-bold text-sm">{tr('Corroborated Categories (Privacy-Preserving)', 'உறுதிப்படுத்தப்பட்ட வகைகள் (தனியுரிமை பாதுகாப்பு)')}</h2>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.2)" />
                <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#94A3B8' }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#94A3B8' }} />
                <Tooltip />
                <Bar dataKey="count" fill="#7C3AED" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
          {data?.privacyNotice && <p className="text-[11px] text-[var(--text-muted)]">{data.privacyNotice}</p>}
        </div>

        <div className="velo-card p-5 space-y-3">
          <h2 className="font-display font-bold text-sm flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-violet-400" />
            {tr('Aggregated Corridor Clusters', 'தொகுக்கப்பட்ட வழித்தடப் பகுதிகள்')}
          </h2>
          {(data?.insights || []).map((ci: any) => (
            <div key={ci.id} className="velo-elevated p-3.5 text-xs space-y-1">
              <div className="flex justify-between font-semibold">
                <span>{ci.area_name}</span>
                <span className="rounded-full bg-violet-500/20 text-violet-300 px-2 py-0.5 text-[10px] uppercase">
                  {ci.confidence_level} {tr('confidence', 'நம்பகத்தன்மை')}
                </span>
              </div>
              <p className="text-[var(--text-muted)]">{ci.trend_summary}</p>
              <p className="text-[11px] text-emerald-300">
                {tr('Corroborated', 'உறுதிப்படுத்தப்பட்டது')}: {ci.corroborated_count} / {ci.total_reports_window} {tr('reports', 'புகார்கள்')} ({ci.time_window})
              </p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

// Screen 32: Community Safety Heatmap
export function CommunityMapPage() {
  const { lang } = useApp();
  const tr = (en: string, ta: string) => (lang === 'ta' ? ta : en);
  const [category, setCategory] = useState('all');
  const [data, setData] = useState<any | null>(null);

  useEffect(() => {
    apiRequest(`/community/insights?category=${category}`).then(setData).catch(() => {});
  }, [category]);

  const points = (data?.heatmapPoints || []).filter((p: any) => category === 'all' || p.category === category);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="font-display font-bold text-2xl">{t(lang, 'cm_map_title')}</h1>
          <p className="text-xs text-[var(--text-muted)]">{tr('Coarsened area-level aggregations protecting reporter identity and personal travel history.', 'புகார்தாரர் அடையாளம் மற்றும் பயண வரலாற்றைப் பாதுகாக்கும் பகுதித் தொகுப்புகள்.')}</p>
        </div>
        <select value={category} onChange={(e) => setCategory(e.target.value)} className="velo-input w-auto text-xs">
          <option value="all">{tr('All Categories', 'அனைத்து வகைகளும்')}</option>
          <option value="unsafe_pickup">{tr('Unsafe Pickup', 'பாதுகாப்பற்ற ஏறும் இடம்')}</option>
          <option value="overcharging">{tr('Overcharging', 'அதிக கட்டணம்')}</option>
          <option value="harassment">{tr('Harassment', 'தொல்லை')}</option>
          <option value="driver_complaint">{tr('Driver Complaint', 'ஓட்டுநர் புகார்')}</option>
        </select>
      </div>
      <CommunitySubNav />

      <MapPanel center={[13.012, 80.228]} zoom={12} heightClass="h-96 md:h-[460px]" heatmapPoints={points} />
    </div>
  );
}

// Screen 29: Multilingual Community Reporting Form (EN / TA)
export function CommunityReportFormPage() {
  const { isOnline, lang } = useApp();
  const tr = (en: string, ta: string) => (lang === 'ta' ? ta : en);
  const [searchParams] = useSearchParams();
  const [language, setLanguage] = useState<'en' | 'ta'>('en');
  const [category, setCategory] = useState(searchParams.get('category') || 'unsafe_pickup');
  const [transportMode, setTransportMode] = useState('auto');
  const [locationName, setLocationName] = useState('Guindy Industrial Estate Outer Gate');
  const [lat, setLat] = useState(13.012);
  const [lng, setLng] = useState(80.2105);
  const [incidentAt, setIncidentAt] = useState(new Date().toISOString().slice(0, 16));
  const [description, setDescription] = useState('');
  const [vehicleReg, setVehicleReg] = useState('');
  const [isAnonymous, setIsAnonymous] = useState(false);
  const [evidenceFileName, setEvidenceFileName] = useState('');
  const [result, setResult] = useState<any | null>(null);
  const [error, setError] = useState('');

  const applyTamilTemplate = () => {
    setLanguage('ta');
    setDescription(COMPLAINT_TEMPLATES_TA[category] || COMPLAINT_TEMPLATES_TA.unsafe_pickup);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    const payload = {
      category,
      transportMode,
      locationName,
      lat,
      lng,
      incidentAt: new Date(incidentAt).toISOString(),
      description,
      language,
      vehicleReg,
      isAnonymous,
      evidenceFileName: evidenceFileName || undefined,
    };

    if (!isOnline) {
      saveOfflineReportDraft(payload);
      setResult({ trackingCode: 'OFFLINE-DRAFT', message: tr('Offline mode: report draft saved locally for later submission.', 'ஆஃப்லைன் முறை: புகார் வரைவு சாதனத்தில் சேமிக்கப்பட்டது.') });
      return;
    }

    try {
      const res = await apiRequest('/community/reports', { method: 'POST', body: JSON.stringify(payload) });
      setResult(res);
    } catch (err: any) {
      setError(err.message);
    }
  };

  return (
    <div className="space-y-5">
      <div>
        <h1 className="font-display font-bold text-2xl">{t(lang, 'cm_form_title')}</h1>
        <p className="text-xs text-[var(--text-muted)]">{tr('All reports enter evidence-aware moderation and duplicate checks before updating public insights.', 'அனைத்துப் புகார்களும் பொதுத் தகவல்களைப் புதுப்பிக்கும் முன் ஆதாரப் பரிசீலனை மற்றும் நகல் சரிபார்ப்புக்கு உட்படுத்தப்படும்.')}</p>
      </div>
      <CommunitySubNav />

      {error && <div className="rounded-xl bg-crimson-500/15 border border-crimson-500/30 p-3 text-xs text-crimson-300">{error}</div>}

      {result ? (
        <div className="max-w-lg velo-card p-6 space-y-3">
          <ShieldCheck className="w-8 h-8 text-emerald-400" />
          <h2 className="font-display font-bold text-lg">{tr('Report Submitted', 'புகார் சமர்ப்பிக்கப்பட்டது')}</h2>
          <p className="text-xs text-[var(--text-muted)]">{result.message}</p>
          <div className="velo-elevated p-3 text-xs">
            {tr('Tracking Code', 'கண்காணிப்புக் குறியீடு')}: <strong className="font-mono text-violet-300">{result.trackingCode}</strong>
          </div>
          {result.duplicateFlag && (
            <div className="rounded-xl bg-amber-500/15 border border-amber-500/30 p-3 text-xs text-amber-200 flex items-start gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{tr('Duplicate check flagged similarity with an existing report for moderator verification.', 'ஏற்கனவே உள்ள புகாருடன் ஒற்றுமை கண்டறியப்பட்டதால் மதிப்பாய்வாளர் சரிபார்ப்பிற்கு அனுப்பப்பட்டது.')}</span>
            </div>
          )}
          <Link to="/app/community/my-reports" className="velo-btn-primary text-xs">{tr('View My Submitted Reports', 'எனது புகார்களைப் பார்')}</Link>
        </div>
      ) : (
        <div className="grid lg:grid-cols-2 gap-6">
          <form onSubmit={handleSubmit} className="velo-card p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex gap-2">
                <button type="button" onClick={() => setLanguage('en')} className={`px-3 py-1 rounded-lg text-xs font-semibold ${language === 'en' ? 'bg-violet-600 text-white' : 'bg-[var(--bg-elevated)]'}`}>
                  English
                </button>
                <button type="button" onClick={() => setLanguage('ta')} className={`px-3 py-1 rounded-lg text-xs font-semibold ${language === 'ta' ? 'bg-violet-600 text-white' : 'bg-[var(--bg-elevated)]'}`}>
                  தமிழ் (Tamil)
                </button>
              </div>
              <button type="button" onClick={applyTamilTemplate} className="text-xs text-violet-400 hover:underline">
                {tr('Use Tamil Guided Template', 'தமிழ் வழிகாட்டி மாதிரியைப் பயன்படுத்து')}
              </button>
            </div>

            <div className="grid sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold mb-1">{tr('Category', 'வகை')}</label>
                <select value={category} onChange={(e) => setCategory(e.target.value)} className="velo-input text-xs">
                  <option value="unsafe_pickup">{tr('Unsafe Pickup Location', 'பாதுகாப்பற்ற ஏறும் இடம்')}</option>
                  <option value="unsafe_dropoff">{tr('Unsafe Drop-off Location', 'பாதுகாப்பற்ற இறங்கும் இடம்')}</option>
                  <option value="overcharging">{tr('Overcharging / Fare Dispute', 'அதிக கட்டணம் / கட்டணப் பிரச்சினை')}</option>
                  <option value="harassment">{tr('Harassment', 'தொல்லை')}</option>
                  <option value="unsafe_transport">{tr('Unsafe Transport Experience', 'பாதுகாப்பற்ற பயண அனுபவம்')}</option>
                  <option value="suspicious_event">{tr('Suspicious Journey Event', 'சந்தேகத்திற்குரிய பயண நிகழ்வு')}</option>
                  <option value="driver_complaint">{tr('Driver Complaint', 'ஓட்டுநர் புகார்')}</option>
                  <option value="vehicle_complaint">{tr('Vehicle Complaint', 'வாகனப் புகார்')}</option>
                  <option value="other">{tr('Other Concern', 'பிற புகார்')}</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">{tr('Transport Mode', 'போக்குவரத்து வகை')}</label>
                <select value={transportMode} onChange={(e) => setTransportMode(e.target.value)} className="velo-input text-xs">
                  <option value="auto">{tEnum(lang, 'auto')}</option>
                  <option value="cab">{tEnum(lang, 'cab')}</option>
                  <option value="bus">{tEnum(lang, 'bus')}</option>
                  <option value="metro">{tEnum(lang, 'metro')}</option>
                  <option value="train">{tEnum(lang, 'train')}</option>
                  <option value="walking">{tEnum(lang, 'walking')}</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold mb-1">{tr('Location Name (or click map)', 'இடத்தின் பெயர் (அல்லது வரைபடத்தில் கிளிக் செய்யவும்)')}</label>
              <input required value={locationName} onChange={(e) => setLocationName(e.target.value)} className="velo-input text-xs" />
            </div>

            <div className="grid sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold mb-1">{tr('Incident Date & Time', 'சம்பவ தேதி & நேரம்')}</label>
                <input type="datetime-local" value={incidentAt} onChange={(e) => setIncidentAt(e.target.value)} className="velo-input text-xs" />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">{tr('Vehicle Plate (Optional)', 'வாகன எண் (விருப்பம்)')}</label>
                <input value={vehicleReg} onChange={(e) => setVehicleReg(e.target.value.toUpperCase())} placeholder="TN01CD5678" className="velo-input text-xs uppercase" />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold mb-1">{tr('Description (min 15 chars)', 'விளக்கம் (குறைந்தது 15 எழுத்துக்கள்)')}</label>
              <textarea required minLength={15} value={description} onChange={(e) => setDescription(e.target.value)} rows={4} className="velo-input text-xs" placeholder={tr('Describe what happened objectively...', 'நடந்ததைத் தெளிவாக விவரிக்கவும்...')} />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 text-xs">
              <label className="flex items-center gap-2 cursor-pointer">
                <input type="checkbox" checked={isAnonymous} onChange={(e) => setIsAnonymous(e.target.checked)} />
                {tr('Submit anonymously / pseudonymously', 'அடையாளம் மறைத்துச் சமர்ப்பி')}
              </label>
              <input value={evidenceFileName} onChange={(e) => setEvidenceFileName(e.target.value)} placeholder={tr('Optional evidence filename', 'ஆதாரக் கோப்புப் பெயர் (விருப்பம்)')} className="velo-input w-48 text-xs" />
            </div>

            <button type="submit" className="velo-btn-primary w-full">
              <FileText className="w-4 h-4" />
              {tr('Submit Report for Review', 'பரிசீலனைக்குப் புகாரைச் சமர்ப்பி')}
            </button>
          </form>

          <MapPanel
            center={[lat, lng]}
            zoom={13}
            heightClass="h-80 lg:h-[480px]"
            markers={[{ lat, lng, label: locationName, type: 'live' }]}
            onMapClick={(newLat, newLng) => {
              setLat(newLat);
              setLng(newLng);
            }}
          />
        </div>
      )}
    </div>
  );
}

// Screen 30: My Submitted Reports
export function MyReportsPage() {
  const { lang } = useApp();
  const tr = (en: string, ta: string) => (lang === 'ta' ? ta : en);
  const [reports, setReports] = useState<any[]>([]);

  useEffect(() => {
    apiRequest<{ reports: any[] }>('/community/my-reports').then((r) => setReports(r.reports || [])).catch(() => {});
  }, []);

  return (
    <div className="space-y-5">
      <div>
        <h1 className="font-display font-bold text-2xl">{t(lang, 'cm_my_title')}</h1>
        <p className="text-xs text-[var(--text-muted)]">{tr('Track moderation progress of reports submitted from your account.', 'உங்கள் கணக்கிலிருந்து சமர்ப்பிக்கப்பட்ட புகார்களின் நிலையைப் பார்க்கவும்.')}</p>
      </div>
      <CommunitySubNav />

      <div className="space-y-3">
        {reports.map((r) => (
          <div key={r.id} className="velo-card p-4 flex flex-wrap items-center justify-between gap-3">
            <div className="text-xs space-y-1">
              <div className="flex items-center gap-2">
                <strong className="font-mono text-violet-300">{r.tracking_code}</strong>
                <span className="capitalize font-semibold">{r.category.replace(/_/g, ' ')}</span>
              </div>
              <p className="text-[var(--text-muted)]">{r.location_name} • {r.description}</p>
            </div>
            <div className="flex items-center gap-2">
              <span className="rounded-full bg-[var(--bg-elevated)] px-3 py-1 text-xs font-bold uppercase">{tEnum(lang, r.status)}</span>
              <Link to={`/app/community/track/${r.tracking_code}`} className="velo-btn-secondary text-xs py-1.5">
                {tr('Track', 'கண்காணி')}
              </Link>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

// Screen 31: Report Status Tracking
export function ReportTrackingPage() {
  const { lang } = useApp();
  const tr = (en: string, ta: string) => (lang === 'ta' ? ta : en);
  const { trackingCode: paramCode } = useParams();
  const [code, setCode] = useState(paramCode || 'VELO-RPT-1001');
  const [data, setData] = useState<any | null>(null);
  const [error, setError] = useState('');

  const search = async (target?: string) => {
    setError('');
    try {
      const res = await apiRequest(`/community/track/${encodeURIComponent(target || code)}`);
      setData(res);
    } catch (err: any) {
      setError(err.message);
      setData(null);
    }
  };

  useEffect(() => {
    search(paramCode || 'VELO-RPT-1001');
  }, [paramCode]);

  return (
    <div className="space-y-5">
      <div>
        <h1 className="font-display font-bold text-2xl">{t(lang, 'cm_track_title')}</h1>
        <p className="text-xs text-[var(--text-muted)]">{tr("Check evidence-aware review status using a report's unique tracking code.", 'புகாரின் தனித்துவக் குறியீட்டைக் கொண்டு பரிசீலனை நிலையைச் சரிபார்க்கவும்.')}</p>
      </div>
      <CommunitySubNav />

      <div className="flex gap-2 max-w-md">
        <input value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} className="velo-input font-mono" placeholder="VELO-RPT-1001" />
        <button onClick={() => search()} className="velo-btn-primary text-xs shrink-0">
          <Search className="w-4 h-4" />
          {tr('Lookup', 'தேடு')}
        </button>
      </div>

      {error && <div className="text-xs text-crimson-300">{error}</div>}

      {data && (
        <div className="max-w-xl velo-card p-5 space-y-3 text-xs">
          <div className="flex items-center justify-between">
            <strong className="font-mono text-base text-violet-300">{data.report.tracking_code}</strong>
            <span className="rounded-full bg-violet-500/20 text-violet-300 px-3 py-1 font-bold uppercase">
              {tEnum(lang, data.report.status)}
            </span>
          </div>
          <p className="flex items-center gap-1.5 text-[var(--text-muted)]">
            <MapPin className="w-4 h-4 text-violet-400" />
            {data.report.location_name} • {data.report.category.replace('_', ' ')}
          </p>
          {data.report.duplicate_flag ? (
            <p className="text-amber-300">{tr('Flagged for duplicate verification review.', 'நகல் சரிபார்ப்பு ஆய்வுக்குக் குறிக்கப்பட்டுள்ளது.')}</p>
          ) : null}
          {data.reviews?.length > 0 && (
            <div className="pt-2 border-t border-[var(--border-subtle)] space-y-1.5">
              <strong>{tr('Moderation Decisions', 'மதிப்பாய்வு முடிவுகள்')}</strong>
              {data.reviews.map((rev: any, i: number) => (
                <div key={i} className="velo-elevated p-2.5">
                  <span className="font-semibold uppercase">{tEnum(lang, rev.decision)}</span> — {rev.rationale}
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
