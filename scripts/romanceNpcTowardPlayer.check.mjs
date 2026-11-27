/**
 * Romance：NPC 对玩家初始友好/爱慕——正式开局须读已发布配置（含旧稿 affTo→player）。
 */
import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const romance = join(root, "Romance/src");
const read = (rel) => readFileSync(join(root, rel), "utf8");

const mod = await import(pathToFileURL(join(romance, "lib/npcTowardPlayer.ts")).href);

test("resolveNpcTowardPlayer_优先_init_与_initRomantic", () => {
  assert.deepEqual(
    mod.resolveNpcTowardPlayer({
      init: 55,
      initRomantic: 60,
      affTo: [{ id: "player", value: 1, romantic: 2 }],
    }),
    { friendship: 55, romantic: 60 },
  );
});

test("resolveNpcTowardPlayer_缺省字段时回落_affTo_player", () => {
  assert.deepEqual(
    mod.resolveNpcTowardPlayer({
      affTo: [{ id: "player", value: 55, romantic: 60 }],
    }),
    { friendship: 55, romantic: 60 },
  );
  assert.deepEqual(
    mod.resolveNpcTowardPlayer({
      affTo: [{ id: "__player__", value: -20, romantic: 10 }],
    }),
    { friendship: -20, romantic: 10 },
  );
});

test("resolveNpcTowardPlayer_无配置时为0_且不读对其他NPC", () => {
  assert.deepEqual(mod.resolveNpcTowardPlayer({}), { friendship: 0, romantic: 0 });
  assert.deepEqual(
    mod.resolveNpcTowardPlayer({
      affTo: [{ id: "other_npc", value: 80, romantic: 90 }],
    }),
    { friendship: 0, romantic: 0 },
  );
});

test("resolveNpcTowardPlayer_钳制区间", () => {
  assert.deepEqual(
    mod.resolveNpcTowardPlayer({ init: 999, initRomantic: -5 }),
    { friendship: 100, romantic: 0 },
  );
  assert.deepEqual(
    mod.resolveNpcTowardPlayer({ affTo: [{ id: "玩家", value: -999, romantic: 200 }] }),
    { friendship: -100, romantic: 100 },
  );
});

test("foldPlayerAffToIntoInit_写入init并剔除player行", () => {
  const folded = mod.foldPlayerAffToIntoInit({
    id: "sugiyama",
    affTo: [
      { id: "player", value: 55, romantic: 60 },
      { id: "other", value: 10 },
    ],
  });
  assert.equal(folded.init, 55);
  assert.equal(folded.initRomantic, 60);
  assert.deepEqual(folded.affTo, [{ id: "other", value: 10 }]);
});

test("foldPlayerAffToIntoInit_已有init时不覆盖只剔行", () => {
  const folded = mod.foldPlayerAffToIntoInit({
    init: 40,
    affTo: [{ id: "player", value: 55, romantic: 60 }],
  });
  assert.equal(folded.init, 40);
  assert.equal(folded.initRomantic, 60);
  assert.equal(folded.affTo, undefined);
});

test("createGame_开局写入友好与爱慕_源码契约", () => {
  const logic = read("Romance/src/game/logic.ts");
  assert.match(logic, /resolveNpcTowardPlayer/);
  assert.match(logic, /initRomantic/);
  assert.match(logic, /romantic: p\.initRomantic/);
  assert.doesNotMatch(
    logic,
    /relations: Object\.fromEntries\(relRoster\(\)\.map\(\(p\) => \[p\.id, \{ mood: RELATIONS\.mood\.init, romantic: 0/,
  );
});

test("编辑器与保存自愈_对主角初值", () => {
  const panel = read("Romance/src/components/ModEditorPanel.tsx");
  assert.match(panel, /对主角的初始情感/);
  assert.match(panel, /aria-label="对主角初始友好"/);
  assert.match(panel, /aria-label="对主角初始爱慕"/);
  assert.match(panel, /foldPlayerAffToIntoInit/);
  assert.match(panel, /initRomantic/);

  const heal = read("Romance/src/lib/modSaveHeal.ts");
  assert.match(heal, /healNpcTowardPlayer/);
  assert.match(heal, /foldPlayerAffToIntoInit/);

  const content = read("Romance/src/worlds/star2005/content.ts");
  assert.match(content, /initRomantic\?:/);
});

test("healNpcTowardPlayer_保存前折叠", async () => {
  const heal = await import(pathToFileURL(join(romance, "lib/modSaveHeal.ts")).href);
  const content = {
    npcs: [
      {
        id: "a",
        name: "杉山春彦",
        affTo: [{ id: "player", value: 55, romantic: 60 }],
      },
      {
        id: "b",
        name: "另一人",
        init: 12,
        affTo: [{ id: "a", value: 3 }],
      },
    ],
  };
  const notes = heal.healNpcTowardPlayer(content);
  assert.ok(notes.some((n) => /初始友好|爱慕/.test(n)));
  assert.equal(content.npcs[0].init, 55);
  assert.equal(content.npcs[0].initRomantic, 60);
  assert.equal(content.npcs[0].affTo, undefined);
  assert.equal(content.npcs[1].init, 12);
  assert.deepEqual(content.npcs[1].affTo, [{ id: "a", value: 3 }]);
});
