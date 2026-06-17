import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import type { UserOption } from './lib';

/** Спец-значение «все/не выбрано» (Radix Select не принимает пустую строку как value). */
export const ALL_VALUE = '__all__';

interface UserSelectProps {
  /** Текущий id (или ALL_VALUE / undefined). */
  value?: string;
  onChange: (value: string | undefined) => void;
  options: UserOption[];
  placeholder: string;
  /** Показать опцию «Все» (для фильтров). */
  withAll?: boolean;
  allLabel?: string;
  disabled?: boolean;
  loading?: boolean;
  id?: string;
  'aria-invalid'?: boolean;
  /** Сообщение в пустом списке (без withAll и без опций). По умолчанию «Нет данных». */
  emptyLabel?: string;
}

/**
 * Селект пользователя (ТП/супервайзер) по списку опций {id,label}.
 * Для фильтров — `withAll` добавляет «Все». При выборе «Все» наружу уходит `undefined`.
 */
export function UserSelect({
  value,
  onChange,
  options,
  placeholder,
  withAll = false,
  allLabel = 'Все',
  disabled,
  loading,
  id,
  'aria-invalid': ariaInvalid,
  emptyLabel = 'Нет данных',
}: UserSelectProps) {
  const current = value && value.length > 0 ? value : withAll ? ALL_VALUE : undefined;

  return (
    <Select
      value={current}
      onValueChange={(v) => onChange(v === ALL_VALUE ? undefined : v)}
      disabled={disabled || loading}
    >
      <SelectTrigger id={id} aria-invalid={ariaInvalid} className="w-full">
        <SelectValue placeholder={loading ? 'Загрузка…' : placeholder} />
      </SelectTrigger>
      <SelectContent>
        {withAll && <SelectItem value={ALL_VALUE}>{allLabel}</SelectItem>}
        {/* Пустой список без «Все»: показываем заглушку вместо пустой панели */}
        {!withAll && loading && (
          <div className="px-3 py-2 text-sm text-muted-foreground">Загрузка…</div>
        )}
        {!withAll && !loading && options.length === 0 && (
          <div className="px-3 py-2 text-sm text-muted-foreground">{emptyLabel}</div>
        )}
        {options.map((opt) => (
          <SelectItem key={opt.id} value={opt.id}>
            {opt.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
