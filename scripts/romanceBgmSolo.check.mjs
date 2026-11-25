import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const engine = readFileSync(join(root, 'Romance/src/game/audioEngine.ts'), 'utf8');
const panel = readFileSync(join(root, 'Romance/src/components/BgmPanel.tsx'), 'utf8');

test('audioEngine_BGM_solo_guards', () => {
  assert.ok(engine.includes('export function bgmOccupied'));
  assert.ok(engine.includes('function killAllBgm'));
  assert.ok(engine.includes('request !== bgmRequest'));
  assert.ok(engine.includes('asset.kind === "bgm" || asset.kind == null'));
});

test('BgmPanel_autoplay_yields_to_scene', () => {
  assert.ok(panel.includes('bgmOccupied'));
  assert.ok(panel.includes('autoPlayedKey'));
  assert.ok(panel.includes('await a.play()'));
  assert.ok(panel.includes('if (request !== playRequest) return;'));
});
