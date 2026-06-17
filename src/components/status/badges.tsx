/**
 * Статус-бейджи по всем enum (план §10.4): каждый рендерит цвет + текст + иконку
 * одновременно (доступность). Тон/подпись/иконка берутся из `statusMaps`.
 */
import { Badge } from '@/components/ui/badge';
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
import {
  type StatusView,
  blockReasonMap,
  cashRefundStatusMap,
  configSourceMap,
  docTypeMap,
  orderStatusMap,
  pointStatusMap,
  syncStatusMap,
  trainingStatusMap,
  userStatusMap,
  visitTypeMap,
} from './statusMaps';
import { HelpCircle } from 'lucide-react';

/** Фолбэк-представление для любого неизвестного/отсутствующего значения. */
const UNKNOWN_VIEW: StatusView = { label: '—', tone: 'neutral', icon: HelpCircle };

/**
 * Базовый рендер бейджа из представления статуса.
 * Защита: если `view` оказался `undefined` (неизвестный ключ карты), показываем
 * нейтральный бейдж «—» вместо краша `Cannot read properties of undefined (reading 'icon')`.
 */
function StatusBadge({ view, className }: { view: StatusView | undefined; className?: string }) {
  const resolved = view ?? UNKNOWN_VIEW;
  const Icon = resolved.icon;
  return (
    <Badge tone={resolved.tone} className={className}>
      <Icon aria-hidden="true" />
      {resolved.label}
    </Badge>
  );
}

/** Бейдж бизнес-статуса заказа (new/shipped/rejected). */
export function OrderStatusBadge({ status, className }: { status: OrderStatus; className?: string }) {
  return <StatusBadge view={orderStatusMap[status]} className={className} />;
}

/** Бейдж технического статуса синхронизации (offline/sending/synced/error). */
export function SyncStatusBadge({ status, className }: { status: SyncStatus; className?: string }) {
  return <StatusBadge view={syncStatusMap[status]} className={className} />;
}

/** Бейдж жизненного цикла точки (new/active/suspended/archived). */
export function PointStatusBadge({ status, className }: { status: PointStatus; className?: string }) {
  return <StatusBadge view={pointStatusMap[status]} className={className} />;
}

/** Бейдж статуса денежного возврата (requested/in_progress/done/rejected). */
export function CashRefundStatusBadge({
  status,
  className,
}: {
  status: CashRefundStatus;
  className?: string;
}) {
  return <StatusBadge view={cashRefundStatusMap[status]} className={className} />;
}

/** Бейдж типа/прогресса визита (full/light/repeat/unplanned). */
export function VisitTypeBadge({ value, className }: { value: VisitType; className?: string }) {
  return <StatusBadge view={visitTypeMap[value]} className={className} />;
}

/** Бейдж статуса сотрудника/пользователя (active/inactive). */
export function UserStatusBadge({ status, className }: { status: UserStatus; className?: string }) {
  return <StatusBadge view={userStatusMap[status]} className={className} />;
}

/** Бейдж причины блокировки продаж точки (auto_debt/auto_overdue/auto_limit/manual). */
export function BlockReasonBadge({ value, className }: { value: BlockReason; className?: string }) {
  return <StatusBadge view={blockReasonMap[value]} className={className} />;
}

/** Бейдж статуса обучения по блоку (not_started/in_progress/passed). */
export function TrainingStatusBadge({
  status,
  className,
}: {
  status: TrainingStatus;
  className?: string;
}) {
  return <StatusBadge view={trainingStatusMap[status]} className={className} />;
}

/** Бейдж типа документа (sale/order/delivery/return/payment/cash_handout/cash_refund_request). */
export function DocTypeBadge({ value, className }: { value: DocType; className?: string }) {
  return <StatusBadge view={docTypeMap[value]} className={className} />;
}

/** Бейдж источника значения конфига (standard/override). */
export function SourceBadge({ value, className }: { value: ConfigSource; className?: string }) {
  return <StatusBadge view={configSourceMap[value]} className={className} />;
}
