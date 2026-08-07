import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Minus, Plus, ShieldAlert, SlidersHorizontal, Wallet } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Label } from '@/components/ui/label';
import { Input } from '@/components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { FilterBar } from '@/components/data-table/FilterBar';
import { Pagination } from '@/components/data-table/Pagination';
import { TableSkeleton } from '@/components/feedback/TableSkeleton';
import { ErrorState } from '@/components/feedback/ErrorState';
import { EmptyState } from '@/components/feedback/EmptyState';
import { ExportButton } from '@/features/exports/ExportButton';
import { formatMinorToTenge, isNonZeroMinor } from '@/lib/money';
import { formatDateTime } from '@/lib/date';
import { getRole, isAdmin } from '@/lib/scope';
import { cn } from '@/lib/cn';
import { useAuthStore } from '@/features/auth/store';
import type {
  CashDeskMovement,
  CashDeskMovementsParams,
  CashDeskMovementType,
} from '@/api/cashDesk.api';
import { useCashDeskMovements, useCashDeskRecon } from './queries';
import { CASH_DESK_TYPE_OPTIONS, cashDeskTypeLabel, movementSourceLabel } from './lib';
import { AmountDialog, type AmountKind } from './dialogs/AmountDialog';
import { CorrectDialog } from './dialogs/CorrectDialog';

const LIMIT = 20;
const ALL = '__all__';

type DialogKind = 'amount' | 'correct' | null;

/** Строка сверки «метка: сумма». `warn` — тревожная подсветка расхождения. */
function ReconRow({
  label,
  minor,
  emphasis,
  warn,
}: {
  label: string;
  minor: string;
  emphasis?: boolean;
  warn?: boolean;
}) {
  return (
    <div className="flex items-center justify-between gap-4 py-2">
      <dt className={cn('text-sm', emphasis ? 'font-medium' : 'text-muted-foreground')}>{label}</dt>
      <dd
        className={cn(
          'text-sm tabular-nums',
          emphasis && 'font-semibold',
          warn && 'font-semibold text-warning',
        )}
      >
        {formatMinorToTenge(minor)}
      </dd>
    </div>
  );
}

/** Тон бейджа типа движения: приход — success, расход — danger, корректировка — warning. */
function typeTone(type: string): 'success' | 'danger' | 'warning' | 'neutral' {
  if (type === 'collection' || type === 'income') return 'success';
  if (type === 'expense' || type === 'refund_out') return 'danger';
  if (type === 'correction') return 'warning';
  return 'neutral';
}

/** Карточка одного движения ленты. */
function MovementRow({ m, onOpenDoc }: { m: CashDeskMovement; onOpenDoc: () => void }) {
  const negative = (m.deltaMinor ?? '').trim().startsWith('-');
  const isRefund = m.docType === 'cash_refund_request' && Boolean(m.docId);
  return (
    <li className="rounded-lg border bg-card p-3">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0 space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <Badge tone={typeTone(m.type)}>{cashDeskTypeLabel(m.type)}</Badge>
            <span className="text-xs text-muted-foreground">{formatDateTime(m.at)}</span>
          </div>
          <p className="text-sm text-muted-foreground">{movementSourceLabel(m)}</p>
          {m.reason && <p className="text-sm">{m.reason}</p>}
          {isRefund && (
            <Button variant="link" size="sm" className="h-auto p-0" onClick={onOpenDoc}>
              Открыть возврат
            </Button>
          )}
        </div>
        <span
          className={cn(
            'shrink-0 tabular-nums font-semibold',
            negative ? 'text-destructive' : 'text-success',
          )}
        >
          {formatMinorToTenge(m.deltaMinor)}
        </span>
      </div>
    </li>
  );
}

/**
 * A30 — «Касса компании» (Wave 14, ADR D55). Сверка + лента движений + три ручные операции.
 *
 * ⚠ Это НЕ A23 «Наличные у ТП»: здесь деньги КОМПАНИИ, одна касса на тенант.
 * Инкассация от ТП приходит сюда, наличный возврат клиенту её уменьшает.
 * Раздел admin-only — прочие роли получают 403 на всех пяти ручках.
 */
