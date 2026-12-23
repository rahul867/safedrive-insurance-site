const preferenceKey = 'safedrive-garage-analytics';
const deniedConsent = {
  analytics_storage: 'denied',
  ad_storage: 'denied',
  ad_user_data: 'denied',
  ad_personalization: 'denied',
};

export function setupGarageAnalytics(dialog, onChoice) {
  const tagId = dialog.dataset.tagId;
  const canonical = document.querySelector('link[rel="canonical"]').href;
  const pagePath = new URL(canonical).pathname;
  let choice;
  let started = false;
  let returnFocus;
  try {
    choice = localStorage.getItem(preferenceKey);
  } catch {
    // The choice still works on this page when browser storage is unavailable.
  }

  function gtag() {
    (window.dataLayer ??= []).push(arguments);
  }

  function track(event, params = {}) {
    if (choice !== 'granted') return false;
    gtag('event', event, { page_path: pagePath, ...params });
    return true;
  }

  function start() {
    window['ga-disable-' + tagId] = false;
    if (started) {
      gtag('consent', 'update', { analytics_storage: 'granted' });
      return;
    }
    started = true;
    window.gtag = gtag; // tracking.ts sends generate_lead through this
    gtag('consent', 'default', deniedConsent);
    gtag('consent', 'update', { analytics_storage: 'granted' });
    gtag('js', new Date());
    gtag('config', tagId, {
      page_location: canonical,
      page_referrer: document.referrer ? new URL(document.referrer).origin : '',
      allow_google_signals: false,
      allow_ad_personalization_signals: false,
    });
    // Keep local development and preview out of the live property.
    if (location.hostname === new URL(canonical).hostname) {
      const script = document.createElement('script');
      script.async = true;
      script.src = 'https://www.googletagmanager.com/gtag/js?id=' + tagId;
      document.head.append(script);
    }
    const params = new URLSearchParams(location.search);
    if (params.has('agent') || params.has('utm_source')) {
      track('garage_page_from_link', {
        link_type: params.has('agent') ? 'agent' : 'campaign',
      });
    }
  }

  document.getElementById('garage-analytics-settings').addEventListener('click', (event) => {
    returnFocus = event.currentTarget;
    dialog.hidden = false;
    dialog.querySelector('[data-analytics-choice]').focus();
  });
  dialog.addEventListener('click', (event) => {
    const button = event.target.closest('[data-analytics-choice]');
    if (!button) return;
    const next = button.dataset.analyticsChoice;
    if (next !== choice) onChoice();
    choice = next;
    try {
      localStorage.setItem(preferenceKey, choice);
    } catch {
      // Continue using the in-memory choice.
    }
    dialog.hidden = true;
    returnFocus?.focus();
    if (choice === 'granted') {
      start();
    } else if (started) {
      window['ga-disable-' + tagId] = true;
      gtag('consent', 'update', { analytics_storage: 'denied' });
    }
  });

  if (choice === 'granted') start();
  return track;
}
