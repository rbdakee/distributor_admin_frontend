/**
 * Единый источник правды по навигации Admin Web (план §8.4 нижняя навигация, §8.6 sidebar).
 *
 * Импортируется и десктопным Sidebar, и мобильным BottomNav (блок 2D), и хуком `useScopedNav`.
 * Видимость пунктов/групп считается по роли (`roles`) хелпером `canSee` из `lib/scope`.
 * Иконки — из `lucide-react`.
 *
 * Двухуровневая навигация: в сайдбаре — только группы (верхний уровень), их пункты
 * (подменю) показывает `SubNav` в хедере для активной группы.
 */

import type { LucideIcon } from 'lucide-react';
import {
  LayoutDashboard,
  Footprints,
  Camera,
  Map,
  Inbox,
  Store,
  Route,
  Users,
  UserCog,
  FileText,
  Banknote,
  Wallet,
  UsersRound,
  SlidersHorizontal,
  Warehouse,
  Truck,
  Coins,
  Landmark,
  RefreshCw,
  ScrollText,
  BookOpen,
  GraduationCap,
  ListChecks,
  Settings,
  ShieldCheck,
} from 'lucide-react';
import type { WebRole } from './scope';

/** Пункт меню: путь, подпись, иконка и роли, которым он виден. */
export interface NavItem {
  path: string;
  label: string;
  icon: LucideIcon;
  roles: WebRole[];
}

/** Группа пунктов меню (раздел сайдбара). Иконка — для свёрнутого рейла. */
export interface NavGroup {
  label: string;
  icon: LucideIcon;
  items: NavItem[];
}

/**
 * Полное сгруппированное меню (план §8.6). Порядок групп и пунктов — как в плане.
 * Sidebar рендерит группы, фильтруя по роли; пустые группы скрывает `useScopedNav`.
 */
export const NAV_GROUPS: NavGroup[] = [
  {
    label: 'Обзор',
    icon: LayoutDashboard,
    items: [
      {
        path: '/dashboard',
        label: 'Дашборд',
        icon: LayoutDashboard,
        roles: ['admin', 'supervisor', 'warehouse'],
      },
    ],
  },
  {
    label: 'Поле',
    icon: Footprints,
    items: [
      { path: '/visits', label: 'Визиты', icon: Footprints, roles: ['admin', 'supervisor'] },
      { path: '/photos', label: 'Фото-лента', icon: Camera, roles: ['admin', 'supervisor'] },
      { path: '/map', label: 'Карта', icon: Map, roles: ['admin', 'supervisor'] },
    ],
  },
  {
    label: 'Точки',
    icon: Store,
    items: [
      { path: '/points', label: 'Список точек', icon: Store, roles: ['admin', 'supervisor'] },
      /* A33 (Wave 27): единственный канал разбора заявок с поля — уведомлений и счётчика
       * на дашборде нет, поэтому пункт стоит сразу за списком точек, а не в конце группы. */
      {
        path: '/point-requests',
        label: 'Заявки с поля',
        icon: Inbox,
        roles: ['admin', 'supervisor'],
      },
      { path: '/routes', label: 'Маршруты', icon: Route, roles: ['admin', 'supervisor'] },
    ],
  },
  {
    label: 'Команда',
    icon: Users,
    items: [
      { path: '/employees', label: 'Сотрудники', icon: Users, roles: ['admin', 'supervisor'] },
      { path: '/users', label: 'Пользователи', icon: UserCog, roles: ['admin'] },
    ],
  },
  {
    label: 'Документы',
    icon: FileText,
    items: [
      // Пункт назван иначе, чем группа: у supervisor'а группа схлопывается в один пункт
      // (возвраты admin-only), и одноимённые «Документы → Документы» читались как ошибка.
      { path: '/documents', label: 'Лента документов', icon: FileText, roles: ['admin', 'supervisor'] },
      {
        path: '/cash-refund-requests',
        label: 'Денежные возвраты',
        icon: Banknote,
        roles: ['admin'],
      },
    ],
  },
  {
    label: 'Финансы',
    icon: Wallet,
    items: [
      { path: '/receivables', label: 'Сводка дебиторки', icon: Wallet, roles: ['admin'] },
      { path: '/receivables/debtors', label: 'Должники', icon: UsersRound, roles: ['admin'] },
      // A20 — бэкенд (Wave 9) открыл ленту лимитов admin + supervisor (свой скоуп ТП).
      { path: '/limits', label: 'Лимиты', icon: SlidersHorizontal, roles: ['admin', 'supervisor'] },
      // A30 (Wave 14) — деньги КОМПАНИИ, одна касса на тенант. Намеренно стоит здесь, а не
      // рядом с «Наличные у ТП» (A23, группа «Склад и ТП»): разделы путать нельзя.
      { path: '/cash-desk', label: 'Касса компании', icon: Landmark, roles: ['admin'] },
    ],
  },
  {
    label: 'Склад и ТП',
    icon: Warehouse,
    items: [
      {
        path: '/warehouses',
        label: 'Склады и остатки',
        icon: Warehouse,
        roles: ['admin', 'warehouse'],
      },
      {
        path: '/van-inventory',
        label: 'Товар у ТП',
        icon: Truck,
        roles: ['admin', 'supervisor', 'warehouse'],
      },
      { path: '/cash', label: 'Наличные у ТП', icon: Coins, roles: ['admin'] },
    ],
  },
  {
    label: 'Контроль',
    icon: ShieldCheck,
    items: [
      {
        path: '/sync',
        label: 'Монитор синхронизации',
        icon: RefreshCw,
        roles: ['admin', 'warehouse'],
      },
      { path: '/audit', label: 'Журнал аудита', icon: ScrollText, roles: ['admin'] },
    ],
  },
  {
    // A31/A32 (Wave 21) — обучение бизнес-процессам КОМПАНИИ: самостоятельный раздел, а не
    // настройка. Обязательное обучение приложению ведёт платформа, здесь его нет и оно не
    // редактируется. Пункт назван как заголовок экрана и иначе, чем группа (см. «Документы»).
    label: 'Обучение',
    icon: GraduationCap,
    items: [{ path: '/training', label: 'Курсы компании', icon: GraduationCap, roles: ['admin'] }],
  },
  {
    label: 'Настройки',
    icon: Settings,
    items: [
      { path: '/catalog', label: 'Справочники', icon: BookOpen, roles: ['admin'] },
      { path: '/checklists', label: 'Чек-листы', icon: ListChecks, roles: ['admin'] },
      { path: '/settings', label: 'Системные настройки', icon: Settings, roles: ['admin'] },
    ],
  },
];

