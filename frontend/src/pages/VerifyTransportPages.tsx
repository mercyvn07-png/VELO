import { Camera, CheckCircle2, FileWarning, QrCode, ScanLine, Search, Shield, Upload } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { NavLink, useNavigate, useParams } from 'react-router-dom';
import Tesseract from 'tesseract.js';
import { DemoDisclaimerBanner, VehicleStatusBadge } from '../components/StatusBadges';
import { useApp } from '../context/AppContext';
import { t, tEnum } from '../i18n/translations';
import { apiRequest } from '../lib/api';

function VerifySubNav() {
  const { lang } = useApp();
  const tabs = [
    { to: '/app/verify', label: t(lang, 'ver_tab_1'), end: true },
    { to: '/app/verify/manual', label: t(lang, 'ver_tab_2') },
    { to: '/app/verify/driver', label: t(lang, 'ver_tab_3') },
    { to: '/app/verify/reputation', label: t(lang, 'ver_tab_4') },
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

// Shared result card used after OCR or Manual lookup
function VerificationResultPanel({ result }: { result: any }) {
  const { lang } = useApp();
  const tr = (en: string, ta: string) => (lang === 'ta' ? ta : en);
  const navigate = useNavigate();
  if (!result) return null;

  return (
    <div className="velo-card p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <span className="text-xs font-semibold text-[var(--text-muted)]">{tr('Registration Number', 'பதிவு எண்')}</span>
          <h2 className="font-display font-extrabold text-2xl tracking-wider">{result.registrationNumber}</h2>
        </div>
        <VehicleStatusBadge status={result.statusCode} />
      </div>

      <div className="velo-elevated p-3.5 text-xs space-y-1">
        <p className="font-semibold">{tr('Status Explanation', 'நிலை விளக்கம்')}</p>
        <p className="text-[var(--text-muted)]">{result.statusExplanation}</p>
        <p className="text-[11px] text-violet-300 pt-1">{tr('Source', 'ஆதாரம்')}: {result.sourceLabel}</p>
        <p className="text-[11px] text-amber-300/90">{result.disclaimer}</p>
      </div>

      {result.vehicle && (
        <div className="grid sm:grid-cols-3 gap-3 text-xs">
          <div className="velo-elevated p-3">
            <span className="text-[var(--text-muted)] block">{tr('Vehicle Type', 'வாகன வகை')}</span>
            <strong>{tEnum(lang, result.vehicle.vehicle_type)}</strong>
          </div>
          <div className="velo-elevated p-3">
            <span className="text-[var(--text-muted)] block">{tr('Make / Model', 'நிறுவனம் / மாடல்')}</span>
            <strong>{result.vehicle.make_model}</strong>
          </div>
          <div className="velo-elevated p-3">
            <span className="text-[var(--text-muted)] block">{tr('Colour', 'நிறம்')}</span>
            <strong>{result.vehicle.colour || tr('Not listed', 'குறிப்பிடப்படவில்லை')}</strong>
          </div>
        </div>
      )}

      {result.driver && (
        <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-[var(--border-subtle)]">
          <div className="text-xs">
            <span className="text-[var(--text-muted)] block">{tr('Linked Driver Record (Demo)', 'இணைக்கப்பட்ட ஓட்டுநர் பதிவு (மாதிரி)')}</span>
            <strong className="text-sm">{result.driver.full_name}</strong> ({result.driver.driver_code})
          </div>
          <div className="flex gap-2">
            <button onClick={() => navigate(`/app/verify/driver/${result.driver.id}`)} className="velo-btn-secondary text-xs">
              {tr('Driver Details', 'ஓட்டுநர் விவரங்கள்')}
            </button>
            <button onClick={() => navigate(`/app/verify/reputation/${result.driver.id}`)} className="velo-btn-primary text-xs">
              {tr('Reputation & Appeals', 'நற்பெயர் & மேல்முறையீடுகள்')}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

// Screen 11: Vehicle Number Plate Scanner (Camera + Image Upload + Tesseract.js OCR)
export function PlateScannerPage() {
  const { lang } = useApp();
  const tr = (en: string, ta: string) => (lang === 'ta' ? ta : en);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [cameraActive, setCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState('');
  const [ocrProgress, setOcrProgress] = useState<number>(0);
  const [ocrRunning, setOcrRunning] = useState(false);
  const [extractedPlate, setExtractedPlate] = useState('');
  const [rawOcrText, setRawOcrText] = useState('');
  const [lookupResult, setLookupResult] = useState<any | null>(null);
  const [demoRecords, setDemoRecords] = useState<any[]>([]);

  useEffect(() => {
    apiRequest<{ records: any[] }>('/verify/demo-records').then((r) => setDemoRecords(r.records || [])).catch(() => {});
    return () => {
      if (videoRef.current?.srcObject) {
        const stream = videoRef.current.srcObject as MediaStream;
        stream.getTracks().forEach((tr) => tr.stop());
      }
    };
  }, []);

  const startCamera = async () => {
    setCameraError('');
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } });
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        setCameraActive(true);
      }
    } catch {
      setCameraError(tr('Camera access unavailable or denied. Upload a plate photo below or switch to Manual Entry.', 'கேமரா அணுகல் கிடைக்கவில்லை அல்லது மறுக்கப்பட்டது. கீழே படத்தைப் பதிவேற்றவும் அல்லது கைமுறை உள்ளீட்டுக்குச் செல்லவும்.'));
    }
  };

  const runOcrOnSource = async (imageSource: string | HTMLCanvasElement) => {
    setOcrRunning(true);
    setOcrProgress(0);
    try {
      const { data } = await Tesseract.recognize(imageSource, 'eng', {
        logger: (m) => {
          if (m.status === 'recognizing text') setOcrProgress(Math.round(m.progress * 100));
        },
      });
      setRawOcrText(data.text.trim());
      const match = data.text.toUpperCase().replace(/[^A-Z0-9]/g, '').match(/[A-Z]{2}[0-9]{1,2}[A-Z]{1,3}[0-9]{3,4}/);
      if (match) setExtractedPlate(match[0]);
      else setExtractedPlate(data.text.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 12));
    } finally {
      setOcrRunning(false);
    }
  };

  const captureFromCamera = async () => {
    if (!videoRef.current || !canvasRef.current) return;
    const video = videoRef.current;
    const canvas = canvasRef.current;
    canvas.width = video.videoWidth || 640;
    canvas.height = video.videoHeight || 360;
    const ctx = canvas.getContext('2d');
    ctx?.drawImage(video, 0, 0, canvas.width, canvas.height);
    await runOcrOnSource(canvas);
  };

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const url = URL.createObjectURL(file);
    await runOcrOnSource(url);
  };

  const generateSamplePlateCanvas = async (plateText: string) => {
    const canvas = canvasRef.current || document.createElement('canvas');
    canvas.width = 420;
    canvas.height = 120;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, 420, 120);
      ctx.strokeStyle = '#111827';
      ctx.lineWidth = 6;
      ctx.strokeRect(8, 8, 404, 104);
      ctx.fillStyle = '#0B1120';
      ctx.font = 'bold 48px monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(plateText, 210, 62);
    }
    await runOcrOnSource(canvas);
  };

  const confirmAndVerify = async (plateToCheck?: string) => {
    const target = plateToCheck || extractedPlate;
    if (!target.trim()) return;
    const res = await apiRequest('/verify/lookup', {
      method: 'POST',
      body: JSON.stringify({ registrationNumber: target }),
    });
    setLookupResult(res);
  };

  return (
    <div className="space-y-5">
      <div>
        <h1 className="font-display font-bold text-2xl">{t(lang, 'ver_ocr_title')}</h1>
        <p className="text-xs text-[var(--text-muted)]">{t(lang, 'ver_ocr_sub')}</p>
      </div>
      <VerifySubNav />
      <DemoDisclaimerBanner text={tr('VELO uses an adapter-based architecture. Demo records below simulate Green, Yellow, Red, and Grey statuses; live Vahan/Uber/Ola private databases are not connected.', 'VELO அடாப்டர் அடிப்படையிலான கட்டமைப்பைப் பயன்படுத்துகிறது. கீழே உள்ள மாதிரிப் பதிவுகள் பச்சை, மஞ்சள், சிவப்பு, சாம்பல் நிலைகளைக் காட்டுகின்றன; நேரடி Vahan/Uber/Ola தரவுத்தளங்கள் இணைக்கப்படவில்லை.')} />

      <div className="grid lg:grid-cols-2 gap-6">
        <div className="velo-card p-5 space-y-4">
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={startCamera} className="velo-btn-primary text-xs">
              <Camera className="w-4 h-4" />
              {t(lang, 'ver_open_camera')}
            </button>
            <label className="velo-btn-secondary text-xs cursor-pointer">
              <Upload className="w-4 h-4" />
              {t(lang, 'ver_upload_plate')}
              <input type="file" accept="image/*" onChange={handleImageUpload} className="hidden" />
            </label>
            <button type="button" onClick={() => generateSamplePlateCanvas('TN 09 AB 1234')} className="velo-btn-secondary text-xs">
              <ScanLine className="w-4 h-4 text-violet-400" />
              {t(lang, 'ver_test_ocr')}
            </button>
          </div>

          {cameraError && <p className="text-xs text-amber-400">{cameraError}</p>}

          <div className="relative rounded-xl overflow-hidden bg-black/50 border border-[var(--border-subtle)] min-h-[180px] flex items-center justify-center">
            <video ref={videoRef} autoPlay playsInline className={`w-full max-h-60 object-cover ${cameraActive ? 'block' : 'hidden'}`} />
            {!cameraActive && (
              <p className="text-xs text-[var(--text-muted)] p-6 text-center">
                {tr('Camera preview appears here when enabled, or click "Test OCR on Sample Plate" to test Tesseract.js extraction directly.', 'கேமரா இயக்கப்படும்போது முன்னோட்டம் இங்கே தோன்றும், அல்லது "மாதிரிப் பலகையில் OCR சோதனை" என்பதைக் கிளிக் செய்யவும்.')}
              </p>
            )}
          </div>
          <canvas ref={canvasRef} className="hidden" />

          {cameraActive && (
            <button type="button" onClick={captureFromCamera} className="velo-btn-primary w-full text-xs">
              {tr('Capture Frame & Run OCR', 'படம் பிடித்து OCR இயக்கு')}
            </button>
          )}

          {ocrRunning && (
            <div className="text-xs text-violet-300">{tr('Running Tesseract.js OCR...', 'Tesseract.js OCR இயக்கப்படுகிறது...')} {ocrProgress}%</div>
          )}

          <div className="space-y-2 pt-2 border-t border-[var(--border-subtle)]">
            <label className="block text-xs font-semibold">{tr('Extracted Plate (Confirm or Correct Before Checking)', 'கண்டறியப்பட்ட எண் (சரிபார்ப்பதற்கு முன் உறுதிப்படுத்தவும்)')}</label>
            <div className="flex gap-2">
              <input
                value={extractedPlate}
                onChange={(e) => setExtractedPlate(e.target.value.toUpperCase())}
                placeholder={tr('e.g. TN09AB1234', 'எ.கா. TN09AB1234')}
                className="velo-input font-mono font-bold tracking-wider uppercase"
              />
              <button type="button" onClick={() => confirmAndVerify()} className="velo-btn-primary shrink-0">
                <CheckCircle2 className="w-4 h-4" />
                {t(lang, 'ver_verify_btn')}
              </button>
            </div>
            {rawOcrText && <p className="text-[11px] text-[var(--text-muted)]">{tr('Raw OCR output', 'OCR வெளியீடு')}: {rawOcrText}</p>}
          </div>

          <div className="pt-2 space-y-2">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">{tr('Quick Demo Plates (All 4 Statuses)', 'விரைவு மாதிரிப் பலகைகள் (4 நிலைகள்)')}</p>
            <div className="flex flex-wrap gap-2">
              {demoRecords.map((rec) => (
                <button
                  key={rec.id}
                  type="button"
                  onClick={() => {
                    setExtractedPlate(rec.registration_number);
                    confirmAndVerify(rec.registration_number);
                  }}
                  className="velo-btn-secondary text-xs py-1.5 px-3"
                >
                  {rec.registration_number} ({rec.verification_status})
                </button>
              ))}
            </div>
          </div>
        </div>

        <div>
          {lookupResult ? (
            <VerificationResultPanel result={lookupResult} />
          ) : (
            <div className="velo-card p-8 text-center text-sm text-[var(--text-muted)]">
              {tr('Scan a plate or select a demo plate on the left to view vehicle verification status, source transparency, and driver accountability details.', 'வாகன சரிபார்ப்பு நிலை, ஆதார வெளிப்படைத்தன்மை மற்றும் ஓட்டுநர் விவரங்களைக் காண இடதுபுறத்தில் உள்ள பலகையை ஸ்கேன் செய்யவும் அல்லது தேர்ந்தெடுக்கவும்.')}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

// Screen 12: Manual Vehicle & QR Entry
export function ManualVehicleEntryPage() {
  const { lang } = useApp();
  const tr = (en: string, ta: string) => (lang === 'ta' ? ta : en);
  const [plate, setPlate] = useState('');
  const [qrToken, setQrToken] = useState('VELO-QR-TN01CD5678');
  const [result, setResult] = useState<any | null>(null);
  const [error, setError] = useState('');

  const handlePlateLookup = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    try {
      const res = await apiRequest('/verify/lookup', { method: 'POST', body: JSON.stringify({ registrationNumber: plate }) });
      setResult(res);
    } catch (err: any) {
      setError(err.message);
    }
  };

  const handleQrLookup = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    try {
      const res = await apiRequest(`/verify/qr/${encodeURIComponent(qrToken)}`);
      setResult(res);
    } catch (err: any) {
      setError(err.message);
    }
  };

  return (
    <div className="space-y-5">
      <div>
        <h1 className="font-display font-bold text-2xl">{t(lang, 'ver_manual_title')}</h1>
        <p className="text-xs text-[var(--text-muted)]">{tr('Fallback when camera access is unavailable or when scanning a driver QR badge token.', 'கேமரா இல்லாதபோது அல்லது ஓட்டுநரின் QR குறியீட்டைச் சரிபார்க்க இதைப் பயன்படுத்தவும்.')}</p>
      </div>
      <VerifySubNav />

      {error && <div className="rounded-xl bg-crimson-500/15 border border-crimson-500/30 p-3 text-xs text-crimson-300">{error}</div>}

      <div className="grid lg:grid-cols-2 gap-6">
        <div className="space-y-4">
          <form onSubmit={handlePlateLookup} className="velo-card p-5 space-y-3">
            <h2 className="font-display font-bold text-sm">{tr('Enter Registration Plate Manually', 'வாகனப் பதிவு எண்ணை உள்ளிடவும்')}</h2>
            <input required value={plate} onChange={(e) => setPlate(e.target.value.toUpperCase())} placeholder={tr('e.g. TN10EF9012', 'எ.கா. TN10EF9012')} className="velo-input font-mono uppercase" />
            <button type="submit" className="velo-btn-primary w-full text-xs">
              <Search className="w-4 h-4" />
              {tr('Check Registration Record', 'பதிவு விவரத்தைச் சரிபார்')}
            </button>
          </form>

          <form onSubmit={handleQrLookup} className="velo-card p-5 space-y-3">
            <h2 className="font-display font-bold text-sm">{tr('Verify Driver QR Identity Token', 'ஓட்டுநர் QR அடையாளக் குறியீட்டைச் சரிபார்')}</h2>
            <input required value={qrToken} onChange={(e) => setQrToken(e.target.value)} className="velo-input font-mono text-xs" />
            <button type="submit" className="velo-btn-secondary w-full text-xs">
              <QrCode className="w-4 h-4 text-violet-400" />
              {tr('Verify QR Token', 'QR குறியீட்டைச் சரிபார்')}
            </button>
          </form>
        </div>

        <div>{result && <VerificationResultPanel result={result} />}</div>
      </div>
    </div>
  );
}

// Screen 13: Driver Verification Details
export function DriverDetailsPage() {
  const { lang } = useApp();
  const tr = (en: string, ta: string) => (lang === 'ta' ? ta : en);
  const { driverId } = useParams();
  const [drivers, setDrivers] = useState<any[]>([]);
  const [selectedId, setSelectedId] = useState(driverId || '55555555-5555-4555-8555-555555555501');
  const [detail, setDetail] = useState<any | null>(null);

  useEffect(() => {
    apiRequest<{ records: any[] }>('/verify/demo-records').then((r) => setDrivers(r.records.filter((x) => x.driver_id))).catch(() => {});
  }, []);

  useEffect(() => {
    if (selectedId) {
      apiRequest(`/verify/drivers/${selectedId}`).then(setDetail).catch(() => {});
    }
  }, [selectedId]);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="font-display font-bold text-2xl">{t(lang, 'ver_driver_title')}</h1>
          <p className="text-xs text-[var(--text-muted)]">{tr('Adapter-backed identity verification records with transparent source attribution.', 'ஆதார வெளிப்படைத்தன்மையுடன் கூடிய அடையாளச் சரிபார்ப்புப் பதிவுகள்.')}</p>
        </div>
        <select value={selectedId} onChange={(e) => setSelectedId(e.target.value)} className="velo-input w-auto text-xs">
          {drivers.map((d) => (
            <option key={d.driver_id} value={d.driver_id}>{d.driver_name} ({d.registration_number})</option>
          ))}
        </select>
      </div>
      <VerifySubNav />

      {detail && (
        <div className="grid lg:grid-cols-2 gap-6">
          <div className="velo-card p-5 space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="font-display font-bold text-xl">{detail.driver.full_name}</h2>
                <p className="text-xs text-[var(--text-muted)]">{tr('Driver ID', 'ஓட்டுநர் ID')}: {detail.driver.driver_code} • QR: {detail.driver.qr_token}</p>
              </div>
              <VehicleStatusBadge status={detail.driver.status_code} />
            </div>
            <div className="velo-elevated p-3.5 text-xs">
              <p className="font-semibold mb-1">{tr('Assessment Explanation', 'மதிப்பீட்டு விளக்கம்')}</p>
              <p className="text-[var(--text-muted)]">{detail.driver.status_explanation}</p>
            </div>
            {detail.vehicle && (
              <div className="velo-elevated p-3.5 text-xs">
                <p className="font-semibold mb-1">{tr('Registered Vehicle', 'பதிவு செய்யப்பட்ட வாகனம்')}</p>
                <p>{detail.vehicle.registration_number} — {detail.vehicle.make_model} ({detail.vehicle.colour})</p>
              </div>
            )}
          </div>

          <div className="velo-card p-5 space-y-3">
            <h3 className="font-display font-bold text-sm flex items-center gap-2">
              <Shield className="w-4 h-4 text-violet-400" />
              {tr('Verification Audit Records', 'சரிபார்ப்பு தணிக்கைப் பதிவுகள்')}
            </h3>
            {detail.verifications.map((v: any) => (
              <div key={v.id} className="velo-elevated p-3 text-xs space-y-1">
                <div className="flex justify-between font-semibold">
                  <span>{v.source_name}</span>
                  <span className="uppercase">{v.result_status}</span>
                </div>
                <p className="text-[var(--text-muted)]">{v.notes}</p>
                <p className="text-[10px] text-[var(--text-muted)]">{v.verified_at}</p>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

// Screen 14: Driver Reputation, Feedback & Appeals
export function DriverReputationPage() {
  const { lang } = useApp();
  const tr = (en: string, ta: string) => (lang === 'ta' ? ta : en);
  const { driverId } = useParams();
  const [selectedId, setSelectedId] = useState(driverId || '55555555-5555-4555-8555-555555555502');
  const [drivers, setDrivers] = useState<any[]>([]);
  const [detail, setDetail] = useState<any | null>(null);
  const [fbType, setFbType] = useState<'positive' | 'complaint'>('positive');
  const [fbCategory, setFbCategory] = useState('safe_driving');
  const [fbSummary, setFbSummary] = useState('');
  const [appealBy, setAppealBy] = useState('');
  const [appealReason, setAppealReason] = useState('');
  const [message, setMessage] = useState('');

  const loadDriver = () => {
    apiRequest(`/verify/drivers/${selectedId}`).then(setDetail).catch(() => {});
  };

  useEffect(() => {
    apiRequest<{ records: any[] }>('/verify/demo-records').then((r) => setDrivers(r.records.filter((x) => x.driver_id))).catch(() => {});
  }, []);

  useEffect(() => {
    loadDriver();
  }, [selectedId]);

  const submitFeedback = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await apiRequest<{ message: string }>(`/verify/drivers/${selectedId}/feedback`, {
      method: 'POST',
      body: JSON.stringify({ feedbackType: fbType, category: fbCategory, summary: fbSummary }),
    });
    setMessage(res.message);
    setFbSummary('');
    loadDriver();
  };

  const submitAppeal = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await apiRequest<{ message: string }>(`/verify/drivers/${selectedId}/appeals`, {
      method: 'POST',
      body: JSON.stringify({ submittedBy: appealBy, appealReason }),
    });
    setMessage(res.message);
    setAppealBy('');
    setAppealReason('');
    loadDriver();
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="font-display font-bold text-2xl">{t(lang, 'ver_rep_title')}</h1>
          <p className="text-xs text-[var(--text-muted)]">{tr('Unverified complaints remain marked Under Review and are never published as a blacklist.', 'சரிபார்க்கப்படாத புகார்கள் "பரிசீலனையில்" என மட்டுமே இருக்கும்; அவை கருப்புப் பட்டியலாக வெளியிடப்படாது.')}</p>
        </div>
        <select value={selectedId} onChange={(e) => setSelectedId(e.target.value)} className="velo-input w-auto text-xs">
          {drivers.map((d) => (
            <option key={d.driver_id} value={d.driver_id}>{d.driver_name}</option>
          ))}
        </select>
      </div>
      <VerifySubNav />

      {message && <div className="rounded-xl bg-emerald-500/15 border border-emerald-500/30 p-3 text-xs text-emerald-300">{message}</div>}

      {detail && (
        <>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
            {[
              { label: tr('Verified Positive', 'நேர்மறை மதிப்பீடுகள்'), val: detail.driver.positive_feedback_count, cls: 'text-emerald-400' },
              { label: tr('Complaints Received', 'பெறப்பட்ட புகார்கள்'), val: detail.driver.complaints_received, cls: 'text-[var(--text-primary)]' },
              { label: tr('Under Review', 'பரிசீலனையில்'), val: detail.driver.complaints_under_review, cls: 'text-amber-400' },
              { label: tr('Corroborated', 'உறுதிப்படுத்தப்பட்டவை'), val: detail.driver.corroborated_incidents, cls: 'text-crimson-400' },
              { label: tr('Resolved', 'தீர்க்கப்பட்டவை'), val: detail.driver.resolved_complaints, cls: 'text-emerald-300' },
              { label: tr('Disputed', 'மறுக்கப்பட்டவை'), val: detail.driver.disputed_complaints, cls: 'text-violet-300' },
            ].map((stat) => (
              <div key={stat.label} className="velo-card p-3.5 text-center">
                <span className="text-[11px] text-[var(--text-muted)] block">{stat.label}</span>
                <strong className={`text-xl font-display ${stat.cls}`}>{stat.val}</strong>
              </div>
            ))}
          </div>

          <div className="grid lg:grid-cols-2 gap-6">
            <div className="velo-card p-5 space-y-4">
              <h2 className="font-display font-bold text-base">{tr('Feedback History', 'கருத்து வரலாறு')}</h2>
              <div className="space-y-2.5">
                {detail.feedback.map((f: any) => (
                  <div key={f.id} className="velo-elevated p-3 text-xs space-y-1">
                    <div className="flex justify-between font-semibold">
                      <span className="capitalize">{f.feedback_type === 'positive' ? tr('Positive', 'நேர்மறை') : tr('Complaint', 'புகார்')} • {f.category.replace('_', ' ')}</span>
                      <span className="text-violet-300 uppercase">{tEnum(lang, f.review_status)}</span>
                    </div>
                    <p className="text-[var(--text-muted)]">{f.summary}</p>
                  </div>
                ))}
              </div>

              <form onSubmit={submitFeedback} className="pt-3 border-t border-[var(--border-subtle)] space-y-2.5">
                <h3 className="text-xs font-bold">{tr('Submit Passenger Feedback', 'பயணி கருத்தைச் சமர்ப்பி')}</h3>
                <div className="grid grid-cols-2 gap-2">
                  <select value={fbType} onChange={(e) => setFbType(e.target.value as any)} className="velo-input text-xs">
                    <option value="positive">{tr('Positive Feedback', 'நேர்மறை கருத்து')}</option>
                    <option value="complaint">{tr('Report Complaint (Under Review)', 'புகார் அளி (பரிசீலனையில்)')}</option>
                  </select>
                  <input value={fbCategory} onChange={(e) => setFbCategory(e.target.value)} placeholder={tr('Category', 'வகை')} className="velo-input text-xs" />
                </div>
                <textarea required minLength={10} value={fbSummary} onChange={(e) => setFbSummary(e.target.value)} placeholder={tr('Describe your experience objectively...', 'உங்கள் அனுபவத்தைத் தெளிவாக விவரிக்கவும்...')} className="velo-input text-xs" rows={2} />
                <button type="submit" className="velo-btn-primary text-xs">{tr('Submit Feedback', 'கருத்தைச் சமர்ப்பி')}</button>
              </form>
            </div>

            <div className="velo-card p-5 space-y-4">
              <h2 className="font-display font-bold text-base flex items-center gap-2">
                <FileWarning className="w-4 h-4 text-amber-400" />
                {tr('Driver Response & Appeal Workflow', 'ஓட்டுநர் பதில் & மேல்முறையீட்டுச் செயல்முறை')}
              </h2>
              <div className="space-y-2.5">
                {detail.appeals.map((a: any) => (
                  <div key={a.id} className="velo-elevated p-3 text-xs space-y-1">
                    <div className="flex justify-between font-semibold">
                      <span>{a.submitted_by}</span>
                      <span className="uppercase text-amber-300">{tEnum(lang, a.status)}</span>
                    </div>
                    <p className="text-[var(--text-muted)]">{a.appeal_reason}</p>
                    {a.reviewer_notes && <p className="text-emerald-300">{tr('Moderator note', 'மதிப்பாய்வாளர் குறிப்பு')}: {a.reviewer_notes}</p>}
                  </div>
                ))}
              </div>

              <form onSubmit={submitAppeal} className="pt-3 border-t border-[var(--border-subtle)] space-y-2.5">
                <h3 className="text-xs font-bold">{tr('Submit Driver / Provider Appeal', 'ஓட்டுநர் / சேவையாளர் மேல்முறையீட்டைச் சமர்ப்பி')}</h3>
                <input required value={appealBy} onChange={(e) => setAppealBy(e.target.value)} placeholder={tr('Driver or Fleet Representative Name', 'ஓட்டுநர் அல்லது நிறுவனப் பிரதிநிதி பெயர்')} className="velo-input text-xs" />
                <textarea required minLength={10} value={appealReason} onChange={(e) => setAppealReason(e.target.value)} placeholder={tr('Provide appeal explanation and supporting details...', 'மேல்முறையீட்டு விளக்கம் மற்றும் ஆதார விவரங்களை அளிக்கவும்...')} className="velo-input text-xs" rows={3} />
                <button type="submit" className="velo-btn-secondary text-xs">{tr('Submit Appeal for Moderator Review', 'மதிப்பாய்வாளர் ஆய்வுக்கு மேல்முறையீட்டைச் சமர்ப்பி')}</button>
              </form>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
