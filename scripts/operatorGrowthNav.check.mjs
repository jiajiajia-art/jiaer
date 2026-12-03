/**
 * 运营中心 · 增长运营侧栏：补回活动运营入口，并固定菜单顺序。
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const read = (p) => readFileSync(join(root, p), 'utf8');

/** 取出 operator-growth 分组 items 源码片段，便于断言顺序。 */
const extractOperatorGrowthItems = (navSource) => {
  const groupStart = navSource.indexOf("key: 'operator-growth'");
  assert.ok(groupStart >= 0, '应存在 operator-growth 分组');
  const itemsStart = navSource.indexOf('items: [', groupStart);
  assert.ok(itemsStart > groupStart, 'operator-growth 应有 items');
  const nextGroup = navSource.indexOf("key: 'operator-content'", itemsStart);
  assert.ok(nextGroup > itemsStart, '应能定位到下一分组');
  return navSource.slice(itemsStart, nextGroup);
};

test('增长运营_侧栏应含活动运营且顺序为活动招募推广者推广旧', () => {
  const nav = read('src/components/admin-shell/adminNavigation.tsx');
  const growthItems = extractOperatorGrowthItems(nav);

  assert.match(growthItems, /key: 'activities'/);
  assert.match(growthItems, /\/operator\/activities/);
  assert.match(growthItems, /TrophyOutlined/);
  assert.match(growthItems, /活动运营/);

  const activitiesAt = growthItems.indexOf("key: 'activities'");
  const recruitmentAt = growthItems.indexOf("key: 'recruitment'");
  const promotersAt = growthItems.indexOf("key: 'promoters'");
  const promotionsAt = growthItems.indexOf("key: 'promotions'");

  assert.ok(activitiesAt >= 0, '应有活动运营');
  assert.ok(recruitmentAt > activitiesAt, '用户招募应在活动运营之后');
  assert.ok(promotersAt > recruitmentAt, '推广者应在用户招募之后');
  assert.ok(promotionsAt > promotersAt, '推广活动（旧）应在推广者之后');
  assert.match(growthItems, /推广活动（旧）/);
});

test('活动运营_路由与面板仍挂接原活动管理页', () => {
  const app = read('src/App.tsx');
  const panel = read('src/page/operator/OperatorPanel.tsx');

  assert.match(app, /path="\/operator\/activities"/);
  assert.match(panel, /\/operator\/activities/);
  assert.match(panel, /activeTab === 'activities'/);
  assert.match(panel, /ActivityAdminManager/);
});
