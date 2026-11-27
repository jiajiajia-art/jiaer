/**
 * 运营中心应能进入评论管理（与内容举报同属内容审核区）。
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const read = (p) => readFileSync(join(root, p), 'utf8');

test('运营中心_侧栏与路由应包含评论管理', () => {
  const nav = read('src/components/admin-shell/adminNavigation.tsx');
  const panel = read('src/page/operator/OperatorPanel.tsx');
  const app = read('src/App.tsx');

  assert.match(nav, /key: 'comments'/);
  assert.match(nav, /\/operator\/comments/);
  assert.match(panel, /\/operator\/comments/);
  assert.match(panel, /CommentAdminManager/);
  assert.match(panel, /activeTab === 'comments'/);
  assert.match(app, /path="\/operator\/comments"/);
});

test('CommentAdminManager_机审降级文案应识别缺密钥', () => {
  const src = read('src/components/admin/CommentAdminManager.tsx');
  assert.match(src, /machine_unavailable/);
  assert.match(src, /WECHAT_MINI_/);
  assert.match(src, /机器暂时没检成/);
  assert.doesNotMatch(src, /\balert\s*\(/);
});
