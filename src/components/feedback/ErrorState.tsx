import { AlertCircle, RotateCcw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { getErrorMessage } from '@/lib/error-messages';
import { parseApiError } from '@/lib/errors';
import { cn } from '@/lib/cn';

interface ErrorStateProps {
  /** Любая пойманная ошибка — нормализуется через parseApiError/getErrorMessage. */
  error?: unknown;
  /** Готовое сообщение (приоритетнее error). */
  message?: string;
  onRetry?: () => void;
  className?: string;
}

/** Состояние ошибки: человекочитаемое сообщение + кнопка «Повторить». */
export function ErrorState({ error, message, onRetry, className }: ErrorStateProps) {
  const text = message ?? getErrorMessage(parseApiError(error));
  return (
    <div
      className={cn(
        'flex flex-col items-center justify-center gap-3 rounded-lg border bg-card px-6 py-12 text-center',
        className,
      )}
      role="alert"
    >
      <AlertCircle className="size-10 text-destructive" aria-hidden="true" />
      <p className="text-sm text-muted-foreground">{text}</p>
      {onRetry && (
        <Button variant="outline" onClick={onRetry}>
          <RotateCcw />
          Повторить
        </Button>
      )}
    </div>
  );
}
