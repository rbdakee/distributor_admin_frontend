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
  Counterparty,
  CreateCounterpartyDto,
  UpdateCounterpartyDto,
} from '@/api/catalog.api';
import { useCreateCounterparty, useUpdateCounterparty } from './queries';

/** Схема формы контрагента. Обязательно только имя; остальное — опционально. */
const counterpartySchema = z.object({
  name: z.string().trim().min(1, 'Введите название'),
  bin: z.string().trim().optional(),
  phone: z.string().trim().optional(),
  address: z.string().trim().optional(),
  note: z.string().trim().optional(),
});

type CounterpartyForm = z.infer<typeof counterpartySchema>;

interface CounterpartyFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Контрагент для редактирования; отсутствует → режим создания. */
  counterparty?: Counterparty | null;
}

function toFormValues(cp?: Counterparty | null): CounterpartyForm {
  return {
    name: cp?.name ?? '',
    bin: cp?.bin ?? '',
    phone: cp?.phone ?? '',
    address: cp?.address ?? '',
    note: cp?.note ?? '',
  };
}

/** Диалог создания/редактирования контрагента (A26). */
export function CounterpartyFormDialog({
  open,
  onOpenChange,
  counterparty,
}: CounterpartyFormDialogProps) {
  const isEdit = Boolean(counterparty);
  const createMutation = useCreateCounterparty();
  const updateMutation = useUpdateCounterparty();

  const {
    register,
    handleSubmit,
    reset,
    setError,
    formState: { errors },
  } = useForm<CounterpartyForm>({
    resolver: zodResolver(counterpartySchema),
    defaultValues: toFormValues(counterparty),
  });

  useEffect(() => {
    if (open) reset(toFormValues(counterparty));
  }, [open, counterparty, reset]);

  const busy = createMutation.isPending || updateMutation.isPending;

  const onSubmit = handleSubmit(async (values) => {
    const payload = {
      name: values.name.trim(),
      bin: values.bin?.trim() || undefined,
      phone: values.phone?.trim() || undefined,
      address: values.address?.trim() || undefined,
      note: values.note?.trim() || undefined,
    };
    try {
      if (isEdit && counterparty) {
        await updateMutation.mutateAsync({
          id: counterparty.id,
          dto: payload satisfies UpdateCounterpartyDto,
        });
        toast.success('Контрагент обновлён');
      } else {
        await createMutation.mutateAsync(payload satisfies CreateCounterpartyDto);
        toast.success('Контрагент создан');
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
      title={isEdit ? 'Редактировать контрагента' : 'Новый контрагент'}
      footer={
        <>
          <Button
            type="button"
            variant="outline"
            onClick={() => onOpenChange(false)}
            disabled={busy}
          >
            Отмена
          </Button>
          <Button type="submit" form="counterparty-form" loading={busy}>
            {isEdit ? 'Сохранить' : 'Создать'}
          </Button>
        </>
      }
    >
      <form id="counterparty-form" onSubmit={onSubmit} noValidate className="space-y-4">
        <div className="space-y-1.5">
          <Label htmlFor="cp-name">Название</Label>
          <Input
            id="cp-name"
            placeholder="ТОО Ромашка"
            aria-invalid={Boolean(errors.name)}
            disabled={busy}
            {...register('name')}
          />
          <FieldError message={errors.name?.message} />
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <Label htmlFor="cp-bin">БИН/ИИН</Label>
            <Input
              id="cp-bin"
              inputMode="numeric"
              placeholder="123456789012"
              className="tabular-nums"
              aria-invalid={Boolean(errors.bin)}
              disabled={busy}
              {...register('bin')}
            />
            <FieldError message={errors.bin?.message} />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="cp-phone">Телефон</Label>
            <Input
              id="cp-phone"
              type="tel"
              inputMode="tel"
              placeholder="+77001234567"
              aria-invalid={Boolean(errors.phone)}
              disabled={busy}
              {...register('phone')}
            />
            <FieldError message={errors.phone?.message} />
          </div>
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="cp-address">Адрес</Label>
          <Input
            id="cp-address"
            placeholder="г. Алматы, ул. Абая 1"
            aria-invalid={Boolean(errors.address)}
            disabled={busy}
            {...register('address')}
          />
          <FieldError message={errors.address?.message} />
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="cp-note">Заметка</Label>
          <Textarea
            id="cp-note"
            placeholder="Постоянный клиент"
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
