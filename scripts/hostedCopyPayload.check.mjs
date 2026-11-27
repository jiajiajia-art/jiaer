import test from 'node:test';
import assert from 'node:assert/strict';
import { buildHostedCopyText, buildExternalCopyText } from '../src/utils/copyConfigPayload.ts';

test('hosted copy includes metadata and full config', () => {
  const text = buildHostedCopyText({ appId: 'hosted_demo', title: 'Demo', shareRatio: 0.7, config: { ai: { enabled: true } } });
  assert.match(text, /应用 ID：hosted_demo/);
  assert.match(text, /分成比例：0\.7/);
  assert.match(text, /"enabled":true/);
});

test('external copy restores Chinese sections and secret', () => {
  const text = buildExternalCopyText({
    appId: 'app_demo', name: 'External Demo', appSecret: 'secret_demo',
    apiBaseUrl: 'https://api.example.com', frontendBaseUrl: 'https://www.example.com',
    capabilities: ['ai.text'],
    aiScenes: [{ sceneCode: 'chat', name: '对话', modality: 'chat', displayName: '模型 A', enabled: true }],
    items: [{ itemId: 'coin', name: '金币', exchangePrice: 5, quantity: 4, enabled: true }],
  });
  assert.match(text, /FUNLOOM_APP_SECRET=secret_demo/);
  assert.match(text, /已开启的平台能力:/);
  assert.match(text, /sceneCode: chat/);
  assert.match(text, /每次兑换数量: 4/);
});
