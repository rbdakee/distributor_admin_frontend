import { useState, type ReactNode } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { toast } from 'sonner';
import {
  ArrowLeft,
  CheckCircle2,
  ClipboardList,
  ClipboardX,
  Footprints,
  Image as ImageIcon,
  LogIn,
  LogOut,
  ShieldAlert,
  ShieldCheck,
  Timer,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { ConfirmDialog } from '@/components/feedback/ConfirmDialog';
import { TableSkeleton } from '@/components/feedback/TableSkeleton';
import { ErrorState } from '@/components/feedback/ErrorState';
import { EmptyState } from '@/components/feedback/EmptyState';
import { MiniMap } from '@/components/map/MiniMap';
import { GeoWarning } from '@/components/map/GeoWarning';
import { VisitTypeBadge, SyncStatusBadge, DocTypeBadge } from '@/components/status/badges';
import type { DocType } from '@/api/types';
import type { VisitDetail, VisitDocument } from '@/api/visits.api';
import { formatMinorToTenge } from '@/lib/money';
import { formatDateTime } from '@/lib/date';
import { parseApiError, toastApiError } from '@/lib/errors';
import { getRole, isAdmin, isSupervisor } from '@/lib/scope';
import { refLabel } from '@/lib/ref';
import { useAuthStore } from '@/features/auth/store';
import { useVisit, useFlagVisit, useUnflagVisit } from './queries';
import { PhotoThumb } from './components/PhotoThumb';
import {
  CHECKUP_BYPASSED_HINT,
  formatChecklistValue,
  formatDuration,
  isLightVisit,
} from './lib';

/** Карточка-секция карточки визита. */
function Section({
  title,
  icon: Icon,
  children,
}: {
  title: string;
  icon: typeof Timer;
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

type DialogKind = 'flag' | 'unflag' | null;

/** A4 — Карточка визита: время/гео, фото, чек-лист, документы, flag/unflag. */
export function VisitDetailPage() {
  const navigate = useNavigate();
  const { id } = useParams<{ id: string }>();
  const role = getRole(useAuthStore((s) => s.user));
  const canModerate = isAdmin(role) || isSupervisor(role);

  const { data, isLoading, isError, error, refetch } = useVisit(id);
  const flag = useFlagVisit();
  const unflag = useUnflagVisit();
  const [dialog, setDialog] = useState<DialogKind>(null);

  if (isLoading) return <TableSkeleton rows={6} cols={2} />;

  // 404 VISIT_NOT_FOUND — мягкое «не найдено», прочие ошибки — ErrorState с повтором.
  if (isError || !data) {
    const apiErr = parseApiError(error);
    if (apiErr.status === 404 || apiErr.code === 'VISIT_NOT_FOUND') {
      return (
        <div className="space-y-4">
          <Button variant="ghost" size="icon" onClick={() => navigate(-1)} aria-label="Назад">
            <ArrowLeft />
          </Button>
          <EmptyState
            icon={Footprints}
            title="Визит не найден"
            hint="Возможно, визит удалён или ссылка устарела."
          />
        </div>
      );
    }
    return <ErrorState error={error} onRetry={() => refetch()} />;
  }

  const visit: VisitDetail = data;
  const light = visit.visitType ? isLightVisit(visit.visitType) : false;
  const busy = flag.isPending || unflag.isPending;

  async function handleFlag() {
    try {
      await flag.mutateAsync({ id: visit.id });
      toast.success('Визит помечен подозрительным');
      setDialog(null);
    } catch (err) {
      toastApiError(err);
    }
  }

  async function handleUnflag(reason?: string) {
    try {
      await unflag.mutateAsync({ id: visit.id, dto: { reason: reason ?? '' } });
      toast.success('Пометка снята');
      setDialog(null);
    } catch (err) {
      // 422 REASON_REQUIRED и прочие — единый тост.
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
          {refLabel(visit.point)}
        </h1>
        {visit.visitType && <VisitTypeBadge value={visit.visitType} />}
        <SyncStatusBadge status={visit.syncStatus} />
        {visit.suspicious && (
          <Badge tone="danger">
            <ShieldAlert aria-hidden="true" />
            Подозрительный
          </Badge>
        )}
        {visit.checkupBypassed && (
          <Badge tone="warning" title={CHECKUP_BYPASSED_HINT}>
            <ClipboardX aria-hidden="true" />
            Без чек-листа
          </Badge>
        )}
      </div>
      <p className="text-sm text-muted-foreground">{refLabel(visit.salesRep)}</p>

      {/* Действия модерации (admin/supervisor) */}
      {canModerate && (
        <div className="flex flex-wrap gap-2">
          {visit.suspicious ? (
            <Button variant="outline" size="sm" onClick={() => setDialog('unflag')}>
              <ShieldCheck />
              Снять пометку
            </Button>
          ) : (
            <Button variant="outline" size="sm" onClick={() => setDialog('flag')}>
              <ShieldAlert />
              Отметить подозрительным
            </Button>
          )}
        </div>
      )}

      {light && (
        <div className="rounded-md border border-border bg-muted/40 px-3 py-2 text-sm text-muted-foreground">
          Облегчённый визит — без фото и ответов чек-листа.
        </div>
      )}

      {/* Wave 23 (D77): чекап был обязателен, но ТП продавил приём документов.
          Пустые чек-лист и фото у такого визита — не пробел данных: чекап действительно
          не пройден, сервер его не фабрикует. Пометку нельзя снять — это факт из поля. */}
      {visit.checkupBypassed && (
        <div className="rounded-md border border-warning/40 bg-warning/10 px-3 py-2 text-sm text-warning">
          {CHECKUP_BYPASSED_HINT}. Чек-лист и фото по такому визиту отсутствуют — это ожидаемо.
        </div>
      )}

      <div className="grid gap-4 lg:grid-cols-2">
        {/* Время / длительность */}
        <Section title="Время визита" icon={Timer}>
          <dl className="space-y-2 text-sm">
            <div className="flex items-center justify-between gap-4">
              <dt className="inline-flex items-center gap-1.5 text-muted-foreground">
                <LogIn className="size-4" aria-hidden="true" />
                Вход
              </dt>
              <dd className="font-medium">{formatDateTime(visit.startedAt)}</dd>
            </div>
            <div className="flex items-center justify-between gap-4">
              <dt className="inline-flex items-center gap-1.5 text-muted-foreground">
                <LogOut className="size-4" aria-hidden="true" />
                Выход
              </dt>
              <dd className="font-medium">
                {visit.endedAt ? formatDateTime(visit.endedAt) : 'Визит открыт'}
              </dd>
            </div>
            <div className="flex items-center justify-between gap-4">
              <dt className="text-muted-foreground">Длительность</dt>
              <dd className="font-medium tabular-nums">{formatDuration(visit.durationSec)}</dd>
            </div>
          </dl>
        </Section>

        {/* Мини-карта entry/exit */}
        <Section title="Гео визита" icon={Timer}>
          <MiniMap
            entry={visit.entryGeo ?? undefined}
            exit={visit.exitGeo ?? undefined}
            className="h-56"
          />
          {visit.geoWarning && <GeoWarning className="mt-2" />}
        </Section>
      </div>

      {/* Фото-галерея */}
      <Section title={`Фото (${visit.photos.length})`} icon={ImageIcon}>
        {visit.photos.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            {light
              ? 'Облегчённый визит — фото не делалось.'
              : visit.checkupBypassed
                ? 'Чек-лист не пройден — фото не сдавалось.'
                : 'Фото нет.'}
          </p>
        ) : (
          <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
            {visit.photos.map((ph, i) => (
              <li key={`${ph.url}-${i}`} className="space-y-1">
                <PhotoThumb url={ph.url} photoType={ph.photoType} />
                <div className="text-xs font-medium">{ph.photoType}</div>
                <div className="text-xs text-muted-foreground">{formatDateTime(ph.takenAt)}</div>
              </li>
            ))}
          </ul>
        )}
      </Section>

      {/* Ответы чек-листа */}
      <Section
        title={`Чек-лист${visit.checklist?.version ? ` · версия ${visit.checklist.version}` : ''}`}
        icon={ClipboardList}
      >
        {!visit.checklist || visit.checklist.answers.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            {light
              ? 'Облегчённый визит — чек-лист не заполнялся.'
              : visit.checkupBypassed
                ? 'Чек-лист не пройден — документы приняты без него.'
                : 'Ответы отсутствуют.'}
          </p>
        ) : (
          <dl className="divide-y">
            {visit.checklist.answers.map((a, i) => (
              <div
                key={`${a.label}-${i}`}
                className="flex flex-col gap-0.5 py-2 sm:flex-row sm:items-center sm:justify-between sm:gap-4"
              >
                <dt className="text-sm text-muted-foreground">
                  {a.label}
                  {a.required && <span className="text-destructive"> *</span>}
                </dt>
                <dd className="text-sm font-medium">{formatChecklistValue(a)}</dd>
              </div>
            ))}
          </dl>
        )}
      </Section>

      {/* Связанные документы */}
      <Section title={`Документы (${visit.documents.length})`} icon={CheckCircle2}>
        {visit.documents.length === 0 ? (
          <p className="text-sm text-muted-foreground">Документов нет.</p>
        ) : (
          <ul className="divide-y">
            {visit.documents.map((doc: VisitDocument) => (
              <li key={doc.id}>
                <button
                  type="button"
                  onClick={() => navigate(`/documents/${doc.id}`)}
                  className="flex w-full flex-wrap items-center justify-between gap-2 py-2.5 text-left transition-colors hover:bg-accent/5"
                >
                  <DocTypeBadge value={doc.docType as DocType} />
                  {doc.acceptedWithoutCheckup && (
                    <span
                      className="inline-flex items-center gap-1 text-xs font-medium text-warning"
                      title="Документ принят без чек-листа"
                    >
                      <ClipboardX className="size-3.5" aria-hidden="true" />
                      Без чек-листа
                    </span>
                  )}
                  <span className="ml-auto tabular-nums text-sm font-medium">
                    {formatMinorToTenge(doc.amountMinor)}
                  </span>
                  <span className="text-xs text-muted-foreground">{doc.status}</span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </Section>

      {/* ─── Диалоги модерации ─── */}
      <ConfirmDialog
        open={dialog === 'flag'}
        onOpenChange={(v) => !v && setDialog(null)}
        title="Отметить визит подозрительным?"
        description="Визит будет помечен для проверки. Пометку можно снять позже с указанием причины."
        confirmLabel="Отметить"
        loading={busy}
        onConfirm={() => void handleFlag()}
      />

      <ConfirmDialog
        open={dialog === 'unflag'}
        onOpenChange={(v) => !v && setDialog(null)}
        title="Снять пометку «подозрительный»?"
        description="Основание обязательно — попадёт в журнал аудита."
        confirmLabel="Снять пометку"
        withReason
        reasonRequired
        reasonLabel="Основание"
        reasonPlaceholder="Причина снятия пометки"
        loading={busy}
        onConfirm={(reason) => void handleUnflag(reason)}
      />
    </div>
  );
}
