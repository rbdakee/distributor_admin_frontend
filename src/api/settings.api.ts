import { http } from './http';
import { SETTINGS } from './endpoints';
import type { ConfigSource, FieldMode } from './types';

/**
 * Тонкий API-слой раздела «Системные настройки» (A29). ADMIN-only.
 *
 * Бэкенд оборачивает каждое значение в {value, source, readOnly?}: source отражает,
 * стандартное это значение или переопределённое компанией; policy-значения помечены
 * readOnly (меняются только в кабинете суперадмина). PATCH принимает ТОЛЬКО
 * операционные ключи (raw-значения, без обёртки); попытка прислать policy-ключ → 403
 * SCOPE_FORBIDDEN.
 */

/** Обёртка значения конфига: само значение + его источник (+ опц. флаг read-only). */
export interface ConfigValue<T> {
  value: T;
  source: ConfigSource;
  readOnly?: boolean;
}

/** Пороги автоблокировки продаж точки: долг (minor-строка) + дни просрочки. */
export interface AutoblockThresholds {
  /** Долг в minor-единицах (тиынах), СТРОКОЙ — контракт денег (план §10.3). */
  debtMinor: string;
  /** Дни просрочки до автоблокировки. */
  overdueDays: number;
}

/** Раздел «Политика обучения» — read-only, меняется только суперадмином. */
export interface SettingsPolicy {
  trainingRequired: ConfigValue<boolean>;
  trainingMinScore: ConfigValue<number>;
}

/** Раздел «Операционные параметры» — редактируется администратором компании. */
export interface SettingsOperational {
  defaultPaymentTermDays: ConfigValue<number>;
  agingRanges: ConfigValue<string[]>;
  geoTrackingIntervalSec: ConfigValue<number>;
  autoblockThresholds: ConfigValue<AutoblockThresholds>;
  kaspiEnabled: ConfigValue<boolean>;
  /**
   * Режим полевой работы (Wave 26, ADR D84). Стандарт У КАЖДОЙ компании — `split`
   * (новым его даёт дефолт конфига, существующим — миграция), поэтому сброс ключа
   * ВСЕГДА возвращает «Разделённый».
   */
  fieldMode: ConfigValue<FieldMode>;
}

/** Ответ GET/PATCH /settings: политика (read-only) + операционные параметры. */
export interface SettingsResponse {
  policy: SettingsPolicy;
  operational: SettingsOperational;
}

/**
 * Тело PATCH /settings: ТОЛЬКО операционные ключи, raw-значения (без {value,source}).
 * Слать частично — присланные ключи становятся source: "override". Policy-ключи
 * НЕ входят (их отправка → 403 SCOPE_FORBIDDEN).
 *
 * Значение `null` СБРАСЫВАЕТ override ключа → при чтении `source` снова "standard"
 * (BACKEND_RESPONSE §4). Симметрично установке значения.
 */
export interface UpdateSettingsDto {
  defaultPaymentTermDays?: number | null;
  /** Границы aging-бакетов дебиторки (raw `string[]`); `null` — сброс к стандарту. */
  agingRanges?: string[] | null;
  geoTrackingIntervalSec?: number | null;
  autoblockThresholds?: AutoblockThresholds | null;
  kaspiEnabled?: boolean | null;
  /**
   * Режим полевой работы; `null` — сброс к стандарту (всегда `split`). Значение вне
   * списка → `422 INVALID_CONFIG`, `errors: { fieldMode: 'INVALID_CONFIG' }`.
   *
   * ⚠ Переключение режима делает недействительным курсор синхронизации КАЖДОГО
   * устройства ТП: следующий запрос получит `409 CURSOR_INVALID` и приложение сделает
   * один полный pull вместо дельты. Уже назначенные подроли режим НЕ стирает.
   */
  fieldMode?: FieldMode | null;
}

/** Операционные ключи, которые можно сбросить к стандарту (`null`). */
export type ResettableSettingKey = keyof UpdateSettingsDto;

export const settingsApi = {
  get: () => http.get<SettingsResponse>(SETTINGS).then((r) => r.data),
  update: (dto: UpdateSettingsDto) =>
    http.patch<SettingsResponse>(SETTINGS, dto).then((r) => r.data),
};
