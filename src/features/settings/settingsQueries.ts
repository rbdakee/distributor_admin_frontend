import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  settingsApi,
  type SettingsResponse,
  type UpdateSettingsDto,
} from '@/api/settings.api';
import type { FieldMode } from '@/api/types';
import { getRole } from '@/lib/scope';
import { useAuthStore } from '@/features/auth/store';

/* ─────────────────────────── Ключи запросов ─────────────────────────── */

export const settingsKeys = {
  all: ['settings'] as const,
};

/* ─────────────────────────── Чтение ─────────────────────────── */

/**
 * A29 — системные настройки (политика обучения + операционные параметры).
 *
 * `staleTime` — потому что настройки читает не только сам экран A29: `useFieldMode`
 * спрашивает режим компании на A9/A28/A31. Мутация кладёт свежий ответ в кэш сама,
 * так что на A29 это ничего не «замораживает».
 */
export function useSettings(enabled = true) {
  return useQuery<SettingsResponse>({
    queryKey: settingsKeys.all,
    queryFn: () => settingsApi.get(),
    enabled,
    staleTime: 5 * 60_000,
  });
}

/**
 * Режим полевой работы компании (Wave 26, D84) для экранов, которые прячут поля подроли:
 * A9 «Преселлер», A28 «Подроль», A31 «Аудитория» — в `unified` они не действуют.
 *
 * ⚠ `GET /admin/settings` — ADMIN-ONLY, поэтому запрос уходит только у админа. Все три
 * экрана-потребителя тоже admin-only, так что 403 здесь не случается; для остальных
 * ролей возвращается стандарт `split` (= ничего не прячем).
 *
 * Пока режим НЕ известен (загрузка/ошибка/не админ) — считаем `split`: скрывать поле
 * можно, только положительно зная, что компания в едином режиме, иначе админ увидит
 * форму без преселлера и решит, что закрепление потеряно.
 */
export function useFieldMode(): { mode: FieldMode; isUnified: boolean; isLoading: boolean } {
  const isAdmin = getRole(useAuthStore((s) => s.user)) === 'admin';
  const q = useSettings(isAdmin);
  const mode = q.data?.operational?.fieldMode?.value ?? 'split';
  return { mode, isUnified: mode === 'unified', isLoading: q.isLoading };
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
