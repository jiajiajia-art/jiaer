/**
 * 功能注释：判断局内 step 是否有可上屏文案；无文案的旁白/对白/转场不应占住底栏造成「断档空白」。
 */
import { sanitizeVisualStepText } from '../../utils/textUtils.ts';

export function readPlayStepRawText(step: unknown): string {
  if (!step || typeof step !== 'object') return '';
  const record = step as Record<string, unknown>;
  return String(record.content || record.text || record.message || '');
}

/** 功能注释：清洗后仍有读者可见字。 */
export function hasPlayStepVisibleText(step: unknown): boolean {
  return Boolean(sanitizeVisualStepText(readPlayStepRawText(step)).trim());
}

/**
 * 功能注释：空旁白/对白/转场应自动跳过；choice / scene_change 另有专用逻辑，这里不吞。
 */
export function shouldAutoSkipBlankTextStep(step: unknown): boolean {
  if (!step || typeof step !== 'object') return false;
  const type = String((step as { type?: unknown }).type || '').trim();
  if (type === 'choice' || type === 'scene_change') return false;
  if (type !== 'narration' && type !== 'dialogue' && type !== 'transition') return false;
  return !hasPlayStepVisibleText(step);
}

/**
 * 功能注释：从队首剥掉连续空文案步，返回下一可展示步（可能仍是 scene_change/choice）。
 */
export function peelLeadingBlankTextSteps(queue: unknown[]): {
  next: unknown | undefined;
  rest: unknown[];
  skipped: number;
} {
  const list = Array.isArray(queue) ? queue : [];
  let skipped = 0;
  while (skipped < list.length && shouldAutoSkipBlankTextStep(list[skipped])) {
    skipped += 1;
  }
  if (skipped >= list.length) {
    return { next: undefined, rest: [], skipped };
  }
  return {
    next: list[skipped],
    rest: list.slice(skipped + 1),
    skipped,
  };
}
