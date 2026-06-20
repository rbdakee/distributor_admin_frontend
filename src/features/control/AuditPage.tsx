import { useMemo, useState } from 'react';
import { ArrowRight, ScrollText, ShieldX } from 'lucide-react';
import { Label } from '@/components/ui/label';
import { Input } from '@/components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { FilterBar } from '@/components/data-table/FilterBar';
import { Pagination } from '@/components/data-table/Pagination';
import { TableSkeleton } from '@/components/feedback/TableSkeleton';
import { ErrorState } from '@/components/feedback/ErrorState';
import { EmptyState } from '@/components/feedback/EmptyState';
import type { AuditEntry, AuditListParams } from '@/api/audit.api';
import { formatDateTime } from '@/lib/date';
import { getRole, isAdmin } from '@/lib/scope';
import { useAuthStore } from '@/features/auth/store';
import { useAudit } from './queries';
import {
  AUDIT_ACTION_OPTIONS,
  ENTITY_TYPE_OPTIONS,
  auditActionLabel,
  diffEntries,
  entityTypeLabel,
  formatAuditValue,
} from './lib';

const LIMIT = 50;
const ALL = '__all__';

/** Отображаемое имя актора: `null` actor — системная запись; `null` fullName — «—». */
function auditActorName(actor: AuditEntry['actor']): string {
  if (!actor) return 'Система';
  return actor.fullName ?? '—';
}

/** Компактный diff before→after одной записи аудита. */
function DiffView({ entry }: { entry: AuditEntry }) {
  const rows = diffEntries(entry.before, entry.after);
  if (rows.length === 0) return null;
  return (
    <dl className="mt-2 space-y-1">
      {rows.map((r) => (
        <div key={r.key} className="flex flex-wrap items-center gap-1.5 text-xs">
          <dt className="text-muted-foreground">{r.key}:</dt>
          <dd className="tabular-nums line-through opacity-70">{formatAuditValue(r.key, r.before)}</dd>
          <ArrowRight className="size-3 text-muted-foreground" aria-hidden="true" />
          <dd className="font-medium tabular-nums">{formatAuditValue(r.key, r.after)}</dd>
        </div>
      ))}
    </dl>
  );
}

/** Одна запись журнала (карточка). */
function AuditRow({ entry }: { entry: AuditEntry }) {
  return (
    <li className="rounded-lg border bg-card p-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="font-medium">{auditActionLabel(entry.action)}</p>
          <p className="text-xs text-muted-foreground">
            {entityTypeLabel(entry.entityType)} · {entry.entityId}
          </p>
        </div>
        <div className="text-right">
          <p className="text-sm">{auditActorName(entry.actor)}</p>
          <p className="text-xs text-muted-foreground">{formatDateTime(entry.createdAt)}</p>
        </div>
      </div>
      {entry.reason && (
        <p className="mt-2 text-sm">
          <span className="text-muted-foreground">Основание: </span>
          {entry.reason}
        </p>
      )}
      <DiffView entry={entry} />
    </li>
  );
}

