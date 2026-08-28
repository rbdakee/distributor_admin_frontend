import { useState, type ReactNode } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { toast } from 'sonner';
import {
  ArrowLeft,
  Ban,
  CheckCircle2,
  CreditCard,
  Pencil,
  PauseCircle,
  Archive,
  ShieldCheck,
  Wallet,
  XCircle,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { ConfirmDialog } from '@/components/feedback/ConfirmDialog';
import { TableSkeleton } from '@/components/feedback/TableSkeleton';
import { ErrorState } from '@/components/feedback/ErrorState';
import { MiniMap } from '@/components/map/MiniMap';
import { Badge } from '@/components/ui/badge';
import { PointStatusBadge, BlockReasonBadge } from '@/components/status/badges';
import { formatDateTime } from '@/lib/date';
import { formatMinorToTenge } from '@/lib/money';
import { parseApiError, toastApiError } from '@/lib/errors';
import { getRole, canDo } from '@/lib/scope';
import { unblockDescription } from '@/lib/block-reason';
import { useAuthStore } from '@/features/auth/store';
import type { Point } from '@/api/points.api';
import { usePoint, usePointLifecycle, useRejectPoint } from './queries';
import { getContact, hasCoords, fieldRequestStateLabel, isPendingFieldRequest } from './lib';
import { useFieldMode } from '@/features/settings/settingsQueries';
import { LimitDialog, type LimitDialogResult } from './dialogs/LimitDialog';
import { RejectRequestDialog } from './dialogs/RejectRequestDialog';
import { PointVisitsTab } from '@/features/visits/components/PointVisitsTab';
import { PointPhotosTab } from '@/features/visits/components/PointPhotosTab';
import { PointDocumentsTab } from '@/features/documents/components/PointDocumentsTab';

/** Строка «метка: значение» в карточке реквизитов. */
function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-0.5 py-2 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
      <dt className="text-sm text-muted-foreground">{label}</dt>
      <dd className="text-sm font-medium">{children}</dd>
    </div>
  );
}

type DialogKind = 'activate' | 'suspend' | 'archive' | 'block' | 'unblock' | null;

/**
 * A8 — Карточка точки: реквизиты, мини-карта, вкладки, действия жизненного цикла.
 *
 * Панель действий гейтится ДВУМЯ правами (см. lib/scope.ts):
 * - `points.lifecycle` (admin) — редактирование, активация, приостановка, архивация;
 * - `points.limitBlock` (admin + supervisor) — кредитный лимит и блок/разблок продаж; те же три
 *   мутации доступны из ленты A20 «Лимиты и блокировки», права должны совпадать.
 */
