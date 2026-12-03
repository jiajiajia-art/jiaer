/**
 * 功能注释：auth-storage 配额闪退防护——清洗巨型字段 + setItem 失败不抛
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { sanitizeUserForClient, slimUserForPersist } from '../src/lib/authUserSanitize.ts';
import {
  createSafeLocalStorage,
  isQuotaExceededError,
  purgeDisposableLocalStorage,
} from '../src/lib/safeLocalStorage.ts';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const read = (rel) => readFileSync(join(root, rel), 'utf8');

test('sanitizeUserForClient_应剥除fileIds与password', () => {
  const cleaned = sanitizeUserForClient({
    id: 1,
    userId: 'u1',
    nickname: '测',
    fileIds: JSON.stringify(Array.from({ length: 5000 }, (_, i) => `fid-${i}`)),
    password: 'secret-hash',
    debugToken: 'dbg',
    points: 10,
  });
  assert.equal(cleaned.nickname, '测');
  assert.equal(cleaned.points, 10);
  assert.equal('fileIds' in cleaned, false);
  assert.equal('password' in cleaned, false);
  assert.equal('debugToken' in cleaned, false);
});

test('slimUserForPersist_应再去掉可拉取的充值档位', () => {
  const slim = slimUserForPersist({
    id: 2,
    nickname: 'a',
    kkRechargePlans: [{ id: 'p1', price: 6 }],
    fileIds: '["a"]',
    points: 3,
  });
  assert.ok(slim);
  assert.equal(slim.points, 3);
  assert.equal('kkRechargePlans' in slim, false);
  assert.equal('fileIds' in slim, false);
});

test('slimUserForPersist_空输入返回null', () => {
  assert.equal(slimUserForPersist(null), null);
  assert.equal(slimUserForPersist(undefined), null);
});

test('isQuotaExceededError_识别DOMException配额名', () => {
  assert.equal(isQuotaExceededError({ name: 'QuotaExceededError' }), true);
  assert.equal(isQuotaExceededError({ name: 'NS_ERROR_DOM_QUOTA_REACHED' }), true);
  assert.equal(isQuotaExceededError({ name: 'TypeError' }), false);
  assert.equal(isQuotaExceededError(null), false);
});

test('createSafeLocalStorage_配额满时应清可丢弃键并写成功且不抛', () => {
  const store = new Map();
  store.set('galgame-allsteps-sess1', 'x'.repeat(200));
  store.set('browsing_history_v1:guest', 'y'.repeat(200));
  store.set('auth-storage', 'keep-me');

  let failOnce = true;
  globalThis.localStorage = {
    get length() {
      return store.size;
    },
    key(i) {
      return [...store.keys()][i] ?? null;
    },
    getItem(k) {
      return store.has(k) ? store.get(k) : null;
    },
    setItem(k, v) {
      if (failOnce && k === 'auth-storage' && String(v).includes('new')) {
        failOnce = false;
        const err = new Error('quota');
        err.name = 'QuotaExceededError';
        throw err;
      }
      store.set(k, String(v));
    },
    removeItem(k) {
      store.delete(k);
    },
  };

  const safe = createSafeLocalStorage();
  assert.doesNotThrow(() => safe.setItem('auth-storage', JSON.stringify({ state: { new: 1 } })));
  assert.equal(store.has('galgame-allsteps-sess1'), false);
  assert.equal(store.has('browsing_history_v1:guest'), false);
  assert.match(String(store.get('auth-storage')), /new/);
});

test('purgeDisposableLocalStorage_不得删除auth-storage', () => {
  const store = new Map([
    ['auth-storage', 'auth'],
    ['galgame-allsteps-x', 'big'],
    ['funloom.language', 'zh'],
  ]);
  globalThis.localStorage = {
    get length() {
      return store.size;
    },
    key(i) {
      return [...store.keys()][i] ?? null;
    },
    getItem(k) {
      return store.has(k) ? store.get(k) : null;
    },
    setItem(k, v) {
      store.set(k, String(v));
    },
    removeItem(k) {
      store.delete(k);
    },
  };
  const removed = purgeDisposableLocalStorage();
  assert.ok(removed >= 1);
  assert.equal(store.get('auth-storage'), 'auth');
  assert.equal(store.get('funloom.language'), 'zh');
  assert.equal(store.has('galgame-allsteps-x'), false);
});

test('useAuthStore_须接入safeLocalStorage与sanitize', () => {
  const src = read('src/store/useAuthStore.ts');
  assert.match(src, /createSafeLocalStorage/);
  assert.match(src, /sanitizeUserForClient/);
  assert.match(src, /slimUserForPersist/);
  assert.match(src, /partialize:\s*\(state\)\s*=>/);
  assert.doesNotMatch(src, /storage:\s*createJSONStorage\(\(\)\s*=>\s*localStorage\)/);
});
