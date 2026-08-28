import { useEffect, useState } from 'react';
import { AlertTriangle, Loader2 } from 'lucide-react';
import { ResponsiveDialog } from '@/components/adaptive/ResponsiveDialog';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { FieldError } from '@/components/ui/field-error';
import { useQuery } from '@tanstack/react-query';
import { documentsApi } from '@/api/documents.api';

interface RejectRequestDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Точка-заявка, по которой принимается решение. */
  pointId: string | undefined;
  pointName: string;
  loading?: boolean;
  onConfirm: (reason: string) => void;
}

/**
 * Диалог отказа по заявке с поля (A8/A33, `POST /points/:id/reject`, Wave 27 D91).
 *
 * Действие ОПАСНОЕ и НЕОБРАТИМОЕ: одной транзакцией точка уходит в архив и ВСЕ её
 * открытые заказы становятся «Отклонён». Отменить нечем — обратного перехода нет, а
 * повторный вызов вернёт 422. Поэтому подтверждение обязательно (решение владельца),
 * основание обязательно, а предупреждение про каскад пользователь видит ДО нажатия.
 *
 * ⚠ Про долг пишем отдельно и честно: каскад отклоняет заказы в статусе «Новый», а
 * частично отгруженный заказ тоже числится «Новым». Его шапка станет «Отклонён», но долг
 * за уже привезённый товар останется на точке — отказ дебиторку не двигает вовсе, снять
 * её можно только возвратом товара (BP 10), вручную.
 *
 * Число открытых заказов считаем ОДНИМ запросом и только при открытом диалоге: в ленте
 * заявок такой колонки нет намеренно (бэкенд не отдаёт признак в списке точек, это
 * стоило бы запроса на строку).
 */
export function RejectRequestDialog({
  open,
  onOpenChange,
  pointId,
  pointName,
  loading = false,
  onConfirm,
}: RejectRequestDialogProps) {
  const [reason, setReason] = useState('');
  const [touched, setTouched] = useState(false);

  useEffect(() => {
    if (open) return;
    setReason('');
    setTouched(false);
  }, [open]);

  /* Сколько заказов упадёт вместе с заявкой. Ответ не блокирует отказ: если счётчик не
   * доехал, предупреждение показываем без числа — оно всё равно верно.
   *
   * Считаем по длине выдачи: пагинация бэкенда — `{data, hasNextPage}`, поля `total` в
   * ней нет. Лимит 100 — потолок бэкенда (выше → 422); у точки-заявки открытых заказов
   * столько не бывает, но если выдача упёрлась в страницу, честно пишем «более 100». */
  const openOrders = useQuery({
    queryKey: ['points', 'openOrders', pointId ?? ''] as const,
    queryFn: () =>
      documentsApi.list({ docType: 'order', pointId, status: 'new', page: 1, limit: 100 }),
    enabled: Boolean(open && pointId),
    staleTime: 0,
  });
  const openOrdersCount = openOrders.data ? openOrders.data.data.length : undefined;
  const openOrdersCapped = openOrders.data?.hasNextPage ?? false;

  const trimmed = reason.trim();
  const reasonError = touched && !trimmed ? 'Укажите основание отказа' : undefined;

  function submit() {
    setTouched(true);
    if (!trimmed || loading) return;
    onConfirm(trimmed);
  }

  return (
    <ResponsiveDialog
      open={open}
      onOpenChange={(v) => (loading ? undefined : onOpenChange(v))}
      title="Отклонить заявку"
      description={`Точка «${pointName}» будет отправлена в архив. Действие необратимо.`}
      footer={
        <>
          <Button
            type="button"
            variant="outline"
            onClick={() => onOpenChange(false)}
            disabled={loading}
          >
            Отмена
          </Button>
          <Button type="button" variant="destructive" onClick={submit} disabled={loading}>
            {loading && <Loader2 className="animate-spin" />}
            Отклонить заявку
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <div className="flex gap-2 rounded-md border border-destructive/40 bg-destructive/5 p-3">
          <AlertTriangle className="mt-0.5 size-4 shrink-0 text-destructive" aria-hidden="true" />
          <div className="space-y-1 text-sm">
            <p className="font-medium text-destructive">
              {openOrdersCount == null
                ? 'Открытые заказы точки будут отклонены автоматически'
                : openOrdersCount === 0
                  ? 'Открытых заказов у точки нет'
                  : `Будет отклонено заказов: ${openOrdersCapped ? 'более 100' : openOrdersCount}`}
            </p>
            <p className="text-muted-foreground">
              Отмена невозможна: вернуть заявку в работу нечем. Если по точке уже был
              частичный завоз, долг за привезённый товар останется — отказ дебиторку не
              списывает, её снимает только возврат товара.
            </p>
          </div>
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="reject-reason">
            Основание <span className="text-destructive">*</span>
          </Label>
          <Textarea
            id="reject-reason"
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            onBlur={() => setTouched(true)}
            placeholder="Например: дубликат существующей точки, заведена ошибочно"
            aria-invalid={Boolean(reasonError)}
            disabled={loading}
          />
          <FieldError message={reasonError} />
          <p className="text-xs text-muted-foreground">Попадёт в журнал аудита.</p>
        </div>
      </div>
    </ResponsiveDialog>
  );
}
