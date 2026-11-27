/**
 * 完整作品生图进度百分比 / 阶段快照
 */
import test from 'node:test';
import assert from 'node:assert/strict';

async function load() {
  return import('../src/lib/galgame/ideaFullWorkProgress.ts');
}

test('computeIdeaAssetPercent_均分权重按完成张数推进', async () => {
  const { computeIdeaAssetPercent } = await load();
  const percent = computeIdeaAssetPercent({
    phase: 'portraits',
    flags: { portraits: true, scenes: true, cover: false },
    portraits: { state: 'active', completed: 3, total: 6 },
    scenes: { state: 'pending', completed: 0, total: 0 },
    cover: { state: 'skipped', completed: 0, total: 0 },
  });
  // 两阶段各 50%；立绘完成一半 → 25
  assert.equal(percent, 25);
});

test('computeIdeaAssetPercent_阶段完成计入满权重', async () => {
  const { computeIdeaAssetPercent } = await load();
  const percent = computeIdeaAssetPercent({
    phase: 'scenes',
    flags: { portraits: true, scenes: true, cover: false },
    portraits: { state: 'done', completed: 6, total: 6 },
    scenes: { state: 'active', completed: 0, total: 6 },
    cover: { state: 'skipped', completed: 0, total: 0 },
  });
  assert.equal(percent, 50);
});

test('computeIdeaAssetPercent_pending已有完成张数也应计入', async () => {
  const { computeIdeaAssetPercent } = await load();
  const percent = computeIdeaAssetPercent({
    phase: 'idle',
    flags: { portraits: true, scenes: true, cover: true },
    portraits: { state: 'pending', completed: 0, total: 4 },
    scenes: { state: 'pending', completed: 0, total: 6 },
    cover: { state: 'pending', completed: 1, total: 1 },
  });
  // 三阶段各约 33%；封面已齐 → 33
  assert.equal(percent, 33);
});

test('computeIdeaAssetPercent_active无total给启动底数', async () => {
  const { computeIdeaAssetPercent } = await load();
  const percent = computeIdeaAssetPercent({
    phase: 'portraits',
    flags: { portraits: true, scenes: false, cover: false },
    portraits: { state: 'active', completed: 0, total: 0 },
    scenes: { state: 'skipped', completed: 0, total: 0 },
    cover: { state: 'skipped', completed: 0, total: 0 },
  });
  // 单阶段 5% 启动底数 → 5
  assert.equal(percent, 5);
});

test('resolveDisplayIdeaAssetPercent_应用live封面张数', async () => {
  const { createInitialIdeaAssetProgress, resolveDisplayIdeaAssetPercent } = await load();
  const snap = createInitialIdeaAssetProgress('f1', {
    portraits: true,
    scenes: true,
    cover: true,
  });
  const percent = resolveDisplayIdeaAssetPercent(snap, {
    portraitsPresent: 0,
    portraitsTotal: 4,
    scenesPresent: 0,
    scenesTotal: 6,
    coverPresent: true,
  });
  assert.equal(percent, 33);
});

test('resolveDisplayIdeaAssetPercent_无快照时用live张数避免0', async () => {
  const { resolveDisplayIdeaAssetPercent } = await load();
  const percent = resolveDisplayIdeaAssetPercent(null, {
    portraitsPresent: 7,
    portraitsTotal: 7,
    scenesPresent: 7,
    scenesTotal: 7,
    coverPresent: true,
  });
  assert.equal(percent, 100);
});

test('mergeAssetProgressRowWithLiveCounts_已齐张数时pending升done', async () => {
  const { mergeAssetProgressRowWithLiveCounts } = await load();
  const merged = mergeAssetProgressRowWithLiveCounts(
    'portraits',
    { state: 'pending', completed: 0, total: 0 },
    {
      portraitsPresent: 7,
      portraitsTotal: 7,
      scenesPresent: 0,
      scenesTotal: 3,
      coverPresent: false,
    },
  );
  assert.equal(merged?.state, 'done');
  assert.equal(merged?.completed, 7);
  assert.equal(merged?.total, 7);
});

