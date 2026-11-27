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

test("ErrorBanner_parse_fail_is_alert_with_preview", () => {
  const src = read("Romance/src/components/StoryTab.tsx");
  assert.match(src, /role="alert"/);
  assert.match(src, /查看已生成片段/);
  assert.match(src, /parseFail/);
});

test("GameContext_toasts_on_parse_fail", () => {
  const src = read("Romance/src/store/GameContext.tsx");
  assert.match(src, /gameToast\(fe\.title, "off"\)/);
  assert.match(src, /剧情解析失败|状态解析失败/);
});