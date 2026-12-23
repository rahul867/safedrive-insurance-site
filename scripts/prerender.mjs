// Runs after `vite build`. Replaces the plain-text fallback inside #root with the
// real React markup, so visitors never see an unstyled page while JS loads.
import { readFileSync, writeFileSync } from 'node:fs';
import { createServer } from 'vite';

const server = await createServer({
  appType: 'custom',
  logLevel: 'error',
  server: { middlewareMode: true, hmr: false, watch: null },
  ssr: { noExternal: ['gsap'] },
});

try {
  const { render } = await server.ssrLoadModule('/src/prerender.tsx');
  // The last </div> that is followed by a script or </body> closes #root.
  const rootDiv = /<div id="root">[\s\S]*<\/div>(?=\s*(?:<script\b|<\/body>))/;

  for (const [file, markup] of Object.entries(render())) {
    const path = `dist/${file}`;
    const html = readFileSync(path, 'utf8');
    if (!rootDiv.test(html)) throw new Error(`prerender: no #root in ${path}`);
    writeFileSync(path, html.replace(rootDiv, () => `<div id="root" data-prerendered>${markup}</div>`));
    console.log(`prerendered ${path}`);
  }
} finally {
  await server.close();
}
