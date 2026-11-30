/**
 * TXT 角色编辑页：输入框 placeholder / 定位文案不得回显 i18n key。
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { fileURLToPath } from 'node:url';
import test from 'node:test';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const read = (p) => readFileSync(join(root, p), 'utf8');

test('looksLikeMissingI18nKey_识别hashed与命名空间路径', async () => {
  const mod = await import(pathToFileURL(join(root, 'src/utils/i18nText.ts')).href);
  assert.equal(mod.looksLikeMissingI18nKey('gameSettingEditor.charactersPanel.charactersPanel.s372fc2b5f1'), true);
  assert.equal(mod.looksLikeMissingI18nKey('gameSettingEditor.charactersPanel.positioning.identity'), true);
  assert.equal(mod.looksLikeMissingI18nKey('如：冷宫嫔妃 / 江湖游侠'), false);
  assert.equal(mod.looksLikeMissingI18nKey('Current identity'), false);
});

test('tOrFallback_缺译或回传key时用中文fallback', async () => {
  const mod = await import(pathToFileURL(join(root, 'src/utils/i18nText.ts')).href);
  const missing = (key) => key;
  assert.equal(
    mod.tOrFallback(missing, 'gameSettingEditor.charactersPanel.positioning.identityPlaceholder', '如：冷宫嫔妃 / 江湖游侠'),
    '如：冷宫嫔妃 / 江湖游侠',
  );
  const ok = () => '如：冷宫嫔妃 / 江湖游侠';
  assert.equal(
    mod.tOrFallback(ok, 'gameSettingEditor.charactersPanel.positioning.identityPlaceholder', 'fallback'),
    '如：冷宫嫔妃 / 江湖游侠',
  );
});

test('CharactersPanel_定位字段使用语义key与tOrFallback', () => {
  const src = read('src/components/GameSettingEditor/CharactersPanel/CharactersPanel.tsx');
  assert.match(src, /tOrFallback/);
  assert.match(src, /positioning\.identityPlaceholder/);
  assert.match(src, /positioning\.traitsPlaceholder/);
  assert.match(src, /positioning\.secretPlaceholder/);
  assert.match(src, /createGame\.backgroundPlaceholder/);
  assert.doesNotMatch(src, /charactersPanel\.charactersPanel\.s[0-9a-f]/);
});

test('locale_含定位placeholder中英文', () => {
  const zh = JSON.parse(read('src/i18n/locales/zh.json'));
  const en = JSON.parse(read('src/i18n/locales/en.json'));
  assert.equal(zh.gameSettingEditor.charactersPanel.positioning.identityPlaceholder.includes('冷宫'), true);
  assert.equal(en.gameSettingEditor.charactersPanel.positioning.identityPlaceholder.toLowerCase().includes('e.g.'), true);
  assert.match(zh.gameSettingEditor.charactersPanel.positioning.secretPlaceholder, /创作者/);
  assert.match(en.gameSettingEditor.charactersPanel.positioning.secretPlaceholder, /Creator/i);
});

test('playerPositioningPrivacy_仍覆盖秘密字段', () => {
  const src = read('src/components/GameSettingEditor/CharactersPanel/CharactersPanel.tsx');
  assert.match(src, /positioningSecret/);
  assert.match(src, /positioning\.secretPlaceholder/);
});
