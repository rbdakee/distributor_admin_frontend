import { useEffect } from 'react';
import { useForm, Controller } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { toast } from 'sonner';
import { ResponsiveDialog } from '@/components/adaptive/ResponsiveDialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { FieldError } from '@/components/ui/field-error';
import { ScrollArea } from '@/components/ui/scroll-area';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { applyFieldErrors, parseApiError, toastApiError } from '@/lib/errors';
import { getFieldErrorMessage } from '@/lib/error-messages';
import {
  getUserFullName,
  getUserRoleName,
  type UpdateUserDto,
  type User,
} from '@/api/users.api';
import { useFieldMode } from '@/features/settings/settingsQueries';
import { useUpdateUserMutation } from './queries';

/** Редактируемые роли — узкий набор без `superadmin`/без широкого `Role`. */
const EDITABLE_ROLES = ['admin', 'supervisor', 'warehouse', 'sales_rep'] as const;
type EditableRole = (typeof EDITABLE_ROLES)[number];

/** ТП управляется по телефону; веб-роли — по email. Роль может быть любой из 4. */
const ROLE_OPTIONS: { value: EditableRole; label: string }[] = [
  { value: 'admin', label: 'Администратор' },
  { value: 'supervisor', label: 'Супервайзер' },
  { value: 'warehouse', label: 'Склад' },
  { value: 'sales_rep', label: 'Торговый представитель' },
];

const schema = z.object({
  fullName: z.string().trim().min(1, 'Введите ФИО'),
  role: z.enum(['admin', 'supervisor', 'warehouse', 'sales_rep']),
  email: z.string().optional(),
  phone: z.string().optional(),
  iin: z.string().optional(),
  // Подроль ТП (Wave 26, D84); '' = «не задана», уходит на сервер как `null` (снять).
  fieldRole: z.enum(['', 'expeditor', 'preseller']),
});

type FormValues = z.infer<typeof schema>;

/** Сентинел пункта «подроль не задана» (Radix Select не принимает пустую строку). */
const FIELD_ROLE_NONE = '__none__';

interface EditUserDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  user: User | null;
}

