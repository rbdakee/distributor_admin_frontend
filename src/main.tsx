import { StrictMode } from 'react';
import ReactDOM from 'react-dom/client';
import { RouterProvider } from 'react-router-dom';
import './index.css';
// Side-effect: чинит Leaflet-иконки/стили глобально (должно идти до рендера карт).
import '@/components/map/leaflet-setup';
import { AppProviders } from '@/app/providers';
import { router } from '@/app/router';

ReactDOM.createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <AppProviders>
      <RouterProvider router={router} />
    </AppProviders>
  </StrictMode>,
);
