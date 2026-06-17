/**
 * Хелпер отображения ref-объектов бэкенда (`UserRefDto {id,fullName}` /
 * `EntityRefDto {id,name}`). По контракту live-бэка (BACKEND_HANDOFF live-wiring
 * 2026-06-17, §3): сам ref может прийти `null` (если `*Id=null` или объект вне
 * тенант-скоупа), а у резолвленного ref имя может быть `null` (не резолвится).
 * Архивные (soft-delete) сущности имя сохраняют. UI не должен падать ни на одном
 * из этих случаев — отсюда единый фолбэк «—».
 */

/** Ref-объект с человекочитаемым именем (ТП — `fullName`, точка/сущность — `name`). */
export interface NamedRef {
  id: string;
  fullName?: string | null;
  name?: string | null;
}

/** Отображаемое имя ref-объекта; `null`/пустое имя/отсутствие ref → `fallback`. */
export function refLabel(ref: NamedRef | null | undefined, fallback = '—'): string {
  if (!ref) return fallback;
  return ref.fullName ?? ref.name ?? fallback;
}
