/**
 * Карты статусов → представление {ru-подпись, тон, иконка} для ВСЕХ enum (план §10.4,
 * common §7). Бейдж всегда несёт цвет И текст (+иконку) одновременно — доступность не
 * полагается только на цвет. Тоны соответствуют вариантам `badgeVariants` (badge.tsx).
 *
 * Эталон паттерна — superadmin_front/src/components/status/statusMaps.ts
 * (StatusView{label,tone,icon} + Badge tone).
 */
import {
  AlertTriangle,
  Archive,
  ArrowDownCircle,
  Ban,
  CheckCircle2,
  Clock,
  CloudOff,
  FileText,
  Footprints,
  GraduationCap,
  HandCoins,
  HelpCircle,
  Hourglass,
  Inbox,
  Loader2,
  type LucideIcon,
  MapPin,
  Package,
  PauseCircle,
  Repeat,
  Send,
  ShoppingCart,
  Sliders,
  Sparkles,
  Truck,
  Undo2,
  Upload,
  Wallet,
  XCircle,
} from 'lucide-react';
import type {
  BlockReason,
  CashRefundStatus,
  ConfigSource,
  DocType,
  OrderStatus,
  PointStatus,
  SyncStatus,
  TrainingStatus,
  UserStatus,
  VisitType,
} from '@/api/types';

/** Тон бейджа — соответствует вариантам `badgeVariants` (badge.tsx). */
export type BadgeTone = 'success' | 'warning' | 'info' | 'neutral' | 'danger' | 'accent';

/** Описание представления статуса: ru-подпись, тон, иконка. */
export interface StatusView {
  label: string;
  tone: BadgeTone;
  icon: LucideIcon;
}

/** Универсальный фолбэк для неизвестного значения enum. */
const fallback = (value: string): StatusView => ({
  label: value,
  tone: 'neutral',
  icon: HelpCircle,
});

/* ─────────────────────────── orderStatus (common §7.3) ─────────────────────────── */

export const orderStatusMap: Record<OrderStatus, StatusView> = {
  new: { label: 'Новый заказ', tone: 'info', icon: ShoppingCart },
  shipped: { label: 'Отгружен', tone: 'success', icon: Truck },
  rejected: { label: 'Отклонён', tone: 'danger', icon: XCircle },
};

export function getOrderStatusView(value: string): StatusView {
  return orderStatusMap[value as OrderStatus] ?? fallback(value);
}

/* ─────────────────────────── syncStatus (common §7.2) ─────────────────────────── */

export const syncStatusMap: Record<SyncStatus, StatusView> = {
  offline: { label: 'Оффлайн', tone: 'neutral', icon: CloudOff },
  sending: { label: 'Отправляется', tone: 'warning', icon: Send },
  synced: { label: 'Синхронизировано', tone: 'success', icon: CheckCircle2 },
  error: { label: 'Ошибка', tone: 'danger', icon: AlertTriangle },
};

export function getSyncStatusView(value: string): StatusView {
  return syncStatusMap[value as SyncStatus] ?? fallback(value);
}

/* ─────────────────────────── pointStatus (common §7.5) ─────────────────────────── */

export const pointStatusMap: Record<PointStatus, StatusView> = {
  new: { label: 'Черновик', tone: 'info', icon: Sparkles },
  active: { label: 'Активна', tone: 'success', icon: CheckCircle2 },
  suspended: { label: 'Приостановлена', tone: 'warning', icon: PauseCircle },
  archived: { label: 'В архиве', tone: 'neutral', icon: Archive },
};

export function getPointStatusView(value: string): StatusView {
  return pointStatusMap[value as PointStatus] ?? fallback(value);
}

/* ─────────────────────────── cashRefundStatus (common §7.4) ─────────────────────────── */

