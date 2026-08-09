import { useMemo, useState, type ReactNode } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { toast } from 'sonner';
import {
  AlertTriangle,
  ArchiveRestore,
  ArrowLeft,
  ArrowLeftRight,
  Archive,
  ClipboardList,
  PackagePlus,
  Pencil,
  Send,
  SlidersHorizontal,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Table, TBody, Td, Th, THead, Tr } from '@/components/ui/table';
import { ConfirmDialog } from '@/components/feedback/ConfirmDialog';
import { TableSkeleton } from '@/components/feedback/TableSkeleton';
import { ErrorState } from '@/components/feedback/ErrorState';
import { EmptyState } from '@/components/feedback/EmptyState';
import { Pagination } from '@/components/data-table/Pagination';
import { MiniMap } from '@/components/map/MiniMap';
import { formatQty } from '@/lib/qty';
import { formatDateTime } from '@/lib/date';
import { toastApiError } from '@/lib/errors';
import { cn } from '@/lib/cn';
import { getRole, canDo, isAdmin, isWarehouse } from '@/lib/scope';
import { useAuthStore } from '@/features/auth/store';
import type { Warehouse, WarehouseStockItem } from '@/api/warehouses.api';
import {
  useUpdateWarehouse,
  useWarehouse,
  useWarehouseMovements,
  useWarehouseStock,
  useProductsLookup,
} from './queries';
import { WarehouseFormDialog } from './WarehouseFormDialog';
import { IssueDialog } from './dialogs/IssueDialog';
import { ReceiptDialog } from './dialogs/ReceiptDialog';
import { CorrectDialog } from './dialogs/CorrectDialog';
import { CorrectTransferDialog } from './dialogs/CorrectTransferDialog';
import { buildProductNameMap, buildUnitMap, hasCoords, movementLabel } from './lib';

const MOVE_LIMIT = 50;

/** Строка «метка: значение» карточки реквизитов. */
function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-0.5 py-2 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
      <dt className="text-sm text-muted-foreground">{label}</dt>
      <dd className="text-sm font-medium">{children}</dd>
    </div>
  );
}

type DialogKind = 'edit' | 'issue' | 'receipt' | 'correct' | 'correctTransfer' | 'archive' | null;

