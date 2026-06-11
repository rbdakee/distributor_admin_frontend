import type { ReactNode } from 'react';
import { QueryClientProvider } from '@tanstack/react-query';
import { ThemeProvider } from '@/lib/theme';
import { Toaster } from '@/components/ui/sonner';
import { queryClient } from './query-client';

/**
 * Глобальные провайдеры приложения (план §7):
 *  - ThemeProvider — палитра/тёмный режим (синхронизация с <html>).
 *  - QueryClientProvider — server-state (TanStack Query).
 *  - Toaster — тосты (sonner), общий для всего дерева.
 */
export function AppProviders({ children }: { children: ReactNode }) {
  return (
    <ThemeProvider>
      <QueryClientProvider client={queryClient}>
        {children}
        <Toaster />
      </QueryClientProvider>
    </ThemeProvider>
  );
}
