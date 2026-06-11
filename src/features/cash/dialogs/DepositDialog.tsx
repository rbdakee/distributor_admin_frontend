import { useEffect, useState } from 'react';
import { Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import { ResponsiveDialog } from '@/components/adaptive/ResponsiveDialog';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { FieldError } from '@/components/ui/field-error';
import { MoneyInput } from '@/components/form/MoneyInput';
import { formatMinorToTenge } from '@/lib/money';
import { toastApiError } from '@/lib/errors';
import { useCashDeposit } from '../queries';
import { isPositiveMinor } from '../lib';

interface DepositDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  repId: string;
  /** Текущая наличность у ТП (minor) — для подсказки/контекста. */
  cashMinor?: string;
}

/**
 * Инкассация (сдать наличные), POST /cash/:repId/deposit.
 * Сумма положительная (MoneyInput → minor-строка). 422 INSUFFICIENT_CASH (deposit>cash)
 * показываем тостом из словаря. Успех инвалидирует сверку + список.
 */
export function DepositDialog({ open, onOpenChange, repId, cashMinor }: DepositDialogProps) {
  const [minor, setMinor] = useState('0');
  const [touched, setTouched] = useState(false);
  const deposit = useCashDeposit();
  const loading = deposit.isPending;

  useEffect(() => {
    if (open) {
      setMinor('0');
      setTouched(false);
    }
  }, [open]);

  const amountError =
    touched && !isPositiveMinor(minor) ? 'Введите сумму больше нуля' : undefined;

  function handleConfirm() {
    if (loading) return;
    if (!isPositiveMinor(minor)) {
      setTouched(true);
      return;
    }
    void (async () => {
      try {
        await deposit.mutateAsync({ repId, dto: { amountMinor: minor } });
        toast.success('Наличные сданы');
        onOpenChange(false);
      } catch (err) {
        toastApiError(err);
      }
    })();
  }

  return (
    <ResponsiveDialog
      open={open}
      onOpenChange={(v) => (loading ? undefined : onOpenChange(v))}
      title="Инкассация — сдать наличные"
      description={
        cashMinor != null
          ? `Текущая наличность у ТП: ${formatMinorToTenge(cashMinor)}.`
          : 'Сумма не может превышать наличность у ТП.'
      }
      footer={
        <>
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)} disabled={loading}>
            Отмена
          </Button>
          <Button type="button" onClick={handleConfirm} disabled={loading}>
            {loading && <Loader2 className="animate-spin" />}
            Сдать
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <div className="space-y-1.5">
          <Label htmlFor="deposit-amount">Сумма к сдаче</Label>
          <MoneyInput
            id="deposit-amount"
            valueMinor={minor}
            onChangeMinor={setMinor}
            disabled={loading}
            error={amountError}
          />
          <FieldError message={amountError} />
        </div>
      </div>
    </ResponsiveDialog>
  );
}
