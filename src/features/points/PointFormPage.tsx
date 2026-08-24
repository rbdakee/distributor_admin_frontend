import { useEffect, useMemo, useRef } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useNavigate, useParams } from 'react-router-dom';
import { toast } from 'sonner';
import { ArrowLeft, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { FieldError } from '@/components/ui/field-error';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { MapPicker } from '@/components/form/MapPicker';
import { TableSkeleton } from '@/components/feedback/TableSkeleton';
import { ErrorState } from '@/components/feedback/ErrorState';
import { applyFieldErrors, parseApiError, toastApiError } from '@/lib/errors';
import { getRole, canDo } from '@/lib/scope';
import { useAuthStore } from '@/features/auth/store';
import type { CreatePointDto } from '@/api/points.api';
import {
  usePoint,
  useCreatePoint,
  useUpdatePoint,
  usePointLifecycle,
  useSalesRepsLookup,
  useSupervisorsLookup,
  useChecklistsLookup,
} from './queries';
import { toUserOptions, getContact } from './lib';
import { UserSelect } from './UserSelect';

/** Опциональный «пустой» id для несвязанных селектов (Radix value ≠ ''). */
const NONE = '__none__';

/**
 * Схема формы точки. Все доменно-обязательные поля для активации (адрес/регион/
 * координаты/закрепления) на этапе создания мягкие — бэкенд проверит их при activate
 * (422 POINT_REQUIRED_FIELDS). Жёстко требуем только `name`.
 */
/**
 * Опциональное целое-в-строке из текстового инпута (дни): пусто → ок (значение не
 * отправляется), иначе только цифры в диапазоне [0..365]. Числовые поля держим
 * строкой (как в каталоге товаров) — парсим при сборке DTO, без z.input/z.output-расхождения.
 */
const optionalDays = z
  .string()
  .trim()
  .refine((v) => v === '' || /^\d+$/.test(v), 'Только целое число')
  .refine((v) => v === '' || Number(v) <= 365, 'Не больше 365')
  .optional();

const schema = z.object({
  name: z.string().min(1, 'Введите название'),
  address: z.string().optional(),
  region: z.string().optional(),
  lat: z.number().optional(),
  lng: z.number().optional(),
  contactName: z.string().optional(),
  contactPhone: z.string().optional(),
  salesRepId: z.string().optional(),
  supervisorId: z.string().optional(),
  defaultPaymentTermDays: optionalDays,
  checklistId: z.string().optional(),
  checkupFrequencyDays: optionalDays,
});

type FormValues = z.infer<typeof schema>;

/** Карта серверных полей точки → поля формы (для подсветки POINT_REQUIRED_FIELDS). */
const SERVER_FIELD_MAP: Record<string, keyof FormValues> = {
  name: 'name',
  address: 'address',
  region: 'region',
  lat: 'lat',
  lng: 'lng',
  salesRepId: 'salesRepId',
  supervisorId: 'supervisorId',
  defaultPaymentTermDays: 'defaultPaymentTermDays',
  checklistId: 'checklistId',
};

/** A9 — Создание / редактирование точки (общая форма для /points/new и /points/:id/edit). */
export function PointFormPage() {
  const navigate = useNavigate();
  const { id } = useParams<{ id: string }>();
  const isEdit = Boolean(id);
  const role = getRole(useAuthStore((s) => s.user));
  const allowed = canDo('points.lifecycle', role); // admin-only

  const detail = usePoint(isEdit ? id : undefined);
  const createMut = useCreatePoint();
  const updateMut = useUpdatePoint();
  const lifecycle = usePointLifecycle();

  const reps = useSalesRepsLookup();
  const supervisors = useSupervisorsLookup();
  const checklists = useChecklistsLookup();
  const repOptions = useMemo(() => toUserOptions(reps.data?.data), [reps.data]);
  const supervisorOptions = useMemo(() => toUserOptions(supervisors.data?.data), [supervisors.data]);
  const checklistOptions = useMemo(() => {
    const list = (checklists.data?.data ?? []) as Array<Record<string, unknown>>;
    return list.map((c) => ({
      id: String(c.id ?? ''),
      label: String(c.title ?? c.name ?? c.id ?? ''),
    }));
  }, [checklists.data]);

  const {
    register,
    handleSubmit,
    control,
    reset,
    setError,
    watch,
    setValue,
    formState: { errors, isDirty },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      name: '',
      address: '',
      region: '',
      contactName: '',
      contactPhone: '',
      salesRepId: undefined,
      supervisorId: undefined,
      defaultPaymentTermDays: '',
      checklistId: undefined,
      checkupFrequencyDays: '',
    },
  });

  /* Точка, для которой форма уже предзаполнена: повторный reset запрещён, иначе
   * фоновый рефетч лукапа (например после CHECKLIST_NOT_FOUND) затёр бы правки. */
  const prefilledFor = useRef<string | null>(null);

  /**
   * Предзаполнение формы карточкой точки.
   *
   * ⚠ Ждём загрузки ЛУКАПОВ: Radix Select запоминает подпись выбранного пункта в момент, когда
   * значение выставлено, и не пересчитывает её, если совпадающий `SelectItem` появился позже.
   * Сброс формы до прихода опций оставлял пикер на «Не назначен» при реально назначенном
   * чек-листе — а форма шлёт `checkup` всегда, то есть сохранение снимало бы чек-лист с точки.
   */
  useEffect(() => {
    if (!isEdit || !detail.data) return;
    if (checklists.isLoading || reps.isLoading || supervisors.isLoading) return;
    if (prefilledFor.current === detail.data.id) return;
    prefilledFor.current = detail.data.id;
    const p = detail.data;
    const contact = getContact(p);
    reset({
      name: p.name ?? '',
      address: p.address ?? '',
      region: p.region ?? '',
      lat: typeof p.lat === 'number' ? p.lat : undefined,
      lng: typeof p.lng === 'number' ? p.lng : undefined,
      contactName: contact.name ?? '',
      contactPhone: contact.phone ?? '',
      salesRepId: p.salesRepId ?? undefined,
      supervisorId: p.supervisorId ?? undefined,
      defaultPaymentTermDays:
        typeof p.defaultPaymentTermDays === 'number' ? String(p.defaultPaymentTermDays) : '',
      checklistId: p.checklistId ?? undefined,
      checkupFrequencyDays:
        typeof p.checkupFrequencyDays === 'number' ? String(p.checkupFrequencyDays) : '',
    });
  }, [
    isEdit,
    detail.data,
    reset,
    checklists.isLoading,
    reps.isLoading,
    supervisors.isLoading,
  ]);

  /** Собирает DTO из значений формы (пустые строки → undefined; дни — строка→число). */
  function buildDto(values: FormValues): CreatePointDto {
    const dto: CreatePointDto = { name: values.name.trim() };
    if (values.address?.trim()) dto.address = values.address.trim();
    if (values.region?.trim()) dto.region = values.region.trim();
    if (typeof values.lat === 'number') dto.lat = values.lat;
    if (typeof values.lng === 'number') dto.lng = values.lng;
    if (values.salesRepId) dto.salesRepId = values.salesRepId;
    if (values.supervisorId) dto.supervisorId = values.supervisorId;

    const term = values.defaultPaymentTermDays?.trim();
    if (term) dto.defaultPaymentTermDays = Number(term);

    const name = values.contactName?.trim();
    const phone = values.contactPhone?.trim();
    if (name || phone) dto.contact = { ...(name ? { name } : {}), ...(phone ? { phone } : {}) };

    /* Чекап шлём ВСЕГДА — форма предзаполнена текущими значениями точки, поэтому объект
     * описывает состояние целиком. Бэкенд разворачивает `checkup` в плоские поля через
     * `?? null`, значит пустой объект = «чек-лист снят» — иначе выбранный пользователем
     * вариант «Не назначен» молча ничего не делал бы (поле просто не уходило в патч).
     * Побочного эффекта у повторной отправки ТОГО ЖЕ чек-листа нет: требование чекапа
     * считается от последнего чекапа ПО ЭТОМУ чек-листу (D78), отдельного срока не хранится. */
    const freq = values.checkupFrequencyDays?.trim();
    dto.checkup = {
      ...(values.checklistId ? { checklistId: values.checklistId } : {}),
      ...(freq ? { frequencyDays: Number(freq) } : {}),
    };
    return dto;
  }

  /** Разложить серверную карту errors на поля формы (POINT_REQUIRED_FIELDS). */
  function applyServerErrors(serverErrors: Record<string, string> | undefined): boolean {
    if (!serverErrors) return false;
    const mapped: Record<string, string> = {};
    for (const [field, key] of Object.entries(serverErrors)) {
      const formField = SERVER_FIELD_MAP[field] ?? field;
      mapped[formField] = key;
    }
    return applyFieldErrors(mapped, setError);
  }

  /** Сохранение (create/update). При activate=true — после сохранения активирует точку. */
  async function persist(values: FormValues, activate: boolean) {
    const dto = buildDto(values);
    try {
      const saved = isEdit && id ? await updateMut.mutateAsync({ id, dto }) : await createMut.mutateAsync(dto);
      const savedId = saved?.id ?? id;

      if (activate && savedId) {
        try {
          await lifecycle.mutateAsync({ id: savedId, action: 'activate' });
          toast.success('Точка сохранена и активирована');
          navigate(`/points/${savedId}`);
          return;
        } catch (actErr) {
          const apiErr = parseApiError(actErr);
          // 422 POINT_REQUIRED_FIELDS → подсветить недостающие поля формы.
          if (apiErr.status === 422 && (apiErr.code === 'POINT_REQUIRED_FIELDS' || apiErr.errors)) {
            const hadFields = applyServerErrors(apiErr.errors);
            toast.error('Точка сохранена, но не активирована: заполните обязательные поля и координаты');
            if (!hadFields) toastApiError(actErr);
            // Остаёмся на форме редактирования (точка уже создана).
            if (!isEdit && savedId) navigate(`/points/${savedId}/edit`, { replace: true });
            return;
          }
          toastApiError(actErr);
          if (!isEdit && savedId) navigate(`/points/${savedId}/edit`, { replace: true });
          return;
        }
      }

      toast.success(isEdit ? 'Изменения сохранены' : 'Точка создана');
      navigate(savedId ? `/points/${savedId}` : '/points');
    } catch (err) {
      const apiErr = parseApiError(err);
      /* Wave 24 (D78): чек-лист исчез или был заархивирован, пока форма была открыта —
       * точка НЕ создана и НЕ пропатчена (проверка стоит до записи, частичного эффекта нет).
       * Перезапрашиваем лукап, чтобы из пикера ушёл мёртвый вариант, и снимаем выбор. */
      if (apiErr.code === 'CHECKLIST_NOT_FOUND') {
        setValue('checklistId', undefined, { shouldDirty: false });
        void checklists.refetch();
        applyServerErrors(apiErr.errors ?? { checklistId: 'CHECKLIST_NOT_FOUND' });
        toast.error('Чек-лист больше недоступен — выберите другой из обновлённого списка');
        return;
      }
      const hadFields = applyServerErrors(apiErr.errors);
      if (!hadFields) toastApiError(err);
    }
  }

  const onSaveDraft = handleSubmit((values) => persist(values, false));
  const onSaveActivate = handleSubmit((values) => persist(values, true));

  const busy = createMut.isPending || updateMut.isPending || lifecycle.isPending;

  // Доступ: только admin. Прочие роли — заглушка (UI прячет, бэкенд добивает 403).
  if (!allowed) {
    return (
      <ErrorState message="Создание и редактирование точек доступно только администратору." />
    );
  }

  if (isEdit && detail.isLoading) {
    return <TableSkeleton rows={6} cols={2} />;
  }
  if (isEdit && detail.isError) {
    return <ErrorState error={detail.error} onRetry={() => detail.refetch()} />;
  }

  const lat = watch('lat');
  const lng = watch('lng');

  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <div className="flex items-center gap-2">
        <Button variant="ghost" size="icon" onClick={() => navigate(-1)} aria-label="Назад">
          <ArrowLeft />
        </Button>
        <h1 className="text-xl font-semibold sm:text-2xl">
          {isEdit ? 'Редактирование точки' : 'Новая точка'}
        </h1>
      </div>

      <form className="space-y-6" noValidate onSubmit={onSaveDraft}>
        {/* ─── Реквизиты ─── */}
        <section className="space-y-4 rounded-lg border bg-card p-4">
          <h2 className="text-sm font-semibold text-muted-foreground">Реквизиты</h2>

          <div className="space-y-1.5">
            <Label htmlFor="name">
              Название <span className="text-destructive">*</span>
            </Label>
            <Input id="name" aria-invalid={Boolean(errors.name)} disabled={busy} {...register('name')} />
            <FieldError message={errors.name?.message} />
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="address">Адрес</Label>
              <Input id="address" aria-invalid={Boolean(errors.address)} disabled={busy} {...register('address')} />
              <FieldError message={errors.address?.message} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="region">Регион</Label>
              <Input id="region" aria-invalid={Boolean(errors.region)} disabled={busy} {...register('region')} />
              <FieldError message={errors.region?.message} />
            </div>
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="contactName">Контактное лицо</Label>
              <Input id="contactName" disabled={busy} {...register('contactName')} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="contactPhone">Телефон</Label>
              <Input id="contactPhone" type="tel" inputMode="tel" disabled={busy} {...register('contactPhone')} />
            </div>
          </div>
        </section>

        {/* ─── Координаты (MapPicker на всю ширину) ─── */}
        <section className="space-y-2 rounded-lg border bg-card p-4">
          <h2 className="text-sm font-semibold text-muted-foreground">Координаты</h2>
          <MapPicker
            lat={typeof lat === 'number' ? lat : undefined}
            lng={typeof lng === 'number' ? lng : undefined}
            onChange={({ lat: nlat, lng: nlng }) => {
              setValue('lat', nlat, { shouldDirty: true });
              setValue('lng', nlng, { shouldDirty: true });
            }}
          />
          <FieldError message={errors.lat?.message || errors.lng?.message} />
        </section>

        {/* ─── Закрепления и срок оплаты ─── */}
        <section className="space-y-4 rounded-lg border bg-card p-4">
          <h2 className="text-sm font-semibold text-muted-foreground">Закрепления</h2>
          <div className="grid gap-4 md:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="salesRepId">Торговый представитель</Label>
              <Controller
                control={control}
                name="salesRepId"
                render={({ field }) => (
                  <UserSelect
                    id="salesRepId"
                    value={field.value}
                    onChange={(v) => field.onChange(v)}
                    options={repOptions}
                    placeholder="Выберите ТП"
                    loading={reps.isLoading}
                    disabled={busy}
                    aria-invalid={Boolean(errors.salesRepId)}
                  />
                )}
              />
              <FieldError message={errors.salesRepId?.message} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="supervisorId">Супервайзер</Label>
              <Controller
                control={control}
                name="supervisorId"
                render={({ field }) => (
                  <UserSelect
                    id="supervisorId"
                    value={field.value}
                    onChange={(v) => field.onChange(v)}
                    options={supervisorOptions}
                    placeholder="Выберите супервайзера"
                    loading={supervisors.isLoading}
                    disabled={busy}
                    aria-invalid={Boolean(errors.supervisorId)}
                  />
                )}
              />
              <FieldError message={errors.supervisorId?.message} />
            </div>
          </div>

          <div className="space-y-1.5 md:w-1/2">
            <Label htmlFor="defaultPaymentTermDays">Срок оплаты по умолчанию (дней)</Label>
            <Input
              id="defaultPaymentTermDays"
              type="number"
              inputMode="numeric"
              min={0}
              aria-invalid={Boolean(errors.defaultPaymentTermDays)}
              disabled={busy}
              {...register('defaultPaymentTermDays')}
            />
            <FieldError message={errors.defaultPaymentTermDays?.message} />
          </div>
        </section>

        {/* ─── Чекап ─── */}
        <section className="space-y-4 rounded-lg border bg-card p-4">
          <h2 className="text-sm font-semibold text-muted-foreground">Чекап</h2>
          <div className="grid gap-4 md:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="checklistId">Чек-лист</Label>
              <Controller
                control={control}
                name="checklistId"
                render={({ field }) => (
                  <Select
                    value={field.value && field.value.length > 0 ? field.value : NONE}
                    onValueChange={(v) => field.onChange(v === NONE ? undefined : v)}
                    disabled={busy || checklists.isLoading}
                  >
                    <SelectTrigger id="checklistId">
                      <SelectValue placeholder={checklists.isLoading ? 'Загрузка…' : 'Выберите чек-лист'} />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value={NONE}>Не назначен</SelectItem>
                      {checklistOptions.map((c) => (
                        <SelectItem key={c.id} value={c.id}>
                          {c.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              />
              <FieldError message={errors.checklistId?.message} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="checkupFrequencyDays">Частота (дней)</Label>
              <Input
                id="checkupFrequencyDays"
                type="number"
                inputMode="numeric"
                min={0}
                disabled={busy}
                {...register('checkupFrequencyDays')}
              />
              <FieldError message={errors.checkupFrequencyDays?.message} />
            </div>
          </div>
        </section>

        {/* ─── Действия ─── */}
        <div className="flex flex-col gap-2 sm:flex-row sm:justify-end">
          <Button type="button" variant="outline" onClick={() => navigate(-1)} disabled={busy}>
            Отмена
          </Button>
          <Button type="submit" variant="secondary" disabled={busy}>
            {busy && <Loader2 className="animate-spin" />}
            {isEdit ? 'Сохранить' : 'Сохранить как черновик'}
          </Button>
          <Button type="button" onClick={onSaveActivate} disabled={busy}>
            {busy && <Loader2 className="animate-spin" />}
            Сохранить и активировать
          </Button>
        </div>
        {isEdit && !isDirty && (
          <p className="text-right text-xs text-muted-foreground">Нет несохранённых изменений</p>
        )}
      </form>
    </div>
  );
}
