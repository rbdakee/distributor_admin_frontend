import { useEffect, useState } from 'react';
import { Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import { ResponsiveDialog } from '@/components/adaptive/ResponsiveDialog';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { FieldError } from '@/components/ui/field-error';
import { MoneyInput } from '@/components/form/MoneyInput';
import { formatMinorToTenge, isPositiveMinor, parseMinor } from '@/lib/money';
import { parseApiError, toastApiError } from '@/lib/errors';
import { useCashDeskExpense, useCashDeskIncome } from '../queries';

/** Внесение (+) или расход (−) — обе ручки принимают одно тело `{amountMinor, reason}`. */
export type AmountKind = 'income' | 'expense';

interface AmountDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  kind: AmountKind;
  /** Текущий баланс кассы — для подсказки и предупреждения о выходе в минус. */
  balanceMinor: string;
}

const REASON_MIN = 3;

const COPY: Record<AmountKind, { title: string; description: string; submit: string; done: string }> =
  {
    income: {
      title: 'Внести в кассу',
      description:
        'Ручное внесение денег в кассу компании. Основание обязательно — операция попадёт в журнал аудита.',
      submit: 'Внести',
      done: 'Деньги внесены в кассу',
    },
    expense: {
      title: 'Забрать из кассы',
      description:
        'Ручной расход из кассы компании. Основание обязательно — операция попадёт в журнал аудита.',
      submit: 'Забрать',
      done: 'Расход из кассы проведён',
    },
  };

/**
 * A30 — ручное внесение/расход кассы компании (`POST /cash-desk/income|expense`).
 * Сумма строго > 0, основание обязательно. В минус касса не уходит:
 * 422 INSUFFICIENT_CASH_DESK на расходе. Приоритет ошибок на бэке —
 * сначала INSUFFICIENT_CASH_DESK, потом REASON_REQUIRED.
 */
export function AmountDialog({ open, onOpenChange, kind, balanceMinor }: AmountDialogProps) {
  const [amount, setAmount] = useState('0');
  const [reason, setReason] = useState('');
  const [touched, setTouched] = useState(false);

  const income = useCashDeskIncome();
  const expense = useCashDeskExpense();
  const mutation = kind === 'income' ? income : expense;
  const loading = mutation.isPending;
  const copy = COPY[kind];

  useEffect(() => {
    if (open) {
      setAmount('0');
      setReason('');
      setTouched(false);
    }
  }, [open, kind]);

  const trimmedReason = reason.trim();
  const amountOk = isPositiveMinor(amount);
  const amountError = touched && !amountOk ? 'Введите сумму больше нуля' : undefined;
  const reasonError =
    touched && trimmedReason.length < REASON_MIN
      ? trimmedReason.length === 0
        ? 'Укажите основание'
        : `Не короче ${REASON_MIN} символов`
      : undefined;

  /* Предупреждение до отправки: расход больше текущего баланса бэкенд отклонит. */
  const overdraft = kind === 'expense' && amountOk && parseMinor(amount) > parseMinor(balanceMinor);

  function handleConfirm() {
    if (loading) return;
    if (!amountOk || trimmedReason.length < REASON_MIN) {
      setTouched(true);
      return;
    }
    void (async () => {
      try {
        await mutation.mutateAsync({ amountMinor: amount, reason: trimmedReason });
        toast.success(copy.done);
        onOpenChange(false);
      } catch (err) {
        const apiErr = parseApiError(err);
        if (apiErr.status === 422 && apiErr.code === 'INSUFFICIENT_CASH_DESK') {
          toast.error('В кассе недостаточно денег — касса не может уйти в минус');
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
      title={copy.title}
      description={copy.description}
      footer={
        <>
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)} disabled={loading}>
            Отмена
          </Button>
          <Button
            type="button"
            variant={kind === 'expense' ? 'destructive' : 'default'}
            onClick={handleConfirm}
            disabled={loading}
          >
            {loading && <Loader2 className="animate-spin" />}
            {copy.submit}
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <p className="text-sm text-muted-foreground">
          В кассе сейчас:{' '}
          <span className="font-medium tabular-nums text-foreground">
            {formatMinorToTenge(balanceMinor)}
          </span>
        </p>

        <div className="space-y-1.5">
          <Label htmlFor="cd-amount">Сумма</Label>
          <MoneyInput
            id="cd-amount"
            valueMinor={amount}
            onChangeMinor={setAmount}
            disabled={loading}
            error={amountError}
          />
          <FieldError message={amountError} />
          {overdraft && (
            <p className="text-sm text-destructive">
              Больше остатка кассы — операция будет отклонена.
            </p>
          )}
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="cd-reason">
            Основание<span className="text-destructive"> *</span>
          </Label>
          <Textarea
            id="cd-reason"
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="Причина операции (обязательно — для аудита)"
            aria-invalid={Boolean(reasonError)}
            disabled={loading}
          />
          <FieldError message={reasonError} />
        </div>
      </div>
    </ResponsiveDialog>
  );
}
