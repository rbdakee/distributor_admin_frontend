import { useRef, useState } from 'react';
import { toast } from 'sonner';
import { Loader2, RefreshCw, Trash2, Upload, Video } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/feedback/ConfirmDialog';
import { parseApiError, toastServerError } from '@/lib/errors';
import type { TrainingLesson } from '@/api/training.api';
import { useClearLessonVideo, useUploadLessonVideo } from './queries';
import {
  formatBytes,
  formatDuration,
  isVideoUrlExpired,
  readVideoDuration,
  validateVideoFile,
  VIDEO_MIME,
} from './lib';

interface LessonVideoPanelProps {
  lesson: TrainingLesson;
  /** Перечитать карточку урока — за свежей presigned-ссылкой на видео. */
  onRefresh: () => void;
}

/**
 * A32 — видео урока: двухфазная заливка (presign → PUT в бакет → confirm), просмотр и снятие.
 *
 * Две особенности контракта, ради которых панель выглядит именно так:
 * 1. Файл уходит НАПРЯМУЮ в приватный бакет по presigned-ссылке, мимо нашего бэкенда —
 *    поэтому прогресс есть только у этого шага, и он показан отдельной полосой.
 * 2. `video.url` — presigned-GET с TTL 15 минут. У долго открытой вкладки ссылка протухает
 *    ещё до нажатия play, поэтому истёкшую мы не показываем плеером, а предлагаем обновить;
 *    и на ошибку воспроизведения (403 от хранилища) карточка тоже перезапрашивается.
 */
