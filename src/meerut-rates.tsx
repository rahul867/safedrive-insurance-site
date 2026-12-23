import { StrictMode } from 'react';
import { mount } from './mount';
import MeerutRatesPage from './pages/MeerutRatesPage';
import './index.css';
import './tracking';

mount(
  <StrictMode>
    <MeerutRatesPage />
  </StrictMode>
);
