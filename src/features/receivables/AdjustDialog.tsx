import { useEffect, useState } from 'react';
import { Minus, Plus } from 'lucide-react';
import { ResponsiveDialog } from '@/components/adaptive/ResponsiveDialog';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { FieldError } from '@/components/ui/field-error';
import { MoneyInput } from '@/components/form/MoneyInput';
import { ReasonField } from '@/components/form/ReasonField';

/** Направление корректировки: увеличить долг (+) или уменьшить (−). */
type Sign = 'increase' | 'decrease';

export interface AdjustDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  loading?: boolean;
  /** Серверная ошибка по полю «Основание» (REASON_REQUIRED) — управляется родителем. */
  reasonError?: string;
  /**
   * Подтверждение: знаковая сумма minor-строкой ("-1500000"/"1500000") + основание.
   * Родитель шлёт POST adjust и закрывает диалог на успехе.
   */
  onConfirm: (amountMinor: string, reason: string) => void;
}

/**
 * A19 — диалог корректировки долга точки (опасное действие, admin).
 * Сумма вводится как модуль через MoneyInput, направление — через тумблер
 * «Увеличить/Уменьшить долг»; склеиваются в знаковую minor-строку. Основание
 * обязательно (бэкенд: 422 REASON_REQUIRED). Корректировка пишется в аудит;
 * превышение кредитного лимита → автоблокировка точки. Адаптив: Dialog≥md / Sheet<md.
 */
export function AdjustDialog({
  open,
  onOpenChange,
  loading = false,
  reasonError,
  onConfirm,
}: AdjustDialogProps) {
  const [sign, setSign] = useState<Sign>('increase');
  const [magnitude, setMagnitude] = useState('0'); // модуль суммы, minor-строка
  const [reason, setReason] = useState('');
  const [touched, setTouched] = useState(false);

  // Сброс при каждом открытии.
  useEffect(() => {
    if (open) {
      setSign('increase');
      setMagnitude('0');
      setReason('');
      setTouched(false);
    }
  }, [open]);

  const amountInvalid = magnitude === '' || !/^\d+$/.test(magnitude) || magnitude === '0';
  const amountError = touched && amountInvalid ? 'Укажите сумму больше нуля' : undefined;
  // Основание обязательно: локальная ошибка при touched ИЛИ серверная (REASON_REQUIRED).
  // Серверную ошибку прячем, как только пользователь начал вводить основание.
  const localReasonError =
    touched && reason.trim() === '' ? 'Укажите основание' : undefined;
  const shownReasonError = (reason.trim() === '' ? reasonError : undefined) ?? localReasonError;

  function handleConfirm() {
    if (loading) return;
    setTouched(true);
    if (amountInvalid || reason.trim() === '') return;
    // Склеиваем знак: уменьшение долга → отрицательная сумма.
    const amountMinor = sign === 'decrease' ? `-${magnitude}` : magnitude;
    onConfirm(amountMinor, reason.trim());
  }

  return (
    <ResponsiveDialog
      open={open}
      onOpenChange={(v) => (loading ? undefined : onOpenChange(v))}
      title="Скорректировать долг"
      description="Корректировка пишется в аудит. Превышение кредитного лимита приведёт к автоблокировке продаж точки."
      footer={
        <>
          <Button
            type="button"
            variant="outline"
            onClick={() => onOpenChange(false)}
            disabled={loading}
          >
            Отмена
          </Button>
          <Button type="button" onClick={handleConfirm} loading={loading}>
            Применить
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        {/* Направление корректировки */}
        <div className="space-y-1.5">
          <Label>Направление</Label>
          <div className="grid grid-cols-2 gap-2" role="group" aria-label="Направление корректировки">
            <Button
              type="button"
              variant={sign === 'increase' ? 'default' : 'outline'}
              aria-pressed={sign === 'increase'}
              disabled={loading}
              onClick={() => setSign('increase')}
              className="justify-start"
            >
              <Plus aria-hidden="true" />
              Увеличить долг
            </Button>
            <Button
              type="button"
              variant={sign === 'decrease' ? 'default' : 'outline'}
              aria-pressed={sign === 'decrease'}
              disabled={loading}
              onClick={() => setSign('decrease')}
              className="justify-start"
            >
              <Minus aria-hidden="true" />
              Уменьшить долг
            </Button>
          </div>
        </div>

        {/* Сумма (модуль) */}
        <div className="space-y-1.5">
          <Label htmlFor="adjust-amount">Сумма корректировки</Label>
          <MoneyInput
            id="adjust-amount"
            valueMinor={magnitude}
            onChangeMinor={setMagnitude}
            disabled={loading}
            error={amountError}
          />
          <FieldError message={amountError} />
        </div>

        {/* Основание (обязательно) */}
        <ReasonField
          id="adjust-reason"
          value={reason}
          onChange={setReason}
          required
          placeholder="Причина корректировки (для аудита)"
          error={shownReasonError}
        />
      </div>
    </ResponsiveDialog>
  );
}
