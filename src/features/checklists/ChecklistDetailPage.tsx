import { useMemo, useState, type ReactNode } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { toast } from 'sonner';
import { ArchiveRestore, ArrowLeft, Archive, FilePlus2, Pencil } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { ConfirmDialog } from '@/components/feedback/ConfirmDialog';
import { TableSkeleton } from '@/components/feedback/TableSkeleton';
import { ErrorState } from '@/components/feedback/ErrorState';
import { EmptyState } from '@/components/feedback/EmptyState';
import { formatDateTime } from '@/lib/date';
import { parseApiError, toastApiError } from '@/lib/errors';
import { isUsableServerMessage } from '@/lib/error-messages';
import { getRole, isAdmin } from '@/lib/scope';
import { useAuthStore } from '@/features/auth/store';
import type { Checklist, ChecklistField, ChecklistVersion } from '@/api/checklists.api';
import { useChecklist, useUpdateChecklist } from './queries';
import {
  assignmentScopeLabel,
  fieldTypeLabel,
  fieldsSummary,
  frequencyLabel,
} from './lib';
import { ChecklistFormDialog } from './ChecklistFormDialog';
import { NewVersionDialog } from './NewVersionDialog';

/** Строка «метка: значение» в карточке заголовка. */
function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-0.5 py-2 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
      <dt className="text-sm text-muted-foreground">{label}</dt>
      <dd className="text-sm font-medium">{children}</dd>
    </div>
  );
}

