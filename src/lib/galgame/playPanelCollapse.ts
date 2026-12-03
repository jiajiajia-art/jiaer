/**
 * 功能注释：局内底栏是否应收起。生成中默认必须保留高度给 loading，
 * 否则点选项后 waiting=true 却把 wrapper 收成 0，出现长时间空白。
 * 例外：允许场景居中「剧情展开中」接管时，无 live step 的纯等待可收起底栏。
 */
export type PlayPanelCollapseInput = {
  isTextMode?: boolean;
  showHistory?: boolean;
  waiting?: boolean;
  loading?: boolean;
  messageType?: string | null;
  messageText?: string | null;
  /** 功能注释：已有 live step 时，等待中仍展开底栏 */
  hasLiveStep?: boolean;
  /**
   * 功能注释：为 true 时，等待且无 live step 允许收起底栏，
   * 由场景正中加载态接管，避免底栏空壳与场景 loading 叠层。
   */
  allowCollapseForSceneLoading?: boolean;
};

export function shouldCollapsePlayPanel(input: PlayPanelCollapseInput): boolean {
  if (input.isTextMode || input.showHistory) return false;

  const type = String(input.messageType || '').trim();
  const hasText = Boolean(String(input.messageText || '').trim());
  const waiting = Boolean(input.waiting);
  const loading = Boolean(input.loading);
  const hasLiveStep = Boolean(input.hasLiveStep);
  const busy = waiting || loading;

  // 功能注释：选项步且非忙态 → 展开选项 UI
  if (type === 'choice' && !busy) return false;
  // 功能注释：有对白时，live step 存在或非等待 → 展开
  if (type && type !== 'choice' && hasText && (hasLiveStep || !waiting)) return false;

  // 功能注释：生成中默认展开底栏 loading；仅场景居中加载接管且无 live step 时可收起
  if (busy) {
    if (input.allowCollapseForSceneLoading && !hasLiveStep) return true;
    return false;
  }

  return true;
}
