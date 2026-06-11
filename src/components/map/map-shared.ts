/**
 * Общие константы/типы карто-слоя (план §8). Только то, что переиспользуют
 * несколько map-компонентов: дефолт-центр, параметры тайлов и словарь
 * статус→цвет маркера.
 *
 * ВНИМАНИЕ — про цвета: это ЕДИНСТВЕННОЕ место в проекте, где допускаются явные
 * hex-цвета (а не CSS-токены/tailwind-классы). Причина: Leaflet рисует
 * `CircleMarker`/`Polyline` как нативный SVG и НЕ понимает tailwind-классы для
 * заливки (`pathOptions.color`/`fillColor` ждут реальный цвет). Значения ниже —
 * прямые hex-эквиваленты статусных HSL-токенов из `index.css`
 * (--success/--warning/--destructive/--info/--muted-foreground), чтобы маркеры
 * визуально совпадали с бейджами остального UI.
 */
import type { PointStatus } from '@/api/types';

/** Дефолт-центр карты — Алматы (план §8). */
export const ALMATY_CENTER: [number, number] = [43.238, 76.945];

/** Дефолт-зум для одиночного/пустого вида. */
export const DEFAULT_ZOOM = 12;

/** URL OSM-тайлов для MVP (план §13). */
export const OSM_TILE_URL = 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png';

/** Атрибуция OSM (обязательна по лицензии). */
export const OSM_ATTRIBUTION =
  '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors';

/**
 * Палитра маркеров — hex-эквиваленты статусных токенов (см. шапку файла).
 * НЕ использовать вне Leaflet-SVG: для обычного UI берите токены/классы.
 */
export const MARKER_COLORS = {
  success: '#16a34a', // --success  142 71% 38%  → зелёный (без долга / активна)
  warning: '#f59e0b', // --warning   38 92% 50%  → янтарь (предупреждение / приостановлена)
  destructive: '#dc2626', // --destructive 0 72% 51% → красный (долг / заблокирована)
  info: '#0ea5e9', // --info     199 89% 48%  → голубой (новая / нейтральный акцент)
  muted: '#64748b', // --muted-foreground 215 16% 47% → серый (архив / нет статуса)
} as const;

/** Цвет линии трека/связи (используем info как нейтральный акцент). */
export const TRACK_COLOR = MARKER_COLORS.info;

/** Описание элемента легенды (статусный цвет + ru-подпись). */
export interface LegendItem {
  color: string;
  label: string;
}

/**
 * Цвет маркера точки по бизнес-смыслу. Долг/просрочка важнее статуса
 * жизненного цикла → если `hasDebt`, маркер красный (план §9 A6:
 * «цветом по статусу … заблокирована/ошибка»).
 */
export function pointMarkerColor(status?: PointStatus, hasDebt?: boolean): string {
  if (hasDebt) return MARKER_COLORS.destructive;
  switch (status) {
    case 'active':
      return MARKER_COLORS.success;
    case 'suspended':
      return MARKER_COLORS.warning;
    case 'archived':
      return MARKER_COLORS.muted;
    case 'new':
      return MARKER_COLORS.info;
    default:
      return MARKER_COLORS.muted;
  }
}

/** Легенда карты точек (план §9 A6 — статус/долг → цвет). */
export const POINTS_LEGEND: LegendItem[] = [
  { color: MARKER_COLORS.success, label: 'Активна' },
  { color: MARKER_COLORS.warning, label: 'Приостановлена' },
  { color: MARKER_COLORS.info, label: 'Новая' },
  { color: MARKER_COLORS.muted, label: 'В архиве' },
  { color: MARKER_COLORS.destructive, label: 'Долг / блокировка' },
];
