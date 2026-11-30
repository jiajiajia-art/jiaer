import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';

const viewModule = await import('../src/lib/creatorEarningsView.ts').catch(() => ({}));

test('withdraw action routes by profile active request and available gross', () => {
  assert.equal(typeof viewModule.resolveCreatorWithdrawAction, 'function');
  assert.equal(viewModule.resolveCreatorWithdrawAction({ profileComplete: false, availableCents: 12000 }), 'profile');
  assert.equal(viewModule.resolveCreatorWithdrawAction({ profileComplete: false, activeStatus: 'pending', availableCents: 12000 }), 'status');
  assert.equal(viewModule.resolveCreatorWithdrawAction({ profileComplete: true, activeStatus: 'pending', availableCents: 12000 }), 'status');
  assert.equal(viewModule.resolveCreatorWithdrawAction({ profileComplete: true, activeStatus: 'approved', availableCents: 12000 }), 'status');
  assert.equal(viewModule.resolveCreatorWithdrawAction({ profileComplete: true, availableCents: 12000 }), 'withdraw');
  assert.equal(viewModule.resolveCreatorWithdrawAction({ profileComplete: true, availableCents: 6800 }), 'exchange');
  assert.equal(viewModule.resolveCreatorWithdrawAction({ profileComplete: true, availableCents: 0 }), 'exchange');
});

test('creator work accounts merge with existing work titles by file id', () => {
  assert.equal(typeof viewModule.mergeCreatorWorkEarnings, 'function');
  const accounts = [{ fileId: 'work-1', workType: 'TXT', cumulativeYuan: '12.34' }];
  const works = [{ file_id: 'work-1', title: '再见白月光', is_public: 0 }];
  assert.equal(viewModule.mergeCreatorWorkEarnings(accounts, works)[0].title, '再见白月光');
  assert.equal(viewModule.mergeCreatorWorkEarnings(accounts, works)[0].isPublished, false);
  assert.equal(viewModule.mergeCreatorWorkEarnings(accounts, [])[0].title, '未命名作品');
  assert.equal(viewModule.mergeCreatorWorkEarnings(accounts, [])[0].isPublished, true);
  assert.equal(
    viewModule.mergeCreatorWorkEarnings(
      [{ fileId: 'app-1', workType: 'SDK' }],
      [],
      [{ appId: 'app-1', name: 'Avalon' }],
    )[0].title,
    'Avalon',
  );
});

test('creator work earnings paginate five items and clamp out-of-range pages', () => {
  assert.equal(viewModule.CREATOR_WORK_PAGE_SIZE, 5);
  assert.equal(typeof viewModule.getCreatorWorkPage, 'function');
  const works = Array.from({ length: 11 }, (_, index) => ({ fileId: `work-${index + 1}` }));
  assert.deepEqual(viewModule.getCreatorWorkPage(works, 1), {
    page: 1,
    totalPages: 3,
    items: works.slice(0, 5),
  });
  assert.deepEqual(viewModule.getCreatorWorkPage(works, 2), {
    page: 2,
    totalPages: 3,
    items: works.slice(5, 10),
  });
  assert.deepEqual(viewModule.getCreatorWorkPage(works, 99), {
    page: 3,
    totalPages: 3,
    items: works.slice(10),
  });
  assert.deepEqual(viewModule.getCreatorWorkPage([], 2), {
    page: 1,
    totalPages: 1,
    items: [],
  });
});

test('delisted work available earnings are not shown as currently withdrawable', () => {
  assert.equal(typeof viewModule.getCreatorWorkAvailableYuan, 'function');
  assert.equal(
    viewModule.getCreatorWorkAvailableYuan({ availableYuan: '0.01', isPublished: false }),
    '0.00',
  );
  assert.equal(
    viewModule.getCreatorWorkAvailableYuan({ availableYuan: '0.01', isPublished: true }),
    '0.01',
  );
});

