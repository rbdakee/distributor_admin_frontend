import { useEffect, useMemo, useState } from 'react';
import { toast } from 'sonner';
import { Loader2 } from 'lucide-react';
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
import { cn } from '@/lib/cn';
import { parseApiError, toastApiError } from '@/lib/errors';
import type { WarehouseCorrectDto } from '@/api/warehouses.api';
import { useCorrectStock, useProductsLookup } from '../queries';
import { toProductOptions } from '../lib';

interface CorrectDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  warehouseId: string;
}

const REASON_MIN = 3;

/**
 * Диалог корректировки остатка склада (A21, POST /warehouses/:id/correct). ОПАСНОЕ, admin only.
 * Знаковая дельта: переключатель «+ / −» × модуль (QtyInput) → знаковая строка `deltaMinor`.
 * Основание обязательно (попадает в аудит); 422 REASON_REQUIRED / INSUFFICIENT_WAREHOUSE_STOCK.
 */
export function CorrectDialog({ open, onOpenChange, warehouseId }: CorrectDialogProps) {
  const correct = useCorrectStock();
  const products = useProductsLookup(open);

  const productOptions = useMemo(() => toProductOptions(products.data?.data), [products.data]);
  const productById = useMemo(
    () => Object.fromEntries(productOptions.map((p) => [p.id, p])),
    [productOptions],
  );

  const [productId, setProductId] = useState('');
  const [sign, setSign] = useState<'+' | '-'>('+');
  const [magnitude, setMagnitude] = useState('0');
  const [reason, setReason] = useState('');
  const [touched, setTouched] = useState(false);

  useEffect(() => {
    if (open) {
      setProductId('');
      setSign('+');
      setMagnitude('0');
      setReason('');
      setTouched(false);
    }
  }, [open]);

  const magnitudePositive = BigInt(magnitude || '0') > 0n;
  const reasonOk = reason.trim().length >= REASON_MIN;
  const canSubmit = Boolean(productId) && magnitudePositive && reasonOk;

  /** Знаковая строка дельты: «−» инвертирует модуль. */
  const deltaMinor = sign === '-' ? `-${magnitude}` : magnitude;

  const reasonError =
    touched && !reasonOk
      ? reason.trim().length === 0
        ? 'Укажите основание'
        : `Не короче ${REASON_MIN} символов`
      : undefined;

  async function handleSubmit() {
    if (correct.isPending) return;
    if (!canSubmit) {
      setTouched(true);
      return;
    }
    const dto: WarehouseCorrectDto = {
      productId,
      deltaMinor,
      reason: reason.trim(),
    };
    try {
      await correct.mutateAsync({ id: warehouseId, dto });
      toast.success('Остаток скорректирован');
      onOpenChange(false);
    } catch (err) {
      const apiErr = parseApiError(err);
      if (apiErr.status === 422 && apiErr.code === 'INSUFFICIENT_WAREHOUSE_STOCK') {
        toast.error('Результат корректировки уходит ниже нуля — недостаточно остатка');
        return;
      }
      if (apiErr.status === 422 && apiErr.code === 'REASON_REQUIRED') {
        setTouched(true);
        toast.error('Основание обязательно');
        return;
      }
      toastApiError(err);
    }
  }

  const busy = correct.isPending;
  const opt = productById[productId];

  return (
    <ResponsiveDialog
      open={open}
      onOpenChange={(v) => (busy ? undefined : onOpenChange(v))}
      title="Корректировка остатка"
      description="Опасное действие: ручная правка остатка с обязательным основанием. Попадёт в журнал аудита."
      footer={
        <>
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)} disabled={busy}>
            Отмена
          </Button>
          <Button type="button" variant="destructive" onClick={handleSubmit} disabled={busy}>
            {busy && <Loader2 className="animate-spin" />}
            Скорректировать
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <div className="space-y-1.5">
          <Label htmlFor="correct-product">Товар</Label>
          <Select value={productId || undefined} onValueChange={setProductId} disabled={busy}>
            <SelectTrigger
              id="correct-product"
              aria-invalid={touched && !productId ? true : undefined}
              className="w-full"
            >
              <SelectValue placeholder={products.isLoading ? 'Загрузка…' : 'Выберите товар'} />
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
          <FieldError message={touched && !productId ? 'Выберите товар' : undefined} />
        </div>

        <div className="space-y-1.5">
          <Label>Изменение остатка</Label>
          <div className="flex items-center gap-2">
            <div className="inline-flex overflow-hidden rounded-md border">
              <button
                type="button"
                onClick={() => setSign('+')}
                disabled={busy}
                aria-pressed={sign === '+'}
                className={cn(
                  'flex h-10 w-12 items-center justify-center text-lg font-semibold transition-colors',
                  sign === '+' ? 'bg-success/15 text-success' : 'text-muted-foreground',
                )}
              >
                +
              </button>
              <button
                type="button"
                onClick={() => setSign('-')}
                disabled={busy}
                aria-pressed={sign === '-'}
                className={cn(
                  'flex h-10 w-12 items-center justify-center text-lg font-semibold transition-colors',
                  sign === '-' ? 'bg-destructive/15 text-destructive' : 'text-muted-foreground',
                )}
              >
                −
              </button>
            </div>
            <div className="flex-1">
              <QtyInput
                value={magnitude}
                onChange={setMagnitude}
                multipleOf={opt?.multipleOf}
                disabled={busy}
                error={touched && !magnitudePositive ? 'Укажите количество' : undefined}
              />
            </div>
          </div>
          <p className="text-xs text-muted-foreground">
            Дельта: <span className="tabular-nums font-medium">{deltaMinor}</span>
            {opt?.unit ? ` ${opt.unit}` : ''}
          </p>
          <FieldError
            message={touched && !magnitudePositive ? 'Укажите ненулевое количество' : undefined}
          />
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="correct-reason">
            Основание<span className="text-destructive"> *</span>
          </Label>
          <Textarea
            id="correct-reason"
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            onBlur={() => setTouched(true)}
            placeholder="Причина корректировки (для аудита)"
            aria-invalid={Boolean(reasonError)}
            disabled={busy}
          />
          <FieldError message={reasonError} />
        </div>
      </div>
    </ResponsiveDialog>
  );
}
