import type { ApiError } from '@/api/types';

/**
 * Словарь домен-код → человекочитаемый ru-текст (план §10.1, common §4.3).
 * Покрывает все доменные коды Admin Web. Ключи стабильны (snake/UPPER_CASE),
 * совпадают с серверными `code` и ключами в карте `errors`.
 */
const CODE_MESSAGES: Record<string, string> = {
  /* ─── Аутентификация / сессия ─── */
  INVALID_CREDENTIALS: 'Неверный email или пароль',
  USER_DEACTIVATED: 'Аккаунт деактивирован',
  COMPANY_SUSPENDED: 'Компания приостановлена',
  INVALID_TOKEN: 'Сессия недействительна, войдите снова',
  SESSION_EXPIRED: 'Сессия истекла, войдите снова',

  /* ─── Пользователи / справочники (дубликаты) ─── */
  DUPLICATE_PHONE: 'Телефон уже занят',
  DUPLICATE_EMAIL: 'Email уже занят',

  /* ─── Точки ─── */
  POINT_BLOCKED: 'Продажи по точке заблокированы',
  POINT_NOT_ACTIVE: 'Точка не активна',
  POINT_NOT_FOUND: 'Точка не найдена',
  POINT_REQUIRED_FIELDS: 'Заполните обязательные поля и координаты точки',

  /* ─── Маршруты (A10) ─── */
  /**
   * Wave 17 (D65, BR_023): состав маршрута отвергнут — точка не закреплена за ТП
   * маршрута, не существует либо принадлежит чужому тенанту (все три случая
   * неразличимы, `POINT_NOT_FOUND` на ручках маршрутов не приходит).
   */
  ROUTE_POINT_OUT_OF_SCOPE: 'Точка не закреплена за этим торговым представителем',

  /* ─── Опасные действия / основания ─── */
  REASON_REQUIRED: 'Укажите основание',
  RETURN_REASON_REQUIRED: 'Укажите причину возврата',

  /* ─── Дебиторка / лимиты ─── */
  RECEIVABLE_BELOW_ZERO: 'Корректировка увела бы долг ниже нуля',
  OVER_CREDIT_LIMIT: 'Превышен кредитный лимит — требуется ручное разрешение',

  /* ─── Остатки / наличные ─── */
  INSUFFICIENT_WAREHOUSE_STOCK: 'Недостаточно товара на складе',
  INSUFFICIENT_VAN_STOCK: 'Недостаточно товара у ТП',
  INSUFFICIENT_CASH: 'Недостаточно наличных у ТП',
  /**
   * Касса компании (A30). С Wave 19 считается по КАРМАНУ (наличные / безнал) — соседний
   * остаток нехватку не покрывает. Экраны с известным карманом уточняют текст сами.
   */
  INSUFFICIENT_CASH_DESK: 'В кассе компании недостаточно денег',

  /* ─── Обработка заказа / денежные возвраты ─── */
  ORDER_ALREADY_SHIPPED: 'Заказ уже отгружен',
  ORDER_NOT_NEW: 'Заказ не в статусе «Новый»',
  /** Общая доменная валидация статус-машины (возвраты, переходы состояний). */
  VALIDATION: 'Действие недоступно в текущем статусе',

  /* ─── Визит / чекап ─── */
  CHECKUP_REQUIRED: 'Чекап не выполнен — действие недоступно',
  /**
   * ⚠ `CHECKLIST_ASSIGNED_TO_POINTS` (Wave 24, D78) в словарь НЕ добавлять: серверный
   * `message` несёт КОЛИЧЕСТВО назначенных точек, а `getErrorMessage` отдаёт приоритет
   * словарю и это число потеряет. Экран архивации показывает серверный текст как есть.
   */
  SIGNATURE_REQUIRED: 'Требуется подпись',

  /* ─── Скоуп / доступ ─── */
  SCOPE_FORBIDDEN: 'Объект вне зоны вашего доступа',

  /* ─── Настройки (операционные параметры) ─── */
  INVALID_CONFIG: 'Некорректное значение параметра',

  /* ─── Каталог / возвраты ─── */
  PRODUCT_NOT_IN_CATALOG: 'Товар вне каталога',
  RETURN_SOURCE_NOT_FOUND: 'Не найден исходный документ для возврата',

  /* ─── Обучение компании: авторинг (A31/A32, Wave 21) ───
   * ⚠ `VALIDATION` здесь покрывает и превышение лимитов (50 курсов / 100 уроков) — словарный
   * текст для них бесполезен, экраны авторинга показывают серверный `message`
   * (`toastServerError`). Ниже — только коды с однозначной причиной.
   */
  TRAINING_VIDEO_NOT_UPLOADED: 'Загрузка не подтверждена — перезалейте ролик',
  UNSUPPORTED_CONTENT_TYPE: 'Поддерживается только видео в формате MP4',
  FILE_TOO_LARGE: 'Файл больше 200 МБ',

  /* ─── *_NOT_FOUND (скрываем существование вне тенант-скоупа) ─── */
  /** Курс обучения компании (Wave 21) — отдельный код от урока, обрабатывать оба. */
  TRAINING_COURSE_NOT_FOUND: 'Курс не найден',
  /** Урок обучения (в схеме бэкенда — `training_block`). */
  TRAINING_BLOCK_NOT_FOUND: 'Урок не найден',
  TRAINING_QUESTION_NOT_FOUND: 'Вопрос не найден',
  CHECKLIST_NOT_FOUND: 'Чек-лист не найден',
  PRODUCT_NOT_FOUND: 'Товар не найден',
  COUNTERPARTY_NOT_FOUND: 'Контрагент не найден',
  WAREHOUSE_NOT_FOUND: 'Склад не найден',
  USER_NOT_FOUND: 'Пользователь не найден',
  VISIT_NOT_FOUND: 'Визит не найден',
  SHIFT_NOT_FOUND: 'Смена не найдена',
  EMPLOYEE_NOT_FOUND: 'Сотрудник не найден',
  DOCUMENT_NOT_FOUND: 'Документ не найден',
  ORDER_NOT_FOUND: 'Заказ не найден',
  CASH_REFUND_NOT_FOUND: 'Запрос на возврат не найден',
};

