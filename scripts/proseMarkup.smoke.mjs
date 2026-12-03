/** 旁白标记解析冒烟：物品 / 对话 / 动作 / 换行 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import test from "node:test";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const src = readFileSync(join(root, "Romance/src/lib/proseMarkup.ts"), "utf8");
const story = readFileSync(join(root, "Romance/src/components/StoryTab.tsx"), "utf8");
const css = readFileSync(join(root, "Romance/src/index.css"), "utf8");
const ai = readFileSync(join(root, "Romance/src/lib/ai.ts"), "utf8");

test("proseMarkup_模块导出与正则覆盖四类标记", () => {
  assert.match(src, /export function tokenizeProseMarkup/);
  assert.match(src, /export function parseProseMarkup/);
  assert.match(src, /export function proseMarkupToHtml/);
  assert.match(src, /MARK_RE/);
  assert.match(src, /story-item/);
  assert.match(src, /story-speech/);
  assert.match(src, /story-em/);
  assert.match(src, /breakAfter/);
  assert.match(src, /\\n\{2,\}/);
  // 物品：单引号 + 直角引号；对话：ASCII/弯引号双引号；动作：星号
  assert.match(src, /'\(\[\^'\\n\]\{1,64\}\)\'/);
  assert.match(src, /「\(\[\^」\\n\]\{1,64\}\)」/);
  assert.match(src, /"\(\[\^"\\n\]\+\)"/);
  assert.match(src, /\\*\(\[\^\*\\n\]\+\)\\*/);
});

test("StoryTab_接入parseProseMarkup与样式类", () => {
  assert.match(story, /parseProseMarkup/);
  assert.match(story, /story-item/);
  assert.match(story, /story-em/);
  assert.match(story, /story-speech/);
  assert.match(story, /breakAfter/);
  assert.doesNotMatch(story, /QUOTE_RE/);
  assert.doesNotMatch(story, /isSpokenQuote/);
  assert.match(css, /\.story-item \{/);
  assert.match(css, /\.story-em \{/);
  assert.match(css, /font-style: italic !important/);
  assert.match(ai, /保留 \*动作\/心理\*/);
  assert.match(ai, /物品名用单引号或直角引号/);
  assert.match(ai, /\.replace\(\/\\\*\\\*\\\*\(\[\^\*\\n\]\+\?\)\\\*\\\*\\\*\/g/);
});