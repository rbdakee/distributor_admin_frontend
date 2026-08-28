import { useEffect, type ReactNode } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { toast } from 'sonner';
import { Info, RotateCcw, ShieldOff } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { FieldError } from '@/components/ui/field-error';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '@/components/ui/tooltip';
import { MoneyInput } from '@/components/form/MoneyInput';
import { SourceBadge } from '@/components/status/badges';
import { EmptyState } from '@/components/feedback/EmptyState';
import { ErrorState } from '@/components/feedback/ErrorState';
import { TableSkeleton } from '@/components/feedback/TableSkeleton';
import { useAuthStore } from '@/features/auth/store';
import { getRole, isAdmin, canDo } from '@/lib/scope';
import { parseApiError, applyFieldErrors, toastApiError } from '@/lib/errors';
import type { ConfigSource } from '@/api/types';
import type {
  SettingsResponse,
  UpdateSettingsDto,
  ResettableSettingKey,
} from '@/api/settings.api';
import { useSettings, useUpdateSettings } from './settingsQueries';

/* ─────────────────────────── Схема операционной формы ─────────────────────────── */

/**
 * Операционные параметры формы. Числовые поля держим строкой (input) и валидируем
 * как целые ≥ 0. debtMinor — minor-строка из MoneyInput (целое ≥ 0). agingRanges
 * НЕ редактируется здесь (read-only chips); kaspiEnabled — boolean из Switch.
 *
 * Ограничение: редактор agingRanges не реализован (нет UI-требования в A29) —
 * массив диапазонов показываем только на чтение.
 */
const intString = (msg: string) =>
  z
    .string()
    .trim()
    .min(1, msg)
    .refine((v) => /^\d+$/.test(v), 'Только целое число ≥ 0');

const operationalSchema = z.object({
  defaultPaymentTermDays: intString('Введите число дней'),
  geoTrackingIntervalSec: intString('Введите интервал в секундах'),
  // MoneyInput кладёт сюда minor-строку ('' трактуем как '0').
  debtMinor: z
    .string()
    .refine((v) => v === '' || /^\d+$/.test(v), 'Некорректная сумма'),
  overdueDays: intString('Введите число дней'),
  kaspiEnabled: z.boolean(),
  // Режим полевой работы (Wave 26, D84) — обычный операционный ключ-перечисление.
  fieldMode: z.enum(['split', 'unified']),
});

type OperationalForm = z.infer<typeof operationalSchema>;

/** Значения формы из ответа бэкенда. */
function toFormValues(data: SettingsResponse): OperationalForm {
  const op = data.operational;
  return {
    defaultPaymentTermDays: String(op.defaultPaymentTermDays.value),
    geoTrackingIntervalSec: String(op.geoTrackingIntervalSec.value),
    debtMinor: op.autoblockThresholds.value.debtMinor || '0',
    overdueDays: String(op.autoblockThresholds.value.overdueDays),
    kaspiEnabled: op.kaspiEnabled.value,
    fieldMode: op.fieldMode.value,
  };
}

/* ─────────────────────────── Мелкие презентационные части ─────────────────────────── */

/** Заголовок строки настройки: подпись + бейдж источника, с местом под контрол. */
function SettingRow({
  label,
  htmlFor,
  source,
  children,
  hint,
  onReset,
  resetDisabled,
}: {
  label: string;
  htmlFor?: string;
  source: ConfigSource;
  children: ReactNode;
  hint?: ReactNode;
  /** Сброс override к стандарту (показывается только если source === 'override'). */
  onReset?: () => void;
  resetDisabled?: boolean;
}) {
  return (
    <div className="space-y-1.5">
      <div className="flex flex-wrap items-center gap-2">
        <Label htmlFor={htmlFor}>{label}</Label>
        <SourceBadge value={source} />
        {onReset && source === 'override' && (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="h-auto gap-1 px-2 py-0.5 text-xs text-muted-foreground"
            onClick={onReset}
            disabled={resetDisabled}
          >
            <RotateCcw className="size-3.5" aria-hidden="true" />
            Сбросить к стандарту
          </Button>
        )}
      </div>
      {children}
      {hint}
    </div>
  );
}

