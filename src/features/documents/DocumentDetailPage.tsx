import { useState, type ReactNode } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { toast } from 'sonner';
import {
  ArrowLeft,
  CreditCard,
  FileText,
  History,
  Image as ImageIcon,
  PenLine,
  Pencil,
  PackageCheck,
  RefreshCw,
  ShoppingCart,
  type LucideIcon,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Table, TBody, Td, Th, THead, Tr } from '@/components/ui/table';
import { ConfirmDialog } from '@/components/feedback/ConfirmDialog';
import { TableSkeleton } from '@/components/feedback/TableSkeleton';
import { ErrorState } from '@/components/feedback/ErrorState';
import { EmptyState } from '@/components/feedback/EmptyState';
import { DocTypeBadge, OrderStatusBadge, SyncStatusBadge } from '@/components/status/badges';
import type { DocumentDetail } from '@/api/documents.api';
import { formatMinorToTenge } from '@/lib/money';
import { formatDateTime } from '@/lib/date';
import { parseApiError, toastApiError } from '@/lib/errors';
import { getRole, isAdmin, isWarehouse } from '@/lib/scope';
import { useAuthStore } from '@/features/auth/store';
import { useDocument, useCorrectDocument, useResendDocument } from './queries';
import { ProcessOrderDialog } from './ProcessOrderDialog';

/** Карточка-секция карточки документа. */
function Section({
  title,
  icon: Icon,
  children,
}: {
  title: string;
  icon: LucideIcon;
  children: ReactNode;
}) {
  return (
    <section className="rounded-lg border bg-card p-4">
      <h2 className="mb-3 flex items-center gap-2 text-sm font-semibold text-muted-foreground">
        <Icon className="size-4" aria-hidden="true" />
        {title}
      </h2>
      {children}
    </section>
  );
}

