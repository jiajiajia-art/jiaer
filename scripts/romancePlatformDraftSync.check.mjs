/**
 * Romance 书架草稿：同 draftId 只 PATCH 更新；禁止保存路径再 createRomance。
 */
import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const read = (rel) => readFileSync(join(root, rel), "utf8");

const mod = await import(pathToFileURL(join(root, "Romance/src/lib/platformRomanceDraft.ts")).href);

test("platformRomanceDraft_标题与URL契约", () => {
  assert.equal(mod.resolveRomanceDraftTitle(""), "未命名 Romance 作品");
  assert.equal(mod.resolveRomanceDraftTitle("  星港  "), "星港");
  assert.equal(mod.readRomancePlatformDraftId("?createWorld=1&draftId=abc123"), "abc123");
  assert.equal(mod.readRomancePlatformDraftId("?createWorld=1"), "");
  assert.match(mod.romanceDraftUpdateUrl("fid1", ""), /\/api\/auth\/games\/drafts\/romance\/fid1$/);
  assert.match(mod.romanceDraftContentUrl("fid1", ""), /\/api\/auth\/games\/drafts\/romance\/fid1\/content$/);
});

test("platformRomanceDraft_有draftId即GET_content_历史直链无resume也拉", () => {
  // 功能注释：历史直链常无 resume=1；空壳仍 200 empty → 创作表单，不重生成
  assert.equal(
    mod.shouldFetchRomancePlatformDraftContent({
      platformDraftId: "e2b9914d",
      wantResume: false,
      pendingHeavy: false,
    }),
    true,
  );
  assert.equal(
    mod.shouldFetchRomancePlatformDraftContent({
      platformDraftId: "e2b9914d",
      wantResume: true,
      pendingHeavy: false,
    }),
    true,
  );
  assert.equal(
    mod.shouldFetchRomancePlatformDraftContent({
      platformDraftId: "e2b9914d",
      wantResume: false,
      pendingHeavy: true,
    }),
    true,
  );
  assert.equal(
    mod.shouldFetchRomancePlatformDraftContent({
      platformDraftId: "",
      wantResume: true,
      pendingHeavy: true,
    }),
    false,
  );
});

test("classifyRomanceDraftContentResponse_空壳与已删分流", () => {
  assert.equal(
    mod.classifyRomanceDraftContentResponse(200, { success: true, empty: true, data: null }).status,
    "empty",
  );
  assert.equal(
    mod.classifyRomanceDraftContentResponse(404, { success: false, code: "draft_content_missing" }).status,
    "empty",
  );
  assert.equal(
    mod.classifyRomanceDraftContentResponse(404, { success: false, code: "draft_not_found" }).status,
    "gone",
  );
  assert.equal(
    mod.classifyRomanceDraftContentResponse(410, { success: false, code: "draft_deleted" }).status,
    "gone",
  );
  const ready = mod.classifyRomanceDraftContentResponse(200, {
    success: true,
    data: {
      version: 1,
      mod: { id: "w1", name: "测", version: "0.1.0", author: "", description: "", kind: "world", dependencies: [], content: {} },
      draft: {
        title: "测",
        setting: "设定",
        forbidGen: "",
        aiPolish: true,
        engineId: "balanced",
        contentIds: ["world"],
        editorStepIds: ["world"],
      },
      s1: {},
      updatedAt: 1,
    },
  });
  assert.equal(ready.status, "ready");
});

test("platformRomanceDraft_正文可用性与组装", () => {
  assert.equal(mod.isUsableRomancePlatformDraftContent(null), false);
  assert.equal(mod.isUsableRomancePlatformDraftContent({ mod: { id: "m" } }), false);
  const built = mod.buildRomancePlatformDraftContent({
    mod: { id: "w1", name: "帝王后宫录", version: "0.1.0", author: "", description: "", kind: "world", dependencies: [], content: {} },
    draft: {
      title: "帝王后宫录",
      setting: "宫廷",
      forbidGen: "",
      aiPolish: true,
      engineId: "balanced",
      contentIds: ["world"],
      editorStepIds: ["world"],
    },
  });
  assert.equal(built.version, 1);
  assert.equal(built.mod.name, "帝王后宫录");
  assert.ok(mod.isUsableRomancePlatformDraftContent(built));
});

test("platformCoverUrlForMetaPatch_data封面不进标题PATCH", () => {
  assert.equal(mod.platformCoverUrlForMetaPatch(undefined), undefined);
  assert.equal(mod.platformCoverUrlForMetaPatch(null), null);
  assert.equal(mod.platformCoverUrlForMetaPatch(""), null);
  assert.equal(mod.platformCoverUrlForMetaPatch("data:image/png;base64,AAAA"), undefined);
  assert.equal(mod.platformCoverUrlForMetaPatch("/public/romance/x/cover.webp"), "/public/romance/x/cover.webp");
});

