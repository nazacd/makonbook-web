import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';

import { CSP } from './csp.js';
import { render } from './src/page/render.js';

// The landing page at makonbook.uz (dev.makonbook.uz until it moves): one page
// in three languages, / (English), /uz/ and /ru/. index.html, uz/index.html and
// ru/index.html only name their language; pages() writes each page from the
// template (src/page/render.js) and the language's words (src/page/i18n/), and
// Vite then builds it like any page (hashed stylesheet and script, cached for a
// year by docker/nginx.conf). three.js is a plain file in public/vendor
// (scripts/vendor.mjs), fetched by the 3D climb at the end of the page only.

const here = (path) => fileURLToPath(new URL(path, import.meta.url));

// The university lookup reads /v1/universities on the page's own origin: in
// production the container's nginx passes it to the API; here the dev and
// preview servers pass it to the mock API (npm run dev:mock -w app), or to
// MB_API.
const api = process.env.MB_API || 'http://127.0.0.1:8081';

function pages() {
  let server = null;
  return {
    name: 'satmakon-pages',
    configureServer(s) {
      server = s;
      // A change to the template or the words reloads the page.
      s.watcher.on('change', (file) => {
        if (file.includes('/src/page/')) s.ws.send({ type: 'full-reload' });
      });
    },
    transformIndexHtml: {
      order: 'pre',
      async handler(html) {
        const lang = /<!-- page (en|uz|ru) -->/.exec(html)?.[1];
        if (!lang) return html;
        // On the dev server, through Vite, so an edited template is read anew.
        const draw = server ? (await server.ssrLoadModule('/src/page/render.js')).render : render;
        return draw(lang);
      },
    },
  };
}

// The container's nginx has no MIME type for .mjs, and a browser refuses a
// module served as anything but JavaScript: no built file may end in .mjs.
function noMjs() {
  return {
    name: 'no-mjs',
    generateBundle(_, bundle) {
      const found = Object.keys(bundle).filter((f) => f.endsWith('.mjs'));
      if (found.length) this.error(`these files would not run behind nginx (it has no MIME type for .mjs): ${found.join(', ')}`);
    },
  };
}

export default defineConfig({
  plugins: [pages(), noMjs()],
  build: {
    outDir: 'dist',
    emptyOutDir: true,
    sourcemap: false,
    rollupOptions: {
      input: { en: here('./index.html'), uz: here('./uz/index.html'), ru: here('./ru/index.html') },
    },
  },
  server: { port: 5174, headers: { 'Content-Security-Policy': CSP }, proxy: { '/v1': { target: api, changeOrigin: true } } },
  preview: { port: 4174, headers: { 'Content-Security-Policy': CSP }, proxy: { '/v1': { target: api, changeOrigin: true } } },
});
