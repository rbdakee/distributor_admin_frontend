import type { VisitType } from '@/api/types';
import type { ChecklistAnswer, SalesRepRef } from '@/api/visits.api';
import { refLabel } from '@/lib/ref';
import { visitTypeMap } from '@/components/status/statusMaps';

/**
 * Хелперы кластера «Поле» (A3–A6): формат длительности, опции фильтров,
 * человекочитаемое значение ответа чек-листа.
 */

/**
 * Подсказка к пометке «Без чек-листа» (Wave 23, D77) — текст согласован письмом бэка.
 * Пометку ставит сервер в момент приёма документов; снять её из офиса нельзя.
 */
export const CHECKUP_BYPASSED_HINT =
  'ТП отправил документы, не пройдя чек-лист; визит на контроле супервайзера';

/** Все значения типа визита (для фильтра/опций). */
export const VISIT_TYPES: VisitType[] = ['full', 'light', 'repeat', 'unplanned'];

/** Ru-подпись типа визита (из общей карты статусов). */
export function visitTypeLabel(value: VisitType): string {
  return visitTypeMap[value]?.label ?? value;
}

/**
 * Длительность визита `durationSec` → компактная ru-строка.
 * < 60 c → «Xс»; < 60 мин → «Xм»; иначе «Xч Yм». 0/некорректно → «—».
 */
export function formatDuration(durationSec: number | null | undefined): string {
  if (durationSec == null || !Number.isFinite(durationSec) || durationSec <= 0) return '—';
  const total = Math.round(durationSec);
  if (total < 60) return `${total}с`;
  const minutes = Math.floor(total / 60);
  if (minutes < 60) return `${minutes}м`;
  const hours = Math.floor(minutes / 60);
  const rem = minutes % 60;
  return rem ? `${hours}ч ${rem}м` : `${hours}ч`;
}

/**
 * Человекочитаемое значение ответа чек-листа по его типу.
 * yes_no → Да/Нет; number → число; select/comment → текст; пусто → «—».
 */
export function formatChecklistValue(answer: Pick<ChecklistAnswer, 'type' | 'value'>): string {
  const { type, value } = answer;
  if (value === null || value === undefined || value === '') return '—';
  if (type === 'yes_no') return value ? 'Да' : 'Нет';
  if (type === 'number') return String(value);
  return String(value);
}

/** Признак «облегчённого» визита (light): без фото и без ответов чек-листа (BP 5). */
export function isLightVisit(visitType: VisitType): boolean {
  return visitType === 'light';
}

/** Опция селекта ТП (id + ФИО). */
export interface RepOption {
  id: string;
  label: string;
}

/**
 * Уникальные ТП из загруженной страницы — для Select-фильтра по ТП.
 * Имя приходит уже встроенным (salesRep.fullName); ref может быть null (вне скоупа)
 * — такие записи пропускаем, имя резолвим через refLabel (фолбэк на «—»).
 */
export function repOptionsFrom(
  items: Array<{ salesRep: SalesRepRef | null }> | undefined,
): RepOption[] {
  if (!items) return [];
  const map = new Map<string, string>();
  for (const it of items) {
    if (it.salesRep && !map.has(it.salesRep.id)) {
      map.set(it.salesRep.id, refLabel(it.salesRep));
    }
  }
  return [...map].map(([id, label]) => ({ id, label }));
}
