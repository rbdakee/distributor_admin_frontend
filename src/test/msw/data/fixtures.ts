/**
 * Детерминированные сид-данные для MSW-моков полевых экранов (Wave 3).
 *
 * Принципы:
 * - НИКАКОГО Math.random / Date.now — только фиксированные литералы, чтобы моки были
 *   воспроизводимы между перезагрузками и тестами.
 * - Опорная дата — 2026-06-09 (день дашборда по умолчанию). Все ISO-строки относительны к ней.
 * - Координаты — район Алматы (lat ~43.2–43.3, lng ~76.8–77.0).
 * - Деньги и количества — СТРОКА в minor-units (копейки/штуки×1), чтобы не терять точность.
 *
 * Источник форм — endpoints_admin.md §2/§3/§5/§11. Хендлеры берут отсюда сид + хелперы
 * резолва имён по id (P2-конвенция: вложенные {id,fullName}/{id,name} рядом со ссылками).
 */

import type {
  PointStatus,
  SyncStatus,
  TrainingStatus,
  UserStatus,
  VisitType,
} from '@/api/types';

/* ─────────────────────────── Типы фикстур ─────────────────────────── */

/** Торговый представитель (полевой сотрудник). */
export interface RepFixture {
  id: string;
  fullName: string;
  phone: string;
  iin: string;
  status: UserStatus;
}

/** Супервайзер (куратор ТП). */
export interface SupervisorFixture {
  id: string;
  fullName: string;
}

/** Геокоордината с временной меткой. */
export interface GeoPoint {
  lat: number;
  lng: number;
}

/** Точка геотрека смены. */
export interface TrackPoint {
  lat: number;
  lng: number;
  at: string;
  accuracy: number;
}

/** Торговая точка на карте/в списке. */
export interface PointFixture {
  id: string;
  name: string;
  region: string;
  lat: number;
  lng: number;
  status: PointStatus;
  hasDebt: boolean;
  salesRepId: string;
  supervisorId: string;
}

/** Последняя гео-отметка смены. */
export interface ShiftLastGeo {
  lat: number;
  lng: number;
  at: string;
}

/** Смена ТП с геотреком. */
export interface ShiftFixture {
  id: string;
  salesRepId: string;
  status: 'active' | 'closed';
  startedAt: string;
  endedAt: string | null;
  visitsDone: number;
  lastGeo: ShiftLastGeo;
  track: TrackPoint[];
}

/** Фото визита. */
export interface VisitPhoto {
  id: string;
  url: string;
  photoType: string;
  takenAt: string;
}

/** Ответ чек-листа визита (A4). Значение зависит от типа вопроса. */
export interface ChecklistAnswer {
  label: string;
  type: 'yes_no' | 'select' | 'number' | 'comment';
  value: boolean | string | number | null;
  required: boolean;
}

/** Чек-лист визита: версия шаблона + ответы (light-визит → checklist: null). */
export interface VisitChecklist {
  version: number;
  answers: ChecklistAnswer[];
}

/** Документ, созданный в визите. */
export interface VisitDocument {
  id: string;
  docType: string;
  amountMinor: string;
  status: string;
  /** Wave 23 (D77): документ принят без чек-листа. */
  acceptedWithoutCheckup: boolean;
}

/** Полный визит (мутируемое поле — suspicious). */
export interface VisitFixture {
  id: string;
  startedAt: string;
  endedAt: string | null;
  durationSec: number;
  salesRepId: string;
  pointId: string;
  visitType: VisitType;
  photoCount: number;
  docCount: number;
  syncStatus: SyncStatus;
  suspicious: boolean;
  geoWarning: boolean;
  /** Wave 23 (D77): визит принят без обязательного чек-листа (ставит сервер, снять нельзя). */
  checkupBypassed: boolean;
  entryGeo: GeoPoint;
  exitGeo: GeoPoint | null;
  photos: VisitPhoto[];
  /** Чек-лист визита; для light-визита — null (не version 0). */
  checklist: VisitChecklist | null;
  documents: VisitDocument[];
}

/** Блок обучения с результатом. */
export interface TrainingBlock {
  name: string;
  status: TrainingStatus;
  score: number | null;
}

