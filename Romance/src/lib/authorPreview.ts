/**
 * 作者预览：用编辑器当前草稿启动完整游玩流程；独立测试存档，不写正式自动存档 / 排行。
 * 通过事件与 registry 内存叠加层配合；退出后恢复生效模组组合。
 */
import type { Mod } from "../mods/types";
import {
  markAuthorPreviewBooting,
  markAuthorPreviewFailed,
  resetAuthorPreviewBoot,
} from "./authorPreviewBoot.ts";

export const AUTHOR_PREVIEW_GAME_ID = "__author_preview_game__";
export const AUTHOR_PREVIEW_AUTO_SLOT = "__author_preview_autosave__";
export const AUTHOR_PREVIEW_START = "star:author-preview-start";
export const AUTHOR_PREVIEW_END = "star:author-preview-end";
export const AUTHOR_PREVIEW_CLEAR = "star:author-preview-clear-save";
export const AUTHOR_PREVIEW_RESTART = "star:author-preview-restart";
export const AUTHOR_PREVIEW_FATAL = "star:author-preview-fatal";

export type AuthorPreviewSession = {
  mod: Mod;
  warnings: string[];
  scrollY: number;
  startedAt: number;
  onExit?: () => void;
};

let session: AuthorPreviewSession | null = null;
const listeners = new Set<() => void>();

function emit() {
  listeners.forEach((l) => {
    try {
      l();
    } catch {
      /* ignore */
    }
  });
}

export function subscribeAuthorPreview(fn: () => void) {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
}

export function getAuthorPreviewSession() {
  return session;
}

export function isAuthorPreview() {
  return !!session;
}

/** 功能注释：进入预览前记录草稿与滚动；由 GameProvider 切屏并激活 registry 叠加 */
export function requestAuthorPreview(mod: Mod, warnings: string[], scrollY = 0, onExit?: () => void) {
  // 功能注释：先标 booting，避免 PlayScreens 尚未挂上时中间静默空白
  markAuthorPreviewBooting();
  session = {
    mod: structuredClone(mod),
    warnings: [...warnings],
    scrollY,
    startedAt: Date.now(),
    onExit,
  };
  // 功能注释：必须先派 START（同步跑 beginAuthorPreviewMod 把 selection 指到草稿），
  // 再 emit 让 React 挂预览壳；若先 emit，首帧会按默认「娱乐圈本体」解析，偶发预览成游戏本体。
  window.dispatchEvent(
    new CustomEvent(AUTHOR_PREVIEW_START, { detail: session }),
  );
  emit();
}

/** 功能注释：启动失败时清掉预览 session，避免壳上是作品名、建角却落回「本体」 */
export function abortAuthorPreviewSession() {
  session = null;
  resetAuthorPreviewBoot();
  emit();
}

/** 功能注释：启动失败时在预览壳内展示原因；编辑器若仍挂载也可同步收到 */
export function reportAuthorPreviewFatal(errors: string[]) {
  const list = (errors || []).map((e) => String(e || "").trim()).filter(Boolean);
  markAuthorPreviewFailed(list);
  window.dispatchEvent(
    new CustomEvent(AUTHOR_PREVIEW_FATAL, { detail: { errors: list } }),
  );
}

/** 退出预览后，模组管理页可取回草稿并重新打开编辑器（向导路径则靠隐藏挂载恢复） */
let reopenEditorMod: Mod | null = null;

export function takeReopenEditorMod(): Mod | null {
  const m = reopenEditorMod;
  reopenEditorMod = null;
  return m;
}

export function requestAuthorPreviewEnd() {
  const prev = session;
  if (prev?.mod && !prev.onExit) reopenEditorMod = structuredClone(prev.mod);
  session = null;
  resetAuthorPreviewBoot();
  emit();
  window.dispatchEvent(
    new CustomEvent(AUTHOR_PREVIEW_END, { detail: prev }),
  );
  prev?.onExit?.();
  return prev;
}

export function requestAuthorPreviewClearSave() {
  window.dispatchEvent(new CustomEvent(AUTHOR_PREVIEW_CLEAR));
}

export function requestAuthorPreviewRestart() {
  window.dispatchEvent(new CustomEvent(AUTHOR_PREVIEW_RESTART));
}

export type AuthorRequiredField =
  | "name"
  | "scriptTone"
  | "rooms"
  | "startRoom";

export type AuthorRequiredIssue = {
  field: AuthorRequiredField;
  label: string;
  group: "base" | "grow" | "look";
  target: string;
};

const text = (value: unknown) => typeof value === "string" ? value.trim() : "";

/**
 * 功能注释：作者预览与发布共用必填清单。
 * 开局日期 / 开局资金 / 作品封面 / 开场不拦预览：日期与资金由生成世界观写入（资金默认 0），
 * 封面用引擎默认，开场默认不要也不生成。
 * 旧三栏只把「世界观设定」视为系统提示词正文，避免 GM/口吻占位误判成已填写。
 */
export function assessAuthorRequiredFields(mod: Mod): AuthorRequiredIssue[] {
  if (!mod || typeof mod !== "object" || mod.kind === "addon") return [];
  const c = mod.content ?? {};
  const issues: AuthorRequiredIssue[] = [];
  const add = (issue: AuthorRequiredIssue) => issues.push(issue);
  if (!text(mod.name)) add({ field: "name", label: "作品名称", group: "base", target: "author-field-name" });
  const unifiedTone = text(c.prompt?.scriptTone);
  const legacyWorld = text(c.prompt?.worldIntro);
  if (!unifiedTone && !legacyWorld) add({ field: "scriptTone", label: "系统提示词（或世界观设定）", group: "base", target: "author-field-script-tone" });
  const rooms = c.rooms && typeof c.rooms === "object" ? c.rooms : {};
  const roomIds = Object.keys(rooms);
  if (!roomIds.length) add({ field: "rooms", label: "地点（至少一处）", group: "base", target: "author-field-rooms" });
  if (!text(c.startRoom) || !(c.startRoom! in rooms)) {
    add({ field: "startRoom", label: "开局地点（勾选「设为开局地点」）", group: "base", target: "author-field-start-room" });
  }
  return issues;
}

/** 功能注释：底层启动错误仍走 fatal；作者必填项由编辑器共用弹窗在启动前一次性阻断。 */
export function assessAuthorPreview(mod: Mod): { fatal: string[]; warnings: string[] } {
  const fatal: string[] = [];
  const warnings: string[] = [];
  if (!mod || typeof mod !== "object") {
    fatal.push("模组数据无效");
    return { fatal, warnings };
  }
  if (!String(mod.id || "").trim()) fatal.push("缺少模组 id");
  // 功能注释：人物、属性、主线、玩法、皮肤、音乐等都不是作者测试/发布门槛，不产生软警告。
  return { fatal, warnings };
}

/** 功能注释：预览壳横幅用——把必填缺口写成短句，生成失败漏项时也不会静默空屏。 */
export function authorPreviewMissingLabels(mod: Mod): string[] {
  return assessAuthorRequiredFields(mod).map((issue) => issue.label);
}
