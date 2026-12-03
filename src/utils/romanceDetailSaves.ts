/**
 * 功能注释：详情页探测/列出剧本可读档（本机 IndexedDB + 可选云端列表）。
 * 放在 src/ 避免 GameDetail 静态 import Romance 整树触发无关 tsc 报错。
 * 库名 / store 与 Romance/src/lib/storage.ts 保持一致。
 */
import localforage from 'localforage';

const probeDb = localforage.createInstance({
  name: 'gameSaveDB',
  storeName: 'saves',
  description: 'romance detail save probe',
});

const AUTO_SLOT_ID = 'autosave';
const CLOUD_FREE_LIMIT = 10;
const CLOUD_MEMBER_LIMIT = 20;

type SlotRow = {
  id?: string;
  gameId?: string;
  name?: string;
  updatedAt?: number;
  auto?: boolean;
  state?: {
    saveSummary?: string;
    world?: { time?: string; location?: string };
    turnCount?: number;
    player?: { name?: string };
  };
};

export type RomanceDetailSaveRow = {
  id: string;
  name: string;
  updatedAt: number;
  auto?: boolean;
  occupied: boolean;
  summary?: string;
  hint?: string;
};

export type RomanceDetailCloudQuota = {
  used: number;
  limit: number;
  isMember: boolean;
  freeLimit: number;
  memberLimit: number;
};

/** 功能注释：不 import config（避免 node 单测读不到 import.meta.env.PROD）；空基址走同源 /api */
function resolveApiBase(): string {
  try {
    const env = (import.meta as ImportMeta & { env?: Record<string, unknown> }).env;
    return String(env?.VITE_API_BASE_URL || '').trim().replace(/\/$/, '');
  } catch {
    return '';
  }
}

function hintOf(row: SlotRow): string {
  const time = row.state?.world?.time;
  const loc = row.state?.world?.location;
  const turn = row.state?.turnCount;
  const when = row.updatedAt ? new Date(row.updatedAt).toLocaleString('zh-CN') : '';
  return [time, loc, turn != null ? `第 ${turn} 回合` : null, row.auto ? '自动存档' : null, when]
    .filter(Boolean)
    .join(' · ');
}

function defaultQuota(partial?: Partial<RomanceDetailCloudQuota>): RomanceDetailCloudQuota {
  const freeLimit = partial?.freeLimit ?? CLOUD_FREE_LIMIT;
  const memberLimit = partial?.memberLimit ?? CLOUD_MEMBER_LIMIT;
  const isMember = !!partial?.isMember;
  const limit = partial?.limit ?? (isMember ? memberLimit : freeLimit);
  return {
    used: Math.max(0, partial?.used ?? 0),
    limit,
    isMember,
    freeLimit,
    memberLimit,
  };
}

function parseQuota(raw: unknown): RomanceDetailCloudQuota | null {
  if (!raw || typeof raw !== 'object') return null;
  const o = raw as Record<string, unknown>;
  const used = Number(o.used);
  const limit = Number(o.limit);
  if (!Number.isFinite(used) || !Number.isFinite(limit) || limit <= 0) return null;
  return defaultQuota({
    used,
    limit,
    isMember: o.isMember === true,
    freeLimit: Number.isFinite(Number(o.freeLimit)) ? Number(o.freeLimit) : CLOUD_FREE_LIMIT,
    memberLimit: Number.isFinite(Number(o.memberLimit)) ? Number(o.memberLimit) : CLOUD_MEMBER_LIMIT,
  });
}

async function hasLocalSave(fileId: string): Promise<boolean> {
  let found = false;
  await probeDb.iterate((value: SlotRow | null) => {
    if (found || !value || !value.id) return;
    if (String(value.id).startsWith('__author_preview')) return;
    if (value.gameId === fileId) found = true;
  });
  return found;
}

async function hasCloudSave(fileId: string, token: string): Promise<boolean> {
  if (!token) return false;
  const listed = await listRomanceCloudSaves(fileId, token);
  return listed.items.some((x) => x.occupied);
}

/** 功能注释：有本机档或云端档任一即视为可「继续游戏」 */
export async function romanceHasPlayableSaves(
  fileId: string,
  authToken?: string | null,
): Promise<boolean> {
  const id = String(fileId || '').trim();
  if (!id) return false;
  try {
    if (await hasLocalSave(id)) return true;
  } catch {
    /* 本机探测失败仍试云端 */
  }
  const token = String(authToken || '').trim();
  if (!token) return false;
  return hasCloudSave(id, token);
}

