/**
 * 功能注释：玩家 / 审核预览 / 作者测玩读 Romance 内容。
 * - play=1（无 testMode）：已上架发布镜像（非作者 live 草稿）
 * - play=1&testMode=creator：作者测玩（送审快照 / 发布镜像 / 草稿，需登录）
 * - reviewPreview=1：运营待审快照（需审核员 token）
 */
import { resolveFunloomApiBase, readFunloomAuthToken } from "./platformAvatarLibrary.ts";

export type RomancePlayMode = "play" | "reviewPreview" | null;

/** 功能注释：从 URL 解析玩家进局 / 审核预览参数 */
export function resolveRomancePlayMode(
  search = typeof location !== "undefined" ? location.search : "",
): { mode: RomancePlayMode; fileId: string } {
  const q = new URLSearchParams(search);
  const fileId = String(q.get("fileId") || "").trim();
  if (!fileId) return { mode: null, fileId: "" };
  if (q.get("reviewPreview") === "1") return { mode: "reviewPreview", fileId };
  if (q.get("play") === "1") return { mode: "play", fileId };
  return { mode: null, fileId };
}

function publishedContentUrl(fileId: string, apiBase: string): string {
  const base = String(apiBase || "").replace(/\/$/, "");
  return `${base}/api/games/romance/${encodeURIComponent(fileId)}/published-content`;
}

function creatorTestContentUrl(fileId: string, apiBase: string): string {
  const base = String(apiBase || "").replace(/\/$/, "");
  return `${base}/api/auth/games/romance/${encodeURIComponent(fileId)}/creator-test-content`;
}

function reviewContentUrl(fileId: string, apiBase: string): string {
  const base = String(apiBase || "").replace(/\/$/, "");
  return `${base}/api/admin/moderation/publish-queue/${encodeURIComponent(fileId)}/romance-content`;
}

export type RomancePlayContentResult =
  | { ok: true; content: unknown; source?: string }
  | { ok: false; error: string; needLogin?: boolean };

/** 功能注释：拉取已发布包；未上架或无镜像时失败，禁止回落到作者草稿 */
export async function fetchRomancePublishedContent(
  fileId: string,
  apiBase = resolveFunloomApiBase(),
): Promise<RomancePlayContentResult> {
  const id = String(fileId || "").trim();
  if (!id) return { ok: false, error: "缺少作品 id" };
  try {
    const res = await fetch(publishedContentUrl(id, apiBase), {
      method: "GET",
      headers: { Accept: "application/json" },
    });
    const json = (await res.json().catch(() => ({}))) as {
      success?: boolean;
      message?: string;
      data?: { content?: unknown };
    };
    if (!res.ok || !json.success) {
      return { ok: false, error: json.message || `加载发布内容失败（${res.status}）` };
    }
    return { ok: true, content: json.data?.content ?? null, source: "published" };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "网络错误" };
  }
}

/**
 * 功能注释：作者测玩拉正文（审核中=送审快照；在架=发布镜像；草稿=live）。
 * 需登录；非作者 403。不改作品审核状态。
 */
export async function fetchRomanceCreatorTestContent(
  fileId: string,
  apiBase = resolveFunloomApiBase(),
): Promise<RomancePlayContentResult> {
  const id = String(fileId || "").trim();
  if (!id) return { ok: false, error: "缺少作品 id" };
  const token = readFunloomAuthToken();
  if (!token) return { ok: false, error: "请先登录后再测玩", needLogin: true };
  try {
    const res = await fetch(creatorTestContentUrl(id, apiBase), {
      method: "GET",
      headers: {
        Accept: "application/json",
        Authorization: `Bearer ${token}`,
      },
    });
    const json = (await res.json().catch(() => ({}))) as {
      success?: boolean;
      message?: string;
      data?: { content?: unknown; source?: string };
    };
    if (!res.ok || !json.success) {
      return { ok: false, error: json.message || `加载测玩内容失败（${res.status}）`, needLogin: res.status === 401 };
    }
    return {
      ok: true,
      content: json.data?.content ?? null,
      source: String(json.data?.source || "").trim() || undefined,
    };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "网络错误" };
  }
}

/** 功能注释：审核员只读待审快照；无 token 明确提示登录 */
export async function fetchRomancePendingReviewContent(
  fileId: string,
  apiBase = resolveFunloomApiBase(),
): Promise<RomancePlayContentResult> {
  const id = String(fileId || "").trim();
  if (!id) return { ok: false, error: "缺少作品 id" };
  const token = readFunloomAuthToken();
  if (!token) return { ok: false, error: "请先登录运营账号", needLogin: true };
  try {
    const res = await fetch(reviewContentUrl(id, apiBase), {
      method: "GET",
      headers: {
        Accept: "application/json",
        Authorization: `Bearer ${token}`,
      },
    });
    const json = (await res.json().catch(() => ({}))) as {
      success?: boolean;
      message?: string;
      data?: { content?: unknown };
    };
    if (!res.ok || !json.success) {
      return { ok: false, error: json.message || `拉取待审正文失败（${res.status}）` };
    }
    return { ok: true, content: json.data?.content ?? null, source: "pending_review" };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "网络错误" };
  }
}
