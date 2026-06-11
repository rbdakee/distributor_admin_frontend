import { useParams, useNavigate } from 'react-router-dom';
import { ArrowLeft, Banknote, GraduationCap, MapPin, Package, UserX } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { TableSkeleton } from '@/components/feedback/TableSkeleton';
import { ErrorState } from '@/components/feedback/ErrorState';
import { EmptyState } from '@/components/feedback/EmptyState';
import {
  UserStatusBadge,
  TrainingStatusBadge,
  PointStatusBadge,
} from '@/components/status/badges';
import { formatMinorToTenge } from '@/lib/money';
import { parseApiError } from '@/lib/errors';
import { cn } from '@/lib/cn';
import type {
  EmployeeAssignment,
  EmployeeCard,
  EmployeeStats,
  TrainingBlock,
} from '@/api/employees.api';
import { useEmployee } from './queries';
import { formatDurationSec, formatScore, isPositiveMinor } from './lib';

/** Строка «метка: значение» (как в CashDetailPage). `warn` — акцент-подсветка. */
function StatRow({
  label,
  value,
  warn,
  emphasis,
}: {
  label: string;
  value: string;
  warn?: boolean;
  emphasis?: boolean;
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
        {value}
      </dd>
    </div>
  );
}

/** Карточка-секция с заголовком. */
function Section({
  title,
  icon: Icon,
  children,
  className,
}: {
  title: string;
  icon?: typeof MapPin;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <section className={cn('rounded-lg border bg-card p-4', className)}>
      <h2 className="mb-3 flex items-center gap-2 text-sm font-semibold text-muted-foreground">
        {Icon && <Icon className="size-4" aria-hidden="true" />}
        {title}
      </h2>
      {children}
    </section>
  );
}

/** Блок «Закрепления»: супервайзер + список точек. */
function AssignmentsSection({ card }: { card: EmployeeCard }) {
  return (
    <Section title="Закрепления" icon={MapPin}>
      <dl className="mb-3 divide-y">
        <StatRow label="Супервайзер" value={card.supervisorName || '—'} />
        <StatRow label="Точек закреплено" value={String(card.pointsCount)} />
      </dl>
      {card.assignments.length === 0 ? (
        <p className="text-sm text-muted-foreground">Нет закреплённых точек.</p>
      ) : (
        <ul className="space-y-2">
          {card.assignments.map((a: EmployeeAssignment) => (
            <li
              key={a.id}
              className="flex flex-wrap items-center justify-between gap-2 rounded-md border bg-background p-2"
            >
              <div className="min-w-0">
                <div className="truncate text-sm font-medium">{a.name}</div>
                <div className="truncate text-xs text-muted-foreground">{a.region}</div>
              </div>
              <div className="flex items-center gap-2">
                {a.hasDebt && (
                  <span className="text-xs font-medium text-destructive">Долг</span>
                )}
                <PointStatusBadge status={a.status} />
              </div>
            </li>
          ))}
        </ul>
      )}
    </Section>
  );
}

/** Блок «Статистика»: визиты/фото/длительность/деньги. */
function StatsSection({ stats }: { stats: EmployeeStats }) {
  const overdueWarn = isPositiveMinor(stats.overdueMinor);
  const visits =
    stats.visitsPlanned != null
      ? `${stats.visitsActual} / ${stats.visitsPlanned}`
      : String(stats.visitsActual);
  return (
    <Section title="Статистика" icon={MapPin}>
      <dl className="divide-y">
        <StatRow label="Визиты (факт / план)" value={visits} />
        <StatRow label="Визиты с фото" value={`${stats.withPhotoPct}%`} />
        <StatRow label="Средняя длительность" value={formatDurationSec(stats.avgDurationSec)} />
        <StatRow label="Продажи" value={formatMinorToTenge(stats.salesMinor)} emphasis />
        {stats.collectedMinor != null && (
          <StatRow label="Собрано" value={formatMinorToTenge(stats.collectedMinor)} />
        )}
        <StatRow
          label="Просрочка"
          value={formatMinorToTenge(stats.overdueMinor)}
          warn={overdueWarn}
        />
      </dl>
    </Section>
  );
}

