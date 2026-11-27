/**
 * 语音配置接入 TokenHub：预设、规范化、运行配置书签栏。
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import {
  DEFAULT_TTS_GATEWAY_PRESETS,
  normalizeTtsOpenAiBaseUrl,
} from '../src/lib/ttsConfig.ts';
import {
  buildGatewayTabs,
  resolveGatewayTabId,
} from '../src/lib/modelConfigGatewayTabs.ts';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');

test('ttsConfig_含TokenHub预设且规范化剥v1', () => {
  const tokenhub = DEFAULT_TTS_GATEWAY_PRESETS.find((row) => row.id === 'tokenhub');
  assert.equal(tokenhub?.label, 'TokenHub');
  assert.equal(tokenhub?.baseUrl, 'https://tokenhub.tencentmaas.com');
  assert.equal(
    normalizeTtsOpenAiBaseUrl('https://tokenhub.tencentmaas.com/v1'),
    'https://tokenhub.tencentmaas.com',
  );
  assert.equal(
    normalizeTtsOpenAiBaseUrl('https://tokenhub.tencentmaas.com/v1/audio/speech'),
    'https://tokenhub.tencentmaas.com',
  );
  assert.equal(normalizeTtsOpenAiBaseUrl('not-a-url'), '');
});

test('tts_gatewayTabs_可切到TokenHub', () => {
  const tabs = buildGatewayTabs({
    presets: DEFAULT_TTS_GATEWAY_PRESETS,
    activeBaseUrl: 'https://tokenhub.tencentmaas.com',
    normalizeBaseUrl: normalizeTtsOpenAiBaseUrl,
  });
  assert.ok(tabs.some((tab) => tab.id === 'tokenhub'));
  assert.equal(
    resolveGatewayTabId('https://tokenhub.tencentmaas.com/v1', tabs, normalizeTtsOpenAiBaseUrl),
    'tokenhub',
  );
});

test('ModelConfigHub_语音书签含TokenHub与switchTtsTab', () => {
  const hub = readFileSync(join(root, 'src/components/ModelConfigHub.tsx'), 'utf8');
  assert.match(hub, /DEFAULT_TTS_GATEWAY_PRESETS/);
  assert.match(hub, /normalizeTtsOpenAiBaseUrl/);
  assert.match(hub, /switchTtsTab/);
  assert.match(hub, /ttsTabs\.map/);
  assert.match(hub, /activeTtsUsageHint/);
  assert.match(hub, /pane === 'tts'/);
});
