import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { Wallet, AlertTriangle, Users, Gavel } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { TableSkeleton } from '@/components/feedback/TableSkeleton';
import { ErrorState } from '@/components/feedback/ErrorState';
import { formatMinorToTenge } from '@/lib/money';
import { cn } from '@/lib/cn';
import { AgingChart } from '@/features/dashboard/widgets/AgingChart';
import { ExportButton } from '@/features/exports/ExportButton';
import { useReceivablesSummary } from './queries';

/**
 * KPI-карточка сводки: заголовок + иконка и крупное значение.
 * Не кликабельна (в отличие от дашбордного WidgetCard) — это статичная сводка.
 * `accent` подсвечивает значение токеном `text-warning` (например, «Просрочено»).
 */
function SummaryCard({
  title,
  icon: Icon,
  value,
  accent = false,
}: {
  title: string;
  icon: LucideIcon;
  value: ReactNode;
  accent?: boolean;
}) {
  return (
    <div className="flex min-h-[7.5rem] flex-col gap-2 rounded-lg border bg-card p-4">
      <span className="flex items-center gap-2 text-sm font-medium text-muted-foreground">
        <Icon
          className={cn('size-4 shrink-0', accent ? 'text-warning' : 'text-muted-foreground')}
          aria-hidden="true"
        />
        {title}
      </span>
      <div
        className={cn(
          'text-2xl font-semibold tabular-nums',
          accent ? 'text-warning' : 'text-foreground',
        )}
      >
        {value}
      </div>
    </div>
  );
}

/**
 * A17 — «Сводка дебиторки». KPI-карточки (всего/просрочено/должников/к взысканию),
 * aging-распределение по срокам и переход к реестру должников.
 * Все суммы — minor-строки, форматируются только через formatMinorToTenge.
 */
export function ReceivablesSummaryPage() {
  const { data, isLoading, isError, error, refetch } = useReceivablesSummary();

  return (
    <div className="space-y-4">
      {/* Шапка раздела + CTA к реестру должников */}
      <div className="flex flex-wrap items-center gap-2">
        <div className="min-w-0 flex-1">
          <h1 className="text-xl font-semibold sm:text-2xl">Сводка дебиторки</h1>
        </div>
        <ExportButton report="receivables_summary" />
        <Button asChild>
          <Link to="/receivables/debtors">
            <Users />
            Все должники
          </Link>
        </Button>
      </div>

      {isLoading ? (
        <TableSkeleton rows={4} cols={2} />
      ) : isError || !data ? (
        <ErrorState error={error} onRetry={() => refetch()} />
      ) : (
        <>
          {/* KPI-сетка: 1 → 2 → 4 колонки */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <SummaryCard
              title="Всего дебиторки"
              icon={Wallet}
              value={formatMinorToTenge(data.totalMinor)}
            />
            <SummaryCard
              title="Просрочено"
              icon={AlertTriangle}
              value={formatMinorToTenge(data.overdueMinor)}
              accent
            />
            <SummaryCard title="Должников" icon={Users} value={data.debtors} />
            <SummaryCard
              title="К взысканию"
              icon={Gavel}
              value={formatMinorToTenge(data.toCollectMinor)}
            />
          </div>

          {/* Aging-распределение дебиторки по срокам */}
          <AgingChart aging={data.aging} />
        </>
      )}
    </div>
  );
}
