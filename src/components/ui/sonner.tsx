import { Toaster as SonnerToaster } from 'sonner';

type ToasterProps = React.ComponentProps<typeof SonnerToaster>;

/**
 * Обёртка над Toaster из sonner.
 * richColors — семантические цвета успех/ошибка; позиция — top-right.
 * Цвета тостов берутся из CSS-токенов темы через --normal-* переменные.
 */
function Toaster({ ...props }: ToasterProps) {
  return (
    <SonnerToaster
      position="top-right"
      richColors
      toastOptions={{
        classNames: {
          toast:
            'group border-border bg-popover text-popover-foreground shadow-md',
          description: 'text-muted-foreground',
          actionButton: 'bg-primary text-primary-foreground',
          cancelButton: 'bg-muted text-muted-foreground',
        },
      }}
      {...props}
    />
  );
}

export { Toaster };