export const cashRefundStatusMap: Record<CashRefundStatus, StatusView> = {
  requested: { label: 'Запрошен', tone: 'info', icon: Inbox },
  in_progress: { label: 'В работе', tone: 'warning', icon: Loader2 },
  done: { label: 'Выполнен', tone: 'success', icon: CheckCircle2 },
  rejected: { label: 'Отклонён', tone: 'danger', icon: XCircle },
};

export function getCashRefundStatusView(value: string): StatusView {
  return cashRefundStatusMap[value as CashRefundStatus] ?? fallback(value);
}

/* ─────────────────────────── visitType (common §7.9) ─────────────────────────── */

export const visitTypeMap: Record<VisitType, StatusView> = {
  full: { label: 'Полный', tone: 'success', icon: CheckCircle2 },
  light: { label: 'Облегчённый', tone: 'neutral', icon: Footprints },
  repeat: { label: 'Повторный', tone: 'info', icon: Repeat },
  unplanned: { label: 'Вне маршрута', tone: 'warning', icon: MapPin },
};

export function getVisitTypeView(value: string): StatusView {
  return visitTypeMap[value as VisitType] ?? fallback(value);
}

/* ─────────────────────────── userStatus (common §7.8) ─────────────────────────── */

export const userStatusMap: Record<UserStatus, StatusView> = {
  active: { label: 'Активен', tone: 'success', icon: CheckCircle2 },
  inactive: { label: 'Деактивирован', tone: 'neutral', icon: Ban },
};

export function getUserStatusView(value: string): StatusView {
  return userStatusMap[value as UserStatus] ?? fallback(value);
}

/* ─────────────────────────── blockReason (common §7.6) ─────────────────────────── */

export const blockReasonMap: Record<BlockReason, StatusView> = {
  auto_debt: { label: 'Долг', tone: 'danger', icon: Wallet },
  auto_overdue: { label: 'Просрочка', tone: 'danger', icon: Clock },
  auto_limit: { label: 'Лимит', tone: 'warning', icon: Sliders },
  manual: { label: 'Вручную', tone: 'neutral', icon: Ban },
};

export function getBlockReasonView(value: string): StatusView {
  return blockReasonMap[value as BlockReason] ?? fallback(value);
}

/* ─────────────────────────── trainingStatus (common §7.17) ─────────────────────────── */

export const trainingStatusMap: Record<TrainingStatus, StatusView> = {
  not_started: { label: 'Не начато', tone: 'neutral', icon: Hourglass },
  in_progress: { label: 'В процессе', tone: 'warning', icon: GraduationCap },
  passed: { label: 'Пройдено', tone: 'success', icon: CheckCircle2 },
};

export function getTrainingStatusView(value: string): StatusView {
  return trainingStatusMap[value as TrainingStatus] ?? fallback(value);
}

/* ─────────────────────────── docType (common §7.10) ─────────────────────────── */

export const docTypeMap: Record<DocType, StatusView> = {
  sale: { label: 'Продажа', tone: 'info', icon: ShoppingCart },
  order: { label: 'Заказ', tone: 'info', icon: Package },
  delivery: { label: 'Выгрузка', tone: 'neutral', icon: Upload },
  return: { label: 'Возврат', tone: 'neutral', icon: Undo2 },
  payment: { label: 'Оплата', tone: 'info', icon: Wallet },
  cash_handout: { label: 'Выдача наличных', tone: 'neutral', icon: HandCoins },
  cash_refund_request: { label: 'Денежный возврат', tone: 'info', icon: ArrowDownCircle },
};

export function getDocTypeView(value: string): StatusView {
  return docTypeMap[value as DocType] ?? fallback(value);
}

/* ─────────────────────────── configSource (common §7.18) ─────────────────────────── */

export const configSourceMap: Record<ConfigSource, StatusView> = {
  standard: { label: 'Стандарт', tone: 'neutral', icon: FileText },
  override: { label: 'Переопределено', tone: 'accent', icon: Sliders },
};

export function getConfigSourceView(value: string): StatusView {
  return configSourceMap[value as ConfigSource] ?? fallback(value);
}

export type { LucideIcon };
