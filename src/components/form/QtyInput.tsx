import { useId } from 'react';
import { Minus, Plus } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { floorToMultiple, isMultipleOf, parseQty } from '@/lib/qty';

export interface QtyInputProps {
  /** Текущее количество СТРОКОЙ целого (в минимальных единицах). */
  value: string;
  /** Колбэк нового количества (нормализованная строка целого). */
  onChange: (qty: string) => void;
  /** Кратность упаковки (шаг −/+ и валидация). По умолчанию шаг = 1. */
  multipleOf?: string;
  /** Явный id поля ввода. */
  id?: string;
  /** Заблокировано. */
  disabled?: boolean;
  /** Текст ошибки — ставит `aria-invalid`. */
  error?: string;
}

/** Складывает две qty-строки целых через BigInt (без float). */
function addQty(a: string, b: string): string {
  return (BigInt(parseQty(a)) + BigInt(parseQty(b))).toString();
}

/**
 * Ввод количества с кнопками −/+ (шаг = `multipleOf` или 1). Парсит ввод через
 * `parseQty`; кнопки шагают на кратность и не уходят ниже нуля; при ручном вводе,
 * не кратном упаковке, `+`/`−` опираются на округлённое вниз кратное (план §10.3).
 */
export function QtyInput({
  value,
  onChange,
  multipleOf,
  id,
  disabled,
  error,
}: QtyInputProps) {
  const autoId = useId();
  const fieldId = id ?? autoId;

  const step = multipleOf && BigInt(parseQty(multipleOf)) > 0n ? parseQty(multipleOf) : '1';
  const current = parseQty(value);
  const atZeroOrBelow = BigInt(current) <= 0n;

  const decrement = () => {
    // База для шага вниз — кратное (если значение не кратно, опускаемся к нижнему кратному).
    const base = isMultipleOf(current, step) ? current : floorToMultiple(current, step);
    const next = BigInt(base) - BigInt(step);
    onChange(next < 0n ? '0' : next.toString());
  };

  const increment = () => {
    const base = isMultipleOf(current, step) ? current : floorToMultiple(current, step);
    onChange(addQty(base, step));
  };

  return (
    <div className="flex items-stretch gap-2">
      <Button
        type="button"
        variant="outline"
        size="icon"
        onClick={decrement}
        disabled={disabled || atZeroOrBelow}
        aria-label="Уменьшить количество"
      >
        <Minus aria-hidden="true" />
      </Button>
      <Input
        id={fieldId}
        inputMode="numeric"
        value={value}
        onChange={(e) => onChange(parseQty(e.target.value))}
        disabled={disabled}
        aria-invalid={error ? true : undefined}
        className="text-center tabular-nums"
      />
      <Button
        type="button"
        variant="outline"
        size="icon"
        onClick={increment}
        disabled={disabled}
        aria-label="Увеличить количество"
      >
        <Plus aria-hidden="true" />
      </Button>
    </div>
  );
}
