/** 功能注释：底栏 Tab 统一用内置 SVG；页面可写 tabIcon 键名，未写时按 tab 文案猜一个 */
import type { ReactNode } from "react";
import {
  IconBook,
  IconCalendar,
  IconChart,
  IconClock,
  IconComment,
  IconCompass,
  IconEdit,
  IconEnvelope,
  IconFire,
  IconFolder,
  IconGear,
  IconGrid,
  IconHeart,
  IconHome,
  IconList,
  IconMusic,
  IconPhone,
  IconPin,
  IconSearch,
  IconShop,
  IconStar,
  IconUser,
  IconVideo,
  IconWallet,
} from "./icons";

export const KK_TAB_ICON_KEYS = [
  "home",
  "hot",
  "me",
  "settings",
  "list",
  "chat",
  "mail",
  "book",
  "calendar",
  "clock",
  "wallet",
  "shop",
  "search",
  "video",
  "music",
  "chart",
  "grid",
  "compass",
  "heart",
  "star",
  "folder",
  "edit",
  "pin",
  "phone",
] as const;

export type KkTabIconKey = (typeof KK_TAB_ICON_KEYS)[number];

const KEY_SET = new Set<string>(KK_TAB_ICON_KEYS);

function glyph(key: KkTabIconKey, size = 20): ReactNode {
  switch (key) {
    case "home": return <IconHome size={size} />;
    case "hot": return <IconFire size={size} />;
    case "me": return <IconUser size={size} />;
    case "settings": return <IconGear size={size} />;
    case "list": return <IconList size={size} />;
    case "chat": return <IconComment size={size} />;
    case "mail": return <IconEnvelope size={size} />;
    case "book": return <IconBook size={size} />;
    case "calendar": return <IconCalendar size={size} />;
    case "clock": return <IconClock size={size} />;
    case "wallet": return <IconWallet size={size} />;
    case "shop": return <IconShop size={size} />;
    case "search": return <IconSearch size={size} />;
    case "video": return <IconVideo size={size} />;
    case "music": return <IconMusic size={size} />;
    case "chart": return <IconChart size={size} />;
    case "grid": return <IconGrid size={size} />;
    case "compass": return <IconCompass size={size} />;
    case "heart": return <IconHeart size={size} />;
    case "star": return <IconStar size={size} />;
    case "folder": return <IconFolder size={size} />;
    case "edit": return <IconEdit size={size} />;
    case "pin": return <IconPin size={size} />;
    case "phone": return <IconPhone size={size} />;
    default: return <IconGrid size={size} />;
  }
}

/** 功能注释：从底栏短名猜图标；旧草稿没写 tabIcon 也能有 SVG */
export function guessKkTabIconKey(label?: string): KkTabIconKey {
  const s = String(label || "").trim().toLowerCase();
  if (!s) return "grid";
  if (/首页|主页|主屏|home|大厅/.test(s)) return "home";
  if (/热|发现|推荐|explore|hot/.test(s)) return "hot";
  if (/我的|我|个人|账号|mine|me|profile/.test(s)) return "me";
  if (/设置|更多|settings|gear/.test(s)) return "settings";
  if (/消息|聊天|留言|私信|chat|msg/.test(s)) return "chat";
  if (/邮件|信箱|inbox|mail/.test(s)) return "mail";
  if (/课|日程|日历|签到|点名|calendar|course/.test(s)) return "calendar";
  if (/时钟|闹钟|时间|clock/.test(s)) return "clock";
  if (/书|阅读|书城|书架|book|read/.test(s)) return "book";
  if (/账|钱包|资产|余额|wallet|money|记/.test(s)) return "wallet";
  if (/店|商城|购物|shop|store/.test(s)) return "shop";
  if (/搜|search/.test(s)) return "search";
  if (/视频|短视频|video/.test(s)) return "video";
  if (/音乐|电台|music/.test(s)) return "music";
  if (/统计|数据|报表|chart|stats/.test(s)) return "chart";
  if (/列表|目录|清单|list/.test(s)) return "list";
  if (/地图|附近|compass|map/.test(s)) return "compass";
  if (/收藏|喜欢|heart|like/.test(s)) return "heart";
  if (/星|评分|star/.test(s)) return "star";
  if (/文件|资料|folder/.test(s)) return "folder";
  if (/写|编辑|发布|edit|post/.test(s)) return "edit";
  if (/地点|定位|pin/.test(s)) return "pin";
  if (/电话|通话|拨号|联系人|phone|call|contact/.test(s)) return "phone";
  if (/应用|全部|grid|apps/.test(s)) return "grid";
  return "grid";
}

export function resolveKkTabIcon(tabIcon?: string, tabLabel?: string, size = 20): ReactNode {
  const raw = String(tabIcon || "").trim().toLowerCase();
  const key = (KEY_SET.has(raw) ? raw : guessKkTabIconKey(tabLabel)) as KkTabIconKey;
  return glyph(key, size);
}

/** 功能注释：给模型看的合法 tabIcon 枚举（短名） */
export function kkTabIconPromptHint(): string {
  return KK_TAB_ICON_KEYS.join("|");
}
