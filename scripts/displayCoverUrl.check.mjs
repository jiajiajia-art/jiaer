/**
 * 展示封面路径：cover.png → display-cover/cover.webp（详情 hero / 列表共用）
 */
import test from 'node:test';
import assert from 'node:assert/strict';

import {
  coverUrlAfterDisplayCoverError,
  preferWebpImageUrl,
  resolveGameCoverUrl,
  resolveGameListCoverUrl,
  resolveOriginalCoverUrl,
  toDisplayCoverUrl,
  toHomeBannerDisplayUrl,
} from '../src/utils/displayCoverUrl.ts';

test('toDisplayCoverUrl_应将cover原图换成display-cover.webp', () => {
  assert.equal(
    toDisplayCoverUrl('/public/visual/images/abc/cover/cover.png'),
    '/public/visual/images/abc/display-cover/cover.webp',
  );
  assert.equal(
    toDisplayCoverUrl('https://api-test2.kurangames.com/public/visual/images/abc/cover/cover.png'),
    'https://api-test2.kurangames.com/public/visual/images/abc/display-cover/cover.webp',
  );
  assert.equal(
    toDisplayCoverUrl('/public/visual/images/abc/cover/cover.png?t=1'),
    '/public/visual/images/abc/display-cover/cover.webp',
  );
  assert.equal(
    toDisplayCoverUrl('/public/visual/images/abc/display-cover/cover.webp'),
    '/public/visual/images/abc/display-cover/cover.webp',
  );
});

test('resolveGameCoverUrl_即使display误填原图也应纠正', () => {
  const raw = '/public/visual/images/abc/cover/cover.png';
  assert.equal(
    resolveGameCoverUrl({ display_cover_url: raw, cover_url: raw }),
    '/public/visual/images/abc/display-cover/cover.webp',
  );
  assert.equal(
    resolveGameCoverUrl({ display_cover_url: '', cover_url: raw }),
    '/public/visual/images/abc/display-cover/cover.webp',
  );
  assert.equal(
    resolveGameCoverUrl({
      display_cover_url: '/public/visual/images/abc/display-cover/cover.webp',
      cover_url: raw,
    }),
    '/public/visual/images/abc/display-cover/cover.webp',
  );
});

test('resolveGameListCoverUrl_优先竖版封面且不改写portrait-cover路径', () => {
  const portrait = '/public/visual/images/abc/portrait-cover/cover.webp';
  assert.equal(
    resolveGameListCoverUrl({
      portrait_cover_url: portrait,
      cover_url: '/public/visual/images/abc/cover/cover.webp',
      display_cover_url: '/public/visual/images/abc/display-cover/cover.webp',
    }),
    portrait,
  );
  assert.equal(
    resolveGameListCoverUrl({
      portrait_cover_url: '',
      cover_url: '/public/visual/images/abc/cover/cover.png',
    }),
    '/public/visual/images/abc/display-cover/cover.webp',
  );
});

test('toHomeBannerDisplayUrl_应将uploads_png与cover改写为webp展示路径', () => {
  assert.equal(
    toHomeBannerDisplayUrl('uploads/admin/banners/hero.png'),
    'uploads/admin/banners/hero.webp',
  );
  assert.equal(
    toHomeBannerDisplayUrl('/public/visual/images/abc/cover/cover.png'),
    '/public/visual/images/abc/display-cover/cover.webp',
  );
  assert.equal(
    toHomeBannerDisplayUrl('uploads/admin/banners/hero.webp'),
    'uploads/admin/banners/hero.webp',
  );
});

test('preferWebpImageUrl_素材库png应改写为webp', () => {
  assert.equal(
    preferWebpImageUrl('/public/location-asset-library/u1/mwom55ba_hf3zem.png'),
    '/public/location-asset-library/u1/mwom55ba_hf3zem.webp',
  );
  assert.equal(
    toDisplayCoverUrl('/public/location-asset-library/u1/mwom55ba_hf3zem.png'),
    '/public/location-asset-library/u1/mwom55ba_hf3zem.webp',
  );
});

test('coverUrlAfterDisplayCoverError_缺display时应回退webp封面且禁止png', () => {
  const cover = '/public/visual/images/abc/cover/cover.webp';
  const display = '/public/visual/images/abc/display-cover/cover.webp';
  assert.equal(coverUrlAfterDisplayCoverError(display, cover), cover);
  assert.equal(coverUrlAfterDisplayCoverError(`${display}?t=1`, `${cover}?x=1`), cover);
  assert.equal(coverUrlAfterDisplayCoverError(cover, cover), '');
  assert.equal(coverUrlAfterDisplayCoverError(display, ''), '');
  assert.equal(
    coverUrlAfterDisplayCoverError(display, '/public/visual/images/abc/cover/cover.png'),
    '/public/visual/images/abc/cover/cover.webp',
  );
  assert.equal(resolveOriginalCoverUrl({ cover_url: `${cover}?t=9` }), cover);
});
