import { Bookmark, ExternalLink, Sparkles } from 'lucide-react';
import { useEffect, useState } from 'react';
import { DemoDisclaimerBanner, IntegrationBadge } from '../components/StatusBadges';
import { useApp } from '../context/AppContext';
import { t } from '../i18n/translations';
import { apiRequest } from '../lib/api';

export function EmpowerHerPage() {
  const { lang } = useApp();
  const [category, setCategory] = useState('all');
  const [opportunities, setOpportunities] = useState<any[]>([]);
  const [disclaimer, setDisclaimer] = useState('');

  const load = (cat = category) => {
    apiRequest<{ opportunities: any[]; disclaimer: string }>(`/empower/opportunities?category=${cat}`)
      .then((res) => {
        setOpportunities(res.opportunities || []);
        setDisclaimer(res.disclaimer || '');
      })
      .catch(() => {});
  };

  useEffect(() => {
    load(category);
  }, [category]);

  const toggleBookmark = async (id: string) => {
    await apiRequest(`/empower/opportunities/${id}/bookmark`, { method: 'POST' });
    load(category);
  };

  const categories =
    lang === 'ta'
      ? [
          { id: 'all', label: 'அனைத்து வாய்ப்புகள்' },
          { id: 'mobility_grant', label: 'பயண உதவி' },
          { id: 'upskilling', label: 'திறன் பயிற்சி' },
          { id: 'scholarship', label: 'கல்வி உதவித்தொகை' },
          { id: 'entrepreneurship', label: 'தொழில்முனைவு' },
          { id: 'community_network', label: 'தோழிகள் வட்டம்' },
        ]
      : [
          { id: 'all', label: 'All Opportunities' },
          { id: 'mobility_grant', label: 'Mobility Support' },
          { id: 'upskilling', label: 'Upskilling' },
          { id: 'scholarship', label: 'Scholarships' },
          { id: 'entrepreneurship', label: 'Enterprise' },
          { id: 'community_network', label: 'Peer Circles' },
        ];

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <span className="text-xs font-bold uppercase tracking-wider text-violet-400">{t(lang, 'eh_tag')}</span>
          <h1 className="font-display font-bold text-2xl">{t(lang, 'eh_title')}</h1>
          <p className="text-xs text-[var(--text-muted)]">{t(lang, 'eh_sub')}</p>
        </div>
        <IntegrationBadge classification="simulated" />
      </div>

      <DemoDisclaimerBanner text={disclaimer} />

      <div className="flex flex-wrap gap-2">
        {categories.map((c) => (
          <button
            key={c.id}
            onClick={() => setCategory(c.id)}
            className={`rounded-xl px-3.5 py-2 text-xs font-semibold transition ${
              category === c.id ? 'bg-violet-600 text-white' : 'bg-[var(--bg-elevated)] text-[var(--text-muted)]'
            }`}
          >
            {c.label}
          </button>
        ))}
      </div>

      <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
        {opportunities.map((op) => (
          <div key={op.id} className="velo-card p-5 flex flex-col justify-between gap-4">
            <div className="space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1 rounded-full bg-violet-500/15 text-violet-300 px-2.5 py-0.5 text-[10px] font-bold uppercase">
                  <Sparkles className="w-3 h-3" />
                  {categories.find((c) => c.id === op.category)?.label ?? String(op.category).replace(/_/g, ' ')}
                </span>
                <button
                  onClick={() => toggleBookmark(op.id)}
                  className={`p-1.5 rounded-lg ${op.bookmarked ? 'bg-violet-600 text-white' : 'bg-[var(--bg-elevated)] text-[var(--text-muted)]'}`}
                  title={
                    op.bookmarked
                      ? lang === 'ta'
                        ? 'புக்மார்க் நீக்கு'
                        : 'Remove bookmark'
                      : lang === 'ta'
                        ? 'வாய்ப்பைச் சேமி'
                        : 'Save opportunity'
                  }
                >
                  <Bookmark className="w-4 h-4" />
                </button>
              </div>
              <h2 className="font-display font-bold text-base">{op.title}</h2>
              <p className="text-xs text-[var(--text-muted)]">{op.summary}</p>
              <div className="velo-elevated p-2.5 text-[11px] space-y-0.5">
                <p><strong>{lang === 'ta' ? 'நிறுவனம்' : 'Provider'}:</strong> {op.provider}</p>
                <p><strong>{lang === 'ta' ? 'வரம்பு' : 'Scope'}:</strong> {op.city_or_scope}</p>
                <p><strong>{lang === 'ta' ? 'தகுதி' : 'Eligibility'}:</strong> {op.eligibility}</p>
                <p><strong>{lang === 'ta' ? 'கால அளவு' : 'Cycle'}:</strong> {op.deadline_label}</p>
              </div>
            </div>
            {op.apply_url && (
              <a href={op.apply_url} target="_blank" rel="noreferrer" className="velo-btn-secondary text-xs w-full">
                {lang === 'ta' ? 'அதிகாரப்பூர்வ தளத்தைப் பார்வையிடவும்' : 'Visit Reference Portal'}
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
