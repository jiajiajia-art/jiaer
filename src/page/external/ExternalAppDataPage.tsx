import { useEffect, useState } from 'react';
import {
  MdAutoAwesome,
  MdDiamond,
  MdPeople,
  MdReceiptLong,
  MdRefresh,
} from 'react-icons/md';
import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useNavigate, useParams } from 'react-router-dom';
import Navbar from '../../components/Layout/Navbar';
import MobileBottomNav from '../../components/Layout/MobileBottomNav';
import DeveloperPageHeader from '../../components/Layout/DeveloperPageHeader';
import DeveloperThemeProvider from '../../components/Layout/DeveloperThemeProvider';
import Pagination from '../../components/Pagination';
import {
  externalSdkApi,
  type ExternalDeveloperApp,
  type ExternalDeveloperAppAiTrace,
  type ExternalDeveloperAppDiamondLedgerEntry,
  type ExternalDeveloperAppDiamondLedgerSummary,
  type ExternalDeveloperAppRechargeOrder,
  type ExternalDeveloperAppRechargeSummary,
  type ExternalDeveloperAppUserLink,
  type ExternalDeveloperFunloomUser,
} from '../../api/externalSdkApi';
import { getApiErrorMessage } from '../../utils/error';
import styles from './DeveloperExternalGames.module.css';
import workspace from '../DeveloperWorkspace.module.css';

type DataSection = 'userLinks' | 'rechargeOrders' | 'diamondLedger' | 'aiTraces';
const DATA_PAGE_SIZE = 10;

interface UserLinksState {
  loading: boolean;
  loaded: boolean;
  error: string;
  links: ExternalDeveloperAppUserLink[];
  total: number;
  page: number;
  pageSize: number;
}

interface RechargeOrdersState {
  loading: boolean;
  loaded: boolean;
  error: string;
  orders: ExternalDeveloperAppRechargeOrder[];
  summary?: ExternalDeveloperAppRechargeSummary;
  total: number;
  page: number;
  pageSize: number;
}

interface DiamondLedgerState {
  loading: boolean;
  loaded: boolean;
  error: string;
  entries: ExternalDeveloperAppDiamondLedgerEntry[];
  summary?: ExternalDeveloperAppDiamondLedgerSummary;
  total: number;
  page: number;
  pageSize: number;
}

interface AiTracesState {
  loading: boolean;
  loaded: boolean;
  error: string;
  traces: ExternalDeveloperAppAiTrace[];
  total: number;
  page: number;
  pageSize: number;
}

