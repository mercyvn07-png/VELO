import { EN, type TranslationKey } from './en';
import { TA } from './ta';

export type Lang = 'en' | 'ta';

export const TRANSLATIONS: Record<Lang, Record<TranslationKey, string>> = {
  en: EN,
  ta: TA,
};

export const COMPLAINT_TEMPLATES_TA: Record<string, string> = {
  harassment: 'பயணத்தின் போது தவறான நடத்தை அல்லது தொல்லை ஏற்பட்டது; இந்தப் பகுதி/வாகனம் குறித்து கவனம் தேவை.',
  overcharging: 'சாதாரண கட்டணத்தை விட கூடுதல் கட்டணம் கேட்கப்பட்டது.',
  unsafe_pickup: 'இந்தப் பஸ்/ஆட்டோ நிறுத்தத்தில் இரவு நேரத்தில் போதிய வெளிச்சம் மற்றும் பாதுகாப்பு இல்லை.',
  driver_complaint: 'ஓட்டுநரின் நடத்தை அல்லது வழித்தட மாற்றம் சந்தேகத்திற்கிடமாக இருந்தது.',
};

const ENUM_LABELS: Record<Lang, Record<string, string>> = {
  en: {
    cab: 'Cab / Taxi',
    auto: 'Auto-Rickshaw',
    metro: 'Metro',
    bus: 'Bus',
    train: 'Train',
    personal: 'Personal Vehicle',
    walking: 'Walking',
    active: 'Active',
    planned: 'Planned',
    completed: 'Completed',
    cancelled: 'Cancelled',
    attention_required: 'Attention Required',
    checkin_requested: 'Check-in Requested',
    emergency: 'Emergency',
    normal: 'Normal',
    low: 'Low',
    moderate: 'Moderate',
    elevated: 'Elevated',
    critical: 'Critical',
    primary: 'Primary',
    secondary: 'Secondary',
    pending: 'Pending',
    accepted: 'Accepted',
    rejected: 'Rejected',
    revoked: 'Revoked',
    received: 'Received',
    under_review: 'Under Review',
    info_requested: 'Info Requested',
    corroborated: 'Corroborated',
    resolved: 'Resolved',
    disputed: 'Disputed',
    fair: 'Fair',
    slightly_high: 'Slightly High',
    possible_overcharge: 'Possible Overcharge',
    current: 'Current',
    delayed: 'Delayed',
    unavailable: 'Unavailable',
  },
  ta: {
    cab: 'கார் / டாக்ஸி',
    auto: 'ஆட்டோ',
    metro: 'மெட்ரோ',
    bus: 'பேருந்து',
    train: 'ரயில்',
    personal: 'தனிப்பட்ட வாகனம்',
    walking: 'நடைப்பயணம்',
    active: 'செயலில்',
    planned: 'திட்டமிடப்பட்டது',
    completed: 'முடிந்தது',
    cancelled: 'ரத்து',
    attention_required: 'கவனம் தேவை',
    checkin_requested: 'உறுதிப்படுத்தல் கோரப்பட்டது',
    emergency: 'அவசர நிலை',
    normal: 'இயல்பு',
    low: 'குறைவு',
    moderate: 'மிதமானது',
    elevated: 'உயர்ந்தது',
    critical: 'மிக அவசரம்',
    primary: 'முதன்மை',
    secondary: 'இரண்டாம் நிலை',
    pending: 'நிலுவையில்',
    accepted: 'ஏற்கப்பட்டது',
    rejected: 'நிராகரிக்கப்பட்டது',
    revoked: 'ரத்து செய்யப்பட்டது',
    received: 'பெறப்பட்டது',
    under_review: 'பரிசீலனையில்',
    info_requested: 'கூடுதல் தகவல் கோரப்பட்டது',
    corroborated: 'உறுதிப்படுத்தப்பட்டது',
    resolved: 'தீர்க்கப்பட்டது',
    disputed: 'மறுக்கப்பட்டது',
    fair: 'நியாயமான கட்டணம்',
    slightly_high: 'சற்று அதிகம்',
    possible_overcharge: 'அதிக கட்டணம் வாய்ப்பு',
    current: 'தற்போதையது',
    delayed: 'தாமதமானது',
    unavailable: 'கிடைக்கவில்லை',
  },
};

export function t(lang: Lang, key: TranslationKey | string, vars?: Record<string, string | number>): string {
  const dict = TRANSLATIONS[lang] as Record<string, string>;
  const fallback = TRANSLATIONS.en as Record<string, string>;
  let value = dict?.[key] ?? fallback[key] ?? key;
  if (vars) {
    for (const [k, v] of Object.entries(vars)) {
      value = value.replaceAll(`{${k}}`, String(v));
    }
  }
  return value;
}

export function tEnum(lang: Lang, raw: string | null | undefined): string {
  if (!raw) return '';
  const k = String(raw).toLowerCase();
  return ENUM_LABELS[lang]?.[k] ?? ENUM_LABELS.en[k] ?? String(raw).replace(/_/g, ' ');
}
