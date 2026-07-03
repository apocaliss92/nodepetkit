// Live smoke test against a real PetKit account.
// Usage: create a .env with PETKIT_EMAIL / PETKIT_PASSWORD / PETKIT_REGION, then:
//   npm run test:e2e:live
//
// This performs a READ-ONLY login + discovery + one state poll per device.
// It never sends control commands.

import { Nodepetkit, createDumper } from '../dist/index.js';

const email = process.env.PETKIT_EMAIL;
const password = process.env.PETKIT_PASSWORD;
const region = process.env.PETKIT_REGION || 'de';

if (!email || !password) {
  console.error('Set PETKIT_EMAIL and PETKIT_PASSWORD in .env');
  process.exit(1);
}

const petkit = new Nodepetkit({ email, password }, { region });

console.log(`Logging in (region=${region})…`);
await petkit.login();
const session = petkit.getSession();
console.log(`✓ authenticated, gateway=${session?.gateway}`);

console.log('Discovering devices…');
const devices = await petkit.discoverDevices();
console.log(`✓ ${devices.length} device(s):`, devices.map((d) => `${d.name} (${d.deviceType})`).join(', '));

for (const info of devices) {
  try {
    const dev = await petkit.createDevice(info);
    console.log(`\n--- ${info.name} [${dev.type}] ---`);
    console.log(JSON.stringify(createDumper(dev).dump(), null, 2));
  } catch (err) {
    console.error(`! failed to read ${info.name}:`, err instanceof Error ? err.message : err);
  }
}

console.log('\nDone.');
