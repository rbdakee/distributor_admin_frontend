import { Skeleton } from '@/components/ui/skeleton';
import { Table, TBody, Td, Th, THead, Tr } from '@/components/ui/table';
import { useMediaQuery } from '@/hooks/useMediaQuery';

interface TableSkeletonProps {
  /** Сколько строк-плейсхолдеров показать. */
  rows?: number;
  /** Сколько колонок в строке (десктоп). */
  cols?: number;
}

/**
 * Заглушка таблицы/списка на время загрузки.
 * Адаптив: на ≥md — Skeleton-строки в Table-разметке (с шапкой);
 * на <md — стопка Skeleton-карточек.
 */
export function TableSkeleton({ rows = 8, cols = 4 }: TableSkeletonProps) {
  const isDesktop = useMediaQuery('(min-width: 768px)');
  const rowItems = Array.from({ length: rows });
  const colItems = Array.from({ length: cols });

  // <md — карточки.
  if (!isDesktop) {
    return (
      <ul className="space-y-2" aria-hidden="true">
        {rowItems.map((_, i) => (
          <li key={i} className="space-y-2 rounded-lg border bg-card p-4">
            <div className="flex items-center justify-between gap-2">
              <Skeleton className="h-4 w-2/5" />
              <Skeleton className="h-5 w-16 rounded-full" />
            </div>
            <Skeleton className="h-3 w-3/5" />
            <Skeleton className="h-3 w-1/3" />
          </li>
        ))}
      </ul>
    );
  }

  // ≥md — таблица.
  return (
    <div className="rounded-lg border bg-card" aria-hidden="true">
      <Table>
        <THead>
          <Tr className="hover:bg-transparent">
            {colItems.map((_, c) => (
              <Th key={c}>
                <Skeleton className="h-3 w-16" />
              </Th>
            ))}
          </Tr>
        </THead>
        <TBody>
          {rowItems.map((_, r) => (
            <Tr key={r} className="hover:bg-transparent">
              {colItems.map((_, c) => (
                <Td key={c}>
                  <Skeleton className="h-4 w-full max-w-[8rem]" />
                </Td>
              ))}
            </Tr>
          ))}
        </TBody>
      </Table>
    </div>
  );
}
