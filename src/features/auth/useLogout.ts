import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { logout } from '@/api/auth.api';
import { useAuthStore } from './store';

/**
 * Мутация выхода. В любом случае (onSettled) сбрасывает сессию,
 * чистит кэш запросов и уводит на /login.
 */
export function useLogout() {
  const clear = useAuthStore((s) => s.clear);
  const queryClient = useQueryClient();
  const navigate = useNavigate();

  return useMutation<void, unknown, void>({
    mutationFn: () => logout(),
    onSettled: () => {
      clear();
      queryClient.clear();
      navigate('/login', { replace: true });
    },
  });
}