/** 功能注释：列出本机该作品存档（不含作者预览槽） */
export async function listRomanceLocalSaves(fileId: string): Promise<RomanceDetailSaveRow[]> {
  const id = String(fileId || '').trim();
  if (!id) return [];
  const rows: RomanceDetailSaveRow[] = [];
  await probeDb.iterate((value: SlotRow | null) => {
    if (!value || !value.id) return;
    if (String(value.id).startsWith('__author_preview')) return;
    if (value.gameId !== id) return;
    rows.push({
      id: String(value.id),
      name: String(value.name || value.state?.player?.name || '存档'),
      updatedAt: Number(value.updatedAt) || 0,
      auto: !!value.auto || value.id === AUTO_SLOT_ID,
      occupied: true,
      summary: value.state?.saveSummary,
      hint: hintOf(value),
    });
  });
  rows.sort((a, b) => {
    if (a.auto && !b.auto) return -1;
    if (b.auto && !a.auto) return 1;
    return b.updatedAt - a.updatedAt;
  });
  return rows;
}

/** 功能注释：拉云端存档摘要 + 配额 */
export async function listRomanceCloudSaves(
  fileId: string,
  authToken: string,
): Promise<{ items: RomanceDetailSaveRow[]; quota: RomanceDetailCloudQuota | null }> {
  const id = String(fileId || '').trim();
  const token = String(authToken || '').trim();
  if (!id || !token) return { items: [], quota: null };
  const base = resolveApiBase();
  try {
    const url = `${base}/api/romance/saves?gameFileId=${encodeURIComponent(id)}`;
    const res = await fetch(url, {
      method: 'GET',
      headers: {
        Accept: 'application/json',
        Authorization: `Bearer ${token}`,
      },
    });
    if (!res.ok) return { items: [], quota: null };
    const json = (await res.json().catch(() => ({}))) as {
      success?: boolean;
      data?: { items?: unknown[]; quota?: unknown } | unknown[];
    };
    const data = json.data;
    const rawItems = Array.isArray(data) ? data : data && typeof data === 'object' ? data.items : [];
    const quota = !Array.isArray(data) && data && typeof data === 'object' ? parseQuota(data.quota) : null;
    const items: RomanceDetailSaveRow[] = [];
    for (const raw of Array.isArray(rawItems) ? rawItems : []) {
      if (!raw || typeof raw !== 'object') continue;
      const o = raw as Record<string, unknown>;
      const slotId = String(o.id || '').trim();
      if (!slotId || slotId.startsWith('__author_preview')) continue;
      const updatedAt = Number(o.updatedAt) || 0;
      items.push({
        id: slotId,
        name: String(o.name || '云存档'),
        updatedAt,
        auto: o.auto === true || slotId === AUTO_SLOT_ID,
        occupied: true,
        hint: `${o.auto === true || slotId === AUTO_SLOT_ID ? '自动存档 · ' : ''}${
          updatedAt ? new Date(updatedAt).toLocaleString('zh-CN') : ''
        }`,
      });
    }
    return { items, quota };
  } catch {
    return { items: [], quota: null };
  }
}

/** 功能注释：开新局面板用的固定位（自动档 + slot-1…N），空位 occupied=false */
export function buildRomanceNewGameSlots(
  existing: RomanceDetailSaveRow[],
  limit = CLOUD_FREE_LIMIT,
): RomanceDetailSaveRow[] {
  const n = Math.max(1, Math.min(20, Math.floor(limit) || CLOUD_FREE_LIMIT));
  const ids = [AUTO_SLOT_ID, ...Array.from({ length: n }, (_, i) => `slot-${i + 1}`)];
  const byId = new Map(existing.map((r) => [r.id, r]));
  return ids.map((id, i) => {
    const hit = byId.get(id);
    if (hit) return { ...hit, occupied: true };
    return {
      id,
      name: id === AUTO_SLOT_ID ? '自动存档' : `存档位 ${i}`,
      updatedAt: 0,
      auto: id === AUTO_SLOT_ID,
      occupied: false,
    };
  });
}

export function romanceCloudCanCreate(
  quota: RomanceDetailCloudQuota | null | undefined,
  overwrite: boolean,
): boolean {
  if (overwrite) return true;
  if (!quota) return true;
  return quota.used < quota.limit;
}

export { AUTO_SLOT_ID as ROMANCE_AUTO_SLOT_ID, CLOUD_FREE_LIMIT, defaultQuota as defaultRomanceCloudQuota };
