import { HostedError, isRecord } from './hostedTypes';
import type { HostedRuntime } from './hostedTypes';

interface Snapshot { data: unknown; revision: number; updatedAt: string | null }
interface Pending { data: unknown; revision: number; requestId: string; clientId?: string }
interface CachedSave { cloud?: Snapshot; pending?: Pending }
type Call = (method: string, payload: unknown, requestId: string, signal: AbortSignal) => Promise<unknown>;

function openCache(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') { reject(new HostedError('LOCAL_SAVE_UNAVAILABLE', 'Local save recovery is unavailable in this browser.')); return; }
    const request = indexedDB.open('funloom-hosted-saves-v2', 1);
    request.onupgradeneeded = () => request.result.createObjectStore('saves');
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(new HostedError('LOCAL_SAVE_UNAVAILABLE', 'Unable to open local save recovery.'));
    request.onblocked = () => reject(new HostedError('LOCAL_SAVE_UNAVAILABLE', 'Local save storage is blocked by another tab.'));
  });
}

async function cacheOperation(key: string, value?: CachedSave): Promise<CachedSave | undefined> {
  const db = await openCache();
  try {
    return await new Promise((resolve, reject) => {
      const transaction = db.transaction('saves', value ? 'readwrite' : 'readonly');
      const store = transaction.objectStore('saves');
      const request = value ? store.put(value, key) : store.get(key);
      let result: CachedSave | undefined;
      request.onsuccess = () => { result = value || request.result; };
      transaction.oncomplete = () => resolve(result);
      transaction.onerror = () => reject(new HostedError('LOCAL_SAVE_UNAVAILABLE', 'Local save storage is unavailable or full.'));
      transaction.onabort = () => reject(new HostedError('LOCAL_SAVE_UNAVAILABLE', 'Local save could not be persisted.'));
    });
  } finally { db.close(); }
}

async function updateCache(key: string, update: (current: CachedSave) => CachedSave): Promise<CachedSave> {
  const db = await openCache();
  try {
    return await new Promise((resolve, reject) => {
      const transaction = db.transaction('saves', 'readwrite');
      const store = transaction.objectStore('saves');
      const request = store.get(key);
      let result: CachedSave;
      request.onsuccess = () => {
        try { result = update(request.result || {}); store.put(result, key); }
        catch (error) { transaction.abort(); reject(error); }
      };
      transaction.oncomplete = () => resolve(result);
      transaction.onerror = () => reject(new HostedError('LOCAL_SAVE_UNAVAILABLE', 'Local save storage is unavailable.'));
      transaction.onabort = () => reject(new HostedError('LOCAL_SAVE_UNAVAILABLE', 'Local save update was canceled.'));
    });
  } finally { db.close(); }
}

function snapshot(value: unknown): Snapshot {
  if (!isRecord(value) || !Number.isSafeInteger(value.revision) || Number(value.revision) < 0 || !('data' in value)) {
    throw new HostedError('INVALID_RESPONSE', 'Invalid cloud save response.');
  }
  return { data: value.data, revision: Number(value.revision), updatedAt: typeof value.updatedAt === 'string' ? value.updatedAt : null };
}

export function createHostedSaveCache(runtime: HostedRuntime, call: Call, isCurrent: () => boolean) {
  const key = JSON.stringify([runtime.environment, runtime.user.id, runtime.gameId, runtime.mode]);
  const clientId = `${Date.now()}-${Math.random()}`;
  let queue = Promise.resolve<unknown>(undefined);
  const check = () => { if (!isCurrent()) throw new HostedError('SESSION_EXPIRED', 'The active account or game session changed.'); };
  const localResult = (cached: CachedSave, conflict = false) => ({
    data: cached.pending ? cached.pending.data : cached.cloud?.data ?? null,
    revision: cached.pending?.revision ?? cached.cloud?.revision ?? 0,
    updatedAt: cached.cloud?.updatedAt ?? null,
    status: conflict ? 'conflict' : cached.pending ? 'pending' : 'synced',
    ...(conflict && cached.pending ? { pendingRequestId: cached.pending.requestId } : {}),
    ...(conflict ? { cloud: cached.cloud } : {}),
  });
  const operation = async (method: string, payload: unknown, requestId: string, signal: AbortSignal): Promise<unknown> => {
    check();
    if (signal.aborted) throw new HostedError('REQUEST_ABORTED', 'The save request was canceled.');
    let cached: CachedSave = await cacheOperation(key).catch(() => undefined) || {};
    check();
    if (method === 'save.load') {
      try {
        const cloud = snapshot(await call('save.load', {}, requestId, signal));
        check();
        cached = await updateCache(key, current => ({ ...current, cloud })).catch(() => ({ ...cached, cloud }));
        return localResult(cached, !!cached.pending && cloud.revision !== cached.pending.revision);
      } catch (error) {
        if (error instanceof HostedError && error.code !== 'HOST_UNAVAILABLE') throw error;
        if (signal.aborted || !isCurrent()) throw error;
        if (!cached.cloud && !cached.pending) throw error;
        return { ...localResult(cached), offline: true };
      }
    }
    if (method === 'save.write' || method === 'save.resolveConflict') {
      if (!isRecord(payload) || !Number.isSafeInteger(payload.revision) || Number(payload.revision) < 0 || !('data' in payload)) {
        throw new HostedError('INVALID_REQUEST', 'Save data and the current cloud revision are required.');
      }
      const json = JSON.stringify(payload.data);
      if (json === undefined || new TextEncoder().encode(json).byteLength > 1024 * 1024) throw new HostedError('SAVE_TOO_LARGE', 'Save data must be JSON no larger than 1 MiB.');
      // Persist before sending so navigation and offline failures cannot silently lose a write.
      cached = await updateCache(key, current => {
        if (current.pending && current.pending.requestId !== requestId && current.pending.clientId !== clientId) {
          if (method !== 'save.resolveConflict' || !current.cloud || current.cloud.revision !== Number(payload.revision)) {
            throw new HostedError('LOCAL_SAVE_CONFLICT', 'Another page has an unsynced save. Load both versions and explicitly resolve the conflict before replacing it.');
          }
        }
        return { ...current, pending: { data: payload.data, revision: Number(payload.revision), requestId, clientId } };
      });
      check();
    }
    if (!cached.pending) return cached.cloud ? localResult(cached) : operation('save.load', {}, requestId, signal);
    const pending = cached.pending;
    try {
      const cloud = snapshot(await call('save.write', { data: pending.data, revision: pending.revision }, pending.requestId, signal));
      check();
      cached = await updateCache(key, current => current.pending?.requestId === pending.requestId
        ? { cloud } : { ...current, cloud });
      if (cached.pending?.requestId === pending.requestId) return localResult(cached, true);
      return localResult(cached, !!cached.pending && cached.pending.revision !== cloud.revision);
    } catch (error) {
      if (error instanceof HostedError && error.code === 'SAVE_CONFLICT') {
        const cloud = snapshot(await call('save.load', {}, `${requestId}-cloud`.slice(0, 128), signal));
        check();
        cached = await updateCache(key, current => ({ ...current, cloud }));
        return localResult(cached, true);
      }
      if (error instanceof HostedError && error.code !== 'HOST_UNAVAILABLE') throw error;
      if (signal.aborted || !isCurrent()) throw error;
      return { ...localResult(cached), offline: true };
    }
  };
  return (method: string, payload: unknown, requestId: string, signal: AbortSignal) => {
    const result = queue.then(() => operation(method, payload, requestId, signal));
    queue = result.catch(() => {});
    return result;
  };
}
