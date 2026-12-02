/**
 * 生成锁冲突 UX：须保留 loading，禁止 error toast / 失败弹窗赶人走。
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (rel) => fs.readFileSync(path.join(root, rel), 'utf8');

test('useStepStreamResponse_busy时不得清空waiting', () => {
  const src = read('src/hooks/story/useStepStreamResponse.ts');
  assert.match(src, /const busyError = isGenerationBusyError\(errorMessage\)/);
  assert.match(src, /if \(!busyError\) \{[\s\S]*?setIsWaitingForData\(false\)/);
  // 两处 error 分支都应先判 busy 再决定是否清 waiting
  assert.equal((src.match(/const busyError = isGenerationBusyError\(errorMessage\)/g) || []).length, 2);
});

test('useGalgameStep_选项busy重试耗尽仍keep loading且不onErrorAfterAlert', () => {
  const src = read('src/hooks/galgame/useGalgameStep.ts');
  assert.match(src, /choice still busy after retries, keep loading/);
  assert.match(src, /custom input still busy after retries, keep loading/);
  assert.match(src, /if \(isGenerationBusyError\(error\)\) \{[\s\S]*?setLoading\(true\);[\s\S]*?setIsWaitingForData\(true\);/);
  // 功能注释：busy 分支不得再调 onErrorAfterAlert
  const choiceBusyExhaust = src.slice(
    src.indexOf('choice still busy after retries'),
    src.indexOf('choice still busy after retries') + 220,
  );
  assert.doesNotMatch(choiceBusyExhaust, /onErrorAfterAlert/);
});

test('normalizeUserFacingStreamError_锁冲突不得写稍后再试', () => {
  const src = read('src/lib/galgame/normalizeStreamErrorMessage.ts');
  assert.match(src, /return '内容正在生成中，请稍候。'/);
  assert.doesNotMatch(src, /当前内容正在生成中，请稍后再试/);
});
