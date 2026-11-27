import { Bookmark, Check, Clock, LocateFixed, MapPin, RotateCcw, Search, Sliders } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useApp } from '../context/AppContext';
import { t } from '../i18n/translations';
import { apiRequest } from '../lib/api';
import { MapPanel } from './MapPanel';

export interface SelectedLocationValue {
  name: string;
  lat: number;
  lng: number;
  source?: string;
}

interface LocationSelectorProps {
  title: string;
  value: SelectedLocationValue;
  onConfirm: (loc: SelectedLocationValue) => void;
  allowCurrentLocation?: boolean;
}

type PickerTab = 'gps' | 'search' | 'map' | 'coords' | 'saved' | 'recent';

export function LocationSelector({
  title,
  value,
  onConfirm,
  allowCurrentLocation = true,
}: LocationSelectorProps) {
  const { lang } = useApp();
  const [tab, setTab] = useState<PickerTab>('search');
  const [draft, setDraft] = useState<SelectedLocationValue>(value);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<any[]>([]);
  const [searchSource, setSearchSource] = useState('');
  const [searching, setSearching] = useState(false);

  const [savedPlaces, setSavedPlaces] = useState<any[]>([]);
  const [recentPlaces, setRecentPlaces] = useState<any[]>([]);
  const [saveLabel, setSaveLabel] = useState('');
  const [saveCategory, setSaveCategory] = useState<'home' | 'college' | 'workplace' | 'custom'>('custom');

  const [gpsPromptVisible, setGpsPromptVisible] = useState(false);
  const [gpsError, setGpsError] = useState('');
  const [gpsLoading, setGpsLoading] = useState(false);

  useEffect(() => {
    setDraft(value);
  }, [value.lat, value.lng, value.name]);

  const loadSavedAndRecent = () => {
    apiRequest<{ places: any[] }>('/locations/saved').then((r) => setSavedPlaces(r.places || [])).catch(() => {});
    apiRequest<{ recent: any[] }>('/locations/recent').then((r) => setRecentPlaces(r.recent || [])).catch(() => {});
  };

  useEffect(() => {
    loadSavedAndRecent();
  }, []);

  const runAddressSearch = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (searchQuery.trim().length < 2) return;
    setSearching(true);
    try {
      const res = await apiRequest<{ results: any[]; source: string }>(`/locations/search?q=${encodeURIComponent(searchQuery)}`);
      setSearchResults(res.results || []);
      setSearchSource(res.source || '');
    } finally {
      setSearching(false);
    }
  };

  const reverseLookup = async (lat: number, lng: number) => {
    setDraft((prev) => ({ ...prev, lat, lng, name: `Selected Pin (${lat}, ${lng})`, source: 'map_pin' }));
    try {
      const res = await apiRequest<{ address: string }>(`/locations/reverse?lat=${lat}&lng=${lng}`);
      setDraft({ lat, lng, name: res.address, source: 'map_pin' });
    } catch {
      // keep coordinate label
    }
  };

  const requestCurrentLocation = () => {
    setGpsError('');
    if (!navigator.geolocation) {
      setGpsError('Browser geolocation is unavailable on this device. Please use Address Search or Map Pin instead.');
      return;
    }
    setGpsLoading(true);
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const lat = Number(pos.coords.latitude.toFixed(5));
        const lng = Number(pos.coords.longitude.toFixed(5));
        setGpsLoading(false);
        setGpsPromptVisible(false);
        await reverseLookup(lat, lng);
        setDraft((prev) => ({ ...prev, source: 'device_gps' }));
      },
      (err) => {
        setGpsLoading(false);
        setGpsError(
          err.code === 1
            ? 'Location permission was declined. VELO never silently substitutes another location—please pick via Search, Map Pin, Saved Places, or Coordinates.'
            : 'Unable to read current GPS position right now. Try Search or Map Pin instead.'
        );
      },
      { enableHighAccuracy: true, timeout: 8000 }
    );
  };

  const confirmDraft = async (chosen: SelectedLocationValue = draft) => {
    onConfirm(chosen);
    try {
      await apiRequest('/locations/recent', {
        method: 'POST',
        body: JSON.stringify({
          address: chosen.name,
          lat: chosen.lat,
          lng: chosen.lng,
          source: chosen.source || 'manual',
        }),
      });
      loadSavedAndRecent();
    } catch {
      // ignore non-critical recent log failure
    }
  };

  const saveCurrentPlace = async () => {
    if (!saveLabel.trim()) return;
    await apiRequest('/locations/saved', {
      method: 'POST',
      body: JSON.stringify({
        label: saveLabel.trim(),
        category: saveCategory,
        address: draft.name,
        lat: draft.lat,
        lng: draft.lng,
      }),
    });
    setSaveLabel('');
    loadSavedAndRecent();
  };

  const tabs: Array<{ id: PickerTab; label: string; icon: any }> = [
    ...(allowCurrentLocation ? [{ id: 'gps' as const, label: t(lang, 'loc_tab_gps'), icon: LocateFixed }] : []),
    { id: 'search', label: t(lang, 'loc_tab_search'), icon: Search },
    { id: 'map', label: t(lang, 'loc_tab_map'), icon: MapPin },
    { id: 'saved', label: t(lang, 'loc_tab_saved'), icon: Bookmark },
    { id: 'recent', label: t(lang, 'loc_tab_recent'), icon: Clock },
    { id: 'coords', label: t(lang, 'loc_tab_coords'), icon: Sliders },
  ];

  return (
    <div className="velo-card p-4 space-y-3.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="font-display font-bold text-sm">{title}</h3>
        <span className="text-[11px] text-[var(--text-muted)] font-mono">
          {draft.lat.toFixed(4)}, {draft.lng.toFixed(4)}
        </span>
      </div>

      {/* Mode Tabs */}
      <div className="flex flex-wrap gap-1.5">
        {tabs.map((item) => {
          const Icon = item.icon;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-[11px] font-semibold transition ${
                tab === item.id
                  ? 'bg-violet-600 text-white'
                  : 'bg-[var(--bg-elevated)] text-[var(--text-muted)] hover:text-[var(--text-primary)]'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              {item.label}
            </button>
          );
        })}
      </div>

      {/* Tab Content */}
      {tab === 'gps' && (
        <div className="velo-elevated p-3.5 space-y-2.5 text-xs">
          {!gpsPromptVisible ? (
            <div className="space-y-2">
              <p className="text-[var(--text-muted)]">{t(lang, 'loc_gps_explain')}</p>
              <button type="button" onClick={() => setGpsPromptVisible(true)} className="velo-btn-primary text-xs">
                <LocateFixed className="w-4 h-4" />
                {t(lang, 'loc_use_current')}
              </button>
            </div>
          ) : (
            <div className="space-y-2">
              <p className="font-semibold">{t(lang, 'loc_perm_title')}</p>
              <p className="text-[var(--text-muted)]">{t(lang, 'loc_perm_desc')}</p>
              <div className="flex gap-2">
                <button type="button" onClick={requestCurrentLocation} disabled={gpsLoading} className="velo-btn-primary text-xs">
                  {gpsLoading ? t(lang, 'loc_locating') : t(lang, 'loc_allow_detect')}
                </button>
                <button type="button" onClick={() => setGpsPromptVisible(false)} className="velo-btn-secondary text-xs">
                  {t(lang, 'cancel')}
                </button>
              </div>
            </div>
          )}
          {gpsError && <p className="text-amber-300">{gpsError}</p>}
        </div>
      )}

      {tab === 'search' && (
        <div className="space-y-2.5">
          <div className="flex gap-2">
            <input
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), runAddressSearch())}
              placeholder={t(lang, 'loc_search_ph')}
              className="velo-input text-xs"
            />
            <button type="button" onClick={() => runAddressSearch()} disabled={searching} className="velo-btn-primary text-xs shrink-0">
              {searching ? '...' : t(lang, 'loc_find')}
            </button>
          </div>
          {searchResults.length > 0 && (
            <div className="space-y-1.5 max-h-40 overflow-y-auto">
              {searchResults.map((r, i) => (
                <button
                  key={i}
                  type="button"
                  onClick={() => {
                    const next = { name: r.label, lat: r.lat, lng: r.lng, source: r.sourceType };
                    setDraft(next);
                    confirmDraft(next);
                  }}
                  className="w-full text-left velo-elevated p-2.5 text-xs hover:border-violet-500/50 transition"
                >
                  <span className="font-medium block truncate">{r.label}</span>
                  <span className="text-[10px] text-[var(--text-muted)]">
                    {r.lat}, {r.lng} • {r.sourceType === 'openstreetmap_nominatim' ? 'OpenStreetMap Nominatim' : 'Local Demo Landmark'}
                  </span>
                </button>
              ))}
              {searchSource === 'demo_fallback' && (
                <p className="text-[10px] text-amber-300">Using local demo landmarks (external geocoder unavailable/offline).</p>
              )}
            </div>
          )}
        </div>
      )}

      {tab === 'map' && (
        <div className="space-y-2">
          <p className="text-[11px] text-[var(--text-muted)]">{t(lang, 'loc_map_hint')}</p>
          <MapPanel
            center={[draft.lat, draft.lng]}
            zoom={14}
            heightClass="h-56"
            markers={[
              {
                lat: draft.lat,
                lng: draft.lng,
                label: draft.name,
                type: 'live',
                draggable: true,
                onDragEnd: reverseLookup,
              },
            ]}
            onMapClick={reverseLookup}
          />
        </div>
      )}

      {tab === 'saved' && (
        <div className="space-y-2.5">
          <div className="grid sm:grid-cols-2 gap-2 max-h-40 overflow-y-auto">
            {savedPlaces.map((sp) => (
              <button
                key={sp.id}
                type="button"
                onClick={() => {
                  const next = { name: `${sp.label} — ${sp.address}`, lat: sp.lat, lng: sp.lng, source: 'saved' };
                  setDraft(next);
                  confirmDraft(next);
                }}
                className="text-left velo-elevated p-2.5 text-xs hover:border-violet-500/50"
              >
                <span className="font-bold block">{sp.label}</span>
                <span className="text-[10px] text-[var(--text-muted)] truncate block">{sp.address}</span>
              </button>
            ))}
          </div>
          <div className="flex flex-wrap gap-2 pt-2 border-t border-[var(--border-subtle)]">
            <input
              value={saveLabel}
              onChange={(e) => setSaveLabel(e.target.value)}
              placeholder={t(lang, 'loc_save_as_ph')}
              className="velo-input flex-1 min-w-[140px] text-xs py-1.5"
            />
            <select value={saveCategory} onChange={(e) => setSaveCategory(e.target.value as any)} className="velo-input w-28 text-xs py-1.5">
              <option value="home">Home</option>
              <option value="college">College</option>
              <option value="workplace">Work</option>
              <option value="custom">Custom</option>
            </select>
            <button type="button" onClick={saveCurrentPlace} className="velo-btn-secondary text-xs py-1.5 px-3">
              {t(lang, 'loc_save_btn')}
            </button>
          </div>
        </div>
      )}

      {tab === 'recent' && (
        <div className="space-y-1.5 max-h-44 overflow-y-auto">
          {recentPlaces.length === 0 ? (
            <p className="text-xs text-[var(--text-muted)]">{t(lang, 'loc_no_recent')}</p>
          ) : (
            recentPlaces.map((rl) => (
              <button
                key={rl.id}
                type="button"
                onClick={() => {
                  const next = { name: rl.address, lat: rl.lat, lng: rl.lng, source: 'recent' };
                  setDraft(next);
                  confirmDraft(next);
                }}
                className="w-full text-left velo-elevated p-2.5 text-xs hover:border-violet-500/50"
              >
                <span className="font-medium block truncate">{rl.address}</span>
                <span className="text-[10px] text-[var(--text-muted)]">{rl.lat}, {rl.lng}</span>
              </button>
            ))
          )}
        </div>
      )}

      {tab === 'coords' && (
        <div className="grid grid-cols-2 gap-2 text-xs">
          <div>
            <label className="block text-[11px] font-semibold mb-1">{t(lang, 'loc_latitude')}</label>
            <input
              type="number"
              step="0.0001"
              value={draft.lat}
              onChange={(e) => setDraft({ ...draft, lat: Number(e.target.value), source: 'coordinates' })}
              className="velo-input text-xs"
            />
          </div>
          <div>
            <label className="block text-[11px] font-semibold mb-1">{t(lang, 'loc_longitude')}</label>
            <input
              type="number"
              step="0.0001"
              value={draft.lng}
              onChange={(e) => setDraft({ ...draft, lng: Number(e.target.value), source: 'coordinates' })}
              className="velo-input text-xs"
            />
          </div>
          <div className="col-span-2">
            <label className="block text-[11px] font-semibold mb-1">{t(lang, 'loc_label')}</label>
            <input
              value={draft.name}
              onChange={(e) => setDraft({ ...draft, name: e.target.value })}
              className="velo-input text-xs"
            />
          </div>
        </div>
      )}

      <div className="velo-elevated p-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
        <span className="truncate max-w-[240px] font-medium" title={draft.name}>
          {draft.name}
        </span>
        <div className="flex gap-1.5">
          <button
            type="button"
            onClick={() => setDraft(value)}
            className="velo-btn-secondary text-[11px] py-1 px-2.5"
            title={t(lang, 'reset')}
          >
            <RotateCcw className="w-3 h-3" />
            {t(lang, 'reset')}
          </button>
          <button type="button" onClick={() => confirmDraft()} className="velo-btn-primary text-[11px] py-1 px-3">
            <Check className="w-3.5 h-3.5" />
            {t(lang, 'loc_confirm_btn')}
          </button>
        </div>
      </div>
    </div>
  );
}
