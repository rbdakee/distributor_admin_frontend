import { Banknote, CreditCard } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { FieldError } from '@/components/ui/field-error';
import { formatMinorToTenge } from '@/lib/money';
import type { CashDeskKind } from '@/api/cashDesk.api';

interface CashKindPickerProps {
  /** `null` — карман ещё не выбран; это допустимое стартовое состояние формы. */
  value: CashDeskKind | null;
  onChange: (kind: CashDeskKind) => void;
  /** Остатки по карманам — подпись под каждой кнопкой. */
  balances: Record<CashDeskKind, string>;
  disabled?: boolean;
  error?: string;
}

const OPTIONS: { value: CashDeskKind; label: string; icon: typeof Banknote }[] = [
  { value: 'cash', label: 'Наличные', icon: Banknote },
  { value: 'noncash', label: 'Безнал', icon: CreditCard },
];

/**
 * Выбор кармана кассы для ручной операции (Wave 19, ADR D68).
 *
 * ⚠ Предвыбора НЕТ намеренно: `kind` обязателен на бэкенде и без дефолта, чтобы
 * «внести 100 000» не попало молча не в тот карман. Пока карман не выбран,
 * отправку блокируем на нашей стороне — иначе получим `422 VALIDATION`.
 */
export function CashKindPicker({
  value,
  onChange,
  balances,
  disabled,
  error,
}: CashKindPickerProps) {
  return (
    <div className="space-y-1.5">
      <Label>
        Вид денег<span className="text-destructive"> *</span>
      </Label>
      <div className="flex gap-2">
        {OPTIONS.map(({ value: kind, label, icon: Icon }) => (
          <Button
            key={kind}
            type="button"
            variant={value === kind ? 'default' : 'outline'}
            className="h-auto flex-1 flex-col items-start gap-0.5 py-2"
            onClick={() => onChange(kind)}
            disabled={disabled}
            aria-pressed={value === kind}
          >
            <span className="flex items-center gap-2 text-sm font-medium">
              <Icon />
              {label}
            </span>
            <span className="text-xs font-normal tabular-nums opacity-80">
              {formatMinorToTenge(balances[kind])}
            </span>
          </Button>
        ))}
      </div>
      <FieldError message={error} />
    </div>
  );
}
