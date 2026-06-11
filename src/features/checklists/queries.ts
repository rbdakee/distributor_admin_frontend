import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  checklistsApi,
  type Checklist,
  type ChecklistsListParams,
  type CreateChecklistDto,
  type NewVersionDto,
  type UpdateChecklistDto,
} from '@/api/checklists.api';
import type { Paginated } from '@/api/types';

/* ─────────────────────────── Ключи запросов ─────────────────────────── */

export const checklistsKeys = {
  all: ['checklists'] as const,
  lists: () => [...checklistsKeys.all, 'list'] as const,
  list: (params: ChecklistsListParams) => [...checklistsKeys.lists(), params] as const,
  details: () => [...checklistsKeys.all, 'detail'] as const,
  detail: (id: string) => [...checklistsKeys.details(), id] as const,
};

/* ─────────────────────────── Чтение ─────────────────────────── */

/** A27 — список чек-листов (пагинация {data,hasNextPage}; фильтр архива). */
export function useChecklists(params: ChecklistsListParams) {
  return useQuery<Paginated<Checklist>>({
    queryKey: checklistsKeys.list(params),
    queryFn: () => checklistsApi.list(params),
    placeholderData: (prev) => prev,
  });
}

/** A27 — карточка чек-листа (header + versions + currentVersion). */
export function useChecklist(id: string | undefined) {
  return useQuery<Checklist>({
    queryKey: checklistsKeys.detail(id ?? ''),
    queryFn: () => checklistsApi.get(id as string),
    enabled: Boolean(id),
  });
}

/* ─────────────────────────── Мутации ─────────────────────────── */

function useInvalidateChecklists() {
  const qc = useQueryClient();
  return (id?: string) => {
    void qc.invalidateQueries({ queryKey: checklistsKeys.lists() });
    if (id) void qc.invalidateQueries({ queryKey: checklistsKeys.detail(id) });
  };
}

export function useCreateChecklist() {
  const invalidate = useInvalidateChecklists();
  return useMutation<Checklist, unknown, CreateChecklistDto>({
    mutationFn: (dto) => checklistsApi.create(dto),
    onSuccess: () => invalidate(),
  });
}

export function useUpdateChecklist() {
  const invalidate = useInvalidateChecklists();
  return useMutation<Checklist, unknown, { id: string; dto: UpdateChecklistDto }>({
    mutationFn: ({ id, dto }) => checklistsApi.update(id, dto),
    onSuccess: (_data, { id }) => invalidate(id),
  });
}

export function useCreateVersion() {
  const invalidate = useInvalidateChecklists();
  return useMutation<Checklist, unknown, { id: string; dto: NewVersionDto }>({
    mutationFn: ({ id, dto }) => checklistsApi.version(id, dto),
    onSuccess: (_data, { id }) => invalidate(id),
  });
}
