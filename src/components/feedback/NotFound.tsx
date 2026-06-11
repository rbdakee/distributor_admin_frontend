import { Link } from 'react-router-dom';
import { Button } from '@/components/ui/button';

export function NotFound() {
  return (
    <div className="flex min-h-[60vh] flex-col items-center justify-center gap-4 text-center">
      <p className="text-3xl font-semibold">404</p>
      <p className="text-sm text-muted-foreground">Страница не найдена.</p>
      <Button asChild variant="outline">
        <Link to="/dashboard">На дашборд</Link>
      </Button>
    </div>
  );
}
