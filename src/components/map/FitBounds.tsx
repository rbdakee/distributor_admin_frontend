/**
 * Невизуальный helper: подгоняет область карты под набор координат
 * (`map.fitBounds`). Используется PointsMap/TrackMap для автоцентрирования,
 * когда явный `center` не задан.
 *
 * Рендерит `null` — работает только через side-effect над инстансом карты.
 */
import { useEffect } from 'react';
import L from 'leaflet';
import { useMap } from 'react-leaflet';

export interface FitBoundsProps {
  /** Координаты, под которые подгоняем вид. Пустой массив → ничего не делаем. */
  positions: Array<[number, number]>;
  /** Отступ внутри карты (px). По умолчанию 32. */
  padding?: number;
  /** Не приближать ближе этого зума (для одиночной точки). */
  maxZoom?: number;
}

export function FitBounds({ positions, padding = 32, maxZoom = 16 }: FitBoundsProps) {
  const map = useMap();

  useEffect(() => {
    if (positions.length === 0) return;
    const bounds = L.latLngBounds(positions);
    if (!bounds.isValid()) return;
    map.fitBounds(bounds, { padding: [padding, padding], maxZoom });
    // Пересчитываем при изменении набора координат.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [map, JSON.stringify(positions), padding, maxZoom]);

  return null;
}
