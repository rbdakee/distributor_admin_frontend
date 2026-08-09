import { useEffect, useMemo, useState } from 'react';
import { toast } from 'sonner';
import { Plus, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { FieldError } from '@/components/ui/field-error';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { QtyInput } from '@/components/form/QtyInput';
import { ResponsiveDialog } from '@/components/adaptive/ResponsiveDialog';
import { parseApiError, toastApiError } from '@/lib/errors';
import type { VanItemQtyDto } from '@/api/vanInventory.api';
import {
  useProductsLookup,
  useRefreshVanInventory,
  useVanLoad,
  useWarehousesLookup,
} from '../queries';
import { toProductOptions, toWarehouseOptions, isPositiveQty } from '../lib';

interface LoadDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  repId: string;
}

/** Строка ввода: товар + количество (локальный uid для key). */
interface LineItem {
  uid: string;
  productId: string;
  qtyMinor: string;
}

let uidSeq = 0;
const newLine = (): LineItem => ({ uid: `l${uidSeq++}`, productId: '', qtyMinor: '0' });

/**
 * A22 — диалог «Выдача со склада»: товар уходит со склада в машину ТП.
 * POST /van-inventory/:repId/load.
 *
 * ⚠ С Wave 16 это СЦЕПЛЕННАЯ ПРОВОДКА (ADR D64): склад обязателен, одна транзакция
 * списывает товар со склада и приходует его ТП. Без склада бэкенд отвечает полевой
 * `422` — поэтому кнопка неактивна, пока склад не выбран.
 */
