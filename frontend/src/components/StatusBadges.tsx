import { AlertTriangle, CheckCircle2, Info, ShieldAlert, ShieldCheck, ShieldQuestion } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { t, tEnum } from '../i18n/translations';

export function VehicleStatusBadge({ status }: { status: string }) {
  const { lang } = useApp();
  const map: Record<string, { labelKey: string; cls: string; icon: JSX.Element }> = {
    green: {
      labelKey: 'veh_green',
      cls: 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30',
      icon: <ShieldCheck className="w-4 h-4" />,
    },
    yellow: {
      labelKey: 'veh_yellow',
      cls: 'bg-amber-500/15 text-amber-400 border-amber-500/30',
      icon: <AlertTriangle className="w-4 h-4" />,
    },
    red: {
      labelKey: 'veh_red',
      cls: 'bg-crimson-500/15 text-crimson-400 border-crimson-500/30',
      icon: <ShieldAlert className="w-4 h-4" />,
    },
    grey: {
      labelKey: 'veh_grey',
      cls: 'bg-slate-500/15 text-slate-400 border-slate-500/30',
      icon: <ShieldQuestion className="w-4 h-4" />,
    },
  };
  const item = map[status] || map.grey;
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold ${item.cls}`}>
      {item.icon}
      {t(lang, item.labelKey)}
    </span>
  );
}

export function IntegrationBadge({
  classification,
  label,
}: {
  classification: 'fully_integrated' | 'partially_integrated' | 'simulated' | 'unavailable';
  label?: string;
}) {
  const { lang } = useApp();
  const map: Record<string, { key: string; cls: string }> = {
    fully_integrated: {
      key: 'badge_fully_integrated',
      cls: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
    },
    partially_integrated: {
      key: 'badge_partially_integrated',
      cls: 'bg-sky-500/15 text-sky-300 border-sky-500/30',
    },
    simulated: {
      key: 'badge_simulated',
      cls: 'bg-amber-500/15 text-amber-300 border-amber-500/30',
    },
    unavailable: {
      key: 'badge_unavailable',
      cls: 'bg-slate-500/15 text-slate-300 border-slate-500/30',
    },
  };
  const item = map[classification] || map.simulated;
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[10px] font-semibold ${item.cls}`}>
      {label && lang === 'en' ? label : t(lang, item.key)}
    </span>
  );
}

export function RiskStatusBadge({ status, riskLevel }: { status: string; riskLevel?: string }) {
  const { lang } = useApp();
  const clsMap: Record<string, string> = {
    active: 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30',
    completed: 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30',
    attention_required: 'bg-amber-500/15 text-amber-400 border-amber-500/30',
    checkin_requested: 'bg-orange-500/15 text-orange-400 border-orange-500/30',
    emergency: 'bg-crimson-600/20 text-crimson-400 border-crimson-500/40 animate-pulse',
    planned: 'bg-violet-500/15 text-violet-300 border-violet-500/30',
  };
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold uppercase tracking-wide ${
        clsMap[status] || 'bg-slate-500/15 text-slate-300 border-slate-500/30'
      }`}
    >
      <CheckCircle2 className="w-3.5 h-3.5" />
      {tEnum(lang, status)} {riskLevel ? `(${tEnum(lang, riskLevel)})` : ''}
    </span>
  );
}

export function DemoDisclaimerBanner({ text }: { text?: string }) {
  const { lang } = useApp();
  return (
    <div className="flex items-start gap-2.5 rounded-xl border border-violet-500/30 bg-violet-500/10 px-3.5 py-2.5 text-xs text-lavender-200">
      <Info className="w-4 h-4 text-violet-400 shrink-0 mt-0.5" />
      <div>
        <span className="font-bold text-violet-300 mr-1.5">{t(lang, 'demo_badge')}:</span>
        <span className="text-[var(--text-muted)] dark:text-slate-300">
          {lang === 'en' && text ? text : t(lang, 'demo_banner_default')}
        </span>
      </div>
    </div>
  );
}

export function EmptyState({ title, description, action }: { title: string; description: string; action?: React.ReactNode }) {
  return (
    <div className="velo-card p-8 text-center flex flex-col items-center justify-center gap-3">
      <div className="w-12 h-12 rounded-2xl bg-violet-500/15 text-violet-400 flex items-center justify-center">
        <Info className="w-6 h-6" />
      </div>
      <h3 className="font-display font-semibold text-base">{title}</h3>
      <p className="text-sm text-[var(--text-muted)] max-w-md">{description}</p>
      {action && <div className="mt-2">{action}</div>}
    </div>
  );
}