function formatDate(value?: string) {
  if (!value) return '-';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

function formatDateTime(value?: string) {
  if (!value) return '-';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return `${formatDate(value)} ${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`;
}

function getFunloomAccountLabel(user: ExternalDeveloperFunloomUser) {
  return user.nickname || user.userCode || user.maskedPhone || user.userId;
}

function formatPaymentAmount(value?: number | null) {
  if (value === undefined || value === null) return '-';
  return `¥${(Number(value) / 100).toFixed(2)}`;
}

function formatDiamondDelta(value?: number | null) {
  if (value === undefined || value === null) return '-';
  const numeric = Number(value);
  return numeric > 0 ? `+${numeric}` : `${numeric}`;
}

function formatUsage(usage?: Record<string, unknown> | null) {
  if (!usage) return '-';
  const totalTokens = usage.total_tokens ?? usage.totalTokens;
  if (typeof totalTokens === 'number') return `${totalTokens} tokens`;
  return Object.keys(usage).length > 0 ? '有记录' : '-';
}

function formatStatus(value?: string | null) {
  const status = String(value || '').trim();
  const labels: Record<string, string> = {
    active: '启用',
    inactive: '停用',
    created: '已创建',
    pending: '待支付',
    paid: '已支付',
    failed: '失败',
    expired: '已过期',
    succeeded: '成功',
    processing: '处理中',
  };
  return labels[status] || status || '-';
}

function getTotalPages(total: number, pageSize: number) {
  return Math.max(1, Math.ceil(Math.max(0, total) / Math.max(1, pageSize)));
}

function getPageFromOffset(offset?: number, limit?: number) {
  const safeLimit = Math.max(1, Number(limit) || DATA_PAGE_SIZE);
  return Math.floor(Math.max(0, Number(offset) || 0) / safeLimit) + 1;
}

function formatCurrencyChartValue(value: unknown) {
  const numeric = Number(value);
  return Number.isFinite(numeric) ? `¥${numeric.toFixed(numeric >= 100 ? 0 : 2)}` : '-';
}

function formatDiamondChartValue(value: unknown) {
  const numeric = Number(value);
  return Number.isFinite(numeric) ? `${numeric} KK币` : '-';
}

function buildRechargeChartData(summary?: ExternalDeveloperAppRechargeSummary) {
  return (summary?.series ?? []).map((point) => ({
    date: point.date,
    amount: Number((Number(point.totalAmount || 0) / 100).toFixed(2)),
  }));
}

function buildDiamondChartData(summary?: ExternalDeveloperAppDiamondLedgerSummary) {
  return (summary?.series ?? []).map((point) => ({
    date: point.date,
    diamonds: Number(point.totalDiamonds || 0),
  }));
}

function formatRechargeTooltip(value: unknown, name: unknown): [string, string] {
  return [formatCurrencyChartValue(value), String(name || '')];
}

function formatDiamondTooltip(value: unknown, name: unknown): [string, string] {
  return [formatDiamondChartValue(value), String(name || '')];
}

export default function ExternalAppDataPage() {
  const navigate = useNavigate();
  const { appId = '' } = useParams<{ appId: string }>();
  const [app, setApp] = useState<ExternalDeveloperApp | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [activeSection, setActiveSection] = useState<DataSection>('userLinks');
  const [links, setLinks] = useState<UserLinksState>({
    loading: false, loaded: false, error: '', links: [], total: 0, page: 1, pageSize: DATA_PAGE_SIZE,
  });
  const [recharge, setRecharge] = useState<RechargeOrdersState>({
    loading: false, loaded: false, error: '', orders: [], total: 0, page: 1, pageSize: DATA_PAGE_SIZE,
  });
  const [ledger, setLedger] = useState<DiamondLedgerState>({
    loading: false, loaded: false, error: '', entries: [], total: 0, page: 1, pageSize: DATA_PAGE_SIZE,
  });
  const [traces, setTraces] = useState<AiTracesState>({
    loading: false, loaded: false, error: '', traces: [], total: 0, page: 1, pageSize: DATA_PAGE_SIZE,
  });

  const loadApp = async () => {
    setLoading(true);
    setError('');
    try {
      const response = await externalSdkApi.listDeveloperApps();
      const nextApp = response.data.data?.apps?.find((item) => item.appId === appId) ?? null;
      if (!nextApp) setError('外部游戏不存在、已删除或当前账号无权访问。');
      setApp(nextApp);
    } catch (requestError) {
      setError(getApiErrorMessage(requestError, '外部游戏加载失败，请稍后重试。'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadApp();
  }, [appId]);

  const loadUserLinks = async (page = 1) => {
    const safePage = Math.max(1, Math.floor(page) || 1);
    setLinks((current) => ({ ...current, loading: true, error: '', page: safePage }));
    try {
      const response = await externalSdkApi.listDeveloperAppUserLinks(appId, {
        limit: DATA_PAGE_SIZE,
        offset: (safePage - 1) * DATA_PAGE_SIZE,
      });
      const data = response.data.data;
      setLinks({
        loading: false,
        loaded: true,
        error: '',
        links: data.links ?? [],
        total: data.total ?? 0,
        page: getPageFromOffset(data.offset, data.limit),
        pageSize: data.limit || DATA_PAGE_SIZE,
      });
    } catch (requestError) {
      setLinks((current) => ({
        ...current,
        loading: false,
        error: getApiErrorMessage(requestError, '绑定用户加载失败，请稍后重试。'),
      }));
    }
  };

  const loadRechargeOrders = async (page = 1) => {
    const safePage = Math.max(1, Math.floor(page) || 1);
    setRecharge((current) => ({ ...current, loading: true, error: '', page: safePage }));
    try {
      const response = await externalSdkApi.listDeveloperAppRechargeOrders(appId, {
        limit: DATA_PAGE_SIZE,
        offset: (safePage - 1) * DATA_PAGE_SIZE,
      });
      const data = response.data.data;
      setRecharge({
        loading: false,
        loaded: true,
        error: '',
        orders: data.orders ?? [],
        summary: data.summary,
        total: data.total ?? 0,
        page: getPageFromOffset(data.offset, data.limit),
        pageSize: data.limit || DATA_PAGE_SIZE,
      });
    } catch (requestError) {
      setRecharge((current) => ({
        ...current,
        loading: false,
        error: getApiErrorMessage(requestError, '充值订单加载失败，请稍后重试。'),
      }));
    }
  };

  const loadDiamondLedger = async (page = 1) => {
    const safePage = Math.max(1, Math.floor(page) || 1);
    setLedger((current) => ({ ...current, loading: true, error: '', page: safePage }));
    try {
      const response = await externalSdkApi.listDeveloperAppDiamondLedger(appId, {
        limit: DATA_PAGE_SIZE,
        offset: (safePage - 1) * DATA_PAGE_SIZE,
      });
      const data = response.data.data;
      setLedger({
        loading: false,
        loaded: true,
        error: '',
        entries: data.entries ?? [],
        summary: data.summary,
        total: data.total ?? 0,
        page: getPageFromOffset(data.offset, data.limit),
        pageSize: data.limit || DATA_PAGE_SIZE,
      });
    } catch (requestError) {
      setLedger((current) => ({
        ...current,
        loading: false,
        error: getApiErrorMessage(requestError, '扣钻流水加载失败，请稍后重试。'),
      }));
    }
  };

  const loadAiTraces = async (page = 1) => {
    const safePage = Math.max(1, Math.floor(page) || 1);
    setTraces((current) => ({ ...current, loading: true, error: '', page: safePage }));
    try {
      const response = await externalSdkApi.listDeveloperAppAiTraces(appId, {
        limit: DATA_PAGE_SIZE,
        offset: (safePage - 1) * DATA_PAGE_SIZE,
      });
      const data = response.data.data;
      setTraces({
        loading: false,
        loaded: true,
        error: '',
        traces: data.traces ?? [],
        total: data.total ?? 0,
        page: getPageFromOffset(data.offset, data.limit),
        pageSize: data.limit || DATA_PAGE_SIZE,
      });
    } catch (requestError) {
      setTraces((current) => ({
        ...current,
        loading: false,
        error: getApiErrorMessage(requestError, 'AI trace 加载失败，请稍后重试。'),
      }));
    }
  };

  const loadSection = (section: DataSection) => {
    if (section === 'userLinks' && !links.loaded && !links.loading) void loadUserLinks();
    if (section === 'rechargeOrders' && !recharge.loaded && !recharge.loading) void loadRechargeOrders();
    if (section === 'diamondLedger' && !ledger.loaded && !ledger.loading) void loadDiamondLedger();
    if (section === 'aiTraces' && !traces.loaded && !traces.loading) void loadAiTraces();
  };

  const refreshSection = (section: DataSection) => {
    if (section === 'userLinks') void loadUserLinks(links.page);
    if (section === 'rechargeOrders') void loadRechargeOrders(recharge.page);
    if (section === 'diamondLedger') void loadDiamondLedger(ledger.page);
    if (section === 'aiTraces') void loadAiTraces(traces.page);
  };

  useEffect(() => {
    if (app) loadSection(activeSection);
  }, [app, activeSection]);

  const renderPagination = (
    state: { loading: boolean; loaded: boolean; total: number; page: number; pageSize: number },
    onPageChange: (page: number) => void,
  ) => {
    if (!state.loaded || state.total <= 0) return null;
    return (
      <div className={styles.dataPagination}>
        <span>第 {state.page} / {getTotalPages(state.total, state.pageSize)} 页，共 {state.total} 条，每页 {state.pageSize} 条</span>
        <Pagination
          className={styles.paginationControl}
          currentPage={state.page}
          totalPages={getTotalPages(state.total, state.pageSize)}
          onPageChange={onPageChange}
          disabled={state.loading}
          maxVisiblePages={5}
          summary={null}
        />
      </div>
    );
  };

  const renderRechargeOverview = () => {
    if (!recharge.loaded || recharge.error) return null;
    const chartData = buildRechargeChartData(recharge.summary);
    return (
      <div className={styles.dataOverview}>
        <div className={styles.metricStrip}>
          <div className={styles.metricItem}><span>已支付金额</span><strong>{formatPaymentAmount(recharge.summary?.totalAmount ?? 0)}</strong></div>
          <div className={styles.metricItem}><span>已支付订单</span><strong>{recharge.summary?.orderCount ?? 0}</strong></div>
        </div>
        <div className={styles.chartPanel} aria-label="已支付充值金额趋势">
          {chartData.length > 0 ? (
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={chartData} margin={{ top: 10, right: 18, bottom: 0, left: 0 }}>
                <CartesianGrid stroke="var(--color-text)" strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey="date" tick={{ fontSize: 12, fill: 'var(--color-text-muted)' }} tickMargin={8} />
                <YAxis tick={{ fontSize: 12, fill: 'var(--color-text-muted)' }} tickFormatter={formatCurrencyChartValue} width={56} />
                <Tooltip formatter={formatRechargeTooltip} labelFormatter={(label) => `日期 ${label}`} />
                <Line type="monotone" dataKey="amount" name="充值金额" stroke="var(--color-info)" strokeWidth={2.5} dot={{ r: 3 }} activeDot={{ r: 5 }} />
              </LineChart>
            </ResponsiveContainer>
          ) : <div className={styles.chartEmpty}>暂无已支付充值趋势</div>}
        </div>
      </div>
    );
  };

  const renderDiamondOverview = () => {
    if (!ledger.loaded || ledger.error) return null;
    const chartData = buildDiamondChartData(ledger.summary);
    return (
      <div className={styles.dataOverview}>
        <div className={styles.metricStrip}>
          <div className={styles.metricItem}><span>成功消耗 KK币</span><strong>{ledger.summary?.totalDiamonds ?? 0}</strong></div>
          <div className={styles.metricItem}><span>成功扣钻笔数</span><strong>{ledger.summary?.entryCount ?? 0}</strong></div>
        </div>
        <div className={styles.chartPanel} aria-label="成功扣钻趋势">
          {chartData.length > 0 ? (
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={chartData} margin={{ top: 10, right: 18, bottom: 0, left: 0 }}>
                <CartesianGrid stroke="var(--color-text)" strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey="date" tick={{ fontSize: 12, fill: 'var(--color-text-muted)' }} tickMargin={8} />
                <YAxis tick={{ fontSize: 12, fill: 'var(--color-text-muted)' }} tickFormatter={formatDiamondChartValue} width={70} />
                <Tooltip formatter={formatDiamondTooltip} labelFormatter={(label) => `日期 ${label}`} />
                <Line type="monotone" dataKey="diamonds" name="消耗 KK币" stroke="var(--color-highlight)" strokeWidth={2.5} dot={{ r: 3 }} activeDot={{ r: 5 }} />
              </LineChart>
            </ResponsiveContainer>
          ) : <div className={styles.chartEmpty}>暂无成功扣钻趋势</div>}
        </div>
      </div>
    );
  };

  const renderUserLinks = () => (
    <div className={styles.linksPanel}>
      <div className={styles.linksPanelHeader}>
        <strong>绑定用户</strong>
      </div>
      {links.loading ? <p className={styles.notice}>正在加载绑定用户...</p> : null}
      {links.error ? <p className={styles.error}>{links.error}</p> : null}
      {links.loaded && links.links.length === 0 ? <p className={styles.notice}>当前还没有用户绑定这个外部游戏。</p> : null}
      {links.links.length ? (
        <div className={styles.linkTable}>
          <div className={styles.linkTableHead}><span>Funloom 账号</span><span>游戏用户 ID</span><span>状态</span><span>绑定时间</span></div>
          {links.links.map((link) => (
            <div key={`${link.appId}:${link.externalUserId}`} className={styles.linkRow}>
              <div className={styles.accountCell}><strong>{getFunloomAccountLabel(link.funloomUser)}</strong><span>{link.funloomUser.userCode || link.funloomUser.maskedPhone || link.funloomUserId}</span></div>
              <span>{link.externalUserId}</span><span>{link.status === 'active' ? '已绑定' : link.status}</span><span>{formatDateTime(link.createdAt)}</span>
            </div>
          ))}
        </div>
      ) : null}
      {renderPagination(links, (page) => void loadUserLinks(page))}
    </div>
  );

  const renderRechargeOrders = () => (
    <div className={styles.linksPanel}>
      <div className={styles.linksPanelHeader}>
        <div className={styles.sectionTitleBlock}><strong>已支付充值订单</strong><span>仅展示 Funloom 平台确认支付成功的外部游戏充值。</span></div>
      </div>
      {recharge.loading ? <p className={styles.notice}>正在加载充值订单...</p> : null}
      {recharge.error ? <p className={styles.error}>{recharge.error}</p> : null}
      {recharge.loaded && recharge.orders.length === 0 ? <p className={styles.notice}>当前还没有这个外部游戏的已支付充值订单。</p> : null}
      {renderRechargeOverview()}
      {recharge.orders.length ? (
        <div className={styles.dataTable}>
          <div className={`${styles.dataTableHead} ${styles.rechargeGrid}`}><span>Funloom 账号</span><span>游戏用户 ID</span><span>套餐/金额</span><span>状态</span><span>创建时间</span></div>
          {recharge.orders.map((order) => (
            <div key={order.sessionId} className={`${styles.dataRow} ${styles.rechargeGrid}`}>
              <div className={styles.accountCell}><strong>{getFunloomAccountLabel(order.funloomUser)}</strong><span>{order.funloomUser.userCode || order.funloomUser.maskedPhone || order.funloomUserId}</span></div>
              <span>{order.externalUserId || '-'}</span>
              <div className={styles.amountCell}><strong>{formatPaymentAmount(order.totalAmount)}</strong><span>{order.planId || '-'}</span></div>
              <span className={styles.statusText}>{formatStatus(order.paymentStatus || order.status)}</span><span>{formatDateTime(order.createdAt)}</span>
            </div>
          ))}
        </div>
      ) : null}
      {renderPagination(recharge, (page) => void loadRechargeOrders(page))}
    </div>
  );

  const renderDiamondLedger = () => (
    <div className={styles.linksPanel}>
      <div className={styles.linksPanelHeader}>
        <div className={styles.sectionTitleBlock}><strong>成功扣钻流水</strong><span>仅展示 Funloom 平台已成功扣除 KK币的外部游戏消耗。</span></div>
      </div>
      {ledger.loading ? <p className={styles.notice}>正在加载扣钻流水...</p> : null}
      {ledger.error ? <p className={styles.error}>{ledger.error}</p> : null}
      {ledger.loaded && ledger.entries.length === 0 ? <p className={styles.notice}>当前还没有这个外部游戏的成功扣钻流水。</p> : null}
      {renderDiamondOverview()}
      {ledger.entries.length ? (
        <div className={styles.dataTable}>
          <div className={`${styles.dataTableHead} ${styles.ledgerGrid}`}><span>Funloom 账号</span><span>游戏用户 ID</span><span>扣钻</span><span>原因</span><span>状态</span><span>时间</span></div>
          {ledger.entries.map((entry) => (
            <div key={entry.orderNo} className={`${styles.dataRow} ${styles.ledgerGrid}`}>
              <div className={styles.accountCell}><strong>{getFunloomAccountLabel(entry.funloomUser)}</strong><span>{entry.funloomUser.userCode || entry.funloomUser.maskedPhone || entry.funloomUserId}</span></div>
              <span>{entry.externalUserId || '-'}</span><strong className={styles.negativeAmount}>{formatDiamondDelta(entry.diamondDelta ?? -entry.amount)}</strong>
              <span className={styles.monoCell}>{entry.reason || entry.orderType}</span><span className={styles.statusText}>{formatStatus(entry.status)}</span><span>{formatDateTime(entry.createdAt)}</span>
            </div>
          ))}
        </div>
      ) : null}
      {renderPagination(ledger, (page) => void loadDiamondLedger(page))}
    </div>
  );

  const renderAiTraces = () => (
    <div className={styles.linksPanel}>
      <div className={styles.linksPanelHeader}>
        <strong>AI trace</strong>
      </div>
      {traces.loading ? <p className={styles.notice}>正在加载 AI trace...</p> : null}
      {traces.error ? <p className={styles.error}>{traces.error}</p> : null}
      {traces.loaded && traces.traces.length === 0 ? <p className={styles.notice}>当前还没有这个外部游戏的 AI 调用记录。</p> : null}
      {traces.traces.length ? (
        <div className={styles.dataTable}>
          <div className={`${styles.dataTableHead} ${styles.traceGrid}`}><span>Trace</span><span>用户</span><span>模型/场景</span><span>状态</span><span>预览</span><span>时间</span></div>
          {traces.traces.map((trace) => (
            <div key={trace.traceId} className={`${styles.dataRow} ${styles.traceGrid}`}>
              <span className={styles.monoCell}>{trace.traceId}</span>
              <div className={styles.accountCell}><strong>{getFunloomAccountLabel(trace.funloomUser)}</strong><span>{trace.externalUserId || trace.funloomUser.userCode || trace.funloomUserId}</span></div>
              <div className={styles.accountCell}><strong>{trace.model || '-'}</strong><span>{trace.sceneCode || '-'}</span></div>
              <div className={styles.accountCell}><strong>{formatStatus(trace.status)}</strong><span>{formatUsage(trace.usage)}</span></div>
              <span className={styles.previewCell}>{trace.responsePreview || trace.errorMessage || '-'}</span><span>{formatDateTime(trace.createdAt)}</span>
            </div>
          ))}
        </div>
      ) : null}
      {renderPagination(traces, (page) => void loadAiTraces(page))}
    </div>
  );

  const sectionContent = {
    userLinks: renderUserLinks(),
    rechargeOrders: renderRechargeOrders(),
    diamondLedger: renderDiamondLedger(),
    aiTraces: renderAiTraces(),
  }[activeSection];

  const refreshActiveSection = () => {
    void loadApp();
    refreshSection(activeSection);
  };
  const activeSectionLoading = activeSection === 'userLinks'
    ? links.loading
    : activeSection === 'rechargeOrders'
      ? recharge.loading
      : activeSection === 'diamondLedger'
        ? ledger.loading
        : traces.loading;

  return (
    <DeveloperThemeProvider>
      <div className={`${styles.pageRoot} ${workspace.page}`}>
        <Navbar />
        <main className={`${styles.main} ${workspace.main}`}>
          <DeveloperPageHeader
            title={app ? `数据面板：${app.name}` : '外部游戏数据面板'}
            description="查看绑定用户、充值、KK币消费和 AI 调用数据。"
            onBack={() => navigate('/developer/external-games')}
            actions={<button type="button" className={styles.refreshButton} onClick={refreshActiveSection} disabled={loading || activeSectionLoading}><MdRefresh />刷新</button>}
          />
          {loading ? <div className={`${styles.panel} ${styles.pageState}`}><p className={styles.notice}>正在加载外部游戏...</p></div> : null}
          {!loading && error ? (
            <div className={`${styles.panel} ${styles.pageState}`}>
              <p className={styles.error}>{error}</p>
              <button type="button" className={styles.miniButton} onClick={() => navigate('/developer/external-games')}>返回外部游戏列表</button>
            </div>
          ) : null}
          {!loading && app ? (
            <section className={styles.dataWorkspace} aria-label={`${app.name}数据面板`}>
              <div className={styles.panelHeader}>
                <h2>{app.name}</h2>
                <p>App ID：{app.appId}，创建时间：{formatDate(app.createdAt)}，当前状态：{formatStatus(app.status)}</p>
              </div>
              <div className={`${styles.dataLinks} ${styles.dataTabs}`} role="tablist" aria-label="外部游戏数据类型">
                <button type="button" role="tab" aria-selected={activeSection === 'userLinks'} aria-controls="external-data-section" className={styles.dataChipButton} data-active={activeSection === 'userLinks'} onClick={() => setActiveSection('userLinks')}><MdPeople />绑定用户{links.loaded ? ` ${links.total}` : ''}</button>
                <button type="button" role="tab" aria-selected={activeSection === 'rechargeOrders'} aria-controls="external-data-section" className={styles.dataChipButton} data-active={activeSection === 'rechargeOrders'} onClick={() => setActiveSection('rechargeOrders')}><MdReceiptLong />充值订单{recharge.loaded ? ` ${recharge.total}` : ''}</button>
                <button type="button" role="tab" aria-selected={activeSection === 'diamondLedger'} aria-controls="external-data-section" className={styles.dataChipButton} data-active={activeSection === 'diamondLedger'} onClick={() => setActiveSection('diamondLedger')}><MdDiamond />KK币消费{ledger.loaded ? ` ${ledger.total}` : ''}</button>
                <button type="button" role="tab" aria-selected={activeSection === 'aiTraces'} aria-controls="external-data-section" className={styles.dataChipButton} data-active={activeSection === 'aiTraces'} onClick={() => setActiveSection('aiTraces')}><MdAutoAwesome />AI trace{traces.loaded ? ` ${traces.total}` : ''}</button>
              </div>
              <div id="external-data-section" role="tabpanel" aria-label="当前数据内容">
                {sectionContent}
              </div>
            </section>
          ) : null}
        </main>
        <MobileBottomNav />
      </div>
    </DeveloperThemeProvider>
  );
}
