import {
  AlertOctagon,
  Compass,
  FileText,
  MapPin,
  Navigation,
  ScanLine,
  Scale,
  Shield,
  ShieldCheck,
  Users,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { IntegrationBadge } from '../components/StatusBadges';
import { useApp } from '../context/AppContext';
import { t } from '../i18n/translations';
import { apiRequest } from '../lib/api';

// Travel Section Hub (/app/travel)
export function TravelHubPage() {
  const { activeJourney, lang } = useApp();
  const cards = [
    {
      to: '/app/plan',
      icon: Compass,
      title: t(lang, 'travel_card_planner_t'),
      desc: t(lang, 'travel_card_planner_d'),
      cta: t(lang, 'travel_card_planner_c'),
    },
    {
      to: '/app/verify',
      icon: ScanLine,
      title: t(lang, 'travel_card_verify_t'),
      desc: t(lang, 'travel_card_verify_d'),
      cta: t(lang, 'travel_card_verify_c'),
    },
    {
      to: '/app/journey',
      icon: Navigation,
      title: activeJourney ? t(lang, 'travel_card_journey_active_t') : t(lang, 'travel_card_journey_t'),
      desc: activeJourney
        ? `${activeJourney.origin_name} → ${activeJourney.destination_name}`
        : t(lang, 'travel_card_journey_d'),
      cta: activeJourney ? t(lang, 'open_live_map') : t(lang, 'travel_card_journey_c'),
    },
    {
      to: '/app/safety-centre/history',
      icon: Shield,
      title: t(lang, 'travel_card_history_t'),
      desc: t(lang, 'travel_card_history_d'),
      cta: t(lang, 'travel_card_history_c'),
    },
  ];

  return (
    <div className="space-y-5">
      <div>
        <h1 className="font-display font-bold text-2xl">{t(lang, 'travel_hub_title')}</h1>
        <p className="text-xs text-[var(--text-muted)]">{t(lang, 'travel_hub_sub')}</p>
      </div>
      <div className="grid sm:grid-cols-2 gap-4">
        {cards.map((c) => {
          const Icon = c.icon;
          return (
            <Link key={c.to} to={c.to} className="velo-card p-5 flex flex-col justify-between gap-4 hover:border-violet-500/40 transition">
              <div className="space-y-2">
                <div className="w-10 h-10 rounded-xl bg-violet-500/15 text-violet-400 flex items-center justify-center">
                  <Icon className="w-5 h-5" />
                </div>
                <h2 className="font-display font-bold text-base">{c.title}</h2>
                <p className="text-xs text-[var(--text-muted)]">{c.desc}</p>
              </div>
              <span className="text-xs font-semibold text-violet-400">{c.cta} →</span>
            </Link>
          );
        })}
      </div>
    </div>
  );
}

// Protection Section Hub (/app/protection)
export function ProtectionHubPage() {
  const { lang } = useApp();
  const cards = [
    {
      to: '/app/sos',
      icon: AlertOctagon,
      title: t(lang, 'prot_sos_t'),
      desc: t(lang, 'prot_sos_d'),
      cta: t(lang, 'prot_sos_c'),
      accent: 'text-crimson-400 bg-crimson-500/15',
    },
    {
      to: '/app/safecircle',
      icon: Users,
      title: t(lang, 'prot_circle_t'),
      desc: t(lang, 'prot_circle_d'),
      cta: t(lang, 'prot_circle_c'),
      accent: 'text-violet-400 bg-violet-500/15',
    },
    {
      to: '/app/legalaid',
      icon: Scale,
      title: t(lang, 'prot_legal_t'),
      desc: t(lang, 'prot_legal_d'),
      cta: t(lang, 'prot_legal_c'),
      accent: 'text-emerald-400 bg-emerald-500/15',
    },
    {
      to: '/app/community',
      icon: MapPin,
      title: t(lang, 'prot_comm_t'),
      desc: t(lang, 'prot_comm_d'),
      cta: t(lang, 'prot_comm_c'),
      accent: 'text-violet-400 bg-violet-500/15',
    },
    {
      to: '/app/safety-centre',
      icon: Shield,
      title: t(lang, 'prot_dir_t'),
      desc: t(lang, 'prot_dir_d'),
      cta: t(lang, 'prot_dir_c'),
      accent: 'text-violet-400 bg-violet-500/15',
    },
  ];

  return (
    <div className="space-y-5">
      <div>
        <h1 className="font-display font-bold text-2xl">{t(lang, 'prot_hub_title')}</h1>
        <p className="text-xs text-[var(--text-muted)]">{t(lang, 'prot_hub_sub')}</p>
      </div>
      <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {cards.map((c) => {
          const Icon = c.icon;
          return (
            <Link key={c.to} to={c.to} className="velo-card p-5 flex flex-col justify-between gap-4 hover:border-violet-500/40 transition">
              <div className="space-y-2">
                <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${c.accent}`}>
                  <Icon className="w-5 h-5" />
                </div>
                <h2 className="font-display font-bold text-base">{c.title}</h2>
                <p className="text-xs text-[var(--text-muted)]">{c.desc}</p>
              </div>
              <span className="text-xs font-semibold text-violet-400">{c.cta} →</span>
            </Link>
          );
        })}
      </div>
    </div>
  );
}

// Integration Transparency Audit Page (/app/transparency)
export function IntegrationAuditPage() {
  const { lang } = useApp();
  const [health, setHealth] = useState<any | null>(null);

  useEffect(() => {
    apiRequest('/health').then(setHealth).catch(() => {});
  }, []);

  return (
    <div className="space-y-5">
      <div>
        <h1 className="font-display font-bold text-2xl flex items-center gap-2">
          <ShieldCheck className="w-6 h-6 text-violet-400" />
          {t(lang, 'audit_title')}
        </h1>
        <p className="text-xs text-[var(--text-muted)]">{t(lang, 'audit_sub')}</p>
      </div>

      <div className="velo-card p-5 space-y-3">
        <div className="flex items-center justify-between text-xs pb-2 border-b border-[var(--border-subtle)]">
          <span className="font-semibold flex items-center gap-1.5">
            <FileText className="w-4 h-4 text-violet-400" />
            {t(lang, 'audit_table_title')}
          </span>
          <span className="text-[var(--text-muted)]">{t(lang, 'demo_badge')}</span>
        </div>

        <div className="space-y-2.5">
          {(health?.featureAudit || []).map((item: any) => (
            <div key={item.feature} className="velo-elevated p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div className="text-xs">
                <strong className="block">{item.feature}</strong>
                <span className="text-[var(--text-muted)]">{item.notes}</span>
              </div>
              <IntegrationBadge classification={item.classification} />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