/** Сотрудник (карточка A11/A12) — производное от reps. */
export interface EmployeeFixture {
  id: string;
  fullName: string;
  status: UserStatus;
  supervisorName: string;
  pointsCount: number;
  stats: {
    visitsPlanned: number;
    visitsActual: number;
    withPhotoPct: number;
    avgDurationSec: number;
    salesMinor: string;
    collectedMinor: string;
    overdueMinor: string;
  };
  training: {
    status: TrainingStatus;
    blocks: TrainingBlock[];
  };
}

/* ─────────────────────────── Торговые представители (6, один inactive) ─────────────────────────── */

export const reps: RepFixture[] = [
  { id: 'rep-01', fullName: 'Иванов Иван Иванович', phone: '+77011234501', iin: '900101300101', status: 'active' },
  { id: 'rep-02', fullName: 'Петров Пётр Петрович', phone: '+77011234502', iin: '910202300202', status: 'active' },
  { id: 'rep-03', fullName: 'Сидоров Сидор Сидорович', phone: '+77011234503', iin: '920303300303', status: 'active' },
  { id: 'rep-04', fullName: 'Ахметов Арман Бекович', phone: '+77011234504', iin: '930404300404', status: 'active' },
  { id: 'rep-05', fullName: 'Жумабаев Дамир Серикович', phone: '+77011234505', iin: '940505300505', status: 'active' },
  // Неактивный — для проверки приглушения в списках.
  { id: 'rep-06', fullName: 'Касымов Нурлан Ерланович', phone: '+77011234506', iin: '950606300606', status: 'inactive' },
];

/* ─────────────────────────── Супервайзеры (2) ─────────────────────────── */

export const supervisors: SupervisorFixture[] = [
  { id: 'sup-01', fullName: 'Болатов Болат Сансызбаевич' },
  { id: 'sup-02', fullName: 'Нурланова Айгуль Маратовна' },
];

/* ─────────────────────────── Торговые точки (12) ─────────────────────────── */

export const points: PointFixture[] = [
  { id: 'pt-01', name: 'Магазин №1 «Береке»', region: 'Алмалинский', lat: 43.241, lng: 76.915, status: 'active', hasDebt: true, salesRepId: 'rep-01', supervisorId: 'sup-01' },
  { id: 'pt-02', name: 'Маркет «Сауле»', region: 'Алмалинский', lat: 43.248, lng: 76.929, status: 'active', hasDebt: false, salesRepId: 'rep-01', supervisorId: 'sup-01' },
  { id: 'pt-03', name: 'Супермаркет «Достык»', region: 'Бостандыкский', lat: 43.233, lng: 76.945, status: 'active', hasDebt: true, salesRepId: 'rep-02', supervisorId: 'sup-01' },
  { id: 'pt-04', name: 'ТД «Алтын»', region: 'Бостандыкский', lat: 43.226, lng: 76.951, status: 'suspended', hasDebt: false, salesRepId: 'rep-02', supervisorId: 'sup-01' },
  { id: 'pt-05', name: 'Лавка «Нур»', region: 'Медеуский', lat: 43.255, lng: 76.962, status: 'active', hasDebt: true, salesRepId: 'rep-03', supervisorId: 'sup-01' },
  { id: 'pt-06', name: 'Магазин «Жулдыз»', region: 'Медеуский', lat: 43.262, lng: 76.974, status: 'new', hasDebt: false, salesRepId: 'rep-03', supervisorId: 'sup-01' },
  { id: 'pt-07', name: 'Маркет «Арман»', region: 'Ауэзовский', lat: 43.218, lng: 76.872, status: 'active', hasDebt: false, salesRepId: 'rep-04', supervisorId: 'sup-02' },
  { id: 'pt-08', name: 'Магазин «Кайнар»', region: 'Ауэзовский', lat: 43.211, lng: 76.885, status: 'active', hasDebt: true, salesRepId: 'rep-04', supervisorId: 'sup-02' },
  { id: 'pt-09', name: 'ТД «Самал»', region: 'Бостандыкский', lat: 43.229, lng: 76.957, status: 'active', hasDebt: false, salesRepId: 'rep-05', supervisorId: 'sup-02' },
  { id: 'pt-10', name: 'Лавка «Береке-2»', region: 'Жетысуский', lat: 43.288, lng: 76.938, status: 'archived', hasDebt: false, salesRepId: 'rep-05', supervisorId: 'sup-02' },
  { id: 'pt-11', name: 'Магазин «Тұмар»', region: 'Жетысуский', lat: 43.295, lng: 76.926, status: 'active', hasDebt: true, salesRepId: 'rep-05', supervisorId: 'sup-02' },
  { id: 'pt-12', name: 'Маркет «Орда»', region: 'Алмалинский', lat: 43.244, lng: 76.901, status: 'suspended', hasDebt: false, salesRepId: 'rep-06', supervisorId: 'sup-02' },
];

