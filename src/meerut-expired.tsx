import { StrictMode } from 'react';
import { mount } from './mount';
import MeerutExpiredPage from './pages/MeerutExpiredPage';
import './index.css';
import './tracking';

mount(
  <StrictMode>
    <MeerutExpiredPage />
  </StrictMode>
);
