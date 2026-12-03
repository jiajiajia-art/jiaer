/**
 * 功能注释：局内底栏是否应收起。生成中必须保留高度给 loading，
 * 否则点选项后 waiting=true 却把 wrapper 收成 0，出现长时间空白。
 */
export type PlayPanelCollapseInput = {
  isTextMode?: boolean;
  showHistory?: boolean;
  waiting?: boolean;
  loading?: boolean;
  messageType?: string | null;
  messageText?: string | null;
};

export function shouldCollapsePlayPanel(input: PlayPanelCollapseInput): boolean {
  if (input.isTextMode || input.showHistory) return false;
  // 功能注释：流式等待 / 压测记忆 / 请求中一律展开底栏展示 loading
  if (input.waiting || input.loading) return false;

  const type = String(input.messageType || '').trim();
  if (type === 'choice') return false;
  if (type && type !== 'choice' && String(input.messageText || '').trim()) return false;
  return true;
}
