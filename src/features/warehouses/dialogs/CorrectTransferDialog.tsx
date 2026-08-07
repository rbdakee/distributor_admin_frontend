import { useEffect, useMemo, useState } from 'react';
import { Loader2, Minus, Plus } from 'lucide-react';
import { toast } from 'sonner';
import { ResponsiveDialog } from '@/components/adaptive/ResponsiveDialog';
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
import { QtyInput } from '@/components/form/QtyInput';
import { formatQty } from '@/lib/qty';
import { parseApiError, toastApiError } from '@/lib/errors';
import { cn } from '@/lib/cn';
import type { WarehouseCorrectTransferDto } from '@/api/warehouses.api';
import { getUserFullName } from '@/api/users.api';
import { useCorrectTransfer, useProductsLookup, useSalesRepsLookup } from '../queries';
import { toProductOptions } from '../lib';

interface CorrectTransferDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  warehouseId: string;
}

type Sign = '+' | '-';
const REASON_MIN = 3;

/**
 * A21 — сцепленная корректировка перемещения склад↔ТП (ОПАСНОЕ; admin + warehouse).
 * `POST /warehouses/:id/correct-transfer`, Wave 14 / ADR D54.
 *
 * Случай применения ровно один: «склад выдал X, а ТП принял Y». Одна транзакция правит
 * ДВА реестра зеркально — итог учёта не меняется, поэтому ручка открыта кладовщику.
 * Для боя, пересорта и недостачи она НЕ подходит: там нужна односторонняя правка
 * («Корректировка» склада или корректировка реестра ТП).
 *
 * ⚠ Дельта задаётся СО СТОРОНЫ ТП, складу применяется обратная. Ноль запрещён (D58).
 */
