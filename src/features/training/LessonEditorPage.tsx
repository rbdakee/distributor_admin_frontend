import { useEffect, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { toast } from 'sonner';
import { ArrowLeft, HelpCircle, Pencil, Plus, Save, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { Textarea } from '@/components/ui/textarea';
import { TableSkeleton } from '@/components/feedback/TableSkeleton';
import { ErrorState } from '@/components/feedback/ErrorState';
import { EmptyState } from '@/components/feedback/EmptyState';
import { ConfirmDialog } from '@/components/feedback/ConfirmDialog';
import { getRole, isAdmin } from '@/lib/scope';
import { toastServerError } from '@/lib/errors';
import { useAuthStore } from '@/features/auth/store';
import type { TrainingQuestion } from '@/api/training.api';
import { useQuestionAction, useTrainingLesson, useTrainingQuestions, useUpdateLesson } from './queries';
import { LessonVideoPanel } from './LessonVideoPanel';
import { QuestionFormDialog } from './QuestionFormDialog';

/** Открытый диалог редактора урока. */
type LessonDialog =
  | { kind: 'question'; question: TrainingQuestion | null }
  | { kind: 'deleteQuestion'; question: TrainingQuestion }
  | null;

/**
 * A32 — редактор урока: заголовок, текст, видео, тест и переключатель видимости.
 *
 * Компоненты урока опциональны и комбинируются свободно — только текст, только видео,
 * текст+видео+тест. Правки после публикации курса прогресс ТП не сбрасывают
 * (версионирования содержимого у бэкенда нет), поэтому предупреждать об этом не нужно.
 */
export function LessonEditorPage() {
  const navigate = useNavigate();
  const { id } = useParams<{ id: string }>();
  const role = getRole(useAuthStore((s) => s.user));
  const admin = isAdmin(role);

  const { data: lesson, isLoading, isError, error, refetch } = useTrainingLesson(admin ? id : undefined);
  const questionsQuery = useTrainingQuestions(admin ? id : undefined);
  const updateLesson = useUpdateLesson(lesson?.courseId);
  const questionAction = useQuestionAction(id ?? '');

  const [dialog, setDialog] = useState<LessonDialog>(null);

  /* Черновик текстовых полей: сохраняются явной кнопкой, а не по каждому нажатию клавиши. */
  const [title, setTitle] = useState('');
  const [contentText, setContentText] = useState('');
  /** Урок, которым черновик уже заполнен: повторно перетирать его нельзя. */
  const loadedLessonId = useRef<string | null>(null);
  useEffect(() => {
    /*
     * Заполняем ровно один раз на урок. Раньше условием был любой новый объект урока, а он
     * прилетает постоянно: `staleTime: 0` + presigned-ссылка видео, которая генерируется
     * заново на каждый ответ, ломают структурное сравнение TanStack. В итоге переключатель
     * «урок виден ТП», действие над вопросом теста или обновление ссылки на видео молча
     * возвращали название и текст к сохранённым — набранный, но не сохранённый текст пропадал.
     */
    if (!lesson || loadedLessonId.current === lesson.id) return;
    loadedLessonId.current = lesson.id;
    setTitle(lesson.title);
    setContentText(lesson.contentText ?? '');
  }, [lesson]);

  if (!admin) {
    return (
      <EmptyState
        icon={HelpCircle}
        title="Недостаточно прав"
        hint="Курсы компании ведёт администратор."
      />
    );
  }

  if (isLoading) return <TableSkeleton rows={6} cols={2} />;
  if (isError || !lesson) return <ErrorState error={error} onRetry={() => refetch()} />;

  const questions = questionsQuery.data?.questions ?? [];
  const dirty = title.trim() !== lesson.title || contentText !== (lesson.contentText ?? '');

  async function saveContent() {
    if (!lesson) return;
    const nextTitle = title.trim();
    if (!nextTitle) {
      toast.error('Название урока не может быть пустым');
      return;
    }
    try {
      await updateLesson.mutateAsync({
        id: lesson.id,
        // Пустой текст шлём как `null` — это легальный сброс поля (колонка nullable).
        dto: { title: nextTitle, contentText: contentText.trim() ? contentText : null },
      });
      toast.success('Урок сохранён');
    } catch (err) {
      toastServerError(err);
    }
  }

  async function toggleEnabled(enabled: boolean) {
    if (!lesson) return;
    try {
      await updateLesson.mutateAsync({ id: lesson.id, dto: { enabled } });
      toast.success(enabled ? 'Урок включён' : 'Урок выключен — ТП его не увидит');
    } catch (err) {
      toastServerError(err);
    }
  }

  return (
    <div className="space-y-4">
      {/* Шапка */}
      <div className="flex flex-wrap items-center gap-2">
        <Button
          variant="ghost"
          size="icon"
          onClick={() => navigate(`/training/courses/${lesson.courseId}`)}
          aria-label="Назад к курсу"
        >
          <ArrowLeft />
        </Button>
        <h1 className="min-w-0 flex-1 truncate text-xl font-semibold sm:text-2xl">
          {lesson.title}
        </h1>
        {!lesson.enabled && <Badge tone="neutral">Выключен</Badge>}
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        {/* Содержимое */}
        <section className="space-y-4 rounded-lg border bg-card p-4">
          <h2 className="text-sm font-semibold">Содержимое</h2>

          <div className="space-y-1.5">
            <Label htmlFor="lesson-edit-title">Название</Label>
            <Input
              id="lesson-edit-title"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              disabled={updateLesson.isPending}
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="lesson-edit-text">Текст урока</Label>
            <Textarea
              id="lesson-edit-text"
              value={contentText}
              onChange={(e) => setContentText(e.target.value)}
              rows={10}
              placeholder="Например: 1. Поздоровайтесь и представьтесь…"
              disabled={updateLesson.isPending}
            />
            <p className="text-xs text-muted-foreground">
              Пустой текст — нормально: урок может состоять только из видео и теста.
            </p>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <label className="flex items-center gap-2 text-sm" htmlFor="lesson-enabled">
              <Switch
                id="lesson-enabled"
                checked={lesson.enabled}
                onCheckedChange={(v) => void toggleEnabled(Boolean(v))}
                disabled={updateLesson.isPending}
              />
              Урок виден ТП
            </label>
            <Button
              size="sm"
              loading={updateLesson.isPending}
              disabled={!dirty}
              onClick={() => void saveContent()}
            >
              <Save />
              Сохранить
            </Button>
          </div>
        </section>

        {/* Видео */}
        <LessonVideoPanel lesson={lesson} onRefresh={() => void refetch()} />
      </div>

      {/* Тест */}
      <section className="space-y-3 rounded-lg border bg-card p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="flex items-center gap-2 text-sm font-semibold">
            <HelpCircle className="size-4" aria-hidden="true" />
            Тест
            <span className="text-xs tabular-nums font-normal text-muted-foreground">
              {questions.length}
            </span>
          </h2>
          <Button
            variant="outline"
            size="sm"
            onClick={() => setDialog({ kind: 'question', question: null })}
          >
            <Plus />
            Добавить вопрос
          </Button>
        </div>

        {questionsQuery.isLoading ? (
          <TableSkeleton rows={3} cols={1} />
        ) : questions.length === 0 ? (
          <p className="rounded-md border border-dashed p-4 text-center text-sm text-muted-foreground">
            Вопросов нет — урок засчитается по просмотру.
          </p>
        ) : (
          <ul className="space-y-2">
            {questions.map((question, index) => (
              <li key={question.id} className="rounded-md border p-3">
                <div className="flex items-start gap-2">
                  <span className="w-5 shrink-0 text-sm font-semibold tabular-nums text-muted-foreground">
                    {index + 1}
                  </span>
                  <p className="min-w-0 flex-1 text-sm font-medium">{question.text}</p>
                  <div className="flex shrink-0 items-center gap-1">
                    <Button
                      variant="ghost"
                      size="icon"
                      className="size-9"
                      aria-label="Редактировать вопрос"
                      onClick={() => setDialog({ kind: 'question', question })}
                    >
                      <Pencil />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="size-9 text-muted-foreground hover:text-destructive"
                      aria-label="Удалить вопрос"
                      onClick={() => setDialog({ kind: 'deleteQuestion', question })}
                    >
                      <Trash2 />
                    </Button>
                  </div>
                </div>
                <ul className="mt-2 space-y-1 pl-7">
                  {question.options.map((option) => {
                    const isCorrect = option.key === question.correctAnswer;
                    return (
                      <li key={option.key} className="flex items-center gap-2 text-sm">
                        <span className="text-muted-foreground">{option.text}</span>
                        {isCorrect && <Badge tone="success">Верный</Badge>}
                      </li>
                    );
                  })}
                </ul>
              </li>
            ))}
          </ul>
        )}
      </section>

      <QuestionFormDialog
        open={dialog?.kind === 'question'}
        onOpenChange={(v) => !v && setDialog(null)}
        lessonId={lesson.id}
        question={dialog?.kind === 'question' ? dialog.question : null}
      />

      <ConfirmDialog
        open={dialog?.kind === 'deleteQuestion'}
        onOpenChange={(v) => !v && setDialog(null)}
        title="Удалить вопрос?"
        description="Вопрос исчезнет из теста урока. Основание попадёт в журнал аудита."
        confirmLabel="Удалить"
        destructive
        withReason
        reasonRequired
        reasonLabel="Основание"
        reasonPlaceholder="Например: вопрос сформулирован некорректно"
        loading={questionAction.isPending}
        onConfirm={(reason) => {
          if (dialog?.kind !== 'deleteQuestion') return;
          void questionAction
            .mutateAsync({
              action: 'delete',
              questionId: dialog.question.id,
              reason: reason ?? '',
            })
            .then(() => {
              toast.success('Вопрос удалён');
              setDialog(null);
            })
            .catch(toastServerError);
        }}
      />
    </div>
  );
}
