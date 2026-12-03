/**
 * 功能注释：localStorage 安全读写。配额满时清可丢弃键并重试，禁止 QuotaExceeded 冒泡导致整页闪退。
 */

const DISPOSABLE_KEY_PREFIXES = [
  'galgame-allsteps',
  'browsing_history_v1:',
  'star:worldGenSession',
  'star2005.draft.',
  'star:avatar-cloud',
  'screenwriter-seed',
] as const;

/** 功能注释：受保护键——清配额时绝不删（登录态 / 语言 / 主题） */
const PROTECTED_KEYS = new Set([
  'auth-storage',
  'funloom.language',
  'funloom.language.userChoice',
  'funloom-theme',
  'theme',
]);

export function isQuotaExceededError(error: unknown): boolean {
  if (!error || typeof error !== 'object') return false;
  const err = error as DOMException & { code?: number; name?: string };
  return (
    err.name === 'QuotaExceededError'
    || err.name === 'NS_ERROR_DOM_QUOTA_REACHED'
    || err.code === 22
    || err.code === 1014
  );
}

/** 功能注释：删除可重建的大体积键，给 auth-storage 腾出空间 */
export function purgeDisposableLocalStorage(preserveKey?: string): number {
  if (typeof localStorage === 'undefined') return 0;
  let removed = 0;
  const keys: string[] = [];
  for (let i = 0; i < localStorage.length; i += 1) {
    const key = localStorage.key(i);
    if (key) keys.push(key);
  }
  for (const key of keys) {
    if (preserveKey && key === preserveKey) continue;
    if (PROTECTED_KEYS.has(key)) continue;
    const disposable = DISPOSABLE_KEY_PREFIXES.some((prefix) => key.startsWith(prefix));
    if (!disposable) continue;
    try {
      localStorage.removeItem(key);
      removed += 1;
    } catch {
      /* ignore */
    }
  }
  return removed;
}

type StorageLike = {
  getItem: (name: string) => string | null;
  setItem: (name: string, value: string) => void;
  removeItem: (name: string) => void;
};

/**
 * 功能注释：供 zustand createJSONStorage 使用的安全 Storage。
 * setItem 失败时：清可丢弃键 → 重试；仍失败则吞掉异常（内存态保留，避免闪退）。
 */
export function createSafeLocalStorage(): StorageLike {
  return {
    getItem(name) {
      try {
        return localStorage.getItem(name);
      } catch {
        return null;
      }
    },
    setItem(name, value) {
      try {
        localStorage.setItem(name, value);
        return;
      } catch (error) {
        if (!isQuotaExceededError(error)) {
          console.warn('[safeLocalStorage] setItem failed:', name, error);
          return;
        }
        purgeDisposableLocalStorage(name);
        try {
          localStorage.setItem(name, value);
          return;
        } catch (retryError) {
          console.warn('[safeLocalStorage] setItem still over quota after purge:', name, retryError);
        }
      }
    },
    removeItem(name) {
      try {
        localStorage.removeItem(name);
      } catch {
        /* ignore */
      }
    },
  };
}