/* ─────────────────────────── Смены и геотрек ───────────────────────────
 * По одной смене на каждого active-ТП. Трек — ломаная 8–15 точек по Алматы.
 */

/** Строит трек как ломаную из стартовой точки с фиксированным шагом (без рандома). */
function buildTrack(
  startLat: number,
  startLng: number,
  count: number,
  startHourUtc: number,
): TrackPoint[] {
  const out: TrackPoint[] = [];
  for (let i = 0; i < count; i += 1) {
    // Зигзаг: чётные шаги — на восток-север, нечётные — лёгкий откат, всё в пределах Алматы.
    const lat = +(startLat + i * 0.0018 - (i % 3) * 0.0009).toFixed(6);
    const lng = +(startLng + i * 0.0021 - (i % 2) * 0.0011).toFixed(6);
    const minute = i * 17;
    const hour = startHourUtc + Math.floor(minute / 60);
    const min = minute % 60;
    const hh = String(hour).padStart(2, '0');
    const mm = String(min).padStart(2, '0');
    out.push({
      lat,
      lng,
      at: `2026-06-09T${hh}:${mm}:00Z`,
      accuracy: 8 + (i % 4) * 4,
    });
  }
  return out;
}

export const shifts: ShiftFixture[] = [
  {
    id: 'sh-01',
    salesRepId: 'rep-01',
    status: 'active',
    startedAt: '2026-06-09T06:00:00Z',
    endedAt: null,
    visitsDone: 6,
    lastGeo: { lat: 43.252, lng: 76.93, at: '2026-06-09T11:20:00Z' },
    track: buildTrack(43.241, 76.915, 12, 6),
  },
  {
    id: 'sh-02',
    salesRepId: 'rep-02',
    status: 'active',
    startedAt: '2026-06-09T06:05:00Z',
    endedAt: null,
    visitsDone: 5,
    lastGeo: { lat: 43.231, lng: 76.95, at: '2026-06-09T11:05:00Z' },
    track: buildTrack(43.233, 76.945, 10, 6),
  },
  {
    id: 'sh-03',
    salesRepId: 'rep-03',
    status: 'active',
    startedAt: '2026-06-09T06:10:00Z',
    endedAt: null,
    visitsDone: 4,
    lastGeo: { lat: 43.26, lng: 76.97, at: '2026-06-09T10:50:00Z' },
    track: buildTrack(43.255, 76.962, 9, 6),
  },
  {
    id: 'sh-04',
    salesRepId: 'rep-04',
    status: 'closed',
    startedAt: '2026-06-09T06:00:00Z',
    endedAt: '2026-06-09T15:30:00Z',
    visitsDone: 8,
    lastGeo: { lat: 43.215, lng: 76.88, at: '2026-06-09T15:25:00Z' },
    track: buildTrack(43.218, 76.872, 15, 6),
  },
  {
    id: 'sh-05',
    salesRepId: 'rep-05',
    status: 'active',
    startedAt: '2026-06-09T06:20:00Z',
    endedAt: null,
    visitsDone: 3,
    lastGeo: { lat: 43.29, lng: 76.93, at: '2026-06-09T10:30:00Z' },
    track: buildTrack(43.229, 76.957, 8, 6),
  },
];

/* ─────────────────────────── Визиты (~30) ───────────────────────────
 * Строим программно из детерминированной таблицы-заготовки, без рандома.
 * Разнообразие: suspicious, geoWarning, light (без фото/ответов — легитимно).
 */

