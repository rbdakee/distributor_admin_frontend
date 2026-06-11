import { useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { FieldError } from '@/components/ui/field-error';
import { ResponsiveDialog } from '@/components/adaptive/ResponsiveDialog';
import { applyFieldErrors, parseApiError, toastApiError } from '@/lib/errors';
import type {
  CreateWarehouseDto,
  UpdateWarehouseDto,
  Warehouse,
} from '@/api/warehouses.api';
import { useCreateWarehouse, useUpdateWarehouse } from './queries';

/**
 * Схема формы склада. Имя обязательно; адрес/регион/заметка опциональны;
 * координаты — необязательные числа (диапазон lat/lng валидируем мягко).
 * Пустые строки координат → не отправляем поле.
 */
const coordField = (max: number) =>
  z
    .string()
    .trim()
    .optional()
    .refine((v) => !v || /^-?\d+(\.\d+)?$/.test(v), 'Только число')
    .refine((v) => !v || Math.abs(Number(v)) <= max, `Диапазон ±${max}`);

const warehouseSchema = z.object({
  name: z.string().trim().min(1, 'Введите название'),
  address: z.string().trim().optional(),
  region: z.string().trim().optional(),
  note: z.string().trim().optional(),
  lat: coordField(90),
  lng: coordField(180),
});

type WarehouseForm = z.infer<typeof warehouseSchema>;

interface WarehouseFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Склад для редактирования; отсутствует/null → режим создания. */
  warehouse?: Warehouse | null;
}

function toFormValues(w?: Warehouse | null): WarehouseForm {
  return {
    name: w?.name ?? '',
    address: w?.address ?? '',
    region: w?.region ?? '',
    note: w?.note ?? '',
    lat: w?.lat != null ? String(w.lat) : '',
    lng: w?.lng != null ? String(w.lng) : '',
  };
}

/** Диалог создания/редактирования склада (A21). Admin only. RHF + Zod + серверные ошибки. */
export function WarehouseFormDialog({ open, onOpenChange, warehouse }: WarehouseFormDialogProps) {
  const isEdit = Boolean(warehouse);
  const createMutation = useCreateWarehouse();
  const updateMutation = useUpdateWarehouse();

  const {
    register,
    handleSubmit,
    reset,
    setError,
    formState: { errors },
  } = useForm<WarehouseForm>({
    resolver: zodResolver(warehouseSchema),
    defaultValues: toFormValues(warehouse),
  });

  useEffect(() => {
    if (open) reset(toFormValues(warehouse));
  }, [open, warehouse, reset]);

  const busy = createMutation.isPending || updateMutation.isPending;

  const onSubmit = handleSubmit(async (values) => {
    const base = {
      name: values.name.trim(),
      address: values.address?.trim() || undefined,
      region: values.region?.trim() || undefined,
      note: values.note?.trim() || undefined,
      lat: values.lat ? Number(values.lat) : undefined,
      lng: values.lng ? Number(values.lng) : undefined,
    };
    try {
      if (isEdit && warehouse) {
        const dto: UpdateWarehouseDto = base;
        await updateMutation.mutateAsync({ id: warehouse.id, dto });
        toast.success('Склад обновлён');
      } else {
        const dto: CreateWarehouseDto = base;
        await createMutation.mutateAsync(dto);
        toast.success('Склад создан');
      }
      onOpenChange(false);
    } catch (err) {
      const apiError = parseApiError(err);
      const hadFieldErrors = applyFieldErrors(apiError.errors, setError);
      if (!hadFieldErrors) toastApiError(err);
    }
  });

  return (
    <ResponsiveDialog
      open={open}
      onOpenChange={(v) => {
        if (!busy) onOpenChange(v);
      }}
      title={isEdit ? 'Редактировать склад' : 'Новый склад'}
      description="Склад — точка хранения остатков. Координаты опциональны."
      footer={
        <>
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)} disabled={busy}>
            Отмена
          </Button>
          <Button type="submit" form="warehouse-form" loading={busy}>
            {isEdit ? 'Сохранить' : 'Создать'}
          </Button>
        </>
      }
    >
      <form id="warehouse-form" onSubmit={onSubmit} noValidate className="space-y-4">
        <div className="space-y-1.5">
          <Label htmlFor="wh-name">Название</Label>
          <Input
            id="wh-name"
            placeholder="Центральный склад"
            aria-invalid={Boolean(errors.name)}
            disabled={busy}
            {...register('name')}
          />
          <FieldError message={errors.name?.message} />
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="wh-address">Адрес</Label>
          <Input
            id="wh-address"
            placeholder="ул. Промышленная 10, г. Алматы"
            aria-invalid={Boolean(errors.address)}
            disabled={busy}
            {...register('address')}
          />
          <FieldError message={errors.address?.message} />
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="wh-region">Регион</Label>
          <Input
            id="wh-region"
            placeholder="Алматы"
            aria-invalid={Boolean(errors.region)}
            disabled={busy}
            {...register('region')}
          />
          <FieldError message={errors.region?.message} />
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <Label htmlFor="wh-lat">Широта</Label>
            <Input
              id="wh-lat"
              inputMode="decimal"
              placeholder="43.238"
              className="tabular-nums"
              aria-invalid={Boolean(errors.lat)}
              disabled={busy}
              {...register('lat')}
            />
            <FieldError message={errors.lat?.message} />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="wh-lng">Долгота</Label>
            <Input
              id="wh-lng"
              inputMode="decimal"
              placeholder="76.888"
              className="tabular-nums"
              aria-invalid={Boolean(errors.lng)}
              disabled={busy}
              {...register('lng')}
            />
            <FieldError message={errors.lng?.message} />
          </div>
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="wh-note">Заметка</Label>
          <Textarea
            id="wh-note"
            placeholder="Произвольная заметка о складе"
            aria-invalid={Boolean(errors.note)}
            disabled={busy}
            {...register('note')}
          />
          <FieldError message={errors.note?.message} />
        </div>
      </form>
    </ResponsiveDialog>
  );
}
