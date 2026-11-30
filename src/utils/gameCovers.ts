/**
 * 作品双封面：横 16:9 与竖 3:4 是否都齐，以及列表卡优先用竖图。
 */

export type CoverOrientation = 'landscape' | 'portrait';

export type GameCoverFields = {
  cover_url?: string | null;
  portrait_cover_url?: string | null;
  display_cover_url?: string | null;
  coverUrl?: string | null;
  portraitCoverUrl?: string | null;
  displayCoverUrl?: string | null;
} | null | undefined;

export function trimCoverUrl(value: string | null | undefined): string {
  return typeof value === 'string' ? value.trim() : '';
}

export function landscapeCoverUrl(game: GameCoverFields): string {
  return trimCoverUrl(game?.cover_url) || trimCoverUrl(game?.coverUrl);
}

export function portraitCoverUrl(game: GameCoverFields): string {
  return trimCoverUrl(game?.portrait_cover_url) || trimCoverUrl(game?.portraitCoverUrl);
}

export function hasBothGameCovers(game: GameCoverFields): boolean {
  return Boolean(landscapeCoverUrl(game) && portraitCoverUrl(game));
}

/**
 * 功能注释：根据当前预览是否已有图，算出还缺哪些尺寸；一键生成 / 补齐只打这些方向，避免覆盖已有封面。
 */
export function missingCoverOrientations(options: {
  hasLandscape: boolean;
  hasPortrait: boolean;
}): CoverOrientation[] {
  const missing: CoverOrientation[] = [];
  if (!options.hasLandscape) missing.push('landscape');
  if (!options.hasPortrait) missing.push('portrait');
  return missing;
}

/**
 * 功能注释：一键生图时横版优先，便于竖版请求用已落库横版作垫图；单张补齐则保持原序。
 */
export function orderCoverGenerateTargets(targets: CoverOrientation[]): CoverOrientation[] {
  const unique = Array.from(new Set(targets));
  return unique.sort((a, b) => {
    if (a === b) return 0;
    if (a === 'landscape') return -1;
    if (b === 'landscape') return 1;
    return 0;
  });
}

/**
 * 功能注释：汇总本次将生成方向的织梦豆；任一方向价格未知则返回 null，禁止盲点「生成」。
 */
export function sumCoverGenerateCost(
  prices: Partial<Record<CoverOrientation, number | null | undefined>>,
  orientations: CoverOrientation[],
): number | null {
  let sum = 0;
  for (const orientation of orientations) {
    const price = prices[orientation];
    if (typeof price !== 'number' || !Number.isFinite(price)) return null;
    sum += price;
  }
  return sum;
}
