import { useEffect, useMemo, useState } from 'react';
import { toast } from 'sonner';
import { Plus, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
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
import { parseApiError, toastApiError } from '@/lib/errors';
import { getUserFullName } from '@/api/users.api';
import type { WarehouseLineItem } from '@/api/warehouses.api';
import { useIssueStock, useProductsLookup, useSalesRepsLookup } from '../queries';
import { toProductOptions } from '../lib';

interface IssueDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  warehouseId: string;
}

interface LineDraft {
  /** Локальный ключ строки (для list-rendering). */
  key: string;
  productId: string;
  qty: string;
}

let lineSeq = 0;
const newLine = (): LineDraft => ({ key: `l${++lineSeq}`, productId: '', qty: '0' });

/**
 * Диалог выдачи товара ТП (A21, POST /warehouses/:id/issue).
 * Эффект: склад −, ТП +. Доступ: admin OR warehouse.
 */
export function IssueDialog({ open, onOpenChange, warehouseId }: IssueDialogProps) {
  const issue = useIssueStock();
  const reps = useSalesRepsLookup(open);
  const products = useProductsLookup(open);

  const productOptions = useMemo(() => toProductOptions(products.data?.data), [products.data]);
  const productById = useMemo(
    () => Object.fromEntries(productOptions.map((p) => [p.id, p])),
    [productOptions],
  );

  const [salesRepId, setSalesRepId] = useState('');
  const [lines, setLines] = useState<LineDraft[]>([newLine()]);
  const [touched, setTouched] = useState(false);

  useEffect(() => {
    if (open) {
      setSalesRepId('');
      setLines([newLine()]);
      setTouched(false);
    }
  }, [open]);

  const validLines = lines.filter((l) => l.productId && BigInt(l.qty || '0') > 0n);
  const canSubmit = Boolean(salesRepId) && validLines.length > 0;

  function updateLine(key: string, patch: Partial<LineDraft>) {
    setLines((prev) => prev.map((l) => (l.key === key ? { ...l, ...patch } : l)));
  }

  async function handleSubmit() {
    if (issue.isPending) return;
    if (!canSubmit) {
      setTouched(true);
      return;
    }
    const items: WarehouseLineItem[] = validLines.map((l) => ({
      productId: l.productId,
      qtyMinor: l.qty,
    }));
    try {
      await issue.mutateAsync({ id: warehouseId, dto: { salesRepId, items } });
      toast.success('Товар выдан ТП');
      onOpenChange(false);
    } catch (err) {
      const apiErr = parseApiError(err);
      if (apiErr.status === 422 && apiErr.code === 'INSUFFICIENT_WAREHOUSE_STOCK') {
        toast.error('Недостаточно остатка на складе для выдачи');
        return;
      }
      toastApiError(err);
    }
  }

  const busy = issue.isPending;

  return (
    <ResponsiveDialog
      open={open}
      onOpenChange={(v) => (busy ? undefined : onOpenChange(v))}
      title="Выдать товар ТП"
      description="Остаток склада уменьшится, товар у ТП увеличится."
      footer={
        <>
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)} disabled={busy}>
            Отмена
          </Button>
          <Button type="button" onClick={handleSubmit} loading={busy}>
            Выдать
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <div className="space-y-1.5">
          <Label htmlFor="issue-rep">Торговый представитель</Label>
          <Select value={salesRepId || undefined} onValueChange={setSalesRepId} disabled={busy}>
            <SelectTrigger id="issue-rep" aria-invalid={touched && !salesRepId ? true : undefined}>
              <SelectValue placeholder={reps.isLoading ? 'Загрузка…' : 'Выберите ТП'} />
            </SelectTrigger>
            <SelectContent>
              {/* TODO(P2): replace with backend-embedded name when P2 lands */}
              {/* Пустой список ТП — заглушка вместо пустой панели */}
              {!reps.isLoading && (reps.data?.data ?? []).length === 0 && (
                <div className="px-3 py-2 text-sm text-muted-foreground">Нет данных</div>
              )}
              {(reps.data?.data ?? []).map((u) => (
                <SelectItem key={u.id} value={u.id}>
                  {getUserFullName(u)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <FieldError message={touched && !salesRepId ? 'Выберите ТП' : undefined} />
        </div>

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
      </div>
    </ResponsiveDialog>
  );
}
