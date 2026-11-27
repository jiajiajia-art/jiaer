/**
 * 残缺 opening.page 不得进 iframe 黑屏；回退内置段落开场。
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');

test('isUsableOpeningPage_拒绝截断头标签', async () => {
  const { isUsableOpeningPage, extractHtml } = await import(
    join(root, 'Romance/src/lib/openingPage.ts')
  );
  // 大正华族事故样例
  assert.equal(isUsableOpeningPage('<html lang="zh">\n<head>'), false);
  assert.equal(isUsableOpeningPage(''), false);
  assert.equal(isUsableOpeningPage(null), false);
  assert.equal(isUsableOpeningPage('   '), false);
  assert.equal(isUsableOpeningPage('<div>短</div>'), false);

  const ok = `<!doctype html><html lang="zh"><head><meta charset="utf-8"><title>序</title></head><body><main><h1>开幕</h1><p>${'故事从这里开始。'.repeat(8)}</p><button onclick="startGame()">开始</button></main></body></html>`;
  assert.equal(isUsableOpeningPage(ok), true);

  const fragment = `<div class="opening">${'段落正文。'.repeat(20)}</div>`;
  assert.equal(isUsableOpeningPage(fragment), true);

  assert.equal(extractHtml('```html\n<html lang="zh">\n<head>\n```'), null);
  assert.ok(extractHtml(`\`\`\`html\n${ok}\n\`\`\``));
});

test('Opening_残缺page回退内置开场', () => {
  const src = readFileSync(
    join(root, 'Romance/src/components/Opening.tsx'),
    'utf8',
  );
  assert.match(src, /isUsableOpeningPage/);
  assert.match(src, /usablePage/);
  assert.match(src, /残缺 page/);
  // 功能注释：iframe 必须吃 usablePage，禁止仍用未校验的 copy.page
  assert.match(src, /openingSrcDoc\(usablePage\)/);
  assert.doesNotMatch(src, /openingSrcDoc\(copy\.page\)/);
});