test('synthesizeIdeaAssetProgressFromLive_齐套时百分百', async () => {
  const { synthesizeIdeaAssetProgressFromLive } = await load();
  const snap = synthesizeIdeaAssetProgressFromLive('f1', {
    portraitsPresent: 5,
    portraitsTotal: 5,
    scenesPresent: 3,
    scenesTotal: 3,
    coverPresent: true,
  }, { portraits: true, scenes: true, cover: true });
  assert.equal(snap.phase, 'done');
  assert.equal(snap.percent, 100);
});

test('createInitialIdeaAssetProgress_未勾选阶段为skipped', async () => {
  const { createInitialIdeaAssetProgress } = await load();
  const snap = createInitialIdeaAssetProgress('f1', {
    portraits: true,
    scenes: false,
    cover: true,
  });
  assert.equal(snap.portraits.state, 'pending');
  assert.equal(snap.scenes.state, 'skipped');
  assert.equal(snap.cover.state, 'pending');
  assert.equal(snap.cover.total, 1);
});

test('mergeAssetProgressRowWithLiveCounts_pending场景缺口不算失败', async () => {
  const { mergeAssetProgressRowWithLiveCounts } = await load();
  const live = {
    portraitsPresent: 1,
    portraitsTotal: 5,
    scenesPresent: 0,
    scenesTotal: 6,
    coverPresent: false,
  };
  const merged = mergeAssetProgressRowWithLiveCounts(
    'scenes',
    { state: 'pending', completed: 0, total: 0, failed: 0 },
    live,
  );
  assert.equal(merged?.state, 'pending');
  assert.equal(merged?.total, 6);
  assert.equal(merged?.completed, 0);
  assert.equal(merged?.failed, 0);
});

test('mergeAssetProgressRowWithLiveCounts_结束后缺图回填失败', async () => {
  const { mergeAssetProgressRowWithLiveCounts } = await load();
  const live = {
    portraitsPresent: 4,
    portraitsTotal: 5,
    scenesPresent: 0,
    scenesTotal: 6,
    coverPresent: false,
  };
  const merged = mergeAssetProgressRowWithLiveCounts(
    'portraits',
    { state: 'done', completed: 4, total: 5, failed: 1 },
    live,
  );
  assert.equal(merged?.state, 'failed');
  assert.equal(merged?.failed, 1);
  assert.equal(merged?.completed, 4);
});

test('resolveActiveBatchItemLabels_只收集进行中项', async () => {
  const { resolveActiveBatchItemLabels } = await load();
  const labels = resolveActiveBatchItemLabels([
    { stage: 'item_done', name: '甲' },
    { stage: 'generate_start', name: '乙' },
    { stage: 'rembg_start', name: '丙' },
    { stage: 'pending', name: '丁' },
  ]);
  assert.deepEqual(labels, ['乙', '丙']);
});

test('resolveBannerPhaseRow_无快照时用live总数占位', async () => {
  const { resolveBannerPhaseRow } = await load();
  const row = resolveBannerPhaseRow(
    'portraits',
    undefined,
    {
      portraitsPresent: 0,
      portraitsTotal: 5,
      scenesPresent: 0,
      scenesTotal: 3,
      coverPresent: false,
    },
    true,
  );
  assert.equal(row.state, 'pending');
  assert.equal(row.total, 5);
  assert.equal(row.completed, 0);
});

test('promoteFirstPendingPhaseAsActive_无active时提升首个pending', async () => {
  const { promoteFirstPendingPhaseAsActive } = await load();
  const steps = promoteFirstPendingPhaseAsActive([
    { id: 'text', state: 'done' },
    { id: 'portraits', state: 'pending' },
    { id: 'scenes', state: 'pending' },
  ]);
  assert.equal(steps[1].state, 'active');
  assert.equal(steps[2].state, 'pending');
});

test('promoteFirstPendingPhaseAsActive_已有active不改', async () => {
  const { promoteFirstPendingPhaseAsActive } = await load();
  const steps = promoteFirstPendingPhaseAsActive([
    { id: 'text', state: 'done' },
    { id: 'portraits', state: 'active' },
    { id: 'scenes', state: 'pending' },
  ]);
  assert.equal(steps[1].state, 'active');
  assert.equal(steps[2].state, 'pending');
});
