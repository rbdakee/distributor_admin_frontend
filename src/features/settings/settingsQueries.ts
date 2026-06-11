import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  settingsApi,
  type SettingsResponse,
  type UpdateSettingsDto,
} from '@/api/settings.api';

/* ─────────────────────────── Ключи запросов ─────────────────────────── */

export const settingsKeys = {
  all: ['settings'] as const,
};

/* ─────────────────────────── Чтение ─────────────────────────── */

/** A29 — системные настройки (политика обучения + операционные параметры). */
export function useSettings() {
  return useQuery<SettingsResponse>({
    queryKey: settingsKeys.all,
    queryFn: () => settingsApi.get(),
  });
}

/* ─────────────────────────── Мутация ─────────────────────────── */

/**
 * A29 — обновление ТОЛЬКО операционных параметров. После успеха инвалидируем запрос,
 * чтобы SourceBadge перерисовались в «Переопределено». PATCH возвращает свежий объект —
 * сразу кладём его в кэш, чтобы UI обновился без дополнительного refetch.
 */
export function useUpdateSettings() {
  const qc = useQueryClient();
  return useMutation<SettingsResponse, unknown, UpdateSettingsDto>({
    mutationFn: (dto) => settingsApi.update(dto),
    onSuccess: (data) => {
      qc.setQueryData(settingsKeys.all, data);
      void qc.invalidateQueries({ queryKey: settingsKeys.all });
    },
  });
}
