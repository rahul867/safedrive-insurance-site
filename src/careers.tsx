import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import CareersPage from './pages/CareersPage';
import './index.css';
import './tracking';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <CareersPage />
  </StrictMode>
);
