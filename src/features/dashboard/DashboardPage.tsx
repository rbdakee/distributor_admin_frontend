import { useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { format } from 'date-fns';
import { ru } from 'date-fns/locale';
import {
  Footprints,
  ShoppingCart,
  Undo2,
  Coins,
  RefreshCw,
  PackageCheck,
  Wallet,
  Banknote,
  Truck,
  Trophy,
  GraduationCap,
  Landmark,
} from 'lucide-react';
import { ErrorState } from '@/components/feedback/ErrorState';
import { Skeleton } from '@/components/ui/skeleton';
import { Badge } from '@/components/ui/badge';
import { formatMinorToTenge } from '@/lib/money';
import { formatDate } from '@/lib/date';
import { getRole, isAdmin, isWarehouse } from '@/lib/scope';
import { useAuthStore } from '@/features/auth/store';
import { useDashboard } from './queries';
import { WidgetCard } from './widgets/WidgetCard';
import { AgingChart } from './widgets/AgingChart';

/** Сегодняшняя дата в ISO `yyyy-MM-dd` (для запроса и заголовка). */
function todayIso(): string {
  return format(new Date(), 'yyyy-MM-dd');
}

/** Средняя длительность визита: секунды → «Xм Yс» / «Xм» / «Yс». */
function formatDuration(totalSec: number): string {
  if (!totalSec || totalSec < 0) return '0с';
  const m = Math.floor(totalSec / 60);
  const s = totalSec % 60;
  if (m === 0) return `${s}с`;
  if (s === 0) return `${m}м`;
  return `${m}м ${s}с`;
}

/** Сетка карточек-скелетонов на время загрузки. */
function DashboardSkeleton() {
  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
      {Array.from({ length: 8 }).map((_, i) => (
        <div key={i} className="min-h-[7.5rem] space-y-3 rounded-lg border bg-card p-4">
          <Skeleton className="h-4 w-2/5" />
          <Skeleton className="h-7 w-3/5" />
          <Skeleton className="h-3 w-4/5" />
        </div>
      ))}
    </div>
  );
}

/**
 * A2 — «Дашборд дня». Сетка виджет-карточек (адаптив 1→2→4) + aging-график.
 * Каждый виджет кликабелен и ведёт в свой раздел. Дашборд виден всем 3 ролям;
 * скоуп виджетов сужает бэкенд — здесь жёстких role-гардов нет (на моках — всё).
 */