test('money bank and chart helpers keep display rules stable', () => {
  assert.equal(viewModule.formatYuan('128.6'), '¥128.60');
  assert.equal(viewModule.formatYuan('invalid'), '¥0.00');
  assert.equal(viewModule.formatCreatorShareRatio(0.2), '20%');
  assert.equal(viewModule.formatCreatorShareRatio(0.755), '75.5%');
  assert.equal(viewModule.maskBankAccount('6222020202020202020'), '中国银行卡（尾号 2020）');
  assert.deepEqual(viewModule.visibleTrendSeries([
    { editorGrossYuan: '0.00', customGrossYuan: '4.00', sdkGrossYuan: '0.00' },
  ]), ['custom']);
});

test('withdrawal records sort newest first and mobile cards expose amount status time', () => {
  assert.equal(typeof viewModule.sortCreatorWithdrawalsNewestFirst, 'function');
  assert.equal(typeof viewModule.buildCreatorWithdrawalMobileCard, 'function');
  const sorted = viewModule.sortCreatorWithdrawalsNewestFirst([
    { recordId: 'old', createdAt: '2026-01-01T00:00:00.000Z' },
    { recordId: 'new', createdAt: '2026-03-01T00:00:00.000Z' },
    { recordId: 'mid', createdAt: '2026-02-01T00:00:00.000Z' },
  ]);
  assert.deepEqual(sorted.map((item) => item.recordId), ['new', 'mid', 'old']);

  const labels = {
    recordType: '记录类型',
    shareAmount: '分成金额/KK币',
    tax: '扣税',
    arrivalAmount: '到账金额',
    statusTime: '状态时间 / 原因',
    kkExchange: 'KK币提取',
    cnyWithdraw: '人民币提现',
    statusMap: { pending: '审核中', paid: '已打款', completed: '已到账', rejected: '已驳回' },
  };
  const cny = viewModule.buildCreatorWithdrawalMobileCard({
    type: 'withdrawal',
    recordId: 'w1',
    status: 'pending',
    createdAt: '2026-03-01T08:00:00.000Z',
    grossYuan: '128.50',
    incomeTaxYuan: '10.00',
    payoutYuan: '118.50',
  }, labels, 'zh-CN');
  assert.equal(cny.amount, '¥128.50');
  assert.equal(cny.status, '审核中');
  assert.match(cny.time, /2026/);
  assert.ok(cny.details.some((field) => field.key === 'recordType' && field.value === '人民币提现'));
  assert.ok(cny.details.some((field) => field.key === 'tax' && field.value === '¥10.00'));
  assert.ok(cny.details.some((field) => field.key === 'arrivalAmount' && field.value === '¥118.50'));
  assert.equal(cny.details.some((field) => field.key === 'shareAmount'), false);

  const kk = viewModule.buildCreatorWithdrawalMobileCard({
    type: 'kk_exchange',
    recordId: 'k1',
    status: 'completed',
    createdAt: '2026-03-02T08:00:00.000Z',
    grossYuan: '50.00',
    creditedKkMinor: 5000,
  }, labels, 'zh-CN');
  assert.equal(kk.amount, '50.00 KK');
  assert.equal(kk.status, '已到账');
  assert.ok(kk.details.some((field) => field.key === 'shareAmount' && field.value === '¥50.00'));
  assert.ok(kk.details.some((field) => field.key === 'arrivalAmount' && field.value === '50.00 KK'));
});