/** Карточка-секция формы. */
function Section({
  title,
  description,
  children,
}: {
  title: string;
  description?: string;
  children: ReactNode;
}) {
  return (
    <section className="space-y-4 rounded-lg border bg-card p-4 sm:p-6">
      <div className="space-y-1">
        <h2 className="text-lg font-semibold tracking-tight">{title}</h2>
        {description && <p className="text-sm text-muted-foreground">{description}</p>}
      </div>
      {children}
    </section>
  );
}

/* ─────────────────────────── Секции ─────────────────────────── */

/** Read-only политика обучения: значения управляются в кабинете суперадмина. */
function PolicySection({ data }: { data: SettingsResponse }) {
  const { trainingRequired, trainingMinScore } = data.policy;
  const lockHint = 'Меняется в кабинете суперадмина';

  return (
    <TooltipProvider>
      <Section
        title="Политика обучения"
        description="Эти параметры задаёт суперадмин — администратор компании их не меняет."
      >
        <SettingRow label="Обязательное обучение" source={trainingRequired.source}>
          <div className="flex items-center gap-2">
            <Switch checked={trainingRequired.value} disabled aria-readonly="true" />
            <span className="text-sm text-muted-foreground">
              {trainingRequired.value ? 'Включено' : 'Выключено'}
            </span>
            <Tooltip>
              <TooltipTrigger asChild>
                <button
                  type="button"
                  className="inline-flex size-5 items-center justify-center text-muted-foreground"
                  aria-label={lockHint}
                >
                  <Info className="size-4" aria-hidden="true" />
                </button>
              </TooltipTrigger>
              <TooltipContent>{lockHint}</TooltipContent>
            </Tooltip>
          </div>
        </SettingRow>

        <SettingRow
          label="Минимальный балл прохождения"
          htmlFor="policy-min-score"
          source={trainingMinScore.source}
        >
          <div className="flex items-center gap-2">
            <Input
              id="policy-min-score"
              type="number"
              value={trainingMinScore.value}
              disabled
              readOnly
              className="max-w-[8rem] tabular-nums"
            />
            <Tooltip>
              <TooltipTrigger asChild>
                <button
                  type="button"
                  className="inline-flex size-5 items-center justify-center text-muted-foreground"
                  aria-label={lockHint}
                >
                  <Info className="size-4" aria-hidden="true" />
                </button>
              </TooltipTrigger>
              <TooltipContent>{lockHint}</TooltipContent>
            </Tooltip>
          </div>
        </SettingRow>
      </Section>
    </TooltipProvider>
  );
}