/** Базовый набор ответов чек-листа для «полного» визита (A4). */
const fullChecklistAnswers: ChecklistAnswer[] = [
  { label: 'Витрина чистая?', type: 'yes_no', value: true, required: true },
  { label: 'Товар выложен по планограмме?', type: 'yes_no', value: false, required: true },
  { label: 'Состояние холодильника', type: 'select', value: 'Отличное', required: true },
  { label: 'Остаток на полке (шт)', type: 'number', value: 24, required: false },
  { label: 'Комментарий', type: 'comment', value: 'Просили довезти лимонад', required: false },
];

/** Фото визита по фиксированным seed-id (плейсхолдеры picsum). */
function buildPhotos(visitSeq: number, count: number): VisitPhoto[] {
  const types = ['storefront', 'shelf', 'fridge', 'receipt'];
  const out: VisitPhoto[] = [];
  for (let i = 0; i < count; i += 1) {
    const id = `ph-${String(visitSeq).padStart(2, '0')}-${i + 1}`;
    out.push({
      id,
      url: `https://picsum.photos/seed/${id}/640/480`,
      photoType: types[i % types.length],
      takenAt: `2026-06-09T${String(7 + (visitSeq % 8)).padStart(2, '0')}:${String((i * 7) % 60).padStart(2, '0')}:00Z`,
    });
  }
  return out;
}

/** Документы визита (продажа/возврат/оплата) по фиксированным суммам. */
function buildDocuments(visitSeq: number, count: number, bypassed: boolean): VisitDocument[] {
  const presets: Array<Pick<VisitDocument, 'docType' | 'amountMinor' | 'status'>> = [
    { docType: 'sale', amountMinor: '3500000', status: 'synced' },
    { docType: 'payment', amountMinor: '2000000', status: 'synced' },
    { docType: 'return', amountMinor: '450000', status: 'sending' },
  ];
  const out: VisitDocument[] = [];
  for (let i = 0; i < count; i += 1) {
    const p = presets[i % presets.length];
    out.push({
      id: `doc-${String(visitSeq).padStart(2, '0')}-${i + 1}`,
      ...p,
      // Обход чек-листа красит КАЖДЫЙ документ, принятый этим путём (см. checkupBypassed визита).
      acceptedWithoutCheckup: bypassed,
    });
  }
  return out;
}

/** Компактная заготовка визита для генерации (без производных полей). */
interface VisitSeed {
  salesRepId: string;
  pointId: string;
  visitType: VisitType;
  startHour: number;
  durationSec: number;
  syncStatus: SyncStatus;
  suspicious: boolean;
  geoWarning: boolean;
  /** Кол-во фото; для light — 0. */
  photoCount: number;
  /** Кол-во документов. */
  docCount: number;
  /** exitGeo отсутствует (визит ещё открыт) — редкий случай. */
  noExit?: boolean;
  /** Wave 23: визит принят без чек-листа. Дефолт — false. */
  checkupBypassed?: boolean;
}

