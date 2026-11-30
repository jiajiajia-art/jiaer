/**
 * 功能注释：作品详情评论首行布局契约——作者标签在游玩时长前；点赞在 ··· 左侧同行。
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const read = (rel) => readFileSync(join(root, rel), 'utf8');

test('GameRating_评论首行_作者标签应在游玩时长之前', () => {
  const tsx = read('src/components/GameRating/GameRating.tsx');
  const userInfoMatch = tsx.match(
    /className=\{styles\.commentUserInfo\}[\s\S]*?className=\{styles\.commentRatingBadge\}/,
  );
  assert.ok(userInfoMatch, '应能定位 commentUserInfo 区块');
  const block = userInfoMatch[0];
  const ownerIdx = block.indexOf('ownerBadge');
  const playIdx = block.indexOf('CommentPlayDuration');
  assert.ok(ownerIdx >= 0, '应渲染作者标签');
  assert.ok(playIdx >= 0, '应渲染游玩时长');
  assert.ok(ownerIdx < playIdx, '作者标签必须排在游玩时长之前');
  assert.doesNotMatch(
    block,
    /CommentPlayDuration[\s\S]*ownerBadge/,
    '禁止游玩时长排在作者标签之前（旧布局）',
  );
});

test('GameRating_评论首行_点赞应在更多菜单左侧并排', () => {
  const tsx = read('src/components/GameRating/GameRating.tsx');
  const css = read('src/components/GameRating/GameRating.module.css');
  const cardMatch = tsx.match(
    /const CommentCard:[\s\S]*?return \([\s\S]*?className=\{styles\.headerActions\}([\s\S]*?)\{comment\.comment_content/,
  );
  assert.ok(cardMatch, '应能定位 CommentCard headerActions 区块');
  const block = cardMatch[1];
  const likeIdx = block.indexOf('headerActionBtn');
  const menuIdx = block.indexOf('menuWrapper');
  assert.ok(likeIdx >= 0, '应渲染点赞按钮');
  assert.ok(menuIdx >= 0, '应渲染更多菜单');
  assert.ok(likeIdx < menuIdx, '点赞必须在 ···（menuWrapper）左侧');
  assert.doesNotMatch(
    block,
    /menuWrapper[\s\S]*headerActionBtn/,
    '禁止点赞排在更多菜单下方/之后（旧布局）',
  );
  assert.match(css, /\.headerActions\s*\{[^}]*flex-direction:\s*row/s);
  assert.match(css, /\.headerActions\s*\{[^}]*align-items:\s*center/s);
  assert.match(css, /\.commentHeader\s*\{[^}]*align-items:\s*center/s);
  assert.match(css, /\.commentMeta\s*\{[^}]*min-width:\s*0/s);
  assert.match(css, /\.headerActions\s*\{[^}]*flex-shrink:\s*0/s);
});
