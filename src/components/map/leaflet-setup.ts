/**
 * Side-effect модуль инициализации Leaflet (план §8 / §13).
 *
 * Назначение:
 *  1) Подключить стили Leaflet (`leaflet/dist/leaflet.css`) — без них тайлы/контролы
 *     рендерятся «сломанными».
 *  2) Починить дефолтные png-иконки маркеров. Под Vite Leaflet не может сам
 *     вычислить URL'ы картинок (его `_getIconUrl` опирается на относительные пути
 *     внутри собранного бандла), из-за чего `<Marker>` показывает «битую» иконку.
 *     Лечится подменой `L.Icon.Default` на URL'ы, импортированные через `?url`
 *     (Vite вернёт корректный путь к ассету и в dev, и в prod-сборке).
 *
 * ВАЖНО: каждый map-компонент должен импортировать этот модуль ПЕРВЫМ (до создания
 * карты), чтобы стили и иконки были готовы к моменту рендера.
 *
 * Примечание: S1 рисует точки/трек через `CircleMarker` (SVG, без png), поэтому
 * дефолтная иконка нужна лишь как страховка для случаев, где используется обычный
 * `<Marker>` (MiniMap entry/exit, MapPicker). Фикс ниже это покрывает.
 */
import 'leaflet/dist/leaflet.css';
import L from 'leaflet';

// Vite вернёт реальные URL-ы ассетов (строки) — пригодны и для dev, и для build.
import markerIcon2x from 'leaflet/dist/images/marker-icon-2x.png?url';
import markerIcon from 'leaflet/dist/images/marker-icon.png?url';
import markerShadow from 'leaflet/dist/images/marker-shadow.png?url';

let applied = false;

/**
 * Чинит дефолтные иконки маркеров Leaflet под Vite. Идемпотентна —
 * повторные вызовы (несколько карт на странице) безопасны.
 */
export function ensureLeafletIcons(): void {
  if (applied) return;
  applied = true;

  // Убираем встроенный резолвер URL'ов — иначе он перезатрёт наши пути.
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  delete (L.Icon.Default.prototype as any)._getIconUrl;

  L.Icon.Default.mergeOptions({
    iconRetinaUrl: markerIcon2x,
    iconUrl: markerIcon,
    shadowUrl: markerShadow,
  });
}

// Выполняем сразу при импорте модуля (side-effect), чтобы вызывающему коду
// достаточно было просто `import './leaflet-setup'`.
ensureLeafletIcons();
