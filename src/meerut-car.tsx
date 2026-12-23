import { StrictMode } from 'react';
import { mount } from './mount';
import MeerutCarPage from './pages/MeerutCarPage';
import './index.css';
import './tracking';

mount(
  <StrictMode>
    <MeerutCarPage />
  </StrictMode>
);
