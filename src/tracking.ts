// Microsoft Clarity + Meta Pixel, loaded after the page is idle to protect speed.
// GA4 stays inline in each page's <head>.
import { contact } from './config/contact';
import './source'; // records the visitor's source on every page

const CLARITY_ID = 'zw39nv1rn9';
const PIXEL_ID = '645467576603614'; // "BC Insurance Pixel"
// Same key as src/garage-analytics.js, the visitor's choice on garage pages.
const GARAGE_CONSENT_KEY = 'safedrive-garage-analytics';

/* eslint-disable @typescript-eslint/no-explicit-any, prefer-rest-params, prefer-spread */
const w = window as any;

function loadScript(src: string) {
  const script = document.createElement('script');
  script.async = true;
  script.src = src;
  document.head.append(script);
}

function loadWhenIdle(src: string) {
  const whenIdle = () =>
    'requestIdleCallback' in window
      ? requestIdleCallback(() => loadScript(src), { timeout: 4000 })
      : setTimeout(() => loadScript(src), 2000);
  if (document.readyState === 'complete') whenIdle();
  else window.addEventListener('load', whenIdle, { once: true });
}

// Each stub queues calls, so clicks made before the script arrives are not lost.
function startPixel() {
  if (w.fbq) return;
  const fbq: any = function () {
    if (fbq.callMethod) fbq.callMethod.apply(fbq, arguments);
    else fbq.queue.push(arguments);
  };
  fbq.queue = [];
  fbq.loaded = true;
  fbq.version = '2.0';
  fbq.push = fbq;
  fbq.disablePushState = true; // one PageView per real page load
  w.fbq = w._fbq = fbq;
  fbq('init', PIXEL_ID);
  fbq('track', 'PageView');
  loadWhenIdle('https://connect.facebook.net/en_US/fbevents.js');
}

function startClarity() {
  if (w.clarity) return;
  w.clarity = function () {
    (w.clarity.q ??= []).push(arguments);
  };
  loadWhenIdle('https://www.clarity.ms/tag/' + CLARITY_ID);
}

function setConsent(granted: boolean) {
  if (granted) {
    startPixel();
    startClarity();
  }
  w.clarity?.('consent', granted);
  w.fbq?.('consent', granted ? 'grant' : 'revoke');
}

function lead(method: 'whatsapp' | 'call') {
  // Job applicants and policy readers are not insurance leads.
  if (/^\/(careers|privacy)/.test(location.pathname)) return;
  w.fbq?.('track', 'Lead', { content_name: method });
  // GA4: most pages define gtag inline; garage pages only after analytics consent.
  w.gtag?.('event', 'generate_lead', { method });
}

// Keep local development and previews out of the live Clarity and Meta data.
if (/^(www\.)?safedriveinsurance\.in$/.test(location.hostname)) {
  const isGaragePage = document.getElementById('garage-analytics-choice') !== null;

  if (isGaragePage) {
    document.addEventListener('click', (event) => {
      const button = (event.target as Element).closest<HTMLElement>('[data-analytics-choice]');
      if (button) setConsent(button.dataset.analyticsChoice === 'granted');
    });
    let choice: string | null = null;
    try {
      choice = localStorage.getItem(GARAGE_CONSENT_KEY);
    } catch {
      // Storage blocked: treat as no choice yet.
    }
    // Pixel (ad audiences) runs unless the visitor skipped; Clarity stays opt-in.
    if (choice !== 'denied') startPixel();
    if (choice === 'granted') startClarity();
  } else {
    startPixel();
    startClarity();
  }

  // Capture phase, so handlers that stop propagation cannot hide a click.
  document.addEventListener(
    'click',
    (event) => {
      const link = (event.target as Element).closest('a[href]');
      const href = link?.getAttribute('href') ?? '';
      if (href.startsWith('https://wa.me/')) lead('whatsapp');
      // Only our number: garage pages also link to each garage's phone.
      else if (href === contact.callHref) lead('call');
    },
    true,
  );
  // The chat widget and the blog expiry-check form open WhatsApp with window.open.
  const open = window.open.bind(window);
  window.open = (url, target, features) => {
    if (String(url).startsWith('https://wa.me/')) lead('whatsapp');
    return open(url, target, features);
  };
}
