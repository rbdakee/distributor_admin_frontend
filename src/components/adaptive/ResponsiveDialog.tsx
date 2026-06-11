import * as React from 'react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet';
import { useMediaQuery } from '@/hooks/useMediaQuery';
import { cn } from '@/lib/cn';

/** Точка переключения «диалог ↔ bottom-sheet» (соответствует брейкпоинту md, план §8.5). */
const DESKTOP_QUERY = '(min-width: 768px)';

export interface ResponsiveDialogProps {
  /** Открыт ли диалог/лист. */
  open: boolean;
  /** Колбэк изменения состояния (Radix управляемая модель). */
  onOpenChange: (open: boolean) => void;
  /** Заголовок (обязателен для доступности — попадает в `aria-labelledby`). */
  title: React.ReactNode;
  /** Необязательное описание под заголовком. */
  description?: React.ReactNode;
  /** Тело диалога. */
  children: React.ReactNode;
  /** Подвал с действиями (кнопки). Рендерится в Footer, если задан. */
  footer?: React.ReactNode;
  /** Доп. класс на корневой контейнер контента (общий для Dialog/Sheet). */
  className?: string;
  /** Доп. класс именно на DialogContent/SheetContent (приоритетнее `className`). */
  contentClassName?: string;
}

/**
 * Адаптивная обёртка над диалогом: на ≥md рендерит модальный `Dialog`,
 * на <md — нижний `Sheet` (bottom-sheet). API одинаков для обеих фич —
 * фича не думает про адаптив. Заголовок/описание/подвал прокидываются в
 * соответствующие Header/Footer-слоты примитива (план §8.5).
 */
export function ResponsiveDialog({
  open,
  onOpenChange,
  title,
  description,
  children,
  footer,
  className,
  contentClassName,
}: ResponsiveDialogProps) {
  const isDesktop = useMediaQuery(DESKTOP_QUERY);

  if (isDesktop) {
    return (
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className={cn(className, contentClassName)}>
          <DialogHeader>
            <DialogTitle>{title}</DialogTitle>
            {description ? <DialogDescription>{description}</DialogDescription> : null}
          </DialogHeader>
          {children}
          {footer ? <DialogFooter>{footer}</DialogFooter> : null}
        </DialogContent>
      </Dialog>
    );
  }

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="bottom" className={cn(className, contentClassName)}>
        <SheetHeader>
          <SheetTitle>{title}</SheetTitle>
          {description ? <SheetDescription>{description}</SheetDescription> : null}
        </SheetHeader>
        {children}
        {footer ? <SheetFooter>{footer}</SheetFooter> : null}
      </SheetContent>
    </Sheet>
  );
}
