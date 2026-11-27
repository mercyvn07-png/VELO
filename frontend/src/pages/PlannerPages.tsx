import {
  AlertTriangle,
  CheckSquare,
  Compass,
  IndianRupee,
  MapPin,
  Navigation,
  ShieldAlert,
  ShieldCheck,
  Users,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { LocationSelector, type SelectedLocationValue } from '../components/LocationSelector';
import { MapPanel } from '../components/MapPanel';
import { DemoDisclaimerBanner, IntegrationBadge } from '../components/StatusBadges';
import { useApp } from '../context/AppContext';
import { t, tEnum } from '../i18n/translations';
import { apiRequest } from '../lib/api';

function PlannerSubNav() {
  const { lang } = useApp();
  const tabs = [
    { to: '/app/plan', label: t(lang, 'plan_tab_1'), end: true },
    { to: '/app/plan/compare', label: t(lang, 'plan_tab_2') },
    { to: '/app/plan/fare-checker', label: t(lang, 'plan_tab_3') },
    { to: '/app/plan/safe-pickups', label: t(lang, 'plan_tab_4') },
    { to: '/app/plan/briefing', label: t(lang, 'plan_tab_5') },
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

// Screen 6: Journey Planner with 6-mode LocationSelector & Mobility Scorecard inputs
export function JourneyPlannerPage() {
  const { plannedDraft, setPlannedDraft, lang } = useApp();
  const tr = (en: string, ta: string) => (lang === 'ta' ? ta : en);
  const navigate = useNavigate();
  const [origin, setOrigin] = useState<SelectedLocationValue>({
    name: plannedDraft?.input?.originName || 'Guindy Metro Station',
    lat: plannedDraft?.input?.originLat || 13.0096,
    lng: plannedDraft?.input?.originLng || 80.2132,
  });
  const [dest, setDest] = useState<SelectedLocationValue>({
    name: plannedDraft?.input?.destinationName || 'Tidel Park (OMR)',
    lat: plannedDraft?.input?.destinationLat || 12.9896,
    lng: plannedDraft?.input?.destinationLng || 80.2484,
  });
  const [preferredMode, setPreferredMode] = useState<string>(plannedDraft?.input?.preferredMode || 'cab');
  const [priority, setPriority] = useState<string>(plannedDraft?.input?.priority || 'balanced');
  const [travelDate, setTravelDate] = useState<string>(plannedDraft?.input?.travelDate || new Date().toISOString().slice(0, 10));
  const [departureTime, setDepartureTime] = useState<string>(
    plannedDraft?.input?.departureTime || new Date().toTimeString().slice(0, 5)
  );
  const [stopsCount, setStopsCount] = useState<number>(0);
  const [analyzing, setAnalyzing] = useState(false);
  const [error, setError] = useState('');

  const runAnalysis = async (e?: React.FormEvent) => {
    e?.preventDefault();
    setError('');
    setAnalyzing(true);
    try {
      const input = {
        originName: origin.name,
        originLat: Number(origin.lat),
        originLng: Number(origin.lng),
        destinationName: dest.name,
        destinationLat: Number(dest.lat),
        destinationLng: Number(dest.lng),
        preferredMode,
        priority,
        travelDate,
        departureTime,
        stopsCount,
      };
      const analysis = await apiRequest('/planner/analyze', { method: 'POST', body: JSON.stringify(input) });
      setPlannedDraft({ input, analysis, selectedRouteIdx: 0 });
      navigate('/app/plan/compare');
    } catch (err: any) {
      setError(err.message);
    } finally {
      setAnalyzing(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="font-display font-bold text-2xl">{t(lang, 'plan_title')}</h1>
          <p className="text-xs text-[var(--text-muted)]">{t(lang, 'plan_sub')}</p>
        </div>
        <IntegrationBadge classification="simulated" label={tr('Heuristic ETAs & Demo Transit Data', 'மதிப்பீட்டு நேரங்கள் & மாதிரி பயணத் தரவு')} />
      </div>
      <PlannerSubNav />
      <DemoDisclaimerBanner text={tr('Transport estimates, availability, and lighting cues use clearly labelled demo data unless live APIs are configured. No route is guaranteed risk-free.', 'நேரடி API இணைக்கப்படாத வரை பயண மதிப்பீடுகள் மற்றும் ஒளி விளக்கு தகவல்கள் மாதிரித் தரவுகளே. எந்தப் பாதையும் முழுப் பாதுகாப்பானதாக உத்தரவாதம் அளிக்கப்படவில்லை.')} />

      {error && <div className="rounded-xl bg-crimson-500/15 border border-crimson-500/30 p-3 text-xs text-crimson-300">{error}</div>}

      <div className="grid lg:grid-cols-2 gap-5">
        <LocationSelector title={tr('1. Starting Point', '1. புறப்படும் இடம்')} value={origin} onConfirm={setOrigin} allowCurrentLocation />
        <LocationSelector title={tr('2. Destination', '2. சேரும் இடம்')} value={dest} onConfirm={setDest} allowCurrentLocation={false} />
      </div>

      <form onSubmit={runAnalysis} className="velo-card p-5 space-y-4">
        <div className="grid sm:grid-cols-2 lg:grid-cols-5 gap-3">
          <div>
            <label className="block text-xs font-semibold mb-1">{tr('Travel Date', 'பயணத் தேதி')}</label>
            <input type="date" value={travelDate} onChange={(e) => setTravelDate(e.target.value)} className="velo-input text-xs" />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">{tr('Departure Time', 'புறப்படும் நேரம்')}</label>
            <input type="time" value={departureTime} onChange={(e) => setDepartureTime(e.target.value)} className="velo-input text-xs" />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">{tr('Preferred Mode', 'விரும்பும் பயணம்')}</label>
            <select value={preferredMode} onChange={(e) => setPreferredMode(e.target.value)} className="velo-input text-xs">
              <option value="cab">{tEnum(lang, 'cab')}</option>
              <option value="auto">{tEnum(lang, 'auto')}</option>
              <option value="metro">{tEnum(lang, 'metro')}</option>
              <option value="bus">{tEnum(lang, 'bus')}</option>
              <option value="train">{tEnum(lang, 'train')}</option>
              <option value="personal">{tEnum(lang, 'personal')}</option>
              <option value="walking">{tEnum(lang, 'walking')}</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">{tr('Comparison Priority', 'ஒப்பீட்டு முன்னுரிமை')}</label>
            <select value={priority} onChange={(e) => setPriority(e.target.value)} className="velo-input text-xs">
              <option value="balanced">{tr('Balanced Overview', 'சமநிலையான பார்வை')}</option>
              <option value="lighting_activity">{tr('Lighting & Public Activity', 'வெளிச்சம் & மக்கள் நடமாட்டம்')}</option>
              <option value="fastest">{tr('Fastest Estimated ETA', 'விரைவான வருகை நேரம்')}</option>
              <option value="lowest_cost">{tr('Lowest Estimated Fare', 'குறைந்த மதிப்பீட்டுக் கட்டணம்')}</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">{tr('Planned Stops', 'திட்டமிட்ட நிறுத்தங்கள்')}</label>
            <input type="number" min={0} max={5} value={stopsCount} onChange={(e) => setStopsCount(Number(e.target.value))} className="velo-input text-xs" />
          </div>
        </div>

        <button type="submit" disabled={analyzing} className="w-full velo-btn-primary">
          <Compass className="w-4 h-4" />
          {analyzing ? tr('Building Mobility Scorecard...', 'பயண மதிப்பீட்டு அட்டை உருவாக்கப்படுகிறது...') : t(lang, 'plan_btn_analyze')}
        </button>
      </form>
    </div>
  );
}

// Screen 7: Transport Comparison
export function TransportComparisonPage() {
  const { plannedDraft, setPlannedDraft, lang } = useApp();
  const tr = (en: string, ta: string) => (lang === 'ta' ? ta : en);
  const navigate = useNavigate();

  if (!plannedDraft?.analysis) {
    return (
      <div className="space-y-4">
        <PlannerSubNav />
        <div className="velo-card p-8 text-center space-y-3">
          <p className="text-sm text-[var(--text-muted)]">
            {tr('Enter your origin and destination in Route Input first to compare available transport modes.', 'பயண வகைகளை ஒப்பிட முதலில் வழித்தட உள்ளீட்டில் புறப்படும் இடத்தையும் சேரும் இடத்தையும் உள்ளிடவும்.')}
          </p>
          <Link to="/app/plan" className="velo-btn-primary">{tr('Go to Journey Planner', 'பயணத் திட்டமிடலுக்குச் செல்')}</Link>
        </div>
      </div>
    );
  }

  const { analysis, input, selectedRouteIdx = 0 } = plannedDraft;

  const selectMode = (mode: string) => {
    setPlannedDraft({
      ...plannedDraft,
      input: { ...input, preferredMode: mode },
    });
    navigate('/app/plan/briefing');
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="font-display font-bold text-2xl">{t(lang, 'compare_title')}</h1>
          <p className="text-xs text-[var(--text-muted)]">{input.originName} → {input.destinationName} ({analysis.distanceKm} km)</p>
        </div>
        <Link to="/app/plan/briefing" className="velo-btn-primary text-xs">{tr('Continue to Risk Briefing →', 'பாதுகாப்புச் சுருக்கத்திற்குத் தொடரவும் →')}</Link>
      </div>
      <PlannerSubNav />

      {/* Safer Route Options */}
      <div className="grid md:grid-cols-2 gap-4">
        {analysis.routeOptions.map((r: any, idx: number) => (
          <button
            key={r.id}
            type="button"
            onClick={() => setPlannedDraft({ ...plannedDraft, selectedRouteIdx: idx })}
            className={`text-left velo-card p-5 space-y-2 transition ${
              selectedRouteIdx === idx ? 'border-violet-500 ring-1 ring-violet-500/40' : ''
            }`}
          >
            <div className="flex items-center justify-between">
              <span className="font-display font-bold text-sm">{r.label}</span>
              <span className="text-xs font-semibold text-violet-400">{r.durationMin} {tr('min', 'நிமிடம்')} • {r.distanceKm} km</span>
            </div>
            <p className="text-xs text-[var(--text-muted)]">{r.explanation}</p>
            <ul className="space-y-1 pt-1">
              {r.safetyContext.map((s: string, i: number) => (
                <li key={i} className="text-[11px] flex items-start gap-1.5 text-emerald-300">
                  <ShieldCheck className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                  <span>{s}</span>
                </li>
              ))}
            </ul>
          </button>
        ))}
      </div>

      {/* Mode Comparison Cards with ETA, Walking Distance, Availability & Explainable Scorecard */}
      <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {analysis.transportComparisons.map((item: any) => (
          <div key={item.mode} className={`velo-card p-5 flex flex-col justify-between gap-4 ${input.preferredMode === item.mode ? 'border-violet-500' : ''}`}>
            <div className="space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <h3 className="font-display font-bold text-base">{tEnum(lang, item.mode) || item.label}</h3>
                <span className="rounded-lg bg-violet-500/15 text-violet-300 px-2.5 py-1 text-xs font-bold">
                  ₹{item.estimatedFareInr}
                </span>
              </div>
              <p className="text-[11px] text-amber-300/90">{item.fareType} • {item.availabilityStatus}</p>
              <div className="grid grid-cols-4 gap-1.5 text-xs velo-elevated p-2.5">
                <div>
                  <span className="text-[var(--text-muted)] block text-[10px]">{tr('Time', 'நேரம்')}</span>
                  <strong>{item.durationMin}m</strong>
                </div>
                <div>
                  <span className="text-[var(--text-muted)] block text-[10px]">{tr('ETA', 'வருகை')}</span>
                  <strong>{item.etaIso ? new Date(item.etaIso).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : '--'}</strong>
                </div>
                <div>
                  <span className="text-[var(--text-muted)] block text-[10px]">{tr('Walk', 'நடை')}</span>
                  <strong>{item.walkingDistanceKm ?? 0}km</strong>
                </div>
                <div>
                  <span className="text-[var(--text-muted)] block text-[10px]">{tr('Transfers', 'மாற்றம்')}</span>
                  <strong>{item.transfers}</strong>
                </div>
              </div>
              {item.scorecardFactors && (
                <div className="text-[11px] space-y-0.5 text-[var(--text-muted)]">
                  <p><strong>{tr('Lighting', 'வெளிச்சம்')}:</strong> {item.scorecardFactors.lighting}</p>
                  <p><strong>{tr('Activity', 'நடமாட்டம்')}:</strong> {item.scorecardFactors.publicActivity}</p>
                  <p><strong>{tr('Access', 'அணுகல்')}:</strong> {item.scorecardFactors.accessibility}</p>
                </div>
              )}
              <p className="text-xs text-[var(--text-muted)]">{item.safetyNotes}</p>
              <p className="text-[10px] text-[var(--text-muted)]">{tr('Source', 'ஆதாரம்')}: {item.dataSource}</p>
            </div>
            <button onClick={() => selectMode(item.mode)} className="velo-btn-secondary w-full text-xs">
              {tr(`Select ${tEnum(lang, item.mode)} & View Briefing`, `${tEnum(lang, item.mode)} தேர்ந்தெடுத்து விவரம் பார்`)}
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}

// Screen 8: Fare Fairness Checker
export function FareCheckerPage() {
  const { plannedDraft, lang } = useApp();
  const tr = (en: string, ta: string) => (lang === 'ta' ? ta : en);
  const navigate = useNavigate();
  const [mode, setMode] = useState(plannedDraft?.input?.preferredMode === 'cab' ? 'cab' : 'auto');
  const [distanceKm, setDistanceKm] = useState(plannedDraft?.analysis?.distanceKm || 5.8);
  const [quotedFareInr, setQuotedFareInr] = useState(240);
  const [additionalChargesInr, setAdditionalChargesInr] = useState(0);
  const [isNightHours, setIsNightHours] = useState(false);
  const [result, setResult] = useState<any | null>(null);

  const checkFare = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await apiRequest('/planner/fare-check', {
      method: 'POST',
      body: JSON.stringify({ mode, distanceKm: Number(distanceKm), quotedFareInr: Number(quotedFareInr), additionalChargesInr: Number(additionalChargesInr), isNightHours }),
    });
    setResult(res);
  };

  return (
    <div className="space-y-5">
      <div>
        <h1 className="font-display font-bold text-2xl">{t(lang, 'fare_title')}</h1>
        <p className="text-xs text-[var(--text-muted)]">{t(lang, 'fare_sub')}</p>
      </div>
      <PlannerSubNav />

      <div className="grid lg:grid-cols-2 gap-6">
        <form onSubmit={checkFare} className="velo-card p-5 space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold mb-1">{tr('Transport Mode', 'போக்குவரத்து வகை')}</label>
              <select value={mode} onChange={(e) => setMode(e.target.value)} className="velo-input">
                <option value="auto">{tEnum(lang, 'auto')}</option>
                <option value="cab">{tEnum(lang, 'cab')}</option>
                <option value="bus">{tEnum(lang, 'bus')}</option>
                <option value="metro">{tEnum(lang, 'metro')}</option>
                <option value="train">{tEnum(lang, 'train')}</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">{tr('Distance (km)', 'தூரம் (கி.மீ)')}</label>
              <input type="number" step="0.1" min="0.5" value={distanceKm} onChange={(e) => setDistanceKm(Number(e.target.value))} className="velo-input" />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold mb-1">{tr('Quoted Fare (₹)', 'கேட்கப்பட்ட கட்டணம் (₹)')}</label>
              <input type="number" min="0" value={quotedFareInr} onChange={(e) => setQuotedFareInr(Number(e.target.value))} className="velo-input" />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">{tr('Additional Charges (₹)', 'கூடுதல் கட்டணம் (₹)')}</label>
              <input type="number" min="0" value={additionalChargesInr} onChange={(e) => setAdditionalChargesInr(Number(e.target.value))} className="velo-input" />
            </div>
          </div>
          <label className="flex items-center gap-2 text-xs cursor-pointer">
            <input type="checkbox" checked={isNightHours} onChange={(e) => setIsNightHours(e.target.checked)} />
            {tr('Late-night travel allowance applies (21:00 – 05:00)', 'இரவு நேரப் பயணக் கட்டணம் பொருந்தும் (21:00 – 05:00)')}
          </label>
          <button type="submit" className="velo-btn-primary w-full">
            <IndianRupee className="w-4 h-4" />
            {tr('Evaluate Quoted Fare', 'கட்டணத்தை மதிப்பிடு')}
          </button>
        </form>

        <div className="velo-card p-5 space-y-4">
          {!result ? (
            <p className="text-sm text-[var(--text-muted)]">
              {tr('Enter a quoted fare and click Evaluate to view the indicative breakdown.', 'கேட்கப்பட்ட கட்டணத்தை உள்ளிட்டு மதிப்பிடு என்பதைக் கிளிக் செய்யவும்.')}
            </p>
          ) : (
            <>
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold uppercase tracking-wider text-violet-400">{tr('Comparison Result', 'ஒப்பீட்டு முடிவு')}</span>
                <span
                  className={`rounded-full px-3 py-1 text-xs font-bold ${
                    result.warningLevel === 'possible_overcharge'
                      ? 'bg-crimson-500/20 text-crimson-300'
                      : result.warningLevel === 'slightly_high'
                      ? 'bg-amber-500/20 text-amber-300'
                      : 'bg-emerald-500/20 text-emerald-300'
                  }`}
                >
                  {tEnum(lang, result.warningLevel)}
                </span>
              </div>
              <div className="grid grid-cols-3 gap-3 text-center">
                <div className="velo-elevated p-3">
                  <span className="text-[11px] text-[var(--text-muted)] block">{tr('Quoted', 'கேட்டது')}</span>
                  <strong className="text-lg">₹{result.quotedFareInr}</strong>
                </div>
                <div className="velo-elevated p-3">
                  <span className="text-[11px] text-[var(--text-muted)] block">{tr('Estimated', 'மதிப்பீடு')}</span>
                  <strong className="text-lg text-emerald-400">₹{result.expectedFareInr}</strong>
                </div>
                <div className="velo-elevated p-3">
                  <span className="text-[11px] text-[var(--text-muted)] block">{tr('Difference', 'வேறுபாடு')}</span>
                  <strong className={`text-lg ${result.differenceInr > 0 ? 'text-crimson-400' : 'text-emerald-400'}`}>
                    {result.differenceInr > 0 ? `+₹${result.differenceInr}` : `₹${result.differenceInr}`}
                  </strong>
                </div>
              </div>
              <p className="text-sm font-medium">{result.summary}</p>
              <p className="text-xs text-[var(--text-muted)]">{result.calculationExplanation}</p>
              <p className="text-[11px] text-amber-300/80">{result.sourceNotice}</p>
              {result.warningLevel !== 'fair' && (
                <button onClick={() => navigate('/app/community/report?category=overcharging')} className="velo-btn-secondary w-full text-xs">
                  <AlertTriangle className="w-4 h-4 text-amber-400" />
                  {tr('Submit Fare Discrepancy Report', 'அதிக கட்டணப் புகாரைச் சமர்ப்பி')}
                </button>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}

// Screen 10: Safe Pickup Suggestions
export function SafePickupsPage() {
  const { plannedDraft, lang } = useApp();
  const tr = (en: string, ta: string) => (lang === 'ta' ? ta : en);
  const [directory, setDirectory] = useState<any[]>([]);

  useEffect(() => {
    apiRequest<{ locations: any[] }>('/community/safety-directory').then((r) => setDirectory(r.locations || [])).catch(() => {});
  }, []);

  const items = plannedDraft?.analysis?.safePickups || directory.filter((d) => d.category !== 'helpline').slice(0, 5);

  return (
    <div className="space-y-5">
      <div>
        <h1 className="font-display font-bold text-2xl">{t(lang, 'pickups_title')}</h1>
        <p className="text-xs text-[var(--text-muted)]">{t(lang, 'pickups_sub')}</p>
      </div>
      <PlannerSubNav />

      <div className="grid lg:grid-cols-2 gap-6">
        <MapPanel
          center={items[0] ? [items[0].lat, items[0].lng] : [13.0096, 80.2132]}
          zoom={13}
          markers={items.map((loc: any) => ({
            lat: loc.lat,
            lng: loc.lng,
            label: loc.name,
            sublabel: `${loc.category.replace('_', ' ')} • ${loc.address}`,
            type: 'safe',
          }))}
        />

        <div className="space-y-3">
          {items.map((loc: any) => (
            <div key={loc.id} className="velo-card p-4 flex items-start justify-between gap-3">
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <MapPin className="w-4 h-4 text-emerald-400" />
                  <h3 className="font-display font-bold text-sm">{loc.name}</h3>
                </div>
                <p className="text-xs text-[var(--text-muted)]">{loc.address}</p>
                <div className="flex flex-wrap gap-2 pt-1">
                  <span className="rounded-md bg-emerald-500/15 text-emerald-300 px-2 py-0.5 text-[10px] font-semibold">
                    {loc.well_lit ? tr('Well-lit', 'நல்ல வெளிச்சம்') : tr('Standard lighting', 'சாதாரண வெளிச்சம்')}
                  </span>
                  <span className="rounded-md bg-violet-500/15 text-violet-300 px-2 py-0.5 text-[10px] font-semibold">
                    {loc.open_24x7 ? tr('24x7 Open', '24x7 திறந்திருக்கும்') : tr('Day/Evening', 'பகல்/மாலை')}
                  </span>
                  <span className="rounded-md bg-[var(--bg-elevated)] px-2 py-0.5 text-[10px] text-[var(--text-muted)]">
                    {loc.data_source_type === 'demo_directory' ? tr('Demo Directory', 'மாதிரிப் பட்டியல்') : tr('Verified Official', 'அதிகாரப்பூர்வ தரவு')}
                  </span>
                </div>
              </div>
              {loc.distanceFromOriginKm !== undefined && (
                <span className="text-xs font-bold text-violet-400 shrink-0">{loc.distanceFromOriginKm} km</span>
              )}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

// Screen 9: Travel Risk Briefing & Journey Activation
export function TravelBriefingPage() {
  const { plannedDraft, refreshJourneyAndEmergency, lang } = useApp();
  const tr = (en: string, ta: string) => (lang === 'ta' ? ta : en);
  const navigate = useNavigate();
  const [guardians, setGuardians] = useState<any[]>([]);
  const [selectedGuardians, setSelectedGuardians] = useState<string[]>([]);
  const [sharingScope, setSharingScope] = useState<'this_journey' | 'recurring' | 'temporary'>('this_journey');
  const [vehicleRegManual, setVehicleRegManual] = useState('TN09AB1234');
  const [driverNameManual, setDriverNameManual] = useState('Karthik Venkatesh (Demo)');
  const [checkedItems, setCheckedItems] = useState<Record<string, boolean>>({});
  const [starting, setStarting] = useState(false);

  useEffect(() => {
    apiRequest<{ guardians: any[] }>('/safecircle/guardians')
      .then((res) => {
        const list = res.guardians || [];
        setGuardians(list);
        setSelectedGuardians(list.filter((g) => g.status === 'active').map((g) => g.id));
      })
      .catch(() => {});
  }, []);

  if (!plannedDraft?.analysis) {
    return (
      <div className="space-y-4">
        <PlannerSubNav />
        <div className="velo-card p-8 text-center space-y-3">
          <p className="text-sm text-[var(--text-muted)]">
            {tr('Plan a journey first to view your Travel Risk Briefing and start JourneyGuard.', 'பயண பாதுகாப்புச் சுருக்கத்தைப் பார்க்கவும் JourneyGuard தொடங்கவும் முதலில் பயணத்தைத் திட்டமிடுங்கள்.')}
          </p>
          <Link to="/app/plan" className="velo-btn-primary">{t(lang, 'nav_plan')}</Link>
        </div>
      </div>
    );
  }

  const { input, analysis, selectedRouteIdx = 0 } = plannedDraft;
  const route = analysis.routeOptions[selectedRouteIdx] || analysis.routeOptions[0];
  const checklist = analysis.allChecklists?.[input.preferredMode] || analysis.checklist || [];
  const selectedModeInfo = analysis.transportComparisons.find((c: any) => c.mode === input.preferredMode) || analysis.transportComparisons[0];

  const activateJourney = async () => {
    setStarting(true);
    try {
      await apiRequest('/journeys', {
        method: 'POST',
        body: JSON.stringify({
          originName: input.originName,
          originLat: input.originLat,
          originLng: input.originLng,
          destinationName: input.destinationName,
          destinationLat: input.destinationLat,
          destinationLng: input.destinationLng,
          transportMode: input.preferredMode,
          vehicleRegManual,
          driverNameManual,
          distanceKm: route.distanceKm,
          estimatedDurationMin: route.durationMin,
          estimatedFareInr: selectedModeInfo?.estimatedFareInr,
          waypoints: route.waypoints,
          guardianIds: selectedGuardians,
          sharingScope,
          isSimulated: true,
          checklist: checklist.map((c: any) => c.text),
        }),
      });
      await refreshJourneyAndEmergency();
      navigate('/app/journey');
    } finally {
      setStarting(false);
    }
  };

  return (
    <div className="space-y-5">
      <div>
        <h1 className="font-display font-bold text-2xl">{t(lang, 'briefing_title')}</h1>
        <p className="text-xs text-[var(--text-muted)]">{analysis.briefing.routeOverview}</p>
      </div>
      <PlannerSubNav />

      <div className="grid lg:grid-cols-2 gap-6">
        <div className="velo-card p-5 space-y-4">
          <h2 className="font-display font-bold text-base flex items-center gap-2">
            <ShieldAlert className="w-5 h-5 text-violet-400" />
            {tr('Route Safety Briefing', 'வழித்தடப் பாதுகாப்புச் சுருக்கம்')}
          </h2>
          <div className="grid grid-cols-2 gap-3 text-xs">
            <div className="velo-elevated p-3">
              <span className="text-[var(--text-muted)] block">{tr('Estimated Duration', 'மதிப்பீட்டு நேரம்')}</span>
              <strong>{route.durationMin} {tr('minutes', 'நிமிடங்கள்')}</strong>
            </div>
            <div className="velo-elevated p-3">
              <span className="text-[var(--text-muted)] block">{tr('Selected Mode', 'தேர்ந்தெடுத்த பயணம்')}</span>
              <strong>{tEnum(lang, input.preferredMode)}</strong>
            </div>
          </div>

          <div className="space-y-2">
            <p className="text-xs font-semibold">{tr('Precautions & Guidance', 'முன்னெச்சரிக்கைகள் & வழிகாட்டல்')}</p>
            {analysis.briefing.precautions.map((p: string, i: number) => (
              <p key={i} className="text-xs text-[var(--text-muted)] flex items-start gap-2">
                <span className="w-1.5 h-1.5 rounded-full bg-violet-400 mt-1.5 shrink-0" />
                {p}
              </p>
            ))}
          </div>

          <div className="space-y-2 pt-2 border-t border-[var(--border-subtle)]">
            <p className="text-xs font-semibold flex items-center gap-1.5">
              <CheckSquare className="w-4 h-4 text-emerald-400" />
              {tr(`${input.preferredMode.toUpperCase()} Safety Checklist`, `${tEnum(lang, input.preferredMode)} பாதுகாப்புச் சரிபார்ப்புப் பட்டியல்`)}
            </p>
            {checklist.map((item: any) => (
              <label key={item.id} className="flex items-start gap-2.5 text-xs velo-elevated p-2.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={Boolean(checkedItems[item.id])}
                  onChange={(e) => setCheckedItems({ ...checkedItems, [item.id]: e.target.checked })}
                  className="mt-0.5"
                />
                <span>{item.text}</span>
              </label>
            ))}
          </div>
        </div>

        <div className="velo-card p-5 space-y-4">
          <h2 className="font-display font-bold text-base flex items-center gap-2">
            <Users className="w-5 h-5 text-violet-400" />
            {tr('Transport Details & Consent-Based Sharing', 'வாகன விவரங்கள் & ஒப்புதல் அடிப்படையிலான பகிர்வு')}
          </h2>

          <div className="grid sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold mb-1">{tr('Vehicle Plate (Optional)', 'வாகன எண் (விருப்பம்)')}</label>
              <input value={vehicleRegManual} onChange={(e) => setVehicleRegManual(e.target.value)} className="velo-input" />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">{tr('Driver Name (Optional)', 'ஓட்டுநர் பெயர் (விருப்பம்)')}</label>
              <input value={driverNameManual} onChange={(e) => setDriverNameManual(e.target.value)} className="velo-input" />
            </div>
          </div>

          <div className="space-y-2">
            <label className="block text-xs font-semibold">{tr('Share Live Journey With Selected Guardians', 'தேர்ந்தெடுத்த பாதுகாவலர்களுடன் நேரலைப் பயணத்தைப் பகிரவும்')}</label>
            {guardians.length === 0 ? (
              <p className="text-xs text-[var(--text-muted)]">
                {tr('No active guardians added yet. You can add one in SafeCircle anytime.', 'செயலில் உள்ள பாதுகாவலர்கள் இல்லை. SafeCircle-இல் எப்போது வேண்டுமானாலும் சேர்க்கலாம்.')}
              </p>
            ) : (
              guardians.map((g) => (
                <label key={g.id} className="flex items-center justify-between velo-elevated p-3 text-xs cursor-pointer">
                  <div>
                    <span className="font-semibold">{g.guardian_name}</span>
                    <span className="text-[var(--text-muted)] ml-2">({g.relationship} • {tEnum(lang, g.tier)})</span>
                  </div>
                  <input
                    type="checkbox"
                    checked={selectedGuardians.includes(g.id)}
                    onChange={(e) =>
                      setSelectedGuardians((prev) =>
                        e.target.checked ? [...prev, g.id] : prev.filter((id) => id !== g.id)
                      )
                    }
                  />
                </label>
              ))
            )}
          </div>

          <div>
            <label className="block text-xs font-semibold mb-1">{tr('Sharing Duration', 'பகிர்வு கால அளவு')}</label>
            <select value={sharingScope} onChange={(e) => setSharingScope(e.target.value as any)} className="velo-input">
              <option value="this_journey">{tr('Share for this journey only (auto-ends on Safe Arrival)', 'இந்தப் பயணத்திற்கு மட்டும் பகிர் (பாதுகாப்பாகச் சென்றதும் முடியும்)')}</option>
              <option value="temporary">{tr('Temporary sharing', 'தற்காலிகப் பகிர்வு')}</option>
              <option value="recurring">{tr('Recurring authorised sharing', 'தொடர் அங்கீகரிக்கப்பட்ட பகிர்வு')}</option>
            </select>
          </div>

          <button onClick={activateJourney} disabled={starting} className="w-full velo-btn-primary py-3">
            <Navigation className="w-4 h-4" />
            {starting ? tr('Activating JourneyGuard...', 'JourneyGuard இயக்கப்படுகிறது...') : t(lang, 'briefing_start_btn')}
          </button>
        </div>
      </div>
    </div>
  );
}
