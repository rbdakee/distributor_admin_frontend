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
});

type FormValues = z.infer<typeof schema>;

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
    formState: { errors },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: { fullName: '', role: 'sales_rep', email: '', phone: '', iin: '' },
  });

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
