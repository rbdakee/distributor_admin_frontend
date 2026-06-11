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
  // /auth/me отдаёт вложенный company {id,name,status} (как и /auth/login),
  // поэтому пишем ответ как есть — название компании и статус для guard уже внутри.
  useEffect(() => {
    if (!query.data) return;
    setUser(query.data);
  }, [query.data, setUser]);

  return query;
}