/** A25 — Журнал аудита (admin): фильтры + лента событий с before→after. */
export function AuditPage() {
  const role = getRole(useAuthStore((s) => s.user));

  const [search, setSearch] = useState('');
  const [entityType, setEntityType] = useState<string | undefined>(undefined);
  const [action, setAction] = useState<string | undefined>(undefined);
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [page, setPage] = useState(1);

  function resetPageOn<T>(setter: (v: T) => void) {
    return (v: T) => {
      setter(v);
      setPage(1);
    };
  }

  const params: AuditListParams = useMemo(() => {
    const p: AuditListParams = { page, limit: LIMIT };
    if (entityType) p.entityType = entityType;
    if (action) p.action = action;
    if (dateFrom) p.dateFrom = dateFrom;
    if (dateTo) p.dateTo = dateTo;
    return p;
  }, [page, entityType, action, dateFrom, dateTo]);

  const { data, isLoading, isError, error, refetch, isFetching } = useAudit(params);

  // Клиентский поиск по актору/основанию в пределах страницы.
  const rows = useMemo(() => {
    const all = data?.data ?? [];
    const q = search.trim().toLowerCase();
    if (!q) return all;
    return all.filter(
      (e) =>
        auditActorName(e.actor).toLowerCase().includes(q) ||
        (e.reason ?? '').toLowerCase().includes(q) ||
        auditActionLabel(e.action).toLowerCase().includes(q),
    );
  }, [data, search]);

  function resetFilters() {
    setSearch('');
    setEntityType(undefined);
    setAction(undefined);
    setDateFrom('');
    setDateTo('');
    setPage(1);
  }

  // Аудит — admin-only (план §2.2). Прочие роли не должны попасть, но страхуемся.
  if (!isAdmin(role)) {
    return (
      <div className="space-y-4">
        <h1 className="text-xl font-semibold sm:text-2xl">Журнал аудита</h1>
        <EmptyState
          icon={ShieldX}
          title="Недостаточно прав"
          hint="Журнал аудита доступен только администратору компании."
        />
      </div>
    );
  }

  const filterControls = (
    <>
      <div className="space-y-1.5 md:w-48">
        <Label htmlFor="flt-entity" className="md:sr-only">
          Сущность
        </Label>
        <Select
          value={entityType ?? ALL}
          onValueChange={(v) => resetPageOn(setEntityType)(v === ALL ? undefined : v)}
        >
          <SelectTrigger id="flt-entity">
            <SelectValue placeholder="Сущность" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={ALL}>Все сущности</SelectItem>
            {ENTITY_TYPE_OPTIONS.map((o) => (
              <SelectItem key={o.value} value={o.value}>
                {o.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <div className="space-y-1.5 md:w-56">
        <Label htmlFor="flt-action" className="md:sr-only">
          Действие
        </Label>
        <Select
          value={action ?? ALL}
          onValueChange={(v) => resetPageOn(setAction)(v === ALL ? undefined : v)}
        >
          <SelectTrigger id="flt-action">
            <SelectValue placeholder="Действие" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={ALL}>Все действия</SelectItem>
            {AUDIT_ACTION_OPTIONS.map((o) => (
              <SelectItem key={o.value} value={o.value}>
                {o.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <div className="space-y-1.5 md:w-40">
        <Label htmlFor="flt-from" className="md:sr-only">
          С даты
        </Label>
        <Input
          id="flt-from"
          type="date"
          value={dateFrom}
          onChange={(e) => resetPageOn(setDateFrom)(e.target.value)}
        />
      </div>

      <div className="space-y-1.5 md:w-40">
        <Label htmlFor="flt-to" className="md:sr-only">
          По дату
        </Label>
        <Input
          id="flt-to"
          type="date"
          value={dateTo}
          onChange={(e) => resetPageOn(setDateTo)(e.target.value)}
        />
      </div>
    </>
  );

  return (
    <div className="space-y-4">
      <h1 className="text-xl font-semibold sm:text-2xl">Журнал аудита</h1>

      <FilterBar
        search={search}
        onSearch={resetPageOn(setSearch)}
        searchPlaceholder="Поиск по актору, действию или основанию"
        onReset={resetFilters}
      >
        {filterControls}
      </FilterBar>

      {isLoading ? (
        <TableSkeleton rows={8} cols={1} />
      ) : isError ? (
        <ErrorState error={error} onRetry={() => refetch()} />
      ) : rows.length === 0 ? (
        <EmptyState
          icon={ScrollText}
          title="Записей нет"
          hint={search.trim() ? 'Измените поисковый запрос.' : 'За выбранный период событий не зафиксировано.'}
        />
      ) : (
        <>
          <ul className="space-y-2" aria-busy={isFetching}>
            {rows.map((e) => (
              <AuditRow key={e.id} entry={e} />
            ))}
          </ul>
          <Pagination
            page={page}
            limit={LIMIT}
            hasNextPage={data?.hasNextPage ?? false}
            onPrev={() => setPage((p) => Math.max(1, p - 1))}
            onNext={() => setPage((p) => p + 1)}
          />
        </>
      )}
    </div>
  );
}
