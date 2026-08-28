import { useState } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { ResponsiveDialog } from '@/components/adaptive/ResponsiveDialog';
import type { DocumentDetail } from '@/api/documents.api';
import { formatMinorToTenge } from '@/lib/money';
import { toastApiError } from '@/lib/errors';
import { useRejectOrder } from './queries';

interface RejectOrderDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  doc: DocumentDetail;
}

/**
 * A15 — Отклонение заказа: ЕДИНСТВЕННОЕ действие офиса по заказу на доставку.
 *
 * Отгрузка складом и назначение ТП убраны (решение владельца 2026-08-08,
 * `handoffs/ADMIN-WEB-brief-01-delivery-always-by-rep.md`): заказ всегда исполняет ТП
 * выгрузкой из машины, развилки «склад/ТП» в модели больше нет. Офису остаётся
 * отклонить заказ, если товара нет (BP 6 п. 6), и наблюдать за исполнением.
 */
export function RejectOrderDialog({ open, onOpenChange, doc }: RejectOrderDialogProps) {
  const [reason, setReason] = useState('');
  const rejectOrder = useRejectOrder();
  const busy = rejectOrder.isPending;

  function close() {
    onOpenChange(false);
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

  const footer = (
    <>
      <Button variant="outline" onClick={close} disabled={busy}>
        Отмена
      </Button>
      <Button variant="destructive" onClick={() => void handleReject()} disabled={busy}>
        Отклонить заказ
      </Button>
    </>
  );

  return (
    <ResponsiveDialog
      open={open}
      onOpenChange={onOpenChange}
      title="Отклонение заказа"
      description="Отклонить можно, пока заказ «новый». Товар клиенту везёт ТП — офис заказ не отгружает. Отклонение освободит место в кредитном лимите точки: открытые заказы его резервируют."
      footer={footer}
    >
      <div className="space-y-4 py-2">
        <div className="space-y-1.5">
          <Label htmlFor="ro-reason">
            Основание отклонения <span className="text-destructive">*</span>
          </Label>
          <Textarea
            id="ro-reason"
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="Например: Нет товара на складе"
          />
          <p className="text-xs text-muted-foreground">
            Итог: {formatMinorToTenge(doc.totalMinor)} — заказ перейдёт в статус «отклонён».
          </p>
        </div>

        <div className="space-y-2">
          <Label>Позиции заказа</Label>
          <ul className="divide-y rounded-md border">
            {doc.items.map((it) => (
              <li key={it.productId} className="flex items-center justify-between gap-3 px-3 py-2">
                <p className="min-w-0 truncate text-sm font-medium">{it.name}</p>
                <span className="shrink-0 text-sm tabular-nums text-muted-foreground">
                  {it.qty}
                  {it.remainingQty != null && it.remainingQty !== it.qty
                    ? ` · осталось: ${it.remainingQty}`
                    : ''}
                </span>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </ResponsiveDialog>
  );
}
