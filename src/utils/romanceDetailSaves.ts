/**
 * 功能注释：详情页探测剧本是否有可读档（本机 IndexedDB + 可选云端列表）。
 * 放在 src/ 避免 GameDetail 静态 import Romance 整树触发无关 tsc 报错。
 * 库名 / store 与 Romance/src/lib/storage.ts 保持一致。
 */
import localforage from 'localforage';

const probeDb = localforage.createInstance({
  name: 'gameSaveDB',
  storeName: 'saves',
  description: 'romance detail save probe',
});

type SlotRow = { id?: string; gameId?: string };

/** 功能注释：不 import config（避免 node 单测读不到 import.meta.env.PROD）；空基址走同源 /api */
function resolveApiBase(): string {
  try {
    const env = (import.meta as ImportMeta & { env?: Record<string, unknown> }).env;
    return String(env?.VITE_API_BASE_URL || '').trim().replace(/\/$/, '');
  } catch {
    return '';
  }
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
  const base = resolveApiBase();
  try {
    const url = `${base}/api/romance/saves?gameFileId=${encodeURIComponent(fileId)}`;
    const res = await fetch(url, {
      method: 'GET',
      headers: {
        Accept: 'application/json',
        Authorization: `Bearer ${token}`,
      },
    });
    if (!res.ok) return false;
    const json = (await res.json().catch(() => ({}))) as {
      success?: boolean;
      data?: { items?: unknown[] } | unknown[];
    };
    const data = json.data;
    const items = Array.isArray(data) ? data : data && typeof data === 'object' ? (data as { items?: unknown[] }).items : [];
    return Array.isArray(items) && items.length > 0;
  } catch {
    return false;
  }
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
