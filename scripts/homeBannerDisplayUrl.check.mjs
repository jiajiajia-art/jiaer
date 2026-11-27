/**
 * 功能注释：首页轮播必须走 toHomeBannerDisplayUrl，禁止直接渲染 uploads png / cover 原图。
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');

test('Home轮播与Admin选剧本应使用display-cover_webp归一化', () => {
  const home = readFileSync(join(root, 'src/page/Home.tsx'), 'utf8');
  const admin = readFileSync(join(root, 'src/components/AdminBannerManager.tsx'), 'utf8');
  const activity = readFileSync(join(root, 'src/components/ActivityBannerCarousel.tsx'), 'utf8');

  assert.match(home, /toHomeBannerDisplayUrl/);
  assert.match(home, /getCarouselItemImage[\s\S]*toHomeBannerDisplayUrl/);
  assert.match(admin, /toDisplayCoverUrl\(game\.cover_url\)/);
  assert.match(activity, /toHomeBannerDisplayUrl\(item\.imageUrl\)/);
  assert.doesNotMatch(
    admin,
    /image_url:\s*game\.cover_url\s*\|\|/,
  );
});
