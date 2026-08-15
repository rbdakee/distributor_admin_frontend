import { useEffect, useState } from 'react';
import { Loader2, Minus, Plus } from 'lucide-react';
import { toast } from 'sonner';
import { ResponsiveDialog } from '@/components/adaptive/ResponsiveDialog';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { FieldError } from '@/components/ui/field-error';
import { MoneyInput } from '@/components/form/MoneyInput';
import { formatMinorToTenge, isPositiveMinor, parseMinor } from '@/lib/money';
import { parseApiError, toastApiError } from '@/lib/errors';
import { cn } from '@/lib/cn';
import type { CashDeskKind } from '@/api/cashDesk.api';
import { useCashDeskCorrect } from '../queries';
import { CashKindPicker } from './CashKindPicker';

interface CorrectDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Остатки по карманам — для подсказки и предупреждения о выходе в минус. */
  balances: Record<CashDeskKind, string>;
}

type Sign = '+' | '-';
const REASON_MIN = 3;

/**
 * A30 — корректировка кассы компании (ОПАСНОЕ), `POST /cash-desk/correct`.
 * Знаковая дельта = переключатель +/− × модуль (MoneyInput) → знаковая minor-строка.
 *
 * ⚠ Нулевая дельта отвергается бэкендом (`422 VALIDATION`, ADR D58) — «ничего не менять»
 * больше не работает, поэтому модуль обязателен строго > 0 ещё до отправки.
 * Основание обязательно; результат ниже нуля в ВЫБРАННОМ кармане → 422 INSUFFICIENT_CASH_DESK.
 *
 * ⚠ `kind` (Wave 19) обязателен и без предвыбора — см. {@link CashKindPicker}.
 */
export function CorrectDialog({ open, onOpenChange, balances }: CorrectDialogProps) {
  const [cashKind, setCashKind] = useState<CashDeskKind | null>(null);
  const [sign, setSign] = useState<Sign>('+');
  const [magnitude, setMagnitude] = useState('0');
  const [reason, setReason] = useState('');
  const [touched, setTouched] = useState(false);

  const correct = useCashDeskCorrect();
  const loading = correct.isPending;

  useEffect(() => {
    if (open) {
      setCashKind(null);
      setSign('+');
      setMagnitude('0');
      setReason('');
      setTouched(false);
    }
  }, [open]);

  const trimmedReason = reason.trim();
  const magnitudeOk = isPositiveMinor(magnitude);
  const amountError = touched && !magnitudeOk ? 'Введите сумму больше нуля' : undefined;
  const kindError = touched && !cashKind ? 'Выберите вид денег' : undefined;
  const reasonError =
    touched && trimmedReason.length < REASON_MIN
      ? trimmedReason.length === 0
        ? 'Укажите основание'
        : `Не короче ${REASON_MIN} символов`
      : undefined;

  const deltaMinor = sign === '-' ? `-${magnitude}` : magnitude;
  const overdraft =
    sign === '-' &&
    magnitudeOk &&
    Boolean(cashKind) &&
    parseMinor(magnitude) > parseMinor(balances[cashKind as CashDeskKind]);

  function handleConfirm() {
    if (loading) return;
    if (!cashKind || !magnitudeOk || trimmedReason.length < REASON_MIN) {
      setTouched(true);
      return;
    }
    void (async () => {
      try {
        await correct.mutateAsync({ kind: cashKind, deltaMinor, reason: trimmedReason });
        toast.success('Корректировка применена');
        onOpenChange(false);
      } catch (err) {
        const apiErr = parseApiError(err);
        if (apiErr.status === 422 && apiErr.code === 'INSUFFICIENT_CASH_DESK') {
          toast.error(
            cashKind === 'noncash'
              ? 'Результат уводит безналичный карман ниже нуля — уменьшите сумму'
              : 'Результат уводит наличный карман ниже нуля — уменьшите сумму',
          );
          return;
        }
        if (apiErr.status === 422 && apiErr.code === 'REASON_REQUIRED') {
          setTouched(true);
          toast.error('Укажите основание');
          return;
        }
        toastApiError(err);
      }
    })();
  }

  return (
    <ResponsiveDialog
      open={open}
      onOpenChange={(v) => (loading ? undefined : onOpenChange(v))}
      title="Корректировка кассы"
      description="Опасное действие. Ручное изменение баланса кассы компании и основание попадут в журнал аудита."
      footer={
        <>
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)} disabled={loading}>
            Отмена
          </Button>
          <Button type="button" variant="destructive" onClick={handleConfirm} disabled={loading}>
            {loading && <Loader2 className="animate-spin" />}
            Применить
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <CashKindPicker
          value={cashKind}
          onChange={setCashKind}
          balances={balances}
          disabled={loading}
          error={kindError}
        />

        <div className="space-y-1.5">
          <Label>Направление</Label>
          <div className="flex gap-2">
            <Button
              type="button"
              variant={sign === '+' ? 'default' : 'outline'}
              className="flex-1"
              onClick={() => setSign('+')}
              disabled={loading}
              aria-pressed={sign === '+'}
            >
              <Plus />
              Увеличить
            </Button>
            <Button
              type="button"
              variant={sign === '-' ? 'destructive' : 'outline'}
              className="flex-1"
              onClick={() => setSign('-')}
              disabled={loading}
              aria-pressed={sign === '-'}
            >
              <Minus />
              Уменьшить
            </Button>
          </div>
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="cd-correct-amount">Сумма корректировки</Label>
          <MoneyInput
            id="cd-correct-amount"
            valueMinor={magnitude}
            onChangeMinor={setMagnitude}
            disabled={loading}
            error={amountError}
          />
          <FieldError message={amountError} />
          {magnitudeOk && (
            <p
              className={cn(
                'text-sm tabular-nums',
                sign === '-' ? 'text-destructive' : 'text-foreground',
              )}
            >
              Итог: {sign === '-' ? '−' : '+'}
              {formatMinorToTenge(magnitude)}
            </p>
          )}
          {overdraft && (
            <p className="text-sm text-destructive">
              Больше остатка кассы — операция будет отклонена.
            </p>
          )}
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="cd-correct-reason">
            Основание<span className="text-destructive"> *</span>
          </Label>
          <Textarea
            id="cd-correct-reason"
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="Причина корректировки (обязательно — для аудита)"
            aria-invalid={Boolean(reasonError)}
            disabled={loading}
          />
          <FieldError message={reasonError} />
        </div>
      </div>
    </ResponsiveDialog>
  );
}
