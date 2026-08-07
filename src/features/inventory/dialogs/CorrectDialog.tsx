import { useEffect, useMemo, useState } from 'react';
import { toast } from 'sonner';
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
import { QtyInput } from '@/components/form/QtyInput';
import { ResponsiveDialog } from '@/components/adaptive/ResponsiveDialog';
import { ConfirmDialog } from '@/components/feedback/ConfirmDialog';
import { parseApiError, toastApiError } from '@/lib/errors';
import { formatQty } from '@/lib/qty';
import { cn } from '@/lib/cn';
import type { VanCorrectDto, VanCounter } from '@/api/vanInventory.api';
import { useProductsLookup, useVanCorrect } from '../queries';
import { toProductOptions, isPositiveQty, COUNTER_OPTIONS, counterLabel } from '../lib';

interface CorrectDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  repId: string;
}

type Sign = '+' | '-';

/**
 * A22 — диалог «Корректировка» (ОПАСНОЕ, admin). Товар + счётчик + ЗНАКОВАЯ дельта
 * (тумблер +/− + модуль через QtyInput) → подтверждение с ОБЯЗАТЕЛЬНЫМ основанием
 * (ConfirmDialog reasonRequired) → POST /van-inventory/:repId/correct.
 *
 * ⚠ С Wave 14 правится ВЫБРАННЫЙ счётчик: `onHand` → движение `correction`,
 * `toReturn` → `correction_return`. Имя аудит-события одно на оба (`van_inventory.correct`),
 * различие видно по типу движения.
 *
 * Дельта не может быть нулевой (D58 — иначе 422 VALIDATION), поэтому модуль обязателен > 0.
 * 422 REASON_REQUIRED / INSUFFICIENT_VAN_STOCK (если результат счётчика < 0).
 */
export function CorrectDialog({ open, onOpenChange, repId }: CorrectDialogProps) {
  const products = useProductsLookup(open);
  const productOptions = useMemo(() => toProductOptions(products.data?.data), [products.data]);
  const mutation = useVanCorrect(repId);

  const [productId, setProductId] = useState('');
  const [counter, setCounter] = useState<VanCounter>('onHand');
  const [sign, setSign] = useState<Sign>('+');
  const [magnitude, setMagnitude] = useState('0');
  const [submitted, setSubmitted] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);

  useEffect(() => {
    if (open) {
      setProductId('');
      setCounter('onHand');
      setSign('+');
      setMagnitude('0');
      setSubmitted(false);
      setConfirmOpen(false);
    }
  }, [open]);

  const busy = mutation.isPending;
  const opt = useMemo(
    () => productOptions.find((o) => o.id === productId),
    [productOptions, productId],
  );

  const productError = submitted && !productId ? 'Выберите товар' : undefined;
  const qtyError = submitted && !isPositiveQty(magnitude) ? 'Количество больше нуля' : undefined;
  const valid = Boolean(productId) && isPositiveQty(magnitude);

  /** Знаковая дельта строкой: '-' + модуль или модуль как есть. */
  const deltaMinor = useMemo(
    () => (sign === '-' ? `-${magnitude}` : magnitude),
    [sign, magnitude],
  );

  function handleApply() {
    setSubmitted(true);
    if (!valid || busy) return;
    setConfirmOpen(true);
  }

  async function handleConfirm(reason?: string) {
    const dto: VanCorrectDto = { productId, deltaMinor, counter, reason: (reason ?? '').trim() };
    try {
      await mutation.mutateAsync(dto);
      toast.success(
        counter === 'toReturn' ? 'Счётчик «к возврату» скорректирован' : 'Остаток скорректирован',
      );
      setConfirmOpen(false);
      onOpenChange(false);
    } catch (err) {
      const apiErr = parseApiError(err);
      if (apiErr.status === 422 && apiErr.code === 'INSUFFICIENT_VAN_STOCK') {
        toast.error(`Результат отрицательный (${counterLabel(counter)}) — уменьшите величину списания`);
        setConfirmOpen(false);
        return;
      }
      if (apiErr.status === 422 && apiErr.code === 'REASON_REQUIRED') {
        toast.error('Укажите основание корректировки');
        return;
      }
      toastApiError(err);
      setConfirmOpen(false);
    }
  }

  return (
    <>
      <ResponsiveDialog
        open={open}
        onOpenChange={(v) => (busy ? undefined : onOpenChange(v))}
        title="Корректировка реестра ТП"
        description="Опасное действие: ручное изменение выбранного счётчика ТП. Требуется основание (журнал аудита)."
        footer={
          <>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)} disabled={busy}>
              Отмена
            </Button>
            <Button type="button" variant="destructive" onClick={handleApply} disabled={busy}>
              Далее
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="corr-prod">Товар</Label>
            <Select
              value={productId || undefined}
              onValueChange={setProductId}
              disabled={busy || products.isLoading}
            >
              <SelectTrigger id="corr-prod" className="w-full" aria-invalid={Boolean(productError)}>
                <SelectValue placeholder={products.isLoading ? 'Загрузка…' : 'Выберите товар'} />
              </SelectTrigger>
              <SelectContent>
                {/* Пустой список товаров — заглушка вместо пустой панели */}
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
            <Label htmlFor="corr-counter">Счётчик</Label>
            <Select
              value={counter}
              onValueChange={(v) => setCounter(v as VanCounter)}
              disabled={busy}
            >
              <SelectTrigger id="corr-counter" className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {COUNTER_OPTIONS.map((o) => (
                  <SelectItem key={o.value} value={o.value}>
                    {o.label} — {o.hint}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-1.5">
            <Label>Направление</Label>
            <div className="flex gap-2">
              <Button
                type="button"
                variant={sign === '+' ? 'default' : 'outline'}
                className="flex-1"
                onClick={() => setSign('+')}
                disabled={busy}
                aria-pressed={sign === '+'}
              >
                Добавить (+)
              </Button>
              <Button
                type="button"
                variant={sign === '-' ? 'destructive' : 'outline'}
                className="flex-1"
                onClick={() => setSign('-')}
                disabled={busy}
                aria-pressed={sign === '-'}
              >
                Списать (−)
              </Button>
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="corr-qty">
              Величина{opt?.unit ? `, ${opt.unit}` : ''}
            </Label>
            <QtyInput
              id="corr-qty"
              value={magnitude}
              onChange={setMagnitude}
              disabled={busy}
              error={qtyError}
            />
            <FieldError message={qtyError} />
          </div>

          {valid && (
            <p
              className={cn(
                'text-sm font-medium tabular-nums',
                sign === '-' ? 'text-destructive' : 'text-success',
              )}
            >
              Дельта: {sign === '-' ? '−' : '+'}
              {formatQty(magnitude, opt?.unit ? { unit: opt.unit } : undefined)}
            </p>
          )}
        </div>
      </ResponsiveDialog>

      <ConfirmDialog
        open={confirmOpen}
        onOpenChange={(v) => !v && setConfirmOpen(false)}
        title="Подтвердить корректировку?"
        description={`Будет применена дельта ${sign === '-' ? '−' : '+'}${formatQty(magnitude)} к счётчику «${counterLabel(counter)}» выбранного товара. Действие попадёт в журнал аудита.`}
        confirmLabel="Скорректировать"
        destructive
        withReason
        reasonRequired
        reasonLabel="Основание"
        reasonPlaceholder="Причина корректировки остатка"
        loading={busy}
        onConfirm={handleConfirm}
      />
    </>
  );
}
