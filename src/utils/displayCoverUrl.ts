import { portraitCoverUrl } from './gameCovers.ts';

/**
 * 游戏封面展示路径：原图 cover → display-cover webp（与后端列表推导规则一致）
 */

/** 去掉 query/hash，避免路径匹配失败 */
const pathOnly = (url: string): string => url.split(/[?#]/, 1)[0] || '';

/**
 * 功能注释：列表/卡片禁止直接请求 PNG——素材库与封面路径统一改写为同名 webp。
 * 服务端会懒转或已批处理落盘；前端不再发起 .png 请求。
 */
export const preferWebpImageUrl = (imageUrl: string | null | undefined): string => {
  const only = pathOnly(typeof imageUrl === 'string' ? imageUrl.trim() : '');
  if (!only) return '';
  if (/\.webp$/i.test(only)) return only;
  if (
    /\/(?:cover|display-cover|portrait-cover)\//i.test(only)
    || /\/location-asset-library\//i.test(only)
    || /\/location-library\//i.test(only)
  ) {
    return only.replace(/\.(png|jpe?g)$/i, '.webp');
  }
  return only;
};

/** 原图 …/cover/xxx → 展示图 …/display-cover/cover.webp */
export const toDisplayCoverUrl = (coverUrl: string | null | undefined): string => {
  const raw = typeof coverUrl === 'string' ? coverUrl.trim() : '';
  if (!raw) return '';
  // 去掉 query/hash，避免 …/cover/cover.png?t=1 匹配失败
  const only = pathOnly(raw);
  if (!only) return '';
  if (/\/cover\/[^/]+$/i.test(only)) {
    return only.replace(/\/cover\/[^/]+$/i, '/display-cover/cover.webp');
  }
  // 功能注释：非标准 cover 路径（如 location-asset-library/*.png）也改写 webp，避免列表拉 2MB PNG
  return preferWebpImageUrl(only);
};

/**
 * 功能注释：首页轮播图展示路径——游戏 cover 走 display-cover；管理端 uploads 的 png/jpg 改同名 webp。
 * 与后端 adapters/image/homeBannerDisplayUrl.js 规则对齐。
 */
export const toHomeBannerDisplayUrl = (imageUrl: string | null | undefined): string => {
  const only = pathOnly(typeof imageUrl === 'string' ? imageUrl.trim() : '');
  if (!only) return '';
  if (/\/cover\/[^/]+$/i.test(only)) {
    return only.replace(/\/cover\/[^/]+$/i, '/display-cover/cover.webp');
  }
  if (/uploads\/admin\/banners\//i.test(only) && /\.(png|jpe?g)$/i.test(only)) {
    return only.replace(/\.(png|jpe?g)$/i, '.webp');
  }
  return only;
};

/**
 * 详情/列表展示封面：优先 display_cover_url，否则用 cover_url。
 * 无论来源，一律再跑 toDisplayCoverUrl，避免预览态误把原图路径塞进 display_cover_url 后仍请求 cover.png。
 */
export const resolveGameCoverUrl = (
  game: {
    display_cover_url?: string | null;
    displayCoverUrl?: string | null;
    cover_url?: string | null;
    coverUrl?: string | null;
  } | null | undefined,
): string => {
  const display =
    (typeof game?.display_cover_url === 'string' ? game.display_cover_url.trim() : '')
    || (typeof game?.displayCoverUrl === 'string' ? game.displayCoverUrl.trim() : '');
  const cover =
    (typeof game?.cover_url === 'string' ? game.cover_url.trim() : '')
    || (typeof game?.coverUrl === 'string' ? game.coverUrl.trim() : '');
  const preferred = display || cover;
  if (!preferred) return '';
  return toDisplayCoverUrl(preferred);
};

/**
 * 功能注释：原图 cover 路径（不做 display-cover 改写），供 display-cover 404 时回退。
 */
export const resolveOriginalCoverUrl = (
  game: { cover_url?: string | null } | null | undefined,
): string => {
  const cover = typeof game?.cover_url === 'string' ? game.cover_url.trim() : '';
  return cover ? pathOnly(cover) : '';
};

/**
 * 功能注释：display-cover 加载失败时回退到 cover 的 webp 路径；禁止回退到 PNG 原图。
 */
export const coverUrlAfterDisplayCoverError = (
  failedUrl: string | null | undefined,
  coverUrl: string | null | undefined,
): string => {
  const failed = typeof failedUrl === 'string' ? pathOnly(failedUrl.trim()) : '';
  const original = typeof coverUrl === 'string' ? pathOnly(coverUrl.trim()) : '';
  if (!original) return '';
  if (!failed || !/\/display-cover\//i.test(failed)) return '';
  const webpOriginal = preferWebpImageUrl(original);
  if (!webpOriginal || webpOriginal === failed) return '';
  // 功能注释：仍是 png/jpg 则不回退，避免页面再次请求数 MB 原图
  if (/\.(png|jpe?g)$/i.test(webpOriginal)) return '';
  return webpOriginal;
};

/**
 * 功能注释：首页/列表 3:4 卡片优先竖版封面；不得把 portrait-cover 再改写成 display-cover。
 */
export const resolveGameListCoverUrl = (
  game: {
    portrait_cover_url?: string | null;
    portraitCoverUrl?: string | null;
    display_cover_url?: string | null;
    displayCoverUrl?: string | null;
    cover_url?: string | null;
    coverUrl?: string | null;
  } | null | undefined,
): string => {
  const portrait = portraitCoverUrl(game);
  if (portrait) return preferWebpImageUrl(portrait);
  return resolveGameCoverUrl(game);
};
