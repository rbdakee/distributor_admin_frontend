import { useMutation } from '@tanstack/react-query';
import { login } from '@/api/auth.api';
import type { AuthEmailLoginDto, LoginResponseDto } from '@/api/types';
import { useAuthStore } from './store';

/**
 * Мутация входа. При успехе сохраняет сессию в стор.
 * Навигация — в компоненте (через useNavigate), чтобы при ошибке не терять email.
 */
export function useLogin() {
  const setSession = useAuthStore((s) => s.setSession);

  return useMutation<LoginResponseDto, unknown, AuthEmailLoginDto>({
    mutationFn: (dto) => login(dto),
    onSuccess: (data) => {
      setSession({
        token: data.token,
        refreshToken: data.refreshToken,
        tokenExpires: data.tokenExpires,
        user: data.user,
      });
    },
  });
}