/** A28 — Редактирование пользователя: данные + роль (PATCH /users/:id). */
export function EditUserDialog({ open, onOpenChange, user }: EditUserDialogProps) {
  const updateMutation = useUpdateUserMutation();

  const {
    register,
    handleSubmit,
    control,
    reset,
    setError,
    watch,
    formState: { errors },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      fullName: '',
      role: 'sales_rep',
      email: '',
      phone: '',
      iin: '',
      fieldRole: '',
    },
  });

  /* Режим компании (Wave 26): в `unified` подроль не действует — поле прячем. Значение
   * при этом НЕ трогаем (ключ не уходит в патч), чтобы возврат в `split` его сохранил. */
  const { isUnified } = useFieldMode();
  const role = watch('role');
  const isSalesRep = role === 'sales_rep';

  // Гидрация формы при открытии/смене пользователя.
  useEffect(() => {
    if (open && user) {
      const roleName = getUserRoleName(user) ?? 'sales_rep';
      const role: EditableRole = (EDITABLE_ROLES as readonly string[]).includes(roleName)
        ? (roleName as EditableRole)
        : 'sales_rep';
      reset({
        fullName: getUserFullName(user) === '—' ? '' : getUserFullName(user),
        role,
        email: user.email ?? '',
        phone: user.phone ?? '',
        iin: user.iin ?? '',
        fieldRole: user.fieldRole ?? '',
      });
    }
  }, [open, user, reset]);

  const onSubmit = handleSubmit(async (values) => {
    if (!user) return;
    const dto: UpdateUserDto = {
      fullName: values.fullName.trim(),
      role: values.role,
      ...(values.email ? { email: values.email.trim() } : {}),
      ...(values.phone ? { phone: values.phone.trim() } : {}),
      ...(values.iin ? { iin: values.iin.trim() } : {}),
      /* Подроль шлём ТОЛЬКО когда она вообще применима и видима: у веб-роли ключ
       * означал бы 422, а в едином режиме поля на форме нет — значит и трогать нечего.
       * '' → `null`: снять подроль безвредно и идемпотентно, гардом не отбивается. */
      ...(isSalesRep && !isUnified ? { fieldRole: values.fieldRole || null } : {}),
    };
    try {
      await updateMutation.mutateAsync({ id: user.id, dto });
      toast.success('Изменения сохранены');
      onOpenChange(false);
    } catch (err) {
      const apiError = parseApiError(err);
      if (applyFieldErrors(apiError.errors, setError)) return;
      if (apiError.code === 'DUPLICATE_PHONE') {
        setError('phone', { type: 'server', message: getFieldErrorMessage('DUPLICATE_PHONE') });
        return;
      }
      if (apiError.code === 'DUPLICATE_EMAIL') {
        setError('email', { type: 'server', message: getFieldErrorMessage('DUPLICATE_EMAIL') });
        return;
      }
      toastApiError(err);
    }
  });

  const busy = updateMutation.isPending;

  return (
    <ResponsiveDialog
      open={open}
      onOpenChange={(v) => (busy ? undefined : onOpenChange(v))}
      title="Редактировать пользователя"
      footer={
        <>
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)} disabled={busy}>
            Отмена
          </Button>
          <Button type="submit" form="edit-user-form" loading={busy}>
            Сохранить
          </Button>
        </>
      }
    >
      <form id="edit-user-form" onSubmit={onSubmit} noValidate>
        <ScrollArea className="max-h-[60vh] md:max-h-[65vh]">
          <div className="space-y-4 px-0.5 py-1">
            <div className="space-y-1.5">
              <Label htmlFor="edit-fullName">ФИО</Label>
              <Input
                id="edit-fullName"
                aria-invalid={Boolean(errors.fullName)}
                disabled={busy}
                {...register('fullName')}
              />
              <FieldError message={errors.fullName?.message} />
            </div>

            <div className="space-y-1.5">
              <Label>Роль</Label>
              <Controller
                control={control}
                name="role"
                render={({ field }) => (
                  <Select value={field.value} onValueChange={field.onChange} disabled={busy}>
                    <SelectTrigger aria-invalid={Boolean(errors.role)}>
                      <SelectValue placeholder="Выберите роль" />
                    </SelectTrigger>
                    <SelectContent>
                      {ROLE_OPTIONS.map((opt) => (
                        <SelectItem key={opt.value} value={opt.value}>
                          {opt.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              />
              <FieldError message={errors.role?.message} />
            </div>

            {isSalesRep && !isUnified && (
              <div className="space-y-1.5">
                <Label htmlFor="edit-field-role">Подроль</Label>
                <Controller
                  control={control}
                  name="fieldRole"
                  render={({ field }) => (
                    <Select
                      value={field.value || FIELD_ROLE_NONE}
                      onValueChange={(v) => field.onChange(v === FIELD_ROLE_NONE ? '' : v)}
                      disabled={busy}
                    >
                      <SelectTrigger id="edit-field-role" aria-invalid={Boolean(errors.fieldRole)}>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value={FIELD_ROLE_NONE}>Не задана (экспедитор)</SelectItem>
                        <SelectItem value="expeditor">Экспедитор</SelectItem>
                        <SelectItem value="preseller">Преселлер</SelectItem>
                      </SelectContent>
                    </Select>
                  )}
                />
                <FieldError message={errors.fieldRole?.message} />
                <p className="text-xs text-muted-foreground">
                  Действует со следующего запроса устройства — перезаходить сотруднику не
                  нужно. Правка заставит его телефон один раз пересинхронизироваться целиком,
                  поэтому не меняйте подроли массово «на попробовать». Перевод в веб-роль
                  подроль стирает.
                </p>
              </div>
            )}

            <div className="space-y-1.5">
              <Label htmlFor="edit-email">Email</Label>
              <Input
                id="edit-email"
                type="email"
                inputMode="email"
                placeholder="manager@company.kz"
                aria-invalid={Boolean(errors.email)}
                disabled={busy}
                {...register('email')}
              />
              <FieldError message={errors.email?.message} />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="edit-phone">Телефон</Label>
              <Input
                id="edit-phone"
                type="tel"
                inputMode="tel"
                placeholder="+77011234567"
                aria-invalid={Boolean(errors.phone)}
                disabled={busy}
                {...register('phone')}
              />
              <FieldError message={errors.phone?.message} />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="edit-iin">ИИН</Label>
              <Input
                id="edit-iin"
                inputMode="numeric"
                placeholder="990101300123"
                aria-invalid={Boolean(errors.iin)}
                disabled={busy}
                {...register('iin')}
              />
              <FieldError message={errors.iin?.message} />
            </div>
          </div>
        </ScrollArea>
      </form>
    </ResponsiveDialog>
  );
}
