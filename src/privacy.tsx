import { StrictMode } from 'react';
import { mount } from './mount';
import PrivacyPage from './pages/PrivacyPage';
import './index.css';
import './tracking';

mount(
  <StrictMode>
    <PrivacyPage />
  </StrictMode>
);
