import { useEffect, useState } from 'react';
import { Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import { ResponsiveDialog } from '@/components/adaptive/ResponsiveDialog';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { FieldError } from '@/components/ui/field-error';
import { MoneyInput } from '@/components/form/MoneyInput';
import { isPositiveMinor, parseMinor } from '@/lib/money';
import { parseApiError, toastApiError } from '@/lib/errors';
import type { CashDeskKind } from '@/api/cashDesk.api';
import { useCashDeskExpense, useCashDeskIncome } from '../queries';
import { CashKindPicker } from './CashKindPicker';

/** Внесение (+) или расход (−) — обе ручки принимают одно тело `{kind, amountMinor, reason}`. */
export type AmountKind = 'income' | 'expense';

interface AmountDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  kind: AmountKind;
  /** Остатки по карманам — для подсказки и предупреждения о выходе в минус. */
  balances: Record<CashDeskKind, string>;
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
 * Сумма строго > 0, основание обязательно. В минус не уходит НИ ОДИН карман:
 * 422 INSUFFICIENT_CASH_DESK на расходе считается по выбранному `kind`, остаток
 * соседнего кармана не помогает. Приоритет ошибок на бэке —
 * сначала INSUFFICIENT_CASH_DESK, потом REASON_REQUIRED.
 *
 * ⚠ `kind` (Wave 19) обязателен и без предвыбора — см. {@link CashKindPicker}.
 */
export function AmountDialog({ open, onOpenChange, kind, balances }: AmountDialogProps) {
  const [cashKind, setCashKind] = useState<CashDeskKind | null>(null);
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
      setCashKind(null);
      setAmount('0');
      setReason('');
      setTouched(false);
    }
  }, [open, kind]);

  const trimmedReason = reason.trim();
  const amountOk = isPositiveMinor(amount);
  const amountError = touched && !amountOk ? 'Введите сумму больше нуля' : undefined;
  const kindError = touched && !cashKind ? 'Выберите вид денег' : undefined;
  const reasonError =
    touched && trimmedReason.length < REASON_MIN
      ? trimmedReason.length === 0
        ? 'Укажите основание'
        : `Не короче ${REASON_MIN} символов`
      : undefined;

  /* Предупреждение до отправки: расход больше остатка ВЫБРАННОГО кармана бэкенд отклонит. */
  const overdraft =
    kind === 'expense' &&
    amountOk &&
    Boolean(cashKind) &&
    parseMinor(amount) > parseMinor(balances[cashKind as CashDeskKind]);

  function handleConfirm() {
    if (loading) return;
    if (!cashKind || !amountOk || trimmedReason.length < REASON_MIN) {
      setTouched(true);
      return;
    }
    void (async () => {
      try {
        await mutation.mutateAsync({ kind: cashKind, amountMinor: amount, reason: trimmedReason });
        toast.success(copy.done);
        onOpenChange(false);
      } catch (err) {
        const apiErr = parseApiError(err);
        if (apiErr.status === 422 && apiErr.code === 'INSUFFICIENT_CASH_DESK') {
          toast.error(
            cashKind === 'noncash'
              ? 'В безналичном кармане недостаточно денег — наличные его не покрывают'
              : 'В наличном кармане недостаточно денег — безнал его не покрывает',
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
        <CashKindPicker
          value={cashKind}
          onChange={setCashKind}
          balances={balances}
          disabled={loading}
          error={kindError}
        />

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
