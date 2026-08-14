/**
 * Управление темами Admin Web (план §8.1).
 *
 * Палитра зафиксирована на `ACTIVE_THEME` и задаётся атрибутом `data-theme` на
 * `<html>` (брендовые токены `primary`/`accent`/`ring` переопределяются в
 * `index.css` через `[data-theme="…"]`). Пользователю настраивается только
 * тёмный режим — класс `dark` на `<html>` (`darkMode: ['class']` в Tailwind).
 * Статусные токены (`success`/`warning`/`destructive`/`info`) — общие для всех тем.
 *
 * Выбор тёмного режима персистится отдельным zustand-стором (`admin-theme`),
 * независимо от auth-сессии.
 */

import { createElement, Fragment, useEffect, type ReactElement, type ReactNode } from 'react';
import { create } from 'zustand';
import { persist } from 'zustand/middleware';

/** Идентификаторы палитр, для которых в `index.css` есть блок `[data-theme]`. */
export type ThemeName = 'emerald' | 'indigo' | 'slate' | 'blue';

/**
 * Единственная активная палитра продукта. Выбор палитры из UI убран (решение
 * 2026-08-14): пользователю остался только тумблер светлая/тёмная. Остальные
 * блоки `[data-theme]` в `index.css` сохранены — сменить бренд-цвет можно здесь.
 */
export const ACTIVE_THEME: ThemeName = 'blue';

interface ThemeState {
  /** Включён ли тёмный режим (дефолт — false). */
  dark: boolean;

  setDark: (dark: boolean) => void;
  toggleDark: () => void;
}

/**
 * Стор темы с persist в localStorage (`admin-theme`).
 * Отдельный от auth-стора, чтобы тема сохранялась между сессиями/выходами.
 */
export const useThemeStore = create<ThemeState>()(
  persist(
    (set) => ({
      dark: false,

      setDark: (dark) => set({ dark }),
      toggleDark: () => set((prev) => ({ dark: !prev.dark })),
    }),
    {
      name: 'admin-theme',
      // Персистим только значения, не методы. Ключ `theme` из старых сессий
      // просто игнорируется — палитра больше не пользовательский выбор.
      partialize: (s) => ({ dark: s.dark }),
    },
  ),
);

/**
 * Провайдер темы: синхронизирует выбор из стора с DOM (`<html>`).
 * Выставляет `document.documentElement.dataset.theme` и переключает класс `dark`.
 * Сам по себе разметку не добавляет — возвращает детей как есть.
 */
export function ThemeProvider({ children }: { children: ReactNode }): ReactElement {
  const dark = useThemeStore((s) => s.dark);

  // Палитра фиксирована: ставим её один раз, перекрывая значение из старого localStorage.
  useEffect(() => {
    document.documentElement.dataset.theme = ACTIVE_THEME;
  }, []);

  // Тёмный режим → класс dark на <html>.
  useEffect(() => {
    document.documentElement.classList.toggle('dark', dark);
  }, [dark]);

  // Без JSX (файл `.ts`) — обёртка во Fragment эквивалентна `<>{children}</>`.
  return createElement(Fragment, null, children);
}

/** Результат `useTheme()` — только светлый/тёмный режим: палитра не настраивается. */
export interface UseThemeResult {
  dark: boolean;
  toggleDark: () => void;
  setDark: (dark: boolean) => void;
}

/** Хук доступа к теме для UI (тумблер тёмной темы в меню профиля). */
export function useTheme(): UseThemeResult {
  const dark = useThemeStore((s) => s.dark);
  const toggleDark = useThemeStore((s) => s.toggleDark);
  const setDark = useThemeStore((s) => s.setDark);

  return { dark, toggleDark, setDark };
}
