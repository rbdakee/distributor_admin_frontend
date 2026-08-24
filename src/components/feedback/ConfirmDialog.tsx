import { useEffect, useState } from 'react';
import { Loader2 } from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { FieldError } from '@/components/ui/field-error';

interface ConfirmDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description?: string;
  confirmLabel?: string;
  cancelLabel?: string;
  /** Кнопка подтверждения в destructive-варианте (опасное действие). */
  destructive?: boolean;
  /** Внешнее состояние загрузки (блокирует кнопки и закрытие). */
  loading?: boolean;
  /** Показать поле «Основание». Тогда onConfirm получает введённый текст. */
  withReason?: boolean;
  /** Если поле причины обязательно — пустое значение не даёт подтвердить. */
  reasonRequired?: boolean;
  reasonLabel?: string;
  reasonPlaceholder?: string;
  /** Минимальная длина причины (после trim). По умолчанию 3. */
  reasonMinLength?: number;
  /**
   * Ошибка последней попытки подтверждения — показывается в диалоге и НЕ гасится сама.
   * Нужна там, где серверный отказ несёт данные, которые пользователю надо прочитать
   * (например число точек в `CHECKLIST_ASSIGNED_TO_POINTS`), — тост для этого коротковат.
   */
  error?: string;
  onConfirm: (reason?: string) => void;
}

/**
 * Универсальный диалог подтверждения (на базе `@/components/ui/dialog`).
 *
 * Переиспользуется опасными действиями (снятие блокировки, корректировки долга/
 * остатков/наличных, денежный возврат, деактивация, отклонение заказа). При
 * `withReason` показывает Textarea «Основание»; значение прокидывается в
 * `onConfirm(reason)`. Базовая валидация: при `reasonRequired` пустое/короткое
 * значение блокирует подтверждение и показывает FieldError.
 */
export function ConfirmDialog({
  open,
  onOpenChange,
  title,
  description,
  confirmLabel = 'Подтвердить',
  cancelLabel = 'Отмена',
  destructive = false,
  loading = false,
  withReason = false,
  reasonRequired = false,
  reasonLabel = 'Основание',
  reasonPlaceholder,
  reasonMinLength = 3,
  error,
  onConfirm,
}: ConfirmDialogProps) {
  const [reason, setReason] = useState('');
  const [touched, setTouched] = useState(false);

  // Сброс состояния при каждом открытии/закрытии.
  useEffect(() => {
    if (!open) {
      setReason('');
      setTouched(false);
    }
  }, [open]);

  const trimmed = reason.trim();
  const reasonError =
    withReason && reasonRequired && touched && trimmed.length < reasonMinLength
      ? trimmed.length === 0
        ? 'Укажите основание'
        : `Не короче ${reasonMinLength} символов`
      : undefined;

  function handleConfirm() {
    if (loading) return;
    if (withReason && reasonRequired && trimmed.length < reasonMinLength) {
      setTouched(true);
      return;
    }
    onConfirm(withReason ? trimmed : undefined);
  }

  return (
    <Dialog open={open} onOpenChange={(v) => (loading ? undefined : onOpenChange(v))}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          {description && <DialogDescription>{description}</DialogDescription>}
        </DialogHeader>

        {error && (
          <p
            role="alert"
            className="rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-destructive"
          >
            {error}
          </p>
        )}

        {withReason && (
          <div className="space-y-1.5">
            <Label htmlFor="confirm-reason">
              {reasonLabel}
              {reasonRequired && <span className="text-destructive"> *</span>}
            </Label>
            <Textarea
              id="confirm-reason"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              onBlur={() => setTouched(true)}
              placeholder={reasonPlaceholder}
              aria-invalid={Boolean(reasonError)}
              disabled={loading}
            />
            <FieldError message={reasonError} />
          </div>
        )}

        <DialogFooter>
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)} disabled={loading}>
            {cancelLabel}
          </Button>
          <Button
            type="button"
            variant={destructive ? 'destructive' : 'default'}
            onClick={handleConfirm}
            disabled={loading}
          >
            {loading && <Loader2 className="animate-spin" />}
            {confirmLabel}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
