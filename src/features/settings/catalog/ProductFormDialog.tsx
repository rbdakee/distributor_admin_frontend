import { useEffect } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { FieldError } from '@/components/ui/field-error';
import { MoneyInput } from '@/components/form/MoneyInput';
import { ResponsiveDialog } from '@/components/adaptive/ResponsiveDialog';
import { applyFieldErrors, parseApiError, toastApiError } from '@/lib/errors';
import { isValidQtyInput, parseQty } from '@/lib/qty';
import type { CreateProductDto, Product, UpdateProductDto } from '@/api/catalog.api';
import { useCreateProduct, useUpdateProduct } from './queries';

/**
 * Схема формы товара. Цена хранится строкой minor-единиц (тиыны): MoneyInput сам
 * валидирует ввод в ₸ и кладёт сюда minor-строку (пусто/ноль → '' | '0'), а схема
 * требует ненулевое целое. Кратность — целое строкой (мин. 1).
 */
const productSchema = z.object({
  name: z.string().trim().min(1, 'Введите название'),
  // MoneyInput кладёт сюда minor-строку; '' трактуем как незаполненную цену.
  priceMinor: z
    .string()
    .min(1, 'Введите цену')
    .refine((v) => v !== '0', 'Введите цену')
    .refine((v) => /^-?\d+$/.test(v), 'Некорректная цена'),
  multiplicity: z
    .string()
    .trim()
    .min(1, 'Введите кратность')
    .refine((v) => isValidQtyInput(v), 'Только целое число')
    .refine((v) => BigInt(parseQty(v)) >= 1n, 'Минимум 1'),
  unit: z.string().trim().optional(),
  sku: z.string().trim().optional(),
});

type ProductForm = z.infer<typeof productSchema>;

interface ProductFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Товар для редактирования; отсутствует → режим создания. */
  product?: Product | null;
}

/** Значения формы из товара (для режима редактирования) или дефолты. */
function toFormValues(product?: Product | null): ProductForm {
  return {
    name: product?.name ?? '',
    priceMinor: product?.priceMinor ?? '',
    multiplicity:
      product?.multiplicityUnits != null ? String(product.multiplicityUnits) : '1',
    unit: product?.unit ?? '',
    sku: product?.sku ?? '',
  };
}

/** Диалог создания/редактирования товара (A26). RHF + Zod + серверные ошибки на поля. */
export function ProductFormDialog({ open, onOpenChange, product }: ProductFormDialogProps) {
  const isEdit = Boolean(product);
  const createMutation = useCreateProduct();
  const updateMutation = useUpdateProduct();

  const {
    control,
    register,
    handleSubmit,
    reset,
    setError,
    formState: { errors },
  } = useForm<ProductForm>({
    resolver: zodResolver(productSchema),
    defaultValues: toFormValues(product),
  });

  // При каждом открытии/смене товара — синхронизируем значения формы.
  useEffect(() => {
    if (open) reset(toFormValues(product));
  }, [open, product, reset]);

  const busy = createMutation.isPending || updateMutation.isPending;

  const onSubmit = handleSubmit(async (values) => {
    const multiplicityUnits = Number(parseQty(values.multiplicity));
    try {
      if (isEdit && product) {
        const dto: UpdateProductDto = {
          name: values.name.trim(),
          priceMinor: values.priceMinor,
          multiplicityUnits,
          unit: values.unit?.trim() || undefined,
          sku: values.sku?.trim() || undefined,
        };
        await updateMutation.mutateAsync({ id: product.id, dto });
        toast.success('Товар обновлён');
      } else {
        const dto: CreateProductDto = {
          name: values.name.trim(),
          priceMinor: values.priceMinor,
          multiplicityUnits,
          unit: values.unit?.trim() || undefined,
          sku: values.sku?.trim() || undefined,
        };
        await createMutation.mutateAsync(dto);
        toast.success('Товар создан');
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
      title={isEdit ? 'Редактировать товар' : 'Новый товар'}
      description="Товары заводятся только в каталоге — вне каталога продажа невозможна."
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
          <Button type="submit" form="product-form" loading={busy}>
            {isEdit ? 'Сохранить' : 'Создать'}
          </Button>
        </>
      }
    >
      <form id="product-form" onSubmit={onSubmit} noValidate className="space-y-4">
        <div className="space-y-1.5">
          <Label htmlFor="product-name">Название</Label>
          <Input
            id="product-name"
            placeholder="Вода питьевая 5л"
            aria-invalid={Boolean(errors.name)}
            disabled={busy}
            {...register('name')}
          />
          <FieldError message={errors.name?.message} />
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="product-price">Цена</Label>
          <Controller
            control={control}
            name="priceMinor"
            render={({ field }) => (
              <MoneyInput
                id="product-price"
                valueMinor={field.value || '0'}
                onChangeMinor={field.onChange}
                placeholder="0"
                disabled={busy}
                error={errors.priceMinor?.message}
              />
            )}
          />
          <FieldError message={errors.priceMinor?.message} />
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <Label htmlFor="product-multiplicity">Кратность</Label>
            <Input
              id="product-multiplicity"
              inputMode="numeric"
              placeholder="1"
              className="tabular-nums"
              aria-invalid={Boolean(errors.multiplicity)}
              disabled={busy}
              {...register('multiplicity')}
            />
            <FieldError message={errors.multiplicity?.message} />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="product-unit">Ед. изм.</Label>
            <Input
              id="product-unit"
              placeholder="шт"
              aria-invalid={Boolean(errors.unit)}
              disabled={busy}
              {...register('unit')}
            />
            <FieldError message={errors.unit?.message} />
          </div>
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="product-sku">Артикул</Label>
          <Input
            id="product-sku"
            placeholder="SKU-001"
            aria-invalid={Boolean(errors.sku)}
            disabled={busy}
            {...register('sku')}
          />
          <FieldError message={errors.sku?.message} />
        </div>
      </form>
    </ResponsiveDialog>
  );
}