/** Фолбэк по HTTP-коду, когда домен-код отсутствует. */
const HTTP_MESSAGES: Record<number, string> = {
  0: 'Что-то пошло не так, повторите',
  400: 'Некорректный запрос',
  401: 'Сессия истекла, войдите снова',
  403: 'Нет доступа',
  404: 'Не найдено',
  409: 'Конфликт состояния',
  413: 'Файл слишком большой',
  422: 'Проверьте корректность данных',
  429: 'Слишком много запросов, повторите позже',
  500: 'Что-то пошло не так, повторите',
  503: 'Сервис временно недоступен',
};

/**
 * Технические `message` фреймворка — их нельзя показывать пользователю.
 * Полевая `422` от `ValidationPipe` приходит с `code: null` и английским
 * «Unprocessable Entity Exception»; `404` несуществующего маршрута — с «Cannot POST /...».
 * Для таких ответов человекочитаемый текст даёт только фолбэк по HTTP-коду.
 */
function isTechnicalMessage(message: string): boolean {
  return /Exception$/.test(message) || /^Cannot (GET|POST|PATCH|PUT|DELETE) /.test(message);
}

/** Серверный текст, который допустимо показать пользователю как есть (не техпоток фреймворка). */
export function isUsableServerMessage(message: string | undefined): boolean {
  return Boolean(message) && !isTechnicalMessage(message as string);
}

/**
 * Человекочитаемое сообщение для нормализованной ошибки.
 * Приоритет: домен-код → серверный `message` → фолбэк по HTTP → общий.
 */
export function getErrorMessage(apiError: ApiError): string {
  if (apiError.code && CODE_MESSAGES[apiError.code]) {
    return CODE_MESSAGES[apiError.code];
  }
  if (apiError.message && !isTechnicalMessage(apiError.message)) {
    return apiError.message;
  }
  return HTTP_MESSAGES[apiError.status] ?? HTTP_MESSAGES[0];
}

/** Текст причины полевой ошибки по ключу (`errors`-карта) или сам ключ как фолбэк. */
export function getFieldErrorMessage(key: string): string {
  return CODE_MESSAGES[key] ?? key;
}
