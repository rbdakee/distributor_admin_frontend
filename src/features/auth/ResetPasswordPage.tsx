import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { FieldError } from '@/components/ui/field-error';
import { applyFieldErrors, parseApiError, toastApiError } from '@/lib/errors';
import { resetPassword } from '@/api/auth.api';

const resetSchema = z
  .object({
    password: z.string().min(8, 'Минимум 8 символов'),
    confirm: z.string().min(1, 'Повторите пароль'),
  })
  .refine((v) => v.password === v.confirm, {
    path: ['confirm'],
    message: 'Пароли не совпадают',
  });

type ResetForm = z.infer<typeof resetSchema>;

/** Публичный экран сброса пароля по hash из письма (?hash=...). */
export function ResetPasswordPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const hash = searchParams.get('hash');

  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<ResetForm>({
    resolver: zodResolver(resetSchema),
    defaultValues: { password: '', confirm: '' },
  });

  const onSubmit = handleSubmit(async (values) => {
    if (!hash) return;
    try {
      await resetPassword({ hash, password: values.password });
      toast.success('Пароль обновлён, войдите с новым паролем');
      navigate('/login', { replace: true });
    } catch (err) {
      const apiError = parseApiError(err);
      const hadFieldErrors = applyFieldErrors(apiError.errors, setError);
      if (hadFieldErrors) return;
      toastApiError(err);
    }
  });

  return (
    <div className="flex min-h-screen items-center justify-center bg-muted/30 p-4">
      <div className="w-full max-w-sm rounded-lg border bg-card p-6 shadow-sm">
        <div className="mb-6 text-center">
          <h1 className="text-2xl font-bold tracking-tight text-primary">Distributor</h1>
          <p className="mt-1 text-sm text-muted-foreground">Сброс пароля</p>
        </div>

        {!hash ? (
          <div className="space-y-4 text-center">
            <p className="text-sm text-destructive" role="alert">
              Ссылка недействительна или устарела
            </p>
            <Button type="button" className="w-full" onClick={() => navigate('/login')}>
              На страницу входа
            </Button>
          </div>
        ) : (
          <form onSubmit={onSubmit} noValidate className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="password">Новый пароль</Label>
              <Input
                id="password"
                type="password"
                autoComplete="new-password"
                placeholder="••••••••"
                aria-invalid={Boolean(errors.password)}
                disabled={isSubmitting}
                {...register('password')}
              />
              <FieldError message={errors.password?.message} />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="confirm">Повторите пароль</Label>
              <Input
                id="confirm"
                type="password"
                autoComplete="new-password"
                placeholder="••••••••"
                aria-invalid={Boolean(errors.confirm)}
                disabled={isSubmitting}
                {...register('confirm')}
              />
              <FieldError message={errors.confirm?.message} />
            </div>

            <Button type="submit" className="w-full" loading={isSubmitting}>
              Сохранить пароль
            </Button>
          </form>
        )}
      </div>
    </div>
  );
}
