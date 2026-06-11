import { StrictMode } from 'react';
import ReactDOM from 'react-dom/client';
import { RouterProvider } from 'react-router-dom';
import './index.css';
// Side-effect: чинит Leaflet-иконки/стили глобально (должно идти до рендера карт).
import '@/components/map/leaflet-setup';
import { AppProviders } from '@/app/providers';
import { router } from '@/app/router';
import { enableMocking } from '@/test/msw/start';

// MSW-воркер (полевые экраны Wave 3) должен стартовать ДО первого запроса.
// В проде enableMocking() — no-op, поэтому рендер не задерживается.
enableMocking().finally(() => {
  ReactDOM.createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <AppProviders>
        <RouterProvider router={router} />
      </AppProviders>
    </StrictMode>,
  );
});
