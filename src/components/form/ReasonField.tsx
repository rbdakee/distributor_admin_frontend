import { useId } from 'react';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { FieldError } from '@/components/ui/field-error';

export interface ReasonFieldProps {
  /** Значение основания (контролируемое). */
  value: string;
  /** Колбэк изменения текста. */
  onChange: (value: string) => void;
  /** Подпись поля. По умолчанию «Основание». */
  label?: string;
  /** Обязательность — добавляет звёздочку и `aria-required`. */
  required?: boolean;
  /** Текст ошибки (под полем). */
  error?: string;
  /** Плейсхолдер. */
  placeholder?: string;
  /** Явный id (иначе генерируется). Связывает Label и Textarea. */
  id?: string;
}

/**
 * Поле «Основание» (reason) для опасных действий (план §10.2): Label + Textarea +
 * FieldError. Контролируемое. Серверный `REASON_REQUIRED` приходит как `error`.
 */
export function ReasonField({
  value,
  onChange,
  label = 'Основание',
  required,
  error,
  placeholder,
  id,
}: ReasonFieldProps) {
  const autoId = useId();
  const fieldId = id ?? autoId;
  const errorId = `${fieldId}-error`;

  return (
    <div className="flex flex-col gap-1.5">
      <Label htmlFor={fieldId}>
        {label}
        {required ? <span className="ml-0.5 text-destructive">*</span> : null}
      </Label>
      <Textarea
        id={fieldId}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        required={required}
        aria-required={required || undefined}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? errorId : undefined}
      />
      <FieldError message={error} />
    </div>
  );
}
