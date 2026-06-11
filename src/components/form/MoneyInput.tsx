import { useEffect, useId, useRef, useState } from 'react';
import { Input } from '@/components/ui/input';
import {
  formatMinorToTenge,
  isValidTengeInput,
  parseTengeToMinor,
} from '@/lib/money';

export interface MoneyInputProps {
  /** Текущее значение СТРОКОЙ в minor-единицах (тиынах) — контракт хранения (план §10.3). */
  valueMinor: string;
  /** Колбэк нового значения в minor-строке. */
  onChangeMinor: (minor: string) => void;
  /** Плейсхолдер. */
  placeholder?: string;
  /** Явный id поля. */
  id?: string;
  /** Заблокировано. */
  disabled?: boolean;
  /** Текст ошибки — ставит `aria-invalid` (стиль) и используется фичей. */
  error?: string;
}

/** Формат ₸ без символа валюты (символ показываем суффиксом) — для содержимого поля. */
function minorToEditable(minor: string): string {
  if (!minor || minor === '0') return '';
  // formatMinorToTenge добавляет « ₸» в конце — убираем символ для редактирования.
  return formatMinorToTenge(minor).replace(/\s*₸\s*$/u, '').trim();
}

/**
 * Ввод денежной суммы в ₸ с хранением значения minor-строкой. Внутри держит
 * отображаемую строку (₸, с группировкой) и на каждый ввод парсит её в minor через
 * `parseTengeToMinor`; невалидный ввод не двигает minor. На blur — переформатирует
 * отображение из текущего minor (канонический вид). Суффикс «₸» (план §10.3).
 */
export function MoneyInput({
  valueMinor,
  onChangeMinor,
  placeholder,
  id,
  disabled,
  error,
}: MoneyInputProps) {
  const autoId = useId();
  const fieldId = id ?? autoId;

  const [display, setDisplay] = useState(() => minorToEditable(valueMinor));
  // Отслеживаем фокус, чтобы не перетирать ввод пользователя при внешних ре-рендерах.
  const focusedRef = useRef(false);

  // Синхронизируем отображение с внешним minor, когда поле НЕ в фокусе
  // (инициализация и программные изменения значения извне).
  useEffect(() => {
    if (!focusedRef.current) {
      setDisplay(minorToEditable(valueMinor));
    }
  }, [valueMinor]);

  const handleChange = (raw: string) => {
    setDisplay(raw);
    const trimmed = raw.trim();
    if (trimmed === '') {
      onChangeMinor('0');
      return;
    }
    // Двигаем minor только при валидном вводе; иначе оставляем последнее валидное.
    if (isValidTengeInput(trimmed)) {
      onChangeMinor(parseTengeToMinor(trimmed));
    }
  };

  const handleBlur = () => {
    focusedRef.current = false;
    // Канонизируем отображение из текущего minor.
    setDisplay(minorToEditable(valueMinor));
  };

  return (
    <div className="relative">
      <Input
        id={fieldId}
        inputMode="decimal"
        value={display}
        onChange={(e) => handleChange(e.target.value)}
        onFocus={() => {
          focusedRef.current = true;
        }}
        onBlur={handleBlur}
        placeholder={placeholder}
        disabled={disabled}
        aria-invalid={error ? true : undefined}
        className="pr-8 text-right tabular-nums"
      />
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-sm text-muted-foreground"
      >
        ₸
      </span>
    </div>
  );
}
