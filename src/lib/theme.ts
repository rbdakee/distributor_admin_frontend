/**
 * Управление темами Admin Web (план §8.1).
 *
 * Палитра задаётся атрибутом `data-theme` на `<html>` (брендовые токены
 * `primary`/`accent`/`ring` переопределяются в `index.css` через `[data-theme="…"]`),
 * тёмный режим — классом `dark` на `<html>` (`darkMode: ['class']` в Tailwind).
 * Статусные токены (`success`/`warning`/`destructive`/`info`) — общие для всех тем.
 *
 * Выбор пользователя персистится отдельным zustand-стором (`admin-theme`),
 * независимо от auth-сессии.
 */

import { createElement, Fragment, useEffect, type ReactElement, type ReactNode } from 'react';
import { create } from 'zustand';
import { persist } from 'zustand/middleware';

/** Идентификаторы доступных палитр (план §8.1). */
export type ThemeName = 'emerald' | 'indigo' | 'slate' | 'blue';

/** Описание палитры для переключателя тем (Topbar/меню профиля). */
export interface ThemeOption {
  id: ThemeName;
  label: string;
}

/** Список палитр в порядке отображения. Добавить тему = один пункт здесь + блок `[data-theme]` в `index.css`. */
export const THEMES: ThemeOption[] = [
  { id: 'emerald', label: 'Изумруд' },
  { id: 'indigo', label: 'Индиго' },
  { id: 'slate', label: 'Графит' },
  { id: 'blue', label: 'Синий' },
];

interface ThemeState {
  /** Текущая палитра (дефолт — emerald). */
  theme: ThemeName;
  /** Включён ли тёмный режим (дефолт — false). */
  dark: boolean;

  setTheme: (theme: ThemeName) => void;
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
      theme: 'emerald',
      dark: false,

      setTheme: (theme) => set({ theme }),
      setDark: (dark) => set({ dark }),
      toggleDark: () => set((prev) => ({ dark: !prev.dark })),
    }),
    {
      name: 'admin-theme',
      // Персистим только значения, не методы.
      partialize: (s) => ({ theme: s.theme, dark: s.dark }),
    },
  ),
);

/**
 * Провайдер темы: синхронизирует выбор из стора с DOM (`<html>`).
 * Выставляет `document.documentElement.dataset.theme` и переключает класс `dark`.
 * Сам по себе разметку не добавляет — возвращает детей как есть.
 */
export function ThemeProvider({ children }: { children: ReactNode }): ReactElement {
  const theme = useThemeStore((s) => s.theme);
  const dark = useThemeStore((s) => s.dark);

  // Палитра → data-theme на <html>.
  useEffect(() => {
    document.documentElement.dataset.theme = theme;
  }, [theme]);

  // Тёмный режим → класс dark на <html>.
  useEffect(() => {
    document.documentElement.classList.toggle('dark', dark);
  }, [dark]);

  // Без JSX (файл `.ts`) — обёртка во Fragment эквивалентна `<>{children}</>`.
  return createElement(Fragment, null, children);
}

/** Результат `useTheme()` — состояние темы + управление + список палитр. */
export interface UseThemeResult {
  theme: ThemeName;
  setTheme: (theme: ThemeName) => void;
  dark: boolean;
  toggleDark: () => void;
  setDark: (dark: boolean) => void;
  themes: ThemeOption[];
}

/** Хук доступа к теме для UI (переключатель в Topbar/меню профиля). */
export function useTheme(): UseThemeResult {
  const theme = useThemeStore((s) => s.theme);
  const setTheme = useThemeStore((s) => s.setTheme);
  const dark = useThemeStore((s) => s.dark);
  const toggleDark = useThemeStore((s) => s.toggleDark);
  const setDark = useThemeStore((s) => s.setDark);

  return { theme, setTheme, dark, toggleDark, setDark, themes: THEMES };
}
