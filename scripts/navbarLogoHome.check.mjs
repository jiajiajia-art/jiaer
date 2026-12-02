/**
 * 回归：顶栏 / 页脚品牌 Logo 须可跳转首页。
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, '..');
const read = (rel) => fs.readFileSync(path.join(root, rel), 'utf8');

test('Navbar_品牌Logo须Link到home并处理点击', () => {
  const tsx = read('src/components/Layout/Navbar.tsx');
  assert.match(tsx, /import\s*\{[^}]*\bLink\b[^}]*\}\s*from\s*['"]react-router-dom['"]/);
  assert.match(tsx, /<Link[\s\S]*?to=["']\/home["'][\s\S]*?className=\{styles\.logo\}/);
  assert.match(tsx, /aria-label=\{t\(['"]nav\.logoHome['"]\)\}/);
  assert.match(tsx, /handleLogoClick/);
  assert.match(tsx, /navigate\(['"]\/home['"]\)/);
  assert.match(tsx, /window\.scrollTo/);
  assert.doesNotMatch(
    tsx,
    /<button[\s\S]*?className=\{styles\.logo\}[\s\S]*?navigate\(['"]\/home['"]\)/,
  );
});

test('FooterArea_品牌Logo须Link到home', () => {
  const tsx = read('src/components/Layout/FooterArea.tsx');
  assert.match(tsx, /import\s*\{[^}]*\bLink\b[^}]*\}\s*from\s*['"]react-router-dom['"]/);
  assert.match(tsx, /<Link\s+to=["']\/home["'][\s\S]*?styles\.logoLink/);
  assert.match(tsx, /aria-label=\{t\(['"]nav\.logoHome['"]\)\}/);
});
