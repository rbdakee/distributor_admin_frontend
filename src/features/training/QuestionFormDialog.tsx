import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { Plus, X } from 'lucide-react';
import { ResponsiveDialog } from '@/components/adaptive/ResponsiveDialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { FieldError } from '@/components/ui/field-error';
import { toastServerError } from '@/lib/errors';
import type { TrainingQuestion } from '@/api/training.api';
import { useQuestionAction } from './queries';
import { emptyOptions, nextOptionKey, validateQuestionDraft, type OptionDraft } from './lib';

interface QuestionFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  lessonId: string;
  /** Редактируемый вопрос; `null` — создание нового. */
  question?: TrainingQuestion | null;
}

/**
 * Вопрос теста урока (A32): формулировка, варианты ответа и отметка верного.
 *
 * Правка существующего вопроса уходит через `PUT` — это ПОЛНАЯ замена, поэтому форма
 * всегда шлёт вопрос целиком. Ключи вариантов (`a`, `b`, …) стабильны: на них ссылается
 * верный ответ, и переиздание ключей при удалении соседа сломало бы `correct`.
 *
 * ⚠ Асимметрия контракта: на запись поле называется `correct`, на чтении — `correctAnswer`.
 */
export function QuestionFormDialog({
  open,
  onOpenChange,
  lessonId,
  question,
}: QuestionFormDialogProps) {
  const isEdit = Boolean(question);
  const action = useQuestionAction(lessonId);
  const busy = action.isPending;

  const [text, setText] = useState('');
  const [options, setOptions] = useState<OptionDraft[]>(emptyOptions);
  const [correct, setCorrect] = useState('');
  const [error, setError] = useState<string | undefined>(undefined);

  useEffect(() => {
    if (!open) return;
    setError(undefined);
    if (question) {
      setText(question.text);
      setOptions(question.options.map((o) => ({ key: o.key, text: o.text })));
      setCorrect(question.correctAnswer);
      return;
    }
    setText('');
    setOptions(emptyOptions());
    setCorrect('');
  }, [open, question]);

  function patchOption(index: number, value: string) {
    setOptions((prev) => prev.map((o, i) => (i === index ? { ...o, text: value } : o)));
  }

  function addOption() {
    setOptions((prev) => [...prev, { key: nextOptionKey(prev), text: '' }]);
  }

  function removeOption(index: number) {
    setOptions((prev) => {
      const removed = prev[index];
      // Сняли вариант, который был верным → верный ответ больше не выбран.
      if (removed && removed.key === correct) setCorrect('');
      return prev.filter((_, i) => i !== index);
    });
  }

  async function handleSubmit() {
    const validationError = validateQuestionDraft(text, options, correct);
    if (validationError) {
      setError(validationError);
      return;
    }
    const dto = {
      text: text.trim(),
      options: options.filter((o) => o.text.trim()).map((o) => ({ key: o.key, text: o.text.trim() })),
      correct,
    };
    try {
      if (isEdit && question) {
        await action.mutateAsync({ action: 'replace', questionId: question.id, dto });
        toast.success('Вопрос обновлён');
      } else {
        await action.mutateAsync({ action: 'create', lessonId, dto });
        toast.success('Вопрос добавлен');
      }
      onOpenChange(false);
    } catch (err) {
      toastServerError(err);
    }
  }

  return (
    <ResponsiveDialog
      open={open}
      onOpenChange={(v) => {
        if (!busy) onOpenChange(v);
      }}
      title={isEdit ? 'Редактировать вопрос' : 'Новый вопрос'}
      description="Отметьте верный вариант — по нему проверяется ответ ТП."
      contentClassName="max-h-[85vh] overflow-y-auto sm:max-w-lg"
      footer={
        <>
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)} disabled={busy}>
            Отмена
          </Button>
          <Button type="button" loading={busy} onClick={() => void handleSubmit()}>
            {isEdit ? 'Сохранить' : 'Добавить'}
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <div className="space-y-1.5">
          <Label htmlFor="question-text">Формулировка</Label>
          <Textarea
            id="question-text"
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="Например: Что сделать первым при заходе в точку?"
            disabled={busy}
          />
        </div>

        <div className="space-y-2">
          <Label>Варианты ответа</Label>
          <ul className="space-y-2">
            {options.map((option, index) => (
              <li key={option.key} className="flex items-center gap-2">
                <input
                  type="radio"
                  name="question-correct"
                  className="size-4 shrink-0 accent-primary"
                  checked={correct === option.key}
                  onChange={() => setCorrect(option.key)}
                  disabled={busy}
                  aria-label={`Верный вариант ${index + 1}`}
                />
                <Input
                  value={option.text}
                  onChange={(e) => patchOption(index, e.target.value)}
                  placeholder={`Вариант ${index + 1}`}
                  aria-label={`Вариант ${index + 1}`}
                  disabled={busy}
                />
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="size-9 shrink-0 text-muted-foreground hover:text-destructive"
                  aria-label={`Удалить вариант ${index + 1}`}
                  disabled={busy || options.length <= 2}
                  onClick={() => removeOption(index)}
                >
                  <X />
                </Button>
              </li>
            ))}
          </ul>
          <Button type="button" variant="outline" size="sm" onClick={addOption} disabled={busy}>
            <Plus />
            Добавить вариант
          </Button>
        </div>

        <FieldError message={error} />
      </div>
    </ResponsiveDialog>
  );
}
