import { useState } from 'react';
import { Outlet } from 'react-router-dom';
import { Sidebar } from './Sidebar';
import { Topbar } from './Topbar';
import { BottomNav } from './BottomNav';
import { MoreMenuSheet } from './MoreMenuSheet';
import { Breadcrumbs } from './Breadcrumbs';
import { OfflineBanner } from '@/components/feedback/OfflineBanner';

/**
 * Адаптивная оболочка Admin Web (план §8.3).
 *
 * ≥lg: фиксированный левый Sidebar (w-60) + Topbar; под ним хлебные крошки,
 * баннер оффлайна и контент (`<main class="container">`).
 *
 * <lg: компактный Topbar (гамбургер открывает MoreMenuSheet) + контент с
 * отступом под фиксированную BottomNav (4 вкладки + «Ещё»). «Ещё» и гамбургер
 * открывают один и тот же лист полного меню — единая точка мобильной навигации.
 */
export function AppShell() {
  const [moreOpen, setMoreOpen] = useState(false);

  return (
    <div className="min-h-screen bg-muted/30">
      {/* Десктоп: фиксированный сайдбар (≥lg) */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-60 border-r bg-background lg:block">
        <Sidebar />
      </aside>

      {/* Мобильное полное меню (открывается гамбургером Topbar и «Ещё» BottomNav) */}
      <MoreMenuSheet open={moreOpen} onOpenChange={setMoreOpen} />

      <div className="lg:pl-60">
        <Topbar onMenu={() => setMoreOpen(true)} />

        <OfflineBanner />

        {/* Контент. На <lg снизу — место под фиксированную BottomNav (5rem) + safe-area;
            на ≥lg нижней панели нет, отступ обычный. */}
        <main
          className="container py-4 pb-[calc(5rem_+_env(safe-area-inset-bottom))] sm:py-6 lg:pb-6"
        >
          <Breadcrumbs className="mb-4" />
          <Outlet />
        </main>
      </div>

      {/* Мобильная нижняя навигация (<lg) */}
      <BottomNav onMore={() => setMoreOpen(true)} />
    </div>
  );
}
