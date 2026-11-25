import type { ThemePref } from "./store";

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
/** 功能注释：剧情字体 4 款常用可商用——两款宋（思源 OFL + 系统书宋）+ 黑体 + 站酷小薇 OFL；旧 id 仍可由 CSS 识别 */
export const FONTS: { id: NonNullable<ThemePref["font"]>; label: string; family: string; desc: string; sample: string }[] = [
  { id: "song", label: "思源宋体", family: "'Source Han Serif SC', 'Noto Serif SC', serif", desc: "开源 OFL · 现代印刷宋", sample: "星" },
  { id: "songti", label: "传统书宋", family: "'Songti SC', 'STSong', 'SimSun', serif", desc: "系统书宋 · 报刊小说感", sample: "书" },
  { id: "hei", label: "现代黑体", family: "'PingFang SC', 'Noto Sans SC', sans-serif", desc: "干净利落 · 清晰易读", sample: "曜" },
  { id: "elegant", label: "清瘦雅致", family: "'ZCOOL XiaoWei', serif", desc: "站酷小薇 · 标题宋意", sample: "雅" },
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

/** 功能注释：世界作者只选皮肤时只规范化 skin + 浅色；绝不改玩家字体 / 主色 / 文字设定。 */
export function resolveSkinTheme(
  theme: Partial<Pick<ThemePref, "skin" | "accent" | "font" | "mode">>,
): Partial<Pick<ThemePref, "skin" | "accent" | "font" | "mode">> {
  if (!theme.skin) return theme;
  const skin = normalizeSkin(theme.skin);
  // 功能注释：显式自定义项（含作者指定的 mode/accent/font）始终盖过皮肤默认浅色
  return { ...SKIN_THEME_PRESETS[skin], ...theme, skin };
}
