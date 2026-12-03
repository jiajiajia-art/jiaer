import type { User } from '../api/account/auth.type';

/** 功能注释：后端 getUserInfo 会 ...row 带上这些字段；禁止进 localStorage / 客户端内存脏数据 */
const HEAVY_OR_SECRET_USER_KEYS = [
  'fileIds',
  'password',
  'debugToken',
  'googleId',
  'wechatOpenId',
  'wechatUnionId',
  'authProvider',
] as const;

/**
 * 功能注释：清洗 getUserInfo / login 带回的用户对象。
 * 去掉 fileIds（创作者可累积巨大 JSON）与密码等密钥字段，避免 auth-storage 撑爆配额闪退。
 */
export function sanitizeUserForClient(input: Partial<User> | Record<string, unknown> | null | undefined): User {
  const raw = input && typeof input === 'object' ? { ...input } : {};
  for (const key of HEAVY_OR_SECRET_USER_KEYS) {
    if (key in raw) {
      delete (raw as Record<string, unknown>)[key];
    }
  }
  return raw as User;
}

/**
 * 功能注释：持久化再瘦一档——充值档位等可随时从 getUserInfo 拉回，不必占配额。
 */
export function slimUserForPersist(input: Partial<User> | null | undefined): User | null {
  if (!input || typeof input !== 'object') return null;
  const sanitized = sanitizeUserForClient(input) as User & Record<string, unknown>;
  delete sanitized.kkRechargePlans;
  delete sanitized.overseasPricing;
  return sanitized;
}
