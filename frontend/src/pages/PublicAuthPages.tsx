import {
  AlertOctagon,
  ArrowRight,
  CheckCircle2,
  Compass,
  Eye,
  Globe,
  Lock,
  Navigation,
  Phone,
  ScanLine,
  Shield,
  ShieldCheck,
  Users,
} from 'lucide-react';
import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { DemoDisclaimerBanner } from '../components/StatusBadges';
import { useApp } from '../context/AppContext';
import { t } from '../i18n/translations';
import { apiRequest } from '../lib/api';

function PublicLangButton() {
  const { lang, setLang } = useApp();
  return (
    <button
      type="button"
      onClick={() => setLang(lang === 'en' ? 'ta' : 'en')}
      className="inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold bg-[var(--bg-elevated)] border border-[var(--border-subtle)]"
    >
      <Globe className="w-3.5 h-3.5 text-violet-400" />
      {lang === 'en' ? 'EN / தமிழ்' : 'தமிழ் / EN'}
    </button>
  );
}

// Screen 1: Landing Page
export function LandingPage() {
  const { lang } = useApp();
  return (
    <div className="min-h-screen bg-[var(--bg-app)] text-[var(--text-primary)]">
      <nav className="max-w-7xl mx-auto px-5 py-4 flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-violet-600 to-indigo-700 flex items-center justify-center text-white font-display font-extrabold text-lg shadow-lg shadow-violet-600/30">
            V
          </div>
          <div>
            <span className="font-display font-extrabold text-xl tracking-tight">{t(lang, 'app_name')}</span>
            <span className="block text-[11px] text-[var(--text-muted)]">{t(lang, 'tagline')}</span>
          </div>
        </div>
        <div className="flex items-center gap-2.5">
          <PublicLangButton />
          <Link to="/login" className="velo-btn-secondary">
            {t(lang, 'sign_in')}
          </Link>
          <Link to="/signup" className="velo-btn-primary">
            {t(lang, 'get_started')}
          </Link>
        </div>
      </nav>

      <header className="max-w-7xl mx-auto px-5 pt-10 pb-14 grid lg:grid-cols-2 gap-10 items-center">
        <div className="space-y-6">
          <span className="inline-flex items-center gap-2 rounded-full border border-violet-500/30 bg-violet-500/10 px-3.5 py-1.5 text-xs font-semibold text-violet-300">
            <ShieldCheck className="w-4 h-4 text-violet-400" />
            {t(lang, 'landing_pill')}
          </span>
          <h1 className="font-display font-extrabold text-4xl sm:text-5xl leading-tight tracking-tight">
            {t(lang, 'landing_h1_pre')}{' '}
            <span className="text-transparent bg-clip-text bg-gradient-to-r from-violet-400 to-lavender-200">
              {t(lang, 'landing_h1_accent')}
            </span>{' '}
            {t(lang, 'landing_h1_post')}
          </h1>
          <p className="text-base sm:text-lg text-[var(--text-muted)] max-w-xl">{t(lang, 'landing_desc')}</p>
          <div className="flex flex-wrap gap-3">
            <Link to="/login" className="velo-btn-primary px-6 py-3 text-base">
              {t(lang, 'landing_launch_demo')}
              <ArrowRight className="w-4 h-4" />
            </Link>
            <Link to="/signup" className="velo-btn-secondary px-6 py-3 text-base">
              {t(lang, 'landing_create_account')}
            </Link>
          </div>
          <DemoDisclaimerBanner />
        </div>

        <div className="grid sm:grid-cols-2 gap-4">
          {[
            { icon: Compass, title: t(lang, 'landing_card_planner_t'), desc: t(lang, 'landing_card_planner_d') },
            { icon: ScanLine, title: t(lang, 'landing_card_verify_t'), desc: t(lang, 'landing_card_verify_d') },
            { icon: Navigation, title: t(lang, 'landing_card_journey_t'), desc: t(lang, 'landing_card_journey_d') },
            { icon: Users, title: t(lang, 'landing_card_circle_t'), desc: t(lang, 'landing_card_circle_d') },
            { icon: AlertOctagon, title: t(lang, 'landing_card_sos_t'), desc: t(lang, 'landing_card_sos_d') },
            { icon: Shield, title: t(lang, 'landing_card_comm_t'), desc: t(lang, 'landing_card_comm_d') },
          ].map((card) => {
            const Icon = card.icon;
            return (
              <div key={card.title} className="velo-card p-5 space-y-2 hover:border-violet-500/40 transition">
                <div className="w-10 h-10 rounded-xl bg-violet-500/15 text-violet-400 flex items-center justify-center">
                  <Icon className="w-5 h-5" />
                </div>
                <h3 className="font-display font-bold text-base">{card.title}</h3>
                <p className="text-xs text-[var(--text-muted)] leading-relaxed">{card.desc}</p>
              </div>
            );
          })}
        </div>
      </header>
    </div>
  );
}