test('withdrawal tab uses expandable mobile cards and keeps desktop table', () => {
  const modal = fs.readFileSync('src/components/CreatorEarnings/CreatorEarningsRecordsModal.tsx', 'utf8');
  const css = fs.readFileSync('src/components/CreatorEarnings/CreatorEarnings.module.css', 'utf8');
  const zh = JSON.parse(fs.readFileSync('src/i18n/locales/zh.json', 'utf8'));
  assert.match(modal, /sortCreatorWithdrawalsNewestFirst/);
  assert.match(modal, /buildCreatorWithdrawalMobileCard/);
  assert.match(modal, /withdrawalMobile/);
  assert.match(modal, /withdrawalDesktop/);
  assert.match(modal, /creatorCenter\.viewDetails/);
  assert.match(modal, /creatorCenter\.collapse/);
  assert.match(modal, /withdrawals\.length === 0/);
  assert.match(modal, /creatorCenter\.withdrawalsEmpty/);
  // 空状态不得再渲染空表头
  assert.doesNotMatch(modal, /withdrawals\.length === 0 &&[\s\S]*tableWrap/);
  assert.match(css, /\.withdrawalDesktop\s*\{[\s\S]*display:\s*block/);
  assert.match(css, /\.withdrawalMobile\s*\{[\s\S]*display:\s*none/);
  assert.match(css, /@media\s*\(max-width:\s*768px\)[\s\S]*\.withdrawalDesktop\s*\{[\s\S]*display:\s*none/);
  assert.match(css, /@media\s*\(max-width:\s*768px\)[\s\S]*\.withdrawalMobile\s*\{[\s\S]*display:\s*flex/);
  assert.match(css, /overflow-x:\s*hidden/);
  assert.equal(zh.creatorCenter.withdrawalsEmpty, '暂无提现记录');
  assert.equal(zh.creatorCenter.collapse, '收起');
  assert.equal(zh.creatorCenter.viewDetails, '查看详情');
});

test('creator trend keeps daily points while adapting visible date labels', () => {
  assert.equal(typeof viewModule.buildCreatorTrendTicks, 'function');
  assert.equal(typeof viewModule.formatCreatorTrendAxisDate, 'function');
  assert.equal(typeof viewModule.formatCreatorTrendTooltipDate, 'function');
  const buckets = Array.from({ length: 30 }, (_, index) => (
    `2026-10-${String(index + 1).padStart(2, '0')}`
  ));
  const ticks = viewModule.buildCreatorTrendTicks(buckets, '30d');
  assert.equal(ticks[0], '2026-10-01');
  assert.equal(ticks.at(-1), '2026-10-30');
  assert.ok(ticks.length >= 6 && ticks.length <= 8);
  assert.equal(viewModule.formatCreatorTrendAxisDate('2026-10-27', '30d'), '10/27');
  assert.equal(viewModule.formatCreatorTrendAxisDate('2026-10-27', '1y'), '2026/10');
  assert.equal(viewModule.formatCreatorTrendTooltipDate('2026-10-27'), '2026年10月27日');
});

test('query builder omits empty filters and encodes work ids', () => {
  assert.equal(viewModule.buildCreatorEarningsQuery({ period: '30d', granularity: 'daily' }), 'period=30d&granularity=daily');
  assert.equal(
    viewModule.buildCreatorEarningsQuery({ page: 2, pageSize: 20, fileId: 'work/a b' }),
    'page=2&pageSize=20&fileId=work%2Fa+b',
  );
});

test('idempotency helper reuses one key until caller clears it', () => {
  let calls = 0;
  const factory = () => `key-${++calls}`;
  const first = viewModule.ensureCreatorEarningIdempotencyKey(null, factory);
  const retry = viewModule.ensureCreatorEarningIdempotencyKey(first, factory);
  assert.equal(first, 'key-1');
  assert.equal(retry, first);
  assert.equal(calls, 1);
});

test('creator earnings API exposes the approved read and write surface', () => {
  const source = fs.readFileSync('src/api/creatorEarnings/creatorEarningsApi.ts', 'utf8');
  for (const method of [
    'getOverview', 'listWorks', 'listLedger', 'listWithdrawals',
    'createWithdrawal', 'exchangeKk',
  ]) assert.match(source, new RegExp(`${method}\\s*:`));
  assert.match(source, /\/auth\/creator-earnings\/overview/);
  assert.match(source, /\/auth\/creator-earnings\/ledger/);
  assert.match(source, /\{\s*idempotencyKey\s*\}/);
  assert.match(source, /qualifiedKkTotal:\s*string/);
  assert.match(source, /unqualifiedKkTotal:\s*string/);
  const ledgerItem = source.match(/export interface CreatorEarningLedgerItem \{[\s\S]*?\n\}/)?.[0] || '';
  assert.match(ledgerItem, /rechargeKkMinorTotal:\s*number/);
  assert.match(ledgerItem, /tokenCostKkMinorTotal:\s*number/);
  for (const privateField of [
    'sourceBusinessId', 'shareRatioX10000', 'creatorEarningYuan',
    'walletAllocations', 'pricingSnapshot', 'aiUsage',
  ]) assert.doesNotMatch(ledgerItem, new RegExp(privateField), privateField);
});

test('earning records show only recharge KK revenue and multiplied token cost', () => {
  const source = fs.readFileSync('src/components/CreatorEarnings/CreatorEarningsRecordsModal.tsx', 'utf8');
  const card = source.match(/const CreatorLedgerCard[\s\S]*?\n};/)?.[0] || '';
  assert.match(source, /creatorCenter\.rechargeKk/);
  assert.match(source, /creatorCenter\.tokenCost/);
  assert.match(source, /item\.rechargeKkMinorTotal/);
  assert.match(source, /item\.tokenCostKkMinorTotal/);
  assert.doesNotMatch(card, /createdAt|formatTime/);
  for (const forbidden of [
    '查看计算明细', '作者分成（税前）', '当笔分成比例', '平台承担 AI 成本',
    'Token 用量', '失败/重试', 'KK币核销来源',
  ]) assert.doesNotMatch(source, new RegExp(forbidden), forbidden);
});

test('work details mount with the requested filter and ignore stale responses', () => {
  const page = fs.readFileSync('src/page/CreatorIncentive.tsx', 'utf8');
  const modal = fs.readFileSync('src/components/CreatorEarnings/CreatorEarningsRecordsModal.tsx', 'utf8');
  assert.match(page, /recordsOpen\s*&&[\s\S]*<CreatorEarningsRecordsModal/);
  assert.match(modal, /useRef/);
  assert.match(modal, /requestVersionRef/);
  assert.match(modal, /requestVersion\s*===\s*requestVersionRef\.current/);
});

test('creator center mounts real earnings sections and keeps promotion after works', () => {
  const source = fs.readFileSync('src/page/CreatorIncentive.tsx', 'utf8');
  assert.doesNotMatch(source, /WithdrawFlowModal/);
  for (const component of [
    'CreatorEarningsOverview', 'CreatorEarningsTrend', 'CreatorWorkEarnings',
    'CreatorEarningsWithdrawalModal', 'CreatorEarningsRecordsModal', 'CreatorProfileModal',
  ]) assert.match(source, new RegExp(`<${component}`), component);
  assert.ok(source.indexOf('<CreatorWorkEarnings') < source.indexOf('promotion-incentive-title'));
});

test('trend uses Recharts and modal flow preserves idempotency and submit locking', () => {
  const trend = fs.readFileSync('src/components/CreatorEarnings/CreatorEarningsTrend.tsx', 'utf8');
  for (const component of ['ResponsiveContainer', 'LineChart', 'XAxis', 'YAxis', 'Tooltip', 'Legend', 'Line']) {
    assert.match(trend, new RegExp(component), component);
  }
  assert.doesNotMatch(trend, /granularityControl/);
  assert.doesNotMatch(trend, /onGranularityChange/);
  assert.doesNotMatch(trend, />每日</);
  assert.doesNotMatch(trend, />每月</);
  assert.match(trend, /buildCreatorTrendTicks/);
  assert.match(trend, /formatCreatorTrendTooltipDate/);
  const modal = fs.readFileSync('src/components/CreatorEarnings/CreatorEarningsWithdrawalModal.tsx', 'utf8');
  assert.match(modal, /ensureCreatorEarningIdempotencyKey/);
  assert.match(modal, /disabled=\{submitting/);
  for (const state of ['profile', 'status', 'withdraw', 'exchange']) assert.match(modal, new RegExp(state));
});

test('creator earnings styles include desktop and mobile interaction contracts', () => {
  const css = fs.readFileSync('src/components/CreatorEarnings/CreatorEarnings.module.css', 'utf8');
  assert.match(css, /@media\s*\(max-width:\s*768px\)/);
  assert.match(css, /min-height:\s*44px/);
  assert.match(css, /overflow-y:\s*auto/);
  assert.match(css, /\.chartWrap[\s\S]*min-height:/);
  assert.match(css, /\.modalActions[\s\S]*position:\s*sticky/);
});

test('creator center matches the approved page hierarchy and hides global mobile chrome', () => {
  const page = fs.readFileSync('src/page/CreatorIncentive.tsx', 'utf8');
  const css = fs.readFileSync('src/page/CreatorIncentive.module.css', 'utf8');
  assert.match(page, /import CenteredPageHeader from/);
  assert.match(page, /<CenteredPageHeader[\s\S]*?title=\{t\('create\.accountCreatorIncentive'\)\}/);
  assert.match(page, /className=\{styles\.desktopChrome\}/);
  assert.match(page, /<CreatorBenefitRulesModal/);
  assert.doesNotMatch(page, />续</);
  assert.match(css, /@media\s*\(max-width:\s*768px\)[\s\S]*\.desktopChrome\s*\{[\s\S]*display:\s*none/);
});

test('earnings overview follows the hero metrics actions and records layout', () => {
  const source = fs.readFileSync('src/components/CreatorEarnings/CreatorEarningsOverview.tsx', 'utf8');
  for (const hook of [
    'overviewHero', 'overviewMetrics', 'overviewActions', 'recordsLink',
    'creatorCenter.pendingToday', 'creatorCenter.frozen', 'creatorCenter.paidNet',
    'creatorCenter.yesterday', 'creatorCenter.month', 'creatorCenter.cumulativePretax', 'creatorCenter.shareRules',
  ]) assert.match(source, new RegExp(hook), hook);
  assert.match(source, /editorShareRatio/);
  assert.match(source, /customShareRatio/);
  assert.match(source, /TXT/);
  assert.match(source, /creatorCenter\.customShort/);
  assert.doesNotMatch(source, /CREATOR REVENUE/);
});

test('creator benefit rules are shared and fit every level on mobile without scrolling', () => {
  const componentPath = 'src/components/CreatorBenefits/CreatorBenefitRulesModal.tsx';
  const cssPath = 'src/components/CreatorBenefits/CreatorBenefitRulesModal.module.css';
  assert.equal(fs.existsSync(componentPath), true, 'shared rules modal component');
  assert.equal(fs.existsSync(cssPath), true, 'shared rules modal styles');
  const component = fs.readFileSync(componentPath, 'utf8');
  const css = fs.readFileSync(cssPath, 'utf8');
  const benefitsPage = fs.readFileSync('src/page/CreatorBenefits.tsx', 'utf8');
  for (const level of ['guideLevel1', 'guideLevel2', 'guideLevel3', 'guideLevel4', 'guideLevel5', 'guideSpecial']) {
    assert.match(component, new RegExp(level), level);
  }
  assert.match(benefitsPage, /<CreatorBenefitRulesModal/);
  assert.match(css, /@media\s*\(max-width:\s*768px\)/);
  assert.match(css, /table-layout:\s*fixed/);
  assert.match(css, /overflow:\s*hidden/);
  assert.doesNotMatch(css, /overflow-x:\s*auto/);
});

test('empty trend is compact while populated charts retain the full canvas', () => {
  const trend = fs.readFileSync('src/components/CreatorEarnings/CreatorEarningsTrend.tsx', 'utf8');
  const css = fs.readFileSync('src/components/CreatorEarnings/CreatorEarnings.module.css', 'utf8');
  assert.match(trend, /chartEmptyCompact/);
  assert.match(trend, /creatorCenter\.trendEmptyHint/);
  assert.match(trend, /IoStatsChartOutline/);
  assert.match(css, /\.chartEmptyCompact\s*\{[\s\S]*min-height:\s*140px/);
  assert.match(css, /\.chartWrap\s*\{[\s\S]*min-height:\s*220px/);
});

test('work earnings keep a clean three-column hierarchy on mobile', () => {
  const work = fs.readFileSync('src/components/CreatorEarnings/CreatorWorkEarnings.tsx', 'utf8');
  const css = fs.readFileSync('src/components/CreatorEarnings/CreatorEarnings.module.css', 'utf8');
  assert.match(work, /workColumns/);
  assert.match(work, /creatorCenter\.chargedKk/);
  assert.match(work, /creatorCenter\.qualifiedKk/);
  assert.doesNotMatch(work, /未参与 \{work\.unqualifiedKkTotal\}/);
  assert.match(work, /creatorCenter\.workCount/);
  assert.match(work, /className=\{styles\.workDetailsButton\}/);
  assert.doesNotMatch(work, /每部作品的累计消费与税前分成/);
  assert.match(css, /\.workDetailsButton\s*\{[\s\S]*white-space:\s*nowrap/);
  assert.match(css, /@media\s*\(max-width:\s*768px\)[\s\S]*\.workItem\s*\{[\s\S]*grid-template-columns:\s*minmax\(0,\s*1fr\)\s+auto\s+auto/);
});

test('work selector keeps a draft choice until explicit confirmation', () => {
  const modalPath = 'src/components/CreatorEarnings/CreatorWorkSelectModal.tsx';
  assert.equal(fs.existsSync(modalPath), true, 'work selector modal');
  const modal = fs.readFileSync(modalPath, 'utf8');
  const trend = fs.readFileSync('src/components/CreatorEarnings/CreatorEarningsTrend.tsx', 'utf8');
  assert.match(modal, /draftFileId/);
  assert.match(modal, /setDraftFileId\(value\)/);
  assert.match(modal, /onConfirm\(draftFileId\)/);
  assert.match(modal, /creatorCenter\.selectedNow/);
  assert.match(modal, /common\.cancel/);
  assert.match(modal, /common\.confirm/);
  assert.match(trend, /CreatorWorkSelectModal/);
  assert.match(trend, /workSelectOpen/);
  assert.doesNotMatch(trend, /<select value=\{fileId\}/);
});

test('withdrawal modal renders titled work sources bank account and in-place audit state', () => {
  const modal = fs.readFileSync('src/components/CreatorEarnings/CreatorEarningsWithdrawalModal.tsx', 'utf8');
  const shell = fs.readFileSync('src/components/CreatorEarnings/CreatorEarningsModalShell.tsx', 'utf8');
  for (const hook of ['workTitles', 'bankCard', 'bankBranch', 'submittedWithdrawal', 'setSubmittedWithdrawal']) {
    assert.match(modal, new RegExp(hook), hook);
  }
  assert.match(modal, /workTitles\[item\.fileId\]\s*\|\|\s*item\.fileId/);
  assert.match(modal, /creatorCenter\.submittedWaiting/);
  assert.match(modal, /creatorCenter\.accepted/);
  assert.match(modal, /creatorCenter\.expectedArrival/);
  assert.match(modal, /creatorCenter\.backToCenter/);
  assert.match(modal, /creatorCenter\.exchangeBody/);
  assert.match(modal, /creatorCenter\.exchangeKk/);
  assert.match(modal, /creatorCenter\.keepAccumulating/);
  assert.match(modal, /disabled=\{submitting/);
  assert.match(modal, /closeDisabled=\{submitting\}/);
  assert.match(shell, /disabled=\{closeDisabled\}/);
});

test('creator center passes work titles and payout account into withdrawal modal', () => {
  const page = fs.readFileSync('src/page/CreatorIncentive.tsx', 'utf8');
  assert.match(page, /<CreatorEarningsWithdrawalModal[\s\S]*workTitles=\{workTitles\}/);
  assert.match(page, /bankCard=\{profile\.bankCard\}/);
  assert.match(page, /bankBranch=\{profile\.bankBranch\}/);
});

test('share ratio copy matches immutable consumption-time earning snapshots', () => {
  const locale = fs.readFileSync('src/i18n/locales/zh.json', 'utf8');
  const admin = fs.readFileSync('src/components/ShareRatioAdminManager.tsx', 'utf8');
  assert.match(locale, /消费发生时的分成比例/);
  assert.doesNotMatch(locale, /结算时的当前比例/);
  assert.match(admin, /后续新产生的收益/);
  assert.doesNotMatch(admin, /当前未结算及后续收益将按新比例计算/);
});
