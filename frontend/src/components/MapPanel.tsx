import L from 'leaflet';
import { Circle, MapContainer, Marker, Polyline, Popup, TileLayer, useMapEvents } from 'react-leaflet';
import { useApp } from '../context/AppContext';
import { tEnum } from '../i18n/translations';

// Fix default Leaflet marker icon paths in Vite bundles
const defaultIcon = L.divIcon({
  className: 'velo-map-pin',
  html: `<div style="width:16px;height:16px;border-radius:9999px;background:#7C3AED;border:3px solid #fff;box-shadow:0 2px 8px rgba(0,0,0,0.4);"></div>`,
  iconSize: [16, 16],
  iconAnchor: [8, 8],
});

const liveIcon = L.divIcon({
  className: 'velo-live-pin',
  html: `<div style="width:20px;height:20px;border-radius:9999px;background:#E11D48;border:3px solid #fff;box-shadow:0 0 0 6px rgba(225,29,72,0.28);"></div>`,
  iconSize: [20, 20],
  iconAnchor: [10, 10],
});

const safeIcon = L.divIcon({
  className: 'velo-safe-pin',
  html: `<div style="width:14px;height:14px;border-radius:9999px;background:#10B981;border:2px solid #fff;box-shadow:0 2px 6px rgba(0,0,0,0.35);"></div>`,
  iconSize: [14, 14],
  iconAnchor: [7, 7],
});

export interface MapMarkerItem {
  lat: number;
  lng: number;
  label: string;
  sublabel?: string;
  type?: 'default' | 'live' | 'safe';
  draggable?: boolean;
  onDragEnd?: (lat: number, lng: number) => void;
}

export interface HeatmapPointItem {
  lat: number;
  lng: number;
  category: string;
  status: string;
  report_count: number;
}

interface MapPanelProps {
  center?: [number, number];
  zoom?: number;
  heightClass?: string;
  plannedRoute?: Array<{ lat: number; lng: number }>;
  actualTrack?: Array<{ lat: number; lng: number }>;
  markers?: MapMarkerItem[];
  heatmapPoints?: HeatmapPointItem[];
  onMapClick?: (lat: number, lng: number) => void;
}

function ClickHandler({ onMapClick }: { onMapClick?: (lat: number, lng: number) => void }) {
  useMapEvents({
    click(e) {
      if (onMapClick) onMapClick(Number(e.latlng.lat.toFixed(5)), Number(e.latlng.lng.toFixed(5)));
    },
  });
  return null;
}

export function MapPanel({
  center = [13.0096, 80.228],
  zoom = 13,
  heightClass = 'h-72 md:h-96',
  plannedRoute = [],
  actualTrack = [],
  markers = [],
  heatmapPoints = [],
  onMapClick,
}: MapPanelProps) {
  const { lang } = useApp();
  const tr = (en: string, ta: string) => (lang === 'ta' ? ta : en);
  return (
    <div className={`w-full ${heightClass} overflow-hidden rounded-2xl border border-[var(--border-subtle)]`}>
      <MapContainer center={center} zoom={zoom} className="w-full h-full" scrollWheelZoom>
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />
        {onMapClick && <ClickHandler onMapClick={onMapClick} />}

        {plannedRoute.length >= 2 && (
          <Polyline
            positions={plannedRoute.map((p) => [p.lat, p.lng])}
            pathOptions={{ color: '#7C3AED', weight: 4, dashArray: '8 6', opacity: 0.85 }}
          />
        )}

        {actualTrack.length >= 2 && (
          <Polyline
            positions={actualTrack.map((p) => [p.lat, p.lng])}
            pathOptions={{ color: '#10B981', weight: 4, opacity: 0.95 }}
          />
        )}

        {markers.map((m, idx) => (
          <Marker
            key={`${m.label}-${idx}`}
            position={[m.lat, m.lng]}
            icon={m.type === 'live' ? liveIcon : m.type === 'safe' ? safeIcon : defaultIcon}
            draggable={Boolean(m.draggable)}
            eventHandlers={
              m.draggable && m.onDragEnd
                ? {
                    dragend: (e) => {
                      const pos = e.target.getLatLng();
                      m.onDragEnd!(Number(pos.lat.toFixed(5)), Number(pos.lng.toFixed(5)));
                    },
                  }
                : undefined
            }
          >
            <Popup>
              <div className="text-xs font-sans text-slate-900">
                <p className="font-bold">{m.label}</p>
                {m.sublabel && <p className="text-slate-600 mt-0.5">{m.sublabel}</p>}
              </div>
            </Popup>
          </Marker>
        ))}

        {heatmapPoints.map((hp, idx) => (
          <Circle
            key={`hp-${idx}`}
            center={[hp.lat, hp.lng]}
            radius={280 + hp.report_count * 90}
            pathOptions={{
              color: hp.status === 'corroborated' ? '#E11D48' : '#F59E0B',
              fillColor: hp.status === 'corroborated' ? '#E11D48' : '#F59E0B',
              fillOpacity: 0.25,
              weight: 1.5,
            }}
          >
            <Popup>
              <div className="text-xs font-sans text-slate-900">
                <p className="font-bold capitalize">{hp.category.replace(/_/g, ' ')}</p>
                <p>{tr('Status', 'நிலை')}: {tEnum(lang, hp.status)}</p>
                <p>{tr('Aggregated reports', 'தொகுக்கப்பட்ட புகார்கள்')}: {hp.report_count}</p>
              </div>
            </Popup>
          </Circle>
        ))}
      </MapContainer>
    </div>
  );
}
