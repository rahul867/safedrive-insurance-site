// Remembers where a visitor came from, so a job application still carries the
// source (e.g. chatgpt.com) after they browse from the landing page to /careers.
const KEY = 'safedrive-source';
const KEEP_MS = 30 * 24 * 60 * 60 * 1000;

/** utm_source of this page load, else the outside site that linked here. */
function arrivedFrom(): string {
  const utm = new URLSearchParams(location.search).get('utm_source');
  if (utm) return utm;
  try {
    const host = new URL(document.referrer).hostname;
    const ours = host === location.hostname || /(^|\.)safedriveinsurance\.in$/.test(host);
    return ours ? '' : host;
  } catch {
    return ''; // no referrer
  }
}

// Empty during prerender, where there is no browser.
const current = typeof window === 'undefined' ? '' : arrivedFrom();
if (current) {
  try {
    localStorage.setItem(KEY, JSON.stringify({ source: current, at: Date.now() }));
  } catch {
    // Storage blocked: only this page's source is known.
  }
}

export function visitorSource(): string {
  if (current) return current;
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? 'null');
    if (saved && Date.now() - saved.at < KEEP_MS) return saved.source;
  } catch {
    // Storage blocked or unreadable.
  }
  return 'direct';
}
