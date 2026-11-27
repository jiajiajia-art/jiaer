/**
 * 功能注释：读取「当前世界题材」的唯一入口。
 * 题材来源是世界 Mod 清单上的可选字段（themeTagIds / themeTagId / themeLabel / themeCode / commsSkin），
 * 由宿主或发布流程写入；编辑器的安装提示（C0.2）与局内通讯换皮（P4.1）共用，避免各读一遍。
 * 平台题材最多 2 个；themeTagId / themeLabel / themeCode 始终对应主题材（列表第一项），供玩法适用与通讯换皮。
 */
import { resolveCommsBrand, type CommsBrand } from "./commsSkin.ts";

/** 功能注释：作品题材最多可选个数（与平台发布门禁、其它创作流一致） */
export const WORLD_THEME_TAG_MAX = 2;

export type WorldThemeHint = {
  /** 已选平台题材 id，最多 2 个；空数组表示未选 */
  themeTagIds: number[];
  /** 主题材 id = themeTagIds[0]，兼容旧读法 */
  themeTagId: number | null;
  themeLabel: string;
  themeCode: string;
  commsSkin: string;
};

type ThemeCarrier = {
  kind?: string;
  name?: string;
  themeTagIds?: number[] | null;
  themeTagId?: number | null;
  themeLabel?: string;
  themeCode?: string;
  commsSkin?: string;
} | null | undefined;

const str = (v: unknown) => (typeof v === "string" ? v.trim() : "");

/** 功能注释：把任意题材 id 列表收成最多 WORLD_THEME_TAG_MAX 个正整数，去重保序。 */
export function normalizeWorldThemeTagIds(raw: unknown): number[] {
  if (!Array.isArray(raw)) return [];
  const out: number[] = [];
  const seen = new Set<number>();
  for (const item of raw) {
    const n = Number(item);
    if (!Number.isFinite(n) || n <= 0 || seen.has(n)) continue;
    seen.add(n);
    out.push(n);
    if (out.length >= WORLD_THEME_TAG_MAX) break;
  }
  return out;
}

/**
 * 功能注释：从 Mod 清单（单个或合并链 world→addons）读题材；链上后者覆盖前者的非空字段。
 * 不用 name 猜题材：名字里带「古代」不等于题材，只有显式字段才算（通讯换皮另有 name 兜底）。
 * 优先 themeTagIds；旧稿只有 themeTagId 时升成单元素列表。
 */
export function readWorldThemeHint(source: ThemeCarrier | ThemeCarrier[]): WorldThemeHint {
  const list = Array.isArray(source) ? source : [source];
  const out: WorldThemeHint = { themeTagIds: [], themeTagId: null, themeLabel: "", themeCode: "", commsSkin: "" };
  for (const m of list) {
    if (!m) continue;
    const fromIds = normalizeWorldThemeTagIds(m.themeTagIds);
    if (fromIds.length) {
      out.themeTagIds = fromIds;
    } else if (typeof m.themeTagId === "number" && Number.isFinite(m.themeTagId) && m.themeTagId > 0) {
      out.themeTagIds = [m.themeTagId];
    }
    if (str(m.themeLabel)) out.themeLabel = str(m.themeLabel);
    if (str(m.themeCode)) out.themeCode = str(m.themeCode);
    if (str(m.commsSkin)) out.commsSkin = str(m.commsSkin);
  }
  out.themeTagId = out.themeTagIds[0] ?? null;
  return out;
}

/**
 * 功能注释：局内通讯品牌（绿信 / 传讯）。
 * 优先显式 commsSkin，其次题材 code / 名称；都没有时用世界 Mod 名兜底（旧作品没写题材字段时仍能识别「古代 / 仙侠」世界）。
 */
export function resolveWorldCommsBrand(chain: ThemeCarrier[] | null | undefined): CommsBrand {
  const hint = readWorldThemeHint(chain ?? []);
  const worldName = (chain ?? []).find((m) => m?.kind === "world")?.name ?? "";
  return resolveCommsBrand({
    override: hint.commsSkin,
    themeCode: hint.themeCode,
    themeLabel: hint.themeLabel || (hint.themeCode ? "" : str(worldName)),
  });
}

