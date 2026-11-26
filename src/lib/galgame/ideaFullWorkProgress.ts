/**
 * 完整作品生图进度快照：供横幅分阶段展示与刷新恢复。
 */
import type { EditorAssetImageCounts } from './assetCompleteness';
import type { IdeaAssetFlags } from './ideaFullWorkEstimate';

export type IdeaFullWorkAssetPhase = 'portraits' | 'scenes' | 'cover';

export const IDEA_ASSET_PROGRESS_EVENT = 'idea-full-work-progress';

const PROGRESS_PREFIX = 'idea-full-work-progress:';

export type IdeaAssetPhaseState = 'pending' | 'active' | 'done' | 'failed' | 'skipped';

export type IdeaAssetPhaseRow = {
  state: IdeaAssetPhaseState;
  completed: number;
  total: number;
  failed?: number;
  /** 已启动的 visual 批量 job，续跑只轮询此 id，禁止再 start */
  jobId?: string;
  /** 当前正在生成的角色/场景名（可多张并行，逗号拼接） */
  currentLabel?: string;
};

export interface IdeaAssetProgressSnapshot {
  fileId: string;
  /** 当前活跃阶段 */
  phase: IdeaFullWorkAssetPhase | 'idle' | 'done';
  flags: IdeaAssetFlags;
  portraits: IdeaAssetPhaseRow;
  scenes: IdeaAssetPhaseRow;
  cover: IdeaAssetPhaseRow;
  /** 0–100 整体进度 */
  percent: number;
  updatedAt: number;
}

/**
 * 功能注释：用编辑器真实张数校准进度行；进行中缺口不算失败，避免 pending 场景显示「失败 N」。
 */
export function mergeAssetProgressRowWithLiveCounts(
  phase: IdeaFullWorkAssetPhase,
  row: IdeaAssetPhaseRow | undefined,
  live: EditorAssetImageCounts | null | undefined,
): IdeaAssetPhaseRow | undefined {
  if (!row) return row;
  if (!live) return row;

  const inFlight = row.state === 'pending' || row.state === 'skipped' || row.state === 'active';

  if (phase === 'portraits' && live.portraitsTotal > 0) {
    // 功能注释：取 session 与编辑器较大值，避免 job 已成功但 complete 刷新滞后时分子回退
    const completed = Math.max(Number(row.completed) || 0, live.portraitsPresent);
    const total = Math.max(row.total, live.portraitsTotal);
    const filled = total > 0 && completed >= total;
    const failed = inFlight && !filled
      ? Math.max(0, Number(row.failed) || 0)
      : Math.max(0, total - completed);
    const state: IdeaAssetPhaseState = inFlight && !filled
      ? row.state
      : (failed > 0 ? 'failed' : 'done');
    return { ...row, completed, total, failed, state };
  }

  if (phase === 'scenes' && live.scenesTotal > 0) {
    const completed = Math.max(Number(row.completed) || 0, live.scenesPresent);
    const total = Math.max(row.total, live.scenesTotal);
    const filled = total > 0 && completed >= total;
    const failed = inFlight && !filled
      ? Math.max(0, Number(row.failed) || 0)
      : Math.max(0, total - completed);
    const state: IdeaAssetPhaseState = inFlight && !filled
      ? row.state
      : (failed > 0 ? 'failed' : 'done');
    return { ...row, completed, total, failed, state };
  }

  if (phase === 'cover') {
    const completed = Math.max(
      Number(row.completed) || 0,
      live.coverPresent ? 1 : 0,
    );
    const total = Math.max(row.total, 1);
    const filled = completed >= total;
    const failed = inFlight && !filled ? 0 : Math.max(0, total - completed);
    const state: IdeaAssetPhaseState = inFlight && !filled
      ? row.state
      : (failed > 0 ? 'failed' : 'done');
    return { ...row, completed, total, failed, state };
  }

  return row;
}

function progressKey(fileId: string): string {
  return `${PROGRESS_PREFIX}${fileId}`;
}

function safeGet(key: string): string | null {
  try {
    return sessionStorage.getItem(key);
  } catch {
    return null;
  }
}

function safeSet(key: string, value: string): void {
  try {
    sessionStorage.setItem(key, value);
  } catch {
    // ignore
  }
}

function safeRemove(key: string): void {
  try {
    sessionStorage.removeItem(key);
  } catch {
    // ignore
  }
}

/**
 * 功能注释：按勾选计算整体百分比（文本已完成后立绘/场景/封面均分权重）。
 * pending 也按 completed/total 计入——横幅会用编辑器真实张数 merge，否则封面已出仍长期 0%。
 */