export function LoadDialog({ open, onOpenChange, repId }: LoadDialogProps) {
  const products = useProductsLookup(open);
  const productOptions = useMemo(() => toProductOptions(products.data?.data), [products.data]);
  const warehouses = useWarehousesLookup(open);
  const warehouseOptions = useMemo(
    () => toWarehouseOptions(warehouses.data?.data),
    [warehouses.data],
  );
  const mutation = useVanLoad(repId);
  const refreshVanInventory = useRefreshVanInventory();

  const [warehouseId, setWarehouseId] = useState('');
  const [warehouseError, setWarehouseError] = useState<string | undefined>(undefined);
  const [lines, setLines] = useState<LineItem[]>([newLine()]);
  const [submitted, setSubmitted] = useState(false);

  useEffect(() => {
    if (open) {
      setLines([newLine()]);
      setWarehouseId('');
      setWarehouseError(undefined);
      setSubmitted(false);
    }
  }, [open]);

  const busy = mutation.isPending;
  const optById = useMemo(
    () => Object.fromEntries(productOptions.map((o) => [o.id, o])),
    [productOptions],
  );

  function patchLine(uid: string, patch: Partial<LineItem>) {
    setLines((prev) => prev.map((l) => (l.uid === uid ? { ...l, ...patch } : l)));
  }
  function removeLine(uid: string) {
    setLines((prev) => (prev.length > 1 ? prev.filter((l) => l.uid !== uid) : prev));
  }

  /** Ошибка строки (показывается после попытки отправки). */
  function lineError(l: LineItem): string | undefined {
    if (!submitted) return undefined;
    if (!l.productId) return 'Выберите товар';
    if (!isPositiveQty(l.qtyMinor)) return 'Количество больше нуля';
    return undefined;
  }

  // Дубли товара недопустимы (бэкенд агрегирует по productId).
  const hasDuplicates = useMemo(() => {
    const ids = lines.map((l) => l.productId).filter(Boolean);
    return new Set(ids).size !== ids.length;
  }, [lines]);

  async function handleSubmit() {
    setSubmitted(true);
    if (busy) return;
    const invalid = lines.some((l) => lineError(l) !== undefined) || lines.every((l) => !l.productId);
    if (invalid || hasDuplicates || !warehouseId) return;

    const items: VanItemQtyDto[] = lines
      .filter((l) => l.productId && isPositiveQty(l.qtyMinor))
      .map((l) => ({ productId: l.productId, qtyMinor: l.qtyMinor }));

    try {
      await mutation.mutateAsync({ warehouseId, items });
      toast.success('Товар выдан ТП со склада');
      onOpenChange(false);
    } catch (err) {
      const apiErr = parseApiError(err);
      // Склад пропал/заархивировали, пока диалог был открыт. Ключ `errors.warehouseId`
      // (склад лежит в ТЕЛЕ запроса) адресует ошибку прямо на селектор.
      if (apiErr.status === 404 && apiErr.code === 'WAREHOUSE_NOT_FOUND') {
        setWarehouseError('Склад недоступен — возможно, его перевели в архив. Выберите другой');
        void warehouses.refetch();
        return;
      }
      // ТП удалили / перевели в другую роль или компанию, пока диалог был открыт —
      // повторять запрос бессмысленно, закрываем и даём экрану перечитать реестр.
      if (apiErr.status === 404 && apiErr.code === 'USER_NOT_FOUND') {
        toast.error('Торговый представитель больше не доступен — список обновлён');
        refreshVanInventory();
        onOpenChange(false);
        return;
      }
      if (apiErr.status === 422 && apiErr.code === 'INSUFFICIENT_WAREHOUSE_STOCK') {
        toast.error('На складе не хватает товара — уменьшите количество или выберите другой склад');
        return;
      }
      toastApiError(err);
    }
  }

  return (
    <ResponsiveDialog
      open={open}
      onOpenChange={(v) => (busy ? undefined : onOpenChange(v))}
      title="Выдача товара ТП со склада"
      description="Товар списывается с выбранного склада и приходуется в машину ТП одной операцией."
      footer={
        <>
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)} disabled={busy}>
            Отмена
          </Button>
          <Button
            type="button"
            onClick={handleSubmit}
            loading={busy}
            disabled={busy || !warehouseId}
          >
            Выдать
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        {/* Склад-источник: обязателен (Wave 16) — без него бэкенд отвечает 422. */}
        <div className="space-y-1.5">
          <Label htmlFor="load-warehouse">Склад-источник</Label>
          <Select
            value={warehouseId || undefined}
            onValueChange={(v) => {
              setWarehouseId(v);
              setWarehouseError(undefined);
            }}
            disabled={busy || warehouses.isLoading}
          >
            <SelectTrigger id="load-warehouse" className="w-full">
              <SelectValue
                placeholder={warehouses.isLoading ? 'Загрузка…' : 'Выберите склад'}
              />
            </SelectTrigger>
            <SelectContent>
              {!warehouses.isLoading && warehouseOptions.length === 0 && (
                <div className="px-3 py-2 text-sm text-muted-foreground">Нет складов</div>
              )}
              {warehouseOptions.map((o) => (
                <SelectItem key={o.id} value={o.id}>
                  {o.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <FieldError
            message={warehouseError ?? (submitted && !warehouseId ? 'Выберите склад' : undefined)}
          />
        </div>

        {hasDuplicates && submitted && (
          <FieldError message="Товар повторяется — объедините строки" />
        )}

        {lines.map((l) => {
          const opt = l.productId ? optById[l.productId] : undefined;
          return (
            <div key={l.uid} className="space-y-2 rounded-lg border bg-card p-3">
              <div className="flex items-end gap-2">
                <div className="min-w-0 flex-1 space-y-1.5">
                  <Label htmlFor={`load-prod-${l.uid}`}>Товар</Label>
                  <Select
                    value={l.productId || undefined}
                    onValueChange={(v) => patchLine(l.uid, { productId: v })}
                    disabled={busy || products.isLoading}
                  >
                    <SelectTrigger id={`load-prod-${l.uid}`} className="w-full">
                      <SelectValue placeholder={products.isLoading ? 'Загрузка…' : 'Выберите товар'} />
                    </SelectTrigger>
                    <SelectContent>
                      {/* Пустой список товаров — заглушка вместо пустой панели */}
                      {!products.isLoading && productOptions.length === 0 && (
                        <div className="px-3 py-2 text-sm text-muted-foreground">Нет товаров</div>
                      )}
                      {productOptions.map((o) => (
                        <SelectItem key={o.id} value={o.id}>
                          {o.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  onClick={() => removeLine(l.uid)}
                  disabled={busy || lines.length <= 1}
                  aria-label="Удалить строку"
                >
                  <Trash2 />
                </Button>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor={`load-qty-${l.uid}`}>
                  Количество{opt?.unit ? `, ${opt.unit}` : ''}
                </Label>
                <QtyInput
                  id={`load-qty-${l.uid}`}
                  value={l.qtyMinor}
                  onChange={(qty) => patchLine(l.uid, { qtyMinor: qty })}
                  disabled={busy}
                  error={lineError(l)}
                />
                <FieldError message={lineError(l)} />
              </div>
            </div>
          );
        })}

        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => setLines((prev) => [...prev, newLine()])}
          disabled={busy}
        >
          <Plus />
          Добавить товар
        </Button>
      </div>
    </ResponsiveDialog>
  );
}
