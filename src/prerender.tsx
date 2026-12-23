// Build-time only (scripts/prerender.mjs): the HTML each React page first shows.
// Keep this list in step with the entry files (main.tsx, meerut.tsx, ...).
import { renderToString } from 'react-dom/server';
import App from './App';
import CareersPage from './pages/CareersPage';
import MeerutCarPage from './pages/MeerutCarPage';
import MeerutExpiredPage from './pages/MeerutExpiredPage';
import MeerutPage from './pages/MeerutPage';
import MeerutRatesPage from './pages/MeerutRatesPage';
import PrivacyPage from './pages/PrivacyPage';

export const render = (): Record<string, string> => ({
  'index.html': renderToString(<App />),
  'careers/index.html': renderToString(<CareersPage />),
  'privacy/index.html': renderToString(<PrivacyPage />),
  'meerut/index.html': renderToString(<MeerutPage />),
  'meerut/car-insurance/index.html': renderToString(<MeerutCarPage />),
  'meerut/expired-insurance-renewal/index.html': renderToString(<MeerutExpiredPage />),
  'meerut/zero-dep-third-party-rates/index.html': renderToString(<MeerutRatesPage />),
});
