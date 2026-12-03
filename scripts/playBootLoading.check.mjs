/**
 * 进局封面加载页：竖版优先封面、进度阶段、遮罩收起条件
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  clearPlayBootEntryFlags,
  playBootStorageKey,
  preferPortraitPlayBootCover,
  readPlayBootEntryFlags,
  resolvePlayBootCoverUrl,
  resolvePlayBootProgress,
  shouldKeepPlayBootPending,
  shouldShowPlayBootOverlay,
  writePlayBootEntryFlags,
} from '../src/lib/galgame/playBootLoading.ts';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const read = (rel) => readFileSync(join(root, rel), 'utf8');

test('preferPortraitPlayBootCover_竖屏为真横屏为假', () => {
  assert.equal(preferPortraitPlayBootCover({ width: 390, height: 844 }), true);
  assert.equal(preferPortraitPlayBootCover({ width: 1024, height: 700 }), false);
  assert.equal(preferPortraitPlayBootCover(null), true, '无舞台尺寸默认竖版');
  assert.equal(preferPortraitPlayBootCover({}), true, '缺宽高默认竖版');
});

test('resolvePlayBootCoverUrl_竖屏优先竖版', () => {
  const game = {
    cover_url: '/cover/land.webp',
    portrait_cover_url: '/cover/port.webp',
  };
  assert.equal(
    resolvePlayBootCoverUrl(game, { preferPortrait: true }),
    '/cover/port.webp',
  );
  assert.equal(
    resolvePlayBootCoverUrl(game, { preferPortrait: false }),
    '/cover/land.webp',
  );
  assert.equal(
    resolvePlayBootCoverUrl({ cover_url: '/cover/land.webp' }, { preferPortrait: true }),
    '/cover/land.webp',
    '无竖版时回落横版',
  );
  assert.equal(resolvePlayBootCoverUrl({}, { preferPortrait: true }), '');
});

test('resolvePlayBootProgress_阶段与不确定动画', () => {
  assert.equal(resolvePlayBootProgress({ failed: true }).stage, 'failed');
  assert.equal(resolvePlayBootProgress({ hasFirstContent: true }).percent, 100);
  assert.equal(resolvePlayBootProgress({ hasSessionId: false }).mode, 'indeterminate');
  assert.equal(
    resolvePlayBootProgress({ hasSessionId: true, documentLoading: true }).stage,
    'loading_document',
  );
  assert.equal(
    resolvePlayBootProgress({
      hasSessionId: true,
      documentLoading: false,
      isStartingGame: true,
      bootNewStart: true,
    }).percent,
    78,
  );
  assert.equal(
    resolvePlayBootProgress({
      hasSessionId: true,
      documentLoading: false,
      bootNewStart: true,
    }).mode,
    'indeterminate',
    '首屏未到且无明确阶段 → 循环进度',
  );
});

test('shouldKeepPlayBootPending_新开局须等首屏', () => {
  assert.equal(
    shouldKeepPlayBootPending({
      bootPending: true,
      bootNewStart: true,
      hasSessionId: true,
      hasFirstContent: false,
    }),
    true,
    '仅有 session 不得收起',
  );
  assert.equal(
    shouldKeepPlayBootPending({
      bootPending: true,
      bootNewStart: true,
      hasSessionId: true,
      hasFirstContent: true,
    }),
    false,
  );
  assert.equal(
    shouldKeepPlayBootPending({
      bootPending: true,
      bootNewStart: false,
      hasSessionId: true,
      hasFirstContent: false,
      historyBootstrapped: true,
      historyLoading: false,
      historyLength: 0,
    }),
    true,
    '详情页仅 bootPending 也须等首屏',
  );
  assert.equal(
    shouldKeepPlayBootPending({
      bootPending: true,
      bootNewStart: false,
      hasSessionId: true,
      hasFirstContent: false,
      historyBootstrapped: true,
      historyLoading: false,
      historyLength: 3,
    }),
    true,
    '历史已还原但对话未挂上仍须遮罩',
  );
});

test('shouldShowPlayBootOverlay_首屏前一律遮罩', () => {
  assert.equal(
    shouldShowPlayBootOverlay({
      hasFirstContent: false,
      bootShellDone: false,
    }),
    true,
  );
  assert.equal(
    shouldShowPlayBootOverlay({
      hasFirstContent: true,
      bootShellDone: false,
    }),
    false,
  );
  assert.equal(
    shouldShowPlayBootOverlay({
      hasFirstContent: false,
      bootShellDone: true,
    }),
    false,
  );
  assert.equal(
    shouldShowPlayBootOverlay({
      hasFirstContent: false,
      openingWizardOpen: true,
    }),
    false,
    '开场方案选择页让出交互',
  );
  assert.equal(
    shouldShowPlayBootOverlay({
      hasFirstContent: false,
      bootError: 'x',
    }),
    false,
    '失败态由独立 failed 层处理',
  );
});

test('playBootEntryFlags_sessionStorage读写', () => {
  const id = 'boot-flag-test-file';
  const mem = new Map();
  const fake = {
    getItem: (k) => (mem.has(k) ? mem.get(k) : null),
    setItem: (k, v) => { mem.set(k, String(v)); },
    removeItem: (k) => { mem.delete(k); },
  };
  const prev = globalThis.sessionStorage;
  Object.defineProperty(globalThis, 'sessionStorage', {
    configurable: true,
    value: fake,
  });
  try {
    clearPlayBootEntryFlags(id);
    assert.equal(playBootStorageKey(id), `funloom:playBoot:${id}`);
    writePlayBootEntryFlags(id, { bootPending: true, bootNewStart: true });
    assert.deepEqual(readPlayBootEntryFlags(id), {
      bootPending: true,
      bootNewStart: true,
    });
    clearPlayBootEntryFlags(id);
    assert.deepEqual(readPlayBootEntryFlags(id), {});
  } finally {
    if (prev === undefined) {
      delete globalThis.sessionStorage;
    } else {
      Object.defineProperty(globalThis, 'sessionStorage', {
        configurable: true,
        value: prev,
      });
    }
  }
});

test('Galgame_挂载PlayBootLoading遮罩与文案', () => {
  const tsx = read('src/page/Galgame.tsx');
  const detail = read('src/page/GameDetail.tsx');
  const zh = read('src/i18n/locales/zh.json');
  assert.match(tsx, /PlayBootLoading/);
  assert.match(tsx, /shouldKeepPlayBootPending/);
  assert.match(tsx, /shouldShowPlayBootOverlay/);
  assert.match(tsx, /readPlayBootEntryFlags/);
  assert.match(tsx, /writePlayBootEntryFlags/);
  assert.match(tsx, /resolvePlayBootCoverUrl/);
  assert.match(tsx, /bootShellDone/);
  // 功能注释：局内竖框恒用竖屏封面；禁止按 window 取 preferPortraitPlayBootCover()
  assert.match(tsx, /preferPortrait:\s*true/);
  assert.doesNotMatch(
    tsx,
    /preferPortrait:\s*preferPortraitPlayBootCover\s*\(\s*\)/,
  );
  assert.match(detail, /writePlayBootEntryFlags/);
  assert.doesNotMatch(
    tsx,
    /showBootOverlay && \(\s*<div className=\{styles\.bootOverlay\}/,
  );
  assert.match(zh, /"loadingGame":\s*"正在加载游戏/);
  assert.match(zh, /"loadGameFailed":\s*"加载失败"/);
});

test('PlayBootLoading_封面失败走默认底', () => {
  const src = read('src/components/Galgame/PlayBootLoading.tsx');
  const css = read('src/components/Galgame/PlayBootLoading.module.css');
  assert.match(src, /coverFailed/);
  assert.match(src, /coverFallback/);
  assert.match(src, /trackIndeterminate/);
  assert.match(src, /percentValue/);
  assert.match(src, /styles\.percent/);
  assert.match(css, /z-index:\s*320/);
  assert.match(css, /playBootBarSlide/);
  assert.match(css, /\.percent\s*\{/);
});
