/**
 * Константы путей API (относительно `baseURL = '/api/v1/admin'`).
 * Пути с параметрами — функции-билдеры. Переиспользуются всеми фазами/фичами.
 *
 * Источник — план §14 (маппинг эндпоинт↔экран) и `endpoints_admin.md`.
 * Это каркас: каждому домену даны базовый путь + билдеры действий.
 */

/* ─────────────────────────── Auth / сессия ─────────────────────────── */
export const AUTH_LOGIN = '/auth/login';
export const AUTH_REFRESH = '/auth/refresh';
export const AUTH_LOGOUT = '/auth/logout';
export const AUTH_ME = '/auth/me';
export const AUTH_FORGOT_PASSWORD = '/auth/forgot-password';
export const AUTH_RESET_PASSWORD = '/auth/reset-password';

/** Пути, к которым НЕ добавляется заголовок Authorization (публичные). */
export const PUBLIC_PATHS: readonly string[] = [
  AUTH_LOGIN,
  AUTH_REFRESH,
  AUTH_FORGOT_PASSWORD,
  AUTH_RESET_PASSWORD,
];

/* ─────────────────────────── Дашборд (A2) ─────────────────────────── */
export const DASHBOARD = '/dashboard';

/* ─────────────────────────── Визиты, фото, карта, смены (A3–A6) ─────────────────────────── */
export const VISITS = '/visits';
export const visitById = (id: string) => `/visits/${id}`;
export const visitFlag = (id: string) => `/visits/${id}/flag-suspicious`;
export const visitUnflag = (id: string) => `/visits/${id}/unflag-suspicious`;

export const PHOTOS = '/photos';
export const MAP_POINTS = '/map/points';

export const SHIFTS = '/shifts';
export const shiftById = (id: string) => `/shifts/${id}`;
export const shiftTrack = (id: string) => `/shifts/${id}/track`;

/* ─────────────────────────── Точки (A7–A9) ─────────────────────────── */
export const POINTS = '/points';
export const pointById = (id: string) => `/points/${id}`;
export const pointActivate = (id: string) => `/points/${id}/activate`;
export const pointSuspend = (id: string) => `/points/${id}/suspend`;
export const pointArchive = (id: string) => `/points/${id}/archive`;
export const pointBlock = (id: string) => `/points/${id}/block`;
export const pointUnblock = (id: string) => `/points/${id}/unblock`;
export const pointLimit = (id: string) => `/points/${id}/limit`;
/** Отказ по заявке с поля (Wave 27, D91) — ТОЛЬКО admin, необратим, каскадом бьёт заказы. */
export const pointReject = (id: string) => `/points/${id}/reject`;

/* ─────────────────────────── Маршруты (A10) ─────────────────────────── */
export const ROUTES = '/routes';
export const routeById = (id: string) => `/routes/${id}`;
export const routeCopy = (id: string) => `/routes/${id}/copy`;

/* ─────────────────────────── Сотрудники (A11–A12) ─────────────────────────── */
export const EMPLOYEES = '/employees';
export const employeeById = (id: string) => `/employees/${id}`;

/* ─────────────────────────── Пользователи и роли (A28) ─────────────────────────── */
export const USERS = '/users';
export const userById = (id: string) => `/users/${id}`;
export const userResetPassword = (id: string) => `/users/${id}/reset-password`;
export const userDeactivate = (id: string) => `/users/${id}/deactivate`;
export const userActivate = (id: string) => `/users/${id}/activate`;
export const userAssignments = (id: string) => `/users/${id}/assignments`;

/* ─────────────────────────── Документы и заказы (A13–A16) ─────────────────────────── */
export const DOCUMENTS = '/documents';
export const documentById = (id: string) => `/documents/${id}`;
export const documentCorrect = (id: string) => `/documents/${id}/correct`;
export const documentResend = (id: string) => `/documents/${id}/resend`;

// Заказ на доставку исполняет ТП выгрузкой из машины: `ship`/`assign-rep`/`unassign-rep`
// сняты вместе с развилкой «склад/ТП» (решение владельца 2026-08-08).
export const orderReject = (id: string) => `/orders/${id}/reject`;

export const CASH_REFUND_REQUESTS = '/cash-refund-requests';
export const cashRefundTake = (id: string) => `/cash-refund-requests/${id}/take`;
export const cashRefundFulfill = (id: string) => `/cash-refund-requests/${id}/fulfill`;
export const cashRefundReject = (id: string) => `/cash-refund-requests/${id}/reject`;

/* ─────────────────────────── Дебиторка, лимиты (A17–A20) ─────────────────────────── */
export const RECEIVABLES_SUMMARY = '/receivables/summary';
export const RECEIVABLES_DEBTORS = '/receivables/debtors';
export const receivablesPoint = (pointId: string) => `/receivables/points/${pointId}`;
export const receivablesPointAdjust = (pointId: string) => `/receivables/points/${pointId}/adjust`;
/** A20 — лента лимитов и блокировок (read-only; запись — через мутации точек). */
export const LIMITS = '/limits';

