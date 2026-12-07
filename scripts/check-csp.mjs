// The nginx headers must carry exactly the policies the code builds for
// production: docker/app-csp.conf the app's and docker/calculator-headers.conf
// the calculator frame's (app/csp.ts), docker/nginx.conf the landing's
// (landing/csp.js). Fails when someone changed one side and not the other.
import { readFile } from 'node:fs/promises';

import { calculatorCsp, csp } from '../app/csp.ts';
import { CSP as landingCsp } from '../landing/csp.js';

const checks = [
  ['docker/app-csp.conf', csp({ dev: false })],
  ['docker/calculator-headers.conf', calculatorCsp({ dev: false })],
  ['docker/nginx.conf', landingCsp],
];
let failed = false;
for (const [file, want] of checks) {
  const conf = await readFile(new URL(`../${file}`, import.meta.url), 'utf8');
  if (!conf.includes(`add_header Content-Security-Policy "${want}" always;`)) {
    console.error(`${file} does not match the policy built in code. Expected:\n${want}\n`);
    failed = true;
  }
}
if (failed) process.exit(1);
console.log('check-csp: the nginx policies match app/csp.ts and landing/csp.js');
