import { useEffect, useRef, useState } from 'react';
import { ResponsiveDialog } from '@/components/adaptive/ResponsiveDialog';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { Textarea } from '@/components/ui/textarea';
import { FieldError } from '@/components/ui/field-error';
import { MoneyInput } from '@/components/form/MoneyInput';
import { LIMIT_NOT_SET_HINT, OVERDUE_LIMIT_HINT } from '@/lib/block-reason';
import { Info, Loader2 } from 'lucide-react';
import { usePointFresh } from '../queries';

/** Подтверждённые значения диалога: оба лимита + основание. */
export interface LimitDialogResult {
  creditLimitMinor: string;
  /** `null` — сброс на лимит компании; строка — свой лимит просрочки точки. */
  overdueLimitMinor: string | null;
  reason: string;
}

interface LimitDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Точка, чьи лимиты меняем: карточка перечитывается на каждое открытие. */
  pointId: string | undefined;
  loading?: boolean;
  onConfirm: (result: LimitDialogResult) => void;
}

/**
 * Диалог изменения лимитов точки (A8/A20, PATCH /points/:id/limit).
 *
 * Ручка ОДНА на два лимита (Wave 20 §0): `creditLimitMinor` обязателен всегда, даже когда
 * пользователь пришёл менять только лимит просрочки. Поэтому диалог не доверяет значениям
 * из строки ленты/списка, а перечитывает карточку точки при каждом открытии (`usePointFresh`)
 * и до её загрузки не даёт отправить форму — иначе устаревшее число затрёт живой кредитный
 * лимит. Основание ОБЯЗАТЕЛЬНО (K7: домен требует непустой reason, иначе 422 REASON_REQUIRED) —
 * пустой ввод блокирует отправку (а не ловит 422).
 *
 * Лимит просрочки — три состояния домена; переключатель «действует лимит компании» шлёт `null`
 * (сброс на фолбэк), выключенный — свою minor-строку. Адаптив: Dialog≥md / bottom-Sheet<md.
 */
