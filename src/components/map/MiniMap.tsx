/**
 * Мини-карта визита (план §9 A4): показывает гео-метку входа (entry) и/или
 * выхода (exit), при наличии обеих — линию между ними. По сути не
 * интерактивная (без зум-контрола и скролл-зума) — это иллюстрация в карточке.
 *
 * Используем `CircleMarker` (entry — зелёный, exit — янтарь) вместо png-иконок,
 * чтобы различать метки цветом и не тянуть png (см. map-shared про цвета).
 */
import './leaflet-setup';
import { CircleMarker, MapContainer, Polyline, Popup, TileLayer } from 'react-leaflet';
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

/** Гео-координата. */
export interface LatLng {
  lat: number;
  lng: number;
}

export interface MiniMapProps {
  /** Точка входа в визит. */
  entry?: LatLng;
  /** Точка выхода из визита. */
  exit?: LatLng;
  /** Классы контейнера. Высоту задаёт снаружи (карте нужен явный размер). */
  className?: string;
}

function isValid(p?: LatLng): p is LatLng {
  return !!p && Number.isFinite(p.lat) && Number.isFinite(p.lng);
}

/**
 * Мини-карта entry/exit. При пустых данных рисует карту с дефолт-центром
 * (Алматы). Высоту задайте через `className` (например, `h-48`).
 */
export function MiniMap({ entry, exit, className }: MiniMapProps) {
  const validEntry = isValid(entry) ? entry : undefined;
  const validExit = isValid(exit) ? exit : undefined;

  const positions: Array<[number, number]> = [];
  if (validEntry) positions.push([validEntry.lat, validEntry.lng]);
  if (validExit) positions.push([validExit.lat, validExit.lng]);

  const center = positions[0] ?? ALMATY_CENTER;

  return (
    <div className={cn('overflow-hidden rounded-lg border bg-muted', className)}>
      <MapContainer
        center={center}
        zoom={positions.length ? 15 : DEFAULT_ZOOM}
        scrollWheelZoom={false}
        zoomControl={false}
        dragging
        doubleClickZoom={false}
        className="h-full w-full"
        style={{ minHeight: 'inherit' }}
      >
        <TileLayer url={OSM_TILE_URL} attribution={OSM_ATTRIBUTION} />

        {positions.length > 0 && <FitBounds positions={positions} maxZoom={16} />}

        {/* Линия entry→exit (карто-цвет, Leaflet-SVG). */}
        {validEntry && validExit && (
          <Polyline
            positions={[
              [validEntry.lat, validEntry.lng],
              [validExit.lat, validExit.lng],
            ]}
            pathOptions={{ color: TRACK_COLOR, weight: 3, opacity: 0.7, dashArray: '6 6' }}
          />
        )}

        {validEntry && (
          <CircleMarker
            center={[validEntry.lat, validEntry.lng]}
            radius={8}
            pathOptions={{ color: '#ffffff', weight: 2, fillColor: MARKER_COLORS.success, fillOpacity: 0.9 }}
          >
            <Popup>Вход</Popup>
          </CircleMarker>
        )}

        {validExit && (
          <CircleMarker
            center={[validExit.lat, validExit.lng]}
            radius={8}
            pathOptions={{ color: '#ffffff', weight: 2, fillColor: MARKER_COLORS.warning, fillOpacity: 0.9 }}
          >
            <Popup>Выход</Popup>
          </CircleMarker>
        )}
      </MapContainer>
    </div>
  );
}
