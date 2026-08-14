import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { FieldError } from '@/components/ui/field-error';
import { applyFieldErrors, parseApiError, toastApiError } from '@/lib/errors';
import { getErrorMessage } from '@/lib/error-messages';
import { forgotPassword } from '@/api/auth.api';
import { useLogin } from './useLogin';

const loginSchema = z.object({
  email: z.string().min(1, 'Введите email').email('Некорректный email'),
  password: z.string().min(1, 'Введите пароль'),
});

type LoginForm = z.infer<typeof loginSchema>;

const forgotSchema = z.object({
  email: z.string().min(1, 'Введите email').email('Некорректный email'),
});

type ForgotForm = z.infer<typeof forgotSchema>;

/** A1 — Вход веб-пользователя по email + пароль. */
export function LoginPage() {
  const navigate = useNavigate();
  const loginMutation = useLogin();
  /** Не-полевая ошибка под формой (например, неверные креды/деактивация). */
  const [formError, setFormError] = useState<string | null>(null);
  /** Раскрыта ли мини-форма «Забыли пароль?». */
  const [forgotOpen, setForgotOpen] = useState(false);

  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<LoginForm>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: '', password: '' },
  });

  const onSubmit = handleSubmit(async (values) => {
    setFormError(null);
    try {
      await loginMutation.mutateAsync(values);
      navigate('/dashboard', { replace: true });
    } catch (err) {
      const apiError = parseApiError(err);
      // Полевые ошибки валидации — на поля формы (email сохраняется).
      const hadFieldErrors = applyFieldErrors(apiError.errors, setError);
      if (hadFieldErrors) return;

      // 401/403 с доменным кодом (INVALID_CREDENTIALS / USER_DEACTIVATED /
      // COMPANY_SUSPENDED) — сообщение под формой, не сбрасывая email.
      if (apiError.status === 401 || apiError.status === 403) {
        setFormError(getErrorMessage(apiError));
        return;
      }
      // Прочее — тост.
      toastApiError(err);
    }
  });

  const busy = isSubmitting || loginMutation.isPending;

  return (
    <div className="flex min-h-screen items-center justify-center bg-muted/30 p-4">
      <div className="w-full max-w-sm rounded-lg border bg-card p-6 shadow-sm">
        <div className="mb-6 text-center">
          <h1 className="text-2xl font-bold tracking-tight text-primary">Trivo Admin</h1>
          <p className="mt-1 text-sm text-muted-foreground">Вход в панель управления</p>
        </div>

        <form onSubmit={onSubmit} noValidate className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="email">Email</Label>
            <Input
              id="email"
              type="email"
              autoComplete="username"
              inputMode="email"
              placeholder="admin@company.kz"
              aria-invalid={Boolean(errors.email)}
              disabled={busy}
              {...register('email')}
            />
            <FieldError message={errors.email?.message} />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="password">Пароль</Label>
            <Input
              id="password"
              type="password"
              autoComplete="current-password"
              placeholder="••••••••"
              aria-invalid={Boolean(errors.password)}
              disabled={busy}
              {...register('password')}
            />
            <FieldError message={errors.password?.message} />
          </div>

          {formError && (
            <p className="text-sm text-destructive" role="alert">
              {formError}
            </p>
          )}

          <Button type="submit" className="w-full" loading={busy}>
            Войти
          </Button>
        </form>

        <div className="mt-4 text-center">
          {!forgotOpen ? (
            <button
              type="button"
              className="text-sm text-primary underline-offset-4 hover:underline"
              onClick={() => setForgotOpen(true)}
            >
              Забыли пароль?
            </button>
          ) : (
            <ForgotPasswordForm onDone={() => setForgotOpen(false)} />
          )}
        </div>
      </div>
    </div>
  );
}

/**
 * Мини-форма восстановления пароля. По сабмиту вызывает forgot-password и
 * показывает нейтральный тост (не раскрывая существование email), затем скрывается.
 */
function ForgotPasswordForm({ onDone }: { onDone: () => void }) {
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<ForgotForm>({
    resolver: zodResolver(forgotSchema),
    defaultValues: { email: '' },
  });

  const onSubmit = handleSubmit(async (values) => {
    try {
      await forgotPassword(values);
    } catch {
      // Намеренно не раскрываем существование email — единый нейтральный ответ.
    }
    toast.success('Если такой email есть — мы отправили письмо со ссылкой');
    onDone();
  });

  return (
    <form onSubmit={onSubmit} noValidate className="space-y-2 text-left">
      <Label htmlFor="forgot-email">Email для восстановления</Label>
      <Input
        id="forgot-email"
        type="email"
        autoComplete="username"
        inputMode="email"
        placeholder="admin@company.kz"
        aria-invalid={Boolean(errors.email)}
        disabled={isSubmitting}
        {...register('email')}
      />
      <FieldError message={errors.email?.message} />
      <div className="flex gap-2 pt-1">
        <Button type="submit" size="sm" className="flex-1" loading={isSubmitting}>
          Отправить
        </Button>
        <Button
          type="button"
          size="sm"
          variant="outline"
          onClick={onDone}
          disabled={isSubmitting}
        >
          Отмена
        </Button>
      </div>
    </form>
  );
}
