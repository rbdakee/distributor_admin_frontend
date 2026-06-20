/**
 * Детерминированные сид-данные MSW для кластера «Контроль» (A24 монитор sync, A25 аудит).
 * Wave-3 эндпоинты (`/sync/*`, `/audit`) на :3100 не построены — отдаём отсюда.
 *
 * Принципы (как в fixtures.ts): НИКАКОГО Math.random / Date.now; опорная дата 2026-06-09;
 * деньги — minor-строки. Имена ТП/точек резолвим через repRef/pointRef из общего fixtures.
 */

import { points, reps, supervisors, repRef } from './fixtures';
import type { SyncErrorItem, SyncMonitor } from '@/api/sync.api';
import type { AuditEntry } from '@/api/audit.api';

/* ─────────────────────────── Акторы аудита (веб-пользователи) ─────────────────────────── */

const adminActor = { id: 'usr-admin-01', fullName: 'Компания Админ' };
const supActor = { id: supervisors[0].id, fullName: supervisors[0].fullName };

/* ─────────────────────────── Ошибки синхронизации (мутируемые) ─────────────────────────── */

const initialSyncErrors: SyncErrorItem[] = [
  {
    id: 'serr-01',
    entityType: 'document',
    entityId: 'doc-04-1',
    salesRep: repRef(reps[1].id),
    message: 'Конфликт версий документа при отправке',
    syncStatus: 'error',
    occurredAt: '2026-06-09T08:42:00Z',
  },
  {
    id: 'serr-02',
    entityType: 'visit',
    entityId: 'vis-05',
    salesRep: repRef(reps[0].id),
    message: 'Подозрительные координаты входа в точку',
    syncStatus: 'error',
    occurredAt: '2026-06-09T09:15:00Z',
  },
  {
    id: 'serr-03',
    entityType: 'document',
    entityId: 'doc-09-1',
    salesRep: repRef(reps[1].id),
    message: 'Недостаточно товара у ТП для проводки продажи',
    syncStatus: 'error',
    occurredAt: '2026-06-09T10:03:00Z',
  },
  {
    id: 'serr-04',
    entityType: 'shift',
    entityId: 'sh-03',
    salesRep: repRef(reps[2].id),
    message: 'Разрыв геотрека более 30 минут',
    syncStatus: 'error',
    occurredAt: '2026-06-09T10:48:00Z',
  },
  {
    id: 'serr-05',
    entityType: 'document',
    entityId: 'doc-24-1',
    salesRep: repRef(reps[4].id),
    message: 'Таймаут отправки на сервер',
    syncStatus: 'sending',
    occurredAt: '2026-06-09T11:20:00Z',
  },
  {
    id: 'serr-06',
    entityType: 'visit',
    entityId: 'vis-14',
    salesRep: repRef(reps[2].id),
    message: 'Фото не загрузилось (превышен размер)',
    syncStatus: 'error',
    occurredAt: '2026-06-09T11:55:00Z',
  },
];

/** Мутируемое in-memory состояние ошибок (закрытие реально убирает запись на сессию). */
let syncErrors: SyncErrorItem[] = [...initialSyncErrors];

/** Текущий снимок ошибок синхронизации. */
export function allSyncErrors(): SyncErrorItem[] {
  return syncErrors;
}

/** Ошибка по id (или undefined). */
export function findSyncError(id: string): SyncErrorItem | undefined {
  return syncErrors.find((e) => e.id === id);
}

/** Закрывает (удаляет) ошибку. Возвращает закрытую запись или undefined. */
export function closeSyncError(id: string): SyncErrorItem | undefined {
  const found = findSyncError(id);
  if (!found) return undefined;
  syncErrors = syncErrors.filter((e) => e.id !== id);
  return found;
}

/** Сводка монитора — счётчик ошибок берётся из текущего состояния. */
export function syncMonitor(): SyncMonitor {
  const errorCount = syncErrors.filter((e) => e.syncStatus === 'error').length;
  const sendingCount = syncErrors.filter((e) => e.syncStatus === 'sending').length;
  return {
    queue: { pending: 3, sending: sendingCount, error: errorCount },
    lastSyncAt: '2026-06-09T11:58:00Z',
    problemDocsCount: syncErrors.filter((e) => e.entityType === 'document').length,
    activeShifts: 4,
  };
}

/* ─────────────────────────── Журнал аудита ─────────────────────────── */