/** Редактируемые операционные параметры (RHF + Zod). Сохранение — admin-only. */
function OperationalSection({
  data,
  canEdit,
}: {
  data: SettingsResponse;
  canEdit: boolean;
}) {
  const op = data.operational;
  const updateMutation = useUpdateSettings();

  const {
    control,
    register,
    handleSubmit,
    reset,
    setError,
    formState: { errors, isDirty },
  } = useForm<OperationalForm>({
    resolver: zodResolver(operationalSchema),
    defaultValues: toFormValues(data),
  });

  // Синхронизируем форму со свежими данными (после рефетча/сохранения).
  useEffect(() => {
    reset(toFormValues(data));
  }, [data, reset]);

  const busy = updateMutation.isPending;

  const onSubmit = handleSubmit(async (values) => {
    // Шлём ВСЕ операционные ключи (policy-ключи никогда не включаем).
    const dto: UpdateSettingsDto = {
      defaultPaymentTermDays: Number(values.defaultPaymentTermDays),
      geoTrackingIntervalSec: Number(values.geoTrackingIntervalSec),
      autoblockThresholds: {
        debtMinor: values.debtMinor || '0',
        overdueDays: Number(values.overdueDays),
      },
      kaspiEnabled: values.kaspiEnabled,
      fieldMode: values.fieldMode,
    };
    try {
      await updateMutation.mutateAsync(dto);
      toast.success('Настройки сохранены');
    } catch (err) {
      const apiError = parseApiError(err);
      // На всякий случай дружелюбно мапим попытку правки политики (не должна случиться из UI).
      if (apiError.code === 'SCOPE_FORBIDDEN') {
        toast.error('Эти параметры меняются только в кабинете суперадмина');
        return;
      }
      const hadFieldErrors = applyFieldErrors(apiError.errors, setError);
      if (!hadFieldErrors) toastApiError(err);
    }
  });

  // Сброс одного операционного ключа к стандарту: PATCH с `null` снимает override (§4).
  const handleReset = async (key: ResettableSettingKey) => {
    const dto: UpdateSettingsDto = {};
    dto[key] = null;
    try {
      await updateMutation.mutateAsync(dto);
      toast.success('Сброшено к стандартному значению');
    } catch (err) {
      if (parseApiError(err).code === 'SCOPE_FORBIDDEN') {
        toast.error('Эти параметры меняются только в кабинете суперадмина');
        return;
      }
      toastApiError(err);
    }
  };
  const resetProps = (key: ResettableSettingKey) =>
    canEdit ? { onReset: () => void handleReset(key), resetDisabled: busy } : {};

  return (
    <Section
      title="Операционные параметры"
      description="Параметры работы компании: отсрочки, гео-трекинг, автоблокировка, Kaspi."
    >
      <form onSubmit={onSubmit} noValidate className="space-y-5">
        <SettingRow
          label="Отсрочка платежа по умолчанию, дней"
          htmlFor="op-payment-term"
          source={op.defaultPaymentTermDays.source}
          {...resetProps('defaultPaymentTermDays')}
        >
          <Input
            id="op-payment-term"
            inputMode="numeric"
            className="max-w-[10rem] tabular-nums"
            aria-invalid={Boolean(errors.defaultPaymentTermDays)}
            disabled={!canEdit || busy}
            {...register('defaultPaymentTermDays')}
          />
          <FieldError message={errors.defaultPaymentTermDays?.message} />
        </SettingRow>

        <SettingRow
          label="Интервал гео-трекинга, сек"
          htmlFor="op-geo-interval"
          source={op.geoTrackingIntervalSec.source}
          {...resetProps('geoTrackingIntervalSec')}
        >
          <Input
            id="op-geo-interval"
            inputMode="numeric"
            className="max-w-[10rem] tabular-nums"
            aria-invalid={Boolean(errors.geoTrackingIntervalSec)}
            disabled={!canEdit || busy}
            {...register('geoTrackingIntervalSec')}
          />
          <FieldError message={errors.geoTrackingIntervalSec?.message} />
        </SettingRow>

        <SettingRow
          label="Автоблокировка продаж"
          source={op.autoblockThresholds.source}
          {...resetProps('autoblockThresholds')}
        >
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="op-debt-minor" className="text-muted-foreground">
                Порог долга
              </Label>
              <Controller
                control={control}
                name="debtMinor"
                render={({ field }) => (
                  <MoneyInput
                    id="op-debt-minor"
                    valueMinor={field.value || '0'}
                    onChangeMinor={field.onChange}
                    placeholder="0"
                    disabled={!canEdit || busy}
                    error={errors.debtMinor?.message}
                  />
                )}
              />
              <FieldError message={errors.debtMinor?.message} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="op-overdue-days" className="text-muted-foreground">
                Дней просрочки
              </Label>
              <Input
                id="op-overdue-days"
                inputMode="numeric"
                className="tabular-nums"
                aria-invalid={Boolean(errors.overdueDays)}
                disabled={!canEdit || busy}
                {...register('overdueDays')}
              />
              <FieldError message={errors.overdueDays?.message} />
            </div>
          </div>
        </SettingRow>

        <SettingRow
          label="Оплата через Kaspi"
          source={op.kaspiEnabled.source}
          {...resetProps('kaspiEnabled')}
        >
          <Controller
            control={control}
            name="kaspiEnabled"
            render={({ field }) => (
              <div className="flex items-center gap-2">
                <Switch
                  id="op-kaspi"
                  checked={field.value}
                  onCheckedChange={field.onChange}
                  disabled={!canEdit || busy}
                />
                <span className="text-sm text-muted-foreground">
                  {field.value ? 'Включено' : 'Выключено'}
                </span>
              </div>
            )}
          />
        </SettingRow>

        <SettingRow
          label="Режим полевой работы"
          source={op.fieldMode.source}
          hint={
            <>
              «Разделённый» — роль ТП делится на экспедиторов (возят товар) и преселлеров
              (только собирают заказы); «Единый» — деления нет, у всех ТП полный
              инструментарий. Стандарт — «Разделённый», сброс возвращает его. Уже
              назначенные подроли переключение режима <b>не стирает</b>.
              {' '}
              <b>Смена режима заставит каждое устройство ТП один раз пересинхронизироваться
              целиком</b> — не переключайте «на попробовать».
            </>
          }
          {...resetProps('fieldMode')}
        >
          <Controller
            control={control}
            name="fieldMode"
            render={({ field }) => (
              <Select
                value={field.value}
                onValueChange={field.onChange}
                disabled={!canEdit || busy}
              >
                <SelectTrigger id="op-field-mode" className="md:w-80">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="split">Разделённый (экспедиторы и преселлеры)</SelectItem>
                  <SelectItem value="unified">Единый (один общий ТП)</SelectItem>
                </SelectContent>
              </Select>
            )}
          />
          <FieldError message={errors.fieldMode?.message} />
        </SettingRow>

        {/*
          agingRanges — read-only. Редактор массива диапазонов в A29 не требуется;
          показываем текущие значения чипами.
        */}
        <SettingRow label="Диапазоны старения долга (aging)" source={op.agingRanges.source}>
          <div className="flex flex-wrap gap-2">
            {op.agingRanges.value.length === 0 ? (
              <span className="text-sm text-muted-foreground">—</span>
            ) : (
              op.agingRanges.value.map((range) => (
                <span
                  key={range}
                  className="inline-flex items-center rounded-md border bg-muted px-2.5 py-1 text-xs font-medium tabular-nums text-muted-foreground"
                >
                  {range}
                </span>
              ))
            )}
          </div>
          <p className="text-xs text-muted-foreground">
            Только для просмотра — настраивается на стороне бэкенда.
          </p>
        </SettingRow>

        {canEdit && (
          <div className="flex justify-end pt-1">
            <Button type="submit" loading={busy} disabled={!isDirty && !busy}>
              Сохранить
            </Button>
          </div>
        )}
      </form>
    </Section>
  );
}

