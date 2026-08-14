import { useState } from 'react';
import { Outlet } from 'react-router-dom';
import { Sidebar } from './Sidebar';
import { Topbar } from './Topbar';
import { BottomNav } from './BottomNav';
import { MoreMenuSheet } from './MoreMenuSheet';
import { Breadcrumbs } from './Breadcrumbs';
import { OfflineBanner } from '@/components/feedback/OfflineBanner';
import { cn } from '@/lib/cn';

/**
 * Адаптивная оболочка Admin Web (план §8.3).
 *
 * ≥lg: сверху Topbar во всю ширину (знак бренда в левой зоне w-16 + раздел с его
 * пунктами), под ним слева фиксированный сайдбар-рейл (w-16, только иконки групп),
 * который по наведению/фокусу разъезжается до w-60 ПОВЕРХ контента — страница не
 * сдвигается, поэтому отступ контента всегда `lg:pl-16`.
 *
 * <lg: компактный Topbar (гамбургер открывает MoreMenuSheet) + контент с
 * отступом под фиксированную BottomNav (4 вкладки + «Ещё»). «Ещё» и гамбургер
 * открывают один и тот же лист полного меню — единая точка мобильной навигации.
 */
export function AppShell() {
  const [moreOpen, setMoreOpen] = useState(false);
  // Раскрытие рейла держим в состоянии, а не на CSS-псевдоклассах: вариант
  // `group-hover` в сборке Tailwind этого проекта не генерируется (подписи
  // оставались невидимыми), а `:focus-within` не отпускал рейл после клика мышью.
  const [railOpen, setRailOpen] = useState(false);

  return (
    <div className="min-h-screen bg-muted/30">
      {/* Хедер во всю ширину и ВЫШЕ рейла: его левая зона шириной со свёрнутый рейл,
          поэтому подменю раздела начинается точно от границы сайдбара и рейл его
          не перекрывает. */}
      <Topbar onMenu={() => setMoreOpen(true)} />

      {/*
        Десктопный рейл (≥lg) — под хедером (`top-14`), поэтому раскрытие
        перекрывает только контент. Ширина анимируется, разметка не меняется.
      */}
      <aside
        onMouseEnter={() => setRailOpen(true)}
        onMouseLeave={() => setRailOpen(false)}
        // Клавиатурный сценарий: раскрываем только на видимом фокусе (Tab), иначе
        // фокус, оставшийся на пункте после клика мышью, держал бы рейл открытым.
        onFocus={(e) => {
          if (e.target.matches(':focus-visible')) setRailOpen(true);
        }}
        onBlur={(e) => {
          if (!e.currentTarget.contains(e.relatedTarget)) setRailOpen(false);
        }}
        className={cn(
          'fixed bottom-0 left-0 top-14 z-30 hidden overflow-hidden border-r bg-background',
          'transition-[width,box-shadow] duration-200 ease-out lg:block',
          railOpen ? 'w-60 shadow-xl' : 'w-16',
        )}
      >
        <Sidebar expanded={railOpen} />
      </aside>

      {/* Мобильное полное меню (открывается гамбургером Topbar и «Ещё» BottomNav) */}
      <MoreMenuSheet open={moreOpen} onOpenChange={setMoreOpen} />

      <div className="lg:pl-16">
        <OfflineBanner />

        {/* Контент. На <lg снизу — место под фиксированную BottomNav (5rem) + safe-area;
            на ≥lg нижней панели нет, отступ обычный. */}
        <main className="container py-4 pb-[calc(5rem_+_env(safe-area-inset-bottom))] sm:py-6 lg:pb-6">
          <Breadcrumbs className="mb-4" />
          <Outlet />
        </main>
      </div>

      {/* Мобильная нижняя навигация (<lg) */}
      <BottomNav onMore={() => setMoreOpen(true)} />
    </div>
  );
}
