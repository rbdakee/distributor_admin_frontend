/**
 * MapPicker (план §9 A9): выбор координат точки кликом по карте. Клик ставит/
 * двигает маркер и зовёт `onChange({ lat, lng })`. Под текущие lat/lng —
 * подпись. На mobile карта на всю ширину, высота ≥ 300px.
 *
 * Использует обычный `<Marker>` (дефолт-иконка починена в leaflet-setup из
 * map-слоя — этот единственный form-файл переиспользует карто-инициализацию).
 */
import '@/components/map/leaflet-setup';
import { useEffect } from 'react';
import { MapPinned } from 'lucide-react';
import { MapContainer, Marker, TileLayer, useMap, useMapEvents } from 'react-leaflet';
import { cn } from '@/lib/cn';
import {
  ALMATY_CENTER,
  DEFAULT_ZOOM,
  OSM_ATTRIBUTION,
  OSM_TILE_URL,
} from '@/components/map/map-shared';

export interface MapPickerProps {
  /** Текущая широта. */
  lat?: number;
  /** Текущая долгота. */
  lng?: number;
  /** Колбэк выбора координат. */
  onChange: (coords: { lat: number; lng: number }) => void;
  /** Доп. классы контейнера. Высота по умолчанию — ≥300px (см. ниже). */
  className?: string;
}

function isValid(lat?: number, lng?: number): boolean {
  return Number.isFinite(lat) && Number.isFinite(lng);
}

/** Ловит клик по карте и пробрасывает координаты наружу. */
function ClickHandler({ onPick }: { onPick: (coords: { lat: number; lng: number }) => void }) {
  useMapEvents({
    click(e) {
      onPick({ lat: e.latlng.lat, lng: e.latlng.lng });
    },
  });
  return null;
}

/** Плавно центрирует карту на выбранной координате при её изменении извне. */
function RecenterOnChange({ lat, lng }: { lat?: number; lng?: number }) {
  const map = useMap();
  useEffect(() => {
    if (isValid(lat, lng)) {
      map.panTo([lat as number, lng as number]);
    }
  }, [map, lat, lng]);
  return null;
}

/**
 * Карта-пикер координат. Контейнер имеет высоту ≥300px по умолчанию
 * (`min-h-[300px]`), её можно переопределить через `className`.
 */
export function MapPicker({ lat, lng, onChange, className }: MapPickerProps) {
  const hasValue = isValid(lat, lng);
  const center: [number, number] = hasValue ? [lat as number, lng as number] : ALMATY_CENTER;

  return (
    <div className={cn('w-full', className)}>
      <div className="min-h-[300px] overflow-hidden rounded-lg border bg-muted [&_.leaflet-container]:cursor-crosshair">
        <MapContainer
          center={center}
          zoom={hasValue ? 15 : DEFAULT_ZOOM}
          scrollWheelZoom
          className="h-full min-h-[300px] w-full"
        >
          <TileLayer url={OSM_TILE_URL} attribution={OSM_ATTRIBUTION} />
          <ClickHandler onPick={onChange} />
          <RecenterOnChange lat={lat} lng={lng} />
          {hasValue && <Marker position={[lat as number, lng as number]} />}
        </MapContainer>
      </div>

      {/* Подпись текущих координат / подсказка. */}
      <p className="mt-2 flex items-center gap-1.5 text-sm text-muted-foreground">
        <MapPinned aria-hidden="true" className="size-4 shrink-0" />
        {hasValue ? (
          <span>
            <span className="font-medium text-foreground">{(lat as number).toFixed(6)}</span>
            {', '}
            <span className="font-medium text-foreground">{(lng as number).toFixed(6)}</span>
          </span>
        ) : (
          <span>Нажмите на карту, чтобы выбрать координаты</span>
        )}
      </p>
    </div>
  );
}
