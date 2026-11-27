/**
 * 开局配偶绑定：建角 creation.startSpouse / OptFx.spouse / PathNpc.bond
 * 须有类型字段、编辑器入口，以及开局 applyStartBonds 调用。
 */
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const read = (rel) => fs.readFileSync(path.join(root, rel), "utf8");

const data = read("Romance/src/game/data.ts");
assert.match(data, /startSpouse\?: string/);
assert.match(data, /startDating\?: string/);
assert.match(data, /spouse\?: string/);
assert.match(data, /dating\?: string/);
assert.match(data, /bond\?: "dating" \| "spouse"/);

const bonds = read("Romance/src/game/startBonds.ts");
assert.match(bonds, /export function applyStartBonds/);
assert.match(bonds, /sim\.spouses/);
assert.match(bonds, /withPartner/);

const ctx = read("Romance/src/store/GameContext.tsx");
assert.match(ctx, /applyStartBonds/);
assert.match(ctx, /cc\.startSpouse/);
assert.match(ctx, /n\.bond === "spouse"/);

const editor = read("Romance/src/components/ModCreationFieldsEditor.tsx");
assert.match(editor, /row\("startSpouse"/);
assert.match(editor, /开局配偶/);
assert.match(editor, /commit\(\{ startSpouse:/);
assert.match(editor, /fx\.spouse/);

const paths = read("Romance/src/components/ModPathsEditor.tsx");
assert.match(paths, /开局配偶/);
assert.match(paths, /bond:/);

const create = read("Romance/src/components/CharacterCreate.tsx");
assert.match(create, /cc\.startSpouse/);
assert.match(create, /结为夫妻/);

const wedding = read("Romance/src/components/Wedding.tsx");
assert.match(wedding, /s\.spouses\?\.includes\(pid\)/);
assert.match(wedding, /已结为夫妻/);

console.log("romanceStartSpouseBond.check: ok");