/** Read-only карточка одного вопроса версии. */
function FieldRow({ field, index }: { field: ChecklistField; index: number }) {
  return (
    <li className="rounded-lg border bg-card p-3">
      <div className="flex items-start gap-2">
        <span className="w-6 shrink-0 text-center text-sm font-semibold tabular-nums text-muted-foreground">
          {index + 1}
        </span>
        <div className="min-w-0 flex-1 space-y-1">
          <div className="text-sm font-medium">{field.label}</div>
          <div className="flex flex-wrap items-center gap-1.5">
            <Badge tone="info">{fieldTypeLabel(field.type)}</Badge>
            {field.required ? (
              <Badge tone="warning">Обязательный</Badge>
            ) : (
              <Badge tone="neutral">Необязательный</Badge>
            )}
          </div>
          {field.type === 'select' && (field.options?.length ?? 0) > 0 && (
            <ul className="flex flex-wrap gap-1.5 pt-1">
              {field.options?.map((opt, i) => (
                <li
                  key={`${opt}-${i}`}
                  className="rounded-full border bg-secondary px-2 py-0.5 text-xs"
                >
                  {opt}
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </li>
  );
}

/** Read-only карточка версии в списке истории. */
function VersionCard({ version, isCurrent }: { version: ChecklistVersion; isCurrent: boolean }) {
  return (
    <li
      className={
        isCurrent
          ? 'rounded-lg border-2 border-primary bg-card p-3'
          : 'rounded-lg border bg-card p-3'
      }
    >
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-sm font-semibold">Версия №{version.versionNumber}</span>
        {isCurrent && <Badge tone="success">Текущая</Badge>}
        <span className="ml-auto text-xs text-muted-foreground">
          {formatDateTime(version.createdAt)}
        </span>
      </div>
      <p className="mt-1 text-xs text-muted-foreground">{fieldsSummary(version.fields)}</p>
      {version.photoTypes.length > 0 && (
        <ul className="mt-2 flex flex-wrap gap-1.5">
          {version.photoTypes.map((pt, i) => (
            <li
              key={`${pt}-${i}`}
              className="rounded-full border bg-secondary px-2 py-0.5 text-xs text-muted-foreground"
            >
              {pt}
            </li>
          ))}
        </ul>
      )}
    </li>
  );
}

/** A27 — Карточка чек-листа: заголовок, действия, текущая версия, история версий. */
export function ChecklistDetailPage() {
  const navigate = useNavigate();
  const { id } = useParams<{ id: string }>();
  const role = getRole(useAuthStore((s) => s.user));
  const admin = isAdmin(role);

  const { data, isLoading, isError, error, refetch } = useChecklist(id);
  const updateMutation = useUpdateChecklist();

  const [editOpen, setEditOpen] = useState(false);
  const [versionOpen, setVersionOpen] = useState(false);
  const [archiveOpen, setArchiveOpen] = useState(false);
  /** Отказ гарда W24 — держим в диалоге: в тексте бэка приходит ЧИСЛО назначенных точек. */
  const [archiveError, setArchiveError] = useState<string | undefined>(undefined);

  // Версии — новейшая сверху.
  const versions = useMemo(() => {
    const list = data?.versions ?? [];
    return [...list].sort((a, b) => b.versionNumber - a.versionNumber);
  }, [data]);

  if (!admin) {
    return (
      <div className="space-y-4">
        <Button variant="ghost" size="icon" onClick={() => navigate('/checklists')} aria-label="Назад">
          <ArrowLeft />
        </Button>
        <EmptyState
          title="Недостаточно прав"
          hint="Конструктор чекапа доступен только администратору."
        />
      </div>
    );
  }

  if (isLoading) return <TableSkeleton rows={6} cols={2} />;
  if (isError || !data) return <ErrorState error={error} onRetry={() => refetch()} />;

  const checklist: Checklist = data;
  const current = checklist.currentVersion;

  function handleArchiveToggle() {
    void (async () => {
      setArchiveError(undefined);
      try {
        await updateMutation.mutateAsync({
          id: checklist.id,
          dto: { archived: !checklist.archived },
        });
        toast.success(checklist.archived ? 'Чек-лист восстановлен' : 'Чек-лист архивирован');
        setArchiveOpen(false);
      } catch (err) {
        /* Wave 24 (D78): архивация чек-листа, назначенного точкам, отвергается — эффекта нет,
         * чек-лист остаётся живым. Показываем СЕРВЕРНЫЙ текст: в нём количество точек, а
         * словарного эквивалента с числом не существует (поэтому кода нет в CODE_MESSAGES). */
        const apiErr = parseApiError(err);
        if (apiErr.code === 'CHECKLIST_ASSIGNED_TO_POINTS') {
          setArchiveError(
            isUsableServerMessage(apiErr.message)
              ? (apiErr.message as string)
              : 'Чек-лист назначен точкам. Сначала переназначьте точки на другой чек-лист',
          );
          return;
        }
        toastApiError(err);
      }
    })();
  }

  return (
    <div className="space-y-4">
      {/* Шапка */}
      <div className="flex flex-wrap items-center gap-2">
        <Button variant="ghost" size="icon" onClick={() => navigate('/checklists')} aria-label="Назад">
          <ArrowLeft />
        </Button>
        <h1 className="min-w-0 flex-1 truncate text-xl font-semibold sm:text-2xl">
          {checklist.title}
        </h1>
        {checklist.archived && <Badge tone="neutral">В архиве</Badge>}
      </div>

      {/* Действия */}
      <div className="flex flex-wrap gap-2">
        <Button variant="outline" size="sm" onClick={() => setEditOpen(true)}>
          <Pencil />
          Редактировать
        </Button>
        <Button variant="outline" size="sm" onClick={() => setVersionOpen(true)}>
          <FilePlus2 />
          Новая версия
        </Button>
        <Button variant="outline" size="sm" onClick={() => setArchiveOpen(true)}>
          {checklist.archived ? <ArchiveRestore /> : <Archive />}
          {checklist.archived ? 'Восстановить' : 'Архивировать'}
        </Button>
      </div>

      {/* Заголовок чек-листа */}
      <section className="rounded-lg border bg-card p-4">
        <h2 className="mb-2 text-sm font-semibold text-muted-foreground">О чек-листе</h2>
        <dl className="divide-y">
          <Field label="Назначение">{assignmentScopeLabel(checklist.assignmentScope)}</Field>
          {checklist.assignmentRefId && (
            <Field label="Идентификатор">
              <span className="break-all font-mono text-xs">{checklist.assignmentRefId}</span>
            </Field>
          )}
          <Field label="Частота">{frequencyLabel(checklist.frequencyDays)}</Field>
          <Field label="Текущая версия">
            {current ? `№${current.versionNumber}` : '—'}
          </Field>
        </dl>
      </section>

      {/* Текущая версия — вопросы read-only */}
      <section className="space-y-2">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-sm font-semibold">
            Текущая версия{current ? ` · №${current.versionNumber}` : ''}
          </h2>
          {current && (
            <span className="text-xs text-muted-foreground">{fieldsSummary(current.fields)}</span>
          )}
        </div>

        {!current || current.fields.length === 0 ? (
          <p className="rounded-lg border border-dashed bg-card p-4 text-center text-sm text-muted-foreground">
            В текущей версии нет вопросов.
          </p>
        ) : (
          <ul className="space-y-2">
            {current.fields.map((field, i) => (
              <FieldRow key={i} field={field} index={i} />
            ))}
          </ul>
        )}

        {current && current.photoTypes.length > 0 && (
          <div className="rounded-lg border bg-card p-3">
            <p className="mb-1.5 text-xs font-medium text-muted-foreground">Типы фото</p>
            <ul className="flex flex-wrap gap-1.5">
              {current.photoTypes.map((pt, i) => (
                <li
                  key={`${pt}-${i}`}
                  className="rounded-full border bg-secondary px-2.5 py-0.5 text-xs"
                >
                  {pt}
                </li>
              ))}
            </ul>
          </div>
        )}
      </section>

      {/* История версий */}
      <section className="space-y-2">
        <h2 className="text-sm font-semibold">История версий</h2>
        {versions.length === 0 ? (
          <p className="rounded-lg border border-dashed bg-card p-4 text-center text-sm text-muted-foreground">
            Версий пока нет.
          </p>
        ) : (
          <ul className="space-y-2">
            {versions.map((v) => (
              <VersionCard
                key={v.id}
                version={v}
                isCurrent={v.id === checklist.currentVersionId}
              />
            ))}
          </ul>
        )}
      </section>

      {/* Диалоги */}
      <ChecklistFormDialog
        open={editOpen}
        onOpenChange={setEditOpen}
        mode="edit"
        checklist={checklist}
      />
      <NewVersionDialog open={versionOpen} onOpenChange={setVersionOpen} checklist={checklist} />
      <ConfirmDialog
        open={archiveOpen}
        onOpenChange={(v) => {
          setArchiveOpen(v);
          if (!v) setArchiveError(undefined);
        }}
        title={checklist.archived ? 'Восстановить чек-лист?' : 'Архивировать чек-лист?'}
        description={
          checklist.archived
            ? 'Чек-лист снова станет активным и доступным для назначения.'
            : 'Чек-лист уйдёт в архив. История версий сохранится. Если он назначен точкам, архивация не пройдёт — сначала переназначьте эти точки на другой чек-лист.'
        }
        confirmLabel={checklist.archived ? 'Восстановить' : 'Архивировать'}
        destructive={!checklist.archived}
        loading={updateMutation.isPending}
        error={archiveError}
        onConfirm={handleArchiveToggle}
      />
    </div>
  );
}