export function CashDeskPage() {
  const navigate = useNavigate();
  const role = getRole(useAuthStore((s) => s.user));
  const admin = isAdmin(role);

  const [type, setType] = useState<CashDeskMovementType | undefined>(undefined);
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [page, setPage] = useState(1);
  const [dialog, setDialog] = useState<DialogKind>(null);
  /* Вид операции держим отдельно от факта открытия: иначе на закрытии диалога
     заголовок успевает мигнуть «Забрать» → «Внести» на время анимации. */
  const [amountKind, setAmountKind] = useState<AmountKind>('income');

  function resetPageOn<T>(setter: (v: T) => void) {
    return (v: T) => {
      setter(v);
      setPage(1);
    };
  }

  const params: CashDeskMovementsParams = useMemo(() => {
    const p: CashDeskMovementsParams = { page, limit: LIMIT };
    if (type) p.type = type;
    // Границы дат — как есть, `YYYY-MM-DD`: `dateTo` включает весь указанный день (D59),
    // костыль `T23:59:59.999` не нужен. Запятую в дробной части бэкенд отвергает (422).
    if (dateFrom) p.dateFrom = dateFrom;
    if (dateTo) p.dateTo = dateTo;
    return p;
  }, [page, type, dateFrom, dateTo]);

  const recon = useCashDeskRecon(admin);
  const movements = useCashDeskMovements(params, admin);

  function resetFilters() {
    setType(undefined);
    setDateFrom('');
    setDateTo('');
    setPage(1);
  }

  /* ─── Гард доступа: раздел admin-only ─── */
  if (!admin) {
    return (
      <div className="space-y-4">
        <h1 className="text-xl font-semibold sm:text-2xl">Касса компании</h1>
        <EmptyState
          icon={ShieldAlert}
          title="Недостаточно прав"
          hint="Раздел «Касса компании» доступен только администратору."
        />
      </div>
    );
  }

  const balanceMinor = recon.data?.balanceMinor ?? '0';
  const hasMismatch = isNonZeroMinor(recon.data?.mismatch ?? '0');
  const rows = movements.data?.data ?? [];

  const filterControls = (
    <>
      <div className="space-y-1.5 md:w-56">
        <Label htmlFor="cd-flt-type" className="md:sr-only">
          Тип движения
        </Label>
        <Select
          value={type ?? ALL}
          onValueChange={(v) =>
            resetPageOn(setType)(v === ALL ? undefined : (v as CashDeskMovementType))
          }
        >
          <SelectTrigger id="cd-flt-type">
            <SelectValue placeholder="Тип движения" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={ALL}>Все движения</SelectItem>
            {CASH_DESK_TYPE_OPTIONS.map((o) => (
              <SelectItem key={o.value} value={o.value}>
                {o.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <div className="space-y-1.5 md:w-40">
        <Label htmlFor="cd-flt-from" className="md:sr-only">
          С даты
        </Label>
        <Input
          id="cd-flt-from"
          type="date"
          value={dateFrom}
          onChange={(e) => resetPageOn(setDateFrom)(e.target.value)}
        />
      </div>

      <div className="space-y-1.5 md:w-40">
        <Label htmlFor="cd-flt-to" className="md:sr-only">
          По дату
        </Label>
        <Input
          id="cd-flt-to"
          type="date"
          value={dateTo}
          onChange={(e) => resetPageOn(setDateTo)(e.target.value)}
        />
      </div>
    </>
  );

  return (
    <div className="space-y-4">
      {/* Шапка. Подзаголовок обязателен: A30 и A23 путать нельзя. */}
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="space-y-1">
          <h1 className="text-xl font-semibold sm:text-2xl">Касса компании</h1>
          <p className="text-sm text-muted-foreground">
            Деньги компании, одна касса на всю компанию. Наличные у конкретного ТП — в разделе
            «Наличные у ТП».
          </p>
        </div>
        {/* Выгрузка кассы фильтров НЕ понимает — файл всегда вся лента (бэкенд, 2026-08-07). */}
        <ExportButton report="cash_desk" label="Экспорт всей ленты" />
      </div>

      {/* Сверка */}
      {recon.isLoading ? (
        <TableSkeleton rows={6} cols={2} />
      ) : recon.isError ? (
        <ErrorState error={recon.error} onRetry={() => recon.refetch()} />
      ) : (
        <section className="rounded-lg border bg-card p-4">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="text-sm font-semibold text-muted-foreground">Баланс кассы</h2>
            <span className="text-2xl font-semibold tabular-nums">
              {formatMinorToTenge(balanceMinor)}
            </span>
          </div>

          <dl className="mt-3 divide-y border-t pt-1">
            <ReconRow label="Инкассация от ТП" minor={recon.data?.byType.collection ?? '0'} />
            <ReconRow label="Внесения" minor={recon.data?.byType.income ?? '0'} />
            <ReconRow label="Расходы" minor={recon.data?.byType.expense ?? '0'} />
            <ReconRow label="Возвраты клиентам" minor={recon.data?.byType.refundOut ?? '0'} />
            <ReconRow label="Ожидается" minor={recon.data?.expected ?? '0'} emphasis />
            <ReconRow label="Фактически" minor={recon.data?.actual ?? '0'} emphasis />
            <ReconRow
              label="Расхождение"
              minor={recon.data?.mismatch ?? '0'}
              emphasis
              warn={hasMismatch}
            />
          </dl>

          <p className="mt-2 text-xs text-muted-foreground">
            Корректировки в разрез по типам не выносятся — их вклад виден в строке «Ожидается».
          </p>

          {hasMismatch && (
            <p className="mt-2 text-sm text-warning">
              Баланс кассы разошёлся с суммой движений — проверьте операции и при необходимости
              выполните корректировку.
            </p>
          )}
        </section>
      )}

      {/* Действия (admin) */}
      <div className="flex flex-wrap gap-2">
        <Button
          variant="outline"
          size="sm"
          onClick={() => {
            setAmountKind('income');
            setDialog('amount');
          }}
        >
          <Plus />
          Внести
        </Button>
        <Button
          variant="outline"
          size="sm"
          onClick={() => {
            setAmountKind('expense');
            setDialog('amount');
          }}
        >
          <Minus />
          Забрать
        </Button>
        <Button variant="outline" size="sm" onClick={() => setDialog('correct')}>
          <SlidersHorizontal />
          Корректировка
        </Button>
      </div>

      {/* Лента движений */}
      <section className="space-y-3">
        <h2 className="text-sm font-semibold text-muted-foreground">Движения кассы</h2>

        <FilterBar onReset={resetFilters}>{filterControls}</FilterBar>

        {movements.isLoading ? (
          <TableSkeleton rows={6} cols={1} />
        ) : movements.isError ? (
          <ErrorState error={movements.error} onRetry={() => movements.refetch()} />
        ) : rows.length === 0 ? (
          <EmptyState
            icon={Wallet}
            title="Движений нет"
            hint={
              type || dateFrom || dateTo
                ? 'Измените фильтры — за выбранный период движений не было.'
                : 'Касса пополняется инкассацией от ТП и ручными внесениями.'
            }
          />
        ) : (
          <>
            <ul className="space-y-2" aria-busy={movements.isFetching}>
              {rows.map((m) => (
                <MovementRow
                  key={m.id}
                  m={m}
                  onOpenDoc={() => navigate('/cash-refund-requests')}
                />
              ))}
            </ul>
            <Pagination
              page={page}
              limit={LIMIT}
              hasNextPage={movements.data?.hasNextPage ?? false}
              onPrev={() => setPage((p) => Math.max(1, p - 1))}
              onNext={() => setPage((p) => p + 1)}
            />
            {/* Оговорка бэка: окно страницы считается от текущей вершины ленты. */}
            <p className="text-xs text-muted-foreground">
              При постраничном обходе новые движения сдвигают окно — чтобы зафиксировать выборку,
              задайте верхнюю границу «По дату».
            </p>
          </>
        )}
      </section>

      {/* Диалоги */}
      <AmountDialog
        open={dialog === 'amount'}
        onOpenChange={(v) => !v && setDialog(null)}
        kind={amountKind}
        balanceMinor={balanceMinor}
      />
      <CorrectDialog
        open={dialog === 'correct'}
        onOpenChange={(v) => !v && setDialog(null)}
        balanceMinor={balanceMinor}
      />
    </div>
  );
}