export function CorrectTransferDialog({
  open,
  onOpenChange,
  warehouseId,
}: CorrectTransferDialogProps) {
  const reps = useSalesRepsLookup(open);
  const products = useProductsLookup(open);
  const productOptions = useMemo(() => toProductOptions(products.data?.data), [products.data]);
  const mutation = useCorrectTransfer();

  const [salesRepId, setSalesRepId] = useState('');
  const [productId, setProductId] = useState('');
  const [sign, setSign] = useState<Sign>('+');
  const [magnitude, setMagnitude] = useState('0');
  const [reason, setReason] = useState('');
  const [touched, setTouched] = useState(false);

  useEffect(() => {
    if (open) {
      setSalesRepId('');
      setProductId('');
      setSign('+');
      setMagnitude('0');
      setReason('');
      setTouched(false);
    }
  }, [open]);

  const busy = mutation.isPending;
  const trimmedReason = reason.trim();
  const magnitudeOk = BigInt(magnitude || '0') > 0n;
  const deltaMinor = sign === '-' ? `-${magnitude}` : magnitude;

  const repError = touched && !salesRepId ? 'Выберите ТП' : undefined;
  const productError = touched && !productId ? 'Выберите товар' : undefined;
  const qtyError = touched && !magnitudeOk ? 'Количество больше нуля' : undefined;
  const reasonError =
    touched && trimmedReason.length < REASON_MIN
      ? trimmedReason.length === 0
        ? 'Укажите основание'
        : `Не короче ${REASON_MIN} символов`
      : undefined;

  const canSubmit =
    Boolean(salesRepId) && Boolean(productId) && magnitudeOk && trimmedReason.length >= REASON_MIN;

  const repOptions = reps.data?.data ?? [];
  const unit = productOptions.find((o) => o.id === productId)?.unit;

  async function handleSubmit() {
    if (busy) return;
    if (!canSubmit) {
      setTouched(true);
      return;
    }
    const dto: WarehouseCorrectTransferDto = {
      salesRepId,
      productId,
      deltaMinor,
      reason: trimmedReason,
    };
    try {
      await mutation.mutateAsync({ id: warehouseId, dto });
      toast.success('Перемещение скорректировано на обеих сторонах');
      onOpenChange(false);
    } catch (err) {
      const apiErr = parseApiError(err);
      if (apiErr.status === 404 && apiErr.code === 'USER_NOT_FOUND') {
        toast.error('Выбранный сотрудник не является ТП этой компании');
        return;
      }
      if (apiErr.status === 422 && apiErr.code === 'INSUFFICIENT_VAN_STOCK') {
        toast.error('У ТП не хватает остатка — правка отклонена целиком, склад не изменился');
        return;
      }
      if (apiErr.status === 422 && apiErr.code === 'INSUFFICIENT_WAREHOUSE_STOCK') {
        toast.error('На складе не хватает остатка — правка отклонена целиком, ТП не изменился');
        return;
      }
      if (apiErr.status === 422 && apiErr.code === 'REASON_REQUIRED') {
        setTouched(true);
        toast.error('Укажите основание');
        return;
      }
      toastApiError(err);
    }
  }

  return (
    <ResponsiveDialog
      open={open}
      onOpenChange={(v) => (busy ? undefined : onOpenChange(v))}
      title="Корректировка перемещения"
      description="Опасное действие для случая «склад выдал одно, ТП принял другое». Правит оба реестра одной операцией с общим основанием — для боя и недостачи используйте обычную корректировку."
      footer={
        <>
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)} disabled={busy}>
            Отмена
          </Button>
          <Button type="button" variant="destructive" onClick={handleSubmit} disabled={busy}>
            {busy && <Loader2 className="animate-spin" />}
            Применить
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <div className="space-y-1.5">
          <Label htmlFor="ct-rep">Торговый представитель</Label>
          <Select
            value={salesRepId || undefined}
            onValueChange={setSalesRepId}
            disabled={busy || reps.isLoading}
          >
            <SelectTrigger id="ct-rep" className="w-full" aria-invalid={Boolean(repError)}>
              <SelectValue placeholder={reps.isLoading ? 'Загрузка…' : 'Выберите ТП'} />
            </SelectTrigger>
            <SelectContent>
              {!reps.isLoading && repOptions.length === 0 && (
                <div className="px-3 py-2 text-sm text-muted-foreground">Нет ТП</div>
              )}
              {repOptions.map((r) => (
                <SelectItem key={r.id} value={r.id}>
                  {getUserFullName(r)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <FieldError message={repError} />
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="ct-product">Товар</Label>
          <Select
            value={productId || undefined}
            onValueChange={setProductId}
            disabled={busy || products.isLoading}
          >
            <SelectTrigger id="ct-product" className="w-full" aria-invalid={Boolean(productError)}>
              <SelectValue placeholder={products.isLoading ? 'Загрузка…' : 'Выберите товар'} />
            </SelectTrigger>
            <SelectContent>
              {!products.isLoading && productOptions.length === 0 && (
                <div className="px-3 py-2 text-sm text-muted-foreground">Нет товаров</div>
              )}
              {productOptions.map((o) => (
                <SelectItem key={o.id} value={o.id}>
                  {o.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <FieldError message={productError} />
        </div>

        <div className="space-y-1.5">
          <Label>Что произошло</Label>
          <div className="flex gap-2">
            <Button
              type="button"
              variant={sign === '+' ? 'default' : 'outline'}
              className="h-auto flex-1 py-2"
              onClick={() => setSign('+')}
              disabled={busy}
              aria-pressed={sign === '+'}
            >
              <Plus />
              ТП принял больше
            </Button>
            <Button
              type="button"
              variant={sign === '-' ? 'destructive' : 'outline'}
              className="h-auto flex-1 py-2"
              onClick={() => setSign('-')}
              disabled={busy}
              aria-pressed={sign === '-'}
            >
              <Minus />
              ТП принял меньше
            </Button>
          </div>
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="ct-qty">Расхождение{unit ? `, ${unit}` : ''}</Label>
          <QtyInput
            id="ct-qty"
            value={magnitude}
            onChange={setMagnitude}
            disabled={busy}
            error={qtyError}
          />
          <FieldError message={qtyError} />
          {magnitudeOk && (
            /* Показываем ОБЕ стороны: цена ошибки в знаке здесь выше обычного. */
            <p className={cn('text-sm tabular-nums', sign === '-' ? 'text-destructive' : 'text-foreground')}>
              У ТП {sign === '-' ? '−' : '+'}
              {formatQty(magnitude, unit ? { unit } : undefined)}, на складе{' '}
              {sign === '-' ? '+' : '−'}
              {formatQty(magnitude, unit ? { unit } : undefined)}
            </p>
          )}
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="ct-reason">
            Основание<span className="text-destructive"> *</span>
          </Label>
          <Textarea
            id="ct-reason"
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="Например: склад выдал 50, ТП записал 52"
            aria-invalid={Boolean(reasonError)}
            disabled={busy}
          />
          <FieldError message={reasonError} />
          <p className="text-xs text-muted-foreground">
            Одно основание запишется в аудит обеих сторон — иначе связать записи потом нечем.
          </p>
        </div>
      </div>
    </ResponsiveDialog>
  );
}
