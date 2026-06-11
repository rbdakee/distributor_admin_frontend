import { QueryClient } from '@tanstack/react-query';

/**
 * Единый клиент server-state (план §7).
 * - staleTime 30s — списки/карточки не дёргаются на каждый ремоунт.
 * - retry 1 для запросов (одна повторная попытка на флуктуацию сети).
 * - refetchOnWindowFocus false — без рефетча при возврате во вкладку.
 * - mutations retry 0 — мутации не повторяем (идемпотентность не гарантирована).
 */
export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      retry: 1,
      refetchOnWindowFocus: false,
    },
    mutations: {
      retry: 0,
    },
  },
});