export function computeIdeaAssetPercent(snapshot: Pick<
  IdeaAssetSnapshotLike,
  'flags' | 'portraits' | 'scenes' | 'cover' | 'phase'
>): number {
  const weights: Array<{ key: 'portraits' | 'scenes' | 'cover'; w: number }> = [];
  if (snapshot.flags.portraits) weights.push({ key: 'portraits', w: 1 });
  if (snapshot.flags.scenes) weights.push({ key: 'scenes', w: 1 });
  if (snapshot.flags.cover) weights.push({ key: 'cover', w: 1 });
  if (weights.length === 0) return 100;

  const unit = 100 / weights.length;
  let sum = 0;
  for (const { key, w } of weights) {
    const row = snapshot[key];
    if (row.state === 'done') {
      sum += unit * w;
      continue;
    }
    if (row.state === 'failed' || row.state === 'skipped') {
      sum += unit * w;
      continue;
    }
    if (row.total > 0) {
      // pending / active：按已落盘张数推进（含 live merge 回填）
      sum += unit * w * Math.min(1, Math.max(0, row.completed) / row.total);
      continue;
    }
    // 功能注释：已启动但 job 尚未回 total 时给一点启动进度，避免横幅一直 0%
    if (row.state === 'active') {
      sum += unit * w * 0.05;
    }
  }
  if (snapshot.phase === 'done') return 100;
  return Math.max(0, Math.min(99, Math.round(sum)));
}

/**
 * 功能注释：横幅展示用——先用编辑器真实张数校准各阶段，再算百分比，避免 session 快照滞后。
 */
/**
 * 功能注释：进度 session 被清但仍卡在「生成中」时，用编辑器张数合成可算百分比的快照。
 */
export function synthesizeIdeaAssetProgressFromLive(
  fileId: string,
  live: EditorAssetImageCounts,
  flags?: IdeaAssetFlags | null,
): IdeaAssetProgressSnapshot {
  const resolvedFlags: IdeaAssetFlags = flags || {
    portraits: live.portraitsTotal > 0,
    scenes: live.scenesTotal > 0,
    cover: true,
  };
  const base = createInitialIdeaAssetProgress(fileId, resolvedFlags);
  const portraits = mergeAssetProgressRowWithLiveCounts('portraits', base.portraits, live)
    || base.portraits;
  const scenes = mergeAssetProgressRowWithLiveCounts('scenes', base.scenes, live)
    || base.scenes;
  const cover = mergeAssetProgressRowWithLiveCounts('cover', base.cover, live)
    || base.cover;
  const allDone = (!resolvedFlags.portraits || portraits.state === 'done' || portraits.state === 'failed' || portraits.state === 'skipped')
    && (!resolvedFlags.scenes || scenes.state === 'done' || scenes.state === 'failed' || scenes.state === 'skipped')
    && (!resolvedFlags.cover || cover.state === 'done' || cover.state === 'failed' || cover.state === 'skipped');
  const snap: IdeaAssetProgressSnapshot = {
    ...base,
    phase: allDone ? 'done' : base.phase,
    portraits,
    scenes,
    cover,
    percent: 0,
    updatedAt: Date.now(),
  };
  snap.percent = computeIdeaAssetPercent(snap);
  return snap;
}

export function resolveDisplayIdeaAssetPercent(
  snapshot: IdeaAssetProgressSnapshot | null | undefined,
  live: EditorAssetImageCounts | null | undefined,
): number {
  if (!snapshot) {
    // 功能注释：无 session 时仍可用 live 算出进度，避免成功清快照后横幅卡 0%
    if (!live) return 0;
    return synthesizeIdeaAssetProgressFromLive('_live', live).percent;
  }
  const portraits = mergeAssetProgressRowWithLiveCounts('portraits', snapshot.portraits, live)
    || snapshot.portraits;
  const scenes = mergeAssetProgressRowWithLiveCounts('scenes', snapshot.scenes, live)
    || snapshot.scenes;
  const cover = mergeAssetProgressRowWithLiveCounts('cover', snapshot.cover, live)
    || snapshot.cover;
  return computeIdeaAssetPercent({
    phase: snapshot.phase,
    flags: snapshot.flags,
    portraits,
    scenes,
    cover,
  });
}

type IdeaAssetSnapshotLike = IdeaAssetProgressSnapshot;

