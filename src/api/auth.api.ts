import { http, rawHttp } from './http';
import {
  AUTH_FORGOT_PASSWORD,
  AUTH_LOGIN,
  AUTH_LOGOUT,
  AUTH_ME,
  AUTH_REFRESH,
  AUTH_RESET_PASSWORD,
} from './endpoints';
import type {
  AdminUser,
  AuthEmailLoginDto,
  AuthRefreshDto,
  ForgotPasswordDto,
  LoginResponseDto,
  RefreshResponseDto,
  ResetPasswordDto,
  UpdateMeDto,
} from './types';

/** Вход веб-пользователя. Через чистый axios — путь публичный, без Authorization. */
export async function login(dto: AuthEmailLoginDto): Promise<LoginResponseDto> {
  const r = await rawHttp.post<LoginResponseDto>(AUTH_LOGIN, dto, {
    headers: { 'x-custom-lang': 'ru' },
  });
  return r.data;
}

/** Обновление пары токенов. Через чистый axios, чтобы не зациклить интерсептор. */
export async function refresh(dto: AuthRefreshDto): Promise<RefreshResponseDto> {
  const r = await rawHttp.post<RefreshResponseDto>(AUTH_REFRESH, dto, {
    headers: { 'x-custom-lang': 'ru' },
  });
  return r.data;
}

/** Завершение сессии (отзыв refresh). 204 без тела. */
export async function logout(): Promise<void> {
  await http.post(AUTH_LOGOUT);
}

/** Профиль текущего веб-пользователя. */
export async function me(): Promise<AdminUser> {
  const r = await http.get<AdminUser>(AUTH_ME);
  return r.data;
}

/** Правка своего профиля (имя/телефон). */
export async function updateMe(dto: UpdateMeDto): Promise<AdminUser> {
  const r = await http.patch<AdminUser>(AUTH_ME, dto);
  return r.data;
}

/** Запрос письма для сброса пароля. Через чистый axios — путь публичный. 204 без тела. */
export async function forgotPassword(dto: ForgotPasswordDto): Promise<void> {
  await rawHttp.post(AUTH_FORGOT_PASSWORD, dto, {
    headers: { 'x-custom-lang': 'ru' },
  });
}

/** Сброс пароля по hash из письма. Через чистый axios — путь публичный. 204 без тела. */
export async function resetPassword(dto: ResetPasswordDto): Promise<void> {
  await rawHttp.post(AUTH_RESET_PASSWORD, dto, {
    headers: { 'x-custom-lang': 'ru' },
  });
}
