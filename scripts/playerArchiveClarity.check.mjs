/**
 * 回归：我的档案米杏底须用墨色字，禁止 on-media 近白导致显示不清晰。
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const css = readFileSync(
  join(root, 'src/components/Galgame/panels/PlayerArchiveSection.module.css'),
  'utf8',
);

test('PlayerArchive_总览档案卡墨色可读', () => {
  const i = css.indexOf('.profileCard {');
  const block = css.slice(i, i + 700);
  assert.match(block, /--dossier-ink:\s*color-mix\([^)]*--color-text/);
  assert.doesNotMatch(block, /--dossier-ink:\s*color-mix\([^)]*--color-on-media/);
  assert.match(block, /--dossier-mute:\s*color-mix\([^)]*--color-text-secondary/);
});

test('PlayerArchive_人设框浅底墨字', () => {
  const i = css.indexOf('.profilePersona {');
  const block = css.slice(i, i + 450);
  assert.match(block, /color:\s*var\(--dossier-ink\)/);
  assert.doesNotMatch(block, /background:\s*color-mix\([^)]*--color-text\)\s*28%/);
});

test('PlayerArchive_生成按钮亮字与立绘平滑缩放', () => {
  const gen = css.slice(css.indexOf('.avatarGenBtn {'), css.indexOf('.avatarGenBtn:hover'));
  assert.match(gen, /--color-on-primary/);
  const poster = css.slice(css.indexOf('.avatarImgPoster {'), css.indexOf('.avatarEmpty {'));
  assert.match(poster, /image-rendering:\s*auto/);
  assert.doesNotMatch(poster, /image-rendering:\s*crisp-edges/);
});