/** Блок «Обучение»: общий статус + блоки с баллами. */
function TrainingSection({ card }: { card: EmployeeCard }) {
  const blocks = card.training.blocks ?? [];
  return (
    <Section title="Обучение" icon={GraduationCap}>
      <div className="mb-3">
        <TrainingStatusBadge status={card.training.status} />
      </div>
      {blocks.length === 0 ? (
        <p className="text-sm text-muted-foreground">Нет данных по блокам обучения.</p>
      ) : (
        <ul className="space-y-2">
          {blocks.map((b: TrainingBlock) => (
            <li
              key={b.name}
              className="flex flex-wrap items-center justify-between gap-2 rounded-md border bg-background p-2"
            >
              <span className="min-w-0 truncate text-sm">{b.name}</span>
              <div className="flex items-center gap-3">
                <span className="tabular-nums text-xs text-muted-foreground">
                  {formatScore(b.score)}
                </span>
                <TrainingStatusBadge status={b.status} />
              </div>
            </li>
          ))}
        </ul>
      )}
    </Section>
  );
}

/**
 * Блоки «Текущий товар у ТП» и «Текущие наличные».
 * Значения берём ИЗ ответа /employees/:id (currentVan/currentCash).
 * TODO(Wave3): wire live /van-inventory/:repId & /cash/:repId when employee ids align with live reps
 */
function VanCashSection({ card }: { card: EmployeeCard }) {
  const toReturnWarn = isPositiveMinor(card.currentVan.toReturnMinor);
  const toDepositWarn = isPositiveMinor(card.currentCash.toDepositMinor);
  return (
    <>
      <Section title="Текущий товар у ТП" icon={Package}>
        <dl className="divide-y">
          <StatRow label="Всего на руках" value={formatMinorToTenge(card.currentVan.totalMinor)} />
          <StatRow
            label="К возврату"
            value={formatMinorToTenge(card.currentVan.toReturnMinor)}
            warn={toReturnWarn}
          />
        </dl>
      </Section>
      <Section title="Текущие наличные" icon={Banknote}>
        <dl className="divide-y">
          <StatRow label="Наличность" value={formatMinorToTenge(card.currentCash.cashMinor)} />
          <StatRow
            label="К сдаче"
            value={formatMinorToTenge(card.currentCash.toDepositMinor)}
            warn={toDepositWarn}
          />
        </dl>
      </Section>
    </>
  );
}

/**
 * A12 — Карточка сотрудника. Доступна admin + supervisor (скоуп сужает бэкенд).
 * Секции: закрепления, статистика, обучение, текущий товар/наличные. 404 → «не найден».
 */
export function EmployeeDetailPage() {
  const navigate = useNavigate();
  const { id } = useParams<{ id: string }>();
  const { data, isLoading, isError, error, refetch } = useEmployee(id);

  /* ─── Шапка с кнопкой «назад» (общая для всех состояний) ─── */
  const header = (title: string, status?: EmployeeCard['status']) => (
    <div className="flex flex-wrap items-center gap-2">
      <Button variant="ghost" size="icon" onClick={() => navigate(-1)} aria-label="Назад">
        <ArrowLeft />
      </Button>
      <h1 className="min-w-0 flex-1 truncate text-xl font-semibold sm:text-2xl">{title}</h1>
      {status && <UserStatusBadge status={status} />}
    </div>
  );

  if (isLoading) {
    return (
      <div className="space-y-4">
        {header('Сотрудник')}
        <TableSkeleton rows={6} cols={2} />
      </div>
    );
  }

  if (isError || !data) {
    const apiError = parseApiError(error);
    const notFound = apiError.status === 404 || apiError.code === 'EMPLOYEE_NOT_FOUND';
    return (
      <div className="space-y-4">
        {header('Сотрудник')}
        {notFound ? (
          <EmptyState
            icon={UserX}
            title="Сотрудник не найден"
            hint="Возможно, запись была удалена или ссылка неверна."
          />
        ) : (
          <ErrorState error={error} onRetry={() => refetch()} />
        )}
      </div>
    );
  }

  const card = data;

  return (
    <div className="space-y-4">
      {header(card.fullName, card.status)}

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <AssignmentsSection card={card} />
        <StatsSection stats={card.stats} />
        <TrainingSection card={card} />
        <div className="space-y-4">
          <VanCashSection card={card} />
        </div>
      </div>
    </div>
  );
}
