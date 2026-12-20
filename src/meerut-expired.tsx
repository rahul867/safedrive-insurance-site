import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import MeerutExpiredPage from './pages/MeerutExpiredPage';
import './index.css';
import './tracking';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <MeerutExpiredPage />
  </StrictMode>
);
