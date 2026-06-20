import { useCallback, useEffect, useRef, useState } from 'react';
import { toast } from 'sonner';
import {
  exportsApi,
  type CreateExportDto,
  type ExportJobStatus,
} from '@/api/exports.api';
import { toastApiError } from '@/lib/errors';

/** Интервал опроса статуса задачи, мс. */
const POLL_INTERVAL_MS = 1500;
/** Предел опросов (~2 мин) — защита от «зависшей» задачи (не висим бесконечно). */
const MAX_POLLS = 80;

const sleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

/**
 * Триггерит скачивание файла по presigned-URL без ухода со SPA: скрытый `<a target=_blank>`.
 * xlsx (бинарь) браузер скачает; pdf может открыть во вкладке — оба варианта приемлемы.
 */
function triggerDownload(url: string): void {
  const a = document.createElement('a');
  a.href = url;
  a.target = '_blank';
  a.rel = 'noopener';
  document.body.appendChild(a);
  a.click();
  a.remove();
}

export interface UseExportJobResult {
  /** true пока идёт постановка/опрос/скачивание — для disabled кнопки. */
  isRunning: boolean;
  /** Запустить выгрузку: POST → опрос статуса → авто-скачивание готового файла. */
  start: (dto: CreateExportDto) => void;
}

/**
 * Оркестрация фоновой выгрузки (admin §12): `POST /exports` (202 queued | сразу ready) →
 * опрос `GET /exports/:id` каждые 1.5 с до `ready`/`failed` → авто-скачивание presigned
 * `downloadUrl`. Тосты: loading на старте → success/ошибка по итогу. Одна выгрузка за раз
 * (повторный `start` при isRunning игнорируется; кнопка дизейблится снаружи).
 */
export function useExportJob(): UseExportJobResult {
  const [isRunning, setIsRunning] = useState(false);
  // Не дёргаем state после размонтирования (выгрузка пережила уход со страницы).
  const alive = useRef(true);
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);

  const start = useCallback(
    (dto: CreateExportDto) => {
      if (isRunning) return;
      setIsRunning(true);
      const toastId = toast.loading('Готовим выгрузку…');

      void (async () => {
        try {
          const created = await exportsApi.create(dto);
          let job: ExportJobStatus = { status: created.status };

          // Малая выгрузка может вернуть ready сразу; иначе опрашиваем до терминального статуса.
          for (
            let i = 0;
            job.status !== 'ready' && job.status !== 'failed' && i < MAX_POLLS;
            i++
          ) {
            await sleep(POLL_INTERVAL_MS);
            if (!alive.current) return;
            job = await exportsApi.status(created.id);
          }

          if (job.status === 'ready' && job.downloadUrl) {
            triggerDownload(job.downloadUrl);
            toast.success('Выгрузка готова', { id: toastId });
          } else if (job.status === 'failed') {
            toast.error(job.reason ?? 'Не удалось сформировать выгрузку', { id: toastId });
          } else {
            // Не уложились в лимит опросов — задача ещё в очереди/обработке.
            toast.error('Выгрузка ещё готовится — попробуйте позже', { id: toastId });
          }
        } catch (err) {
          toast.dismiss(toastId);
          toastApiError(err);
        } finally {
          if (alive.current) setIsRunning(false);
        }
      })();
    },
    [isRunning],
  );

  return { isRunning, start };
}