const visitSeeds: VisitSeed[] = [
  { salesRepId: 'rep-01', pointId: 'pt-01', visitType: 'full', startHour: 7, durationSec: 1500, syncStatus: 'synced', suspicious: false, geoWarning: false, photoCount: 3, docCount: 2 },
  { salesRepId: 'rep-01', pointId: 'pt-02', visitType: 'full', startHour: 8, durationSec: 1320, syncStatus: 'synced', suspicious: false, geoWarning: false, photoCount: 2, docCount: 1 },
  { salesRepId: 'rep-01', pointId: 'pt-01', visitType: 'repeat', startHour: 9, durationSec: 600, syncStatus: 'synced', suspicious: false, geoWarning: true, photoCount: 1, docCount: 1 },
  { salesRepId: 'rep-01', pointId: 'pt-02', visitType: 'light', startHour: 10, durationSec: 180, syncStatus: 'synced', suspicious: false, geoWarning: false, photoCount: 0, docCount: 0 },
  { salesRepId: 'rep-01', pointId: 'pt-01', visitType: 'unplanned', startHour: 11, durationSec: 900, syncStatus: 'sending', suspicious: true, geoWarning: true, photoCount: 2, docCount: 0 },
  { salesRepId: 'rep-02', pointId: 'pt-03', visitType: 'full', startHour: 7, durationSec: 1680, syncStatus: 'synced', suspicious: false, geoWarning: false, photoCount: 4, docCount: 3 },
  { salesRepId: 'rep-02', pointId: 'pt-04', visitType: 'full', startHour: 8, durationSec: 1200, syncStatus: 'synced', suspicious: false, geoWarning: false, photoCount: 3, docCount: 2 },
  { salesRepId: 'rep-02', pointId: 'pt-03', visitType: 'light', startHour: 9, durationSec: 150, syncStatus: 'synced', suspicious: false, geoWarning: false, photoCount: 0, docCount: 0 },
  { salesRepId: 'rep-02', pointId: 'pt-04', visitType: 'repeat', startHour: 10, durationSec: 540, syncStatus: 'error', suspicious: true, geoWarning: false, photoCount: 1, docCount: 1 },
  { salesRepId: 'rep-02', pointId: 'pt-04', visitType: 'full', startHour: 12, durationSec: 800, syncStatus: 'synced', suspicious: false, geoWarning: false, photoCount: 0, docCount: 2, checkupBypassed: true },
  { salesRepId: 'rep-02', pointId: 'pt-03', visitType: 'full', startHour: 11, durationSec: 1100, syncStatus: 'synced', suspicious: false, geoWarning: true, photoCount: 2, docCount: 2 },
  { salesRepId: 'rep-03', pointId: 'pt-05', visitType: 'full', startHour: 7, durationSec: 1450, syncStatus: 'synced', suspicious: false, geoWarning: false, photoCount: 3, docCount: 2 },
  { salesRepId: 'rep-03', pointId: 'pt-06', visitType: 'unplanned', startHour: 8, durationSec: 720, syncStatus: 'sending', suspicious: false, geoWarning: false, photoCount: 1, docCount: 0 },
  { salesRepId: 'rep-03', pointId: 'pt-05', visitType: 'light', startHour: 9, durationSec: 120, syncStatus: 'synced', suspicious: false, geoWarning: false, photoCount: 0, docCount: 0 },
  { salesRepId: 'rep-03', pointId: 'pt-06', visitType: 'full', startHour: 10, durationSec: 1350, syncStatus: 'synced', suspicious: true, geoWarning: true, photoCount: 2, docCount: 1 },
  { salesRepId: 'rep-04', pointId: 'pt-07', visitType: 'full', startHour: 7, durationSec: 1560, syncStatus: 'synced', suspicious: false, geoWarning: false, photoCount: 4, docCount: 3 },
  { salesRepId: 'rep-04', pointId: 'pt-08', visitType: 'full', startHour: 8, durationSec: 1280, syncStatus: 'synced', suspicious: false, geoWarning: false, photoCount: 3, docCount: 2 },
  { salesRepId: 'rep-04', pointId: 'pt-07', visitType: 'repeat', startHour: 9, durationSec: 480, syncStatus: 'synced', suspicious: false, geoWarning: false, photoCount: 1, docCount: 1 },
  { salesRepId: 'rep-04', pointId: 'pt-08', visitType: 'light', startHour: 10, durationSec: 160, syncStatus: 'synced', suspicious: false, geoWarning: false, photoCount: 0, docCount: 0 },
  { salesRepId: 'rep-04', pointId: 'pt-07', visitType: 'full', startHour: 11, durationSec: 1240, syncStatus: 'synced', suspicious: false, geoWarning: true, photoCount: 2, docCount: 2 },
  { salesRepId: 'rep-04', pointId: 'pt-08', visitType: 'unplanned', startHour: 12, durationSec: 840, syncStatus: 'sending', suspicious: true, geoWarning: false, photoCount: 1, docCount: 0 },
  { salesRepId: 'rep-05', pointId: 'pt-09', visitType: 'full', startHour: 7, durationSec: 1400, syncStatus: 'synced', suspicious: false, geoWarning: false, photoCount: 3, docCount: 2 },
  { salesRepId: 'rep-05', pointId: 'pt-11', visitType: 'full', startHour: 8, durationSec: 1320, syncStatus: 'synced', suspicious: false, geoWarning: false, photoCount: 2, docCount: 1 },
  { salesRepId: 'rep-05', pointId: 'pt-09', visitType: 'light', startHour: 9, durationSec: 140, syncStatus: 'synced', suspicious: false, geoWarning: false, photoCount: 0, docCount: 0 },
  { salesRepId: 'rep-05', pointId: 'pt-11', visitType: 'repeat', startHour: 10, durationSec: 560, syncStatus: 'error', suspicious: false, geoWarning: true, photoCount: 1, docCount: 1 },
  { salesRepId: 'rep-05', pointId: 'pt-09', visitType: 'full', startHour: 11, durationSec: 1180, syncStatus: 'synced', suspicious: false, geoWarning: false, photoCount: 2, docCount: 2, noExit: true },
  { salesRepId: 'rep-01', pointId: 'pt-02', visitType: 'full', startHour: 12, durationSec: 1260, syncStatus: 'synced', suspicious: false, geoWarning: false, photoCount: 3, docCount: 2 },
  { salesRepId: 'rep-02', pointId: 'pt-04', visitType: 'full', startHour: 12, durationSec: 1020, syncStatus: 'offline', suspicious: false, geoWarning: false, photoCount: 2, docCount: 1 },
  { salesRepId: 'rep-03', pointId: 'pt-05', visitType: 'unplanned', startHour: 12, durationSec: 660, syncStatus: 'sending', suspicious: false, geoWarning: true, photoCount: 1, docCount: 0 },
  { salesRepId: 'rep-04', pointId: 'pt-07', visitType: 'light', startHour: 13, durationSec: 130, syncStatus: 'synced', suspicious: false, geoWarning: false, photoCount: 0, docCount: 0 },
  { salesRepId: 'rep-05', pointId: 'pt-11', visitType: 'full', startHour: 13, durationSec: 1340, syncStatus: 'synced', suspicious: true, geoWarning: true, photoCount: 2, docCount: 1 },
];