export function LessonVideoPanel({ lesson, onRefresh }: LessonVideoPanelProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [progress, setProgress] = useState<number | null>(null);
  const [clearOpen, setClearOpen] = useState(false);
  /** Автообновление ссылки уже пробовали — второй раз само не пойдёт. */
  const autoRefreshed = useRef(false);
  const [playbackFailed, setPlaybackFailed] = useState(false);

  /*
   * Ошибка плеера означает «ссылка протухла» ДАЛЕКО не всегда: так же выглядит неподдержи-
   * ваемый кодек или недоступный бакет. Безусловный перезапрос давал петлю — рефетч отдаёт
   * НОВУЮ presigned-ссылку, она меняет `key` элемента, тот перемонтируется, снова падает,
   * и карточка урока перезапрашивается со скоростью round-trip, пока открыта вкладка
   * (считать попытки по самой ссылке бесполезно — она каждый раз другая). Поэтому авто-
   * попытка ровно одна, дальше — ручное обновление.
   */
  function handleVideoError() {
    if (autoRefreshed.current) {
      setPlaybackFailed(true);
      return;
    }
    autoRefreshed.current = true;
    onRefresh();
  }

  function retryVideo() {
    autoRefreshed.current = false;
    setPlaybackFailed(false);
    onRefresh();
  }

  const upload = useUploadLessonVideo(lesson.courseId);
  const clear = useClearLessonVideo(lesson.courseId);

  const video = lesson.video;
  const expired = isVideoUrlExpired(video);
  const busy = upload.isPending;

  async function handleFile(file: File) {
    const localError = validateVideoFile(file);
    if (localError) {
      toast.error(localError);
      return;
    }
    setProgress(0);
    try {
      const durationSec = await readVideoDuration(file);
      await upload.mutateAsync({
        lessonId: lesson.id,
        file,
        durationSec,
        onProgress: setProgress,
      });
      toast.success('Видео загружено');
    } catch (err) {
      // Ответа нет вовсе (`status: 0`) — значит упал ПРЯМОЙ PUT в бакет, а не наш бэкенд.
      // Типовая причина — на бакете не настроен CORS для этого origin: браузер режет
      // preflight, и обычное «Сеть недоступна» увело бы диагностику не туда.
      if (parseApiError(err).status === 0) {
        toast.error(
          'Файл не ушёл в хранилище: браузеру закрыта прямая загрузка (CORS бакета). ' +
            'Бэкенд-часть при этом отработала — передайте это команде бэкенда.',
        );
        return;
      }
      // 413/422 может прийти и на фазе 2: сервер проверяет ФАКТИЧЕСКИЕ размер и MIME,
      // и его вердикт важнее того, что заявил браузер на первой фазе.
      toastServerError(err);
    } finally {
      setProgress(null);
      if (inputRef.current) inputRef.current.value = '';
    }
  }

  return (
    <section className="space-y-3 rounded-lg border bg-card p-4">
      <div className="flex items-center justify-between gap-2">
        <h2 className="flex items-center gap-2 text-sm font-semibold">
          <Video className="size-4" aria-hidden="true" />
          Видео
        </h2>
        {video && !busy && (
          <Button
            variant="ghost"
            size="icon"
            className="size-9 text-muted-foreground hover:text-destructive"
            aria-label="Удалить видео"
            onClick={() => setClearOpen(true)}
          >
            <Trash2 />
          </Button>
        )}
      </div>

      {video ? (
        <div className="space-y-2">
          {expired || playbackFailed ? (
            <div className="space-y-2 rounded-md border border-dashed p-4 text-center">
              <p className="text-sm text-muted-foreground">
                {expired
                  ? 'Ссылка на видео устарела — она действует 15 минут.'
                  : 'Видео не воспроизводится. Обновлённая ссылка не помогла — возможно, дело в самом файле.'}
              </p>
              <Button variant="outline" size="sm" onClick={retryVideo}>
                <RefreshCw />
                Обновить ссылку
              </Button>
            </div>
          ) : (
            <video
              key={video.url}
              src={video.url}
              controls
              preload="metadata"
              className="w-full rounded-md bg-black"
              // Ссылка могла истечь, пока пользователь читал текст урока: хранилище ответит
              // 403 — один раз перезапрашиваем карточку и получаем свежий presigned-URL.
              onError={handleVideoError}
            />
          )}
          <p className="text-xs tabular-nums text-muted-foreground">
            {formatDuration(video.durationSec)} · {formatBytes(video.sizeBytes)} ·{' '}
            {video.mimeType ?? VIDEO_MIME}
          </p>
        </div>
      ) : (
        <p className="rounded-md border border-dashed p-4 text-center text-sm text-muted-foreground">
          Ролика нет. Урок может состоять только из текста и теста — видео не обязательно.
        </p>
      )}

      {progress !== null && (
        <div className="space-y-1">
          <div className="h-2 w-full overflow-hidden rounded-full bg-secondary">
            <div
              className="h-full rounded-full bg-primary transition-all"
              style={{ width: `${progress}%` }}
            />
          </div>
          <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
            <Loader2 className="size-3.5 animate-spin" aria-hidden="true" />
            {progress < 100 ? `Загрузка ${progress}%` : 'Подтверждаем загрузку…'}
          </p>
        </div>
      )}

      <div>
        <input
          ref={inputRef}
          type="file"
          accept={VIDEO_MIME}
          className="hidden"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) void handleFile(file);
          }}
        />
        <Button
          variant="outline"
          size="sm"
          loading={busy}
          onClick={() => inputRef.current?.click()}
        >
          <Upload />
          {video ? 'Заменить видео' : 'Загрузить видео'}
        </Button>
        <p className="mt-1.5 text-xs text-muted-foreground">MP4, не больше 200 МБ.</p>
      </div>

      <ConfirmDialog
        open={clearOpen}
        onOpenChange={setClearOpen}
        title="Удалить видео урока?"
        description="Урок останется, ролик перестанет показываться ТП. Загрузить новый можно в любой момент."
        confirmLabel="Удалить"
        destructive
        loading={clear.isPending}
        onConfirm={() => {
          void clear
            .mutateAsync({ lessonId: lesson.id })
            .then(() => {
              toast.success('Видео удалено');
              setClearOpen(false);
            })
            .catch(toastServerError);
        }}
      />
    </section>
  );
}
