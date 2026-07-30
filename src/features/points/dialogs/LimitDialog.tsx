import { useEffect, useState } from 'react';
import { ResponsiveDialog } from '@/components/adaptive/ResponsiveDialog';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { FieldError } from '@/components/ui/field-error';
import { MoneyInput } from '@/components/form/MoneyInput';
import { LIMIT_NOT_SET_HINT } from '@/lib/block-reason';
import { Info, Loader2 } from 'lucide-react';

interface LimitDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Текущий лимит (minor-строка) для предзаполнения. */
  currentLimitMinor?: string | null;
  loading?: boolean;
  /** Подтверждение: новый лимит (minor) + непустое основание. */
  onConfirm: (creditLimitMinor: string, reason: string) => void;
}

/**
 * Диалог изменения кредитного лимита точки (A8/A20, PATCH /points/:id/limit).
 * Сумма — через MoneyInput (хранение в minor-строке), основание — Textarea.
 * Основание ОБЯЗАТЕЛЬНО (K7: домен требует непустой reason, иначе 422
 * REASON_REQUIRED) — пустой ввод блокирует отправку (а не ловит 422).
 * Адаптив: Dialog≥md / bottom-Sheet<md.
 */
export function LimitDialog({
  open,
  onOpenChange,
  currentLimitMinor,
  loading = false,
  onConfirm,
}: LimitDialogProps) {
  const [minor, setMinor] = useState('0');
  const [reason, setReason] = useState('');
  const [touched, setTouched] = useState(false);

  // Предзаполняем текущим лимитом при каждом открытии; сбрасываем при закрытии.
  useEffect(() => {
    if (open) {
      setMinor(currentLimitMinor && currentLimitMinor !== '0' ? currentLimitMinor : '0');
      setReason('');
      setTouched(false);
    }
  }, [open, currentLimitMinor]);

  const amountError =
    touched && (minor === '' || !/^\d+$/.test(minor)) ? 'Укажите корректную сумму' : undefined;

  // Лимит ещё не задан: бэкенд не принимает null на PATCH /limit → сброс обратно невозможен.
  const notSetYet = currentLimitMinor === null || currentLimitMinor === undefined;

  // Основание обязательно (K7) — пустой/пробельный reason не даёт подтвердить.
  const trimmedReason = reason.trim();
  const reasonError = touched && trimmedReason.length === 0 ? 'Укажите основание' : undefined;

  function handleConfirm() {
    if (loading) return;
    if (minor === '' || !/^\d+$/.test(minor) || trimmedReason.length === 0) {
      setTouched(true);
      return;
    }
    onConfirm(minor, trimmedReason);
  }

  return (
    <ResponsiveDialog
      open={open}
      onOpenChange={(v) => (loading ? undefined : onOpenChange(v))}
      title="Изменить кредитный лимит"
      description="Новый лимит и основание попадут в журнал аудита."
      footer={
        <>
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)} disabled={loading}>
            Отмена
          </Button>
          <Button type="button" onClick={handleConfirm} disabled={loading || trimmedReason.length === 0}>
            {loading && <Loader2 className="animate-spin" />}
            Сохранить
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <div className="space-y-1.5">
          <Label htmlFor="limit-amount">Кредитный лимит</Label>
          <MoneyInput
            id="limit-amount"
            valueMinor={minor}
            onChangeMinor={setMinor}
            disabled={loading}
            error={amountError}
          />
          <FieldError message={amountError} />
          {notSetYet && (
            <p className="flex gap-1.5 text-xs text-muted-foreground">
              <Info className="mt-0.5 size-3.5 shrink-0" aria-hidden />
              <span>{LIMIT_NOT_SET_HINT}</span>
            </p>
          )}
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="limit-reason">
            Основание
            <span className="text-destructive"> *</span>
          </Label>
          <Textarea
            id="limit-reason"
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            onBlur={() => setTouched(true)}
            placeholder="Причина изменения лимита (для аудита)"
            aria-invalid={Boolean(reasonError)}
            disabled={loading}
          />
          <FieldError message={reasonError} />
        </div>
      </div>
    </ResponsiveDialog>
  );
}
