import { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { toast } from 'sonner';
import { PackageCheck, UserPlus, XCircle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { ResponsiveDialog } from '@/components/adaptive/ResponsiveDialog';
import type { DocumentDetail } from '@/api/documents.api';
import { warehousesApi } from '@/api/warehouses.api';
import { employeesApi } from '@/api/employees.api';
import { cn } from '@/lib/cn';
import { formatMinorToTenge } from '@/lib/money';
import { toastApiError } from '@/lib/errors';
import { useShipOrder, useAssignRep, useUnassignRep, useRejectOrder } from './queries';

type Mode = 'ship' | 'assign' | 'reject';

interface ProcessOrderDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  doc: DocumentDetail;
}

/** A15 — Диалог обработки заказа: отгрузка / назначение ТП / отклонение. */
export function ProcessOrderDialog({ open, onOpenChange, doc }: ProcessOrderDialogProps) {
  const [mode, setMode] = useState<Mode>('ship');

  // Отгрузка.
  const [warehouseId, setWarehouseId] = useState<string | undefined>(undefined);
  const [paymentTermDays, setPaymentTermDays] = useState('14');
  const [qtys, setQtys] = useState<Record<string, string>>(() =>
    Object.fromEntries(doc.items.map((it) => [it.productId, it.remainingQty ?? it.qty])),
  );
  // Назначение.
  const [salesRepId, setSalesRepId] = useState<string | undefined>(doc.assignedRep?.id);
  // Отклонение.
  const [reason, setReason] = useState('');

  const ship = useShipOrder();
  const assign = useAssignRep();
  const unassign = useUnassignRep();
  const rejectOrder = useRejectOrder();
  const busy = ship.isPending || assign.isPending || unassign.isPending || rejectOrder.isPending;

  // Склады — живой A21 (:3100). ТП — мок A11. Загружаем лениво при открытии.
  const warehouses = useQuery({
    queryKey: ['warehouses', 'options'],
    queryFn: () => warehousesApi.list({ limit: 100 }),
    enabled: open,
  });
  const employees = useQuery({
    queryKey: ['employees', 'options'],
    queryFn: () => employeesApi.list({ status: 'active', limit: 100 }),
    enabled: open,
  });

  const shipItems = useMemo(
    () =>
      doc.items
        .map((it) => ({ productId: it.productId, qty: (qtys[it.productId] ?? '0').trim() }))
        .filter((it) => it.qty !== '' && it.qty !== '0'),
    [doc.items, qtys],
  );

  function close() {
    onOpenChange(false);
  }

  async function handleShip() {
    if (!warehouseId) {
      toast.error('Выберите склад отгрузки');
      return;
    }
    if (shipItems.length === 0) {
      toast.error('Укажите количество хотя бы по одной позиции');
      return;
    }
    try {
      await ship.mutateAsync({
        id: doc.id,
        dto: { warehouseId, paymentTermDays: Number(paymentTermDays) || 0, items: shipItems },
      });
      toast.success('Заказ отгружен');
      close();
    } catch (err) {
      toastApiError(err);
    }
  }

  async function handleAssign() {
    if (!salesRepId) {
      toast.error('Выберите ТП');
      return;
    }
    try {
      await assign.mutateAsync({ id: doc.id, dto: { salesRepId, items: shipItems } });
      toast.success('ТП назначен на выгрузку');
      close();
    } catch (err) {
      toastApiError(err);
    }
  }

  async function handleUnassign() {
    try {
      await unassign.mutateAsync({ id: doc.id });
      toast.success('Назначение снято');
      close();
    } catch (err) {
      toastApiError(err);
    }
  }

  async function handleReject() {
    if (reason.trim().length < 3) {
      toast.error('Укажите основание отклонения');
      return;
    }
    try {
      await rejectOrder.mutateAsync({ id: doc.id, dto: { reason: reason.trim() } });
      toast.success('Заказ отклонён');
      close();
    } catch (err) {
      toastApiError(err);
    }
  }

  const modeButtons: Array<{ value: Mode; label: string; icon: typeof PackageCheck }> = [
    { value: 'ship', label: 'Отгрузить', icon: PackageCheck },
    { value: 'assign', label: 'Назначить ТП', icon: UserPlus },
    { value: 'reject', label: 'Отклонить', icon: XCircle },
  ];

  const footer = (
    <>
      <Button variant="outline" onClick={close} disabled={busy}>
        Отмена
      </Button>
      {mode === 'ship' && (
        <Button onClick={() => void handleShip()} disabled={busy}>
          Отгрузить
        </Button>
      )}
      {mode === 'assign' && (
        <Button onClick={() => void handleAssign()} disabled={busy}>
          Назначить
        </Button>
      )}
      {mode === 'reject' && (
        <Button variant="destructive" onClick={() => void handleReject()} disabled={busy}>
          Отклонить заказ
        </Button>
      )}
    </>
  );

  return (
    <ResponsiveDialog
      open={open}
      onOpenChange={onOpenChange}
      title="Обработка заказа"
      description="Отгрузка возможна частично. Назначение/отгрузка доступны, пока заказ «новый»."
      footer={footer}
    >
      <div className="space-y-4 py-2">
        {/* Переключатель действия */}
        <div className="grid grid-cols-3 gap-2">
          {modeButtons.map((b) => {
            const Icon = b.icon;
            const active = mode === b.value;
            return (
              <button
                key={b.value}
                type="button"
                onClick={() => setMode(b.value)}
                className={cn(
                  'flex flex-col items-center gap-1 rounded-md border px-2 py-2 text-xs font-medium transition-colors',
                  active
                    ? 'border-primary bg-primary/10 text-primary'
                    : 'text-muted-foreground hover:bg-accent/5',
                )}
              >
                <Icon className="size-4" aria-hidden="true" />
                {b.label}
              </button>
            );
          })}
        </div>

        {doc.assignedRep && (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border bg-muted/40 px-3 py-2 text-sm">
            <span>
              Назначен ТП: <span className="font-medium">{doc.assignedRep.fullName}</span>
            </span>
            <Button variant="ghost" size="sm" onClick={() => void handleUnassign()} disabled={busy}>
              Снять
            </Button>
          </div>
        )}

        {/* ─── Отгрузка ─── */}
        {mode === 'ship' && (
          <div className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="po-wh">Склад отгрузки</Label>
              <Select value={warehouseId} onValueChange={setWarehouseId}>
                <SelectTrigger id="po-wh">
                  <SelectValue placeholder={warehouses.isLoading ? 'Загрузка…' : 'Выберите склад'} />
                </SelectTrigger>
                <SelectContent>
                  {/* Пустой список складов — заглушка вместо пустой панели */}
                  {!warehouses.isLoading && (warehouses.data?.data ?? []).length === 0 && (
                    <div className="px-3 py-2 text-sm text-muted-foreground">Нет складов</div>
                  )}
                  {(warehouses.data?.data ?? []).map((w) => (
                    <SelectItem key={w.id} value={w.id}>
                      {w.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {warehouses.isError && (
                <p className="text-xs text-destructive">Не удалось загрузить склады.</p>
              )}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="po-term">Срок оплаты, дней</Label>
              <Input
                id="po-term"
                type="number"
                min={0}
                value={paymentTermDays}
                onChange={(e) => setPaymentTermDays(e.target.value)}
                className="md:w-32"
              />
            </div>

            <div className="space-y-2">
              <Label>Позиции к отгрузке</Label>
              <ul className="divide-y rounded-md border">
                {doc.items.map((it) => (
                  <li key={it.productId} className="flex items-center justify-between gap-3 px-3 py-2">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium">{it.name}</p>
                      <p className="text-xs text-muted-foreground">
                        Заказано: {it.qty}
                        {it.remainingQty != null && it.remainingQty !== it.qty
                          ? ` · осталось: ${it.remainingQty}`
                          : ''}
                      </p>
                    </div>
                    <Input
                      type="number"
                      min={0}
                      value={qtys[it.productId] ?? ''}
                      onChange={(e) =>
                        setQtys((prev) => ({ ...prev, [it.productId]: e.target.value }))
                      }
                      className="w-24"
                      aria-label={`Количество к отгрузке: ${it.name}`}
                    />
                  </li>
                ))}
              </ul>
              <p className="text-xs text-muted-foreground">
                Уменьшите количество для частичной отгрузки — остаток позиций останется в статусе
                «новый».
              </p>
            </div>
          </div>
        )}

        {/* ─── Назначение ТП ─── */}
        {mode === 'assign' && (
          <div className="space-y-1.5">
            <Label htmlFor="po-rep">Торговый представитель</Label>
            <Select value={salesRepId} onValueChange={setSalesRepId}>
              <SelectTrigger id="po-rep">
                <SelectValue placeholder={employees.isLoading ? 'Загрузка…' : 'Выберите ТП'} />
              </SelectTrigger>
              <SelectContent>
                {/* Пустой список ТП — заглушка вместо пустой панели */}
                {!employees.isLoading && (employees.data?.data ?? []).length === 0 && (
                  <div className="px-3 py-2 text-sm text-muted-foreground">Нет данных</div>
                )}
                {(employees.data?.data ?? []).map((e) => (
                  <SelectItem key={e.id} value={e.id}>
                    {e.fullName}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <p className="text-xs text-muted-foreground">
              ТП получит заказ к доставке; недостающий товар он получит у склада.
            </p>
          </div>
        )}

        {/* ─── Отклонение ─── */}
        {mode === 'reject' && (
          <div className="space-y-1.5">
            <Label htmlFor="po-reason">
              Основание отклонения <span className="text-destructive">*</span>
            </Label>
            <Textarea
              id="po-reason"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="Например: Нет товара на складе"
            />
            <p className="text-xs text-muted-foreground">
              Итог: {formatMinorToTenge(doc.totalMinor)} — заказ перейдёт в статус «отклонён».
            </p>
          </div>
        )}
      </div>
    </ResponsiveDialog>
  );
}
