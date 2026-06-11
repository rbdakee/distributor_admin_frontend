import type { ReactNode } from 'react';
import {
  flexRender,
  getCoreRowModel,
  getSortedRowModel,
  useReactTable,
  type ColumnDef,
  type OnChangeFn,
  type SortingState,
} from '@tanstack/react-table';
import { ArrowDown, ArrowUp, ChevronsUpDown } from 'lucide-react';
import { Table, TBody, Td, Th, THead, Tr } from '@/components/ui/table';
import { useMediaQuery } from '@/hooks/useMediaQuery';
import { cn } from '@/lib/cn';
import { DataTableCards } from './DataTableCards';

interface DataTableProps<TData> {
  columns: ColumnDef<TData, unknown>[];
  data: TData[];
  onRowClick?: (row: TData) => void;
  /** Тело карточки для узких экранов (<md). Если не задано — карточки покажут только текст колонок. */
  renderCard?: (row: TData) => ReactNode;
  /** Управляемое состояние сортировки (опционально). */
  sorting?: SortingState;
  onSortingChange?: OnChangeFn<SortingState>;
}

/**
 * Дженерик-таблица на @tanstack/react-table (headless).
 * - ≥md: плотная html-таблица с фикс-шапкой, hover- и кликабельными строками.
 * - <md: карточный режим (DataTableCards).
 */
export function DataTable<TData>({
  columns,
  data,
  onRowClick,
  renderCard,
  sorting,
  onSortingChange,
}: DataTableProps<TData>) {
  const isDesktop = useMediaQuery('(min-width: 768px)');

  const table = useReactTable<TData>({
    data,
    columns,
    state: sorting ? { sorting } : undefined,
    onSortingChange,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
  });

  const rows = table.getRowModel().rows;

  // Узкие экраны: карточный режим.
  // Без renderCard — фолбэк: вертикально рендерим видимые ячейки строки.
  if (!isDesktop) {
    const fallbackRenderCard = (rowData: TData): ReactNode => {
      const row = rows.find((r) => r.original === rowData);
      if (!row) return null;
      return (
        <div className="space-y-1 text-sm">
          {row.getVisibleCells().map((cell) => (
            <div key={cell.id}>{flexRender(cell.column.columnDef.cell, cell.getContext())}</div>
          ))}
        </div>
      );
    };
    return (
      <DataTableCards
        rows={rows}
        onRowClick={onRowClick}
        renderCard={renderCard ?? fallbackRenderCard}
      />
    );
  }

  return (
    <div className="rounded-lg border bg-card">
      <Table>
        <THead className="sticky top-0 z-10 bg-card">
          {table.getHeaderGroups().map((hg) => (
            <Tr key={hg.id} className="hover:bg-transparent">
              {hg.headers.map((header) => {
                const canSort = header.column.getCanSort();
                const sorted = header.column.getIsSorted();
                return (
                  <Th key={header.id}>
                    {header.isPlaceholder ? null : canSort ? (
                      <button
                        type="button"
                        onClick={header.column.getToggleSortingHandler()}
                        className="inline-flex items-center gap-1 hover:text-foreground"
                      >
                        {flexRender(header.column.columnDef.header, header.getContext())}
                        {sorted === 'asc' ? (
                          <ArrowUp className="size-3.5" />
                        ) : sorted === 'desc' ? (
                          <ArrowDown className="size-3.5" />
                        ) : (
                          <ChevronsUpDown className="size-3.5 opacity-50" />
                        )}
                      </button>
                    ) : (
                      flexRender(header.column.columnDef.header, header.getContext())
                    )}
                  </Th>
                );
              })}
            </Tr>
          ))}
        </THead>
        <TBody>
          {rows.map((row) => (
            <Tr
              key={row.id}
              onClick={onRowClick ? () => onRowClick(row.original) : undefined}
              className={cn(onRowClick && 'cursor-pointer')}
            >
              {row.getVisibleCells().map((cell) => (
                <Td key={cell.id}>{flexRender(cell.column.columnDef.cell, cell.getContext())}</Td>
              ))}
            </Tr>
          ))}
        </TBody>
      </Table>
    </div>
  );
}
