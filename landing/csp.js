// The landing page's Content-Security-Policy. The dev and preview servers send
// it (vite.config.js), and the container's nginx sends the same for
// makonbook.uz (docker/nginx.conf); scripts/check-csp.mjs fails the build when
// the two differ.
//
// Scripts: only the page's own files. Styles: the page's own and Google Fonts'
// stylesheet, no inline ones (positions are set through the CSSOM, which the
// policy allows). Images: our own, plus data: for the formulas the 3D climb
// draws; media: the hero's loop, when there is one. The university lookup
// reads /v1/universities and its logos on this same origin (the edge nginx
// sends those paths to the API, deploy/nginx-web.conf), so connect-src stays
// 'self'.
export const CSP = [
  "default-src 'self'",
  "script-src 'self'",
  "style-src 'self' https://fonts.googleapis.com",
  "font-src 'self' https://fonts.gstatic.com",
  "img-src 'self' data:",
  "media-src 'self'",
  "connect-src 'self'",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
].join('; ');
