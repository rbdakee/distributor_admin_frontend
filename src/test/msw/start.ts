/**
 * Запуск браузерного MSW-воркера для доменов без живого бэка (Wave 5:
 * training/sync/audit — см. browserHandlers).
 *
 * Стратегия: моки включены ТОЛЬКО в dev и ТОЛЬКО при не выключенном флаге
 * `VITE_ENABLE_MSW` (по умолчанию ВКЛ). В проде функция — no-op (гард `import.meta.env.DEV`),
 * поэтому воркер и его динамический импорт не попадают в прод-сборку.
 *
 * `onUnhandledRequest: 'bypass'` — все готовые домены (:3100) уходят на бэкенд как есть;
 * перехватываются только пути из browserHandlers.
 */
export async function enableMocking(): Promise<void> {
  if (!import.meta.env.DEV) return;
  // По умолчанию ВКЛ в dev; выключение — явным VITE_ENABLE_MSW=false.
  if (import.meta.env.VITE_ENABLE_MSW === 'false') return;

  const { worker } = await import('./browser');
  await worker.start({
    // Живые эндпоинты :3100 проходят как есть (не мокаем их).
    onUnhandledRequest: 'bypass',
    quiet: false,
  });
}
