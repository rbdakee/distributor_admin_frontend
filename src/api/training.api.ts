import { http } from './http';
import { TRAINING_PROGRESS, TRAINING_CONFIG } from './endpoints';
import type { ListParams } from './types';

/** Тонкий API-слой обучения (read-only). Детальные DTO — за фич-сессиями. */
export const trainingApi = {
  progress: (params?: ListParams) =>
    http.get<unknown>(TRAINING_PROGRESS, { params }).then((r) => r.data),
  config: () => http.get<unknown>(TRAINING_CONFIG).then((r) => r.data),
};
