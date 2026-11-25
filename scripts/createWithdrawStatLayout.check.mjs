/**
 * 提现入口：从 Create 页 KK 币统计行迁移到独立创作激励页面。
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { resolveCreatorWithdrawAction } from '../src/lib/creatorEarningsView.ts';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const read = (rel) => readFileSync(join(root, rel), 'utf8');

test('Create_KK币统计行不再展示提现且新页面复用提现流程', () => {
  const createCss = read('src/page/Create.module.css');
  const create = read('src/page/Create.tsx');
  const incentive = read('src/page/CreatorIncentive.tsx');
  const incentiveCss = read('src/page/CreatorIncentive.module.css');

  assert.doesNotMatch(create, /primaryStatWithdrawLink|primaryStatLabelSep/);
  assert.doesNotMatch(createCss, /\.primaryStatWithdrawLink\s*\{|\.primaryStatLabelSep\s*\{/);
  // 提现改由创作者中心的收益总览发起：CreatorEarningsOverview.onWithdraw → CreatorEarningsWithdrawalModal
  assert.match(incentive, /<CreatorEarningsWithdrawalModal/);
  assert.match(incentive, /onWithdraw=\{\(\) => setWithdrawOpen\(true\)\}/);
  assert.match(incentiveCss, /\.withdrawButton\s*\{[\s\S]*?min-height:\s*44px/);
  assert.match(incentiveCss, /\.settlementGrid\s*\{[\s\S]*?grid-template-columns:\s*repeat\(4,/);
  assert.doesNotMatch(
    incentiveCss,
    /@media \(max-width: 640px\)[\s\S]*?\.withdrawButton\s*\{[^}]*width:\s*100%/,
  );
});

test('未签约只能提取KK_签约才可人民币提现', () => {
  assert.equal(
    resolveCreatorWithdrawAction({
      profileComplete: true,
      availableCents: 50000,
      cashWithdrawEnabled: false,
    }),
    'exchange',
  );
  assert.equal(
    resolveCreatorWithdrawAction({
      profileComplete: true,
      availableCents: 50000,
      cashWithdrawEnabled: true,
    }),
    'withdraw',
  );
  const overview = read('src/components/CreatorEarnings/CreatorEarningsOverview.tsx');
  const modal = read('src/components/CreatorEarnings/CreatorEarningsWithdrawalModal.tsx');
  const incentive = read('src/page/CreatorIncentive.tsx');
  const zh = read('src/i18n/locales/zh.json');
  assert.match(overview, /unsignedShareHint/);
  assert.match(overview, /overviewActionsSingle/);
  assert.match(overview, /cashShareEnabled \? \(/);
  assert.match(modal, /exchangeBodyUnsigned/);
  assert.match(modal, /cashWithdrawEnabled/);
  assert.match(incentive, /cashWithdrawEnabled=\{cashShareEnabled\}/);
  assert.match(incentive, /cashShareEnabled && profileOpen/);
  assert.match(zh, /unsignedShareHint/);
  assert.match(zh, /exchangeBodyUnsigned/);
});

test('等级权益弹窗_边距加宽且未签约提示可提KK', () => {
  const modal = read('src/components/CreatorBenefits/CreatorBenefitRulesModal.tsx');
  const css = read('src/components/CreatorBenefits/CreatorBenefitRulesModal.module.css');
  const zh = JSON.parse(read('src/i18n/locales/zh.json'));

  assert.match(modal, /styles\.tableScroll/);
  assert.match(modal, /guideUnsignedBanner/);
  // 功能注释：1～3 级展示真实分成比例；未签约 10% KK 只走提示条，不改写等级列
  assert.doesNotMatch(modal, /guideKkOnly|item\.cashShare/);
  assert.match(modal, /editorRatio:\s*'10%'[\s\S]*editorRatio:\s*'12%'[\s\S]*editorRatio:\s*'15%'/);
  assert.match(css, /\.unsignedBanner\s*\{[\s\S]*?padding:\s*1rem/);
  assert.match(css, /\.dialog\s*\{[\s\S]*?padding:\s*2rem/);
  assert.match(css, /border-left:\s*3px solid/);
  assert.equal(
    zh.creatorBenefits.guideUnsignedBanner,
    '未签约无人民币分成，可在创作者中心直接按 10% 提取 KK币；签约请加入官方群联系管理员开通。',
  );
  assert.match(zh.creatorBenefits.guideDescription, /每季度按有效量评定等级/);
  assert.doesNotMatch(zh.creatorBenefits.guideDescription, /保底/);
  assert.doesNotMatch(zh.creatorBenefits.guideDescription, /未签约/);
});

test('后台创作者收益列表应展示KK币提取记录', () => {
  const manager = read('src/components/WithdrawAdminManager.tsx');
  const api = read('src/api/creatorEarnings/operatorCreatorEarningsApi.ts');
  const csv = read('src/lib/creatorEarningsCsv.ts');
  assert.match(manager, /KK币提取/);
  assert.match(manager, /kk_exchange/);
  assert.match(manager, /creatorRecordId/);
  assert.match(api, /kk_exchange/);
  assert.match(csv, /KK币提取/);
});