/** A14 — Карточка документа: позиции/суммы, оплата, подпись, фото, история, действия. */
export function DocumentDetailPage() {
  const navigate = useNavigate();
  const { id } = useParams<{ id: string }>();
  const role = getRole(useAuthStore((s) => s.user));

  const { data, isLoading, isError, error, refetch } = useDocument(id);
  const correct = useCorrectDocument();
  const resend = useResendDocument();

  const [correcting, setCorrecting] = useState(false);
  const [processing, setProcessing] = useState(false);

  if (isLoading) return <TableSkeleton rows={6} cols={2} />;

  if (isError || !data) {
    const apiErr = parseApiError(error);
    if (apiErr.status === 404 || apiErr.code === 'DOCUMENT_NOT_FOUND') {
      return (
        <div className="space-y-4">
          <Button variant="ghost" size="icon" onClick={() => navigate(-1)} aria-label="Назад">
            <ArrowLeft />
          </Button>
          <EmptyState
            icon={FileText}
            title="Документ не найден"
            hint="Возможно, документ удалён или ссылка устарела."
          />
        </div>
      );
    }
    return <ErrorState error={error} onRetry={() => refetch()} />;
  }

  const doc: DocumentDetail = data;
  const isOrder = doc.docType === 'order';
  const canProcessOrder = isOrder && doc.orderStatus === 'new' && (isAdmin(role) || role !== null);
  const canCorrect = isAdmin(role);
  const canResend =
    (isAdmin(role) || isWarehouse(role)) &&
    (doc.syncStatus === 'error' || doc.syncStatus === 'offline');
  const busy = correct.isPending || resend.isPending;

  async function handleCorrect(reason?: string) {
    try {
      await correct.mutateAsync({ id: doc.id, dto: { reason: reason ?? '' } });
      toast.success('Документ скорректирован');
      setCorrecting(false);
    } catch (err) {
      toastApiError(err);
    }
  }

  async function handleResend() {
    try {
      await resend.mutateAsync({ id: doc.id });
      toast.success('Повторная отправка запущена');
    } catch (err) {
      toastApiError(err);
    }
  }

  return (
    <div className="space-y-4">
      {/* Шапка */}
      <div className="flex flex-wrap items-center gap-2">
        <Button variant="ghost" size="icon" onClick={() => navigate(-1)} aria-label="Назад">
          <ArrowLeft />
        </Button>
        <h1 className="min-w-0 flex-1 truncate text-xl font-semibold sm:text-2xl">
          {doc.point.name}
        </h1>
        <DocTypeBadge value={doc.docType} />
        <SyncStatusBadge status={doc.syncStatus} />
        {doc.orderStatus && <OrderStatusBadge status={doc.orderStatus} />}
      </div>
      <p className="text-sm text-muted-foreground">
        {doc.salesRep.fullName} · {formatDateTime(doc.createdAt)}
      </p>

      {/* Действия */}
      {(canProcessOrder || canCorrect || canResend) && (
        <div className="flex flex-wrap gap-2">
          {canProcessOrder && (
            <Button size="sm" onClick={() => setProcessing(true)}>
              <PackageCheck />
              Обработать заказ
            </Button>
          )}
          {canResend && (
            <Button variant="outline" size="sm" onClick={() => void handleResend()} disabled={busy}>
              <RefreshCw />
              Повторить отправку
            </Button>
          )}
          {canCorrect && (
            <Button variant="outline" size="sm" onClick={() => setCorrecting(true)} disabled={busy}>
              <Pencil />
              Скорректировать
            </Button>
          )}
        </div>
      )}

      {/* Позиции */}
      <Section title="Позиции" icon={ShoppingCart}>
        {doc.items.length === 0 ? (
          <p className="text-sm text-muted-foreground">Позиций нет (документ без товарных строк).</p>
        ) : (
          <>
            <div className="overflow-x-auto">
              <Table>
                <THead>
                  <Tr className="hover:bg-transparent">
                    <Th>Товар</Th>
                    <Th>Кол-во</Th>
                    {isOrder && <Th>Отгружено</Th>}
                    <Th>Цена</Th>
                    <Th>Сумма</Th>
                  </Tr>
                </THead>
                <TBody>
                  {doc.items.map((it) => (
                    <Tr key={it.productId} className="hover:bg-transparent">
                      <Td className="font-medium">{it.name}</Td>
                      <Td className="tabular-nums">{it.qty}</Td>
                      {isOrder && (
                        <Td className="tabular-nums text-muted-foreground">{it.shippedQty ?? '0'}</Td>
                      )}
                      <Td className="tabular-nums">{formatMinorToTenge(it.priceMinor)}</Td>
                      <Td className="tabular-nums font-medium">{formatMinorToTenge(it.sumMinor)}</Td>
                    </Tr>
                  ))}
                </TBody>
              </Table>
            </div>
            <div className="mt-3 flex items-center justify-between border-t pt-3">
              <span className="text-sm text-muted-foreground">Итого</span>
              <span className="text-lg font-semibold tabular-nums">
                {formatMinorToTenge(doc.totalMinor)}
              </span>
            </div>
          </>
        )}
      </Section>

      <div className="grid gap-4 lg:grid-cols-2">
        {/* Оплата */}
        <Section title="Оплата" icon={CreditCard}>
          <dl className="space-y-2 text-sm">
            <div className="flex items-center justify-between gap-4">
              <dt className="text-muted-foreground">Способ оплаты</dt>
              <dd className="font-medium">
                {doc.paymentMethod === 'cash'
                  ? 'Наличные'
                  : doc.paymentMethod === 'kaspi'
                    ? 'Kaspi'
                    : '—'}
              </dd>
            </div>
            <div className="flex items-center justify-between gap-4">
              <dt className="text-muted-foreground">Срок оплаты</dt>
              <dd className="font-medium">{doc.dueDate ? doc.dueDate : '—'}</dd>
            </div>
            {doc.assignedRep && (
              <div className="flex items-center justify-between gap-4">
                <dt className="text-muted-foreground">Назначенный ТП</dt>
                <dd className="font-medium">{doc.assignedRep.fullName}</dd>
              </div>
            )}
          </dl>
        </Section>

        {/* Подпись */}
        <Section title="Подпись" icon={PenLine}>
          {doc.signature?.present ? (
            doc.signature.url ? (
              <img
                src={doc.signature.url}
                alt="Подпись"
                className="max-h-32 rounded-md border bg-muted object-contain"
              />
            ) : (
              <p className="text-sm font-medium text-success">Подпись получена</p>
            )
          ) : (
            <p className="text-sm text-warning">Без подписи</p>
          )}
        </Section>
      </div>

      {/* Фото */}
      <Section title={`Фото (${doc.photos.length})`} icon={ImageIcon}>
        {doc.photos.length === 0 ? (
          <p className="text-sm text-muted-foreground">Фото нет.</p>
        ) : (
          <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
            {doc.photos.map((ph, i) => (
              <li key={`${ph.url}-${i}`} className="space-y-1">
                <img
                  src={ph.url}
                  alt={`Фото ${i + 1}`}
                  loading="lazy"
                  className="aspect-[4/3] w-full rounded-md border bg-muted object-cover"
                />
                {ph.takenAt && (
                  <div className="text-xs text-muted-foreground">{formatDateTime(ph.takenAt)}</div>
                )}
              </li>
            ))}
          </ul>
        )}
      </Section>

      {/* История статусов */}
      <Section title="История статусов" icon={History}>
        {doc.statusHistory.length === 0 ? (
          <p className="text-sm text-muted-foreground">История пуста.</p>
        ) : (
          <ol className="space-y-2">
            {doc.statusHistory.map((h, i) => (
              <li key={i} className="flex items-center justify-between gap-4 text-sm">
                <span className="font-medium">{h.status}</span>
                <span className="text-muted-foreground">{formatDateTime(h.at)}</span>
              </li>
            ))}
          </ol>
        )}
      </Section>

      {/* ─── Диалоги ─── */}
      <ConfirmDialog
        open={correcting}
        onOpenChange={(v) => !v && setCorrecting(false)}
        title="Скорректировать документ?"
        description="Корректировка создаст движение коррекции и запись в журнале аудита. Основание обязательно."
        confirmLabel="Скорректировать"
        withReason
        reasonRequired
        reasonLabel="Основание"
        reasonPlaceholder="Причина корректировки"
        loading={correct.isPending}
        onConfirm={(reason) => void handleCorrect(reason)}
      />

      {isOrder && (
        <ProcessOrderDialog open={processing} onOpenChange={setProcessing} doc={doc} />
      )}
    </div>
  );
}
