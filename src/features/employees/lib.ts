import type { TrainingStatus, UserStatus } from '@/api/types';

/**
 * Хелперы раздела «Сотрудники» (A11–A12). Чистые функции форматирования/признаков.
 */

/** Признак «нужно внимание»: minor-строка строго больше нуля (просрочка / к сдаче / к возврату). */
export function isPositiveMinor(minor: string | undefined): boolean {
  const compact = (minor ?? '').trim().replace(/\s/g, '');
  if (!/^-?\d+$/.test(compact)) return false;
  try {
    return BigInt(compact) > 0n;
  } catch {
    return false;
  }
}

/** Варианты фильтра статуса сотрудника (для Select). */
export const EMPLOYEE_STATUSES: readonly UserStatus[] = ['active', 'inactive'];

/** Ru-подпись статуса сотрудника (для опций фильтра). */
export function employeeStatusLabel(status: UserStatus): string {
  return status === 'active' ? 'Активные' : 'Деактивированные';
}

/** Секунды → «Xм Yс» (или «Xм» / «Yс» / «—»). Для средней длительности визита. */
export function formatDurationSec(sec: number | undefined): string {
  if (sec == null || !Number.isFinite(sec) || sec <= 0) return '—';
  const total = Math.round(sec);
  const m = Math.floor(total / 60);
  const s = total % 60;
  if (m && s) return `${m} мин ${s} с`;
  if (m) return `${m} мин`;
  return `${s} с`;
}

/** Балл блока обучения → «N / 100» или «—». */
export function formatScore(score: number | null | undefined): string {
  return score == null ? '—' : `${score} / 100`;
}

/**
 * Нормализует статус обучения к одному из допустимых значений TrainingStatus.
 * Живой бэкенд может вернуть `null` (обучение не назначено) — трактуем как `'not_started'`.
 */
export function getTrainingStatus(status: TrainingStatus | null | undefined): TrainingStatus {
  if (status === 'in_progress' || status === 'passed') return status;
  return 'not_started';
}