/** Резолвит координаты точки для entry/exit гео (с малым смещением для exit). */
function geoForPoint(pointId: string): { entry: GeoPoint; exit: GeoPoint } {
  const p = points.find((x) => x.id === pointId);
  const lat = p ? p.lat : 43.24;
  const lng = p ? p.lng : 76.92;
  return {
    entry: { lat: +lat.toFixed(6), lng: +lng.toFixed(6) },
    exit: { lat: +(lat + 0.0008).toFixed(6), lng: +(lng + 0.0006).toFixed(6) },
  };
}

/** Собирает полный визит из заготовки (детерминированно). */
function buildVisit(seed: VisitSeed, seq: number): VisitFixture {
  const id = `vis-${String(seq).padStart(2, '0')}`;
  const startedAt = `2026-06-09T${String(seed.startHour).padStart(2, '0')}:10:00Z`;
  const endHour = seed.startHour + Math.floor((10 * 60 + seed.durationSec) / 3600);
  const endMin = Math.floor(((10 * 60 + seed.durationSec) % 3600) / 60);
  const endedAt = seed.noExit
    ? null
    : `2026-06-09T${String(endHour).padStart(2, '0')}:${String(endMin).padStart(2, '0')}:00Z`;
  const geo = geoForPoint(seed.pointId);
  // light-визит легитимно без фото и без ответов чек-листа (BP 5).
  const isLight = seed.visitType === 'light';
  return {
    id,
    startedAt,
    endedAt,
    durationSec: seed.durationSec,
    salesRepId: seed.salesRepId,
    pointId: seed.pointId,
    visitType: seed.visitType,
    photoCount: seed.photoCount,
    docCount: seed.docCount,
    syncStatus: seed.syncStatus,
    suspicious: seed.suspicious,
    geoWarning: seed.geoWarning,
    checkupBypassed: seed.checkupBypassed ?? false,
    entryGeo: geo.entry,
    exitGeo: seed.noExit ? null : geo.exit,
    photos: buildPhotos(seq, seed.photoCount),
    // light-визит → checklist: null (а не «магическая» версия 0); полный — версия 2 + ответы.
    // Обход чек-листа: чекап действительно не пройден — checklist null и фото нет (не пробел данных).
    checklist: isLight || seed.checkupBypassed ? null : { version: 2, answers: fullChecklistAnswers },
    documents: buildDocuments(seq, seed.docCount, seed.checkupBypassed ?? false),
  };
}

/**
 * Мутируемое in-memory состояние визитов. `let` — чтобы flag/unflag реально
 * переключали `suspicious` на время сессии (см. setVisitSuspicious).
 */
let visits: VisitFixture[] = visitSeeds.map((seed, i) => buildVisit(seed, i + 1));

