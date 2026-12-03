/**
 * 空旁白/对白不得占底栏；须可被 peel / auto-skip
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  hasPlayStepVisibleText,
  peelLeadingBlankTextSteps,
  shouldAutoSkipBlankTextStep,
} from '../src/lib/galgame/playStepVisibility.ts';

test('shouldAutoSkipBlankTextStep_空旁白对白转场应跳过', () => {
  assert.equal(shouldAutoSkipBlankTextStep({ type: 'narration', content: '' }), true);
  assert.equal(shouldAutoSkipBlankTextStep({ type: 'narration', content: '   ' }), true);
  assert.equal(shouldAutoSkipBlankTextStep({ type: 'dialogue', content: '' }), true);
  assert.equal(shouldAutoSkipBlankTextStep({ type: 'transition', text: '' }), true);
  assert.equal(shouldAutoSkipBlankTextStep({ type: 'narration', content: '雨还在下。' }), false);
  assert.equal(shouldAutoSkipBlankTextStep({ type: 'choice', options: [] }), false);
  assert.equal(shouldAutoSkipBlankTextStep({ type: 'scene_change', sceneId: 'x' }), false);
});

test('hasPlayStepVisibleText_清洗后无字视为空', () => {
  assert.equal(hasPlayStepVisibleText({ type: 'narration', content: '门口有人。' }), true);
  assert.equal(hasPlayStepVisibleText({ type: 'narration', content: '\n\t' }), false);
});

test('peelLeadingBlankTextSteps_剥掉队首空文案', () => {
  const { next, rest, skipped } = peelLeadingBlankTextSteps([
    { type: 'narration', content: '' },
    { type: 'dialogue', content: '  ' },
    { type: 'narration', content: '便利店灯还亮着。' },
    { type: 'choice', options: ['离开'] },
  ]);
  assert.equal(skipped, 2);
  assert.equal(next?.content, '便利店灯还亮着。');
  assert.equal(rest.length, 1);
  assert.equal(rest[0]?.type, 'choice');
});

test('useGalgameStep_须自动跳过空文案步', () => {
  const dir = dirname(fileURLToPath(import.meta.url));
  const src = readFileSync(join(dir, '../src/hooks/galgame/useGalgameStep.ts'), 'utf8');
  assert.match(src, /shouldAutoSkipBlankTextStep|peelLeadingBlankTextSteps/);
  assert.match(src, /peelLeadingBlankTextSteps/);
});

test('NormalModeDisplay_无正文时不渲染空对白壳', () => {
  const dir = dirname(fileURLToPath(import.meta.url));
  const src = readFileSync(join(dir, '../src/components/Galgame/NormalModeDisplay.tsx'), 'utf8');
  assert.match(src, /hasVisibleDialogueBody/);
  assert.match(src, /showMessagePanel/);
});

test('Galgame_无对白选项时须收起底栏', () => {
  const dir = dirname(fileURLToPath(import.meta.url));
  const page = readFileSync(join(dir, '../src/page/Galgame.tsx'), 'utf8');
  const css = readFileSync(join(dir, '../src/page/Galgame.module.css'), 'utf8');
  assert.match(page, /collapsePlayPanel/);
  assert.match(page, /shouldCollapsePlayPanel/);
  assert.match(css, /\.gameContentWrapperCollapsed\s*\{/);
  assert.match(css, /height:\s*0/);
});

test('Galgame_纯等待须场景居中剧情展开中', () => {
  const dir = dirname(fileURLToPath(import.meta.url));
  const page = readFileSync(join(dir, '../src/page/Galgame.tsx'), 'utf8');
  const css = readFileSync(join(dir, '../src/page/Galgame.module.css'), 'utf8');
  assert.match(page, /showSceneStoryLoading/);
  assert.match(page, /storyLoadingOverlay/);
  assert.match(page, /createGame\.aiThinking/);
  assert.match(css, /\.storyLoadingOverlay\s*\{/);
  assert.match(css, /\.storyLoadingInner\s*\{[^}]*flex/);
  assert.match(css, /storyAiLoader/);
});

test('useGalgameMessage_无步骤时不得回落空旁白占位', () => {
  const dir = dirname(fileURLToPath(import.meta.url));
  const src = readFileSync(join(dir, '../src/hooks/galgame/useGalgameMessage.ts'), 'utf8');
  assert.doesNotMatch(
    src,
    /return\s*\{\s*id:\s*0,\s*type:\s*'narration'\s+as const,\s*message:\s*''/,
  );
});
