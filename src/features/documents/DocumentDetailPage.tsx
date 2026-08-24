import { useState, type ReactNode } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { toast } from 'sonner';
import {
  ArrowLeft,
  ClipboardX,
  CreditCard,
  FileText,
  History,
  Image as ImageIcon,
  PenLine,
  Pencil,
  RefreshCw,
  ShoppingCart,
  Truck,
  XCircle,
  type LucideIcon,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Table, TBody, Td, Th, THead, Tr } from '@/components/ui/table';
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
import { useDocument, useResendDocument } from './queries';
import { RejectOrderDialog } from './RejectOrderDialog';
import { DocumentCorrectDialog } from './DocumentCorrectDialog';
import { DOC_BYPASS_HINT } from './lib';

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
  const resend = useResendDocument();

  const [correcting, setCorrecting] = useState(false);
  const [rejecting, setRejecting] = useState(false);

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
  // Заказ ждёт выгрузки ТП — офис его не отгружает (решение владельца 2026-08-08).
  const awaitsRepDelivery = isOrder && doc.orderStatus === 'new';
  // Отклонение — единственное действие офиса по заказу; по контракту §6 только admin.
  const canRejectOrder = awaitsRepDelivery && isAdmin(role);
  const canCorrect = isAdmin(role);
  const canResend =
    (isAdmin(role) || isWarehouse(role)) &&
    (doc.syncStatus === 'error' || doc.syncStatus === 'offline');
  const busy = resend.isPending;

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

      {/* Wave 23 (D77): документ принят в визите, где обязательный чекап не пройден.
          Признак ставит сервер; корректировка документа его не снимает. */}
      {doc.acceptedWithoutCheckup && (
        <div className="flex items-start gap-2 rounded-lg border border-warning/40 bg-warning/10 px-3 py-2 text-sm text-warning">
          <ClipboardX className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
          <span>{DOC_BYPASS_HINT}</span>
        </div>
      )}

      {/* Заказ исполняет ТП: объясняем отсутствие кнопки «отгрузить» явно. */}
      {awaitsRepDelivery && (
        <div className="flex items-start gap-2 rounded-lg border bg-muted/40 px-3 py-2 text-sm text-muted-foreground">
          <Truck className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
          <span>
            Заказ ждёт выгрузки ТП из машины — склад клиенту не отгружает. Останется «новым», пока
            ТП не выгрузит товар на точке (возможно частями).
          </span>
        </div>
      )}

      {/* Действия */}
      {(canRejectOrder || canCorrect || canResend) && (
        <div className="flex flex-wrap gap-2">
          {canRejectOrder && (
            <Button variant="destructive" size="sm" onClick={() => setRejecting(true)}>
              <XCircle />
              Отклонить заказ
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
                    {isOrder && <Th>Выгружено</Th>}
                    {isOrder && <Th>Остаток</Th>}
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
                      {/* Остаток к выгрузке. Прочерк, а не '0': ноль читается как «всё
                          выгружено», а отсутствие поля означает «бэкенд не сказал». */}
                      {isOrder && (
                        <Td className="tabular-nums font-medium">{it.remainingQty ?? '—'}</Td>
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
      <DocumentCorrectDialog
        open={correcting}
        onOpenChange={setCorrecting}
        doc={doc}
      />

      {canRejectOrder && (
        <RejectOrderDialog open={rejecting} onOpenChange={setRejecting} doc={doc} />
      )}
    </div>
  );
}
