import { useEffect, useMemo } from 'react';
import { useForm, Controller } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { toast } from 'sonner';
import { ResponsiveDialog } from '@/components/adaptive/ResponsiveDialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Checkbox } from '@/components/ui/checkbox';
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
import { getUserFullName, type CreateUserDto, type User } from '@/api/users.api';
import { useFieldMode } from '@/features/settings/settingsQueries';
import {
  useCreateUserMutation,
  usePointsLookupQuery,
  useSupervisorsQuery,
} from './queries';

type AccountType = 'sales_rep' | 'web';

/**
 * Схема формы создания пользователя. Зависит от типа аккаунта:
 * - sales_rep: phone + iin + опц. supervisorId/pointIds (без email);
 * - web: email + role ∈ admin/supervisor/warehouse (без phone/iin).
 */
const schema = z
  .object({
    accountType: z.enum(['sales_rep', 'web']),
    fullName: z.string().trim().min(1, 'Введите ФИО'),
    // sales_rep
    phone: z.string().optional(),
    iin: z.string().optional(),
    supervisorId: z.string().optional(),
    pointIds: z.array(z.string()).optional(),
    // Подроль ТП (Wave 26, D84); '' = не назначать (уходит как отсутствие ключа).
    fieldRole: z.enum(['', 'expeditor', 'preseller']).optional(),
    // web
    email: z.string().optional(),
    webRole: z.enum(['admin', 'supervisor', 'warehouse']).optional(),
  })
  .superRefine((val, ctx) => {
    if (val.accountType === 'sales_rep') {
      if (!val.phone?.trim()) {
        ctx.addIssue({ code: z.ZodIssueCode.custom, path: ['phone'], message: 'Введите телефон' });
      }
      const iin = val.iin?.trim() ?? '';
      if (!iin) {
        ctx.addIssue({ code: z.ZodIssueCode.custom, path: ['iin'], message: 'Введите ИИН' });
      } else if (!/^\d{12}$/.test(iin)) {
        ctx.addIssue({ code: z.ZodIssueCode.custom, path: ['iin'], message: 'ИИН — 12 цифр' });
      }
    } else {
      const email = val.email?.trim() ?? '';
      if (!email) {
        ctx.addIssue({ code: z.ZodIssueCode.custom, path: ['email'], message: 'Введите email' });
      } else if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) {
        ctx.addIssue({ code: z.ZodIssueCode.custom, path: ['email'], message: 'Некорректный email' });
      }
      if (!val.webRole) {
        ctx.addIssue({ code: z.ZodIssueCode.custom, path: ['webRole'], message: 'Выберите роль' });
      }
    }
  });

type FormValues = z.infer<typeof schema>;

/** Сентинел пункта «подроль не задана» (Radix Select не принимает пустую строку). */
const FIELD_ROLE_NONE = '__none__';

const WEB_ROLE_OPTIONS: { value: 'admin' | 'supervisor' | 'warehouse'; label: string }[] = [
  { value: 'admin', label: 'Администратор' },
  { value: 'supervisor', label: 'Супервайзер' },
  { value: 'warehouse', label: 'Склад' },
];

interface CreateUserDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

