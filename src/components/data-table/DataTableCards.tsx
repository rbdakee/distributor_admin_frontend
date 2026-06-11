import type { ReactNode } from 'react';
import type { Row } from '@tanstack/react-table';

interface DataTableCardsProps<TData> {
  rows: Row<TData>[];
  /** Кастомный рендер тела карточки по строке. */
  renderCard: (row: TData) => ReactNode;
  onRowClick?: (row: TData) => void;
}

/**
 * Карточный режим таблицы для узких экранов (<md).
 * Дженерик: тело карточки рисует переданный `renderCard(row)`.
 * Вся карточка кликабельна (комфортная тач-зона), доступна с клавиатуры.
 */
export function DataTableCards<TData>({
  rows,
  renderCard,
  onRowClick,
}: DataTableCardsProps<TData>) {
  const clickable = Boolean(onRowClick);
  return (
    <ul className="space-y-2">
      {rows.map((row) => {
        const data = row.original;
        return (
          <li key={row.id}>
            <div
              role={clickable ? 'button' : undefined}
              tabIndex={clickable ? 0 : undefined}
              onClick={clickable ? () => onRowClick?.(data) : undefined}
              onKeyDown={
                clickable
                  ? (e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        onRowClick?.(data);
                      }
                    }
                  : undefined
              }
              className={
                'block min-h-[44px] rounded-lg border bg-card p-4 text-left' +
                (clickable
                  ? ' cursor-pointer transition-colors hover:bg-muted/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring'
                  : '')
              }
            >
              {renderCard(data)}
            </div>
          </li>
        );
      })}
    </ul>
  );
}
