import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import test from "node:test";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const read = (p) => readFileSync(join(root, p), "utf8");

test("WorldRuleCards_shows_one_clear_line_no_system_dump", () => {
  const src = read("Romance/src/components/WorldRulesPanel.tsx");
  assert.doesNotMatch(src, /系统：\{fxLine\}/);
  assert.doesNotMatch(src, /ruleEffects/);
  assert.match(src, /desc \? <p/);
});

test("opening_copy_is_short_and_clear", () => {
  const create = read("Romance/src/components/CharacterCreate.tsx");
  // 功能注释：开局页不再挂「世界规则」大标题与总述，直接列各维选项
  assert.doesNotMatch(create, /<h3[^>]*>世界规则<\/h3>/);
  assert.doesNotMatch(create, /不改即现实默认/);
  assert.doesNotMatch(create, /真实约束表白/);
  assert.match(create, /data-world-rules-step/);
  assert.match(create, /data-playtime-step/);
  assert.doesNotMatch(create, /<Card title="游玩时长"/);
});

test("samesex_hint_and_desc_are_compact", () => {
  const data = read("Romance/src/game/data.ts");
  assert.match(data, /被发现暧昧时，旁人会不会起疑/);
  assert.doesNotMatch(data, /闲话与压力/);
  assert.match(data, /仍可恋爱成婚；被发现会有人疑惑/);
});
