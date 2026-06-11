import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  cashApi,
  type CashAccount,
  type CashCorrectDto,
  type CashDepositDto,
  type CashReconciliation,
} from '@/api/cash.api';
import { usersApi, ROLE_IDS, type User } from '@/api/users.api';
import type { ListParams, Paginated } from '@/api/types';

/* ─────────────────────────── Ключи запросов ─────────────────────────── */

export const cashKeys = {
  all: ['cash'] as const,
  lists: () => [...cashKeys.all, 'list'] as const,
  list: (params: ListParams) => [...cashKeys.lists(), params] as const,
  recons: () => [...cashKeys.all, 'recon'] as const,
  recon: (repId: string) => [...cashKeys.recons(), repId] as const,
};

/* ─────────────────────────── Чтение ─────────────────────────── */

/** A23 — список наличных по ТП (пагинация {data,hasNextPage}). */
export function useCashList(params: ListParams) {
  return useQuery<Paginated<CashAccount>>({
    queryKey: cashKeys.list(params),
    queryFn: () => cashApi.list(params),
    placeholderData: (prev) => prev,
  });
}

/** A23 — сверка наличных одного ТП. */
export function useCashReconciliation(repId: string | undefined) {
  return useQuery<CashReconciliation>({
    queryKey: cashKeys.recon(repId ?? ''),
    queryFn: () => cashApi.getByRep(repId as string),
    enabled: Boolean(repId),
  });
}

/**
 * Лёгкий список ТП (sales_rep) — для резолва имён по salesRepId.
 * TODO(P2): убрать, когда бэкенд встроит salesRep.fullName в /cash.
 */
export function useSalesRepsLookup(enabled = true) {
  const params: ListParams = { roleId: ROLE_IDS.sales_rep, limit: 200 };
  return useQuery<Paginated<User>>({
    queryKey: ['users', 'list', params] as const,
    queryFn: () => usersApi.list(params),
    enabled,
    staleTime: 60_000,
  });
}

/* ─────────────────────────── Мутации ─────────────────────────── */

/** Инвалидация списков + (опц.) сверки конкретного ТП. */
function useInvalidateCash() {
  const qc = useQueryClient();
  return (repId?: string) => {
    void qc.invalidateQueries({ queryKey: cashKeys.lists() });
    if (repId) void qc.invalidateQueries({ queryKey: cashKeys.recon(repId) });
  };
}

/** Инкассация (сдать наличные). 422 INSUFFICIENT_CASH обрабатывает вызывающий. */
export function useCashDeposit() {
  const invalidate = useInvalidateCash();
  return useMutation<CashReconciliation, unknown, { repId: string; dto: CashDepositDto }>({
    mutationFn: ({ repId, dto }) => cashApi.deposit(repId, dto),
    onSuccess: (_data, { repId }) => invalidate(repId),
  });
}

/** Корректировка наличных (опасная). 422 REASON_REQUIRED / INSUFFICIENT_CASH — у вызывающего. */
export function useCashCorrect() {
  const invalidate = useInvalidateCash();
  return useMutation<CashReconciliation, unknown, { repId: string; dto: CashCorrectDto }>({
    mutationFn: ({ repId, dto }) => cashApi.correct(repId, dto),
    onSuccess: (_data, { repId }) => invalidate(repId),
  });
}
