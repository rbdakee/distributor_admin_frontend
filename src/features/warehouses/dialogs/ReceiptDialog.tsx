import { useEffect, useMemo, useState } from 'react';
import { toast } from 'sonner';
import { Plus, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { FieldError } from '@/components/ui/field-error';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { ResponsiveDialog } from '@/components/adaptive/ResponsiveDialog';
import { QtyInput } from '@/components/form/QtyInput';
import { toastApiError } from '@/lib/errors';
import type { WarehouseLineItem } from '@/api/warehouses.api';
import { useProductsLookup, useReceiptStock } from '../queries';
import { toProductOptions } from '../lib';

interface ReceiptDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  warehouseId: string;
}

interface LineDraft {
  key: string;
  productId: string;
  qty: string;
}

let lineSeq = 0;
const newLine = (): LineDraft => ({ key: `r${++lineSeq}`, productId: '', qty: '0' });

/** Диалог приёмки товара на склад (A21, POST /warehouses/:id/receipt). Доступ: admin OR warehouse. */
export function ReceiptDialog({ open, onOpenChange, warehouseId }: ReceiptDialogProps) {
  const receipt = useReceiptStock();
  const products = useProductsLookup(open);

  const productOptions = useMemo(() => toProductOptions(products.data?.data), [products.data]);
  const productById = useMemo(
    () => Object.fromEntries(productOptions.map((p) => [p.id, p])),
    [productOptions],
  );

  const [lines, setLines] = useState<LineDraft[]>([newLine()]);
  const [reason, setReason] = useState('');
  const [touched, setTouched] = useState(false);

  useEffect(() => {
    if (open) {
      setLines([newLine()]);
      setReason('');
      setTouched(false);
    }
  }, [open]);

  const validLines = lines.filter((l) => l.productId && BigInt(l.qty || '0') > 0n);
  const canSubmit = validLines.length > 0;

  function updateLine(key: string, patch: Partial<LineDraft>) {
    setLines((prev) => prev.map((l) => (l.key === key ? { ...l, ...patch } : l)));
  }

  async function handleSubmit() {
    if (receipt.isPending) return;
    if (!canSubmit) {
      setTouched(true);
      return;
    }
    const items: WarehouseLineItem[] = validLines.map((l) => ({
      productId: l.productId,
      qtyMinor: l.qty,
    }));
    try {
      await receipt.mutateAsync({
        id: warehouseId,
        dto: { items, reason: reason.trim() || undefined },
      });
      toast.success('Приёмка проведена');
      onOpenChange(false);
    } catch (err) {
      toastApiError(err);
    }
  }

  const busy = receipt.isPending;

  return (
    <ResponsiveDialog
      open={open}
      onOpenChange={(v) => (busy ? undefined : onOpenChange(v))}
      title="Приёмка товара"
      description="Остаток склада увеличится на принятое количество."
      footer={
        <>
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)} disabled={busy}>
            Отмена
          </Button>
          <Button type="button" onClick={handleSubmit} loading={busy}>
            Принять
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <div className="space-y-3">
          <Label>Позиции</Label>
          {lines.map((line) => {
            const opt = productById[line.productId];
            return (
              <div key={line.key} className="space-y-2 rounded-lg border bg-card p-3">
                <div className="flex items-center gap-2">
                  <Select
                    value={line.productId || undefined}
                    onValueChange={(v) => updateLine(line.key, { productId: v })}
                    disabled={busy}
                  >
                    <SelectTrigger
                      aria-invalid={touched && !line.productId ? true : undefined}
                      className="w-full"
                    >
                      <SelectValue placeholder={products.isLoading ? 'Загрузка…' : 'Товар'} />
                    </SelectTrigger>
                    <SelectContent>
                      {/* Пустой список товаров — заглушка вместо пустой панели */}
                      {!products.isLoading && productOptions.length === 0 && (
                        <div className="px-3 py-2 text-sm text-muted-foreground">Нет товаров</div>
                      )}
                      {productOptions.map((p) => (
                        <SelectItem key={p.id} value={p.id}>
                          {p.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  {lines.length > 1 && (
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      onClick={() => setLines((prev) => prev.filter((l) => l.key !== line.key))}
                      disabled={busy}
                      aria-label="Удалить позицию"
                    >
                      <Trash2 />
                    </Button>
                  )}
                </div>
                <QtyInput
                  value={line.qty}
                  onChange={(q) => updateLine(line.key, { qty: q })}
                  multipleOf={opt?.multipleOf}
                  disabled={busy}
                />
              </div>
            );
          })}
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setLines((prev) => [...prev, newLine()])}
            disabled={busy}
          >
            <Plus />
            Добавить позицию
          </Button>
          <FieldError
            message={touched && validLines.length === 0 ? 'Добавьте хотя бы одну позицию' : undefined}
          />
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="receipt-reason">Основание (необязательно)</Label>
          <Textarea
            id="receipt-reason"
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="Например, номер накладной поставки"
            disabled={busy}
          />
        </div>
      </div>
    </ResponsiveDialog>
  );
}