test("commitRomancePlatformDraftWithContent_正文成功即可且跳过data封面PATCH", async () => {
  mod.resetRomancePlatformDraftSyncForTests();
  const calls = [];
  const deps = {
    update: async (fileId, title, coverUrl) => {
      calls.push({ fileId, title, coverUrl });
      return true;
    },
  };
  const origFetch = globalThis.fetch;
  globalThis.fetch = async () =>
    new Response(JSON.stringify({ success: true, data: { fileId: "d1" } }), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  try {
    // 功能注释：无 token 时 put 会失败；这里临时塞 auth-storage
    globalThis.localStorage = {
      getItem: (k) => (k === "auth-storage" ? JSON.stringify({ state: { user: { token: "t" } } }) : null),
      setItem() {},
      removeItem() {},
    };
    const ok = await mod.commitRomancePlatformDraftWithContent(
      "d1",
      {
        title: "合雅居",
        mod: {
          id: "w1",
          name: "合雅居",
          version: "0.1.0",
          kind: "world",
          cover: "data:image/png;base64,iVBOR",
          content: {},
        },
        draft: null,
        s1: {
          title: "合雅居",
          setting: "雨夜",
          forbidGen: "",
          aiPolish: true,
          engineId: "balanced",
          contentIds: ["world"],
          editorStepIds: ["world"],
        },
      },
      deps,
    );
    assert.equal(ok, true);
    assert.equal(calls.length, 1);
    assert.equal(calls[0].title, "合雅居");
    assert.equal(calls[0].coverUrl, undefined);
  } finally {
    globalThis.fetch = origFetch;
    mod.resetRomancePlatformDraftSyncForTests();
  }
});

test("platformRomanceDraft_防抖只更新不create", async () => {
  mod.resetRomancePlatformDraftSyncForTests();
  const calls = [];
  const deps = {
    update: async (fileId, title) => {
      calls.push({ fileId, title });
      return true;
    },
  };
  mod.scheduleRomancePlatformDraftSync("d1", "一", deps, 20);
  mod.scheduleRomancePlatformDraftSync("d1", "二", deps, 20);
  await new Promise((r) => setTimeout(r, 50));
  assert.equal(calls.length, 1);
  assert.deepEqual(calls[0], { fileId: "d1", title: "二" });
  await mod.commitRomancePlatformDraft("d1", "终稿", deps);
  assert.equal(calls.at(-1).title, "终稿");
  mod.resetRomancePlatformDraftSyncForTests();
});

test("WorldGenWizard_保存走平台正文且空壳续写_已删才打不开", () => {
  const wiz = read("Romance/src/components/WorldGenWizard.tsx");
  assert.match(wiz, /commitRomancePlatformDraftWithContent/);
  assert.match(wiz, /loadRomancePlatformDraftContent/);
  assert.match(wiz, /shouldFetchRomancePlatformDraftContent/);
  assert.match(wiz, /scheduleRomancePlatformDraftSync/);
  assert.match(wiz, /readRomancePlatformDraftId/);
  // 功能注释：空壳打开第 1 步；gone/error 才「打不开」
  assert.match(wiz, /remoteLoad\?\.status === "empty"/);
  assert.match(wiz, /已打开创作页继续填写/);
  assert.match(wiz, /打不开这份存档/);
  assert.match(wiz, /resumeLoad/);
  // 功能注释：历史直链有 draftId 也先 loading 探测，禁止闪空创建表单
  assert.match(wiz, /wantsResumeEditor\(\) \|\| !!readRomancePlatformDraftId\(\)/);
  // 功能注释：拿到正文后强制 step 2（不依赖 resume=1）
  assert.match(wiz, /已拿到可用正文/);
  assert.match(wiz, /setStep\(2\)/);
  // 功能注释：顶栏发布始终挂 onPublish；缺 draftId 时用 ensure 兜底，禁止向导里直接写 createRomance
  assert.match(wiz, /onPublish=\{async/);
  assert.match(wiz, /ensureRomancePlatformDraftId/);
  assert.match(wiz, /commitRomancePlatformDraftWithContentResult/);
  assert.doesNotMatch(wiz, /createRomance/);
  assert.doesNotMatch(wiz, /wantResume \|\| !localOk/);
});

test("platformRomanceDraft_ensure无draftId可补建并写回URL", async () => {
  assert.equal(typeof mod.ensureRomancePlatformDraftId, "function");
  assert.equal(typeof mod.writeRomancePlatformDraftId, "function");
  const src = read("Romance/src/lib/platformRomanceDraft.ts");
  assert.match(src, /\/api\/auth\/games\/drafts\/romance/);
  assert.match(src, /history\.replaceState/);
});

test("CreateType_Romance只在入口create一次", () => {
  const tsx = read("src/page/CreateType.tsx");
  assert.match(tsx, /creatorDraftApi\.createRomance\(\)/);
  assert.equal([...tsx.matchAll(/createRomance\(/g)].length, 1);
  assert.match(tsx, /st_draft_appId/);
  assert.match(tsx, /type === 'st' \|\| type === 'avg'/);
});

test("creatorDraftApi_有updateRomance_content与dedupe", () => {
  const api = read("src/api/creator/creatorDraftApi.ts");
  assert.match(api, /updateRomance:/);
  assert.match(api, /getRomanceContent:/);
  assert.match(api, /putRomanceContent:/);
  assert.match(api, /method:\s*['"]patch['"]|api\.patch/);
  assert.match(api, /dedupe:/);
  assert.doesNotMatch(api, /createRomance[\s\S]*createRomance/);
});

test("StGameCreate_复用本机appId禁止反复create-empty", () => {
  const st = read("src/page/StGameCreate.tsx");
  assert.match(st, /ST_DRAFT_APP_KEY|st_draft_appId/);
  assert.match(st, /localStorage\.setItem\(ST_DRAFT_APP_KEY/);
  assert.match(st, /localStorage\.getItem\(ST_DRAFT_APP_KEY\)/);
});
