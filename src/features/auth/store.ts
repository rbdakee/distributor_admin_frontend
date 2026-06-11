import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { AdminUser } from '@/api/types';

/** Снимок токенов сессии. */
interface SessionTokens {
  token: string;
  refreshToken: string;
  tokenExpires: number;
}

interface AuthState {
  token: string | null;
  refreshToken: string | null;
  tokenExpires: number | null;
  user: AdminUser | null;

  /** Сохранить сессию целиком (после login). `user` опционален. */
  setSession: (s: SessionTokens & { user?: AdminUser }) => void;
  /** Обновить только профиль (после /auth/me). */
  setUser: (user: AdminUser) => void;
  /** Обновить только токены (после /auth/refresh). */
  setTokens: (t: SessionTokens) => void;
  /** Полный сброс сессии (logout / провал refresh). */
  clear: () => void;
}

/**
 * Стор сессии Admin Web с persist в localStorage (`admin-auth`).
 * ВАЖНО: доступен вне React через `useAuthStore.getState()` — его дёргает axios-interceptor.
 */
export const useAuthStore = create<AuthState>()(
  persist(
    (set) => ({
      token: null,
      refreshToken: null,
      tokenExpires: null,
      user: null,

      setSession: ({ token, refreshToken, tokenExpires, user }) =>
        set((prev) => ({
          token,
          refreshToken,
          tokenExpires,
          user: user ?? prev.user,
        })),

      setUser: (user) => set({ user }),

      setTokens: ({ token, refreshToken, tokenExpires }) =>
        set({ token, refreshToken, tokenExpires }),

      clear: () => set({ token: null, refreshToken: null, tokenExpires: null, user: null }),
    }),
    {
      name: 'admin-auth',
      // Персистим только сессию, не функции.
      partialize: (s) => ({
        token: s.token,
        refreshToken: s.refreshToken,
        tokenExpires: s.tokenExpires,
        user: s.user,
      }),
    },
  ),
);
