import { useMemo, useState } from 'react';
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
import { useVanReconciliation, useSalesRepsLookup } from './queries';
import { buildRepNameMap, RECON_COLUMNS, isNonZeroQty, isPositiveQty } from './lib';
import { LoadDialog } from './dialogs/LoadDialog';
import { HandoverDialog } from './dialogs/HandoverDialog';
import { CorrectDialog } from './dialogs/CorrectDialog';

type DialogKind = 'load' | 'handover' | 'correct' | null;

/** Подсветка значения ячейки сверки: расхождение — warning, к возврату>0 — warning. */
function cellClass(key: string, value: string): string {
  if (key === 'mismatch' && isNonZeroQty(value)) return 'font-medium text-warning';
  if (key === 'toReturn' && isPositiveQty(value)) return 'font-medium text-warning';
  return '';
}

/** A22 — Сверка van-остатка ТП: таблица позиций + действия (admin). */
export function VanInventoryDetailPage() {
  const navigate = useNavigate();
  const { repId } = useParams<{ repId: string }>();
  const role = getRole(useAuthStore((s) => s.user));
  const canManage = isAdmin(role);
  const isDesktop = useMediaQuery('(min-width: 768px)');

  const { data, isLoading, isError, error, refetch } = useVanReconciliation(repId);

  // Имя ТП бэкенд в сверке не отдаёт → резолвим по id (TODO(P2): backend-embedded salesRep.fullName).
  const reps = useSalesRepsLookup();
  const repNames = useMemo(() => buildRepNameMap(reps.data?.data), [reps.data]);

  const [dialog, setDialog] = useState<DialogKind>(null);

  if (isLoading) return <TableSkeleton rows={6} cols={RECON_COLUMNS.length + 1} />;
  if (isError || !data) return <ErrorState error={error} onRetry={() => refetch()} />;

  const repTitle = (repId && repNames[repId]) || repId || 'ТП';
  const items = data.items ?? [];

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
            Загрузка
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

      {/* Баннер расхождений */}
      {data.hasMismatch && (
        <div
          className="flex items-start gap-2 rounded-lg border border-warning/40 bg-warning/10 p-3 text-sm"
          role="alert"
        >
          <AlertTriangle className="mt-0.5 size-4 shrink-0 text-warning" aria-hidden="true" />
          <p className="text-foreground">
            По некоторым позициям факт не совпадает с ожидаемым остатком (расхождение выделено).
          </p>
        </div>
      )}

      {items.length === 0 ? (
        <EmptyState
          icon={Boxes}
          title="У ТП нет товара"
          hint="Сверка появится после загрузки товара торговому представителю."
        />
      ) : isDesktop ? (
        /* ≥md — плотная таблица сверки. Формула: загружено − продано − доставлено + возвращено − сдано = ожидается. */
        <div className="overflow-x-auto rounded-lg border bg-card">
          <Table>
            <THead>
              <Tr className="hover:bg-transparent">
                <Th>Товар</Th>
                {RECON_COLUMNS.map((c) => (
                  <Th key={c.key} className="text-right">
                    {c.label}
                  </Th>
                ))}
              </Tr>
            </THead>
            <TBody>
              {items.map((it) => (
                <Tr
                  key={it.productId}
                  className={cn(isNonZeroQty(it.mismatch) && 'bg-warning/5 hover:bg-warning/10')}
                >
                  <Td className="font-medium">{it.name}</Td>
                  {RECON_COLUMNS.map((c) => {
                    const value = String(it[c.key as keyof VanReconItem] ?? '0');
                    return (
                      <Td key={c.key} className={cn('text-right tabular-nums', cellClass(c.key, value))}>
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
        /* <md — карточки по позициям. */
        <ul className="space-y-2">
          {items.map((it) => (
            <li
              key={it.productId}
              className={cn(
                'space-y-2 rounded-lg border bg-card p-3',
                isNonZeroQty(it.mismatch) && 'border-warning/40 bg-warning/5',
              )}
            >
              <div className="font-medium">{it.name}</div>
              <dl className="grid grid-cols-2 gap-x-3 gap-y-1 text-sm">
                {RECON_COLUMNS.map((c) => {
                  const value = String(it[c.key as keyof VanReconItem] ?? '0');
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
