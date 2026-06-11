import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  syncApi,
  type SyncMonitor,
  type SyncErrorItem,
  type SyncErrorsListParams,
  type CloseErrorDto,
} from '@/api/sync.api';
import { auditApi, type AuditEntry, type AuditListParams } from '@/api/audit.api';
import type { Paginated } from '@/api/types';

/* ─────────────────────────── Ключи запросов ─────────────────────────── */

export const syncKeys = {
  all: ['sync'] as const,
  monitor: () => [...syncKeys.all, 'monitor'] as const,
  errors: () => [...syncKeys.all, 'errors'] as const,
  errorList: (params: SyncErrorsListParams) => [...syncKeys.errors(), params] as const,
};

export const auditKeys = {
  all: ['audit'] as const,
  lists: () => [...auditKeys.all, 'list'] as const,
  list: (params: AuditListParams) => [...auditKeys.lists(), params] as const,
};

/* ─────────────────────────── Монитор синхронизации (A24) ─────────────────────────── */

/** A24 — сводка монитора (очередь, последняя синхронизация, проблемные документы). */
export function useSyncMonitor() {
  return useQuery<SyncMonitor>({
    queryKey: syncKeys.monitor(),
    queryFn: () => syncApi.monitor(),
  });
}

/** A24 — список ошибок синхронизации (пагинация). */
export function useSyncErrors(params: SyncErrorsListParams) {
  return useQuery<Paginated<SyncErrorItem>>({
    queryKey: syncKeys.errorList(params),
    queryFn: () => syncApi.errors(params),
    placeholderData: (prev) => prev,
  });
}

/** A24 — ручное закрытие ошибки (reason). Инвалидирует список ошибок + сводку. */
export function useCloseSyncError() {
  const qc = useQueryClient();
  return useMutation<SyncErrorItem, unknown, { id: string; dto: CloseErrorDto }>({
    mutationFn: ({ id, dto }) => syncApi.closeError(id, dto),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: syncKeys.errors() });
      void qc.invalidateQueries({ queryKey: syncKeys.monitor() });
    },
  });
}

/* ─────────────────────────── Журнал аудита (A25) ─────────────────────────── */

/** A25 — лента аудита с фильтрами (пагинация). */
export function useAudit(params: AuditListParams) {
  return useQuery<Paginated<AuditEntry>>({
    queryKey: auditKeys.list(params),
    queryFn: () => auditApi.list(params),
    placeholderData: (prev) => prev,
  });
}