/** 功能注释：平台作品详情上的题材（theme_tag_ids / theme_tag_names，可选 codes）；用于补进 Mod 清单。 */
export type PlatformThemeInput = {
  themeTagIds?: readonly number[] | null;
  themeTagNames?: readonly string[] | null;
  themeTagCodes?: readonly string[] | null;
};

/**
 * 功能注释：把平台作品题材合并进世界 Mod 清单——只补缺，不覆盖创作者已写的题材。
 * 取平台最多 2 个题材；主题材写入 themeTagId / themeLabel / themeCode。平台无题材或清单已齐全时原样返回同一引用。
 */
export function applyPlatformThemeToMod<T extends NonNullable<ThemeCarrier>>(mod: T, platform: PlatformThemeInput | null | undefined): T {
  if (!mod || !platform) return mod;
  const ids = normalizeWorldThemeTagIds(platform.themeTagIds);
  const names = (platform.themeTagNames ?? []).map((s) => str(s));
  const codes = (platform.themeTagCodes ?? []).map((s) => str(s));
  if (!ids.length && !names.some(Boolean)) return mod;
  const existing = readWorldThemeHint(mod);
  const patch: Partial<WorldThemeFieldsPatch> = {};
  if (!existing.themeTagIds.length && ids.length) patch.themeTagIds = ids;
  if (!str(mod.themeLabel) && names[0]) patch.themeLabel = names[0];
  if (!str(mod.themeCode) && codes[0]) patch.themeCode = codes[0];
  return Object.keys(patch).length ? patchWorldTheme(mod, patch) : mod;
}

/** 功能注释：编辑器可写的题材字段（commsSkin 为空 = 自动按题材判断）。 */
export type WorldThemeFieldsPatch = {
  themeTagIds: number[] | null | undefined;
  themeTagId: number | null | undefined;
  themeLabel: string | undefined;
  themeCode: string | undefined;
  commsSkin: string | undefined;
};

/** 功能注释：通讯皮肤下拉可选值；其它值一律当「自动」。 */
export const COMMS_SKIN_OPTIONS = [
  { value: "", label: "自动（按题材）" },
  { value: "modern", label: "现代绿信" },
  { value: "letter", label: "古代传讯" },
] as const;

/**
 * 功能注释：编辑器写题材字段的唯一入口——空串 / 非法值落成 undefined（清单里不留空字段，旧作保存不产生噪音）；
 * commsSkin 只接受 modern | letter；themeTagIds 最多 WORLD_THEME_TAG_MAX 个正整数；
 * 写入 themeTagIds 时同步主题材 themeTagId（第一项）；单独写 themeTagId 时也同步成单元素 themeTagIds。
 */
export function patchWorldTheme<T extends NonNullable<ThemeCarrier>>(mod: T, patch: Partial<WorldThemeFieldsPatch>): T {
  const next: T = { ...mod };
  if ("themeLabel" in patch) next.themeLabel = str(patch.themeLabel) || undefined;
  if ("themeCode" in patch) next.themeCode = str(patch.themeCode) || undefined;
  if ("commsSkin" in patch) {
    const v = str(patch.commsSkin).toLowerCase();
    next.commsSkin = v === "modern" || v === "letter" ? v : undefined;
  }
  if ("themeTagIds" in patch) {
    const ids = normalizeWorldThemeTagIds(patch.themeTagIds);
    next.themeTagIds = ids.length ? ids : undefined;
    next.themeTagId = ids[0];
  } else if ("themeTagId" in patch) {
    const n = patch.themeTagId;
    const id = typeof n === "number" && Number.isFinite(n) && n > 0 ? n : undefined;
    next.themeTagId = id;
    next.themeTagIds = id != null ? [id] : undefined;
  }
  return next;
}
