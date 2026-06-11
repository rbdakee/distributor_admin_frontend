import { useEffect } from 'react';
import { useQuery } from '@tanstack/react-query';
import { me } from '@/api/auth.api';
import type { AdminUser } from '@/api/types';
import { useAuthStore } from './store';

/** Ключ запроса профиля — переиспользуется для инвалидации. */
export const ME_QUERY_KEY = ['auth', 'me'] as const;

/**
 * Запрос профиля текущего веб-пользователя — гидрация/валидация сессии.
 * Активен только при наличии токена. При 401 авто-refresh сделает интерсептор.
 */
export function useMe() {
  const token = useAuthStore((s) => s.token);
  const setUser = useAuthStore((s) => s.setUser);

  const query = useQuery<AdminUser>({
    queryKey: ME_QUERY_KEY,
    queryFn: me,
    enabled: Boolean(token),
    staleTime: 60_000,
    retry: false,
  });

  // Синхронизируем профиль в стор (для шапки, скоупа меню и т.п.).
  // /auth/me может не вернуть company (риск №2 плана) — сохраняем её из логина,
  // чтобы не терять название компании в шапке и проверку статуса в guard.
  useEffect(() => {
    if (!query.data) return;
    const prev = useAuthStore.getState().user;
    setUser({ ...query.data, company: query.data.company ?? prev?.company });
  }, [query.data, setUser]);

  return query;
}
