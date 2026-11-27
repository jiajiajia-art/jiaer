/**
 * 完整作品生图编排：同 fileId 禁止并行双开，并发应复用同一 Promise
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');

test('runIdeaFullWorkAssets_同fileId复用inflight_Promise', () => {
  const src = readFileSync(
    join(root, 'src/lib/galgame/runIdeaFullWorkAssets.ts'),
    'utf8',
  );
  assert.match(src, /inflightFullWorkByFileId/);
  assert.match(src, /joinedExisting:\s*true/);
  assert.match(src, /isIdeaFullWorkAssetsInflight/);
  assert.doesNotMatch(src, /素材生成已在进行中/);
});

test('runIdeaFullWorkAssets_轮询不等待board_settled提前退出', () => {
  const src = readFileSync(
    join(root, 'src/lib/galgame/runIdeaFullWorkAssets.ts'),
    'utf8',
  );
  assert.match(src, /boardSettledWithFailures:\s*false/);
  assert.doesNotMatch(src, /step === 'board_settled_retry'/);
});

test('runIdeaFullWorkAssets_启动时应用编辑器张数占位total', () => {
  const src = readFileSync(
    join(root, 'src/lib/galgame/runIdeaFullWorkAssets.ts'),
    'utf8',
  );
  assert.match(src, /keepTotal <= 0/);
  assert.match(src, /editorAssetImageCountsFromEditorData/);
  assert.match(src, /counts\.scenesTotal|counts\.portraitsTotal/);
});

test('runIdeaFullWorkAssets_立绘与场景应PromiseAll并行', () => {
  const src = readFileSync(
    join(root, 'src/lib/galgame/runIdeaFullWorkAssets.ts'),
    'utf8',
  );
  assert.match(
    src,
    /await Promise\.all\(\[\s*runBatchImagePhase\(\{[\s\S]*?phase:\s*'portraits'[\s\S]*?runBatchImagePhase\(\{[\s\S]*?phase:\s*'scenes'/,
  );
  assert.doesNotMatch(
    src,
    /await runBatchImagePhase\(\{[\s\S]*?phase:\s*'portraits'[\s\S]*?await runBatchImagePhase\(\{[\s\S]*?phase:\s*'scenes'/,
  );
});

test('useFileUpload_文本完成先标generating再updateJob', () => {
  const src = readFileSync(
    join(root, 'src/hooks/editor/useFileUpload.ts'),
    'utf8',
  );
  const genIdx = src.indexOf("markAssetGapBannerPending(completedData.fileId, 'generating')");
  const jobIdx = src.indexOf("updateJob(jobId, {\n                            fileId: completedData.fileId,\n                            status: 'completed'");
  assert.ok(genIdx > 0, '应标记 generating');
  assert.ok(jobIdx > 0, '应 updateJob completed');
  assert.ok(jobIdx > genIdx, 'generating 须在 updateJob(completed) 之前');
  assert.match(src, /joinedExisting/);
});

test('ideaFullWorkSession_banner变更会广播事件', () => {
  const src = readFileSync(
    join(root, 'src/lib/galgame/ideaFullWorkSession.ts'),
    'utf8',
  );
  assert.match(src, /ASSET_GAP_BANNER_EVENT/);
  assert.match(src, /dispatchEvent/);
  assert.match(src, /export function clearAssetGapBannerKind/);
});

test('生图成功须先清generating横幅再清进度', () => {
  const upload = readFileSync(join(root, 'src/hooks/editor/useFileUpload.ts'), 'utf8');
  const editor = readFileSync(join(root, 'src/page/GameSettingsEditor.tsx'), 'utf8');
  for (const src of [upload, editor]) {
    const clearBanner = src.indexOf('clearAssetGapBannerKind');
    const clearAssets = src.indexOf('clearIdeaFullWorkAssets');
    assert.ok(clearBanner > 0, '成功路径须 clearAssetGapBannerKind');
    assert.ok(clearAssets > clearBanner, '须先摘横幅再清进度 session');
  }
  assert.match(editor, /assetBannerKind !== 'generating'/);
  assert.match(editor, /clearAssetGapBannerKind\(fileId\)/);
});
