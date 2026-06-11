import axios, { AxiosError, type AxiosInstance, type InternalAxiosRequestConfig } from 'axios';
import { useAuthStore } from '@/features/auth/store';
import type { RefreshResponseDto } from './types';
import { AUTH_LOGIN, AUTH_REFRESH, PUBLIC_PATHS } from './endpoints';

const BASE_URL = '/api/v1/admin';

/** Помечаем повтор после refresh, чтобы не зациклить. */
interface RetryableConfig extends InternalAxiosRequestConfig {
  _retry?: boolean;
}

/** Основной инстанс со всеми интерсепторами. */
export const http: AxiosInstance = axios.create({
  baseURL: BASE_URL,
  headers: { 'Content-Type': 'application/json' },
});

/**
 * Чистый инстанс БЕЗ интерсепторов — для refresh/login,
 * чтобы их 401 не запускал рекурсивный авто-refresh.
 */
const rawHttp: AxiosInstance = axios.create({
  baseURL: BASE_URL,
  headers: { 'Content-Type': 'application/json' },
});

/** Проверяет, относится ли путь к публичным auth-эндпоинтам (без Authorization). */
function isPublicPath(url: string | undefined): boolean {
  if (!url) return false;
  return PUBLIC_PATHS.some((p) => url === p || url.endsWith(p));
}

/* ─────────────────────────── Request interceptor ─────────────────────────── */
http.interceptors.request.use((config) => {
  config.headers.set('x-custom-lang', 'ru');
  if (!isPublicPath(config.url)) {
    const { token } = useAuthStore.getState();
    if (token) {
      config.headers.set('Authorization', `Bearer ${token}`);
    }
  }
  return config;
});

/* ─────────────────────────── Авто-refresh (план §7) ─────────────────────────── */

let isRefreshing = false;
/** Единый промис идущего refresh; ждут все конкурентные 401. */
let refreshPromise: Promise<string> | null = null;

/** Перенаправление на /login, если ещё не там. */
function redirectToLogin(): void {
  if (typeof window !== 'undefined' && window.location.pathname !== '/login') {
    window.location.assign('/login');
  }
}

/** Сброс сессии и редирект на логин. */
function forceLogout(): void {
  useAuthStore.getState().clear();
  redirectToLogin();
}

/** Выполняет refresh пары токенов и кладёт новые в стор. Возвращает новый access. */
async function performRefresh(): Promise<string> {
  const { refreshToken } = useAuthStore.getState();
  if (!refreshToken) {
    throw new Error('NO_REFRESH_TOKEN');
  }
  const { data } = await rawHttp.post<RefreshResponseDto>(
    AUTH_REFRESH,
    { refreshToken },
    { headers: { 'x-custom-lang': 'ru' } },
  );
  useAuthStore.getState().setTokens({
    token: data.token,
    refreshToken: data.refreshToken,
    tokenExpires: data.tokenExpires,
  });
  return data.token;
}

http.interceptors.response.use(
  (response) => response,
  async (error: AxiosError) => {
    const config = error.config as RetryableConfig | undefined;
    const status = error.response?.status;

    // Не 401 / нет конфига / уже повторяли / сам login или refresh → не вмешиваемся.
    const isAuthCall =
      isPublicPath(config?.url) || config?.url === AUTH_REFRESH || config?.url === AUTH_LOGIN;

    if (status !== 401 || !config || config._retry || isAuthCall) {
      return Promise.reject(error);
    }

    // Нет refresh-токена — сразу выходим.
    if (!useAuthStore.getState().refreshToken) {
      forceLogout();
      return Promise.reject(error);
    }

    config._retry = true;

    try {
      // Конкурентные 401 ждут единый промис; после завершения промис сбрасывается,
      // чтобы будущий 401 (по истёкшему уже новому токену) запускал свежий refresh.
      if (!isRefreshing) {
        isRefreshing = true;
        refreshPromise = performRefresh().finally(() => {
          isRefreshing = false;
          refreshPromise = null;
        });
      }
      const pending = refreshPromise ?? performRefresh();
      const newToken = await pending;

      // Повторяем исходный запрос с новым токеном.
      config.headers.set('Authorization', `Bearer ${newToken}`);
      return http(config);
    } catch (refreshErr) {
      refreshPromise = null;
      forceLogout();
      return Promise.reject(refreshErr);
    }
  },
);

/** Чистый инстанс для прямых вызовов login/refresh (см. auth.api.ts). */
export { rawHttp };