/* ─────────────────────────── Страница ─────────────────────────── */

/**
 * A29 «Системные настройки». ADMIN-only. Две секции: политика обучения (read-only,
 * управляется суперадмином) и операционные параметры (редактируемые). Сохранение шлёт
 * только операционные ключи; источник значений отражают SourceBadge.
 */
export function SettingsPage() {
  const authUser = useAuthStore((s) => s.user);
  const role = getRole(authUser);

  if (!isAdmin(role)) {
    return (
      <EmptyState
        icon={ShieldOff}
        title="Недостаточно прав"
        hint="Системные настройки доступны только администратору компании."
      />
    );
  }

  return <SettingsContent canEdit={canDo('settings.edit', role)} />;
}

/** Контент страницы для admin: загрузка/ошибка/секции. */
function SettingsContent({ canEdit }: { canEdit: boolean }) {
  const { data, isLoading, isError, error, refetch } = useSettings();

  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Системные настройки</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Политика обучения и операционные параметры компании
        </p>
      </div>

      {isLoading && <TableSkeleton rows={6} cols={2} />}
      {isError && <ErrorState error={error} onRetry={() => void refetch()} />}
      {data && (
        <>
          <PolicySection data={data} />
          <OperationalSection data={data} canEdit={canEdit} />
        </>
      )}
    </div>
  );
}

export default SettingsPage;
