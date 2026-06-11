import { AxiosError } from 'axios';
import { toast } from 'sonner';
import type { FieldValues, Path, UseFormSetError } from 'react-hook-form';
import type { ApiError } from '@/api/types';
import { getErrorMessage, getFieldErrorMessage } from './error-messages';

/** Форма тела ошибки от бэкенда (common §4). */
interface ApiErrorBody {
  status?: number;
  code?: string;
  errors?: Record<string, string>;
  message?: string;
}

function isRecord(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null;
}

/** Достаёт карту `errors` из тела, отбрасывая нестроковые значения. */
function extractErrors(raw: unknown): Record<string, string> | undefined {
  if (!isRecord(raw)) return undefined;
  const out: Record<string, string> = {};
  for (const [k, v] of Object.entries(raw)) {
    if (typeof v === 'string') out[k] = v;
  }
  return Object.keys(out).length ? out : undefined;
}

/**
 * Нормализует любую ошибку в `ApiError`.
 * Сетевые ошибки/таймауты → `status: 0` с общим сообщением.
 */
export function parseApiError(err: unknown): ApiError {
  if (err instanceof AxiosError) {
    // Нет ответа — сеть/таймаут/отмена.
    if (!err.response) {
      return { status: 0, message: 'Сеть недоступна, проверьте подключение' };
    }
    const status = err.response.status;
    const body: ApiErrorBody = isRecord(err.response.data) ? err.response.data : {};
    const apiError: ApiError = {
      status: typeof body.status === 'number' ? body.status : status,
      code: typeof body.code === 'string' ? body.code : undefined,
      errors: extractErrors(body.errors),
      message: typeof body.message === 'string' ? body.message : '',
    };
    // Гарантируем непустое человекочитаемое сообщение.
    apiError.message = getErrorMessage(apiError);
    return apiError;
  }

  if (err instanceof Error && err.message) {
    return { status: 0, message: err.message };
  }
  return { status: 0, message: getErrorMessage({ status: 0, message: '' }) };
}

/**
 * Мапит карту `errors` на поля react-hook-form.
 * Сообщение берётся из словаря по ключу-причине, иначе сам ключ.
 * Возвращает `true`, если были применены полевые ошибки.
 */
export function applyFieldErrors<T extends FieldValues>(
  errors: Record<string, string> | undefined,
  setError: UseFormSetError<T>,
): boolean {
  if (!errors) return false;
  let applied = false;
  for (const [field, key] of Object.entries(errors)) {
    setError(field as Path<T>, { type: 'server', message: getFieldErrorMessage(key) });
    applied = true;
  }
  return applied;
}

/** Показывает тост с человекочитаемым сообщением (для не-полевых ошибок). */
export function toastApiError(err: unknown): ApiError {
  const apiError = parseApiError(err);
  toast.error(getErrorMessage(apiError));
  return apiError;
}
