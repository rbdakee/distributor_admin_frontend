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
import type { VanCounter, VanItemQtyDto } from '@/api/vanInventory.api';
import { useProductsLookup, useVanHandover, useWarehousesLookup } from '../queries';
import {
  toProductOptions,
  toWarehouseOptions,
  isPositiveQty,
  COUNTER_OPTIONS,
  counterLabel,
} from '../lib';

interface HandoverDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  repId: string;
}

interface LineItem {
  uid: string;
  productId: string;
  qtyMinor: string;
  /** Из какого счётчика списывать — обычный остаток или «к возврату» (Wave 14). */
  counter: VanCounter;
}

let uidSeq = 0;
const newLine = (): LineItem => ({
  uid: `h${uidSeq++}`,
  productId: '',
  qtyMinor: '0',
  counter: 'onHand',
});

/** Ключ строки для контроля дублей: пара «товар + счётчик», а не один товар. */
const lineKey = (l: LineItem) => `${l.productId}|${l.counter}`;

/**
 * A22 — диалог «Сдача на склад»: вывод товара из машины ТП.
 * POST /van-inventory/:repId/handover, 422 INSUFFICIENT_VAN_STOCK.
 *
 * ⚠ С Wave 16 ручка СЦЕПЛЕНА СО СКЛАДОМ (ADR D64): склад обязателен, одна транзакция
 * приходует товар на склад и списывает его у ТП. Отдельная приёмка на A21 для этого
 * больше не нужна — это была бы вторая, лишняя проводка.
 *
 * ⚠ С Wave 14 у каждой строки есть ВЫБОР СЧЁТЧИКА: без него возвратный товар вывести
 * невозможно — запрос либо упрётся в 422 (в остатке машины его нет), либо спишет чужой
 * остаток и оставит «к возврату» висеть.
 *
 * Одна позиция = один счётчик, поэтому сдать по одному товару и обычный, и возвратный
 * остаток — это ДВЕ строки с одинаковым товаром. Бэкенд это принимает (проводка на каждую
 * позицию, всё в одной транзакции), дублем считается только повтор пары «товар + счётчик».
 * Складу обе категории приходуются одинаково (`receipt+`, D60).
 */
export function HandoverDialog({ open, onOpenChange, repId }: HandoverDialogProps) {
  const products = useProductsLookup(open);
  const productOptions = useMemo(() => toProductOptions(products.data?.data), [products.data]);
  const warehouses = useWarehousesLookup(open);
  const warehouseOptions = useMemo(
    () => toWarehouseOptions(warehouses.data?.data),
    [warehouses.data],
  );
  const mutation = useVanHandover(repId);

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

  function lineError(l: LineItem): string | undefined {
    if (!submitted) return undefined;
    if (!l.productId) return 'Выберите товар';
    if (!isPositiveQty(l.qtyMinor)) return 'Количество больше нуля';
    return undefined;
  }

  /* Дубль — только повтор ПАРЫ «товар + счётчик»: один товар в двух категориях допустим. */
  const hasDuplicates = useMemo(() => {
    const keys = lines.filter((l) => l.productId).map(lineKey);
    return new Set(keys).size !== keys.length;
  }, [lines]);

  async function handleSubmit() {
    setSubmitted(true);
    if (busy) return;
    const invalid = lines.some((l) => lineError(l) !== undefined) || lines.every((l) => !l.productId);
    if (invalid || hasDuplicates || !warehouseId) return;

    const items: VanItemQtyDto[] = lines
      .filter((l) => l.productId && isPositiveQty(l.qtyMinor))
      .map((l) => ({ productId: l.productId, qtyMinor: l.qtyMinor, counter: l.counter }));

    try {
      await mutation.mutateAsync({ warehouseId, items });
      toast.success('Товар сдан на склад');
      onOpenChange(false);
    } catch (err) {
      const apiErr = parseApiError(err);
      // Склад пропал/заархивировали, пока диалог был открыт (ключ `errors.warehouseId`).
      if (apiErr.status === 404 && apiErr.code === 'WAREHOUSE_NOT_FOUND') {
        setWarehouseError('Склад недоступен — возможно, его перевели в архив. Выберите другой');
        void warehouses.refetch();
        return;
      }
      if (apiErr.status === 422 && apiErr.code === 'INSUFFICIENT_VAN_STOCK') {
        // Счётчик в ошибке бэкенд не называет — подсказываем по составу формы.
        const counters = [...new Set(lines.filter((l) => l.productId).map((l) => l.counter))];
        const where =
          counters.length === 1 ? ` (${counterLabel(counters[0])})` : ' — проверьте оба счётчика';
        toast.error(`Недостаточно остатка у ТП для сдачи${where} — уменьшите количество`);
        return;
      }
      toastApiError(err);
    }
  }

  return (
    <ResponsiveDialog
      open={open}
      onOpenChange={(v) => (busy ? undefined : onOpenChange(v))}
      title="Сдача товара на склад"
      description="Товар списывается у ТП и приходуется на выбранный склад одной операцией. Категорию выбирайте по каждой строке."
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
            Сдать на склад
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        {/* Склад-приёмник: обязателен (Wave 16) — без него бэкенд отвечает 422. */}
        <div className="space-y-1.5">
          <Label htmlFor="ho-warehouse">Склад-приёмник</Label>
          <Select
            value={warehouseId || undefined}
            onValueChange={(v) => {
              setWarehouseId(v);
              setWarehouseError(undefined);
            }}
            disabled={busy || warehouses.isLoading}
          >
            <SelectTrigger id="ho-warehouse" className="w-full">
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
          <FieldError message="Товар с той же категорией повторяется — объедините строки" />
        )}

        {lines.map((l) => {
          const opt = l.productId ? optById[l.productId] : undefined;
          return (
            <div key={l.uid} className="space-y-2 rounded-lg border bg-card p-3">
              <div className="flex items-end gap-2">
                <div className="min-w-0 flex-1 space-y-1.5">
                  <Label htmlFor={`ho-prod-${l.uid}`}>Товар</Label>
                  <Select
                    value={l.productId || undefined}
                    onValueChange={(v) => patchLine(l.uid, { productId: v })}
                    disabled={busy || products.isLoading}
                  >
                    <SelectTrigger id={`ho-prod-${l.uid}`} className="w-full">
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
                <Label htmlFor={`ho-counter-${l.uid}`}>Категория</Label>
                <Select
                  value={l.counter}
                  onValueChange={(v) => patchLine(l.uid, { counter: v as VanCounter })}
                  disabled={busy}
                >
                  <SelectTrigger id={`ho-counter-${l.uid}`} className="w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {COUNTER_OPTIONS.map((o) => (
                      <SelectItem key={o.value} value={o.value}>
                        {o.label} — {o.hint}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor={`ho-qty-${l.uid}`}>
                  Количество{opt?.unit ? `, ${opt.unit}` : ''}
                </Label>
                <QtyInput
                  id={`ho-qty-${l.uid}`}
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