/**
 * Первый доступный пункт группы — куда ведёт клик по группе в свёрнутом сайдбаре.
 * Группы без видимых пунктов сюда не доезжают (их отсекает `useScopedNav`).
 */
export function groupHref(group: NavGroup): string {
  return group.items[0]?.path ?? '/dashboard';
}

/**
 * Группа, которой принадлежит текущий путь: побеждает пункт с самым длинным
 * совпавшим префиксом (иначе `/receivables` перебивал бы `/receivables/debtors`).
 * Возвращает `null` для путей, не принадлежащих ни одной группе.
 */
export function findActiveGroup(groups: NavGroup[], pathname: string): NavGroup | null {
  let best: NavGroup | null = null;
  let bestLength = -1;

  for (const group of groups) {
    for (const item of group.items) {
      const matches = pathname === item.path || pathname.startsWith(`${item.path}/`);
      if (matches && item.path.length > bestLength) {
        bestLength = item.path.length;
        best = group;
      }
    }
  }

  return best;
}

/**
 * Нижняя навигация по роли (план §8.4): ровно 4 вкладки на роль.
 * Пятую вкладку «Ещё» (открывает полное меню листом) добавляет сам BottomNav.
 */
export const BOTTOM_NAV_BY_ROLE: Record<WebRole, NavItem[]> = {
  admin: [
    { path: '/dashboard', label: 'Обзор', icon: LayoutDashboard, roles: ['admin'] },
    { path: '/documents', label: 'Документы', icon: FileText, roles: ['admin'] },
    { path: '/receivables', label: 'Дебиторка', icon: Wallet, roles: ['admin'] },
    { path: '/warehouses', label: 'Склад', icon: Warehouse, roles: ['admin'] },
  ],
  supervisor: [
    { path: '/dashboard', label: 'Обзор', icon: LayoutDashboard, roles: ['supervisor'] },
    { path: '/visits', label: 'Визиты', icon: Footprints, roles: ['supervisor'] },
    { path: '/points', label: 'Точки', icon: Store, roles: ['supervisor'] },
    { path: '/employees', label: 'Сотрудники', icon: Users, roles: ['supervisor'] },
  ],
  warehouse: [
    { path: '/dashboard', label: 'Обзор', icon: LayoutDashboard, roles: ['warehouse'] },
    { path: '/warehouses', label: 'Остатки', icon: Warehouse, roles: ['warehouse'] },
    { path: '/van-inventory', label: 'Товар у ТП', icon: Truck, roles: ['warehouse'] },
    { path: '/sync', label: 'Монитор', icon: RefreshCw, roles: ['warehouse'] },
  ],
};
