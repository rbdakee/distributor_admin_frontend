/**
 * Роле-зависимая навигация (план §2.2, §8.4, §8.6).
 *
 * Читает текущего пользователя из auth-стора, выводит веб-роль и фильтрует
 * единое меню `NAV_GROUPS` под неё: оставляет только видимые пункты, выкидывает
 * опустевшие группы. Нижнюю навигацию берёт из `BOTTOM_NAV_BY_ROLE`.
 *
 * Источник правды по самим пунктам — `lib/nav`; этот хук только фильтрует.
 */

import { useMemo } from 'react';
import { useAuthStore } from '@/features/auth/store';
import { BOTTOM_NAV_BY_ROLE, NAV_GROUPS, type NavGroup, type NavItem } from '@/lib/nav';
import { canSee, getRole, type WebRole } from '@/lib/scope';

/** Результат `useScopedNav`. */
export interface ScopedNav {
  /** Отфильтрованные под роль группы меню (без пустых). */
  groups: NavGroup[];
  /** Вкладки нижней навигации для роли («Ещё» добавляет BottomNav). */
  bottomItems: NavItem[];
  /** Текущая веб-роль (или `null`, если роль неприменима к Admin Web). */
  role: WebRole | null;
}

/** Возвращает меню и нижнюю навигацию, видимые текущей роли. */
export function useScopedNav(): ScopedNav {
  const user = useAuthStore((s) => s.user);
  const role = getRole(user);

  return useMemo<ScopedNav>(() => {
    const groups = NAV_GROUPS.map((group) => ({
      ...group,
      items: group.items.filter((item) => canSee(item.roles, role)),
    })).filter((group) => group.items.length > 0);

    const bottomItems = role ? BOTTOM_NAV_BY_ROLE[role] : [];

    return { groups, bottomItems, role };
  }, [role]);
}
