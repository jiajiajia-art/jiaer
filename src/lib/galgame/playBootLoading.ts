/**
 * 进局加载页：封面选择与进度阶段（纯函数，供 Galgame 遮罩与单测复用）。
 */

import {
  landscapeCoverUrl,
  portraitCoverUrl,
  trimCoverUrl,
  type GameCoverFields,
} from '../../utils/gameCovers.ts';

export type PlayBootProgressMode = 'determinate' | 'indeterminate';

export type PlayBootStage =
  | 'waiting_session'
  | 'loading_document'
  | 'loading_history'
  | 'starting_game'
  | 'ready'
  | 'failed';

export type PlayBootProgress = {
  mode: PlayBootProgressMode;
  /** 0–100；indeterminate 时仍给一个参考值供无障碍读屏 */
  percent: number;
  stage: PlayBootStage;
};

/**
 * 功能注释：竖屏优先竖版封面（列表卡同款），横屏优先横版；都没有则空串，UI 走默认底。
 */
export function preferPortraitPlayBootCover(viewport?: {
  width?: number;
  height?: number;
} | null): boolean {
  const width = Number(viewport?.width);
  const height = Number(viewport?.height);
  if (Number.isFinite(width) && Number.isFinite(height) && width > 0 && height > 0) {
    return height >= width;
  }
  if (typeof window !== 'undefined') {
    return window.innerHeight >= window.innerWidth;
  }
  return true;
}

export function resolvePlayBootCoverUrl(
  game: GameCoverFields,
  options?: { preferPortrait?: boolean } | null,
): string {
  const preferPortrait = options?.preferPortrait ?? preferPortraitPlayBootCover();
  if (preferPortrait) {
    return (
      portraitCoverUrl(game)
      || landscapeCoverUrl(game)
      || trimCoverUrl(game?.display_cover_url)
      || trimCoverUrl(game?.displayCoverUrl)
    );
  }
  return (
    landscapeCoverUrl(game)
    || portraitCoverUrl(game)
    || trimCoverUrl(game?.display_cover_url)
    || trimCoverUrl(game?.displayCoverUrl)
  );
}

export type PlayBootProgressInput = {
  failed?: boolean;
  hasFirstContent?: boolean;
  hasSessionId?: boolean;
  documentLoading?: boolean;
  historyLoading?: boolean;
  historyBootstrapped?: boolean;
  isStartingGame?: boolean;
  waitingForData?: boolean;
  /** 新开局不拉历史，跳过 history 阶段 */
  bootNewStart?: boolean;
};

/**
 * 功能注释：能推断阶段时给确定进度；卡在未知等待时用 indeterminate（循环动画）。
 */
export function resolvePlayBootProgress(input: PlayBootProgressInput): PlayBootProgress {
  if (input.failed) {
    return { mode: 'determinate', percent: 100, stage: 'failed' };
  }
  if (input.hasFirstContent) {
    return { mode: 'determinate', percent: 100, stage: 'ready' };
  }
  if (!input.hasSessionId) {
    return { mode: 'indeterminate', percent: 12, stage: 'waiting_session' };
  }
  if (input.documentLoading) {
    return { mode: 'determinate', percent: 36, stage: 'loading_document' };
  }
  if (!input.bootNewStart && (input.historyLoading || !input.historyBootstrapped)) {
    return { mode: 'determinate', percent: 58, stage: 'loading_history' };
  }
  if (input.isStartingGame || input.waitingForData) {
    return { mode: 'determinate', percent: 78, stage: 'starting_game' };
  }
  // 会话已有、文档已好，但首屏尚未到达：不确定还要多久
  return { mode: 'indeterminate', percent: 68, stage: 'starting_game' };
}

/**
 * 功能注释：新开局必须等首屏内容；禁止「仅有 sessionId」就收起遮罩造成剧情区空白。
 * 详情页首次开局常只带 bootPending（无 bootNewStart），同样须等首屏。
 */
export function shouldKeepPlayBootPending(input: {
  bootPending: boolean;
  bootError?: string | null;
  bootNewStart?: boolean;
  hasSessionId: boolean;
  hasFirstContent: boolean;
  historyBootstrapped?: boolean;
  historyLoading?: boolean;
  isStartingGame?: boolean;
  waitingForData?: boolean;
  historyLength?: number;
}): boolean {
  if (!input.bootPending || input.bootError) return false;
  if (input.hasFirstContent) return false;
  // 功能注释：有 bootPending 即视为进局流程，一律等首屏（含 StrictMode / 异步建 session）
  return true;
}

/**
 * 功能注释：是否展示封面加载遮罩。
 * 首屏剧情/对白未到前一律盖住顶栏；开场方案选择页打开时让出交互；失败态由独立 failed 层处理。
 */
export function shouldShowPlayBootOverlay(input: {
  isReplay?: boolean;
  bootError?: string | null;
  bootShellDone?: boolean;
  hasFirstContent?: boolean;
  openingWizardOpen?: boolean;
}): boolean {
  if (input.isReplay || input.bootShellDone || input.hasFirstContent) return false;
  if (input.bootError) return false;
  if (input.openingWizardOpen) return false;
  return true;
}

export type PlayBootEntryFlags = {
  bootPending?: boolean;
  bootNewStart?: boolean;
  bootError?: string | null;
  bootRetryRestart?: boolean;
};

/** 功能注释：进局旗标 sessionStorage key，扛住 StrictMode 清掉 location.state。 */
export function playBootStorageKey(fileId: string | null | undefined): string {
  const id = String(fileId || '').trim();
  return id ? `funloom:playBoot:${id}` : '';
}

export function writePlayBootEntryFlags(
  fileId: string | null | undefined,
  flags: PlayBootEntryFlags,
): void {
  const key = playBootStorageKey(fileId);
  if (!key || typeof sessionStorage === 'undefined') return;
  try {
    sessionStorage.setItem(key, JSON.stringify(flags));
  } catch {
    /* quota / 隐私模式 */
  }
}

export function readPlayBootEntryFlags(
  fileId: string | null | undefined,
): PlayBootEntryFlags {
  const key = playBootStorageKey(fileId);
  if (!key || typeof sessionStorage === 'undefined') return {};
  try {
    const raw = sessionStorage.getItem(key);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as PlayBootEntryFlags;
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

export function clearPlayBootEntryFlags(fileId: string | null | undefined): void {
  const key = playBootStorageKey(fileId);
  if (!key || typeof sessionStorage === 'undefined') return;
  try {
    sessionStorage.removeItem(key);
  } catch {
    /* ignore */
  }
}
