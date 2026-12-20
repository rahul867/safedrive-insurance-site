import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import MeerutRatesPage from './pages/MeerutRatesPage';
import './index.css';
import './tracking';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <MeerutRatesPage />
  </StrictMode>
);
