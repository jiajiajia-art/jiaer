/**
 * Calendar epoch jump must not explode player age (ancient startDate lost -> 2005 -> age 985).
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const read = (rel) => readFileSync(join(root, rel), "utf8");

test("startNew always stamps startDate and preview locks override", () => {
  const ctx = read("Romance/src/store/GameContext.tsx");
  assert.match(ctx, /opts\?\.startDate\s*\?\?\s*startDateLabel\(\)/);
  assert.match(ctx, /g\.startDate\s*=\s*startDate/);
  assert.match(ctx, /if \(game\.startDate\) setStartDateOverride\(game\.startDate\)/);
  assert.doesNotMatch(
    ctx,
    /if \(isAuthorPreview\(\)\) return;\s*if \(game && \(screen === "game"/,
  );
});

test("topbar date prefers engine calendar", () => {
  const top = read("Romance/src/components/TopbarView.tsx");
  assert.match(top, /dayDateLabel\(sim\.day/);
  assert.match(top, /sceneLooksCalendar/);
});

test("tickPlayerAge rebases on huge year gap", () => {
  const src = read("Romance/src/lib/npcIdentity.ts");
  assert.match(src, /AGE_EPOCH_JUMP_YEARS = 20/);
  assert.match(src, /gap > AGE_EPOCH_JUMP_YEARS/);
  assert.match(src, /Math\.abs\(y - n\.agedYear\) > AGE_EPOCH_JUMP_YEARS/);
});
