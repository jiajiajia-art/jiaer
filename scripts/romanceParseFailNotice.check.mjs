import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import test from "node:test";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const read = (p) => readFileSync(join(root, p), "utf8");

test("looksLikeParseMess_detects_option_leak_and_json", () => {
  const src = read("Romance/src/lib/ai.ts");
  assert.match(src, /export function looksLikeParseMess/);
  assert.match(src, /export function isPlayerOptionLine/);
  assert.match(src, /isPlayerOptionLine\(line\)/);
});

test("Segments_shows_ParseMessNotice", () => {
  const src = read("Romance/src/components/StoryTab.tsx");
  assert.match(src, /looksLikeParseMess\(joined\)/);
  assert.match(src, /ParseMessNotice/);
  assert.match(src, /本回合解析异常/);
});

test("ErrorBanner_parse_fail_is_alert_without_raw_preview", () => {
  const src = read("Romance/src/components/StoryTab.tsx");
  const home = read("Romance/src/components/HomeTab.tsx");
  const css = read("Romance/src/index.css");
  assert.match(src, /role="alert"/);
  // 功能注释：解析失败用完整小对话框（头/文/底栏按钮），禁止旧居中留白大卡；文字跟设置·剧情字体
  assert.match(src, /parseFail/);
  assert.match(src, /w-full items-center justify-center/);
  assert.match(src, /scene-story-font/);
  assert.match(src, /story-error-dialog/);
  assert.match(css, /story-error-dialog/);
  assert.match(css, /--font-serif/);
  assert.doesNotMatch(src, /story-error-soft|softEmpty|min-h-\[min\(3/);
  assert.doesNotMatch(home, /softEmpty|story-error-soft|min-h-\[min\(3/);
  assert.doesNotMatch(src, /查看已生成片段/);
  assert.doesNotMatch(src, /收起已生成片段/);
});

test("GameContext_toasts_on_parse_fail", () => {
  const src = read("Romance/src/store/GameContext.tsx");
  assert.match(src, /gameToast\(fe\.title, "off"\)/);
  assert.match(src, /剧情解析失败|状态解析失败/);
});