export function LimitDialog({
  open,
  onOpenChange,
  pointId,
  loading = false,
  onConfirm,
}: LimitDialogProps) {
  const point = usePointFresh(pointId, open);
  const card = point.data;

  const [minor, setMinor] = useState('0');
  const [overdueMinor, setOverdueMinor] = useState('0');
  /** true → у точки нет своего лимита просрочки (действует лимит компании). */
  const [companyOverdue, setCompanyOverdue] = useState(true);
  const [reason, setReason] = useState('');
  const [touched, setTouched] = useState(false);
  /** Значения уже подставлены для текущего открытия — второй раз не перетираем. */
  const [prefilled, setPrefilled] = useState(false);
  /** Момент открытия: предзаполнять можно ТОЛЬКО карточкой, прочитанной уже после него. */
  const openedAt = useRef(0);

  useEffect(() => {
    openedAt.current = open ? Date.now() : 0;
    if (open) return;
    // Закрылись — обнуляем и суммы: иначе следующее открытие (другая точка, карточки в кэше
    // ещё нет) держало бы на экране деньги ПРЕДЫДУЩЕЙ точки под заголовком новой.
    setPrefilled(false);
    setMinor('0');
    setOverdueMinor('0');
    setCompanyOverdue(true);
    setReason('');
    setTouched(false);
  }, [open]);

  /*
   * Предзаполняем СВЕЖЕЙ карточкой (не строкой ленты) — но ровно один раз за открытие:
   * фоновый рефетч той же карточки прилетает новым объектом и иначе стирал бы уже
   * введённые пользователем суммы и основание.
   */
  useEffect(() => {
    if (!open || prefilled || !card) return;
    /*
     * Ключ кэша здесь ОБЩИЙ с `usePoint`, поэтому в первом же рендере прилетает карточка,
     * залежавшаяся в кэше (та же, что показывает страница). Предзаполнять форму ею нельзя:
     * рефетч придёт позже, а защёлка `prefilled` его уже не пропустит — и в PATCH уйдёт
     * устаревший кредитный лимит, молча затерев живой (Wave 20 §0, главная ловушка волны).
     * Поэтому ждём данные, полученные ПОСЛЕ открытия диалога.
     */
    if (point.dataUpdatedAt < openedAt.current) return;
    setReason('');
    setTouched(false);
    setMinor(card.creditLimitMinor && card.creditLimitMinor !== '0' ? card.creditLimitMinor : '0');
    const own = card.overdueLimitMinor ?? null;
    setCompanyOverdue(own === null);
    setOverdueMinor(own && own !== '0' ? own : '0');
    setPrefilled(true);
  }, [open, card, prefilled, point.dataUpdatedAt]);

  const isMoney = (v: string) => /^\d+$/.test(v);

  const amountError = touched && !isMoney(minor) ? 'Укажите корректную сумму' : undefined;
  const overdueError =
    touched && !companyOverdue && !isMoney(overdueMinor) ? 'Укажите корректную сумму' : undefined;

  // Кредитный лимит ещё не задан: бэкенд не принимает null на PATCH /limit → сброс невозможен.
  const notSetYet = card ? card.creditLimitMinor == null : false;

  // Основание обязательно (K7) — пустой/пробельный reason не даёт подтвердить.
  const trimmedReason = reason.trim();
  const reasonError = touched && trimmedReason.length === 0 ? 'Укажите основание' : undefined;

  // Пока карточка не прочитана И не подставлена в форму, отправлять нечего: в теле обязан
  // быть АКТУАЛЬНЫЙ кредитный лимит, а не то, что осталось от кэша или прошлого открытия.
  const cardPending = point.isLoading || point.isFetching || !card || !prefilled;
  const canSubmit = !loading && !cardPending && trimmedReason.length > 0;

  function handleConfirm() {
    if (!canSubmit) return;
    if (!isMoney(minor) || (!companyOverdue && !isMoney(overdueMinor)) || !trimmedReason) {
      setTouched(true);
      return;
    }
    onConfirm({
      creditLimitMinor: minor,
      overdueLimitMinor: companyOverdue ? null : overdueMinor,
      reason: trimmedReason,
    });
  }

  return (
    <ResponsiveDialog
      open={open}
      onOpenChange={(v) => (loading ? undefined : onOpenChange(v))}
      title="Изменить лимиты точки"
      description="Кредитный лимит, лимит просрочки и основание попадут в журнал аудита."
      footer={
        <>
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)} disabled={loading}>
            Отмена
          </Button>
          <Button type="button" onClick={handleConfirm} disabled={!canSubmit}>
            {(loading || cardPending) && <Loader2 className="animate-spin" />}
            Сохранить
          </Button>
        </>
      }
    >
      {point.isError ? (
        <p className="text-sm text-destructive">
          Не удалось прочитать карточку точки — изменить лимиты сейчас нельзя. Закройте диалог и
          повторите.
        </p>
      ) : (
        <div className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="limit-amount">Кредитный лимит</Label>
            <MoneyInput
              id="limit-amount"
              valueMinor={minor}
              onChangeMinor={setMinor}
              disabled={loading || cardPending}
              error={amountError}
            />
            <FieldError message={amountError} />
            {notSetYet && (
              <p className="flex gap-1.5 text-xs text-muted-foreground">
                <Info className="mt-0.5 size-3.5 shrink-0" aria-hidden />
                <span>{LIMIT_NOT_SET_HINT}</span>
              </p>
            )}
          </div>

          {/* Отдельная секция: рядом с кредитным лимитом «лимит компании» иначе читается как
              «лимит компании вообще», а речь только про просрочку. */}
          <div className="space-y-1.5 border-t pt-4">
            <h3 className="text-sm font-semibold">Лимит просрочки</h3>
            <p className="text-xs text-muted-foreground">
              Это не кредитный лимит выше — он ограничивает просроченный долг точки.
            </p>
            <div className="flex items-center justify-between gap-3 pt-1">
              <Label htmlFor="limit-overdue-company">Действует лимит просрочки компании</Label>
              <Switch
                id="limit-overdue-company"
                checked={companyOverdue}
                onCheckedChange={setCompanyOverdue}
                disabled={loading || cardPending}
              />
            </div>
            {!companyOverdue && (
              <>
                <Label htmlFor="limit-overdue" className="text-muted-foreground">
                  Свой лимит просрочки
                </Label>
                <MoneyInput
                  id="limit-overdue"
                  valueMinor={overdueMinor}
                  onChangeMinor={setOverdueMinor}
                  disabled={loading || cardPending}
                  error={overdueError}
                />
                <FieldError message={overdueError} />
              </>
            )}
            <p className="flex gap-1.5 text-xs text-muted-foreground">
              <Info className="mt-0.5 size-3.5 shrink-0" aria-hidden />
              <span>{OVERDUE_LIMIT_HINT}</span>
            </p>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="limit-reason">
              Основание
              <span className="text-destructive"> *</span>
            </Label>
            <Textarea
              id="limit-reason"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              /*
               * Ошибку основания показываем только по попытке отправки, а не по потере фокуса:
               * диалог автофокусирует это поле (остальные до загрузки карточки заблокированы),
               * и blur-валидация выдавала «Укажите основание» ещё до того, как пользователь
               * его коснулся. Лишняя строка сдвигала центрированный диалог на 13px вверх и
               * съедала первый клик по переключателю лимита компании.
               */
              placeholder="Причина изменения лимитов (для аудита)"
              aria-invalid={Boolean(reasonError)}
              disabled={loading}
            />
            <FieldError message={reasonError} />
          </div>
        </div>
      )}
    </ResponsiveDialog>
  );
}
