/**
 * 前端 XSS 消毒与后端规则对齐的静态契约。
 */
import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const mod = await import(pathToFileURL(join(root, 'src/lib/xssSanitize.ts')).href);

test('sanitizePlainText_剥离script与事件并保留中文', () => {
  assert.equal(mod.sanitizePlainText('你好<script>alert(1)</script>世界'), '你好世界');
  assert.equal(mod.sanitizePlainText('<img src=x onerror=alert(1)>标题'), '标题');
  assert.equal(mod.sanitizePlainText('正常昵称'), '正常昵称');
  assert.equal(mod.sanitizePlainText(null), '');
  assert.equal(mod.sanitizeNickname('  a\nb  '), 'a b');
});

test('sanitizeFreeText_去掉危险保留游戏标签', () => {
  const out = mod.sanitizeFreeText('设定<script>x</script>可含 <red>标记</red>');
  assert.match(out, /设定/);
  assert.doesNotMatch(out, /<script/i);
  assert.match(out, /<red>/);
  assert.equal(mod.sanitizeFreeText('javascript:alert(1) 试').includes('javascript:'), false);
});

test('sanitizeFreeText_meta等void标签不得吞掉正文到文末', () => {
  const page = `<!doctype html><html lang="zh"><head><meta charset="utf-8"><title>序</title></head><body><p>${'故事'.repeat(20)}</p></body></html>`;
  const out = mod.sanitizeFreeText(page);
  assert.match(out, /<body/i);
  assert.match(out, /故事/);
  assert.doesNotMatch(out, /<meta/i);
});

test('invite_search_url', () => {
  assert.equal(mod.normalizeInviteCode('Ab12Cd3!!'), 'Ab12Cd3');
  assert.equal(mod.isValidInviteCode('Ab12Cd3'), true);
  assert.equal(mod.isValidInviteCode('<script>'), false);
  assert.equal(mod.sanitizeSearchQuery('<img src=x onerror=1>崇祯'), '崇祯');
  assert.equal(mod.sanitizeUrl('javascript:alert(1)'), '');
  assert.equal(mod.sanitizeUrl('https://ok.example/x'), 'https://ok.example/x');
  assert.equal(mod.escapeHtml('<a>'), '&lt;a&gt;');
});

test('源码须被关键入口引用', () => {
  const src = readFileSync(join(root, 'src/lib/xssSanitize.ts'), 'utf8');
  assert.match(src, /sanitizePlainText/);
  assert.match(src, /sanitizeFreeText/);
  assert.match(src, /与后端/);
});
