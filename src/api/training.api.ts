import { http } from './http';
import { TRAINING_PROGRESS, TRAINING_CONFIG } from './endpoints';
import type { ListParams, Paginated, TrainingStatus } from './types';
import type { TrainingBlock } from './employees.api';

/* ─────────────────────────── Доменные типы «Обучение» (§11) ───────────────────────────
 * Read-only полевые эндпоинты Wave 3 (на MSW-моках). Прогресс ТП по блокам + политика
 * обучения (обязательность, мин. балл). Типизация толерантная (`[k:string]: unknown`).
 */

/** Прогресс обучения одного ТП (по блокам). */
export interface TrainingProgressItem {
  salesRepId: string;
  fullName: string;
  status: TrainingStatus;
  blocks: TrainingBlock[];
  [k: string]: unknown;
}

/** Параметры прогресса обучения: пагинация + фильтр по ТП. */
export interface TrainingProgressParams extends ListParams {
  salesRepId?: string;
}

/** Значение одного параметра политики обучения. */
export interface TrainingConfigValue<T> {
  value: T;
  [k: string]: unknown;
}

/** Политика обучения: обязательность прохождения + минимальный проходной балл. */
export interface TrainingConfig {
  trainingRequired: TrainingConfigValue<boolean>;
  trainingMinScore: TrainingConfigValue<number>;
  [k: string]: unknown;
}

/** Тонкий API-слой обучения (read-only). */
export const trainingApi = {
  progress: (params?: TrainingProgressParams) =>
    http.get<Paginated<TrainingProgressItem>>(TRAINING_PROGRESS, { params }).then((r) => r.data),
  config: () => http.get<TrainingConfig>(TRAINING_CONFIG).then((r) => r.data),
};
