import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import test from "node:test";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const read = (p) => readFileSync(join(root, p), "utf8");

test("samesex_options_are_stigma_not_hard_block", () => {
  const data = read("Romance/src/game/data.ts");
  assert.match(data, /世俗偏见/);
  assert.match(data, /社会接纳/);
  assert.match(data, /被发现暧昧/);
  assert.doesNotMatch(data, /无法确认交往或成婚/);
});

test("sameSexBlocked_no_longer_blocks_and_exposure_exists", () => {
  const wr = read("Romance/src/game/worldRules.ts");
  assert.match(wr, /export function sameSexStigma/);
  assert.match(wr, /export function sameSexExposureHit/);
  assert.match(wr, /export function sameSexBlocked/);
  const blocked = wr.match(/export function sameSexBlocked[\s\S]*?^}/m)?.[0] ?? "";
  assert.match(blocked, /return ""/);
  const start = wr.indexOf("export function sameSexExposureHit");
  const hit = wr.slice(start, start + 900);
  assert.ok(start >= 0, "missing sameSexExposureHit");
  assert.doesNotMatch(hit, /reputation\s*[:=+-]|s\.stress|blackFans\s*[:=+-]/);
  assert.match(wr, /不改口碑|禁止硬扣/);
});

test("dating_and_wedding_do_not_hard_block_same_sex", () => {
  const logic = read("Romance/src/game/logic.ts");
  assert.doesNotMatch(logic, /sameSexBlocked\(personGender/);
  assert.match(logic, /rollSameSexGossip/);
  assert.match(logic, /sameSexBondIds/);
});

test("wedding_applies_stigma_hit_when_same_sex", () => {
  const ctx = read("Romance/src/store/GameContext.tsx");
  assert.match(ctx, /sameSexExposureHit\(sim, name, "wedding"\)/);
});

test("ai_and_phone_know_stigma_discovery_rules", () => {
  const ai = read("Romance/src/lib/ai.ts");
  assert.match(ai, /全员默认可攻略/);
  assert.match(ai, /世俗偏见/);
  const phone = read("Romance/src/components/phone/worldSync.ts");
  assert.match(phone, /世俗偏见/);
});