/** 功能注释：初始化「文本已完成 → 按勾选排队」进度快照。 */
export function createInitialIdeaAssetProgress(
  fileId: string,
  flags: IdeaAssetFlags,
): IdeaAssetProgressSnapshot {
  const skip = (on: boolean): IdeaAssetPhaseState => (on ? 'pending' : 'skipped');
  const snap: IdeaAssetProgressSnapshot = {
    fileId,
    phase: 'idle',
    flags: { ...flags },
    portraits: { state: skip(flags.portraits), completed: 0, total: 0 },
    scenes: { state: skip(flags.scenes), completed: 0, total: 0 },
    cover: { state: skip(flags.cover), completed: 0, total: flags.cover ? 1 : 0 },
    percent: 0,
    updatedAt: Date.now(),
  };
  snap.percent = computeIdeaAssetPercent(snap);
  return snap;
}

export function publishIdeaAssetProgress(snapshot: IdeaAssetProgressSnapshot): void {
  const next = {
    ...snapshot,
    percent: computeIdeaAssetPercent(snapshot),
    updatedAt: Date.now(),
  };
  safeSet(progressKey(snapshot.fileId), JSON.stringify(next));
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(IDEA_ASSET_PROGRESS_EVENT, { detail: next }));
  }
}

export function peekIdeaAssetProgress(fileId: string): IdeaAssetProgressSnapshot | null {
  if (!fileId) return null;
  const raw = safeGet(progressKey(fileId));
  if (!raw) return null;
  try {
    return JSON.parse(raw) as IdeaAssetProgressSnapshot;
  } catch {
    return null;
  }
}

export function clearIdeaAssetProgress(fileId: string): void {
  if (!fileId) return;
  safeRemove(progressKey(fileId));
}

/**
 * 功能注释：把当前阶段推进为 active，并写入可选 total。
 */
/**
 * 功能注释：从批量 job items 抽出进行中的名字，供横幅展示「正在生成谁」。
 */
export function resolveActiveBatchItemLabels(
  items: Array<{ stage?: string; name?: string; id?: string } | null | undefined> | null | undefined,
): string[] {
  const IN_FLIGHT = new Set(['generate_start', 'generate_done', 'rembg_start', 'rembg_done']);
  const labels: string[] = [];
  for (const row of Array.isArray(items) ? items : []) {
    const stage = String(row?.stage || '');
    if (!IN_FLIGHT.has(stage)) continue;
    const label = String(row?.name || row?.id || '').trim();
    if (label && !labels.includes(label)) labels.push(label);
  }
  return labels;
}

/**
 * 功能注释：生成中若进度快照丢失，用勾选 + 编辑器张数合成可展示行，避免一直空白 0%。
 */
export function resolveBannerPhaseRow(
  phase: IdeaFullWorkAssetPhase,
  row: IdeaAssetPhaseRow | undefined,
  live: EditorAssetImageCounts | null | undefined,
  enabled: boolean,
): IdeaAssetPhaseRow {
  if (!enabled) {
    return row ? { ...row, state: 'skipped' } : { state: 'skipped', completed: 0, total: 0 };
  }
  const base: IdeaAssetPhaseRow = row || { state: 'pending', completed: 0, total: 0 };
  return mergeAssetProgressRowWithLiveCounts(phase, base, live) || base;
}

/**
 * 功能注释：生成中若没有任何 active 步，把第一个 pending 提成 active，进度轨立刻可读。
 */
export function promoteFirstPendingPhaseAsActive<T extends { state: string }>(
  steps: T[],
): T[] {
  if (steps.some((s) => s.state === 'active')) return steps;
  const idx = steps.findIndex((s) => s.state === 'pending');
  if (idx < 0) return steps;
  return steps.map((s, i) => (i === idx ? { ...s, state: 'active' } : s));
}

export function patchIdeaAssetPhase(
  fileId: string,
  phase: IdeaFullWorkAssetPhase,
  patch: Partial<{
    state: IdeaAssetPhaseState;
    completed: number;
    total: number;
    failed: number;
    jobId: string;
    currentLabel: string;
  }>,
  flags?: IdeaAssetFlags,
): IdeaAssetProgressSnapshot | null {
  const prev = peekIdeaAssetProgress(fileId)
    || (flags ? createInitialIdeaAssetProgress(fileId, flags) : null);
  if (!prev) return null;
  const next: IdeaAssetProgressSnapshot = {
    ...prev,
    phase,
    [phase]: {
      ...prev[phase],
      ...patch,
    },
  };
  publishIdeaAssetProgress(next);
  return next;
}
