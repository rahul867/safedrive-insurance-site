import type { ReactNode } from 'react';
import { createRoot, hydrateRoot } from 'react-dom/client';

/** True when scripts/prerender.mjs already put the real page inside #root. */
export const isPrerendered = () =>
  document.getElementById('root')?.hasAttribute('data-prerendered') ?? false;

/** Takes over prerendered markup in production; renders from scratch in dev. */
export function mount(app: ReactNode) {
  const root = document.getElementById('root')!;
  if (isPrerendered()) hydrateRoot(root, app);
  else createRoot(root).render(app);
}