export function PointDetailPage() {
  const navigate = useNavigate();
  const { id } = useParams<{ id: string }>();
  const role = getRole(useAuthStore((s) => s.user));
  const canManage = canDo('points.lifecycle', role); // редактирование/активация/приостановка/архив — admin
  const canLimitBlock = canDo('points.limitBlock', role); // лимит + блок/разблок — admin + supervisor

  const { data, isLoading, isError, error, refetch } = usePoint(id);
  const lifecycle = usePointLifecycle();

  const [dialog, setDialog] = useState<DialogKind>(null);
  const [limitOpen, setLimitOpen] = useState(false);
  const [rejectOpen, setRejectOpen] = useState(false);
  /* Режим компании (Wave 26): в `unified` второй оси закрепления нет. */
  const { isUnified } = useFieldMode();
  const rejectMut = useRejectPoint();

  if (isLoading) return <TableSkeleton rows={6} cols={2} />;
  if (isError || !data) return <ErrorState error={error} onRetry={() => refetch()} />;

  const point: Point = data;
  const contact = getContact(point);
  // Имя закрепления — из вложенного объекта (бэкенд §6); фолбэк — id, затем «—».
  const userName = (embedded?: { fullName: string } | null, uid?: string | null) =>
    embedded?.fullName ?? uid ?? '—';

  /* ─── Обработчик действий жизненного цикла ─── */
  async function runAction(
    vars: Parameters<typeof lifecycle.mutateAsync>[0],
    successMsg: string,
  ) {
    try {
      await lifecycle.mutateAsync(vars);
      toast.success(successMsg);
      setDialog(null);
    } catch (err) {
      const apiErr = parseApiError(err);
      /* Wave 27: заявку успели отклонить в соседней вкладке — решение принимается под
       * блокировкой строки. Это штатный исход гонки: показываем актуальное состояние,
       * а не красную ошибку. */
      if (
        vars.action === 'activate' &&
        apiErr.status === 422 &&
        apiErr.code === 'POINT_NOT_ACTIVE' &&
        point.origin === 'field'
      ) {
        setDialog(null);
        toast.info('Заявка уже отклонена — подтвердить её нельзя');
        void refetch();
        return;
      }
      /* Wave 27 (D91): у field-точки нет экспедитора — карта errors целится в
       * `salesRepId`, но на карточке полей нет, поэтому ведём в форму. */
      if (
        vars.action === 'activate' &&
        apiErr.status === 422 &&
        apiErr.code === 'POINT_ASSIGNEE_REQUIRED'
      ) {
        setDialog(null);
        toast.error('Назначьте ответственного за точку (экспедитора) перед подтверждением', {
          action: { label: 'Редактировать', onClick: () => navigate(`/points/${point.id}/edit`) },
        });
        return;
      }
      // activate с незаполненными полями → предложить перейти в редактирование.
      if (
        vars.action === 'activate' &&
        apiErr.status === 422 &&
        (apiErr.code === 'POINT_REQUIRED_FIELDS' || apiErr.errors)
      ) {
        setDialog(null);
        toast.error('Не заполнены обязательные поля и координаты — откройте редактирование', {
          action: { label: 'Редактировать', onClick: () => navigate(`/points/${point.id}/edit`) },
        });
        return;
      }
      toastApiError(err);
    }
  }

  function handleLimit({ creditLimitMinor, overdueLimitMinor, reason }: LimitDialogResult) {
    // K7: основание обязательно — диалог уже гарантирует непустой trimmed reason.
    void (async () => {
      try {
        await lifecycle.mutateAsync({
          id: point.id,
          action: 'limit',
          creditLimitMinor,
          overdueLimitMinor,
          reason,
        });
        toast.success('Лимиты точки изменены');
        setLimitOpen(false);
      } catch (err) {
        toastApiError(err);
      }
    })();
  }

  /**
   * Отказ по заявке (`POST /points/:id/reject`). Ручка НЕ идемпотентна — это сознательное
   * отличие от suspend/archive: повторное нажатие (двойной клик, ретрай по таймауту) даёт
   * `422 POINT_NOT_FIELD_REQUEST`. Трактуем это как «уже отклонено» и показываем состояние,
   * а не ошибку: скорее всего первый запрос прошёл. Тот же код приходит при проигрыше гонки
   * встречному `activate` — снаружи это одно и то же «отклонять нечего».
   */
  function handleReject(reason: string) {
    void (async () => {
      try {
        await rejectMut.mutateAsync({ id: point.id, reason });
        toast.success('Заявка отклонена, открытые заказы точки отклонены');
        setRejectOpen(false);
      } catch (err) {
        const apiErr = parseApiError(err);
        if (apiErr.status === 422 && apiErr.code === 'POINT_NOT_FIELD_REQUEST') {
          setRejectOpen(false);
          toast.info('Решение по этой заявке уже принято');
          void refetch();
          return;
        }
        toastApiError(err);
      }
    })();
  }

  const status = point.pointStatus;
  const requestState = fieldRequestStateLabel(point);
  const requestTone: 'warning' | 'success' | 'neutral' =
    status === 'new' ? 'warning' : status === 'archived' ? 'neutral' : 'success';
  /* Отклонять может ТОЛЬКО admin и только заявку, по которой решения ещё нет: block/unblock
   * открыты супервайзеру, потому что обратимы, а отказ необратим и бьёт каскадом по
   * заказам (W27 §4). Супервайзеру кнопку не показываем вовсе. */
  const canReject = canManage && isPendingFieldRequest(point);
  const canActivate = status === 'new' || status === 'suspended';
  const canSuspend = status === 'active';
  const canArchive = status !== 'archived';

  return (
    <div className="space-y-4">
      {/* Шапка */}
      <div className="flex flex-wrap items-center gap-2">
        <Button variant="ghost" size="icon" onClick={() => navigate(-1)} aria-label="Назад">
          <ArrowLeft />
        </Button>
        <h1 className="min-w-0 flex-1 truncate text-xl font-semibold sm:text-2xl">{point.name}</h1>
        <PointStatusBadge status={status} />
        {/* Отдельного статуса «отклонена» в системе нет: заявка уходит в `archived`, как
            обычная архивация, и отличает её только запись в журнале аудита (W27 §4). */}
        {requestState && <Badge tone={requestTone}>{requestState}</Badge>}
        {point.salesBlocked &&
          (point.blockReason ? (
            <BlockReasonBadge value={point.blockReason} />
          ) : (
            <span className="text-xs text-destructive">Продажи заблокированы</span>
          ))}
      </div>

      {/* Действия: lifecycle — admin; лимит и блокировки — admin + supervisor */}
      {(canManage || canLimitBlock) && (
        <div className="flex flex-wrap gap-2">
          {canManage && (
            <>
              <Button
                variant="outline"
                size="sm"
                onClick={() => navigate(`/points/${point.id}/edit`)}
              >
                <Pencil />
                Редактировать
              </Button>
              {canActivate && (
                <Button variant="outline" size="sm" onClick={() => setDialog('activate')}>
                  <CheckCircle2 />
                  {isPendingFieldRequest(point) ? 'Подтвердить заявку' : 'Активировать'}
                </Button>
              )}
              {canReject && (
                <Button
                  variant="outline"
                  size="sm"
                  className="text-destructive"
                  onClick={() => setRejectOpen(true)}
                >
                  <XCircle />
                  Отклонить заявку
                </Button>
              )}
              {canSuspend && (
                <Button variant="outline" size="sm" onClick={() => setDialog('suspend')}>
                  <PauseCircle />
                  Приостановить
                </Button>
              )}
              {canArchive && (
                <Button variant="outline" size="sm" onClick={() => setDialog('archive')}>
                  <Archive />
                  Архивировать
                </Button>
              )}
            </>
          )}
          {canLimitBlock && (
            <>
              {point.salesBlocked ? (
                <Button variant="outline" size="sm" onClick={() => setDialog('unblock')}>
                  <ShieldCheck />
                  Снять блокировку
                </Button>
              ) : (
                <Button variant="outline" size="sm" onClick={() => setDialog('block')}>
                  <Ban />
                  Заблокировать продажи
                </Button>
              )}
              <Button variant="outline" size="sm" onClick={() => setLimitOpen(true)}>
                <CreditCard />
                Изменить лимиты
              </Button>
            </>
          )}
        </div>
      )}

      {/* Заявка с поля (Wave 27): автор и комментарий — половина решения «подтвердить или
          отклонить», поэтому блок стоит НАД реквизитами и комментарий не обрезается. */}
      {point.origin === 'field' && (
        <section className="rounded-lg border bg-card p-4">
          <h2 className="mb-2 text-sm font-semibold text-muted-foreground">Заявка с поля</h2>
          <dl className="divide-y">
            {/* Автор ≠ текущий преселлер: закрепления офис штатно меняет прямо на
                подтверждении, а автор неизменяем — разговаривать про точку нужно с ним. */}
            <Field label="Кто завёл">
              {point.fieldAuthor?.fullName ?? point.fieldAuthorId ?? '—'}
            </Field>
            <Field label="Когда">{point.createdAt ? formatDateTime(point.createdAt) : '—'}</Field>
          </dl>
          <div className="mt-3">
            <p className="text-xs text-muted-foreground">Комментарий полевого сотрудника</p>
            <p className="mt-1 whitespace-pre-line text-sm">
              {point.fieldNote || <span className="text-muted-foreground">Не оставлен</span>}
            </p>
          </div>
          {isPendingFieldRequest(point) && !point.salesRepId && (
            <p className="mt-3 rounded-md border border-dashed p-2 text-xs text-muted-foreground">
              Чтобы подтвердить заявку, назначьте экспедитора в форме редактирования: товар
              на точку возит именно он.
            </p>
          )}
        </section>
      )}

      <div className="grid gap-4 lg:grid-cols-2">
        {/* Реквизиты */}
        <section className="rounded-lg border bg-card p-4">
          <h2 className="mb-2 text-sm font-semibold text-muted-foreground">Реквизиты</h2>
          <dl className="divide-y">
            <Field label="Адрес">{point.address || '—'}</Field>
            <Field label="Регион">{point.region || '—'}</Field>
            <Field label="Контактное лицо">{contact.name || '—'}</Field>
            <Field label="Телефон">{contact.phone || '—'}</Field>
            <Field label={isUnified ? 'Торговый представитель' : 'Экспедитор'}>
              {userName(point.salesRep, point.salesRepId)}
            </Field>
            {!isUnified && (
              <Field label="Преселлер">{userName(point.preseller, point.presellerId)}</Field>
            )}
            <Field label="Супервайзер">{userName(point.supervisor, point.supervisorId)}</Field>
            <Field label="Срок оплаты по умолчанию">
              {point.defaultPaymentTermDays != null ? `${point.defaultPaymentTermDays} дн.` : '—'}
            </Field>
            <Field label="Кредитный лимит">
              {point.creditLimitMinor != null
                ? formatMinorToTenge(point.creditLimitMinor)
                : '—'}
            </Field>
            {/* Лимит просрочки — read-only: пишется ТОЛЬКО опасной ручкой PATCH /limit
                (Wave 20 §0-бис), в форме реквизитов его нет и быть не должно. */}
            <Field label="Лимит просрочки">
              {point.overdueLimitMinor != null ? (
                formatMinorToTenge(point.overdueLimitMinor)
              ) : (
                <span className="text-muted-foreground">Не задан — действует лимит компании</span>
              )}
            </Field>
          </dl>
        </section>

        {/* Координаты */}
        <section className="rounded-lg border bg-card p-4">
          <h2 className="mb-2 text-sm font-semibold text-muted-foreground">Координаты</h2>
          {hasCoords(point) ? (
            <>
              <MiniMap
                entry={{ lat: point.lat as number, lng: point.lng as number }}
                className="h-56"
              />
              <p className="mt-2 text-xs text-muted-foreground">
                {(point.lat as number).toFixed(6)}, {(point.lng as number).toFixed(6)}
              </p>
            </>
          ) : (
            <p className="text-sm text-muted-foreground">Координаты не заданы</p>
          )}
        </section>
      </div>

      {/* Вкладки */}
      <Tabs defaultValue="visits" className="space-y-2">
        <TabsList>
          <TabsTrigger value="visits">Визиты</TabsTrigger>
          <TabsTrigger value="photos">Фото</TabsTrigger>
          <TabsTrigger value="documents">Документы</TabsTrigger>
          <TabsTrigger value="receivables">Дебиторка</TabsTrigger>
        </TabsList>
        <TabsContent value="visits">
          <PointVisitsTab pointId={point.id} />
        </TabsContent>
        <TabsContent value="photos">
          <PointPhotosTab pointId={point.id} />
        </TabsContent>
        <TabsContent value="documents">
          <PointDocumentsTab pointId={point.id} />
        </TabsContent>
        <TabsContent value="receivables">
          <div className="flex flex-col items-center gap-3 rounded-lg border bg-card px-6 py-10 text-center">
            <Wallet className="size-8 text-muted-foreground" aria-hidden="true" />
            <p className="text-sm text-muted-foreground">
              Сверка дебиторки точки доступна в отдельном разделе.
            </p>
            <Button variant="outline" onClick={() => navigate(`/receivables/points/${point.id}`)}>
              Открыть дебиторку точки
            </Button>
          </div>
        </TabsContent>
      </Tabs>

      {/* ─── Диалоги действий ─── */}
      <ConfirmDialog
        open={dialog === 'activate'}
        onOpenChange={(v) => !v && setDialog(null)}
        title="Активировать точку?"
        description="Точка станет активной. Требуются заполненные обязательные поля и координаты."
        confirmLabel="Активировать"
        loading={lifecycle.isPending}
        onConfirm={() => runAction({ id: point.id, action: 'activate' }, 'Точка активирована')}
      />

      <ConfirmDialog
        open={dialog === 'suspend'}
        onOpenChange={(v) => !v && setDialog(null)}
        title="Приостановить точку?"
        description="Точка временно не будет обслуживаться."
        confirmLabel="Приостановить"
        withReason
        reasonLabel="Основание (необязательно)"
        reasonPlaceholder="Причина приостановки"
        loading={lifecycle.isPending}
        onConfirm={(reason) =>
          runAction({ id: point.id, action: 'suspend', reason }, 'Точка приостановлена')
        }
      />

      <ConfirmDialog
        open={dialog === 'archive'}
        onOpenChange={(v) => !v && setDialog(null)}
        title="Архивировать точку?"
        description="История точки сохранится, но она будет перемещена в архив."
        confirmLabel="Архивировать"
        destructive
        withReason
        reasonLabel="Основание (необязательно)"
        reasonPlaceholder="Причина архивации"
        loading={lifecycle.isPending}
        onConfirm={(reason) =>
          runAction({ id: point.id, action: 'archive', reason }, 'Точка перемещена в архив')
        }
      />

      <ConfirmDialog
        open={dialog === 'block'}
        onOpenChange={(v) => !v && setDialog(null)}
        title="Заблокировать продажи?"
        description="Продажи по точке будут недоступны ТП."
        confirmLabel="Заблокировать"
        destructive
        withReason
        reasonRequired
        reasonLabel="Основание"
        reasonPlaceholder="Причина блокировки продаж"
        loading={lifecycle.isPending}
        onConfirm={(reason) =>
          runAction({ id: point.id, action: 'block', reason: reason ?? '' }, 'Продажи заблокированы')
        }
      />

      <ConfirmDialog
        open={dialog === 'unblock'}
        onOpenChange={(v) => !v && setDialog(null)}
        title="Снять блокировку продаж?"
        // Для auto_* причин предупреждаем, что снятие временное (см. lib/block-reason.ts).
        description={unblockDescription(point.blockReason)}
        confirmLabel="Снять блокировку"
        withReason
        reasonRequired
        reasonLabel="Основание"
        reasonPlaceholder="Причина снятия блокировки"
        loading={lifecycle.isPending}
        onConfirm={(reason) =>
          runAction({ id: point.id, action: 'unblock', reason: reason ?? '' }, 'Блокировка снята')
        }
      />

      <LimitDialog
        open={limitOpen}
        onOpenChange={setLimitOpen}
        pointId={point.id}
        loading={lifecycle.isPending}
        onConfirm={handleLimit}
      />

      <RejectRequestDialog
        open={rejectOpen}
        onOpenChange={setRejectOpen}
        pointId={point.id}
        pointName={point.name}
        loading={rejectMut.isPending}
        onConfirm={handleReject}
      />
    </div>
  );
}
