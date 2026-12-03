import type { ThemePref } from "./store";
import skinCute from "../assets/skins/cute.jpg";
import skinDream from "../assets/skins/dream.jpg";
import skinPaper from "../assets/skins/paper.jpg";
import skinBloody from "../assets/skins/bloody.jpg";
import ambientCute from "../assets/skins/cute-ambient.jpg";
import ambientDream from "../assets/skins/dream-ambient.jpg";
import ambientPaper from "../assets/skins/paper-ambient.jpg";
import ambientBloody from "../assets/skins/bloody-ambient.jpg";
import decorCute from "../assets/skins/cute-decor.jpg";
import decorDream from "../assets/skins/dream-decor.jpg";
import decorPaper from "../assets/skins/paper-decor.jpg";
import decorBloody from "../assets/skins/bloody-decor.jpg";

/** 功能注释：皮肤选项的 icon 键对应 lib/icons 线性图标，禁止再用装饰字符。 */
export type SkinIconKey = "spark" | "sparkle" | "star" | "scroll";

/** 功能注释：局内可选皮肤 id；旧存档 `glass`（琉璃清光）由 normalizeSkin 迁到 bloody。 */
export type SkinId = NonNullable<ThemePref["skin"]>;

/* 界面风格选项：设置页与模组编辑器共用（4 套；血色为黑红深调，mode 仍固定 light） */
export const SKINS: {
  id: SkinId;
  label: string;
  icon: SkinIconKey;
  desc: string;
  paper: string;
  ink: string;
  accent: string;
}[] = [
  { id: "cute", label: "蜜桃金粉", icon: "sparkle", desc: "玫瑰描金 · 少女甜感", paper: "#fdeef4", ink: "#6b3a52", accent: "#e77aa6" },
  { id: "dream", label: "薰衣星梦", icon: "spark", desc: "薰衣草紫雾 · 柔光圆润", paper: "#f3eefc", ink: "#47376f", accent: "#8b6fe0" },
  { id: "paper", label: "素笺暖阳", icon: "scroll", desc: "暖纸柔光 · 沉浸典雅", paper: "#f6efe4", ink: "#4a3f2f", accent: "#c4895a" },
  { id: "bloody", label: "血色", icon: "star", desc: "墨底绯红 · 暗夜张力", paper: "#1a0e10", ink: "#f3e6e7", accent: "#c41e3a" },
];

/** 功能注释：设置页皮肤卡顶部点缀图；色调跟各皮 paper/accent 对齐。 */
export const SKIN_PREVIEWS: Record<SkinId, string> = {
  cute: skinCute,
  dream: skinDream,
  paper: skinPaper,
  bloody: skinBloody,
};

/** 功能注释：局内 body 氛围底图（柔对比），由 App 写入 --skin-ambient。 */
export const SKIN_AMBIENTS: Record<SkinId, string> = {
  cute: ambientCute,
  dream: ambientDream,
  paper: ambientPaper,
  bloody: ambientBloody,
};

/** 功能注释：局内边角图床装饰；SkinDecorBed 直接引用，App 同步写入 --skin-decor。 */
export const SKIN_DECORS: Record<SkinId, string> = {
  cute: decorCute,
  dream: decorDream,
  paper: decorPaper,
  bloody: decorBloody,
};

export const ACCENTS: { id: ThemePref["accent"]; label: string; bg: string }[] = [
  { id: "fuchsia", label: "璀璨星紫", bg: "bg-purple-600" },
  { id: "plum", label: "玫瑰酒红", bg: "bg-rose-800" },
  { id: "rose", label: "胭脂蜜桃", bg: "bg-rose-500" },
  { id: "gold", label: "琥珀流金", bg: "bg-amber-600" },
  { id: "cyan", label: "赛博海蓝", bg: "bg-sky-600" },
  { id: "jade", label: "唱片墨绿", bg: "bg-emerald-800" },
  { id: "coral", label: "珊瑚朱红", bg: "bg-amber-500" },
  { id: "ink", label: "沉稳黛黑", bg: "bg-slate-700" },
];
/** 功能注释：剧情字体 4 款常用可商用 OFL——文楷 / 典雅宋 / 圆趣 / 仿宋；旧 id 仍由 CSS 识别，本地包见 public/fonts/game */
export const FONTS: { id: NonNullable<ThemePref["font"]>; label: string; family: string; desc: string; sample: string }[] = [
  { id: "song", label: "霞鹜文楷", family: "'LXGW WenKai', 'Noto Serif SC', serif", desc: "开源 OFL · 温暖楷体正文", sample: "楷" },
  { id: "songti", label: "典雅宋体", family: "'Noto Serif SC', 'Source Han Serif SC', serif", desc: "开源 OFL · 书卷印刷宋", sample: "书" },
  { id: "hei", label: "圆润趣味", family: "'ZCOOL KuaiLe', 'PingFang SC', sans-serif", desc: "开源 OFL · 柔和圆体", sample: "圆" },
  { id: "elegant", label: "朱雀仿宋", family: "'Zhuque Fangsong', 'STFangsong', serif", desc: "开源 OFL · 民国活字仿宋", sample: "仿" },
];
export const MODES: { id: ThemePref["mode"]; label: string }[] = [
  { id: "light", label: "浅色" },
];

type SkinThemePreset = Pick<ThemePref, "mode">;

/** 功能注释：皮肤只切 CSS 皮（html.skin-*），不改字体 / 文案相关项；mode 一律 light（血色靠自身 token 做黑红）。 */
export const SKIN_THEME_PRESETS: Record<SkinId, SkinThemePreset> = {
  cute: { mode: "light" },
  dream: { mode: "light" },
  paper: { mode: "light" },
  bloody: { mode: "light" },
};

/** 功能注释：旧琉璃清光 glass → 血色；未知 id → 蜜桃金粉。 */
export function normalizeSkin(id?: string | null): SkinId {
  if (id === "glass") return "bloody";
  if (id === "paper" || id === "bloody" || id === "cute" || id === "dream") return id;
  return "cute";
}

/**
 * 功能注释：仿真手机 `.phone-os` 把 --jade/--paper 等锁成 iOS 色；
 * 工坊壳需要跟设置里的局内皮肤，从 `<html>` 抄当前生效 token（含 accent）盖回子树。
 */
export function phoneStudioSkinVars(): Record<string, string> {
  const keys = ["paper", "paper-2", "ink", "ink-soft", "line", "jade", "jade-deep", "coral", "gold"] as const;
  const out: Record<string, string> = {};
  if (typeof document === "undefined") return out;
  const cs = getComputedStyle(document.documentElement);
  for (const k of keys) {
    const v = cs.getPropertyValue(`--${k}`).trim();
    if (!v) continue;
    out[`--${k}`] = v;
    out[`--color-${k}`] = v;
  }
  return out;
}

/** 功能注释：世界作者只选皮肤时只规范化 skin + 浅色；绝不改玩家字体（进局默认霞鹜文楷由玩家设置管）。 */
export function resolveSkinTheme(
  theme: Partial<Pick<ThemePref, "skin" | "accent" | "font" | "mode">>,
): Partial<Pick<ThemePref, "skin" | "accent" | "mode">> {
  // 功能注释：剥离 font——模组 theme.font 不得在进局时覆盖玩家「剧情字体」
  const { font: _authorFont, ...rest } = theme;
  if (!rest.skin) return rest;
  const skin = normalizeSkin(rest.skin);
  // 功能注释：显式自定义项（作者指定的 mode/accent）始终盖过皮肤默认浅色
  return { ...SKIN_THEME_PRESETS[skin], ...rest, skin };
}