export function DashboardPage() {
  const navigate = useNavigate();
  const date = useMemo(() => todayIso(), []);
  const role = getRole(useAuthStore((s) => s.user));
  const admin = isAdmin(role);
  const warehouse = isWarehouse(role);
  const { data, isLoading, isError, error, refetch } = useDashboard(date);

  return (
    <div className="space-y-4">
      <div className="space-y-1">
        <h1 className="text-xl font-semibold sm:text-2xl">Дашборд дня</h1>
        <p className="text-sm capitalize text-muted-foreground">
          {data
            ? format(new Date(data.date), 'd MMMM yyyy, EEEE', { locale: ru })
            : formatDate(date)}
        </p>
      </div>

      {isLoading ? (
        <DashboardSkeleton />
      ) : isError ? (
        <ErrorState error={error} onRetry={() => refetch()} />
      ) : data ? (
        <>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {/* Визиты */}
            <WidgetCard
              title="Визиты"
              icon={Footprints}
              value={`${data.visits.actual} / ${data.visits.planned}`}
              hint={
                <span>
                  Фото {data.visits.withPhotoPct}% · ср. {formatDuration(data.visits.avgDurationSec)}{' '}
                  · активных ТП {data.visits.activeReps}
                </span>
              }
              onClick={() => navigate('/visits')}
            />

            {/* Продажи */}
            <WidgetCard
              title="Продажи"
              icon={ShoppingCart}
              value={formatMinorToTenge(data.sales.amountMinor)}
              hint={`${data.sales.units} шт.`}
              onClick={() => navigate('/documents')}
            />

            {/* Возвраты */}
            <WidgetCard
              title="Возвраты"
              icon={Undo2}
              value={formatMinorToTenge(data.returns.amountMinor)}
              hint={`${data.returns.units} шт.`}
              onClick={() => navigate('/documents')}
            />

            {/* Собрано наличных */}
            <WidgetCard
              title="Собрано наличных"
              icon={Coins}
              value={formatMinorToTenge(data.cashCollectedMinor)}
              hint="за сегодня"
              onClick={() => navigate('/cash')}
            />

            {/* Синхронизация */}
            <WidgetCard
              title="Синхронизация"
              icon={RefreshCw}
              value={data.sync.queued}
              hint={
                data.sync.errors > 0
                  ? `в очереди · ошибок ${data.sync.errors}`
                  : 'в очереди · ошибок нет'
              }
              alert={data.sync.errors > 0}
              onClick={() => navigate('/sync')}
            />

            {/* Заказы, ждущие выгрузки ТП (склад клиенту не отгружает — решение 2026-08-08).
                Роли «Склад» бэкенд отдаёт здесь всегда 0 (показатель не про её работу),
                и ленты документов у неё нет — поэтому плитка для неё некликабельна. */}
            <WidgetCard
              title="Ждут выгрузки ТП"
              icon={PackageCheck}
              value={
                <span className="inline-flex items-center gap-2">
                  {data.ordersToShip}
                  {data.ordersToShip > 0 && (
                    <Badge tone="info" className="text-xs">
                      ждут
                    </Badge>
                  )}
                </span>
              }
              hint="новые заказы"
              onClick={warehouse ? undefined : () => navigate('/documents?docType=order')}
            />

            {/* Дебиторка */}
            <WidgetCard
              title="Дебиторка"
              icon={Wallet}
              value={formatMinorToTenge(data.receivables.totalMinor)}
              hint={
                <span>
                  Просрочено{' '}
                  <span
                    className={
                      Number(BigInt(data.receivables.overdueMinor || '0')) > 0
                        ? 'font-medium text-destructive'
                        : undefined
                    }
                  >
                    {formatMinorToTenge(data.receivables.overdueMinor)}
                  </span>{' '}
                  · должников {data.receivables.debtors}
                </span>
              }
              onClick={() => navigate('/receivables')}
            />

            {/* Наличные у ТП к сдаче */}
            <WidgetCard
              title="Наличные у ТП"
              icon={Banknote}
              value={formatMinorToTenge(data.cashAtReps.totalMinor)}
              hint={
                <span>
                  не сдали {data.cashAtReps.notDepositedReps} ТП
                  {data.cashAtReps.reconMismatches > 0 && (
                    <span className="font-medium text-destructive">
                      {' '}
                      · расхождений {data.cashAtReps.reconMismatches}
                    </span>
                  )}
                </span>
              }
              alert={data.cashAtReps.reconMismatches > 0}
              onClick={() => navigate('/cash')}
            />

            {/* Товар у ТП */}
            <WidgetCard
              title="Товар у ТП"
              icon={Truck}
              value={formatMinorToTenge(data.vanGoods.totalMinor)}
              hint={
                <span>
                  К возврату {formatMinorToTenge(data.vanGoods.toReturnMinor)}
                  {data.vanGoods.reconMismatches > 0 && (
                    <span className="font-medium text-destructive">
                      {' '}
                      · расхождений {data.vanGoods.reconMismatches}
                    </span>
                  )}
                </span>
              }
              alert={data.vanGoods.reconMismatches > 0}
              onClick={() => navigate('/van-inventory')}
            />

            {/* Касса компании (A30) — только admin: у прочих ролей бэкенд обнуляет поле,
                и «0 ₸» читалось бы как «касса пуста». Пока поля нет — виджет не рисуем. */}
            {admin && data.cashDesk && (
              <WidgetCard
                title="Касса компании"
                icon={Landmark}
                value={formatMinorToTenge(data.cashDesk.balanceMinor)}
                hint={
                  <span>
                    {/* Крупно — наличные; безнал (Wave 19) второй цифрой рядом. */}
                    Безнал {formatMinorToTenge(data.cashDesk.noncashBalanceMinor ?? '0')}
                    {data.cashDesk.reconMismatch && (
                      <span className="font-medium text-destructive">
                        {' '}
                        · расхождение в сверке
                      </span>
                    )}
                  </span>
                }
                alert={data.cashDesk.reconMismatch}
                onClick={() => navigate('/cash-desk')}
              />
            )}

            {/* Лидер дня */}
            <WidgetCard
              title="Лидер дня"
              icon={Trophy}
              value={
                <span className="text-lg font-semibold">
                  {data.leaderOfDay?.fullName ?? '—'}
                </span>
              }
              hint={data.leaderOfDay ? `продажи ${formatMinorToTenge(data.leaderOfDay.salesMinor)}` : '—'}
              onClick={() => navigate('/employees')}
            />

            {/* Не прошли обучение */}
            <WidgetCard
              title="Не прошли обучение"
              icon={GraduationCap}
              value={data.trainingNotPassed ?? '—'}
              hint="сотрудников"
              alert={(data.trainingNotPassed ?? 0) > 0}
              onClick={() => navigate('/employees')}
            />
          </div>

          {/* Aging-распределение дебиторки */}
          <AgingChart aging={data.receivables.aging} />
        </>
      ) : null}
    </div>
  );
}
