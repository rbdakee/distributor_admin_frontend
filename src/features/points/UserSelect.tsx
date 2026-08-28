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
  /**
   * Показать опцию «Не назначен» (для ФОРМ): выбор снимает закрепление.
   * Wave 26 (D86): «снятие — очистка поля», а выразить очистку было нечем — в форме
   * точки пикер без этой опции не давал снять уже назначенного сотрудника.
   */
  withNone?: boolean;
  noneLabel?: string;
  disabled?: boolean;
  loading?: boolean;
  id?: string;
  'aria-invalid'?: boolean;
  /** Сообщение в пустом списке (без withAll и без опций). По умолчанию «Нет данных». */
  emptyLabel?: string;
}

/**
 * Селект пользователя (ТП/супервайзер/преселлер) по списку опций {id,label}.
 *
 * Для фильтров — `withAll` добавляет «Все», для форм — `withNone` добавляет «Не назначен».
 * Оба пункта делят один сентинел и отдают наружу `undefined` (Radix Select не принимает
 * пустую строку как value); различаются только подписью и смыслом на вызывающей стороне.
 */
export function UserSelect({
  value,
  onChange,
  options,
  placeholder,
  withAll = false,
  allLabel = 'Все',
  withNone = false,
  noneLabel = 'Не назначен',
  disabled,
  loading,
  id,
  'aria-invalid': ariaInvalid,
  emptyLabel = 'Нет данных',
}: UserSelectProps) {
  const hasEmptyItem = withAll || withNone;
  const current = value && value.length > 0 ? value : hasEmptyItem ? ALL_VALUE : undefined;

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
        {withNone && !withAll && <SelectItem value={ALL_VALUE}>{noneLabel}</SelectItem>}
        {/* Пустой список без служебного пункта: заглушка вместо пустой панели */}
        {!hasEmptyItem && loading && (
          <div className="px-3 py-2 text-sm text-muted-foreground">Загрузка…</div>
        )}
        {!hasEmptyItem && !loading && options.length === 0 && (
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
