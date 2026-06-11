import { format, parseISO } from 'date-fns';
import { ru } from 'date-fns/locale';

/** Заглушка для пустого/битого значения даты. */
const DASH = '—';

/** Парсит ISO-строку, возвращая null при пустом/некорректном значении. */
function safeParse(iso: string | null | undefined): Date | null {
  if (!iso || typeof iso !== 'string') return null;
  const d = parseISO(iso);
  return Number.isNaN(d.getTime()) ? null : d;
}

/** `dd.MM.yyyy` (ru). Пустое/битое значение → «—». */
export function formatDate(iso: string | null | undefined): string {
  const d = safeParse(iso);
  return d ? format(d, 'dd.MM.yyyy', { locale: ru }) : DASH;
}

/** `dd.MM.yyyy HH:mm` (ru). Пустое/битое значение → «—». */
export function formatDateTime(iso: string | null | undefined): string {
  const d = safeParse(iso);
  return d ? format(d, 'dd.MM.yyyy HH:mm', { locale: ru }) : DASH;
}
