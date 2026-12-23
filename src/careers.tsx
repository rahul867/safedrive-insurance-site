import { StrictMode } from 'react';
import { mount } from './mount';
import CareersPage from './pages/CareersPage';
import './index.css';
import './tracking';

mount(
  <StrictMode>
    <CareersPage />
  </StrictMode>
);
