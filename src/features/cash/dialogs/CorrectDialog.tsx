import { useEffect, useState } from 'react';
import { Loader2, Minus, Plus } from 'lucide-react';
import { toast } from 'sonner';
import { ResponsiveDialog } from '@/components/adaptive/ResponsiveDialog';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { FieldError } from '@/components/ui/field-error';
import { MoneyInput } from '@/components/form/MoneyInput';
import { formatMinorToTenge } from '@/lib/money';
import { toastApiError } from '@/lib/errors';
import { cn } from '@/lib/cn';
import { useCashCorrect } from '../queries';
import { isPositiveMinor } from '../lib';

interface CorrectDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  repId: string;
}

type Sign = '+' | '-';
const REASON_MIN = 3;

/** Строит ЗНАКОВУЮ minor-строку из знака и модуля (модуль — уже minor-строка ≥0). */
function toSignedMinor(sign: Sign, magnitudeMinor: string): string {
  const compact = (magnitudeMinor ?? '').trim().replace(/\s/g, '');
  const abs = /^\d+$/.test(compact) ? compact.replace(/^0+(?=\d)/, '') : '0';
  if (abs === '0' || abs === '') return '0';
  return sign === '-' ? `-${abs}` : abs;
}

/**
 * Корректировка наличных (ОПАСНОЕ, account-level — без productId), POST /cash/:repId/correct.
 * Знаковая дельта = переключатель +/− × модуль (MoneyInput) → знаковая minor-строка.
 * Основание обязательно (иначе 422 REASON_REQUIRED). 422 INSUFFICIENT_CASH при result<0.
 */
export function CorrectDialog({ open, onOpenChange, repId }: CorrectDialogProps) {
  const [sign, setSign] = useState<Sign>('+');
  const [magnitude, setMagnitude] = useState('0');
  const [reason, setReason] = useState('');
  const [touched, setTouched] = useState(false);
  const correct = useCashCorrect();
  const loading = correct.isPending;

  useEffect(() => {
    if (open) {
      setSign('+');
      setMagnitude('0');
      setReason('');
      setTouched(false);
    }
  }, [open]);

  const trimmedReason = reason.trim();
  const amountError =
    touched && !isPositiveMinor(magnitude) ? 'Введите сумму больше нуля' : undefined;
  const reasonError =
    touched && trimmedReason.length < REASON_MIN
      ? trimmedReason.length === 0
        ? 'Укажите основание'
        : `Не короче ${REASON_MIN} символов`
      : undefined;

  const signedMinor = toSignedMinor(sign, magnitude);

  function handleConfirm() {
    if (loading) return;
    if (!isPositiveMinor(magnitude) || trimmedReason.length < REASON_MIN) {
      setTouched(true);
      return;
    }
    void (async () => {
      try {
        await correct.mutateAsync({ repId, dto: { deltaMinor: signedMinor, reason: trimmedReason } });
        toast.success('Корректировка применена');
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
      title="Корректировка наличных"
      description="Опасное действие. Изменение наличности у ТП и основание попадут в журнал аудита."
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
          <Label htmlFor="correct-amount">Сумма корректировки</Label>
          <MoneyInput
            id="correct-amount"
            valueMinor={magnitude}
            onChangeMinor={setMagnitude}
            disabled={loading}
            error={amountError}
          />
          <FieldError message={amountError} />
          {isPositiveMinor(magnitude) && (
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
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="correct-reason">
            Основание<span className="text-destructive"> *</span>
          </Label>
          <Textarea
            id="correct-reason"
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
