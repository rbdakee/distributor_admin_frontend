import { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, PackagePlus, PackageMinus, SlidersHorizontal, AlertTriangle, Boxes } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { TableSkeleton } from '@/components/feedback/TableSkeleton';
import { ErrorState } from '@/components/feedback/ErrorState';
import { EmptyState } from '@/components/feedback/EmptyState';
import { Table, TBody, Td, Th, THead, Tr } from '@/components/ui/table';
import { useMediaQuery } from '@/hooks/useMediaQuery';
import { formatQty } from '@/lib/qty';
import { getRole, isAdmin } from '@/lib/scope';
import { cn } from '@/lib/cn';
import { useAuthStore } from '@/features/auth/store';
import type { VanReconItem } from '@/api/vanInventory.api';
import { useVanReconciliation } from './queries';
import { ON_HAND_COLUMNS, TO_RETURN_COLUMNS, type ReconColumn, isNonZeroQty } from './lib';
import { LoadDialog } from './dialogs/LoadDialog';
import { HandoverDialog } from './dialogs/HandoverDialog';
import { CorrectDialog } from './dialogs/CorrectDialog';

type DialogKind = 'load' | 'handover' | 'correct' | null;

/**
 * Подсветка ячейки: тревожны ТОЛЬКО расхождения обоих счётчиков.
 *
 * ⚠ `toReturn` больше НЕ подсвечивается: до Wave 14 счётчик был инертен и всегда показывал '0',
 * поэтому «>0 → warning» никогда не срабатывало. Теперь он живой, и такая подсветка красила бы
 * почти каждого ТП — тревога должна висеть на расхождении, а не на самом факте возвратов.
 */
function cellClass(key: string, value: string): string {
  if ((key === 'mismatch' || key === 'mismatchToReturn') && isNonZeroQty(value)) {
    return 'font-medium text-warning';
  }
  return '';
}

/** Значение позиции по ключу колонки (числовые поля приходят minor-строками). */
function cellValue(item: VanReconItem, col: ReconColumn): string {
  return String(item[col.key] ?? '0');
}

/** Есть ли у позиции расхождение по любому из двух счётчиков. */
function rowHasMismatch(it: VanReconItem): boolean {
  return isNonZeroQty(it.mismatch) || isNonZeroQty(it.mismatchToReturn);
}

