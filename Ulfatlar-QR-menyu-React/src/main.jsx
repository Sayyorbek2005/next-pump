import { StrictMode, Suspense, lazy } from 'react';
import { createRoot } from 'react-dom/client';

// /login va /admin — admin panel, qolgan hamma manzil — mijoz menyusi.
// Har bir sahifa o'z CSS'i bilan alohida yuklanadi (uslublar aralashmaydi).
const isAdmin = /^\/(login|admin)\/?$/.test(window.location.pathname);
const AdminApp = lazy(() => import('./admin/AdminApp.jsx'));
const MenuApp = lazy(() => import('./menu/MenuApp.jsx'));
const Page = isAdmin ? AdminApp : MenuApp;

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <Suspense fallback={null}>
      <Page />
    </Suspense>
  </StrictMode>
);
