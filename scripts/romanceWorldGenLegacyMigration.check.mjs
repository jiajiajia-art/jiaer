import assert from "node:assert/strict";
import test from "node:test";
import { migrateWorldGenStepIds } from "../Romance/src/lib/worldGenWizard.ts";
import { makeInitialProgress, resolveWorldGenBatches } from "../Romance/src/lib/worldGenGenerate.ts";

test("旧生成草稿的下架模块不会产生未知模块失败", () => {
  const ids = ["hub:paths", "hub:person", "npcs", "stats", "hub:cg"];
  assert.deepEqual(migrateWorldGenStepIds(ids), ["npcs", "creation"]);
  const progress = makeInitialProgress(ids);
  assert.deepEqual(new Set(progress.modules.map((m) => m.id)), new Set(["npcs", "creation"]));
  assert.ok(resolveWorldGenBatches(ids).every((b) => !b.id.startsWith("solo:")));
  assert.equal(progress.total, 2);
});
