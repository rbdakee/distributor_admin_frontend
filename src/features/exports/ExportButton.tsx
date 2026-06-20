import { ChevronDown, Download, FileSpreadsheet, FileText, Loader2 } from 'lucide-react';
import { Button, type ButtonProps } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import type { ExportReport } from '@/api/exports.api';
import { useExportJob } from './useExportJob';

export interface ExportButtonProps {
  /** Тип отчёта (admin §12). Доступ по роли проверяет бэкенд (403 SCOPE_FORBIDDEN). */
  report: ExportReport;
  /**
   * Фильтры выборки (region/salesRepId/…). Передавайте те же, что на экране; неподдерживаемые
   * конкретным отчётом ключи бэкенд молча игнорирует. `undefined`-значения в JSON-теле опускаются.
   */
  filters?: Record<string, unknown>;
  /** Текст кнопки (по умолчанию «Экспорт»). */
  label?: string;
  /** Вариант/размер кнопки (по умолчанию outline/sm). */
  variant?: ButtonProps['variant'];
  size?: ButtonProps['size'];
  /** Внешний дизейбл (например, пустой список). */
  disabled?: boolean;
}

/**
 * Переиспользуемая кнопка фоновой выгрузки: меню формата (Excel/PDF) → задача в очереди
 * → авто-скачивание готового файла ({@link useExportJob}). Пока идёт выгрузка — спиннер
 * и дизейбл (одна задача за раз). Кладётся в шапку любого экрана раздела.
 */
export function ExportButton({
  report,
  filters,
  label = 'Экспорт',
  variant = 'outline',
  size = 'sm',
  disabled = false,
}: ExportButtonProps) {
  const { isRunning, start } = useExportJob();

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button type="button" variant={variant} size={size} disabled={disabled || isRunning}>
          {isRunning ? (
            <Loader2 className="animate-spin" aria-hidden="true" />
          ) : (
            <Download aria-hidden="true" />
          )}
          {label}
          <ChevronDown aria-hidden="true" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuItem onSelect={() => start({ report, format: 'xlsx', filters })}>
          <FileSpreadsheet aria-hidden="true" />
          Excel (.xlsx)
        </DropdownMenuItem>
        <DropdownMenuItem onSelect={() => start({ report, format: 'pdf', filters })}>
          <FileText aria-hidden="true" />
          PDF (.pdf)
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