/* ─────────────────────────── Сотрудники (производные от reps) ─────────────────────────── */

/** Стандартные блоки обучения (содержание — на стороне платформы, §11). */
const trainingBlockNames = ['Основы продаж', 'Работа с возвратами', 'Кассовая дисциплина', 'Мерчандайзинг'];

/** Строит блоки обучения под итоговый статус (детерминированно). */
function buildTrainingBlocks(status: TrainingStatus): TrainingBlock[] {
  if (status === 'passed') {
    return trainingBlockNames.map((name, i) => ({ name, status: 'passed', score: 85 + i * 3 }));
  }
  if (status === 'in_progress') {
    return trainingBlockNames.map((name, i) => {
      if (i < 2) return { name, status: 'passed', score: 82 + i * 4 };
      if (i === 2) return { name, status: 'in_progress', score: null };
      return { name, status: 'not_started', score: null };
    });
  }
  return trainingBlockNames.map((name) => ({ name, status: 'not_started', score: null }));
}

/** Итоговый статус обучения по индексу ТП (часть not_started — для дашборда trainingNotPassed). */
const repTrainingStatus: TrainingStatus[] = [
  'passed',
  'passed',
  'in_progress',
  'passed',
  'in_progress',
  'not_started',
];

/** Имя супервайзера для точек ТП (берём первый закреплённый supervisorId). */
function supervisorNameForRep(repId: string): string {
  const pt = points.find((p) => p.salesRepId === repId);
  const sup = pt ? supervisors.find((s) => s.id === pt.supervisorId) : undefined;
  return sup ? sup.fullName : supervisors[0].fullName;
}

/** Кол-во точек, закреплённых за ТП. */
function pointsCountForRep(repId: string): number {
  return points.filter((p) => p.salesRepId === repId).length;
}

export const employees: EmployeeFixture[] = reps.map((rep, i) => {
  const status = repTrainingStatus[i];
  const actual = 4 + i; // детерминированно
  const planned = 8 + i;
  return {
    id: rep.id,
    fullName: rep.fullName,
    status: rep.status,
    supervisorName: supervisorNameForRep(rep.id),
    pointsCount: pointsCountForRep(rep.id),
    stats: {
      visitsPlanned: planned,
      visitsActual: actual,
      withPhotoPct: 60 + i * 6,
      avgDurationSec: 900 + i * 60,
      salesMinor: String((8 - i) * 5000000),
      collectedMinor: String((6 - Math.min(i, 5)) * 2000000),
      overdueMinor: String(i * 1500000),
    },
    training: { status, blocks: buildTrainingBlocks(status) },
  };
});

/* ─────────────────────────── Хелперы резолва (P2-конвенция) ─────────────────────────── */

/** Полный ТП по id (или undefined). */
export function repById(id: string): RepFixture | undefined {
  return reps.find((r) => r.id === id);
}

/** Полная точка по id (или undefined). */
export function pointById(id: string): PointFixture | undefined {
  return points.find((p) => p.id === id);
}

/** Визит по id из мутируемого состояния (или undefined). */
export function findVisit(id: string): VisitFixture | undefined {
  return visits.find((v) => v.id === id);
}

/** Смена по id (или undefined). */
export function findShift(id: string): ShiftFixture | undefined {
  return shifts.find((s) => s.id === id);
}

/** Ссылка на ТП {id, fullName} для вложения рядом с salesRepId. */
export function repRef(id: string): { id: string; fullName: string } {
  const r = repById(id);
  return { id, fullName: r ? r.fullName : 'Неизвестный ТП' };
}

/** Ссылка на точку {id, name} для вложения рядом с pointId. */
export function pointRef(id: string): { id: string; name: string } {
  const p = pointById(id);
  return { id, name: p ? p.name : 'Неизвестная точка' };
}

/** Снимок текущего списка визитов (для перебора в хендлерах). */
export function allVisits(): VisitFixture[] {
  return visits;
}

/**
 * Переключает флаг suspicious визита in-memory (flag/unflag).
 * Возвращает обновлённый визит или undefined, если id не найден.
 */
export function setVisitSuspicious(id: string, value: boolean): VisitFixture | undefined {
  visits = visits.map((v) => (v.id === id ? { ...v, suspicious: value } : v));
  return findVisit(id);
}
