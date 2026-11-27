import {
  AlertTriangle,
  BookOpen,
  Download,
  ExternalLink,
  FileText,
  Lock,
  MapPin,
  Scale,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { NavLink } from 'react-router-dom';
import { IntegrationBadge } from '../components/StatusBadges';
import { useApp } from '../context/AppContext';
import { t } from '../i18n/translations';
import { apiRequest } from '../lib/api';

function LegalSubNav() {
  const { lang } = useApp();
  const tabs = [
    { to: '/app/legalaid', label: t(lang, 'la_tab_1'), end: true },
    { to: '/app/legalaid/awareness', label: t(lang, 'la_tab_2') },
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

// LegalAid — Incident-to-FIR Guided Assistant & Draft Editor
export function LegalAidFirPage() {
  const { user, lang } = useApp();
  const tr = (en: string, ta: string) => (lang === 'ta' ? ta : en);
  const [step, setStep] = useState<number>(1);
  const [incidentType, setIncidentType] = useState('Transit Harassment / Intimidation');
  const [incidentDate, setIncidentDate] = useState(new Date().toISOString().slice(0, 10));
  const [incidentTime, setIncidentTime] = useState('20:30');
  const [incidentLocation, setIncidentLocation] = useState('Guindy Metro Station approach road, Chennai');
  const [userDescription, setUserDescription] = useState('');
  const [witnessInfo, setWitnessInfo] = useState('');
  const [evidenceInput, setEvidenceInput] = useState('');
  const [evidenceRefs, setEvidenceRefs] = useState<string[]>([]);
  const [requestedAssistance, setRequestedAssistance] = useState('');
  const [complainantName, setComplainantName] = useState(user?.fullName || '');
  const [complainantContact, setComplainantContact] = useState(user?.phone || '');
  const [nearestStationName, setNearestStationName] = useState('');
  const [consentShareGuardian, setConsentShareGuardian] = useState(false);

  const [stations, setStations] = useState<any[]>([]);
  const [drafts, setDrafts] = useState<any[]>([]);
  const [activeDraft, setActiveDraft] = useState<any | null>(null);
  const [editableText, setEditableText] = useState('');
  const [officialRef, setOfficialRef] = useState('');
  const [statusMsg, setStatusMsg] = useState('');
  const [error, setError] = useState('');

  const loadDraftsAndStations = () => {
    apiRequest<{ drafts: any[] }>('/legalaid/drafts').then((r) => setDrafts(r.drafts || [])).catch(() => {});
    apiRequest<{ stations: any[] }>('/legalaid/police-stations')
      .then((r) => {
        setStations(r.stations || []);
        if (!nearestStationName && r.stations?.[0]) setNearestStationName(r.stations[0].name);
      })
      .catch(() => {});
  };

  useEffect(() => {
    loadDraftsAndStations();
  }, []);

  const addEvidence = () => {
    if (!evidenceInput.trim()) return;
    setEvidenceRefs((prev) => [...prev, evidenceInput.trim()]);
    setEvidenceInput('');
  };

  const generateDraft = async () => {
    setError('');
    setStatusMsg('');
    try {
      const res = await apiRequest<{ draft: any; disclaimer: string }>('/legalaid/drafts', {
        method: 'POST',
        body: JSON.stringify({
          incidentType,
          incidentDate,
          incidentTime,
          incidentLocation,
          nearestStationName,
          userDescription,
          witnessInfo,
          evidenceRefs,
          requestedAssistance,
          complainantName,
          complainantContact,
          consentToShareWithGuardian: consentShareGuardian,
        }),
      });
      setActiveDraft(res.draft);
      setEditableText(res.draft.draft_text);
      setOfficialRef(res.draft.official_reference_number || '');
      setStatusMsg(res.disclaimer);
      setStep(5);
      loadDraftsAndStations();
    } catch (err: any) {
      setError(err.message);
    }
  };

  const saveEditedDraft = async () => {
    if (!activeDraft) return;
    const res = await apiRequest<{ draft: any }>(`/legalaid/drafts/${activeDraft.id}`, {
      method: 'PUT',
      body: JSON.stringify({
        draftText: editableText,
        officialReferenceNumber: officialRef || null,
        status: officialRef ? 'submitted_externally' : 'ready',
      }),
    });
    setActiveDraft(res.draft);
    setStatusMsg(tr('Edited complaint draft saved privately to your account.', 'திருத்தப்பட்ட புகார் வரைவு உங்கள் கணக்கில் தனிப்பட்ட முறையில் சேமிக்கப்பட்டது.'));
    loadDraftsAndStations();
  };

  const deleteDraft = async (id: string) => {
    await apiRequest(`/legalaid/drafts/${id}`, { method: 'DELETE' });
    if (activeDraft?.id === id) {
      setActiveDraft(null);
      setEditableText('');
    }
    loadDraftsAndStations();
  };

  const downloadDraftTxt = () => {
    const blob = new Blob([editableText], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `VELO-Complaint-Draft-${incidentDate}.txt`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <span className="text-xs font-bold uppercase tracking-wider text-violet-400">{t(lang, 'la_tag')}</span>
          <h1 className="font-display font-bold text-2xl">{t(lang, 'la_fir_title')}</h1>
          <p className="text-xs text-[var(--text-muted)]">
            {t(lang, 'la_fir_sub')}
          </p>
        </div>
        <IntegrationBadge classification="partially_integrated" label={tr('Private Drafts Integrated • Portal Filing Manual', 'தனிப்பட்ட வரைவுகள் இணைக்கப்பட்டது • இணையதளப் பதிவு கைமுறை')} />
      </div>

      <LegalSubNav />

      <div className="rounded-xl border border-amber-500/35 bg-amber-500/10 p-3.5 text-xs flex items-start gap-2.5">
        <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
        <div>
          <strong className="text-amber-300">{tr('Important:', 'முக்கியம்:')}</strong>{' '}
          {tr('A draft generated here is NOT a registered FIR. VELO preserves your exact words, never fabricates legal allegations, and never auto-submits without official channels.', 'இங்கு உருவாக்கப்படும் வரைவு பதிவு செய்யப்பட்ட FIR அல்ல. VELO உங்கள் வார்த்தைகளை அப்படியே பாதுகாக்கும், கற்பனையான குற்றச்சாட்டுகளைச் சேர்க்காது.')}
        </div>
      </div>

      {error && <div className="rounded-xl bg-crimson-500/15 border border-crimson-500/30 p-3 text-xs text-crimson-300">{error}</div>}
      {statusMsg && <div className="rounded-xl bg-emerald-500/15 border border-emerald-500/30 p-3 text-xs text-emerald-300">{statusMsg}</div>}

      <div className="grid lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 velo-card p-5 space-y-5">
          {/* Guided Step Indicator */}
          <div className="flex flex-wrap gap-1.5 text-[11px] font-semibold">
            {[
              { n: 1, label: tr('1. Type', '1. வகை') },
              { n: 2, label: tr('2. Date & Place', '2. தேதி & இடம்') },
              { n: 3, label: tr('3. Your Account', '3. உங்கள் விவரம்') },
              { n: 4, label: tr('4. Evidence', '4. ஆதாரம்') },
              { n: 5, label: tr('5. Edit Draft', '5. வரைவைத் திருத்து') },
              { n: 6, label: tr('6. Station & Filing', '6. காவல் நிலையம்') },
            ].map((s) => (
              <button
                key={s.n}
                type="button"
                onClick={() => setStep(s.n)}
                className={`rounded-lg px-2.5 py-1.5 ${step === s.n ? 'bg-violet-600 text-white' : 'bg-[var(--bg-elevated)] text-[var(--text-muted)]'}`}
              >
                {s.label}
              </button>
            ))}
          </div>

          {step === 1 && (
            <div className="space-y-3">
              <label className="block text-xs font-semibold">{tr('Select Incident Category', 'சம்பவ வகையைத் தேர்ந்தெடுக்கவும்')}</label>
              <select value={incidentType} onChange={(e) => setIncidentType(e.target.value)} className="velo-input">
                <option value="Transit Harassment / Intimidation">{tr('Transit Harassment / Intimidation', 'பயணத் தொல்லை / மிரட்டல்')}</option>
                <option value="Stalking or Unwanted Following">{tr('Stalking or Unwanted Following', 'பின்தொடர்தல்')}</option>
                <option value="Cab / Auto Route Deviation Threat">{tr('Cab / Auto Route Deviation Threat', 'கார் / ஆட்டோ வழி மாற்ற அச்சுறுத்தல்')}</option>
                <option value="Physical Assault or Attempted Harm">{tr('Physical Assault or Attempted Harm', 'உடல் ரீதியான தாக்குதல் அல்லது முயற்சி')}</option>
                <option value="Theft / Snatching During Travel">{tr('Theft / Snatching During Travel', 'பயணத்தில் திருட்டு / பறிப்பு')}</option>
                <option value="Online / Phone Harassment Linked to Ride">{tr('Online / Phone Harassment Linked to Ride', 'பயணம் தொடர்பான தொலைபேசி/ஆன்லைன் தொல்லை')}</option>
                <option value="Other Safety Incident">{tr('Other Safety Incident', 'பிற பாதுகாப்புச் சம்பவம்')}</option>
              </select>
              <div className="grid sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold mb-1">{tr('Your Name (Optional)', 'உங்கள் பெயர் (விருப்பம்)')}</label>
                  <input value={complainantName} onChange={(e) => setComplainantName(e.target.value)} className="velo-input" />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">{tr('Contact Phone (Optional)', 'தொடர்பு எண் (விருப்பம்)')}</label>
                  <input value={complainantContact} onChange={(e) => setComplainantContact(e.target.value)} className="velo-input" />
                </div>
              </div>
              <button type="button" onClick={() => setStep(2)} className="velo-btn-primary text-xs">{tr('Next: Date & Location →', 'அடுத்து: தேதி & இடம் →')}</button>
            </div>
          )}

          {step === 2 && (
            <div className="space-y-3">
              <div className="grid sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold mb-1">{tr('Incident Date', 'சம்பவத் தேதி')}</label>
                  <input type="date" value={incidentDate} onChange={(e) => setIncidentDate(e.target.value)} className="velo-input" />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">{tr('Approximate Time', 'தோராய நேரம்')}</label>
                  <input type="time" value={incidentTime} onChange={(e) => setIncidentTime(e.target.value)} className="velo-input" />
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">{tr('Exact Location / Landmark / Route', 'துல்லியமான இடம் / அடையாளம் / வழித்தடம்')}</label>
                <input value={incidentLocation} onChange={(e) => setIncidentLocation(e.target.value)} className="velo-input" />
              </div>
              <div className="flex gap-2">
                <button type="button" onClick={() => setStep(1)} className="velo-btn-secondary text-xs">{tr('← Back', '← பின்செல்')}</button>
                <button type="button" onClick={() => setStep(3)} className="velo-btn-primary text-xs">{tr('Next: Describe Incident →', 'அடுத்து: சம்பவத்தை விவரிக்கவும் →')}</button>
              </div>
            </div>
          )}

          {step === 3 && (
            <div className="space-y-3">
              <label className="block text-xs font-semibold">
                {tr('Describe What Happened in Your Own Words (Preserved Verbatim)', 'நடந்ததை உங்கள் சொந்த வார்த்தைகளில் விவரிக்கவும் (அப்படியே பாதுகாக்கப்படும்)')}
              </label>
              <textarea
                rows={5}
                value={userDescription}
                onChange={(e) => setUserDescription(e.target.value)}
                placeholder={tr('Write facts as you experienced them (sequence of events, vehicle registration if noted, appearance or behaviour). VELO will never invent details.', 'நீங்கள் அனுபவித்த உண்மைகளை எழுதவும். VELO எந்த விவரத்தையும் தானாக உருவாக்காது.')}
                className="velo-input text-xs"
              />
              <div>
                <label className="block text-xs font-semibold mb-1">{tr('Witness Information (Optional)', 'சாட்சி விவரங்கள் (விருப்பம்)')}</label>
                <input value={witnessInfo} onChange={(e) => setWitnessInfo(e.target.value)} placeholder={tr('Co-passengers, shopkeepers, security staff...', 'சக பயணிகள், கடைக்காரர்கள், காவலர்கள்...')} className="velo-input text-xs" />
              </div>
              <div className="flex gap-2">
                <button type="button" onClick={() => setStep(2)} className="velo-btn-secondary text-xs">{tr('← Back', '← பின்செல்')}</button>
                <button type="button" onClick={() => setStep(4)} className="velo-btn-primary text-xs">{tr('Next: Evidence & Assistance →', 'அடுத்து: ஆதாரம் & உதவி →')}</button>
              </div>
            </div>
          )}

          {step === 4 && (
            <div className="space-y-3">
              <label className="block text-xs font-semibold">{tr('Supporting Evidence References (Optional)', 'துணை ஆதாரக் குறிப்புகள் (விருப்பம்)')}</label>
              <div className="flex gap-2">
                <input
                  value={evidenceInput}
                  onChange={(e) => setEvidenceInput(e.target.value)}
                  placeholder={tr('e.g., Ride booking screenshot #1234, CCTV near Metro Gate 2', 'எ.கா. பயணப் பதிவு ஸ்கிரீன்ஷாட், மெட்ரோ CCTV')}
                  className="velo-input text-xs"
                />
                <button type="button" onClick={addEvidence} className="velo-btn-secondary text-xs shrink-0">{tr('Add', 'சேர்')}</button>
              </div>
              {evidenceRefs.length > 0 && (
                <ul className="space-y-1 text-xs">
                  {evidenceRefs.map((ev, i) => (
                    <li key={i} className="velo-elevated px-3 py-1.5 flex justify-between">
                      <span>{ev}</span>
                      <button type="button" onClick={() => setEvidenceRefs((p) => p.filter((_, idx) => idx !== i))} className="text-crimson-400">{tr('Remove', 'நீக்கு')}</button>
                    </li>
                  ))}
                </ul>
              )}
              <div>
                <label className="block text-xs font-semibold mb-1">{tr('Requested Assistance', 'கோரப்படும் உதவி')}</label>
                <input
                  value={requestedAssistance}
                  onChange={(e) => setRequestedAssistance(e.target.value)}
                  placeholder={tr('e.g., Register formal complaint, preserve CCTV footage, ensure safe transit', 'எ.கா. முறையான புகார் பதிவு, CCTV காட்சிகளைப் பாதுகாத்தல்')}
                  className="velo-input text-xs"
                />
              </div>
              <label className="flex items-center gap-2 text-xs cursor-pointer">
                <input type="checkbox" checked={consentShareGuardian} onChange={(e) => setConsentShareGuardian(e.target.checked)} />
                {tr('Explicitly consent to keep this draft shareable with my guardian (off by default)', 'இந்த வரைவை என் பாதுகாவலருடன் பகிர வெளிப்படையாக ஒப்புக்கொள்கிறேன் (இயல்பாக முடக்கப்பட்டுள்ளது)')}
              </label>
              <div className="flex gap-2">
                <button type="button" onClick={() => setStep(3)} className="velo-btn-secondary text-xs">{tr('← Back', '← பின்செல்')}</button>
                <button type="button" onClick={generateDraft} className="velo-btn-primary text-xs">
                  <FileText className="w-4 h-4" />
                  {t(lang, 'la_prepare_draft')}
                </button>
              </div>
            </div>
          )}

          {step === 5 && (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <label className="text-xs font-semibold">{tr('Editable Complaint Draft (Not a Registered FIR)', 'திருத்தக்கூடிய புகார் வரைவு (பதிவு செய்யப்பட்ட FIR அல்ல)')}</label>
                <div className="flex gap-2">
                  <button type="button" onClick={downloadDraftTxt} className="velo-btn-secondary text-xs py-1.5">
                    <Download className="w-3.5 h-3.5" />
                    {t(lang, 'la_download_txt')}
                  </button>
                  <button type="button" onClick={saveEditedDraft} disabled={!activeDraft} className="velo-btn-primary text-xs py-1.5">
                    {tr('Save Changes', 'மாற்றங்களைச் சேமி')}
                  </button>
                </div>
              </div>
              <textarea
                rows={13}
                value={editableText}
                onChange={(e) => setEditableText(e.target.value)}
                className="velo-input font-mono text-xs"
              />
              <button type="button" onClick={() => setStep(6)} className="velo-btn-primary text-xs">
                {tr('Next: Locate Police Station & Official Filing →', 'அடுத்து: காவல் நிலையம் & அதிகாரப்பூர்வப் பதிவு →')}
              </button>
            </div>
          )}

          {step === 6 && (
            <div className="space-y-4 text-xs">
              <div className="velo-elevated p-3.5 space-y-1.5">
                <strong className="block text-sm">{tr('Complaint vs. Registered FIR', 'புகார் vs பதிவு செய்யப்பட்ட FIR')}</strong>
                <p className="text-[var(--text-muted)]">
                  {tr('A written complaint is your initial factual statement. A First Information Report (FIR) is officially registered by police for cognizable offences (or as a Zero FIR at any station) with an official FIR number and free copy.', 'எழுத்துப்பூர்வப் புகார் உங்கள் ஆரம்ப உண்மை அறிக்கையாகும். FIR என்பது காவல்துறையால் அதிகாரப்பூர்வமாகப் பதிவு செய்யப்படும் முதல் தகவல் அறிக்கை ஆகும்.')}
                </p>
              </div>

              <div className="space-y-2">
                <strong className="block">{tr('Nearby Police Stations (Sample Local Reference)', 'அருகிலுள்ள காவல் நிலையங்கள் (மாதிரி வழிகாட்டி)')}</strong>
                {stations.map((st) => (
                  <div key={st.id} className="velo-elevated p-3 flex items-center justify-between gap-2">
                    <div>
                      <span className="font-semibold flex items-center gap-1.5">
                        <MapPin className="w-3.5 h-3.5 text-emerald-400" />
                        {st.name}
                      </span>
                      <span className="text-[var(--text-muted)] block">{st.address} • {st.phone}</span>
                    </div>
                    <span className="font-bold text-violet-300">{st.distanceKm} km</span>
                  </div>
                ))}
              </div>

              {activeDraft && (
                <div className="velo-elevated p-3.5 space-y-2">
                  <label className="block font-semibold">{tr('Record Official Reference / CSR / FIR Number (After You File Officially)', 'அதிகாரப்பூர்வப் பதிவு எண் / CSR / FIR எண்ணைப் பதிவு செய்')}</label>
                  <div className="flex gap-2">
                    <input
                      value={officialRef}
                      onChange={(e) => setOfficialRef(e.target.value)}
                      placeholder={tr('e.g., CSR/2026/1142 or FIR No.', 'எ.கா. CSR/2026/1142 அல்லது FIR எண்')}
                      className="velo-input text-xs"
                    />
                    <button type="button" onClick={saveEditedDraft} className="velo-btn-primary text-xs shrink-0">
                      {tr('Record Reference', 'எண்ணைப் பதிவு செய்')}
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Private Drafts Sidebar */}
        <div className="velo-card p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="font-display font-bold text-sm flex items-center gap-1.5">
              <Lock className="w-4 h-4 text-emerald-400" />
              {t(lang, 'la_private_drafts')}
            </h2>
            <span className="text-[10px] text-[var(--text-muted)]">{tr('Owner-only', 'உரிமையாளர் மட்டும்')}</span>
          </div>
          {drafts.length === 0 ? (
            <p className="text-xs text-[var(--text-muted)]">{tr('No saved drafts yet. Complete steps 1–4 to prepare a private complaint draft.', 'சேமிக்கப்பட்ட வரைவுகள் இல்லை. தனிப்பட்ட வரைவை உருவாக்க படிகள் 1–4-ஐ முடிக்கவும்.')}</p>
          ) : (
            <div className="space-y-2.5">
              {drafts.map((d) => (
                <div key={d.id} className="velo-elevated p-3 text-xs space-y-1.5">
                  <div className="flex justify-between items-start gap-2">
                    <strong className="block">{d.incident_type}</strong>
                    <button onClick={() => deleteDraft(d.id)} className="text-crimson-400 p-1" title={tr('Delete draft', 'வரைவை நீக்கு')}>
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  <p className="text-[var(--text-muted)]">{d.incident_date} • {d.incident_location}</p>
                  {d.official_reference_number && (
                    <p className="text-emerald-300 font-semibold">{tr('Ref', 'குறிப்பு')}: {d.official_reference_number}</p>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      setActiveDraft(d);
                      setEditableText(d.draft_text);
                      setOfficialRef(d.official_reference_number || '');
                      setStep(5);
                    }}
                    className="velo-btn-secondary w-full text-[11px] py-1"
                  >
                    {tr('Open & Edit Draft', 'வரைவைத் திறந்து திருத்து')}
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

// Legal Awareness Centre
export function LegalAwarenessPage() {
  const { lang } = useApp();
  const tr = (en: string, ta: string) => (lang === 'ta' ? ta : en);
  const [data, setData] = useState<any | null>(null);

  useEffect(() => {
    apiRequest('/legalaid/resources').then(setData).catch(() => {});
  }, []);

  return (
    <div className="space-y-5">
      <div>
        <span className="text-xs font-bold uppercase tracking-wider text-violet-400">{t(lang, 'la_tag')}</span>
        <h1 className="font-display font-bold text-2xl">{t(lang, 'la_awareness_title')}</h1>
        <p className="text-xs text-[var(--text-muted)]">{data?.disclaimer || tr('Informational guidance only — not professional legal advice.', 'தகவல் வழிகாட்டுதல் மட்டுமே — தொழில்முறை சட்ட ஆலோசனை அல்ல.')}</p>
      </div>
      <LegalSubNav />

      {data?.officialChannels && (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {data.officialChannels.map((ch: any) => (
            <a
              key={ch.name}
              href={ch.url}
              target="_blank"
              rel="noreferrer"
              className="velo-card p-4 flex items-center justify-between gap-2 hover:border-violet-500/40 transition"
            >
              <div className="text-xs">
                <strong className="block">{ch.name}</strong>
                <span className="text-emerald-400 font-bold">{tr('Helpline', 'உதவி எண்')}: {ch.value}</span>
              </div>
              <ExternalLink className="w-4 h-4 text-violet-400 shrink-0" />
            </a>
          ))}
        </div>
      )}

      <div className="grid md:grid-cols-2 gap-4">
        {(data?.resources || []).map((res: any) => (
          <div key={res.id} className="velo-card p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-xs font-bold text-violet-300">
                <Scale className="w-4 h-4" />
                {res.jurisdiction}
              </span>
              <span className="rounded-full bg-[var(--bg-elevated)] px-2.5 py-0.5 text-[10px] font-semibold">
                {res.is_demo_directory ? tr('Demo Directory', 'மாதிரிப் பட்டியல்') : tr('Official Public Reference', 'அதிகாரப்பூர்வத் தகவல்')}
              </span>
            </div>
            <h2 className="font-display font-bold text-base">{res.title}</h2>
            <p className="text-xs text-[var(--text-muted)]">{res.summary}</p>
            <ul className="space-y-1 text-xs">
              {(res.guidance_steps || []).map((st: string, i: number) => (
                <li key={i} className="flex items-start gap-2">
                  <ShieldCheck className="w-3.5 h-3.5 text-emerald-400 shrink-0 mt-0.5" />
                  <span>{st}</span>
                </li>
              ))}
            </ul>
            <div className="pt-2 border-t border-[var(--border-subtle)] flex flex-wrap items-center justify-between gap-2 text-[11px] text-[var(--text-muted)]">
              <span className="flex items-center gap-1">
                <BookOpen className="w-3.5 h-3.5" />
                {res.source_name}
              </span>
              <span>{tr('Reviewed', 'மதிப்பாய்வு')}: {res.last_reviewed_date}</span>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