/** A21 — Карточка склада: реквизиты, координаты, вкладки «Остатки»/«Движения», действия. */
export function WarehouseDetailPage() {
  const navigate = useNavigate();
  const { id } = useParams<{ id: string }>();
  const role = getRole(useAuthStore((s) => s.user));
  const canManage = canDo('warehouse.manage', role); // создание/правка/архив/корректировка — admin
  const canOperate = isAdmin(role) || isWarehouse(role); // выдача/приёмка — admin OR warehouse
  // Сцепленная корректировка перемещения — admin + warehouse (ADR D54): правка
  // СБАЛАНСИРОВАННАЯ, итог учёта не меняется. Односторонняя правка остаётся admin-only.
  const canCorrectTransfer = canDo('warehouse.correctTransfer', role);

  const { data, isLoading, isError, error, refetch } = useWarehouse(id);
  const updateMutation = useUpdateWarehouse();

  const [dialog, setDialog] = useState<DialogKind>(null);
  const [movePage, setMovePage] = useState(1);

  const stock = useWarehouseStock(id);
  const moveParams = useMemo(() => ({ page: movePage, limit: MOVE_LIMIT }), [movePage]);
  const movements = useWarehouseMovements(id, moveParams);

  // Имя товара берём из вложенного `product.name` (бэкенд §5); справочник нужен для
  // единиц измерения (formatQty) и как фолбэк имени, если оно не встроено.
  const products = useProductsLookup();
  const productNames = useMemo(
    () => buildProductNameMap(products.data?.data),
    [products.data],
  );
  const unitMap = useMemo(() => buildUnitMap(products.data?.data), [products.data]);

  if (isLoading) return <TableSkeleton rows={6} cols={2} />;
  if (isError || !data) return <ErrorState error={error} onRetry={() => refetch()} />;

  const w: Warehouse = data;

  async function handleArchiveToggle() {
    try {
      await updateMutation.mutateAsync({ id: w.id, dto: { archived: !w.archived } });
      toast.success(w.archived ? 'Склад восстановлен' : 'Склад перемещён в архив');
      setDialog(null);
    } catch (err) {
      toastApiError(err);
    }
  }

  const productName = (item: Pick<WarehouseStockItem, 'productId' | 'name' | 'product'>) =>
    item.product?.name ?? item.name ?? productNames[item.productId] ?? item.productId;

  /* ─── Вкладка «Остатки» ─── */
  const stockItems = stock.data?.items ?? [];
  const stockTab = (() => {
    if (stock.isLoading) return <TableSkeleton rows={5} cols={6} />;
    if (stock.isError) return <ErrorState error={stock.error} onRetry={() => stock.refetch()} />;
    if (stockItems.length === 0) {
      return (
        <EmptyState
          icon={ClipboardList}
          title="Остатков нет"
          hint="По складу ещё не было приёмок или движений."
        />
      );
    }
    return (
      <div className="space-y-3">
        {stock.data?.hasMismatch && (
          <div className="flex items-start gap-2 rounded-lg border border-warning/30 bg-warning/10 px-3 py-2 text-sm text-warning">
            <AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
            <span>По складу есть расхождения факт/ожидание — строки выделены.</span>
          </div>
        )}

        {/* ≥md — таблица сверки. */}
        <div className="hidden overflow-x-auto rounded-lg border bg-card md:block">
          <Table>
            <THead>
              <Tr className="hover:bg-transparent">
                <Th>Товар</Th>
                <Th>Принято</Th>
                <Th>Выдано ТП</Th>
                <Th>Отгружено</Th>
                <Th>Ожидается</Th>
                <Th>Факт</Th>
                <Th>Расхождение</Th>
              </Tr>
            </THead>
            <TBody>
              {stockItems.map((it) => {
                const mismatch = it.mismatch !== '0';
                const unit = unitMap[it.productId];
                return (
                  <Tr key={it.productId} className={cn(mismatch && 'bg-warning/10')}>
                    <Td className="font-medium">{productName(it)}</Td>
                    <Td className="tabular-nums">{formatQty(it.received, { unit })}</Td>
                    <Td className="tabular-nums">{formatQty(it.issuedToRep, { unit })}</Td>
                    <Td className="tabular-nums">{formatQty(it.shipped, { unit })}</Td>
                    <Td className="tabular-nums">{formatQty(it.expected, { unit })}</Td>
                    <Td className="tabular-nums">{formatQty(it.actual, { unit })}</Td>
                    <Td className={cn('tabular-nums', mismatch && 'font-semibold text-warning')}>
                      {formatQty(it.mismatch, { unit })}
                    </Td>
                  </Tr>
                );
              })}
            </TBody>
          </Table>
        </div>

        {/* <md — карточки сверки. */}
        <div className="space-y-2 md:hidden">
          {stockItems.map((it) => {
            const mismatch = it.mismatch !== '0';
            const unit = unitMap[it.productId];
            return (
              <div
                key={it.productId}
                className={cn(
                  'space-y-1.5 rounded-lg border bg-card p-3',
                  mismatch && 'border-warning/40 bg-warning/10',
                )}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-medium">{productName(it)}</span>
                  {mismatch && (
                    <Badge tone="warning">
                      <AlertTriangle aria-hidden="true" />
                      {formatQty(it.mismatch, { unit })}
                    </Badge>
                  )}
                </div>
                <dl className="grid grid-cols-2 gap-x-4 gap-y-1 text-sm">
                  <div className="flex justify-between">
                    <dt className="text-muted-foreground">Принято</dt>
                    <dd className="tabular-nums">{formatQty(it.received, { unit })}</dd>
                  </div>
                  <div className="flex justify-between">
                    <dt className="text-muted-foreground">Выдано ТП</dt>
                    <dd className="tabular-nums">{formatQty(it.issuedToRep, { unit })}</dd>
                  </div>
                  <div className="flex justify-between">
                    <dt className="text-muted-foreground">Отгружено</dt>
                    <dd className="tabular-nums">{formatQty(it.shipped, { unit })}</dd>
                  </div>
                  <div className="flex justify-between">
                    <dt className="text-muted-foreground">Ожидается</dt>
                    <dd className="tabular-nums">{formatQty(it.expected, { unit })}</dd>
                  </div>
                  <div className="flex justify-between">
                    <dt className="text-muted-foreground">Факт</dt>
                    <dd className="tabular-nums">{formatQty(it.actual, { unit })}</dd>
                  </div>
                </dl>
              </div>
            );
          })}
        </div>
      </div>
    );
  })();

  /* ─── Вкладка «Движения» ─── */
  const moveItems = movements.data?.data ?? [];
  const movementsTab = (() => {
    if (movements.isLoading) return <TableSkeleton rows={5} cols={4} />;
    if (movements.isError)
      return <ErrorState error={movements.error} onRetry={() => movements.refetch()} />;
    if (moveItems.length === 0) {
      return (
        <EmptyState
          icon={ClipboardList}
          title="Движений нет"
          hint="Журнал пополняется при выдачах, приёмках и корректировках."
        />
      );
    }
    return (
      <div className="space-y-3">
        <div className="space-y-2">
          {moveItems.map((m) => {
            // Каноничное знаковое поле баланса — deltaMinor (§5); qtyMinor — фолбэк.
            const value = m.deltaMinor ?? m.qtyMinor ?? '0';
            const unit = m.productId ? unitMap[m.productId] : undefined;
            const name =
              m.product?.name ?? m.name ?? (m.productId ? productNames[m.productId] : undefined);
            return (
              <div
                key={m.id}
                className="flex items-start justify-between gap-3 rounded-lg border bg-card p-3"
              >
                <div className="min-w-0 space-y-0.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-medium">{movementLabel(m.type)}</span>
                    {name && <span className="truncate text-sm text-muted-foreground">{name}</span>}
                  </div>
                  <div className="text-xs text-muted-foreground">
                    {formatDateTime(m.createdAt)}
                    {m.salesRep?.fullName ? ` · ${m.salesRep.fullName}` : ''}
                  </div>
                  {m.reason && <div className="text-xs text-muted-foreground">{m.reason}</div>}
                </div>
                <span className="shrink-0 tabular-nums font-medium">
                  {formatQty(value, { unit })}
                </span>
              </div>
            );
          })}
        </div>
        <Pagination
          page={movePage}
          limit={MOVE_LIMIT}
          hasNextPage={movements.data?.hasNextPage ?? false}
          onPrev={() => setMovePage((p) => Math.max(1, p - 1))}
          onNext={() => setMovePage((p) => p + 1)}
        />
      </div>
    );
  })();

  return (
    <div className="space-y-4">
      {/* Шапка */}
      <div className="flex flex-wrap items-center gap-2">
        <Button variant="ghost" size="icon" onClick={() => navigate(-1)} aria-label="Назад">
          <ArrowLeft />
        </Button>
        <h1 className="min-w-0 flex-1 truncate text-xl font-semibold sm:text-2xl">{w.name}</h1>
        {w.archived ? <Badge tone="neutral">В архиве</Badge> : <Badge tone="success">Активен</Badge>}
      </div>

      {/* Архивный склад: движение товара на него запрещено, правка остатка — нет. */}
      {w.archived && (
        <p className="rounded-lg border border-dashed bg-muted/40 p-3 text-sm text-muted-foreground">
          Склад в архиве: движения товара по нему недоступны. Остаток можно списать
          корректировкой с основанием — для этого восстанавливать склад не нужно.
        </p>
      )}

      {/* Действия */}
      {(canManage || canOperate || canCorrectTransfer) && (
        <div className="flex flex-wrap gap-2">
          {canOperate && !w.archived && (
            <Button variant="outline" size="sm" onClick={() => setDialog('issue')}>
              <Send />
              Выдать ТП
            </Button>
          )}
          {canOperate && !w.archived && (
            <Button variant="outline" size="sm" onClick={() => setDialog('receipt')}>
              <PackagePlus />
              Приёмка
            </Button>
          )}
          {/* Корректировка остатка на архивном складе РАБОТАЕТ (единственное исключение
              из правила, ADR D64) — прятать её нельзя, иначе чистка остатка закрытого
              склада потребует «разархивировать → починить → заархивировать». */}
          {canManage && (
            <Button variant="outline" size="sm" onClick={() => setDialog('correct')}>
              <SlidersHorizontal />
              Корректировка
            </Button>
          )}
          {canCorrectTransfer && !w.archived && (
            <Button variant="outline" size="sm" onClick={() => setDialog('correctTransfer')}>
              <ArrowLeftRight />
              Корректировка перемещения
            </Button>
          )}
          {canManage && (
            <Button variant="outline" size="sm" onClick={() => setDialog('edit')}>
              <Pencil />
              Редактировать
            </Button>
          )}
          {canManage && (
            <Button variant="outline" size="sm" onClick={() => setDialog('archive')}>
              {w.archived ? <ArchiveRestore /> : <Archive />}
              {w.archived ? 'Восстановить' : 'Архивировать'}
            </Button>
          )}
        </div>
      )}

      <div className="grid gap-4 lg:grid-cols-2">
        {/* Реквизиты */}
        <section className="rounded-lg border bg-card p-4">
          <h2 className="mb-2 text-sm font-semibold text-muted-foreground">Реквизиты</h2>
          <dl className="divide-y">
            <Field label="Адрес">{w.address || '—'}</Field>
            <Field label="Регион">{w.region || '—'}</Field>
            <Field label="Координаты">
              {hasCoords(w)
                ? `${(w.lat as number).toFixed(6)}, ${(w.lng as number).toFixed(6)}`
                : '—'}
            </Field>
            <Field label="Заметка">{w.note || '—'}</Field>
          </dl>
        </section>

        {/* Координаты */}
        <section className="rounded-lg border bg-card p-4">
          <h2 className="mb-2 text-sm font-semibold text-muted-foreground">Координаты</h2>
          {hasCoords(w) ? (
            <MiniMap entry={{ lat: w.lat as number, lng: w.lng as number }} className="h-56" />
          ) : (
            <p className="text-sm text-muted-foreground">Координаты не заданы</p>
          )}
        </section>
      </div>

      {/* Вкладки */}
      <Tabs defaultValue="stock" className="space-y-2">
        <TabsList>
          <TabsTrigger value="stock">Остатки</TabsTrigger>
          <TabsTrigger value="movements">Движения</TabsTrigger>
        </TabsList>
        <TabsContent value="stock">{stockTab}</TabsContent>
        <TabsContent value="movements">{movementsTab}</TabsContent>
      </Tabs>

      {/* ─── Диалоги ─── */}
      {canManage && (
        <WarehouseFormDialog
          open={dialog === 'edit'}
          onOpenChange={(v) => !v && setDialog(null)}
          warehouse={w}
        />
      )}
      {canOperate && !w.archived && (
        <IssueDialog
          open={dialog === 'issue'}
          onOpenChange={(v) => !v && setDialog(null)}
          warehouseId={w.id}
        />
      )}
      {canOperate && !w.archived && (
        <ReceiptDialog
          open={dialog === 'receipt'}
          onOpenChange={(v) => !v && setDialog(null)}
          warehouseId={w.id}
        />
      )}
      {canCorrectTransfer && !w.archived && id && (
        <CorrectTransferDialog
          open={dialog === 'correctTransfer'}
          onOpenChange={(v) => !v && setDialog(null)}
          warehouseId={id}
        />
      )}
      {canManage && (
        <CorrectDialog
          open={dialog === 'correct'}
          onOpenChange={(v) => !v && setDialog(null)}
          warehouseId={w.id}
        />
      )}
      <ConfirmDialog
        open={dialog === 'archive'}
        onOpenChange={(v) => !v && setDialog(null)}
        title={w.archived ? 'Восстановить склад?' : 'Архивировать склад?'}
        description={
          w.archived
            ? 'Склад снова станет активным.'
            : 'Склад будет перемещён в архив. История остатков и движений сохранится.'
        }
        confirmLabel={w.archived ? 'Восстановить' : 'Архивировать'}
        destructive={!w.archived}
        loading={updateMutation.isPending}
        onConfirm={() => void handleArchiveToggle()}
      />
    </div>
  );
}

export default WarehouseDetailPage;
