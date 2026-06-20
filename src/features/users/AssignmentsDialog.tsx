import { useEffect, useMemo, useState } from 'react';
import { toast } from 'sonner';
import { ResponsiveDialog } from '@/components/adaptive/ResponsiveDialog';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { ScrollArea } from '@/components/ui/scroll-area';
import { toastApiError } from '@/lib/errors';
import {
  getUserFullName,
  getUserRoleName,
  type AssignmentsDto,
  type User,
} from '@/api/users.api';
import {
  useAssignmentsMutation,
  useSalesRepsQuery,
  useUserQuery,
  useWarehousesLookupQuery,
} from './queries';

interface AssignmentsDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  user: User | null;
}

interface Option {
  id: string;
  label: string;
}

/**
 * A28 — Закрепления (replace-set по РОЛИ целевого):
 * supervisor → набор ТП (`supervisedRepIds`); warehouse → набор складов (`warehouseIds`).
 * Набор перезаписывается атомарно (PUT /users/:id/assignments).
 */
export function AssignmentsDialog({ open, onOpenChange, user }: AssignmentsDialogProps) {
  const assignmentsMutation = useAssignmentsMutation();
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [search, setSearch] = useState('');

  const role = user ? getUserRoleName(user) : undefined;
  const isSupervisor = role === 'supervisor';
  const isWarehouse = role === 'warehouse';
  const applicable = isSupervisor || isWarehouse;

  // C5: текущие закрепления бэкенд отдаёт ТОЛЬКО в одиночном GET /users/:id
  // (в списке их нет). Дозагружаем деталь при открытии диалога для префилла.
  const detailQuery = useUserQuery(user?.id, open && applicable);

  const repsQuery = useSalesRepsQuery(open && isSupervisor);
  const warehousesQuery = useWarehousesLookupQuery(open && isWarehouse);

  const optionsLoading = isSupervisor
    ? repsQuery.isLoading
    : isWarehouse
      ? warehousesQuery.isLoading
      : false;
  // Пока грузятся опции ИЛИ деталь с текущими закреплениями — показываем «Загрузка…»,
  // чтобы чекбоксы не появлялись до префилла (без мигания «пусто → заполнилось»).
  const loading = optionsLoading || detailQuery.isLoading;

  const options: Option[] = useMemo(() => {
    if (isSupervisor) {
      return (repsQuery.data?.data ?? []).map((u) => ({ id: u.id, label: getUserFullName(u) }));
    }
    if (isWarehouse) {
      const list = (warehousesQuery.data?.data ?? []) as Array<{ id: string; name?: string }>;
      return list.map((w) => ({ id: w.id, label: w.name ?? w.id }));
    }
    return [];
  }, [isSupervisor, isWarehouse, repsQuery.data, warehousesQuery.data]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return options;
    return options.filter((o) => o.label.toLowerCase().includes(q));
  }, [options, search]);

  // Источник префилла — загруженная деталь (с закреплениями), фолбэк — проп user.
  const source = detailQuery.data ?? user;

  // Сброс поиска при открытии диалога.
  useEffect(() => {
    if (!open) return;
    setSearch('');
  }, [open]);

  // Предзаполнение текущего набора закреплений из ДЕТАЛИ (GET /users/:id).
  // Зависимость от detailQuery.data — префилл срабатывает, когда деталь загрузилась,
  // чтобы не мигало «пусто → заполнилось». Replace-set семантика сохранена.
  useEffect(() => {
    if (!open || !source) return;
    const initial = readInitialAssignments(source, isSupervisor);
    setSelected(new Set(initial));
  }, [open, source, isSupervisor]);

  function toggle(id: string) {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  async function handleSave() {
    if (!user || !applicable) return;
    const ids = [...selected];
    const dto: AssignmentsDto = isSupervisor
      ? { supervisedRepIds: ids }
      : { warehouseIds: ids };
    try {
      await assignmentsMutation.mutateAsync({ id: user.id, dto });
      toast.success('Закрепления обновлены');
      onOpenChange(false);
    } catch (err) {
      toastApiError(err);
    }
  }

  const busy = assignmentsMutation.isPending;

  const title = isSupervisor
    ? 'Закрепления супервайзера'
    : isWarehouse
      ? 'Закрепления склада'
      : 'Закрепления';

  const description = isSupervisor
    ? 'Выберите торговых представителей, закреплённых за супервайзером.'
    : isWarehouse
      ? 'Выберите склады, закреплённые за пользователем.'
      : undefined;

  return (
    <ResponsiveDialog
      open={open}
      onOpenChange={(v) => (busy ? undefined : onOpenChange(v))}
      title={title}
      description={description}
      footer={
        applicable ? (
          <>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)} disabled={busy}>
              Отмена
            </Button>
            <Button type="button" onClick={handleSave} loading={busy}>
              Сохранить ({selected.size})
            </Button>
          </>
        ) : (
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
            Закрыть
          </Button>
        )
      }
    >
      {!applicable ? (
        <p className="text-sm text-muted-foreground">
          Закрепления доступны только для супервайзеров (торговые представители) и складских
          пользователей (склады).
        </p>
      ) : (
        <div className="space-y-3">
          <Input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={isSupervisor ? 'Поиск ТП' : 'Поиск склада'}
            disabled={busy}
          />
          {loading ? (
            <p className="text-sm text-muted-foreground">Загрузка…</p>
          ) : !filtered.length ? (
            <p className="text-sm text-muted-foreground">
              {options.length ? 'Ничего не найдено' : 'Нет доступных вариантов'}
            </p>
          ) : (
            <ScrollArea className="max-h-[50vh] rounded-md border md:max-h-80">
              <ul className="divide-y">
                {filtered.map((opt) => (
                  <li key={opt.id}>
                    <label className="flex min-h-[44px] cursor-pointer items-center gap-3 px-3 py-2 text-sm">
                      <Checkbox
                        checked={selected.has(opt.id)}
                        onCheckedChange={() => toggle(opt.id)}
                        disabled={busy}
                      />
                      <span className="line-clamp-1">{opt.label}</span>
                    </label>
                  </li>
                ))}
              </ul>
            </ScrollArea>
          )}
        </div>
      )}
    </ResponsiveDialog>
  );
}

/**
 * Пытается прочитать текущий набор закреплений из карточки пользователя.
 * Бэкенд может не отдавать их в списке — тогда вернётся пустой набор (replace-set
 * всё равно перезапишет набор целиком тем, что выбрал админ).
 */
function readInitialAssignments(user: User, isSupervisor: boolean): string[] {
  const raw = isSupervisor
    ? user.supervisedRepIds ?? user.supervisedReps
    : user.warehouseIds ?? user.warehouses;
  if (Array.isArray(raw)) {
    return raw
      .map((item) => (typeof item === 'string' ? item : isRecordWithId(item) ? item.id : undefined))
      .filter((v): v is string => typeof v === 'string');
  }
  return [];
}

function isRecordWithId(v: unknown): v is { id: string } {
  return typeof v === 'object' && v !== null && typeof (v as { id?: unknown }).id === 'string';
}
