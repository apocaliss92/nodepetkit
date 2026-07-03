// Locate which PetKit region your account lives in.
// PetKit accounts are bound to one regional gateway; logging in against the wrong
// one returns code 125 ("unregistered e-mail"). This probes each distinct gateway
// and stops at the first that authenticates.
//
// Usage: put PETKIT_EMAIL / PETKIT_PASSWORD in .env, then:
//   npm run build && node --env-file=.env scripts/region-probe.mjs
//
// Read-only: it only calls user/login. Codes: 125 = email not on this server,
// 122 = email exists here but wrong password, OK = this is your region.

import { Nodepetkit, PetkitApiError } from '../dist/index.js';

const email = process.env.PETKIT_EMAIL;
const password = process.env.PETKIT_PASSWORD;
if (!email || !password) {
  console.error('Set PETKIT_EMAIL and PETKIT_PASSWORD in .env');
  process.exit(1);
}

// One representative country per distinct gateway (EU, International, Asia, Russia, China).
const regions = ['de', 'us', 'gb', 'fr', 'it', 'es', 'cn', 'ru', 'jp', 'kr', 'au', 'ca'];

for (const region of regions) {
  try {
    const pk = new Nodepetkit({ email, password }, { region });
    await pk.login();
    console.log(`✅ ${region.padEnd(3)} -> LOGIN OK  gateway=${pk.getSession()?.gateway}`);
    break;
  } catch (e) {
    const code = e instanceof PetkitApiError ? e.code : '?';
    const meaning =
      code === 125
        ? 'email NOT on this server'
        : code === 122
          ? '★ email EXISTS here, wrong password'
          : e.message;
    console.log(`   ${region.padEnd(3)} -> code=${code} ${meaning}`);
  }
}
