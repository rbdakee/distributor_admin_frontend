import type { AdminUser } from '@/api/types';

/** Имя для отображения: fullName если есть, иначе email. */
export function displayName(user: AdminUser | null | undefined): string {
  if (!user) return '';
  return user.fullName?.trim() || user.email;
}
