import { useId, useState } from 'react';
import { CalendarIcon } from 'lucide-react';
import { ru } from 'date-fns/locale';
import { Button } from '@/components/ui/button';
import { Calendar } from '@/components/ui/calendar';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { formatDate } from '@/lib/date';
import { cn } from '@/lib/cn';

export interface DatePickerProps {
  /** Выбранная дата: `Date` или ISO-строка. */
  value?: Date | string;
  /** Колбэк выбора (или сброса) даты. */
  onChange: (date: Date | undefined) => void;
  /** Плейсхолдер кнопки, когда дата не выбрана. По умолчанию «Выберите дату». */
  placeholder?: string;
  /** Явный id кнопки-триггера. */
  id?: string;
  /** Заблокировано. */
  disabled?: boolean;
}

/** Приводит `Date | string | undefined` к валидному `Date | undefined`. */
function toDate(value: Date | string | undefined): Date | undefined {
  if (!value) return undefined;
  const d = value instanceof Date ? value : new Date(value);
  return Number.isNaN(d.getTime()) ? undefined : d;
}

/**
 * Поле выбора даты: Popover + Calendar (react-day-picker v9, single). Кнопка-триггер
 * показывает дату через `formatDate` (ru, `дд.ММ.гггг`) или плейсхолдер. После выбора
 * закрывает поповер (план §8.7).
 */
export function DatePicker({
  value,
  onChange,
  placeholder = 'Выберите дату',
  id,
  disabled,
}: DatePickerProps) {
  const autoId = useId();
  const fieldId = id ?? autoId;
  const [open, setOpen] = useState(false);

  const selected = toDate(value);
  const hasValue = selected !== undefined;

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          id={fieldId}
          type="button"
          variant="outline"
          disabled={disabled}
          className={cn('w-full justify-start text-left font-normal', !hasValue && 'text-muted-foreground')}
        >
          <CalendarIcon aria-hidden="true" />
          {hasValue ? formatDate(selected.toISOString()) : placeholder}
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-auto p-0" align="start">
        <Calendar
          mode="single"
          locale={ru}
          selected={selected}
          onSelect={(date) => {
            onChange(date);
            setOpen(false);
          }}
          autoFocus
        />
      </PopoverContent>
    </Popover>
  );
}
