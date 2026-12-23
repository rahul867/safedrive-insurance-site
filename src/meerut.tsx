import { StrictMode } from 'react';
import { mount } from './mount';
import MeerutPage from './pages/MeerutPage';
import './index.css';
import './tracking';

mount(
  <StrictMode>
    <MeerutPage />
  </StrictMode>
);
