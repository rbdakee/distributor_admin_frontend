import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { pointsApi } from '@/api/points.api';
import { warehousesApi } from '@/api/warehouses.api';
import {
  usersApi,
  ROLE_IDS,
  type AssignmentsDto,
  type CreateUserDto,
  type ReasonDto,
  type UpdateUserDto,
  type User,
  type UsersListParams,
} from '@/api/users.api';
import type { Paginated } from '@/api/types';

/* ─────────────────────────── Ключи запросов ─────────────────────────── */

export const usersKeys = {
  all: ['users'] as const,
  lists: () => [...usersKeys.all, 'list'] as const,
  list: (params: UsersListParams) => [...usersKeys.lists(), params] as const,
  detail: (id: string) => [...usersKeys.all, 'detail', id] as const,
};

/* ─────────────────────────── Списки (read) ─────────────────────────── */

/** Список пользователей компании (пагинация {data,hasNextPage}; фильтр roleId). */
export function useUsersQuery(params: UsersListParams) {
  return useQuery<Paginated<User>>({
    queryKey: usersKeys.list(params),
    queryFn: () => usersApi.list(params),
    placeholderData: (prev) => prev,
  });
}

/**
 * Одиночный пользователь (GET /users/:id) — для AssignmentsDialog: только в
 * одиночном GET бэкенд отдаёт текущие закрепления (`supervisedRepIds`/`warehouseIds`),
 * в списке их НЕТ. `staleTime: 0` — при повторном открытии диалога тянем свежие.
 */
export function useUserQuery(id: string | undefined, enabled = true) {
  return useQuery<User>({
    queryKey: usersKeys.detail(id ?? ''),
    queryFn: () => usersApi.get(id as string),
    enabled: enabled && Boolean(id),
    staleTime: 0,
  });
}

/**
 * Лёгкий список ТП (sales_rep) компании — для AssignmentsDialog супервайзера
 * и селекта supervisorId в CreateUserDialog. Read-only.
 */
export function useSalesRepsQuery(enabled = true) {
  return useQuery<Paginated<User>>({
    queryKey: usersKeys.list({ roleId: ROLE_IDS.sales_rep, limit: 100 }),
    queryFn: () => usersApi.list({ roleId: ROLE_IDS.sales_rep, limit: 100 }),
    enabled,
    staleTime: 60_000,
  });
}

/** Лёгкий список супервайзеров — для селекта supervisorId при создании ТП. */
export function useSupervisorsQuery(enabled = true) {
  return useQuery<Paginated<User>>({
    queryKey: usersKeys.list({ roleId: ROLE_IDS.supervisor, limit: 100 }),
    queryFn: () => usersApi.list({ roleId: ROLE_IDS.supervisor, limit: 100 }),
    enabled,
    staleTime: 60_000,
  });
}

/** Лёгкий список точек компании — для мультиселекта pointIds при создании ТП. */
export function usePointsLookupQuery(enabled = true) {
  return useQuery({
    queryKey: ['points', 'lookup'] as const,
    queryFn: () => pointsApi.list({ limit: 100 }),
    enabled,
    staleTime: 60_000,
  });
}

/** Лёгкий список складов компании — для AssignmentsDialog складского пользователя. */
export function useWarehousesLookupQuery(enabled = true) {
  return useQuery({
    queryKey: ['warehouses', 'lookup'] as const,
    queryFn: () => warehousesApi.list({ limit: 100 }),
    enabled,
    staleTime: 60_000,
  });
}

/* ─────────────────────────── Мутации ─────────────────────────── */

/** Инвалидация всех списков пользователей (после любой мутации). */
function useInvalidateUsers() {
  const qc = useQueryClient();
  return () => qc.invalidateQueries({ queryKey: usersKeys.all });
}

export function useCreateUserMutation() {
  const invalidate = useInvalidateUsers();
  return useMutation<User, unknown, CreateUserDto>({
    mutationFn: (dto) => usersApi.create(dto),
    onSuccess: () => invalidate(),
  });
}

export function useUpdateUserMutation() {
  const invalidate = useInvalidateUsers();
  return useMutation<User, unknown, { id: string; dto: UpdateUserDto }>({
    mutationFn: ({ id, dto }) => usersApi.update(id, dto),
    onSuccess: () => invalidate(),
  });
}

export function useResetPasswordMutation() {
  return useMutation<void, unknown, { id: string }>({
    mutationFn: ({ id }) => usersApi.resetPassword(id),
  });
}

export function useDeactivateUserMutation() {
  const invalidate = useInvalidateUsers();
  return useMutation<User, unknown, { id: string; reason: string }>({
    mutationFn: ({ id, reason }) => usersApi.deactivate(id, { reason }),
    onSuccess: () => invalidate(),
  });
}

export function useActivateUserMutation() {
  const invalidate = useInvalidateUsers();
  return useMutation<User, unknown, { id: string; reason?: string }>({
    mutationFn: ({ id, reason }) =>
      usersApi.activate(id, reason ? ({ reason } satisfies ReasonDto) : undefined),
    onSuccess: () => invalidate(),
  });
}

export function useAssignmentsMutation() {
  const invalidate = useInvalidateUsers();
  return useMutation<void, unknown, { id: string; dto: AssignmentsDto }>({
    mutationFn: ({ id, dto }) => usersApi.assignments(id, dto),
    onSuccess: () => invalidate(),
  });
}
