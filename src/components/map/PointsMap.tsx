/**
 * A6 «Карта точек» (план §9 A6): торговые точки на OSM-карте, цветом по статусу/
 * долгу, опционально координаты визитов; авто-центрирование по точкам; легенда.
 *
 * Точки рисуются через `CircleMarker` (SVG) — не требует png-иконок и позволяет
 * красить заливку по статусу (см. map-shared про явные цвета). Маркеры визитов —
 * обычные `Marker` (дефолт-иконка починена в leaflet-setup).
 */
import './leaflet-setup';
import { CircleMarker, MapContainer, Marker, Popup, TileLayer } from 'react-leaflet';
import type { PointStatus } from '@/api/types';
import { cn } from '@/lib/cn';
import { FitBounds } from './FitBounds';
import {
  ALMATY_CENTER,
  DEFAULT_ZOOM,
  OSM_ATTRIBUTION,
  OSM_TILE_URL,
  POINTS_LEGEND,
  pointMarkerColor,
} from './map-shared';

/** Точка на карте. */
export interface PointMapItem {
  id: string;
  lat: number;
  lng: number;
  name?: string | null;
  status?: PointStatus;
  hasDebt?: boolean;
}

/** Координата визита (доп. слой). */
export interface VisitMarker {
  lat: number;
  lng: number;
  label?: string;
}

export interface PointsMapProps {
  /** Торговые точки. Пустой массив → просто карта с дефолт-центром. */
  points: PointMapItem[];
  /** Координаты визитов (опционально). */
  visitMarkers?: VisitMarker[];
  /** Явный центр; если не задан — авто-fit по точкам/визитам. */
  center?: [number, number];
  /** Явный зум (для случая с заданным center или пустых данных). */
  zoom?: number;
  /** Классы контейнера. Высота задаётся снаружи (карте нужен явный размер). */
  className?: string;
}

/** Корректность координаты (число, не NaN). */
function isValidLatLng(lat: number, lng: number): boolean {
  return Number.isFinite(lat) && Number.isFinite(lng);
}

/**
 * Карта торговых точек. Контейнеру обязательно нужен явный размер — задайте
 * высоту через `className` (например, `h-[480px]` / `h-full min-h-[320px]`).
 */
export function PointsMap({
  points,
  visitMarkers = [],
  center,
  zoom,
  className,
}: PointsMapProps) {
  const validPoints = points.filter((p) => isValidLatLng(p.lat, p.lng));
  const validVisits = visitMarkers.filter((v) => isValidLatLng(v.lat, v.lng));

  const allPositions: Array<[number, number]> = [
    ...validPoints.map((p) => [p.lat, p.lng] as [number, number]),
    ...validVisits.map((v) => [v.lat, v.lng] as [number, number]),
  ];

  // Авто-fit только когда центр не задан и есть что показывать.
  const shouldFit = !center && allPositions.length > 0;

  return (
    <div className={cn('relative overflow-hidden rounded-lg border bg-muted', className)}>
      <MapContainer
        center={center ?? ALMATY_CENTER}
        zoom={zoom ?? DEFAULT_ZOOM}
        scrollWheelZoom
        className="h-full w-full"
        style={{ minHeight: 'inherit' }}
      >
        <TileLayer url={OSM_TILE_URL} attribution={OSM_ATTRIBUTION} />

        {shouldFit && <FitBounds positions={allPositions} />}

        {validPoints.map((p) => {
          const color = pointMarkerColor(p.status, p.hasDebt);
          return (
            <CircleMarker
              key={p.id}
              center={[p.lat, p.lng]}
              radius={8}
              // Карто-специфичный слой: Leaflet-SVG требует реальные цвета (см. map-shared).
              pathOptions={{
                color: '#ffffff',
                weight: 2,
                fillColor: color,
                fillOpacity: 0.9,
              }}
            >
              {p.name && (
                <Popup>
                  <span className="font-medium">{p.name}</span>
                  {p.hasDebt && <span className="block text-destructive">Есть задолженность</span>}
                </Popup>
              )}
            </CircleMarker>
          );
        })}

        {validVisits.map((v, i) => (
          <Marker key={`visit-${i}`} position={[v.lat, v.lng]}>
            {v.label && <Popup>{v.label}</Popup>}
          </Marker>
        ))}
      </MapContainer>

      {/* Легенда: статус→цвет (план §9 A6). Сам UI — токены, кружки — карто-цвета. */}
      <div className="pointer-events-none absolute bottom-2 left-2 z-[1000] rounded-md border bg-card/95 px-2.5 py-2 text-xs shadow-sm backdrop-blur">
        <ul className="space-y-1">
          {POINTS_LEGEND.map((item) => (
            <li key={item.label} className="flex items-center gap-2">
              <span
                aria-hidden="true"
                className="inline-block size-2.5 shrink-0 rounded-full"
                style={{ backgroundColor: item.color }}
              />
              <span className="text-card-foreground">{item.label}</span>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
