/**
 * Romance：NPC 对玩家初始友好/爱慕——正式开局须读已发布配置（含旧稿 affTo→player / 线路 hero / 孤儿 id）。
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

test("collectProtagonistAffTargetIds_含线路hero与孤儿affTo", () => {
  const ids = mod.collectProtagonistAffTargetIds({
    paths: [{ hero: "claire-eld" }, { hero: "" }],
    npcs: [
      { id: "sebastian", affTo: [{ id: "claire-eld", value: 40 }, { id: "arthur", value: 1 }] },
      { id: "arthur", affTo: [{ id: "ghost-hero", value: 10 }] },
    ],
  });
  assert.equal(ids.has("player"), true);
  assert.equal(ids.has("claire-eld"), true);
  assert.equal(ids.has("ghost-hero"), true);
  assert.equal(ids.has("arthur"), false);
});

test("resolveNpcTowardPlayer_识别线路hero与孤儿id", () => {
  const ids = mod.collectProtagonistAffTargetIds({
    paths: [{ hero: "claire-eld" }],
    npcs: [{ id: "npc1", affTo: [{ id: "claire-eld", value: 42, romantic: 7 }] }],
  });
  assert.deepEqual(
    mod.resolveNpcTowardPlayer({ affTo: [{ id: "claire-eld", value: 42, romantic: 7 }] }, ids),
    { friendship: 42, romantic: 7 },
  );
});

test("protagonistAffOptionLabel_与改名展示", () => {
  assert.equal(mod.protagonistAffOptionLabel("克莱尔"), "克莱尔（主角）");
  assert.equal(mod.protagonistAffOptionLabel("  "), "主角");
  assert.equal(mod.protagonistAffOptionLabel("主角"), "主角");
  assert.equal(
    mod.resolveProtagonistDisplayName({
      paths: [{ hero: "claire-eld" }],
      npcs: [{ id: "claire-eld", name: "克莱尔·艾尔德" }],
    }),
    "克莱尔·艾尔德",
  );
  assert.equal(
    mod.resolveProtagonistDisplayName({
      paths: [],
      npcs: [],
      creationName: "白川",
    }),
    "白川",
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

test("foldPlayerAffToIntoInit_折叠线路hero行_不覆盖已有init", () => {
  const ids = new Set([...mod.PLAYER_AFF_TARGET_IDS, "claire-eld"]);
  const folded = mod.foldPlayerAffToIntoInit(
    {
      init: 40,
      affTo: [
        { id: "claire-eld", value: 55, romantic: 60 },
        { id: "arthur", value: 3 },
      ],
    },
    ids,
  );
  assert.equal(folded.init, 40);
  assert.equal(folded.initRomantic, 60);
  assert.deepEqual(folded.affTo, [{ id: "arthur", value: 3 }]);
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
  assert.match(logic, /collectProtagonistAffTargetIds/);
  assert.match(logic, /initRomantic/);
  assert.match(logic, /romantic: p\.initRomantic/);
  assert.doesNotMatch(
    logic,
    /relations: Object\.fromEntries\(relRoster\(\)\.map\(\(p\) => \[p\.id, \{ mood: RELATIONS\.mood\.init, romantic: 0/,
  );
});

test("编辑器与保存自愈_对主角初值", () => {
  const panel = read("Romance/src/components/ModEditorPanel.tsx");
  assert.match(panel, /对谁的好感/);
  assert.match(panel, /protagonistAffLabel/);
  assert.match(panel, /CANONICAL_PLAYER_AFF_ID/);
  assert.match(panel, /aria-label="对主角初始友好"/);
  assert.match(panel, /aria-label="对主角初始爱慕"/);
  assert.match(panel, /foldPlayerAffToIntoInit/);
  assert.match(panel, /initRomantic/);
  assert.match(panel, /data-add-aff-to="1"/);
  assert.doesNotMatch(panel, /claire-eld/);

  const heal = read("Romance/src/lib/modSaveHeal.ts");
  assert.match(heal, /healNpcTowardPlayer/);
  assert.match(heal, /collectProtagonistAffTargetIds/);
  assert.match(heal, /foldPlayerAffToIntoInit/);

  const content = read("Romance/src/worlds/star2005/content.ts");
  assert.match(content, /initRomantic\?:/);
});

test("healNpcTowardPlayer_保存前折叠线路hero", async () => {
  const heal = await import(pathToFileURL(join(romance, "lib/modSaveHeal.ts")).href);
  const content = {
    creation: { paths: [{ hero: "claire-eld" }] },
    npcs: [
      {
        id: "a",
        name: "塞巴斯蒂安",
        affTo: [{ id: "claire-eld", value: 55, romantic: 60 }],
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
