import { useEffect, useState } from 'react';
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
import { MoneyInput } from '@/components/form/MoneyInput';
import { formatMinorToTenge } from '@/lib/money';
import { toastApiError } from '@/lib/errors';
import { cn } from '@/lib/cn';
import type { DocumentDetail, CorrectDto } from '@/api/documents.api';
import { useCorrectDocument } from './queries';

interface DocumentCorrectDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  doc: DocumentDetail;
}

type Registry = 'receivable' | 'van' | 'cash';
type Sign = '+' | '-';

const REASON_MIN = 3;

/** Строит ЗНАКОВУЮ minor-строку из знака и модуля (модуль — уже minor-строка ≥0). */
function toSignedMinor(sign: Sign, magnitudeMinor: string): string {
  const compact = (magnitudeMinor ?? '').trim().replace(/\s/g, '');
  const abs = /^\d+$/.test(compact) ? compact.replace(/^0+(?=\d)/, '') : '0';
  if (abs === '0' || abs === '') return '0';
  return sign === '-' ? `-${abs}` : abs;
}

function isPositiveMinor(minor: string): boolean {
  const compact = (minor ?? '').trim().replace(/\s/g, '');
  if (!/^-?\d+$/.test(compact)) return false;
  try {
    return BigInt(compact) > 0n;
  } catch {
    return false;
  }
}

/**
 * Диалог корректировки документа (A14, POST /documents/:id/correct). ОПАСНОЕ, admin only.
 * Реестр: receivable / van / cash. Знаковая дельта = переключатель +/− × MoneyInput.
 * productId обязателен только при registry='van' (из позиций документа).
 * Основание обязательно (иначе 422 REASON_REQUIRED).
 */
export function DocumentCorrectDialog({ open, onOpenChange, doc }: DocumentCorrectDialogProps) {
  const [registry, setRegistry] = useState<Registry>('receivable');
  const [productId, setProductId] = useState<string>('');
  const [sign, setSign] = useState<Sign>('+');
  const [magnitude, setMagnitude] = useState('0');
  const [reason, setReason] = useState('');
  const [touched, setTouched] = useState(false);

  const correct = useCorrectDocument();
  const loading = correct.isPending;

  useEffect(() => {
    if (open) {
      setRegistry('receivable');
      setProductId('');
      setSign('+');
      setMagnitude('0');
      setReason('');
      setTouched(false);
    }
  }, [open]);

  /* Сбрасываем выбор товара при смене реестра. */
  useEffect(() => {
    setProductId('');
  }, [registry]);

  const trimmedReason = reason.trim();
  const signedMinor = toSignedMinor(sign, magnitude);
  const amountPositive = isPositiveMinor(magnitude);

  const productRequired = registry === 'van';
  const productOk = !productRequired || Boolean(productId);

  const amountError =
    touched && !amountPositive ? 'Введите сумму больше нуля' : undefined;
  const productError =
    touched && productRequired && !productId ? 'Выберите товар' : undefined;
  const reasonError =
    touched && trimmedReason.length < REASON_MIN
      ? trimmedReason.length === 0
        ? 'Укажите основание'
        : `Не короче ${REASON_MIN} символов`
      : undefined;

  /* Варианты товаров из позиций документа. */
  const productOptions = (doc.items ?? []).map((it) => ({
    id: it.productId,
    label: it.name ?? it.productId,
  }));

  /**
   * Wave 14: счётчик van-реестра выбирается ТИПОМ ДОКУМЕНТА, поля `counter` в этом теле нет.
   * `sale`/`delivery` → остаток машины, `return` → «к возврату» (движение `correction_return`).
   * Тело запроса и ответ не менялись — изменилась семантика, поэтому предупреждаем словами.
   */
  const correctsToReturn = registry === 'van' && doc.docType === 'return';

  function handleConfirm() {
    if (loading) return;
    if (!amountPositive || trimmedReason.length < REASON_MIN || !productOk) {
      setTouched(true);
      return;
    }
    const dto: CorrectDto = {
      registry,
      productId: productRequired ? productId : null,
      deltaMinor: signedMinor,
      reason: trimmedReason,
    };
    void (async () => {
      try {
        await correct.mutateAsync({ id: doc.id, dto });
        toast.success('Документ скорректирован');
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
      title="Корректировка документа"
      description="Опасное действие. Ручная правка реестра с обязательным основанием — попадёт в журнал аудита."
      footer={
        <>
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)} disabled={loading}>
            Отмена
          </Button>
          <Button type="button" variant="destructive" onClick={handleConfirm} disabled={loading}>
            {loading && <Loader2 className="animate-spin" />}
            Скорректировать
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        {/* Реестр */}
        <div className="space-y-1.5">
          <Label htmlFor="correct-registry">Реестр</Label>
          <Select
            value={registry}
            onValueChange={(v) => setRegistry(v as Registry)}
            disabled={loading}
          >
            <SelectTrigger id="correct-registry" className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="receivable">Дебиторка</SelectItem>
              <SelectItem value="van">Товар у ТП</SelectItem>
              <SelectItem value="cash">Наличные</SelectItem>
            </SelectContent>
          </Select>
        </div>

        {/* Товар — только при registry='van' */}
        {productRequired && (
          <div className="space-y-1.5">
            <Label htmlFor="correct-product">Товар</Label>
            <Select
              value={productId || undefined}
              onValueChange={setProductId}
              disabled={loading || productOptions.length === 0}
            >
              <SelectTrigger
                id="correct-product"
                aria-invalid={touched && !productId ? true : undefined}
                className="w-full"
              >
                <SelectValue
                  placeholder={
                    productOptions.length === 0 ? 'Позиций нет' : 'Выберите товар'
                  }
                />
              </SelectTrigger>
              <SelectContent>
                {productOptions.map((p) => (
                  <SelectItem key={p.id} value={p.id}>
                    {p.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <FieldError message={productError} />
            {correctsToReturn && (
              <p className="text-sm text-muted-foreground">
                Это возвратная накладная — правка изменит счётчик «к возврату на склад», а не
                остаток в машине. Нехватка в ответе тоже будет означать нехватку «к возврату».
              </p>
            )}
          </div>
        )}

        {/* Направление + сумма */}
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
          {amountPositive && (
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

        {/* Основание */}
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
