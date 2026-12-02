/**
 * i18n 文案按需分包：首屏只同步 zh，en/ja 动态加载。
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const read = (rel) => readFileSync(join(root, rel), 'utf8');

test('i18n_index_仅同步zh且en_ja动态import', () => {
  const src = read('src/i18n/index.ts');
  assert.match(src, /import zhTranslation from '\.\/locales\/zh\.json'/);
  assert.match(src, /en:\s*\(\)\s*=>\s*import\('\.\/locales\/en\.json'\)/);
  assert.match(src, /ja:\s*\(\)\s*=>\s*import\('\.\/locales\/ja\.json'\)/);
  assert.doesNotMatch(src, /import enTranslation from '\.\/locales\/en\.json'/);
  assert.doesNotMatch(src, /import jaTranslation from '\.\/locales\/ja\.json'/);
  assert.match(src, /i18n\.changeLanguage\s*=/);
  assert.match(src, /ensureLanguageResources/);
  assert.match(src, /prepareInitialLanguage/);
});

test('main_启动须await_prepareInitialLanguage再挂React', () => {
  const main = read('src/main.tsx');
  assert.match(main, /prepareInitialLanguage/);
  assert.match(main, /await prepareInitialLanguage\(\)/);
  const prepareAt = main.indexOf('await prepareInitialLanguage()');
  const renderAt = main.indexOf('createRoot(document');
  assert.ok(prepareAt >= 0 && renderAt > prepareAt, '须先补齐语言再 createRoot(...).render');
});
