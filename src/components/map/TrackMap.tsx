/**
 * Трек смены (план §9 A6, endpoints_admin §3 `GET /admin/shifts/:id/track` →
 * `{ points: [{ lat, lng, at, accuracy }] }`): breadcrumb-координаты ТП за смену
 * как ломаная (Polyline) + маркеры старта/финиша; опционально маркеры точек
 * маршрута.
 *
 * Линия и start/end рисуются через SVG (Polyline/CircleMarker) — png-иконки не
 * нужны. fitBounds — по всему треку.
 */
import './leaflet-setup';
import { CircleMarker, MapContainer, Marker, Polyline, Popup, TileLayer } from 'react-leaflet';
import { cn } from '@/lib/cn';
import { FitBounds } from './FitBounds';
import {
  ALMATY_CENTER,
  DEFAULT_ZOOM,
  MARKER_COLORS,
  OSM_ATTRIBUTION,
  OSM_TILE_URL,
  TRACK_COLOR,
} from './map-shared';

/** Точка трека (формат `shifts/:id/track`). */
export interface TrackPoint {
  lat: number;
  lng: number;
  at?: string;
  accuracy?: number | null;
}

/** Маркер точки маршрута (доп. слой). */
export interface TrackPointMarker {
  lat: number;
  lng: number;
  label?: string;
}

export interface TrackMapProps {
  /** Координаты трека по порядку. Пустой массив → карта с дефолт-центром. */
  track: TrackPoint[];
  /** Маркеры точек маршрута (опционально). */
  pointMarkers?: TrackPointMarker[];
  /** Классы контейнера. Высоту задаёт снаружи (карте нужен явный размер). */
  className?: string;
}

function isValidLatLng(lat: number, lng: number): boolean {
  return Number.isFinite(lat) && Number.isFinite(lng);
}

/**
 * Карта трека смены. Высоту задайте через `className`
 * (например, `h-[480px]` / `h-full min-h-[320px]`).
 */
export function TrackMap({ track, pointMarkers = [], className }: TrackMapProps) {
  const validTrack = track.filter((p) => isValidLatLng(p.lat, p.lng));
  const validMarkers = pointMarkers.filter((m) => isValidLatLng(m.lat, m.lng));

  const line: Array<[number, number]> = validTrack.map((p) => [p.lat, p.lng]);
  const start = validTrack[0];
  const end = validTrack[validTrack.length - 1];

  const fitPositions: Array<[number, number]> = [
    ...line,
    ...validMarkers.map((m) => [m.lat, m.lng] as [number, number]),
  ];

  return (
    <div className={cn('overflow-hidden rounded-lg border bg-muted', className)}>
      <MapContainer
        center={start ? [start.lat, start.lng] : ALMATY_CENTER}
        zoom={validTrack.length ? 14 : DEFAULT_ZOOM}
        scrollWheelZoom
        className="h-full w-full"
        style={{ minHeight: 'inherit' }}
      >
        <TileLayer url={OSM_TILE_URL} attribution={OSM_ATTRIBUTION} />

        {fitPositions.length > 0 && <FitBounds positions={fitPositions} />}

        {/* Маркеры точек маршрута (обычные Marker, дефолт-иконка). */}
        {validMarkers.map((m, i) => (
          <Marker key={`pm-${i}`} position={[m.lat, m.lng]}>
            {m.label && <Popup>{m.label}</Popup>}
          </Marker>
        ))}

        {/* Линия трека (карто-цвет, Leaflet-SVG). */}
        {line.length >= 2 && (
          <Polyline positions={line} pathOptions={{ color: TRACK_COLOR, weight: 4, opacity: 0.8 }} />
        )}

        {/* Старт — зелёный. */}
        {start && (
          <CircleMarker
            center={[start.lat, start.lng]}
            radius={8}
            pathOptions={{ color: '#ffffff', weight: 2, fillColor: MARKER_COLORS.success, fillOpacity: 0.9 }}
          >
            <Popup>Старт{start.at ? ` · ${start.at}` : ''}</Popup>
          </CircleMarker>
        )}

        {/* Финиш — красный (только если трек содержит более одной точки). */}
        {end && end !== start && (
          <CircleMarker
            center={[end.lat, end.lng]}
            radius={8}
            pathOptions={{ color: '#ffffff', weight: 2, fillColor: MARKER_COLORS.destructive, fillOpacity: 0.9 }}
          >
            <Popup>Финиш{end.at ? ` · ${end.at}` : ''}</Popup>
          </CircleMarker>
        )}
      </MapContainer>
    </div>
  );
}
