import { NavLink } from 'react-router-dom';
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet';
import { ScrollArea } from '@/components/ui/scroll-area';
import { useScopedNav } from '@/hooks/useScopedNav';
import { cn } from '@/lib/cn';

interface MoreMenuSheetProps {
  /** Открыт ли лист. */
  open: boolean;
  /** Изменение состояния (Radix вызывает с `false` при закрытии). */
  onOpenChange: (open: boolean) => void;
}

/**
 * Полное роле-зависимое меню листом снизу для мобильной навигации (план §8.3/§8.4).
 *
 * Открывается из кнопки «Ещё» в BottomNav (и из гамбургера Topbar). Содержит те же
 * группы, что и десктопный Sidebar (`useScopedNav().groups`), но в виде вертикального
 * списка. Клик по пункту закрывает лист (`onOpenChange(false)`).
 */
export function MoreMenuSheet({ open, onOpenChange }: MoreMenuSheetProps) {
  const { groups } = useScopedNav();

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        side="bottom"
        className="max-h-[85vh] gap-0 p-0"
        // Учитываем вырез/жесты iPhone снизу.
        style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}
      >
        <SheetHeader className="border-b px-4 py-4">
          <SheetTitle>Меню</SheetTitle>
        </SheetHeader>

        <ScrollArea className="max-h-[70vh]">
          <nav className="space-y-4 p-2" aria-label="Полное меню">
            {groups.map((group) => (
              <div key={group.label} className="space-y-1">
                <p className="px-3 pb-0.5 text-xs font-medium uppercase tracking-wide text-muted-foreground">
                  {group.label}
                </p>
                {group.items.map(({ path, label, icon: Icon }) => (
                  <NavLink
                    key={path}
                    to={path}
                    end={path === '/dashboard'}
                    onClick={() => onOpenChange(false)}
                    className={({ isActive }) =>
                      cn(
                        'flex min-h-[44px] items-center gap-3 rounded-md border-l-2 px-3 py-2.5 text-sm font-medium transition-colors',
                        isActive
                          ? 'border-primary bg-secondary text-secondary-foreground'
                          : 'border-transparent text-foreground hover:bg-secondary hover:text-secondary-foreground',
                      )
                    }
                  >
                    <Icon className="size-4 shrink-0" aria-hidden />
                    <span className="truncate">{label}</span>
                  </NavLink>
                ))}
              </div>
            ))}
          </nav>
        </ScrollArea>
      </SheetContent>
    </Sheet>
  );
}