/** A22 — Сверка ТП: два счётчика (остаток машины и «к возврату») + действия (admin). */
export function VanInventoryDetailPage() {
  const navigate = useNavigate();
  const { repId } = useParams<{ repId: string }>();
  const role = getRole(useAuthStore((s) => s.user));
  const canManage = isAdmin(role);
  const isDesktop = useMediaQuery('(min-width: 768px)');

  const { data, isLoading, isError, error, refetch } = useVanReconciliation(repId);

  const [dialog, setDialog] = useState<DialogKind>(null);

  if (isLoading) {
    return <TableSkeleton rows={6} cols={ON_HAND_COLUMNS.length + TO_RETURN_COLUMNS.length + 1} />;
  }
  if (isError || !data) return <ErrorState error={error} onRetry={() => refetch()} />;

  // Имя ТП — из вложенного salesRef (бэкенд §6); фолбэк — id.
  const repTitle = data.salesRep?.fullName || repId || 'ТП';
  const items = data.items ?? [];

  /* Какой именно счётчик разъехался — от этого зависит текст тревоги. */
  const onHandDrift = items.some((it) => isNonZeroQty(it.mismatch));
  const toReturnDrift = items.some((it) => isNonZeroQty(it.mismatchToReturn));

  const driftText =
    onHandDrift && toReturnDrift
      ? 'Расхождения и по остатку в машине, и по счётчику «к возврату» (выделены в таблице).'
      : toReturnDrift
        ? 'Расхождение по счётчику «к возврату на склад» (выделено в таблице).'
        : 'По некоторым позициям факт не совпадает с ожидаемым остатком машины (выделено в таблице).';

  return (
    <div className="space-y-4">
      {/* Шапка */}
      <div className="flex flex-wrap items-center gap-2">
        <Button variant="ghost" size="icon" onClick={() => navigate('/van-inventory')} aria-label="Назад">
          <ArrowLeft />
        </Button>
        <h1 className="min-w-0 flex-1 truncate text-xl font-semibold sm:text-2xl">{repTitle}</h1>
      </div>

      {/* Действия (admin) */}
      {canManage && (
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" size="sm" onClick={() => setDialog('load')}>
            <PackagePlus />
            Выдача со склада
          </Button>
          <Button variant="outline" size="sm" onClick={() => setDialog('handover')}>
            <PackageMinus />
            Сдача на склад
          </Button>
          <Button variant="outline" size="sm" onClick={() => setDialog('correct')}>
            <SlidersHorizontal />
            Корректировка
          </Button>
        </div>
      )}

      {/* Баннер расхождений (hasMismatch с Wave 14 зажигается от ЛЮБОГО из двух счётчиков) */}
      {data.hasMismatch && (
        <div
          className="flex items-start gap-2 rounded-lg border border-warning/40 bg-warning/10 p-3 text-sm"
          role="alert"
        >
          <AlertTriangle className="mt-0.5 size-4 shrink-0 text-warning" aria-hidden="true" />
          <div className="space-y-1 text-foreground">
            <p>{driftText}</p>
            {toReturnDrift && (
              /* Осознанное следствие отказа от бэкафилла — не баг рендера (письмо W14 §2). */
              <p className="text-muted-foreground">
                Возвраты, принятые до внедрения счётчика «к возврату», увеличили ожидание, но в
                балансе их нет — на исторических данных такое расхождение ожидаемо.
              </p>
            )}
          </div>
        </div>
      )}

      {items.length === 0 ? (
        <EmptyState
          icon={Boxes}
          title="У ТП нет товара"
          hint="Сверка появится после загрузки товара торговому представителю."
        />
      ) : isDesktop ? (
        /* ≥md — таблица с двумя группами колонок: остаток машины и «к возврату». */
        <div className="overflow-x-auto rounded-lg border bg-card">
          <Table>
            <THead>
              <Tr className="hover:bg-transparent">
                <Th rowSpan={2} className="align-bottom">
                  Товар
                </Th>
                <Th colSpan={ON_HAND_COLUMNS.length} className="text-center font-semibold">
                  Остаток в машине
                </Th>
                <Th
                  colSpan={TO_RETURN_COLUMNS.length}
                  className="border-l text-center font-semibold"
                >
                  К возврату на склад
                </Th>
              </Tr>
              <Tr className="hover:bg-transparent">
                {ON_HAND_COLUMNS.map((c) => (
                  <Th key={c.key} className="text-right">
                    {c.label}
                  </Th>
                ))}
                {TO_RETURN_COLUMNS.map((c, i) => (
                  <Th key={c.key} className={cn('text-right', i === 0 && 'border-l')}>
                    {c.label}
                  </Th>
                ))}
              </Tr>
            </THead>
            <TBody>
              {items.map((it) => (
                <Tr
                  key={it.productId}
                  className={cn(rowHasMismatch(it) && 'bg-warning/5 hover:bg-warning/10')}
                >
                  <Td className="font-medium">{it.name}</Td>
                  {ON_HAND_COLUMNS.map((c) => {
                    const value = cellValue(it, c);
                    return (
                      <Td key={c.key} className={cn('text-right tabular-nums', cellClass(c.key, value))}>
                        {formatQty(value)}
                      </Td>
                    );
                  })}
                  {TO_RETURN_COLUMNS.map((c, i) => {
                    const value = cellValue(it, c);
                    return (
                      <Td
                        key={c.key}
                        className={cn(
                          'text-right tabular-nums',
                          i === 0 && 'border-l',
                          cellClass(c.key, value),
                        )}
                      >
                        {formatQty(value)}
                      </Td>
                    );
                  })}
                </Tr>
              ))}
            </TBody>
          </Table>
        </div>
      ) : (
        /* <md — карточки: два счётчика идут отдельными блоками, чтобы их не сложили. */
        <ul className="space-y-2">
          {items.map((it) => (
            <li
              key={it.productId}
              className={cn(
                'space-y-3 rounded-lg border bg-card p-3',
                rowHasMismatch(it) && 'border-warning/40 bg-warning/5',
              )}
            >
              <div className="font-medium">{it.name}</div>

              {[
                { title: 'Остаток в машине', columns: ON_HAND_COLUMNS },
                { title: 'К возврату на склад', columns: TO_RETURN_COLUMNS },
              ].map((group) => (
                <div key={group.title} className="space-y-1">
                  <div className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                    {group.title}
                  </div>
                  <dl className="grid grid-cols-2 gap-x-3 gap-y-1 text-sm">
                    {group.columns.map((c) => {
                      const value = cellValue(it, c);
                      return (
                        <div key={c.key} className="flex items-center justify-between gap-2">
                          <dt className="text-muted-foreground">{c.label}</dt>
                          <dd className={cn('tabular-nums', cellClass(c.key, value))}>
                            {formatQty(value)}
                          </dd>
                        </div>
                      );
                    })}
                  </dl>
                </div>
              ))}
            </li>
          ))}
        </ul>
      )}

      {/* ─── Диалоги действий (admin) ─── */}
      {canManage && repId && (
        <>
          <LoadDialog open={dialog === 'load'} onOpenChange={(v) => !v && setDialog(null)} repId={repId} />
          <HandoverDialog
            open={dialog === 'handover'}
            onOpenChange={(v) => !v && setDialog(null)}
            repId={repId}
          />
          <CorrectDialog
            open={dialog === 'correct'}
            onOpenChange={(v) => !v && setDialog(null)}
            repId={repId}
          />
        </>
      )}
    </div>
  );
}
