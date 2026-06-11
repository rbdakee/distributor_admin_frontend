import { type ReactNode, useState } from 'react';
import { Search, SlidersHorizontal } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  Sheet,
  SheetContent,
  SheetFooter,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from '@/components/ui/sheet';
import { useMediaQuery } from '@/hooks/useMediaQuery';
import { cn } from '@/lib/cn';

interface FilterBarProps {
  /** Значение строки поиска (контролируемое). */
  search?: string;
  onSearch?: (value: string) => void;
  searchPlaceholder?: string;
  /** Контролы фильтров (select'ы, переключатели и т. п.). */
  children?: ReactNode;
  /** Сброс всех фильтров. */
  onReset?: () => void;
  className?: string;
}

/**
 * Панель фильтров над списком.
 * - ≥md: одна строка — поиск + контролы фильтров инлайн (+ опц. «Сбросить»).
 * - <md: sticky-строка поиска сверху + кнопка «Фильтры», открывающая bottom-Sheet
 *   с контролами и кнопками «Сбросить» / «Применить».
 */
export function FilterBar({
  search,
  onSearch,
  searchPlaceholder = 'Поиск',
  children,
  onReset,
  className,
}: FilterBarProps) {
  const isDesktop = useMediaQuery('(min-width: 768px)');
  const [sheetOpen, setSheetOpen] = useState(false);

  const searchInput = onSearch ? (
    <div className="relative w-full md:max-w-xs">
      <Search
        className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
        aria-hidden="true"
      />
      <Input
        type="search"
        value={search ?? ''}
        onChange={(e) => onSearch(e.target.value)}
        placeholder={searchPlaceholder}
        className="pl-9"
        aria-label={searchPlaceholder}
      />
    </div>
  ) : null;

  // ≥md — всё в одну строку.
  if (isDesktop) {
    return (
      <div className={cn('flex flex-wrap items-center gap-2', className)}>
        {searchInput}
        {children}
        {onReset && (
          <Button type="button" variant="ghost" size="sm" onClick={onReset} className="ml-auto">
            Сбросить
          </Button>
        )}
      </div>
    );
  }

  // <md — sticky-строка поиска + лист фильтров.
  const hasFilters = Boolean(children);
  return (
    <div
      className={cn(
        'sticky top-0 z-10 -mx-4 flex items-center gap-2 bg-background px-4 py-2',
        className,
      )}
    >
      {searchInput}
      {hasFilters && (
        <Sheet open={sheetOpen} onOpenChange={setSheetOpen}>
          <SheetTrigger asChild>
            <Button type="button" variant="outline" size="icon" aria-label="Фильтры">
              <SlidersHorizontal />
            </Button>
          </SheetTrigger>
          <SheetContent side="bottom">
            <SheetHeader>
              <SheetTitle>Фильтры</SheetTitle>
            </SheetHeader>
            <div className="space-y-4">{children}</div>
            <SheetFooter>
              {onReset && (
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => {
                    onReset();
                  }}
                >
                  Сбросить
                </Button>
              )}
              <Button type="button" onClick={() => setSheetOpen(false)}>
                Применить
              </Button>
            </SheetFooter>
          </SheetContent>
        </Sheet>
      )}
    </div>
  );
}
