import type {
  AssignmentScope,
  ChecklistField,
  ChecklistFieldType,
} from '@/api/checklists.api';

/* ─────────────────────────── Области назначения ─────────────────────────── */

export const ASSIGNMENT_SCOPES: readonly AssignmentScope[] = [
  'all',
  'group',
  'point',
  'visitType',
];

const SCOPE_LABELS: Record<AssignmentScope, string> = {
  all: 'Все точки',
  group: 'Группа',
  point: 'Точка',
  visitType: 'Тип визита',
};

/** Человекочитаемая подпись области назначения. */
export function assignmentScopeLabel(scope: AssignmentScope): string {
  return SCOPE_LABELS[scope] ?? scope;
}

/** Требуется ли refId для области (всё, кроме «Все точки»). */
export function scopeNeedsRef(scope: AssignmentScope): boolean {
  return scope !== 'all';
}

/* ─────────────────────────── Частота ─────────────────────────── */

/** Частота строкой: null → «—», 0|1 → «Каждый визит», иначе «Раз в N дн.». */
export function frequencyLabel(frequencyDays: number | null): string {
  if (frequencyDays == null) return '—';
  if (frequencyDays <= 1) return 'Каждый визит';
  return `Раз в ${frequencyDays} дн.`;
}

/* ─────────────────────────── Типы вопросов ─────────────────────────── */

export const FIELD_TYPES: readonly ChecklistFieldType[] = [
  'yes_no',
  'select',
  'number',
  'comment',
];

const FIELD_TYPE_LABELS: Record<ChecklistFieldType, string> = {
  yes_no: 'Да / Нет',
  select: 'Выбор из списка',
  number: 'Число',
  comment: 'Комментарий',
};

/** Человекочитаемая подпись типа вопроса. */
export function fieldTypeLabel(type: ChecklistFieldType): string {
  return FIELD_TYPE_LABELS[type] ?? type;
}

/** Краткая сводка по версии: «N вопр. · M фото». */
export function fieldsSummary(fields: ChecklistField[]): string {
  const n = fields.length;
  return `${n} ${pluralQuestions(n)}`;
}

function pluralQuestions(n: number): string {
  const mod10 = n % 10;
  const mod100 = n % 100;
  if (mod10 === 1 && mod100 !== 11) return 'вопрос';
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 10 || mod100 >= 20)) return 'вопроса';
  return 'вопросов';
}

/* ─────────────────────────── UUID-валидация refId ─────────────────────────── */

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Бэкенд требует UUID для refId не-`all` областей. */
export function isUuid(v: string): boolean {
  return UUID_RE.test(v.trim());
}

/* ─────────────────────────── Черновик редактора версии ─────────────────────────── */

/**
 * Локальная модель вопроса в редакторе. Несёт стабильный `key` для @dnd-kit и
 * React-списков (id вопросов бэкенд не отдаёт — поля анонимны внутри версии).
 */
export interface FieldDraft {
  key: string;
  type: ChecklistFieldType;
  label: string;
  required: boolean;
  /** Опции для type==='select'. Хранится всегда, в DTO попадает только для select. */
  options: string[];
}

let draftSeq = 0;
/** Уникальный ключ черновика вопроса (для key/dnd). */
export function nextDraftKey(): string {
  draftSeq += 1;
  return `f${Date.now().toString(36)}-${draftSeq}`;
}

/** Пустой черновик вопроса (по умолчанию — да/нет, обязательный). */
export function emptyFieldDraft(): FieldDraft {
  return { key: nextDraftKey(), type: 'yes_no', label: '', required: true, options: [] };
}

/** Из доменного поля версии — черновик редактора. */
export function fieldToDraft(field: ChecklistField): FieldDraft {
  return {
    key: nextDraftKey(),
    type: field.type,
    label: field.label,
    required: field.required,
    options: field.type === 'select' ? [...(field.options ?? [])] : [],
  };
}

/** Из черновика — доменное поле (options только для select). */
export function draftToField(draft: FieldDraft): ChecklistField {
  const base: ChecklistField = {
    type: draft.type,
    label: draft.label.trim(),
    required: draft.required,
  };
  if (draft.type === 'select') {
    base.options = draft.options.map((o) => o.trim()).filter((o) => o.length > 0);
  }
  return base;
}

/**
 * Валидация черновиков версии. Возвращает массив сообщений (пуст → валидно):
 * ≥1 вопрос, у каждого непустой label, у select ≥1 непустая опция.
 */
export function validateDrafts(drafts: FieldDraft[]): string[] {
  const errors: string[] = [];
  if (drafts.length === 0) {
    errors.push('Добавьте хотя бы один вопрос.');
    return errors;
  }
  drafts.forEach((d, i) => {
    const n = i + 1;
    if (!d.label.trim()) errors.push(`Вопрос ${n}: введите формулировку.`);
    if (d.type === 'select') {
      const opts = d.options.map((o) => o.trim()).filter(Boolean);
      if (opts.length === 0) errors.push(`Вопрос ${n}: добавьте хотя бы один вариант ответа.`);
    }
  });
  return errors;
}
