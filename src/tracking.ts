// Microsoft Clarity + Meta Pixel, loaded after the page is idle to protect speed.
// GA4 stays inline in each page's <head>.
const CLARITY_ID = 'zw39nv1rn9';
const PIXEL_ID = '645467576603614'; // "BC Insurance Pixel"
// Same key as src/garage-analytics.js: garage pages are opt-in.
const GARAGE_CONSENT_KEY = 'safedrive-garage-analytics';

/* eslint-disable @typescript-eslint/no-explicit-any, prefer-rest-params, prefer-spread */
const w = window as any;

function loadScript(src: string) {
  const script = document.createElement('script');
  script.async = true;
  script.src = src;
  document.head.append(script);
}

let started = false;

function start() {
  if (started) return;
  started = true;

  // Stubs queue calls, so clicks made before the scripts arrive are not lost.
  w.clarity ??= function () {
    (w.clarity.q ??= []).push(arguments);
  };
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

  const load = () => {
    loadScript('https://www.clarity.ms/tag/' + CLARITY_ID);
    loadScript('https://connect.facebook.net/en_US/fbevents.js');
  };
  const whenIdle = () =>
    'requestIdleCallback' in window
      ? requestIdleCallback(load, { timeout: 4000 })
      : setTimeout(load, 2000);
  if (document.readyState === 'complete') whenIdle();
  else window.addEventListener('load', whenIdle, { once: true });
}

function setConsent(granted: boolean) {
  if (granted) start();
  if (!started) return;
  w.clarity('consent', granted);
  w.fbq('consent', granted ? 'grant' : 'revoke');
}

function lead(method: 'whatsapp' | 'call') {
  // Job applicants and policy readers are not insurance leads.
  if (/^\/(careers|privacy)/.test(location.pathname)) return;
  w.fbq?.('track', 'Lead', { content_name: method });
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
      // Storage blocked: wait for a choice on this page.
    }
    if (choice === 'granted') start();
  } else {
    start();
  }

  // Capture phase, so handlers that stop propagation cannot hide a click.
  document.addEventListener(
    'click',
    (event) => {
      const link = (event.target as Element).closest('a[href]');
      const href = link?.getAttribute('href') ?? '';
      if (href.startsWith('https://wa.me/')) lead('whatsapp');
      else if (href.startsWith('tel:')) lead('call');
    },
    true,
  );
  // The blog expiry-check form opens WhatsApp with window.open.
  document.addEventListener('submit', (event) => {
    if ((event.target as Element).matches('form[onsubmit*="handleExpiryCheck"]')) lead('whatsapp');
  });
}
