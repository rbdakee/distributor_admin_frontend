import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  cashDeskApi,
  type CashDeskAmountDto,
  type CashDeskCorrectDto,
  type CashDeskMovement,
  type CashDeskMovementsParams,
  type CashDeskReconciliation,
} from '@/api/cashDesk.api';
import type { Paginated } from '@/api/types';

/* ─────────────────────────── Ключи запросов ─────────────────────────── */

export const cashDeskKeys = {
  all: ['cash-desk'] as const,
  recon: () => [...cashDeskKeys.all, 'recon'] as const,
  movementLists: () => [...cashDeskKeys.all, 'movements'] as const,
  movements: (params: CashDeskMovementsParams) => [...cashDeskKeys.movementLists(), params] as const,
};

/* ─────────────────────────── Чтение ─────────────────────────── */

/** A30 — сверка кассы компании. `enabled=false` для не-admin (бэкенд отдаст 403). */
export function useCashDeskRecon(enabled = true) {
  return useQuery<CashDeskReconciliation>({
    queryKey: cashDeskKeys.recon(),
    queryFn: () => cashDeskApi.get(),
    enabled,
  });
}

/** A30 — лента движений кассы (пагинация {data,hasNextPage}). */
export function useCashDeskMovements(params: CashDeskMovementsParams, enabled = true) {
  return useQuery<Paginated<CashDeskMovement>>({
    queryKey: cashDeskKeys.movements(params),
    queryFn: () => cashDeskApi.movements(params),
    enabled,
    placeholderData: (prev) => prev,
  });
}

/* ─────────────────────────── Мутации ─────────────────────────── */

/**
 * Все три мутации возвращают обновлённую сверку — кладём её в кэш напрямую
 * (перезапрос `GET /cash-desk` не нужен) и инвалидируем только ленту.
 */
function useApplyRecon() {
  const qc = useQueryClient();
  return (recon: CashDeskReconciliation) => {
    qc.setQueryData(cashDeskKeys.recon(), recon);
    void qc.invalidateQueries({ queryKey: cashDeskKeys.movementLists() });
  };
}

/** Ручное внесение в кассу. 422 REASON_REQUIRED — у вызывающего. */
export function useCashDeskIncome() {
  const apply = useApplyRecon();
  return useMutation<CashDeskReconciliation, unknown, CashDeskAmountDto>({
    mutationFn: (dto) => cashDeskApi.income(dto),
    onSuccess: apply,
  });
}

/** Ручной расход из кассы. 422 INSUFFICIENT_CASH_DESK / REASON_REQUIRED — у вызывающего. */
export function useCashDeskExpense() {
  const apply = useApplyRecon();
  return useMutation<CashDeskReconciliation, unknown, CashDeskAmountDto>({
    mutationFn: (dto) => cashDeskApi.expense(dto),
    onSuccess: apply,
  });
}

/** Корректировка кассы (знаковая дельта ≠ 0). 422 INSUFFICIENT_CASH_DESK / VALIDATION. */
export function useCashDeskCorrect() {
  const apply = useApplyRecon();
  return useMutation<CashDeskReconciliation, unknown, CashDeskCorrectDto>({
    mutationFn: (dto) => cashDeskApi.correct(dto),
    onSuccess: apply,
  });
}
