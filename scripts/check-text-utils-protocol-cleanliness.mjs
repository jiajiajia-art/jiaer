import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import ts from 'typescript';

const sourcePath = path.resolve('src/utils/textUtils.ts');
const source = fs.readFileSync(sourcePath, 'utf8');
const output = ts.transpileModule(source, {
  compilerOptions: {
    module: ts.ModuleKind.CommonJS,
    target: ts.ScriptTarget.ES2022,
    esModuleInterop: true
  },
  fileName: sourcePath
}).outputText;

const sandbox = {
  exports: {},
  module: { exports: {} },
  console
};
sandbox.module.exports = sandbox.exports;
vm.runInNewContext(output, sandbox, { filename: sourcePath });

const {
  cleanHistoryMessage,
  parseHistoryToSteps,
  processGameTags,
  sanitizeVisualDisplayText
} = sandbox.module.exports;

const dirtyHistory = `Story text.
[END_CHOICE
Options:
1. A`;

assert.equal(sanitizeVisualDisplayText('[END_CHOICE'), '');
assert.doesNotMatch(processGameTags(dirtyHistory), /END_CHOICE/i);
assert.doesNotMatch(cleanHistoryMessage(dirtyHistory).cleanedText, /END_CHOICE/i);

// 功能注释：旁白末尾「沈知闲：[？」不得进读者文案；成对 [] 应保留。
const leakedSpeakerBracket = '摆在桌上一角，端得很正。沈知闲：[？';
assert.equal(sanitizeVisualDisplayText(leakedSpeakerBracket), '摆在桌上一角，端得很正。');
assert.doesNotMatch(sanitizeVisualDisplayText(leakedSpeakerBracket), /沈知闲|\[/);
assert.match(sanitizeVisualDisplayText('她轻轻说了句[没事]。'), /\[没事\]/);

// 功能注释：旁白开头空对白壳「“”也接了」须剥掉；有内容的引号保留。
assert.equal(
  sanitizeVisualDisplayText('\u201c\u201d也接了，两只手捧着杯子，道谢的声音轻得几乎被杯子挡住。'),
  '也接了，两只手捧着杯子，道谢的声音轻得几乎被杯子挡住。',
);
assert.equal(sanitizeVisualDisplayText('\u201c你好\u201d她说。'), '\u201c你好\u201d她说。');
assert.equal(sanitizeVisualDisplayText('时间：下午三点'), '时间：下午三点');

const parsedSteps = parseHistoryToSteps(`[NARRATION: Story]
[CHOICE: Next]
[OPTION: A]
[OPTION: B]
[END_CHOICE]
[END_CHOICE`);
assert.ok(parsedSteps.length > 0);
assert.doesNotMatch(JSON.stringify(parsedSteps), /END_CHOICE/i);

console.log('check-text-utils-protocol-cleanliness.mjs passed');
