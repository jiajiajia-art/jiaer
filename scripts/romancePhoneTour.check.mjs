/**
 * Phone Tab tour: home + in-app; anchors match PhoneTour / Phone.
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const read = (p) => readFileSync(join(root, p), 'utf8');

const tour = read('Romance/src/components/PhoneTour.tsx');
const phone = read('Romance/src/components/Phone.tsx');
const shell = read('Romance/src/components/GameShell.tsx');

test('PhoneTour_home_and_app_steps_and_keys', () => {
  assert.match(tour, /star\.tour\.phone\.home\.v1/);
  assert.match(tour, /star\.tour\.phone\.app\.v1/);
  assert.match(tour, /phone-home/);
  assert.match(tour, /phone-appstore/);
  assert.match(tour, /phone-dock/);
  assert.match(tour, /phone-sync/);
  assert.match(tour, /phone-home-bar/);
  assert.match(tour, /star:phone-app-opened/);
  assert.match(tour, /手机引导|应用引导/);
});

test('Phone_anchors_and_open_event', () => {
  assert.match(phone, /data-tour="phone-home"/);
  assert.match(phone, /data-tour=\{id === "appstore"/);
  assert.match(phone, /data-tour="phone-dock"/);
  assert.match(phone, /data-tour="phone-sync"/);
  assert.match(phone, /data-tour=\{active \? "phone-home-bar"/);
  assert.match(phone, /star:phone-app-opened/);
  assert.doesNotMatch(phone, /data-tour="phone-guide"/);
});

test('GameShell_mounts_PhoneTour_on_phone_tab', () => {
  assert.match(shell, /PhoneTour/);
  assert.match(shell, /active=\{tab === "phone"\}/);
});