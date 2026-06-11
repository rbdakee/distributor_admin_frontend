import type { AdminUser } from '@/api/types';

/** Имя для отображения: firstName+lastName, иначе fullName, иначе email. */
export function displayName(user: AdminUser | null | undefined): string {
  if (!user) return '';
  const composed = [user.firstName, user.lastName].filter(Boolean).join(' ').trim();
  return composed || user.fullName?.trim() || user.email;
}
