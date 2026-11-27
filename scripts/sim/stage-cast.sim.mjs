/** scene_cast 优先 + 启发式兜底。运行：node scripts/sim/stage-cast.sim.mjs */
import assert from "node:assert/strict";
import { createServer } from "vite";
import { fileURLToPath } from "node:url";

const ROOT = fileURLToPath(new URL("../..", import.meta.url));
const server = await createServer({
  root: ROOT,
  configFile: false,
  logLevel: "silent",
  appType: "custom",
  server: { middlewareMode: true, hmr: false, watch: null },
  optimizeDeps: { noDiscovery: true, include: [] },
});
const L = (p) => server.ssrLoadModule(p);

try {
  const { resolveSceneCast, stageNpcIdsFromTurn, departedNpcIdsFromTurn } = await L("/Romance/src/game/stageCast.ts");
  const { normalizeStep } = await L("/Romance/src/lib/ai.ts");
  const npcs = [
    { id: "a", name: "萧景琰", aliases: ["世子", "景琰"] },
    { id: "b", name: "春杏", aliases: [] },
    { id: "hero", name: "高昭华", aliases: [] },
  ];

  {
    const cast = resolveSceneCast(
      [{ kind: "narration", text: "春杏退了出去。暖阁里只剩你一人。" }],
      npcs,
      {
        sceneCast: { present: [], left: ["春杏"] },
        excludeIds: ["hero"],
        presentBefore: ["a", "b"],
      },
    );
    assert.equal(cast.fromAi, true);
    assert.deepEqual(cast.present, []);
    assert.deepEqual(cast.left, ["b"]);
  }

  {
    const cast = resolveSceneCast(
      [{ kind: "dialogue", speaker: "世子", text: "你识字吗？" }],
      npcs,
      { sceneCast: { present: ["萧景琰"], left: [] }, excludeIds: ["hero"] },
    );
    assert.deepEqual(cast.present, ["a"]);
    assert.deepEqual(cast.left, []);
  }

  {
    const cast = resolveSceneCast(
      [{ kind: "narration", text: "春杏提起西跨院的萧景琰还亮着灯，随后退了出去。暖阁里只剩你一人。" }],
      npcs,
      { excludeIds: ["hero"], presentBefore: ["a", "b"] },
    );
    assert.equal(cast.fromAi, false);
    assert.deepEqual(cast.left.sort(), ["a", "b"]);
  }

  assert.deepEqual(
    stageNpcIdsFromTurn([{ kind: "narration", text: "萧景琰在西跨院。" }], npcs),
    [],
  );

  const step = normalizeStep({
    narrative: "x",
    scene_cast: { present: [" 春杏 "], left: ["萧景琰", ""] },
  });
  assert.deepEqual(step.scene_cast, { present: ["春杏"], left: ["萧景琰"] });

  console.log("PASS  stage-cast.sim.mjs");
} finally {
  await server.close();
}