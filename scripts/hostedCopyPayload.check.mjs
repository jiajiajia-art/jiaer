import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { buildHostedCopyText, buildExternalCopyText } from '../src/utils/copyConfigPayload.ts';

const root = process.cwd();

test('hosted copy includes identity and full config without secondary metadata', () => {
  const text = buildHostedCopyText({ appId: 'hosted_demo', title: 'Demo', shareRatio: 0.7, config: { ai: { enabled: true } } });
  assert.match(text, /应用 ID：hosted_demo/);
  assert.match(text, /标题：Demo/);
  assert.doesNotMatch(text, /描述：/);
  assert.doesNotMatch(text, /受众类型：/);
  assert.doesNotMatch(text, /标签：/);
  assert.doesNotMatch(text, /分成比例：/);
  assert.match(text, /"enabled":true/);
});

test('custom editors use immediate autosave instead of a draft save button', () => {
  const hosted = readFileSync(join(root, 'src/page/hosted/HostedGameSettingsPage.tsx'), 'utf8');
  const ordinary = readFileSync(join(root, 'src/page/hosted/OrdinaryCustomSettingsPage.tsx'), 'utf8');
  assert.doesNotMatch(hosted, />保存草稿</);
  assert.doesNotMatch(ordinary, />保存草稿</);
  assert.doesNotMatch(hosted, /自动保存/);
  assert.doesNotMatch(ordinary, /自动保存/);
  assert.match(hosted, /AUTO_SAVE_DELAY_MS/);
  assert.match(ordinary, /AUTO_SAVE_DELAY_MS/);
});

test('hosted capability cards keep always-enabled cards above recharge', () => {
  const capabilities = readFileSync(join(root, 'src/page/hosted/HostedCapabilitiesForm.tsx'), 'utf8');
  const aiIndex = capabilities.indexOf('<h2>AI 场景');
  const itemsIndex = capabilities.indexOf('<h2>道具与兑换</h2>');
  const playerIndex = capabilities.indexOf('<h2>玩家信息</h2>');
  const cloudSaveIndex = capabilities.indexOf('<h2>云存档</h2>');
  const rechargeIndex = capabilities.indexOf('<h2>充值入口</h2>');
  assert.ok(aiIndex > 0 && itemsIndex > aiIndex && playerIndex > itemsIndex && cloudSaveIndex > playerIndex && rechargeIndex > cloudSaveIndex);
});

test('AI validation follows the current capability toggle', () => {
  const settings = readFileSync(join(root, 'src/page/hosted/hostedSettings.ts'), 'utf8');
  const page = readFileSync(join(root, 'src/page/hosted/HostedGameSettingsPage.tsx'), 'utf8');
  assert.match(settings, /if \(ai\.enabled\) \{\s*ai\.scenes\.forEach/);
  assert.match(page, /setValidation\(validateHostedDraft\(nextDraft\)\)/);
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
