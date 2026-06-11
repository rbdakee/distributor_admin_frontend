import { useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Banknote, Pencil, ShieldAlert } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { TableSkeleton } from '@/components/feedback/TableSkeleton';
import { ErrorState } from '@/components/feedback/ErrorState';
import { EmptyState } from '@/components/feedback/EmptyState';
import { formatMinorToTenge } from '@/lib/money';
import { getRole, isAdmin } from '@/lib/scope';
import { cn } from '@/lib/cn';
import { useAuthStore } from '@/features/auth/store';
import { useCashReconciliation, useSalesRepsLookup } from './queries';
import { buildRepNameMap, isNonZeroMinor } from './lib';
import { DepositDialog } from './dialogs/DepositDialog';
import { CorrectDialog } from './dialogs/CorrectDialog';

/** Строка сверки «метка: сумма». `warn` — подсветка расхождения. */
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

/** A23 — сверка наличных ТП. ADMIN-ONLY. Формула payment_in − refund_out − deposit = cash. */
export function CashDetailPage() {
  const navigate = useNavigate();
  const { repId } = useParams<{ repId: string }>();
  const role = getRole(useAuthStore((s) => s.user));
  const admin = isAdmin(role);

  const { data, isLoading, isError, error, refetch } = useCashReconciliation(admin ? repId : undefined);

  const reps = useSalesRepsLookup(admin);
  // TODO(P2): replace with backend-embedded salesRep.fullName.
  const repNames = useMemo(() => buildRepNameMap(reps.data?.data), [reps.data]);

  const [depositOpen, setDepositOpen] = useState(false);
  const [correctOpen, setCorrectOpen] = useState(false);

  /* ─── Гард доступа ─── */
  if (!admin) {
    return (
      <div className="space-y-4">
        <div className="flex items-center gap-2">
          <Button variant="ghost" size="icon" onClick={() => navigate(-1)} aria-label="Назад">
            <ArrowLeft />
          </Button>
          <h1 className="text-xl font-semibold sm:text-2xl">Наличные у ТП</h1>
        </div>
        <EmptyState
          icon={ShieldAlert}
          title="Недостаточно прав"
          hint="Раздел «Наличные у ТП» доступен только администратору."
        />
      </div>
    );
  }

  if (isLoading) return <TableSkeleton rows={6} cols={2} />;
  if (isError || !data) return <ErrorState error={error} onRetry={() => refetch()} />;

  const recon = data;
  const repLabel = repNames[recon.salesRepId] ?? recon.salesRepId;
  const hasMismatch = isNonZeroMinor(recon.mismatch);

  return (
    <div className="space-y-4">
      {/* Шапка */}
      <div className="flex flex-wrap items-center gap-2">
        <Button variant="ghost" size="icon" onClick={() => navigate(-1)} aria-label="Назад">
          <ArrowLeft />
        </Button>
        <h1 className="min-w-0 flex-1 truncate text-xl font-semibold sm:text-2xl">{repLabel}</h1>
      </div>

      {/* Действия (admin) */}
      <div className="flex flex-wrap gap-2">
        <Button variant="outline" size="sm" onClick={() => setDepositOpen(true)}>
          <Banknote />
          Инкассация (сдать наличные)
        </Button>
        <Button variant="outline" size="sm" onClick={() => setCorrectOpen(true)}>
          <Pencil />
          Корректировка
        </Button>
      </div>

      {/* Сверка */}
      <section className="rounded-lg border bg-card p-4">
        <h2 className="mb-1 text-sm font-semibold text-muted-foreground">Сверка наличных</h2>
        <p className="mb-2 text-xs text-muted-foreground">
          Платежи − Возвраты − Инкассация = Ожидаемый остаток
        </p>
        <dl className="divide-y">
          <ReconRow label="Принято платежей" minor={recon.paymentIn} />
          <ReconRow label="Выдано возвратов" minor={recon.refundOut} />
          <ReconRow label="Сдано (инкассация)" minor={recon.deposited} />
          <ReconRow label="Ожидаемый остаток" minor={recon.expected} emphasis />
          <ReconRow label="Фактический остаток" minor={recon.actual} emphasis />
          <ReconRow label="Расхождение" minor={recon.mismatch} emphasis warn={hasMismatch} />
        </dl>
        {hasMismatch && (
          <p className="mt-2 text-sm text-warning">
            Обнаружено расхождение — проверьте операции и при необходимости выполните корректировку.
          </p>
        )}
      </section>

      {/* Диалоги */}
      <DepositDialog
        open={depositOpen}
        onOpenChange={setDepositOpen}
        repId={recon.salesRepId}
        cashMinor={recon.actual}
      />
      <CorrectDialog open={correctOpen} onOpenChange={setCorrectOpen} repId={recon.salesRepId} />
    </div>
  );
}