export const auditEntries: AuditEntry[] = [
  {
    id: 'aud-01',
    actor: adminActor,
    action: 'receivable.correct',
    entityType: 'point',
    entityId: points[0].id,
    reason: 'Списание безнадёжного долга по решению администратора',
    before: { debtMinor: '1500000' },
    after: { debtMinor: '0' },
    createdAt: '2026-06-09T09:00:00Z',
  },
  {
    id: 'aud-02',
    actor: adminActor,
    action: 'point.unblock',
    entityType: 'point',
    entityId: points[3].id,
    reason: 'Долг погашен, продажи разблокированы',
    before: { salesBlocked: true, blockReason: 'auto_debt' },
    after: { salesBlocked: false, blockReason: null },
    createdAt: '2026-06-09T09:25:00Z',
  },
  {
    id: 'aud-03',
    actor: adminActor,
    action: 'point.limit.change',
    entityType: 'point',
    entityId: points[0].id,
    reason: 'Повышение кредитного лимита по согласованию',
    before: { creditLimitMinor: '5000000' },
    after: { creditLimitMinor: '8000000' },
    createdAt: '2026-06-09T09:40:00Z',
  },
  {
    id: 'aud-04',
    actor: adminActor,
    action: 'warehouse.correct',
    entityType: 'warehouse',
    entityId: 'wh-01',
    reason: 'Инвентаризация: расхождение по позиции',
    before: { stockMinor: '120' },
    after: { stockMinor: '116' },
    createdAt: '2026-06-09T10:05:00Z',
  },
  {
    id: 'aud-05',
    actor: supActor,
    action: 'van_inventory.correct',
    entityType: 'van_inventory',
    entityId: reps[2].id,
    reason: 'Корректировка остатка у ТП после сверки',
    before: { onHandMinor: '40' },
    after: { onHandMinor: '38' },
    createdAt: '2026-06-09T10:20:00Z',
  },
  {
    id: 'aud-06',
    actor: adminActor,
    action: 'cash.correct',
    entityType: 'cash',
    entityId: reps[1].id,
    reason: 'Округление при инкассации',
    before: { cashMinor: '1500050' },
    after: { cashMinor: '1500000' },
    createdAt: '2026-06-09T10:35:00Z',
  },
  {
    id: 'aud-07',
    actor: adminActor,
    action: 'cash_refund.fulfill',
    entityType: 'cash_refund_request',
    entityId: 'crr-02',
    reason: 'Возврат на Kaspi',
    before: { status: 'in_progress' },
    after: { status: 'done' },
    createdAt: '2026-06-09T10:50:00Z',
  },
  {
    id: 'aud-08',
    actor: adminActor,
    action: 'order.reject',
    entityType: 'order',
    entityId: 'doc-06-2',
    reason: 'Нет товара на складе',
    before: { orderStatus: 'new' },
    after: { orderStatus: 'rejected' },
    createdAt: '2026-06-09T11:05:00Z',
  },
  {
    id: 'aud-09',
    actor: adminActor,
    action: 'user.deactivate',
    entityType: 'user',
    entityId: 'usr-sup-02',
    reason: 'Сотрудник уволен',
    before: { status: 'active' },
    after: { status: 'inactive' },
    createdAt: '2026-06-09T11:18:00Z',
  },
  {
    id: 'aud-10',
    actor: supActor,
    action: 'visit.unflag_suspicious',
    entityType: 'visit',
    entityId: 'vis-09',
    reason: 'Проверено — координаты корректны',
    before: { suspicious: true },
    after: { suspicious: false },
    createdAt: '2026-06-09T11:32:00Z',
  },
  {
    id: 'aud-11',
    actor: adminActor,
    action: 'point.auto_block',
    entityType: 'point',
    entityId: points[4].id,
    reason: 'Превышен кредитный лимит',
    before: { salesBlocked: false },
    after: { salesBlocked: true, blockReason: 'auto_limit' },
    createdAt: '2026-06-09T11:44:00Z',
  },
  {
    id: 'aud-12',
    actor: adminActor,
    action: 'sync_error.close',
    entityType: 'sync_error',
    entityId: 'serr-01',
    reason: 'Разобрано вручную, запись закрыта',
    before: { syncStatus: 'error' },
    after: { syncStatus: 'closed' },
    createdAt: '2026-06-09T11:55:00Z',
  },
];
