import { useState, type ReactNode } from 'react';
import { Link, useParams } from 'react-router-dom';
import { toast } from 'sonner';
import { AlertTriangle, ArrowLeft, Wallet } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { TableSkeleton } from '@/components/feedback/TableSkeleton';
import { ErrorState } from '@/components/feedback/ErrorState';
import { formatMinorToTenge } from '@/lib/money';
import { parseApiError, toastApiError } from '@/lib/errors';
import { getRole, isAdmin } from '@/lib/scope';
import { cn } from '@/lib/cn';
import { useAuthStore } from '@/features/auth/store';
import { AdjustDialog } from './AdjustDialog';
import { usePointReceivable, useAdjustReceivable } from './queries';

/**
 * Строка движения сверки: метка + сумма (₸) со знаком направления.
 * `sign`: '+' — увеличивает долг (продажи/поставки), '−' — уменьшает (возвраты/оплаты).
 */
function MovementRow({
  label,
  minor,
  sign,
}: {
  label: string;
  minor: string;
  sign: '+' | '−';
}) {
  const reduces = sign === '−';
  return (
    <div className="flex items-center justify-between gap-4 py-2">
      <dt className="text-sm text-muted-foreground">{label}</dt>
      <dd
        className={cn(
          'text-sm font-medium tabular-nums',
          reduces ? 'text-muted-foreground' : 'text-foreground',
        )}
      >
        {sign} {formatMinorToTenge(minor)}
      </dd>
    </div>
  );
}

/** Итоговая строка (expected/actual/mismatch) — крупнее, с разделителем. */
function TotalRow({
  label,
  minor,
  emphasis,
}: {
  label: ReactNode;
  minor: string;
  emphasis?: boolean;
}) {
  return (
    <div className="flex items-center justify-between gap-4 py-2">
      <dt className={cn('text-sm', emphasis ? 'font-semibold' : 'text-muted-foreground')}>
        {label}
      </dt>
      <dd
        className={cn(
          'tabular-nums',
          emphasis ? 'text-base font-semibold' : 'text-sm font-medium',
        )}
      >
        {formatMinorToTenge(minor)}
      </dd>
    </div>
  );
}

/** A19 — Дебиторка точки: сверка движений + корректировка долга (admin). */
export function PointReceivablesPage() {
  const { id } = useParams<{ id: string }>();
  const role = getRole(useAuthStore((s) => s.user));
  const canAdjust = isAdmin(role);

  const recon = usePointReceivable(id);
  const adjust = useAdjustReceivable(id ?? '');

  const [open, setOpen] = useState(false);
  const [reasonError, setReasonError] = useState<string | undefined>();

  // Имя точки — из вложенного point (бэкенд §6); фолбэк — «Точка».
  const pointName = recon.data?.point?.name ?? 'Точка';

  function handleConfirm(amountMinor: string, reason: string) {
    setReasonError(undefined);
    void (async () => {
      try {
        await adjust.mutateAsync({ amountMinor, reason });
        toast.success('Долг скорректирован');
        setOpen(false);
      } catch (err) {
        const apiErr = parseApiError(err);
        // REASON_REQUIRED → показываем на поле «Основание» (бэкенд: errors.reason).
        if (apiErr.code === 'REASON_REQUIRED') {
          setReasonError('Укажите основание');
          return;
        }
        // Баланс-ошибки (RECEIVABLE_BELOW_ZERO/OVER_CREDIT_LIMIT) теперь приходят без
        // errors-карты (бэкенд §1) — маршрутизируем по code в тост.
        toastApiError(err);
      }
    })();
  }

  if (recon.isLoading) return <TableSkeleton rows={6} cols={2} />;
  if (recon.isError || !recon.data) {
    return <ErrorState error={recon.error} onRetry={() => recon.refetch()} />;
  }

  const r = recon.data;

  return (
    <div className="space-y-4">
      {/* Шапка с возвратом к карточке точки */}
      <div className="flex flex-wrap items-center gap-2">
        <Button variant="ghost" size="icon" asChild aria-label="К карточке точки">
          <Link to={`/points/${id}`}>
            <ArrowLeft />
          </Link>
        </Button>
        <div className="min-w-0 flex-1">
          <h1 className="truncate text-xl font-semibold sm:text-2xl">{pointName}</h1>
          <p className="text-sm text-muted-foreground">Сверка дебиторки</p>
        </div>
        {canAdjust && (
          <Button onClick={() => setOpen(true)}>
            <Wallet />
            Скорректировать долг
          </Button>
        )}
      </div>

      {/* Баннер расхождения */}
      {r.hasMismatch && (
        <div
          className="flex items-start gap-3 rounded-lg border border-destructive/40 bg-destructive/10 p-4 text-destructive"
          role="alert"
        >
          <AlertTriangle className="mt-0.5 size-5 shrink-0" aria-hidden="true" />
          <div className="space-y-0.5">
            <p className="text-sm font-semibold">Расхождение сверки</p>
            <p className="text-sm">
              Ожидаемый долг и фактический баланс не совпадают на{' '}
              <span className="font-medium tabular-nums">{formatMinorToTenge(r.mismatch)}</span>.
            </p>
          </div>
        </div>
      )}

      {/* Карта сверки */}
      <section className="rounded-lg border bg-card p-4">
        <h2 className="mb-2 text-sm font-semibold text-muted-foreground">Движения</h2>
        <dl className="divide-y">
          <MovementRow label="Продажи" minor={r.sale} sign="+" />
          <MovementRow label="Поставки по заказам" minor={r.deliveredOrder} sign="+" />
          <MovementRow label="Возвраты" minor={r.returned} sign="−" />
          <MovementRow label="Оплаты" minor={r.payment} sign="−" />
        </dl>

        <div className="mt-2 border-t pt-2">
          <dl className="divide-y">
            <TotalRow label="Ожидаемый долг" minor={r.expected} />
            <TotalRow label="Фактический долг" minor={r.actual} emphasis />
            <TotalRow
              label={
                <span className={r.hasMismatch ? 'text-destructive' : undefined}>Расхождение</span>
              }
              minor={r.mismatch}
            />
          </dl>
        </div>
      </section>

      {canAdjust && (
        <AdjustDialog
          open={open}
          onOpenChange={(v) => {
            if (!v) setReasonError(undefined);
            setOpen(v);
          }}
          loading={adjust.isPending}
          reasonError={reasonError}
          onConfirm={handleConfirm}
        />
      )}
    </div>
  );
}
