/**
 * 功能注释：玩家 play=1 / 审核 reviewPreview=1 / 作者 testMode=creator 进局引导。
 * play=1：正式局（requestPlatformPlay，无 STUDIO 壳，用 fileId 正式存档）。
 * play=1&testMode=creator：作者测玩（送审版/发布版，独立测试存档命名空间）。
 * reviewPreview=1：仍走作者预览隔离运行时（不写公开档）。
 * continue=1：加载文案用「正在加载游玩进度…」，失败提供重试。
 */
import { useEffect, useState, type ReactNode } from "react";
import { requestAuthorPreview, reportAuthorPreviewFatal } from "../lib/authorPreview";
import { requestPlatformPlay } from "../lib/platformPlay";
import type { Mod } from "../mods/types";
import {
  fetchRomanceCreatorTestContent,
  fetchRomancePendingReviewContent,
  fetchRomancePublishedContent,
  resolveRomancePlayMode,
  type RomancePlayMode,
} from "../lib/platformRomancePlay";
import {
  isRomanceCreatorTestEntry,
  resolveRomancePlayStorageGameId,
} from "../lib/romancePlayBillingEntry";
import { parseRomancePlayIntent } from "../lib/romanceDetailPlay";
import { applyPlatformThemeToMod, readWorldThemeHint } from "../lib/worldTheme";
import { fetchPlatformGameTheme } from "../lib/platformThemeTags";
import { setStorageGameFileId } from "../lib/storage";

/** 功能注释：待审快照可能是 {mod} / {draft} / 裸模组；统一收成可挂载的 Mod */
function asMod(content: unknown): Mod | null {
  if (!content || typeof content !== "object") return null;
  const root = content as Record<string, unknown>;
  const cand =
    root.mod && typeof root.mod === "object"
      ? root.mod
      : root.draft && typeof root.draft === "object"
        ? root.draft
        : root;
  const mod = cand as Mod;
  if (!mod || typeof mod !== "object") return null;
  const id = String((mod as { id?: unknown }).id ?? "").trim();
  const name = String((mod as { name?: unknown }).name ?? "").trim();
  if (!id && !name) return null;
  // 功能注释：缺 id 时用 name 兜底，避免 beginAuthorPreviewMod 因空 id 挂不上草稿
  if (!id && name) return { ...mod, id: `review-${name}` };
  return mod;
}

function returnToPublishQueue() {
  const base = window.location.pathname.replace(/\/romance(?:\/.*)?$/, "");
  window.location.replace(`${base}/operator/publish-queue`);
}

export default function PlayerPlayBootstrap({
  mode,
  fileId,
  children,
}: {
  mode: Exclude<RomancePlayMode, null>;
  fileId: string;
  children: ReactNode;
}) {
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  /** 功能注释：点重试时递增，强制 effect 重新拉包 */
  const [retryKey, setRetryKey] = useState(0);
  const playIntent = parseRomancePlayIntent();
  const creatorTest = mode === "play" && isRomanceCreatorTestEntry();
  const continueBoot = mode === "play" && playIntent === "continue";

  useEffect(() => {
    let cancelled = false;
    // 功能注释：进局先绑定存档命名空间；测玩用独立后缀，避免覆盖玩家正式档
    setStorageGameFileId(resolveRomancePlayStorageGameId(fileId));
    void (async () => {
      setLoading(true);
      setError(null);
      const result =
        mode === "reviewPreview"
          ? await fetchRomancePendingReviewContent(fileId)
          : creatorTest
            ? await fetchRomanceCreatorTestContent(fileId)
            : await fetchRomancePublishedContent(fileId);
      if (cancelled) return;
      if (!result.ok) {
        setError(result.error);
        setLoading(false);
        reportAuthorPreviewFatal([result.error]);
        return;
      }
      const mod = asMod(result.content);
      if (!mod) {
        const msg = "内容包缺少可用模组字段";
        setError(msg);
        setLoading(false);
        reportAuthorPreviewFatal([msg]);
        return;
      }
      // 功能注释：清单没写题材时，用平台作品题材补上（通讯换皮 / 玩法适用题材）；只补缺，失败不阻断进局
      let playMod = mod;
      const hint = readWorldThemeHint(mod);
      if (!hint.themeTagIds.length || !hint.themeLabel) {
        const theme = await fetchPlatformGameTheme(fileId);
        if (cancelled) return;
        playMod = applyPlatformThemeToMod(mod, theme);
      }
      if (mode === "reviewPreview") {
        // 功能注释：审核预览继续隔离测试存档，不写玩家公开进度
        requestAuthorPreview(playMod, [], 0, returnToPublishQueue);
      } else {
        // 功能注释：正式游玩与作者测玩均禁止挂 STUDIO PREVIEW；测玩存档已用独立命名空间
        const boot = requestPlatformPlay(playMod);
        if (!boot.ok) {
          const msg = boot.errors.join("；") || "无法启动正式游玩";
          setError(msg);
          setLoading(false);
          reportAuthorPreviewFatal([msg]);
          return;
        }
      }
      setLoading(false);
    })();
    return () => {
      cancelled = true;
    };
  }, [mode, fileId, retryKey, creatorTest]);

  if (error) {
    return (
      <div className="flex min-h-[50vh] flex-col items-center justify-center gap-3 px-6 text-center" role="alert">
        <h2 className="text-lg font-bold text-ink">
          {mode === "reviewPreview"
            ? "无法打开审核预览"
            : continueBoot
              ? "加载游玩进度失败"
              : creatorTest
                ? "无法开始测试游玩"
                : "无法开始体验"}
        </h2>
        <p className="max-w-md text-sm text-ink-soft">{error}</p>
        <div className="flex flex-wrap items-center justify-center gap-2">
          <button
            type="button"
            className="ui-btn ui-btn-primary"
            onClick={() => setRetryKey((k) => k + 1)}
          >
            重试
          </button>
          {mode === "reviewPreview" && (
            <button type="button" className="ui-btn" onClick={returnToPublishQueue}>返回审核列表</button>
          )}
        </div>
      </div>
    );
  }
  if (loading) {
    return (
      <div className="flex min-h-[50vh] items-center justify-center text-sm text-ink-soft" role="status">
        {mode === "reviewPreview"
          ? "正在加载待审快照…"
          : continueBoot
            ? "正在加载游玩进度…"
            : creatorTest
              ? "正在加载测玩内容…"
              : "正在加载已发布内容…"}
      </div>
    );
  }
  return mode === "play" ? <>{children}</> : null;
}

/** 功能注释：供 App 判断是否挂载进局引导 */
export function readPlayerPlayBoot(search = typeof location !== "undefined" ? location.search : "") {
  return resolveRomancePlayMode(search);
}
