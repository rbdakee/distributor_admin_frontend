import { cn } from '@/lib/cn';

/** Сообщение об ошибке поля формы. Не рендерится, если текста нет. */
export function FieldError({ message, className }: { message?: string; className?: string }) {
  if (!message) return null;
  return <p className={cn('text-sm text-destructive', className)}>{message}</p>;
}
