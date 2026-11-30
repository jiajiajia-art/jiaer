/**
 * 看板终态与重试按钮显隐（不依赖 job.status=completed）
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
    isBatchNpcBoardSettled,
    isBatchSceneBoardAllSuccess,
    shouldShowRetryIncompleteBatchTasks,
    listBatchNpcRetryTargetItems,
    markNextPendingNpcAsGenerating,
    computeBatchItemLivePercent,
    computeBatchBoardLivePercent,
    BATCH_STUCK_GENERATE_SECONDS,
} from '../src/utils/batchNpcBoardSettlement.ts';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const read = (rel) => readFileSync(join(root, rel), 'utf8');

test('全成功终态_settled但不显示重试', () => {
    const items = [
        { stage: 'item_done' },
        { stage: 'item_done' },
    ];
    assert.equal(isBatchNpcBoardSettled(items, 2), true);
    assert.equal(shouldShowRetryIncompleteBatchTasks(items, 2), false);
});

test('有生图失败且其余完成_必须显示重试', () => {
    const items = [
        { stage: 'item_done' },
        { stage: 'item_done' },
        { stage: 'generate_fail' },
        { stage: 'item_done' },
        { stage: 'item_done' },
        { stage: 'item_done' },
    ];
    assert.equal(isBatchNpcBoardSettled(items, 6), true);
    assert.equal(shouldShowRetryIncompleteBatchTasks(items, 6), true);
});

test('仍有抠图中_不算settled_但有失败可重试', () => {
    const items = [
        { stage: 'item_done' },
        { stage: 'rembg_start', stageElapsedSeconds: 10 },
        { stage: 'generate_fail' },
    ];
    assert.equal(isBatchNpcBoardSettled(items, 3), false);
    // CTA 可出；轮询是否停止由 isBatchNpcBoardSettled 单独决定
    assert.equal(shouldShowRetryIncompleteBatchTasks(items, 3), true);
});

test('分项数不足_不算settled_有失败仍可重试', () => {
    const items = [
        { stage: 'item_done' },
        { stage: 'generate_fail' },
    ];
    assert.equal(isBatchNpcBoardSettled(items, 6), false);
    assert.equal(shouldShowRetryIncompleteBatchTasks(items, 6), true);
});

test('含pending补位_不算settled_有失败仍可重试', () => {
    const items = [
        { stage: 'item_done' },
        { stage: 'generate_fail' },
        { stage: 'pending' },
    ];
    assert.equal(isBatchNpcBoardSettled(items, 3), false);
    assert.equal(shouldShowRetryIncompleteBatchTasks(items, 3), true);
});

test('rembg_done视为终态_可显示重试', () => {
    const items = [
        { stage: 'rembg_done' },
        { stage: 'generate_fail' },
    ];
    assert.equal(isBatchNpcBoardSettled(items, 2), true);
    assert.equal(shouldShowRetryIncompleteBatchTasks(items, 2), true);
});

test('生图卡住超过阈值_其余已完成_必须显示重试', () => {
    const items = [
        { stage: 'item_done', id: 'a' },
        {
            stage: 'generate_start',
            id: 'b',
            stageElapsedSeconds: BATCH_STUCK_GENERATE_SECONDS,
        },
        { stage: 'item_done', id: 'c' },
    ];
    assert.equal(isBatchNpcBoardSettled(items, 3), false);
    assert.equal(shouldShowRetryIncompleteBatchTasks(items, 3), true);
    const targets = listBatchNpcRetryTargetItems(items);
    assert.equal(targets.length, 1);
    assert.equal(targets[0].id, 'b');
});

test('重试目标_绝不包含已完成_只含失败卡住与排队', () => {
    const items = [
        { stage: 'item_done', id: 'done1', name: '已完成甲' },
        { stage: 'rembg_done', id: 'done2', name: '已完成乙' },
        { stage: 'generate_fail', id: 'fail1', name: '失败甲' },
        { stage: 'rembg_fail', id: 'fail2', name: '失败乙' },
        { stage: 'pending', id: 'pend1', name: '排队甲' },
        {
            stage: 'generate_start',
            id: 'stuck1',
            name: '卡住甲',
            stageElapsedSeconds: BATCH_STUCK_GENERATE_SECONDS,
        },
    ];
    const targets = listBatchNpcRetryTargetItems(items);
    const ids = targets.map((row) => row.id);
    assert.deepEqual(ids.sort(), ['fail1', 'fail2', 'pend1', 'stuck1'].sort());
    assert.equal(ids.includes('done1'), false);
    assert.equal(ids.includes('done2'), false);
});

test('生图仅68s_未达卡住阈值_不显示重试', () => {
    const items = [
        { stage: 'item_done' },
        { stage: 'generate_start', stageElapsedSeconds: 68 },
        { stage: 'item_done' },
    ];
    assert.equal(shouldShowRetryIncompleteBatchTasks(items, 3), false);
});

test('本地强制失败后_即使仍有排队也显示重试', () => {
    const items = [
        { stage: 'item_done', id: 'a' },
        { stage: 'generate_fail', id: 'b' },
        { stage: 'pending', id: 'c' },
    ];
    assert.equal(isBatchNpcBoardSettled(items, 3), false);
    assert.equal(shouldShowRetryIncompleteBatchTasks(items, 3), true);
});

test('场景全成功_含generate_done_算allSuccess且不显示重试', () => {
    const items = [
        { stage: 'item_done' },
        { stage: 'generate_done' },
        { stage: 'item_done' },
        { stage: 'item_done' },
        { stage: 'item_done' },
        { stage: 'item_done' },
    ];
    assert.equal(isBatchSceneBoardAllSuccess(items, 6), true);
    assert.equal(shouldShowRetryIncompleteBatchTasks(items, 6), false);
});

test('场景6/6完成态_禁止仍按生成中文案', () => {
    const items = Array.from({ length: 6 }, () => ({ stage: 'item_done' }));
    assert.equal(isBatchSceneBoardAllSuccess(items, 6), true);
    // 完成态：不展示重试 CTA；UI 应走「已全部生成 / 同步结果」而非「请勿离开」
    assert.equal(shouldShowRetryIncompleteBatchTasks(items, 6), false);
});

test('场景有失败_不算allSuccess', () => {
    const items = [
        { stage: 'item_done' },
        { stage: 'generate_fail' },
        { stage: 'item_done' },
    ];
    assert.equal(isBatchSceneBoardAllSuccess(items, 3), false);
    assert.equal(shouldShowRetryIncompleteBatchTasks(items, 3), true);
});

test('markNextPendingNpcAsGenerating_应把首张pending标为生图中', () => {
    const next = markNextPendingNpcAsGenerating({
        items: [
            { id: 'a', name: '甲', stage: 'pending' },
            { id: 'b', name: '乙', stage: 'pending' },
        ],
        stageStats: { generateActive: 0, pending: 2, total: 2 },
    });
    assert.equal(next?.items?.[0]?.stage, 'generate_start');
    assert.equal(next?.items?.[1]?.stage, 'pending');
    assert.equal(next?.stageStats?.generateActive, 1);
    assert.equal(next?.stageStats?.pending, 1);
});

test('markNextPendingNpcAsGenerating_已有进行中则不改', () => {
    const prev = {
        items: [
            { id: 'a', stage: 'generate_start' },
            { id: 'b', stage: 'pending' },
        ],
        stageStats: { generateActive: 1, pending: 1, total: 2 },
    };
    assert.equal(markNextPendingNpcAsGenerating(prev), prev);
});

test('computeBatchItemLivePercent_场景生图中按耗时爬升_终态满格', () => {
    assert.equal(computeBatchItemLivePercent({ stage: 'pending', mode: 'scene' }), 0);
    const mid = computeBatchItemLivePercent({
        stage: 'generate_start',
        stageElapsedSeconds: 50,
        generateEtaSeconds: 100,
        mode: 'scene',
    });
    assert.ok(mid > 20 && mid < 60, `expected mid progress, got ${mid}`);
    const late = computeBatchItemLivePercent({
        stage: 'generate_start',
        stageElapsedSeconds: 200,
        generateEtaSeconds: 100,
        mode: 'scene',
    });
    assert.equal(late, 96);
    assert.equal(computeBatchItemLivePercent({ stage: 'item_done', mode: 'scene' }), 100);
});

test('computeBatchBoardLivePercent_多张时随阶段推进而非0跳100', () => {
    const early = computeBatchBoardLivePercent([
        { stage: 'generate_start', stageElapsedSeconds: 25 },
        { stage: 'pending', stageElapsedSeconds: 0 },
        { stage: 'pending', stageElapsedSeconds: 0 },
        { stage: 'pending', stageElapsedSeconds: 0 },
    ], { mode: 'scene', generateEtaSeconds: 100, total: 4 });
    assert.ok(early > 0 && early < 30, `expected early live percent, got ${early}`);

    const half = computeBatchBoardLivePercent([
        { stage: 'item_done' },
        { stage: 'item_done' },
        { stage: 'generate_start', stageElapsedSeconds: 50 },
        { stage: 'pending' },
    ], { mode: 'scene', generateEtaSeconds: 100, total: 4 });
    assert.ok(half > 40 && half < 80, `expected mid-batch live percent, got ${half}`);
});

test('生图进度弹窗_禁止白字on-media且接线实时进度', () => {
    const sceneCss = read('src/components/GameSettingEditor/ScenesPanel/ScenesPanel.module.css');
    const charCss = read('src/components/GameSettingEditor/CharactersPanel/CharactersPanel.module.css');
    const scenePanel = read('src/components/GameSettingEditor/ScenesPanel/ScenesPanel.tsx');
    const sceneHandlers = read('src/components/GameSettingEditor/ScenesPanel/handlers.ts');
    for (const css of [sceneCss, charCss]) {
        assert.match(css, /\.plusLoadingOverlay\s*\{[\s\S]*?--atelier-ink:\s*var\(--color-text\)/);
        assert.doesNotMatch(css, /\.plusLoadingOverlay\s*\{[\s\S]*?--atelier-ink:\s*var\(--color-on-media\)/);
        assert.match(css, /\.plusLoadingLogMessage\s*\{[\s\S]*?color:\s*var\(--color-text-secondary\)/);
        assert.match(css, /\.plusLoadingBoardTrack\s*\{/);
    }
    assert.match(scenePanel, /computeBatchBoardLivePercent/);
    assert.match(scenePanel, /livePercent/);
    assert.match(scenePanel, /plusLoadingBoardTrackFill/);
    assert.match(sceneHandlers, /markNextPendingNpcAsGenerating/);
});