// Screen 2: Login Page
export function LoginPage() {
  const { loginWithCredentials, lang } = useApp();
  const navigate = useNavigate();
  const [email, setEmail] = useState('ananya@velo.demo');
  const [password, setPassword] = useState('VeloDemo@2026');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const [forgotMode, setForgotMode] = useState(false);
  const [resetCode, setResetCode] = useState('VELO-RESET-2026');
  const [newPassword, setNewPassword] = useState('');
  const [resetMessage, setResetMessage] = useState('');

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const user = await loginWithCredentials(email, password);
      if (user.role === 'guardian') navigate('/guardian');
      else if (user.role === 'admin') navigate('/admin');
      else navigate(user.onboardingCompleted ? '/app/home' : '/onboarding');
    } catch (err: any) {
      setError(err.message || 'Login failed');
    } finally {
      setSubmitting(false);
    }
  };

  const quickLogin = async (demoEmail: string, demoPass: string) => {
    setEmail(demoEmail);
    setPassword(demoPass);
    setError('');
    setSubmitting(true);
    try {
      const user = await loginWithCredentials(demoEmail, demoPass);
      if (user.role === 'guardian') navigate('/guardian');
      else if (user.role === 'admin') navigate('/admin');
      else navigate('/app/home');
    } catch (err: any) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleForgot = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setResetMessage('');
    try {
      if (!newPassword) {
        const res = await apiRequest<{ message: string }>('/auth/forgot-password', {
          method: 'POST',
          body: JSON.stringify({ email }),
        });
        setResetMessage(res.message);
      } else {
        const res = await apiRequest<{ message: string }>('/auth/reset-password', {
          method: 'POST',
          body: JSON.stringify({ email, resetCode, newPassword }),
        });
        setResetMessage(res.message);
        setForgotMode(false);
      }
    } catch (err: any) {
      setError(err.message);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-4 bg-[var(--bg-app)]">
      <div className="w-full max-w-md space-y-5">
        <div className="flex justify-end">
          <PublicLangButton />
        </div>
        <div className="text-center space-y-2">
          <Link to="/" className="inline-flex items-center gap-2">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-violet-600 to-indigo-700 flex items-center justify-center text-white font-display font-extrabold">
              V
            </div>
            <span className="font-display font-extrabold text-2xl">{t(lang, 'app_name')}</span>
          </Link>
          <p className="text-sm text-[var(--text-muted)]">{t(lang, 'login_subtitle')}</p>
        </div>

        <div className="velo-card p-6 space-y-5">
          {error && <div className="rounded-xl bg-crimson-500/15 border border-crimson-500/30 p-3 text-xs text-crimson-300">{error}</div>}
          {resetMessage && <div className="rounded-xl bg-emerald-500/15 border border-emerald-500/30 p-3 text-xs text-emerald-300">{resetMessage}</div>}

          {!forgotMode ? (
            <form onSubmit={handleLogin} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold mb-1.5">{t(lang, 'email_address')}</label>
                <input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} className="velo-input" />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1.5">{t(lang, 'password')}</label>
                <input type="password" required value={password} onChange={(e) => setPassword(e.target.value)} className="velo-input" />
              </div>
              <div className="flex justify-between items-center text-xs">
                <button type="button" onClick={() => setForgotMode(true)} className="text-violet-400 hover:underline">
                  {t(lang, 'forgot_password')}
                </button>
                <Link to="/signup" className="text-violet-400 hover:underline">
                  {t(lang, 'create_account')}
                </Link>
              </div>
              <button type="submit" disabled={submitting} className="w-full velo-btn-primary">
                <Lock className="w-4 h-4" />
                {submitting ? t(lang, 'signing_in') : t(lang, 'sign_in')}
              </button>
            </form>
          ) : (
            <form onSubmit={handleForgot} className="space-y-3">
              <h2 className="font-display font-bold text-base">{t(lang, 'reset_password')}</h2>
              <input type="email" required placeholder={t(lang, 'email_address')} value={email} onChange={(e) => setEmail(e.target.value)} className="velo-input" />
              <input type="text" placeholder="VELO-RESET-2026" value={resetCode} onChange={(e) => setResetCode(e.target.value)} className="velo-input" />
              <input type="password" placeholder={t(lang, 'password_min8')} value={newPassword} onChange={(e) => setNewPassword(e.target.value)} className="velo-input" />
              <div className="flex gap-2">
                <button type="submit" className="flex-1 velo-btn-primary">{newPassword ? t(lang, 'update_password') : t(lang, 'request_code')}</button>
                <button type="button" onClick={() => setForgotMode(false)} className="velo-btn-secondary">{t(lang, 'back')}</button>
              </div>
            </form>
          )}

          <div className="pt-4 border-t border-[var(--border-subtle)] space-y-2.5">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
              {t(lang, 'instant_demo_accounts')}
            </p>
            <div className="grid grid-cols-3 gap-2">
              <button type="button" onClick={() => quickLogin('ananya@velo.demo', 'VeloDemo@2026')} className="velo-btn-secondary text-xs py-2 px-2">
                {t(lang, 'role_passenger')}
              </button>
              <button type="button" onClick={() => quickLogin('meera@velo.demo', 'VeloDemo@2026')} className="velo-btn-secondary text-xs py-2 px-2">
                <Eye className="w-3.5 h-3.5 text-violet-400" />
                {t(lang, 'role_guardian')}
              </button>
              <button type="button" onClick={() => quickLogin('admin@velo.demo', 'VeloAdmin@2026')} className="velo-btn-secondary text-xs py-2 px-2">
                {t(lang, 'role_admin')}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

// Screen 3: Sign-Up + OTP Verification
export function SignupPage() {
  const { setSessionFromAuth, lang, setLang } = useApp();
  const navigate = useNavigate();
  const [step, setStep] = useState<'form' | 'otp'>('form');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('+91');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState<'passenger' | 'guardian'>('passenger');
  const [preferredLanguage, setPreferredLanguage] = useState<'en' | 'ta'>(lang);
  const [privacyAccepted, setPrivacyAccepted] = useState(false);
  const [otp, setOtp] = useState('123456');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!privacyAccepted) {
      setError(t(lang, 'accept_privacy_err'));
      return;
    }
    setError('');
    setSubmitting(true);
    try {
      const res = await apiRequest<any>('/auth/register', {
        method: 'POST',
        body: JSON.stringify({ email, phone, password, fullName, role, preferredLanguage, privacyAccepted: true }),
      });
      setSessionFromAuth(res.token, res.user);
      setLang(preferredLanguage);
      setStep('otp');
    } catch (err: any) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    try {
      await apiRequest('/auth/verify-otp', { method: 'POST', body: JSON.stringify({ otp }) });
      navigate(role === 'guardian' ? '/guardian' : '/onboarding');
    } catch (err: any) {
      setError(err.message);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-4 bg-[var(--bg-app)]">
      <div className="w-full max-w-md space-y-3">
        <div className="flex justify-end">
          <PublicLangButton />
        </div>
        <div className="velo-card p-6 space-y-5">
          <div>
            <h1 className="font-display font-bold text-2xl">{step === 'form' ? t(lang, 'signup_title') : t(lang, 'signup_otp_title')}</h1>
            <p className="text-xs text-[var(--text-muted)] mt-1">
              {step === 'form' ? t(lang, 'signup_sub') : t(lang, 'signup_otp_sub')}
            </p>
          </div>

          {error && <div className="rounded-xl bg-crimson-500/15 border border-crimson-500/30 p-3 text-xs text-crimson-300">{error}</div>}

          {step === 'form' ? (
            <form onSubmit={handleRegister} className="space-y-3.5">
              <div>
                <label className="block text-xs font-semibold mb-1">{t(lang, 'full_name')}</label>
                <input required value={fullName} onChange={(e) => setFullName(e.target.value)} className="velo-input" placeholder="e.g. Divya Natarajan" />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">{t(lang, 'email')}</label>
                <input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} className="velo-input" placeholder="you@example.com" />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold mb-1">{t(lang, 'phone_number')}</label>
                  <input required value={phone} onChange={(e) => setPhone(e.target.value)} className="velo-input" />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">{t(lang, 'account_role')}</label>
                  <select value={role} onChange={(e) => setRole(e.target.value as any)} className="velo-input">
                    <option value="passenger">{t(lang, 'role_passenger_full')}</option>
                    <option value="guardian">{t(lang, 'role_guardian_full')}</option>
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold mb-1">{t(lang, 'password_min8')}</label>
                  <input type="password" required minLength={8} value={password} onChange={(e) => setPassword(e.target.value)} className="velo-input" />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">{t(lang, 'preferred_language')}</label>
                  <select value={preferredLanguage} onChange={(e) => setPreferredLanguage(e.target.value as any)} className="velo-input">
                    <option value="en">English</option>
                    <option value="ta">தமிழ் (Tamil)</option>
                  </select>
                </div>
              </div>
              <label className="flex items-start gap-2.5 text-xs text-[var(--text-muted)] cursor-pointer pt-1">
                <input type="checkbox" checked={privacyAccepted} onChange={(e) => setPrivacyAccepted(e.target.checked)} className="mt-0.5 rounded" />
                <span>{t(lang, 'accept_privacy')}</span>
              </label>
              <button type="submit" disabled={submitting} className="w-full velo-btn-primary">
                {submitting ? t(lang, 'creating_account') : t(lang, 'continue_otp')}
              </button>
              <p className="text-center text-xs text-[var(--text-muted)]">
                {t(lang, 'already_registered')} <Link to="/login" className="text-violet-400 hover:underline">{t(lang, 'sign_in')}</Link>
              </p>
            </form>
          ) : (
            <form onSubmit={handleVerifyOtp} className="space-y-4">
              <div className="velo-elevated p-3 text-xs text-[var(--text-muted)] flex items-center gap-2">
                <Phone className="w-4 h-4 text-violet-400" />
                {t(lang, 'demo_otp_hint', { phone })}
              </div>
              <input value={otp} onChange={(e) => setOtp(e.target.value)} maxLength={6} className="velo-input text-center tracking-widest text-lg font-bold" />
              <button type="submit" className="w-full velo-btn-primary">
                <CheckCircle2 className="w-4 h-4" />
                {t(lang, 'verify_continue')}
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}

// Screen 4: Onboarding Wizard
export function OnboardingPage() {
  const { lang, setLang, highContrast, setHighContrast, fontScale, setFontScale, refreshSession } = useApp();
  const navigate = useNavigate();
  const [contactName, setContactName] = useState('');
  const [contactPhone, setContactPhone] = useState('');
  const [relationship, setRelationship] = useState('Mother');
  const [locationConsent, setLocationConsent] = useState(true);
  const [saving, setSaving] = useState(false);

  const finishOnboarding = async (skipContact = false) => {
    setSaving(true);
    try {
      if (!skipContact && contactName.trim() && contactPhone.trim()) {
        await apiRequest('/emergency/contacts', {
          method: 'POST',
          body: JSON.stringify({ name: contactName, phone: contactPhone, relationship, isPrimary: true, priorityOrder: 1 }),
        });
      }
      await apiRequest('/auth/preferences', {
        method: 'PUT',
        body: JSON.stringify({ highContrast, fontScale, locationConsentGranted: locationConsent }),
      });
      await apiRequest('/auth/profile', {
        method: 'PUT',
        body: JSON.stringify({ preferredLanguage: lang, onboardingCompleted: true }),
      });
      await refreshSession();
      navigate('/app/home');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-4 bg-[var(--bg-app)]">
      <div className="w-full max-w-xl velo-card p-6 space-y-6">
        <div>
          <span className="text-xs font-bold text-violet-400 uppercase tracking-wider">{t(lang, 'onb_welcome')}</span>
          <h1 className="font-display font-bold text-2xl mt-1">{t(lang, 'onb_title')}</h1>
          <p className="text-xs text-[var(--text-muted)] mt-1">{t(lang, 'onb_sub')}</p>
        </div>

        <div className="space-y-4">
          <div className="velo-elevated p-4 space-y-3">
            <h2 className="font-semibold text-sm">{t(lang, 'onb_step1')}</h2>
            <div className="grid sm:grid-cols-3 gap-2.5">
              <input placeholder={t(lang, 'onb_contact_name')} value={contactName} onChange={(e) => setContactName(e.target.value)} className="velo-input" />
              <input placeholder={t(lang, 'phone_number')} value={contactPhone} onChange={(e) => setContactPhone(e.target.value)} className="velo-input" />
              <input placeholder={t(lang, 'onb_relationship')} value={relationship} onChange={(e) => setRelationship(e.target.value)} className="velo-input" />
            </div>
          </div>

          <div className="velo-elevated p-4 grid sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-semibold mb-1">{t(lang, 'onb_language')}</label>
              <select value={lang} onChange={(e) => setLang(e.target.value as any)} className="velo-input">
                <option value="en">English</option>
                <option value="ta">தமிழ் (Tamil)</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">{t(lang, 'onb_text_size')}</label>
              <select value={fontScale} onChange={(e) => setFontScale(e.target.value as any)} className="velo-input">
                <option value="normal">{t(lang, 'onb_standard')}</option>
                <option value="large">{t(lang, 'onb_large')}</option>
                <option value="xl">{t(lang, 'onb_xl')}</option>
              </select>
            </div>
            <label className="flex items-center gap-2 text-xs font-semibold pt-5 cursor-pointer">
              <input type="checkbox" checked={highContrast} onChange={(e) => setHighContrast(e.target.checked)} />
              {t(lang, 'onb_high_contrast')}
            </label>
          </div>

          <label className="velo-elevated p-4 flex items-start gap-3 cursor-pointer">
            <input type="checkbox" checked={locationConsent} onChange={(e) => setLocationConsent(e.target.checked)} className="mt-1" />
            <div className="text-xs space-y-1">
              <p className="font-semibold text-[var(--text-primary)]">{t(lang, 'onb_location_title')}</p>
              <p className="text-[var(--text-muted)]">{t(lang, 'onb_location_desc')}</p>
            </div>
          </label>
        </div>

        <div className="flex flex-wrap justify-between gap-3">
          <button type="button" onClick={() => finishOnboarding(true)} disabled={saving} className="velo-btn-secondary">
            {t(lang, 'onb_skip_later')}
          </button>
          <button type="button" onClick={() => finishOnboarding(false)} disabled={saving} className="velo-btn-primary">
            {saving ? t(lang, 'saving') : t(lang, 'onb_save_enter')}
          </button>
        </div>
      </div>
    </div>
  );
}