/* ─────────────────────────── Склады и остатки (A21) ─────────────────────────── */
export const WAREHOUSES = '/warehouses';
export const warehouseById = (id: string) => `/warehouses/${id}`;
export const warehouseStock = (id: string) => `/warehouses/${id}/stock`;
export const warehouseMovements = (id: string) => `/warehouses/${id}/movements`;
export const warehouseIssue = (id: string) => `/warehouses/${id}/issue`;
export const warehouseReceipt = (id: string) => `/warehouses/${id}/receipt`;
export const warehouseCorrect = (id: string) => `/warehouses/${id}/correct`;
/** A21 (Wave 14) — СЦЕПЛЕННАЯ корректировка перемещения склад↔ТП: одна транзакция, два реестра. */
export const warehouseCorrectTransfer = (id: string) => `/warehouses/${id}/correct-transfer`;

/* ─────────────────────────── Товар у ТП (A22) ─────────────────────────── */
export const VAN_INVENTORY = '/van-inventory';
export const vanInventoryByRep = (repId: string) => `/van-inventory/${repId}`;
export const vanInventoryLoad = (repId: string) => `/van-inventory/${repId}/load`;
export const vanInventoryHandover = (repId: string) => `/van-inventory/${repId}/handover`;
export const vanInventoryCorrect = (repId: string) => `/van-inventory/${repId}/correct`;

/* ─────────────────────────── Наличные у ТП (A23) ─────────────────────────── */
export const CASH = '/cash';
export const cashByRep = (repId: string) => `/cash/${repId}`;
export const cashDeposit = (repId: string) => `/cash/${repId}/deposit`;
export const cashCorrect = (repId: string) => `/cash/${repId}/correct`;

/* ─────────────────────────── Касса компании (A30, Wave 14) ───────────────────────────
 * ⚠ НЕ путать с A23 выше: `/cash` — деньги У КОНКРЕТНОГО ТП, `/cash-desk` — деньги
 * КОМПАНИИ, одна касса на тенант (без `:repId` в пути). Раздел admin-only.
 */
export const CASH_DESK = '/cash-desk';
export const CASH_DESK_MOVEMENTS = '/cash-desk/movements';
export const CASH_DESK_INCOME = '/cash-desk/income';
export const CASH_DESK_EXPENSE = '/cash-desk/expense';
export const CASH_DESK_CORRECT = '/cash-desk/correct';

/* ─────────────────────────── Справочники (A26) ─────────────────────────── */
export const PRODUCTS = '/products';
export const productById = (id: string) => `/products/${id}`;
export const COUNTERPARTIES = '/counterparties';
export const counterpartyById = (id: string) => `/counterparties/${id}`;

/* ─────────────────────────── Чек-листы (A27) ─────────────────────────── */
export const CHECKLISTS = '/checklists';
export const checklistById = (id: string) => `/checklists/${id}`;
export const checklistVersion = (id: string) => `/checklists/${id}/version`;

/* ─────────────────────────── Настройки (A29) ─────────────────────────── */
export const SETTINGS = '/settings';

/* ─────────────────── Обучение компании: авторинг (A31/A32, Wave 21 S2) ───────────────────
 * Двухуровневая модель: КУРС (владелец говорит «блок») → УРОК (в схеме `training_block`).
 * Платформенный курс «Обучение приложению» здесь не виден — по прямому id 404.
 * Удаление — НЕ HTTP DELETE, а POST …/delete с телом {reason} (тело у DELETE ненадёжно
 * проходит прокси) — единственное исключение: снятие видео урока (E14).
 */
export const TRAINING_COURSES = '/training/courses';
export const trainingCourseById = (id: string) => `/training/courses/${id}`;
export const trainingCoursePublish = (id: string) => `/training/courses/${id}/publish`;
export const trainingCourseUnpublish = (id: string) => `/training/courses/${id}/unpublish`;
export const trainingCourseDelete = (id: string) => `/training/courses/${id}/delete`;
export const trainingCourseLessons = (id: string) => `/training/courses/${id}/lessons`;
export const trainingLessonById = (id: string) => `/training/lessons/${id}`;
export const trainingLessonDelete = (id: string) => `/training/lessons/${id}/delete`;
export const trainingLessonVideo = (id: string) => `/training/lessons/${id}/video`;
export const trainingLessonVideoPresign = (id: string) => `/training/lessons/${id}/video/presign`;
export const trainingLessonVideoConfirm = (id: string) => `/training/lessons/${id}/video/confirm`;
export const trainingLessonQuestions = (id: string) => `/training/lessons/${id}/questions`;
export const trainingQuestionById = (qid: string) => `/training/questions/${qid}`;
export const trainingQuestionDelete = (qid: string) => `/training/questions/${qid}/delete`;

/* ─────────────────────────── Синхронизация и аудит (A24–A25) ─────────────────────────── */
export const SYNC_MONITOR = '/sync/monitor';
export const SYNC_ERRORS = '/sync/errors';
export const syncErrorClose = (id: string) => `/sync/errors/${id}/close`;

export const AUDIT = '/audit';

/* ─────────────────────────── Выгрузки Excel/PDF (Wave 3+) ─────────────────────────── */
export const EXPORTS = '/exports';
export const exportById = (id: string) => `/exports/${id}`;
export const exportDownload = (id: string) => `/exports/${id}/download`;
