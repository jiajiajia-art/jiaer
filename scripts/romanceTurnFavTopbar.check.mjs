/**
 * 正文回合「收藏」进剧情志 + 小说顶栏加高。
 */
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const read = (rel) => fs.readFileSync(path.join(root, rel), "utf8");

const story = read("Romance/src/components/StoryTab.tsx");
assert.match(story, /favStoryTurn/);
assert.match(story, /已收藏到剧情志/);
assert.match(story, /gameToast/);
assert.match(story, /faved \? "已收藏" : "收藏"/);

const gameToast = read("Romance/src/lib/gameToast.tsx");
assert.match(gameToast, /romance-game-toast/);
assert.match(gameToast, /IconStar/);

const css = read("Romance/src/index.css");
assert.match(css, /\.romance-game-toast/);
assert.match(css, /html\[data-romance\] \.funloom-toast/);

const ctx = read("Romance/src/store/gameCtx.ts");
assert.match(ctx, /favStoryTurn: \(turnId: string\) => boolean/);

const provider = read("Romance/src/store/GameContext.tsx");
assert.match(provider, /const favStoryTurn = useCallback/);
assert.match(provider, /srcId = `story:\$\{turnId\}`/);
assert.match(provider, /fav: true/);

const top = read("Romance/src/components/TopbarView.tsx");
assert.match(top, /py-3\.5/);
assert.match(top, /Math\.min\(Math\.max\(ava, 44\), 50\)/);
assert.match(top, /novel-topbar flex w-full flex-col gap-2\.5/);

console.log("romanceTurnFavTopbar.check: ok");