/** A28 — Создание пользователя: ТП (phone+ИИН) либо веб-роль (email+роль). */
export function CreateUserDialog({ open, onOpenChange }: CreateUserDialogProps) {
  const createMutation = useCreateUserMutation();

  const {
    register,
    handleSubmit,
    control,
    watch,
    reset,
    setError,
    formState: { errors },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      accountType: 'sales_rep',
      fullName: '',
      phone: '',
      iin: '',
      supervisorId: '',
      pointIds: [],
      fieldRole: '',
      email: '',
      webRole: undefined,
    },
  });

  const accountType = watch('accountType') as AccountType;
  const isSalesRep = accountType === 'sales_rep';
  /* Режим компании (Wave 26): в `unified` подроли не действуют — поле не показываем.
   * Диалог живёт на A28, экран admin-only, поэтому чтение настроек здесь легально. */
  const { isUnified } = useFieldMode();
  const isPreseller = watch('fieldRole') === 'preseller';

  // Подгружаем справочники только когда нужны (ТП-режим и диалог открыт).
  const supervisorsQuery = useSupervisorsQuery(open && isSalesRep);
  const pointsQuery = usePointsLookupQuery(open && isSalesRep);

  const supervisors = supervisorsQuery.data?.data ?? [];
  const points = useMemo(
    () => (pointsQuery.data?.data ?? []) as Array<{ id: string; name?: string }>,
    [pointsQuery.data],
  );

  // Сброс формы при каждом открытии.
  useEffect(() => {
    if (open) {
      reset({
        accountType: 'sales_rep',
        fullName: '',
        phone: '',
        iin: '',
        supervisorId: '',
        pointIds: [],
        fieldRole: '',
        email: '',
        webRole: undefined,
      });
    }
  }, [open, reset]);

  const onSubmit = handleSubmit(async (values) => {
    const dto: CreateUserDto =
      values.accountType === 'sales_rep'
        ? {
            role: 'sales_rep',
            fullName: values.fullName.trim(),
            phone: (values.phone ?? '').trim(),
            iin: (values.iin ?? '').trim(),
            ...(values.fieldRole ? { fieldRole: values.fieldRole } : {}),
            ...(values.supervisorId ? { supervisorId: values.supervisorId } : {}),
            /* Пикер точек скрыт у преселлера (§4.1): `pointIds` вешает точки как
             * ЭКСПЕДИТОРА, и офис получил бы преселлера с пустым pull'ом. */
            ...(values.pointIds && values.pointIds.length && !isPreseller
              ? { pointIds: values.pointIds }
              : {}),
          }
        : {
            role: values.webRole as 'admin' | 'supervisor' | 'warehouse',
            fullName: values.fullName.trim(),
            email: (values.email ?? '').trim(),
          };

    try {
      const created = await createMutation.mutateAsync(dto);
      toast.success(`Пользователь ${getUserFullName(created as User)} создан`);
      onOpenChange(false);
    } catch (err) {
      const apiError = parseApiError(err);
      // 422 с картой errors{поле→ключ} — на поля формы.
      if (applyFieldErrors(apiError.errors, setError)) return;
      // DUPLICATE_* приходит как code без errors-карты — подсветим нужное поле сами.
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

  const busy = createMutation.isPending;

  return (
    <ResponsiveDialog
      open={open}
      onOpenChange={(v) => (busy ? undefined : onOpenChange(v))}
      title="Новый пользователь"
      description="Тип аккаунта определяет способ входа: ТП — по телефону, веб-роль — по email."
      footer={
        <>
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)} disabled={busy}>
            Отмена
          </Button>
          <Button type="submit" form="create-user-form" loading={busy}>
            Создать
          </Button>
        </>
      }
    >
      <form id="create-user-form" onSubmit={onSubmit} noValidate>
        <ScrollArea className="max-h-[60vh] md:max-h-[65vh]">
          <div className="space-y-4 px-0.5 py-1">
            {/* Переключатель типа аккаунта */}
            <Controller
              control={control}
              name="accountType"
              render={({ field }) => (
                <div className="space-y-1.5">
                  <Label>Тип аккаунта</Label>
                  <div className="grid grid-cols-2 gap-2">
                    <Button
                      type="button"
                      variant={field.value === 'sales_rep' ? 'default' : 'outline'}
                      onClick={() => field.onChange('sales_rep')}
                      disabled={busy}
                    >
                      Торговый представитель
                    </Button>
                    <Button
                      type="button"
                      variant={field.value === 'web' ? 'default' : 'outline'}
                      onClick={() => field.onChange('web')}
                      disabled={busy}
                    >
                      Веб-роль (офис)
                    </Button>
                  </div>
                </div>
              )}
            />

            {/* ФИО — общее поле */}
            <div className="space-y-1.5">
              <Label htmlFor="fullName">ФИО</Label>
              <Input
                id="fullName"
                placeholder="Иванов Иван Иванович"
                aria-invalid={Boolean(errors.fullName)}
                disabled={busy}
                {...register('fullName')}
              />
              <FieldError message={errors.fullName?.message} />
            </div>

            {isSalesRep ? (
              <>
                <div className="space-y-1.5">
                  <Label htmlFor="phone">Телефон</Label>
                  <Input
                    id="phone"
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
                  <Label htmlFor="iin">ИИН</Label>
                  <Input
                    id="iin"
                    inputMode="numeric"
                    placeholder="990101300123"
                    aria-invalid={Boolean(errors.iin)}
                    disabled={busy}
                    {...register('iin')}
                  />
                  <FieldError message={errors.iin?.message} />
                </div>

                <div className="space-y-1.5">
                  <Label>Супервайзер (необязательно)</Label>
                  <Controller
                    control={control}
                    name="supervisorId"
                    render={({ field }) => (
                      <Select
                        value={field.value || undefined}
                        onValueChange={field.onChange}
                        disabled={busy || supervisorsQuery.isLoading}
                      >
                        <SelectTrigger aria-invalid={Boolean(errors.supervisorId)}>
                          <SelectValue
                            placeholder={
                              supervisorsQuery.isLoading ? 'Загрузка…' : 'Не закреплять'
                            }
                          />
                        </SelectTrigger>
                        <SelectContent>
                          {/* Пустой список супервайзеров — заглушка вместо пустой панели */}
                          {!supervisorsQuery.isLoading && supervisors.length === 0 && (
                            <div className="px-3 py-2 text-sm text-muted-foreground">Нет данных</div>
                          )}
                          {supervisors.map((sv) => (
                            <SelectItem key={sv.id} value={sv.id}>
                              {getUserFullName(sv)}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    )}
                  />
                  <FieldError message={errors.supervisorId?.message} />
                </div>

                {!isUnified && (
                  <div className="space-y-1.5">
                    <Label htmlFor="user-field-role">Подроль</Label>
                    <Controller
                      control={control}
                      name="fieldRole"
                      render={({ field }) => (
                        <Select
                          value={field.value || FIELD_ROLE_NONE}
                          onValueChange={(v) => field.onChange(v === FIELD_ROLE_NONE ? '' : v)}
                          disabled={busy}
                        >
                          <SelectTrigger id="user-field-role" aria-invalid={Boolean(errors.fieldRole)}>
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
                      Экспедитор возит товар, преселлер только собирает заказы. Подроль
                      действует со следующего запроса устройства — перезаходить сотруднику не
                      нужно, но правка заставит его телефон один раз пересинхронизироваться
                      целиком.
                    </p>
                  </div>
                )}

                {!isPreseller && (
                <div className="space-y-1.5">
                  <Label>Точки (необязательно)</Label>
                  <Controller
                    control={control}
                    name="pointIds"
                    render={({ field }) => {
                      const selected = new Set(field.value ?? []);
                      const toggle = (id: string) => {
                        const next = new Set(selected);
                        if (next.has(id)) next.delete(id);
                        else next.add(id);
                        field.onChange([...next]);
                      };
                      if (pointsQuery.isLoading) {
                        return <p className="text-sm text-muted-foreground">Загрузка точек…</p>;
                      }
                      if (!points.length) {
                        return (
                          <p className="text-sm text-muted-foreground">Нет доступных точек</p>
                        );
                      }
                      return (
                        <ScrollArea className="max-h-40 rounded-md border">
                          <ul className="divide-y">
                            {points.map((p) => (
                              <li key={p.id}>
                                <label className="flex min-h-[44px] cursor-pointer items-center gap-3 px-3 py-2 text-sm">
                                  <Checkbox
                                    checked={selected.has(p.id)}
                                    onCheckedChange={() => toggle(p.id)}
                                    disabled={busy}
                                  />
                                  <span className="line-clamp-1">{p.name ?? p.id}</span>
                                </label>
                              </li>
                            ))}
                          </ul>
                        </ScrollArea>
                      );
                    }}
                  />
                </div>
                )}
                {isPreseller && (
                  <p className="rounded-md border border-dashed p-3 text-xs text-muted-foreground">
                    Точки преселлеру назначаются в карточке точки (поле «Преселлер»): здесь
                    они привязались бы как к экспедитору. До назначения точек список у
                    преселлера будет пуст — это норма, а не сбой.
                  </p>
                )}
              </>
            ) : (
              <>
                <div className="space-y-1.5">
                  <Label htmlFor="email">Email</Label>
                  <Input
                    id="email"
                    type="email"
                    inputMode="email"
                    autoComplete="off"
                    placeholder="manager@company.kz"
                    aria-invalid={Boolean(errors.email)}
                    disabled={busy}
                    {...register('email')}
                  />
                  <FieldError message={errors.email?.message} />
                </div>

                <div className="space-y-1.5">
                  <Label>Роль</Label>
                  <Controller
                    control={control}
                    name="webRole"
                    render={({ field }) => (
                      <Select
                        value={field.value}
                        onValueChange={field.onChange}
                        disabled={busy}
                      >
                        <SelectTrigger aria-invalid={Boolean(errors.webRole)}>
                          <SelectValue placeholder="Выберите роль" />
                        </SelectTrigger>
                        <SelectContent>
                          {WEB_ROLE_OPTIONS.map((opt) => (
                            <SelectItem key={opt.value} value={opt.value}>
                              {opt.label}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    )}
                  />
                  <FieldError message={errors.webRole?.message} />
                </div>

                <p className="text-sm text-muted-foreground">
                  Пароль не задаётся здесь — пользователю придёт письмо со ссылкой для входа.
                </p>
              </>
            )}
          </div>
        </ScrollArea>
      </form>
    </ResponsiveDialog>
  );
}
