import { useMemo, useState } from 'react';
import type { ColumnDef } from '@tanstack/react-table';
import {
  KeyRound,
  Link2,
  MoreVertical,
  Pencil,
  Plus,
  ShieldOff,
  ShieldCheck,
  Users as UsersIcon,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { DataTable } from '@/components/data-table/DataTable';
import { FilterBar } from '@/components/data-table/FilterBar';
import { Pagination } from '@/components/data-table/Pagination';
import { Fab } from '@/components/adaptive/Fab';
import { EmptyState } from '@/components/feedback/EmptyState';
import { ErrorState } from '@/components/feedback/ErrorState';
import { TableSkeleton } from '@/components/feedback/TableSkeleton';
import { ConfirmDialog } from '@/components/feedback/ConfirmDialog';
import { UserStatusBadge } from '@/components/status/badges';
import { useDebouncedValue } from '@/hooks/useDebouncedValue';
import { useAuthStore } from '@/features/auth/store';
import { getRole, canDo } from '@/lib/scope';
import { cn } from '@/lib/cn';
import { toastApiError } from '@/lib/errors';
import { toast } from 'sonner';
import {
  ROLE_IDS,
  getUserFullName,
  getFieldRoleLabel,
  getUserRoleLabel,
  getUserRoleName,
  getUserStatus,
  isUserActive,
  type User,
} from '@/api/users.api';
import {
  useUsersQuery,
  useResetPasswordMutation,
  useDeactivateUserMutation,
  useActivateUserMutation,
} from './queries';
import { useFieldMode } from '@/features/settings/settingsQueries';
import { CreateUserDialog } from './CreateUserDialog';
import { EditUserDialog } from './EditUserDialog';
import { AssignmentsDialog } from './AssignmentsDialog';

const PAGE_LIMIT = 50;

/** Опции фильтра по роли (значение — числовой roleId или 'all'). */
const ROLE_FILTER_OPTIONS = [
  { value: 'all', label: 'Все роли' },
  { value: String(ROLE_IDS.admin), label: 'Администраторы' },
  { value: String(ROLE_IDS.supervisor), label: 'Супервайзеры' },
  { value: String(ROLE_IDS.warehouse), label: 'Склад' },
  { value: String(ROLE_IDS.sales_rep), label: 'Торговые представители' },
];

type ConfirmKind = 'reset' | 'deactivate' | 'activate';

/** A28 — Пользователи и роли. Доступ: только admin (управление аккаунтами компании). */
export function UsersPage() {
  const authUser = useAuthStore((s) => s.user);
  const role = getRole(authUser);
  const allowed = canDo('users.manage', role);

  const [page, setPage] = useState(1);
  const [searchInput, setSearchInput] = useState('');
  const search = useDebouncedValue(searchInput, 300).trim().toLowerCase();
  const [roleFilter, setRoleFilter] = useState('all');

  const [createOpen, setCreateOpen] = useState(false);
  const [editUser, setEditUser] = useState<User | null>(null);
  const [assignUser, setAssignUser] = useState<User | null>(null);
  const [confirm, setConfirm] = useState<{ kind: ConfirmKind; user: User } | null>(null);

  const listParams = useMemo(
    () => ({
      page,
      limit: PAGE_LIMIT,
      ...(roleFilter !== 'all' ? { roleId: Number(roleFilter) } : {}),
    }),
    [page, roleFilter],
  );

  const usersQuery = useUsersQuery(listParams);
  const resetMutation = useResetPasswordMutation();
  const deactivateMutation = useDeactivateUserMutation();
  const activateMutation = useActivateUserMutation();

  // Клиентский поиск по уже загруженной странице (бэкенд не принимает ?search).
  const rows = useMemo(() => {
    const data = usersQuery.data?.data ?? [];
    if (!search) return data;
    return data.filter((u) => {
      const hay = [
        getUserFullName(u),
        typeof u.email === 'string' ? u.email : '',
        typeof u.phone === 'string' ? u.phone : '',
        getUserRoleLabel(u),
      ]
        .join(' ')
        .toLowerCase();
      return hay.includes(search);
    });
  }, [usersQuery.data, search]);

  /* Режим компании (Wave 26): в `unified` подроль не действует — в списке её не показываем. */
  const { isUnified } = useFieldMode();

  const columns = useMemo<ColumnDef<User, unknown>[]>(
    () => [
      {
        id: 'fullName',
        header: 'ФИО',
        cell: ({ row }) => {
          const u = row.original;
          return (
            <span className={cn('font-medium', !isUserActive(u) && 'text-muted-foreground')}>
              {getUserFullName(u)}
            </span>
          );
        },
      },
      {
        id: 'role',
        header: 'Роль',
        cell: ({ row }) => {
          const u = row.original;
          /* Подроль (Wave 26) показываем строкой под ролью и только у ТП: у веб-ролей её
           * не бывает, а в едином режиме она хранится, но не действует. */
          const showFieldRole = !isUnified && getUserRoleName(u) === 'sales_rep' && u.fieldRole;
          return (
            <div className="flex flex-col">
              <span>{getUserRoleLabel(u)}</span>
              {showFieldRole && (
                <span className="text-xs text-muted-foreground">
                  {getFieldRoleLabel(u.fieldRole)}
                </span>
              )}
            </div>
          );
        },
      },
      {
        id: 'contact',
        header: 'Контакт',
        cell: ({ row }) => {
          const u = row.original;
          const contact = u.email || u.phone || '—';
          return <span className="text-muted-foreground">{contact}</span>;
        },
      },
      {
        id: 'status',
        header: 'Статус',
        cell: ({ row }) => <UserStatusBadge status={getUserStatus(row.original)} />,
      },
      {
        id: 'actions',
        header: '',
        cell: ({ row }) => <RowActions user={row.original} onAction={handleRowAction} />,
      },
    ],
    [isUnified],
  );

  function handleRowAction(action: RowAction, user: User) {
    switch (action) {
      case 'edit':
        setEditUser(user);
        break;
      case 'assignments':
        setAssignUser(user);
        break;
      case 'reset':
        setConfirm({ kind: 'reset', user });
        break;
      case 'deactivate':
        setConfirm({ kind: 'deactivate', user });
        break;
      case 'activate':
        setConfirm({ kind: 'activate', user });
        break;
    }
  }

  function renderCard(user: User) {
    const active = isUserActive(user);
    return (
      <div className={cn('space-y-1.5', !active && 'opacity-70')}>
        <div className="flex items-start justify-between gap-2">
          <p className="font-medium">{getUserFullName(user)}</p>
          <UserStatusBadge status={getUserStatus(user)} />
        </div>
        <p className="text-sm text-muted-foreground">{getUserRoleLabel(user)}</p>
        <p className="text-sm text-muted-foreground">{user.email || user.phone || '—'}</p>
        <div className="pt-1">
          <RowActions user={user} onAction={handleRowAction} />
        </div>
      </div>
    );
  }

  const confirmMeta = confirm ? buildConfirmMeta(confirm.kind) : null;
  const confirmBusy =
    resetMutation.isPending || deactivateMutation.isPending || activateMutation.isPending;

  async function onConfirm(reason?: string) {
    if (!confirm) return;
    const { kind, user } = confirm;
    try {
      if (kind === 'reset') {
        await resetMutation.mutateAsync({ id: user.id });
        toast.success('Пароль сброшен — пользователь сможет войти заново');
      } else if (kind === 'deactivate') {
        // Причина обязательна (бэкенд нормализует '' → null → 422 REASON_REQUIRED).
        // ConfirmDialog уже не отдаёт пустое значение при reasonRequired — дублируем guard.
        if (!reason?.trim()) return;
        await deactivateMutation.mutateAsync({ id: user.id, reason });
        toast.success('Пользователь деактивирован');
      } else {
        await activateMutation.mutateAsync({ id: user.id, reason });
        toast.success('Пользователь активирован');
      }
      setConfirm(null);
    } catch (err) {
      toastApiError(err);
    }
  }

  // Заглушка для не-admin (меню это и так прячет, но дублируем дружелюбно).
  if (!allowed) {
    return (
      <div className="p-4">
        <EmptyState
          icon={ShieldOff}
          title="Недоступно для вашей роли"
          hint="Управление пользователями доступно только администратору."
        />
      </div>
    );
  }

  const hasNextPage = usersQuery.data?.hasNextPage ?? false;

  return (
    <div className="space-y-4 p-4">
      <div className="flex items-center justify-between gap-2">
        <div>
          <h1 className="text-xl font-semibold tracking-tight">Пользователи и роли</h1>
          <p className="text-sm text-muted-foreground">Аккаунты сотрудников компании</p>
        </div>
        {/* Десктоп: основное действие в шапке; мобайл: <Fab> ниже. */}
        <Button className="hidden lg:inline-flex" onClick={() => setCreateOpen(true)}>
          <Plus />
          Создать пользователя
        </Button>
      </div>

      <FilterBar
        search={searchInput}
        onSearch={(v) => setSearchInput(v)}
        searchPlaceholder="Поиск по имени, email, телефону"
        onReset={
          searchInput || roleFilter !== 'all'
            ? () => {
                setSearchInput('');
                setRoleFilter('all');
                setPage(1);
              }
            : undefined
        }
      >
        <Select
          value={roleFilter}
          onValueChange={(v) => {
            setRoleFilter(v);
            setPage(1);
          }}
        >
          <SelectTrigger className="w-full md:w-52" aria-label="Фильтр по роли">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {ROLE_FILTER_OPTIONS.map((opt) => (
              <SelectItem key={opt.value} value={opt.value}>
                {opt.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </FilterBar>

      {usersQuery.isLoading ? (
        <TableSkeleton rows={8} cols={5} />
      ) : usersQuery.isError ? (
        <ErrorState error={usersQuery.error} onRetry={() => usersQuery.refetch()} />
      ) : rows.length === 0 ? (
        <EmptyState
          icon={UsersIcon}
          title={search || roleFilter !== 'all' ? 'Ничего не найдено' : 'Пользователей пока нет'}
          hint={
            search || roleFilter !== 'all'
              ? 'Измените условия фильтра.'
              : 'Создайте первого пользователя компании.'
          }
          action={
            !search && roleFilter === 'all' ? (
              <Button onClick={() => setCreateOpen(true)}>
                <Plus />
                Создать пользователя
              </Button>
            ) : undefined
          }
        />
      ) : (
        <>
          <DataTable columns={columns} data={rows} renderCard={renderCard} />
          <Pagination
            page={page}
            limit={PAGE_LIMIT}
            hasNextPage={hasNextPage}
            onPrev={() => setPage((p) => Math.max(1, p - 1))}
            onNext={() => setPage((p) => p + 1)}
          />
        </>
      )}

      {/* Мобильный FAB основного действия. */}
      <Fab label="Создать пользователя" onClick={() => setCreateOpen(true)} />

      <CreateUserDialog open={createOpen} onOpenChange={setCreateOpen} />
      <EditUserDialog
        open={Boolean(editUser)}
        onOpenChange={(v) => !v && setEditUser(null)}
        user={editUser}
      />
      <AssignmentsDialog
        open={Boolean(assignUser)}
        onOpenChange={(v) => !v && setAssignUser(null)}
        user={assignUser}
      />

      {confirm && confirmMeta && (
        <ConfirmDialog
          open
          onOpenChange={(v) => !v && setConfirm(null)}
          title={confirmMeta.title}
          description={confirmMeta.description(getUserFullName(confirm.user))}
          confirmLabel={confirmMeta.confirmLabel}
          destructive={confirmMeta.destructive}
          withReason={confirmMeta.withReason}
          reasonRequired={confirmMeta.reasonRequired}
          loading={confirmBusy}
          onConfirm={onConfirm}
        />
      )}
    </div>
  );
}

/* ─────────────────────────── Меню действий строки ─────────────────────────── */

type RowAction = 'edit' | 'assignments' | 'reset' | 'deactivate' | 'activate';

function RowActions({ user, onAction }: { user: User; onAction: (a: RowAction, u: User) => void }) {
  const roleName = getUserRoleName(user);
  const canAssign = roleName === 'supervisor' || roleName === 'warehouse';
  const active = isUserActive(user);

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          aria-label="Действия"
          onClick={(e) => e.stopPropagation()}
        >
          <MoreVertical />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" onClick={(e) => e.stopPropagation()}>
        <DropdownMenuItem onSelect={() => onAction('edit', user)}>
          <Pencil />
          Редактировать
        </DropdownMenuItem>
        {canAssign && (
          <DropdownMenuItem onSelect={() => onAction('assignments', user)}>
            <Link2 />
            Закрепления
          </DropdownMenuItem>
        )}
        <DropdownMenuItem onSelect={() => onAction('reset', user)}>
          <KeyRound />
          Сбросить пароль
        </DropdownMenuItem>
        {active ? (
          <DropdownMenuItem destructive onSelect={() => onAction('deactivate', user)}>
            <ShieldOff />
            Деактивировать
          </DropdownMenuItem>
        ) : (
          <DropdownMenuItem onSelect={() => onAction('activate', user)}>
            <ShieldCheck />
            Активировать
          </DropdownMenuItem>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

/* ─────────────────────────── Конфиг подтверждений ─────────────────────────── */

interface ConfirmMeta {
  title: string;
  description: (name: string) => string;
  confirmLabel: string;
  destructive: boolean;
  withReason: boolean;
  reasonRequired: boolean;
}

function buildConfirmMeta(kind: ConfirmKind): ConfirmMeta {
  switch (kind) {
    case 'reset':
      return {
        title: 'Сбросить пароль?',
        description: (name) =>
          `Пароль пользователя ${name} будет сброшен. ТП сможет задать новый при следующем входе, веб-пользователю придёт письмо.`,
        confirmLabel: 'Сбросить',
        destructive: false,
        withReason: false,
        reasonRequired: false,
      };
    case 'deactivate':
      return {
        title: 'Деактивировать пользователя?',
        description: (name) =>
          `Вход для ${name} будет закрыт, история сохранится. Укажите основание (обязательно).`,
        confirmLabel: 'Деактивировать',
        destructive: true,
        withReason: true,
        reasonRequired: true,
      };
    case 'activate':
      return {
        title: 'Активировать пользователя?',
        description: (name) => `Доступ для ${name} будет восстановлен. Основание — по желанию.`,
        confirmLabel: 'Активировать',
        destructive: false,
        withReason: true,
        reasonRequired: false,
      };
  }
}
