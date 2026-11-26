import React, { useCallback, useMemo, useRef, useState } from 'react';
import {
  Alert,
  Button,
  Card,
  Col,
  ConfigProvider,
  DatePicker,
  Empty,
  Input,
  Row,
  Segmented,
  Select,
  Spin,
  Statistic,
  Table,
  Tag,
} from 'antd';
import zhCN from 'antd/locale/zh_CN';
import type { ColumnsType } from 'antd/es/table';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip as ChartTooltip,
  XAxis,
  YAxis,
} from 'recharts';
import aiModelCenterApi, {
  type AiBillingUsageAttempt,
  type AiBillingUsageFilters,
  type AiBillingUsageRow,
  type AiBillingUsageSummary,
  type AiBillingUserRankingRow,
} from '../../api/operator/aiModelCenterApi';
import {
  formatKkMinor,
  formatModelPriceX10000,
  formatMicroYuan,
  formatPoints,
  resolveUsagePresetRange,
  type UsagePreset,
} from '../../lib/aiUsageFormatting';
import { getApiErrorMessage } from '../../utils/error';
import styles from './AiUsageDashboard.module.css';
import { useAdminTheme } from '../admin-shell/adminTheme';
import { groupTxtDocParseAttempts, type AiBillingUsageDisplayRow } from '../../lib/groupTxtDocParseAttempts';

type PeriodPreset = UsagePreset | 'custom';
type PageSize = 10 | 20 | 50 | 100;
type BilledToUserFilter = '' | NonNullable<AiBillingUsageFilters['billedToUser']>;
type CurrencyTypeFilter = '' | NonNullable<AiBillingUsageFilters['currencyType']>;
type AggregateSortBy = 'calls' | 'charge' | 'cost';
type AggregateSortOrder = 'ascend' | 'descend';
type TrendChartType = 'line' | 'bar';
type RankingView = 'scene' | 'calls' | 'cost';
/** 功能注释：聚合与明细共用一张表，仅切换视图 */
type TableView = 'aggregate' | 'detail';

/** 功能注释：排行 Y 轴太窄时保留模型名末尾差异，避免 deepseek-v4.1-flash-* 全看起来一样 */
function shortenModelLabel(modelId: string, max = 18) {
  const text = String(modelId || '').trim();
  if (text.length <= max) return text;
  return `…${text.slice(-(max - 1))}`;
}

const PAGE_SIZE_OPTIONS: PageSize[] = [10, 20, 50, 100];
const DEFAULT_FILTERS = resolveUsagePresetRange('7d');
const EMPTY_SUMMARY: AiBillingUsageSummary = {
  overview: {
    totalCalls: 0,
    succeededCalls: 0,
    failedCalls: 0,
    incompleteCalls: 0,
    cancelledCalls: 0,
    startedCalls: 0,
    platformCostMicroYuan: 0,
    unbilledPlatformCostMicroYuan: 0,
    billedPoints: 0,
    billedKkMinor: 0,
  },
  trend: [],
  modelRanking: [],
  items: [],
  aggregatePagination: { page: 1, pageSize: 10, total: 0, totalPages: 0 },
};

const statusLabels: Record<string, string> = {
  started: '进行中',
  succeeded: '成功',
  failed: '失败',
  incomplete: '未完整交付',
  cancelled: '已取消',
};

const statusColors: Record<string, string> = {
  started: 'processing',
  succeeded: 'success',
  failed: 'error',
  incomplete: 'warning',
  cancelled: 'default',
};

/** 功能注释：用途 / 未扣费原因的中文名（交接文档 5.1、5.4） */
const SCENE_LABEL: Record<string, string> = {
  create_text: '创作 · 生文',
  create_image: '创作 · 生图',
  create_tts: '创作 · 语音',
  play_text: '游玩 · 生文',
  play_image: '游玩 · 生图',
  play_tts: '游玩 · 语音',
  review_text: '审核预览 · 生文',
  review_image: '审核预览 · 生图',
  review_tts: '审核预览 · 语音',
  romance_admin_preview: '管理员使用 · 预览',
  romance_admin_play: '管理员使用 · 正式游玩',
  txt_doc_parse: 'TXT 文档解析',
  unknown: '未记录用途',
};
const sceneLabel = (scene?: string | null) => (scene ? SCENE_LABEL[scene] || scene : '未记录');

const NOT_BILLED_LABEL: Record<string, string> = {
  free_quota: '免费额度',
  failed_no_charge: '失败不扣费',
  refunded: '已退款',
  author_preview: '作者试玩',
  operator: '运营 / 内部',
};

/** 功能注释：下钻条件——点排行 / 趋势 / 聚合行后套到调用明细上 */
type DrillState = {
  label: string;
  filters: AiBillingUsageFilters;
};

/** 功能注释：某一天（YYYY-MM-DD，本地时区）的起止 ISO */
function dayRange(date: string): { from: string; to: string } | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(date);
  if (!m) return null;
  const from = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]), 0, 0, 0, 0);
  const to = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]), 23, 59, 59, 999);
  return { from: from.toISOString(), to: to.toISOString() };
}

const TraceField: React.FC<{ label: string; value?: React.ReactNode; mono?: boolean }> = ({ label, value, mono }) => (
  <div className={styles.traceField}>
    <span className={styles.traceLabel}>{label}</span>
    {value === undefined || value === null || value === ''
      ? <span className={styles.traceMissing}>未返回</span>
      : <span className={mono ? styles.traceMono : styles.traceValue}>{value}</span>}
  </div>
);

const StatusTag: React.FC<{ status: string }> = ({ status }) => (
  <Tag color={statusColors[status] || 'default'}>{statusLabels[status] || status}</Tag>
);

const chargeText = (currencyType: 'points' | 'kk', units: number) => (
  currencyType === 'points'
    ? `${formatPoints(units)} 织梦豆`
    : `${formatKkMinor(units)} KK币`
);

const AttemptPageSizeSelect: React.FC<{
  value: number;
  onChange: (value: number) => void;
  disabled: boolean;
  className: string;
}> = ({ value, onChange, disabled, className }) => (
  <Select<number>
    aria-label="每页条数"
    className={className}
    value={value}
    disabled={disabled}
    options={PAGE_SIZE_OPTIONS.map((size) => ({ label: `${size} 条/页`, value: size }))}
    onChange={onChange}
  />
);

const AiUsageDashboard: React.FC = () => {
  const adminTheme = useAdminTheme();
  // 功能注释：进页默认近 7 天 + 全站作品；聚合 / 明细共用同一套时间与作品筛选
  const [tableView, setTableView] = useState<TableView>('aggregate');
  const [period, setPeriod] = useState<PeriodPreset>('7d');
  const [customRange, setCustomRange] = useState<{ from: string; to: string } | null>(null);
  const [userKeyword, setUserKeyword] = useState('');
  const [gameKeyword, setGameKeyword] = useState('');
  const [modelId, setModelId] = useState('');
  const [status, setStatus] = useState('');
  const [billedToUser, setBilledToUser] = useState<BilledToUserFilter>('');
  const [currencyType, setCurrencyType] = useState<CurrencyTypeFilter>('');
  const [aggregatePage, setAggregatePage] = useState(1);
  const [aggregatePageSize, setAggregatePageSize] = useState<10>(10);
  const [aggregateSortBy, setAggregateSortBy] = useState<AggregateSortBy>('calls');
  const [aggregateSortOrder, setAggregateSortOrder] = useState<AggregateSortOrder>('descend');
  const [appliedFilters, setAppliedFilters] = useState<AiBillingUsageFilters>(DEFAULT_FILTERS);
  const [summary, setSummary] = useState<AiBillingUsageSummary>(EMPTY_SUMMARY);
  const [trendScene, setTrendScene] = useState('');
  const [trendModel, setTrendModel] = useState('');
  const [trendChartType, setTrendChartType] = useState<TrendChartType>('line');
  const [rankingView, setRankingView] = useState<RankingView>('scene');
  const [filteredTrend, setFilteredTrend] = useState<AiBillingUsageSummary['trend']>([]);
  const [filteredModelRanking, setFilteredModelRanking] = useState<AiBillingUsageSummary['modelRanking']>([]);
  const [trendLoading, setTrendLoading] = useState(false);
  const [trendError, setTrendError] = useState('');
  const [trendRetry, setTrendRetry] = useState(0);
  const [attempts, setAttempts] = useState<AiBillingUsageAttempt[]>([]);
  const [pagination, setPagination] = useState({ page: 1, pageSize: 10 as PageSize, total: 0 });
  const [summaryLoading, setSummaryLoading] = useState(false);
  const [aggregateLoading, setAggregateLoading] = useState(false);
  const [attemptLoading, setAttemptLoading] = useState(false);
  const [summaryError, setSummaryError] = useState('');
  const [aggregateError, setAggregateError] = useState('');
  const [attemptError, setAttemptError] = useState('');
  const [scene, setScene] = useState('');
  const [traceKeyword, setTraceKeyword] = useState('');
  const [drill, setDrill] = useState<DrillState | null>(null);
  const detailRef = useRef<HTMLDivElement>(null);

  const loadSummary = useCallback(async (filters: AiBillingUsageFilters) => {
    setSummaryLoading(true);
    setSummaryError('');
    try {
      const response = await aiModelCenterApi.listUsage(filters);
      setSummary(response.data.data || EMPTY_SUMMARY);
    } catch (requestError) {
      setSummaryError(getApiErrorMessage(requestError, '用量汇总加载失败'));
    } finally {
      setSummaryLoading(false);
    }
  }, []);

  const loadAttempts = useCallback(async (
    filters: AiBillingUsageFilters,
    page: number,
    pageSize: PageSize,
  ) => {
    setAttemptLoading(true);
    setAttemptError('');
    try {
      const response = await aiModelCenterApi.listUsageAttempts({ ...filters, page, pageSize });
      const data = response.data.data;
      setAttempts(data?.items || []);
      setPagination({
        page: data?.pagination.page || page,
        pageSize: data?.pagination.pageSize || pageSize,
        total: data?.pagination.total || 0,
      });
    } catch (requestError) {
      setAttemptError(getApiErrorMessage(requestError, '调用明细加载失败'));
    } finally {
      setAttemptLoading(false);
    }
  }, []);

  React.useEffect(() => {
    void loadSummary({
      ...DEFAULT_FILTERS,
      aggregateFrom: DEFAULT_FILTERS.from,
      aggregateTo: DEFAULT_FILTERS.to,
      aggregatePage: 1,
      aggregatePageSize: 10,
    });
    void loadAttempts(DEFAULT_FILTERS, 1, 10);
  }, [loadAttempts, loadSummary]);

  React.useEffect(() => {
    setTrendError('');
    if (!trendScene && !trendModel) {
      setFilteredTrend([]);
      setFilteredModelRanking([]);
      setTrendLoading(false);
      return;
    }
    let active = true;
    setFilteredTrend([]);
    setFilteredModelRanking([]);
    setTrendLoading(true);
    void aiModelCenterApi.listUsage({
      ...DEFAULT_FILTERS,
      scene: trendScene || undefined,
      modelId: trendModel || undefined,
      aggregateFrom: DEFAULT_FILTERS.from,
      aggregateTo: DEFAULT_FILTERS.to,
    }).then((response) => {
      if (!active) return;
      setFilteredTrend(response.data.data?.trend ?? []);
      setFilteredModelRanking(response.data.data?.modelRanking ?? []);
    }).catch((error) => {
      if (active) setTrendError(getApiErrorMessage(error, '图表筛选加载失败'));
    }).finally(() => {
      if (active) setTrendLoading(false);
    });
    return () => { active = false; };
  }, [trendScene, trendModel, trendRetry]);

  const resolveDraftFilters = useCallback((): AiBillingUsageFilters | null => {
    const timeRange = period === 'custom' ? customRange : resolveUsagePresetRange(period);
    if (!timeRange) return null;
    return {
      ...timeRange,
      userKeyword: userKeyword.trim() || undefined,
      gameKeyword: gameKeyword.trim() || undefined,
      modelId: modelId.trim() || undefined,
      status: status || undefined,
      billedToUser: billedToUser || undefined,
      currencyType: currencyType || undefined,
      scene: scene || undefined,
      traceKeyword: traceKeyword.trim() || undefined,
    };
  }, [billedToUser, currencyType, customRange, gameKeyword, modelId, period, scene, status, traceKeyword, userKeyword]);

  const resolveAggregateFilters = useCallback((page = aggregatePage, pageSize = aggregatePageSize, sortBy = aggregateSortBy, sortOrder = aggregateSortOrder): AiBillingUsageFilters | null => {
    // 功能注释：与明细共用 period / gameKeyword；留空作品 = 全站
    const timeRange = period === 'custom' ? customRange : resolveUsagePresetRange(period);
    if (!timeRange) return null;
    return {
      ...DEFAULT_FILTERS,
      aggregateFrom: timeRange.from,
      aggregateTo: timeRange.to,
      aggregateGameKeyword: gameKeyword.trim() || undefined,
      aggregatePage: page,
      aggregatePageSize: pageSize,
      aggregateSortBy: sortBy,
      aggregateSortOrder: sortOrder,
    };
  }, [aggregatePage, aggregatePageSize, aggregateSortBy, aggregateSortOrder, customRange, gameKeyword, period]);

  const queryAggregate = useCallback((page = 1, pageSize = aggregatePageSize, sortBy = aggregateSortBy, sortOrder = aggregateSortOrder) => {
    const filters = resolveAggregateFilters(page, pageSize, sortBy, sortOrder);
    if (!filters || aggregateLoading) return;
    setAggregatePage(page);
    setAggregatePageSize(pageSize);
    setAggregateLoading(true);
    setAggregateError('');
    void aiModelCenterApi.listUsage(filters).then((response) => {
      const data = response.data.data;
      setSummary((current) => ({
        ...current,
        items: data?.items || [],
        aggregatePagination: data?.aggregatePagination || EMPTY_SUMMARY.aggregatePagination,
      }));
    }).catch((requestError) => {
      setAggregateError(getApiErrorMessage(requestError, '聚合统计加载失败'));
    }).finally(() => setAggregateLoading(false));
  }, [aggregateLoading, aggregatePageSize, aggregateSortBy, aggregateSortOrder, resolveAggregateFilters]);

  const query = useCallback(() => {
    const filters = resolveDraftFilters();
    if (!filters || attemptLoading) return;
    setDrill(null);
    setAppliedFilters(filters);
    setPagination((current) => ({ ...current, page: 1 }));
    void loadAttempts(filters, 1, pagination.pageSize);
  }, [attemptLoading, loadAttempts, pagination.pageSize, resolveDraftFilters]);

  const refresh = useCallback(() => {
    if (attemptLoading) return;
    void loadAttempts(appliedFilters, pagination.page, pagination.pageSize);
  }, [appliedFilters, attemptLoading, loadAttempts, pagination]);

  const changePage = useCallback((page: number, nextPageSize: number) => {
    const pageSize = PAGE_SIZE_OPTIONS.includes(nextPageSize as PageSize)
      ? nextPageSize as PageSize
      : 10;
    const nextPage = pageSize === pagination.pageSize ? page : 1;
    setPagination((current) => ({ ...current, page: nextPage, pageSize }));
    void loadAttempts(appliedFilters, nextPage, pageSize);
  }, [appliedFilters, loadAttempts, pagination.pageSize]);

  /** 功能注释：下钻——切到明细视图，用给定条件查表，并滚到用量表 */
  const drillDown = useCallback((label: string, patch: AiBillingUsageFilters) => {
    const filters: AiBillingUsageFilters = { ...DEFAULT_FILTERS, ...patch };
    setTableView('detail');
    setDrill({ label, filters });
    setAppliedFilters(filters);
    setPagination((current) => ({ ...current, page: 1 }));
    void loadAttempts(filters, 1, pagination.pageSize);
    requestAnimationFrame(() => detailRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }));
  }, [loadAttempts, pagination.pageSize]);

  const clearDrill = useCallback(() => {
    setDrill(null);
    const filters = resolveDraftFilters() || DEFAULT_FILTERS;
    setAppliedFilters(filters);
    void loadAttempts(filters, 1, pagination.pageSize);
  }, [loadAttempts, pagination.pageSize, resolveDraftFilters]);

  const aggregateRange = useMemo(() => (period === 'custom'
    ? customRange
    : resolveUsagePresetRange(period)), [customRange, period]);

  const runTableQuery = useCallback(() => {
    if (tableView === 'aggregate') {
      queryAggregate(1);
      return;
    }
    query();
  }, [query, queryAggregate, tableView]);

  const switchTableView = useCallback((next: TableView) => {
    setTableView(next);
    setDrill(null);
    if (next === 'aggregate') {
      queryAggregate(1);
      return;
    }
    const filters = resolveDraftFilters();
    if (!filters) return;
    setAppliedFilters(filters);
    setPagination((current) => ({ ...current, page: 1 }));
    void loadAttempts(filters, 1, pagination.pageSize);
  }, [loadAttempts, pagination.pageSize, queryAggregate, resolveDraftFilters]);

  const overview = summary.overview;
  const unsuccessfulCalls = overview.failedCalls + overview.incompleteCalls + overview.cancelledCalls;
  const successRate = overview.totalCalls > 0
    ? (overview.succeededCalls / overview.totalCalls) * 100
    : 0;
  const avgCostMicro = overview.totalCalls > 0 ? Math.round(overview.platformCostMicroYuan / overview.totalCalls) : 0;
  const trendRows = trendScene || trendModel ? filteredTrend : summary.trend;
  const hasUserCharge = trendRows.some((row) => typeof row.userChargeMicroYuan === 'number');
  const trendData = useMemo(() => trendRows.map((row) => ({
    ...row,
    platformCostYuan: Number(formatMicroYuan(row.platformCostMicroYuan)),
    ...(typeof row.userChargeMicroYuan === 'number' ? {
      userChargeYuan: Number(formatMicroYuan(row.userChargeMicroYuan)),
      marginYuan: Number(formatMicroYuan(row.userChargeMicroYuan - row.platformCostMicroYuan)),
    } : {}),
  })), [trendRows]);
  const sceneRows = summary.sceneBreakdown ?? [];
  const selectedSceneSummary = trendScene ? sceneRows.find((row) => row.scene === trendScene) : undefined;
  const selectedSceneShare = selectedSceneSummary && overview.platformCostMicroYuan > 0
    ? (selectedSceneSummary.platformCostMicroYuan / overview.platformCostMicroYuan) * 100
    : 0;
  const unbilledRows = summary.unbilledByReason ?? [];
  const userRows = summary.userRanking ?? [];
  // 功能注释：后端开始返回溯源字段后，才显示「用途」列与用途 / 请求编号筛选，避免出现点了没用的控件
  const hasTraceData = sceneRows.length > 0 || attempts.some((a) => (a.scene && a.scene !== 'unknown') || a.clientRequestId || a.traceGroupId);
  const modelRankingRows = trendScene || trendModel ? filteredModelRanking : summary.modelRanking;
  // 功能注释：后端按来源+路由+模型拆行；排行图按 modelId 合并，避免同模型多根柱子标签看起来一样
  const modelRankingById = useMemo(() => {
    const merged = new Map<string, { modelId: string; callCount: number; platformCostMicroYuan: number }>();
    for (const row of modelRankingRows) {
      const current = merged.get(row.modelId);
      if (current) {
        current.callCount += row.callCount;
        current.platformCostMicroYuan += row.platformCostMicroYuan;
      } else {
        merged.set(row.modelId, {
          modelId: row.modelId,
          callCount: row.callCount,
          platformCostMicroYuan: row.platformCostMicroYuan,
        });
      }
    }
    return [...merged.values()];
  }, [modelRankingRows]);
  const callRanking = useMemo(() => [...modelRankingById]
    .sort((a, b) => b.callCount - a.callCount)
    .slice(0, 8)
    .map((row) => ({ ...row, name: shortenModelLabel(row.modelId) })), [modelRankingById]);
  const costRanking = useMemo(() => [...modelRankingById]
    .sort((a, b) => b.platformCostMicroYuan - a.platformCostMicroYuan)
    .slice(0, 8)
    .map((row) => ({
      ...row,
      name: shortenModelLabel(row.modelId),
      platformCostYuan: Number(formatMicroYuan(row.platformCostMicroYuan)),
    })), [modelRankingById]);
  const sceneRanking = useMemo(() => [...sceneRows]
    .sort((a, b) => b.platformCostMicroYuan - a.platformCostMicroYuan)
    .slice(0, 8)
    .map((row) => {
      const share = overview.platformCostMicroYuan > 0
        ? (row.platformCostMicroYuan / overview.platformCostMicroYuan) * 100
        : 0;
      return {
        ...row,
        name: sceneLabel(row.scene),
        platformCostYuan: Number(formatMicroYuan(row.platformCostMicroYuan)),
        share,
      };
    }), [overview.platformCostMicroYuan, sceneRows]);
  const effectiveRankingView: RankingView = rankingView === 'scene' && !sceneRows.length ? 'calls' : rankingView;
  const rankingEmpty = effectiveRankingView === 'scene'
    ? !sceneRanking.length
    : effectiveRankingView === 'calls'
      ? !callRanking.length
      : !costRanking.length;
  const displayAttempts = useMemo(() => groupTxtDocParseAttempts(attempts), [attempts]);
  const modelOptions = useMemo(() => Array.from(new Set([
    ...summary.modelRanking.map((row) => row.modelId),
    modelId,
  ].filter(Boolean))).sort().map((value) => ({ label: value, value })), [modelId, summary.modelRanking]);

  const aggregateColumns: ColumnsType<AiBillingUsageRow> = [
    { title: '作品', dataIndex: 'gameTitle', key: 'gameTitle', render: (value) => value || '未关联作品' },
    {
      title: '来源 / 模型',
      key: 'model',
      render: (_, row) => <div className={styles.cellStack}><strong>{row.modelId}</strong><span>{row.platformSource} · {row.gatewayRoute}</span></div>,
    },
    {
      title: '状态 / 调用',
      key: 'status',
      sorter: true,
      sortDirections: ['descend', 'ascend'],
      sortOrder: aggregateSortBy === 'calls' ? aggregateSortOrder : null,
      render: (_, row) => <div className={styles.cellStack}>
        <strong>{formatPoints(row.callCount)} 次调用</strong>
        <span>{[
          row.statusCounts?.succeeded ? `成功 ${formatPoints(row.statusCounts.succeeded)}` : null,
          row.statusCounts?.failed ? `失败 ${formatPoints(row.statusCounts.failed)}` : null,
          row.statusCounts?.incomplete ? `未完整交付 ${formatPoints(row.statusCounts.incomplete)}` : null,
          row.statusCounts?.cancelled ? `已取消 ${formatPoints(row.statusCounts.cancelled)}` : null,
          row.statusCounts?.started ? `进行中 ${formatPoints(row.statusCounts.started)}` : null,
        ].filter(Boolean).join(' · ') || '暂无调用'}</span>
      </div>,
    },
    {
      title: 'Token',
      key: 'tokens',
      render: (_, row) => <div className={styles.cellStack}><span>输入 {formatPoints(row.inputTokens)} / 输出 {formatPoints(row.outputTokens)}</span><span>缓存 {formatPoints(row.cachedInputTokens)}</span></div>,
    },
    {
      title: '平台成本',
      dataIndex: 'platformCostMicroYuan',
      key: 'platformCostMicroYuan',
      sorter: true,
      sortDirections: ['descend', 'ascend'],
      sortOrder: aggregateSortBy === 'cost' ? aggregateSortOrder : null,
      render: (value) => `¥ ${formatMicroYuan(value)}`,
    },
    {
      title: '用户实际扣费',
      key: 'billedUnits',
      sorter: true,
      sortDirections: ['descend', 'ascend'],
      sortOrder: aggregateSortBy === 'charge' ? aggregateSortOrder : null,
      render: (_, row) => <div className={styles.cellStack}>
        <span>{chargeText(row.currencyType, row.billedUnits)}</span>
      </div>,
    },
    {
      title: '明细',
      key: 'drill',
      width: 88,
      render: (_, row) => <Button
        size="small"
        onClick={() => aggregateRange && drillDown(
          `作品「${row.gameTitle || row.fileId || '未关联作品'}」· ${row.modelId}`,
          { ...aggregateRange, gameKeyword: row.fileId || row.gameTitle || undefined, modelId: row.modelId, currencyType: row.currencyType },
        )}
        disabled={!aggregateRange}
      >查看</Button>,
    },
  ];

  const attemptColumns: ColumnsType<AiBillingUsageDisplayRow> = [
    {
      title: '用户',
      key: 'user',
      width: 190,
      render: (_, row) => <div className={styles.cellStack}>
        <strong>{row.userNickname || row.userCode || row.userId || '未知用户'}</strong>
        <span>{row.userCode && row.userCode !== row.userNickname ? row.userCode : '未关联账号'}</span>
      </div>,
    },
    {
      title: '游戏名',
      key: 'game',
      width: 190,
      render: (_, row) => <div className={styles.cellStack}>
        <strong>{row.gameTitle || '未关联游戏'}</strong>
      </div>,
    },
    ...(hasTraceData ? [{
      title: '用途',
      key: 'scene',
      width: 130,
      render: (_: unknown, row: AiBillingUsageDisplayRow) => <div className={styles.cellStack}>
        <strong>{sceneLabel(row.scene)}</strong>
        {row.feature ? <span>{row.feature}</span> : null}
      </div>,
    }] : []),
    {
      title: '模型',
      key: 'model',
      width: 210,
      render: (_, row) => <div className={styles.cellStack}>
        <strong>{row.modelId}</strong>
        <span>{row.isTxtDocParseSummary
          ? `txt_doc_parse · ${row.gatewayRoute} · ${row.attemptCount} 次调用汇总`
          : `${row.platformSource} · ${row.gatewayRoute} · 第 ${row.attemptNo} 次`}</span>
      </div>,
    },
    {
      title: '模型单价 / 消耗',
      key: 'modelUsage',
      width: 300,
      render: (_, row) => row.imageCount > 0
        ? <div className={styles.cellStack}>
          <strong>{row.imageAspectRatio || '未记录比例'} 档位</strong>
          <span>成本 {formatModelPriceX10000(row.imageUpstreamCostYuanX10000)} 元 / 张 · 基础价 {formatModelPriceX10000(row.imageUserBasePriceKkX10000)} KK币 / 张</span>
          <span>消耗 {formatPoints(row.imageCount)} 张</span>
        </div>
        : <div className={styles.cellStack}>
          <strong>Token 单价（元 / 百万 Token）</strong>
          <span>输入 {formatModelPriceX10000(row.inputPriceX10000)} · 输出 {formatModelPriceX10000(row.outputPriceX10000)} · 缓存 {formatModelPriceX10000(row.cachedInputPriceX10000)}</span>
          <span>消耗：输入 {formatPoints(row.inputTokens)} · 输出 {formatPoints(row.outputTokens)} · 缓存 {formatPoints(row.cachedInputTokens)}</span>
        </div>,
    },
    {
      title: '消耗的 KK币/织梦豆',
      key: 'userCharge',
      width: 150,
      render: (_, row) => row.billedToUser
        ? <strong>{chargeText(row.currencyType, row.allocatedUnits)}</strong>
        : <span className={styles.muted}>未实际扣费</span>,
    },
    {
      title: '平台成本',
      dataIndex: 'platformCostMicroYuan',
      key: 'platformCostMicroYuan',
      width: 140,
      render: (value) => `¥ ${formatMicroYuan(value)}`,
    },
    {
      title: '状态',
      key: 'status',
      width: 110,
      render: (_, row) => <div className={`${styles.cellStack} ${styles.statusStack}`}>
        <StatusTag status={row.status} />
        {row.failureCode ? <span className={styles.statusDetail} title={`${row.failureCode} · ${row.failureMessage || '无失败详情'}`}>{row.failureCode} · {row.failureMessage || '无失败详情'}</span> : null}
      </div>,
    },
    {
      title: '订单时间',
      key: 'orderTime',
      width: 190,
      render: (_, row) => <div className={styles.cellStack}>
        <strong>{new Date(row.createdAt).toLocaleString('zh-CN', { hour12: false })}</strong>
        <span>{row.finishedAt
          ? `完成 ${new Date(row.finishedAt).toLocaleString('zh-CN', { hour12: false })}`
          : '尚未完成'}</span>
      </div>,
    },
  ];

  const userColumns: ColumnsType<AiBillingUserRankingRow> = [
    { title: '用户', key: 'user', render: (_, row) => <div className={styles.cellStack}><strong>{row.userNickname || row.userCode || row.userId}</strong><span>{row.userCode || row.userId}</span></div> },
    { title: '调用', dataIndex: 'callCount', key: 'callCount', render: (v) => formatPoints(v) },
    { title: '平台成本', dataIndex: 'platformCostMicroYuan', key: 'cost', render: (v) => `¥ ${formatMicroYuan(v)}` },
    { title: '用户扣费', key: 'charge', render: (_, row) => <div className={styles.cellStack}><span>{formatPoints(row.billedPoints)} 织梦豆</span><span>{formatKkMinor(row.billedKkMinor)} KK币</span></div> },
    { title: '', key: 'drill', width: 72, render: (_, row) => <Button size="small" onClick={() => drillDown(`用户「${row.userNickname || row.userCode || row.userId}」`, { userKeyword: row.userCode || row.userId })}>明细</Button> },
  ];

  const renderTrace = (row: AiBillingUsageDisplayRow) => (
    <div className={styles.traceGrid}>
      <TraceField label="用途（后端复核）" value={row.scene ? sceneLabel(row.scene) : undefined} />
      <TraceField label="用途（前端原值）" value={row.sceneClient || undefined} mono />
      <TraceField label="功能点" value={row.feature || undefined} mono />
      <TraceField label="接口" value={row.endpoint || undefined} mono />
      <TraceField label="前端请求编号" value={row.clientRequestId || undefined} mono />
      <TraceField label="任务分组" value={row.traceGroupId || undefined} mono />
      <TraceField label="后端请求编号" value={row.requestId || undefined} mono />
      <TraceField label="上游请求编号" value={row.upstreamRequestId || undefined} mono />
      <TraceField label="作品 / 来源" value={row.fileId ? `${row.fileId}${row.fileIdSource ? ` · ${row.fileIdSource}` : ''}${row.fileIdVerified === false ? ' · 校验未通过' : ''}` : undefined} mono />
      <TraceField label="线路" value={row.routeId || undefined} mono />
      <TraceField label="计价版本" value={`#${row.billingVersionId} / 费率 #${row.billingModelRateId}`} mono />
      <TraceField label="Token 来源" value={row.usageSource || undefined} />
      <TraceField label="成本公式" value={row.costFormula || undefined} mono />
      <TraceField label="扣费流水" value={row.ledgerTxnIds?.length ? row.ledgerTxnIds.join('、') : undefined} mono />
      <TraceField label="未扣费原因" value={row.billedToUser ? '—（已扣费）' : (row.notBilledReason ? NOT_BILLED_LABEL[row.notBilledReason] || row.notBilledReason : undefined)} />
      <TraceField label="退款" value={row.refundTxnId ? `${row.refundTxnId}${row.refundReason ? ` · ${row.refundReason}` : ''}` : undefined} mono />
      <TraceField label="会员折扣" value={typeof row.memberDiscountPercent === 'number' ? `${row.memberDiscountPercent}%` : undefined} />
      <TraceField label="结算状态" value={row.settlementStatus || undefined} />
      {row.migratedFrom ? <TraceField label="迁移来源" value={row.migratedFrom} mono /> : null}
    </div>
  );

  return <ConfigProvider locale={zhCN} theme={{
    ...adminTheme,
    token: { ...adminTheme.token, borderRadius: 10, controlHeightLG: 44 },
  }}>
    <div className={styles.root}>
      {summaryError ? <Alert type="error" showIcon message={summaryError} action={<Button onClick={() => void loadSummary(DEFAULT_FILTERS)}>重试汇总</Button>} /> : null}
      <Spin spinning={summaryLoading}>
        <section aria-label="用量总览" className={styles.section}>
          <div className={styles.sectionTitle}><h3>总览</h3><span>默认近 7 天的所有上游调用尝试</span></div>
          <Row gutter={[10, 10]}>
            <Col xs={24} sm={12} xl={6}><Card className={styles.metric}><Statistic title="总调用次数" value={overview.totalCalls} /></Card></Col>
            <Col xs={24} sm={12} xl={6}><Card className={styles.metric}><Statistic title="成功率" value={successRate} precision={1} suffix="%" /></Card></Col>
            <Col xs={24} sm={12} xl={6}><Card className={styles.metric}><Statistic title="失败 / 未完整交付 / 取消" value={unsuccessfulCalls} /></Card></Col>
            <Col xs={24} sm={12} xl={6}><Card className={styles.metric}><Statistic title="平台总成本" value={formatMicroYuan(overview.platformCostMicroYuan)} prefix="¥" /></Card></Col>
            <Col xs={24} sm={12} xl={8}><Card className={styles.metric}><Statistic title="用户实际扣除织梦豆" value={formatPoints(overview.billedPoints)} suffix="织梦豆" /></Card></Col>
            <Col xs={24} sm={12} xl={8}><Card className={styles.metric}><Statistic title="用户实际扣除 KK币" value={formatKkMinor(overview.billedKkMinor)} suffix="KK币" /></Card></Col>
            <Col xs={24} sm={12} xl={8}><Card className={`${styles.metric} ${styles.warningMetric}`}>
              <Statistic title="已产生成本但未向用户扣费" value={formatMicroYuan(overview.unbilledPlatformCostMicroYuan)} prefix="¥" />
              {unbilledRows.length ? <ul className={styles.reasonList}>
                {unbilledRows.map((r) => <li key={r.reason}>
                  <span>{NOT_BILLED_LABEL[r.reason] || r.reason}</span>
                  <span>{formatPoints(r.callCount)} 次 · ¥ {formatMicroYuan(r.platformCostMicroYuan)}</span>
                </li>)}
              </ul> : null}
              <Button size="small" type="link" className={styles.metricLink} onClick={() => drillDown('未向用户扣费的调用', { billedToUser: 'false' })}>查看这些调用</Button>
            </Card></Col>
            <Col xs={24} sm={12} xl={8}><Card className={styles.metric}><Statistic title="平均每次调用成本" value={formatMicroYuan(avgCostMicro)} prefix="¥" /></Card></Col>
            {typeof overview.userOperationCount === 'number' ? <Col xs={24} sm={12} xl={8}><Card className={styles.metric}><Statistic title="用户操作次数（按请求编号去重）" value={overview.userOperationCount} /></Card></Col> : null}
            {typeof overview.refundedPoints === 'number' || typeof overview.refundedKkMinor === 'number' ? <Col xs={24} sm={12} xl={8}><Card className={styles.metric}>
              <Statistic title="退款合计" value={`${formatPoints(overview.refundedPoints ?? 0)} 织梦豆 · ${formatKkMinor(overview.refundedKkMinor ?? 0)} KK币`} />
            </Card></Col> : null}
            {typeof overview.walletDiffMicroUnits === 'number' ? <Col xs={24} sm={12} xl={8}><Card className={`${styles.metric} ${overview.walletDiffMicroUnits !== 0 ? styles.warningMetric : ''}`}>
              <Statistic title="钱包核对差额（应为 0）" value={overview.walletDiffMicroUnits} />
            </Card></Col> : null}
          </Row>
        </section>

        <section aria-label="用量图表" className={styles.chartSection}>
          <div className={styles.chartToolbar}>
            <div className={styles.chartToolbarTitle}>
              <h3>图表</h3>
              <p>筛选作用于趋势与排行；点柱或日期可下钻</p>
            </div>
            <div className={styles.trendFilters}>
              <label className={styles.trendFilter}>
                <span>用途</span>
                <Select
                  aria-label="图表用途"
                  showSearch
                  optionFilterProp="label"
                  allowClear
                  placeholder="全部用途"
                  value={trendScene || undefined}
                  onChange={(value) => setTrendScene(value || '')}
                  labelRender={({ value }) => (value ? sceneLabel(String(value)) : '全部用途')}
                  options={([
                    { value: '', label: '全部用途' },
                    ...[...sceneRows]
                      .sort((a, b) => b.platformCostMicroYuan - a.platformCostMicroYuan)
                      .map((row) => {
                        const share = overview.platformCostMicroYuan > 0
                          ? (row.platformCostMicroYuan / overview.platformCostMicroYuan) * 100
                          : 0;
                        return {
                          value: row.scene,
                          label: sceneLabel(row.scene),
                          searchLabel: `${sceneLabel(row.scene)} ${formatMicroYuan(row.platformCostMicroYuan)} ${share.toFixed(1)}%`,
                          desc: `¥${formatMicroYuan(row.platformCostMicroYuan)} · ${share.toFixed(1)}%`,
                        };
                      }),
                  ] as Array<{ value: string; label: string; searchLabel?: string; desc?: string }>)}
                  optionRender={(option) => (
                    <div className={styles.trendOption}>
                      <span>{option.data.label}</span>
                      {option.data.desc ? <span className={styles.trendOptionDesc}>{option.data.desc}</span> : null}
                    </div>
                  )}
                  filterOption={(input, option) => String((option as { searchLabel?: string; label?: React.ReactNode } | undefined)?.searchLabel ?? option?.label ?? '')
                    .toLowerCase()
                    .includes(input.trim().toLowerCase())}
                />
              </label>
              <label className={styles.trendFilter}>
                <span>模型</span>
                <Select
                  aria-label="图表模型"
                  showSearch
                  optionFilterProp="label"
                  allowClear
                  placeholder="全部模型"
                  value={trendModel || undefined}
                  onChange={(value) => setTrendModel(value || '')}
                  options={[{ value: '', label: '全部模型' }, ...summary.modelRanking.map((row) => ({ value: row.modelId, label: row.modelId }))]}
                />
              </label>
            </div>
          </div>
          {selectedSceneSummary ? <p className={styles.trendSceneHint} aria-live="polite">
            {sceneLabel(selectedSceneSummary.scene)}
            <span>¥ {formatMicroYuan(selectedSceneSummary.platformCostMicroYuan)}</span>
            <span>{formatPoints(selectedSceneSummary.callCount)} 次</span>
            <span>扣 {formatPoints(selectedSceneSummary.billedPoints)} 织梦豆 / {formatKkMinor(selectedSceneSummary.billedKkMinor)} KK币</span>
            <span>占成本 {selectedSceneShare.toFixed(1)}%</span>
          </p> : null}
          <div className={styles.chartGrid}>
            <Card
              title={hasUserCharge ? '调用量、成本与毛利趋势' : '调用量与平台成本趋势'}
              className={styles.chartCard}
              extra={<Segmented<TrendChartType>
                size="small"
                value={trendChartType}
                onChange={setTrendChartType}
                options={[
                  { label: '折线', value: 'line' },
                  { label: '柱状', value: 'bar' },
                ]}
              />}
            >
              <Spin spinning={trendLoading}>
                {trendError ? <Alert type="error" showIcon message={trendError} action={<Button onClick={() => setTrendRetry((count) => count + 1)}>重试</Button>} /> : trendData.length ? <div role="img" aria-label="按日期展示调用次数和平台成本趋势" className={styles.chart}>
                  <ResponsiveContainer width="100%" height={280}>
                    {trendChartType === 'line' ? (
                      <LineChart
                        data={trendData}
                        margin={{ top: 12, right: 8, left: 0, bottom: 4 }}
                        style={{ cursor: 'pointer' }}
                        onClick={(state) => {
                          const label = (state as { activeLabel?: string | number } | null)?.activeLabel;
                          const range = typeof label === 'string' ? dayRange(label) : null;
                          if (range) drillDown(
                            [`日期 ${label}`, trendScene && sceneLabel(trendScene), trendModel].filter(Boolean).join(' · '),
                            { ...range, scene: trendScene || undefined, modelId: trendModel || undefined },
                          );
                        }}
                      >
                        <CartesianGrid strokeDasharray="3 3" stroke="var(--color-text)" />
                        <XAxis dataKey="date" tick={{ fill: 'var(--color-text-muted)', fontSize: 12 }} />
                        <YAxis yAxisId="calls" allowDecimals={false} tick={{ fill: 'var(--color-text-muted)', fontSize: 12 }} />
                        <YAxis yAxisId="cost" orientation="right" tick={{ fill: 'var(--color-text-muted)', fontSize: 12 }} />
                        <ChartTooltip />
                        <Legend />
                        <Line isAnimationActive={false} yAxisId="calls" type="monotone" dataKey="callCount" name="调用次数" stroke="var(--color-accent)" strokeWidth={2.5} dot={{ r: 3 }} />
                        <Line isAnimationActive={false} yAxisId="cost" type="monotone" dataKey="platformCostYuan" name="平台成本（元）" stroke="var(--color-highlight)" strokeWidth={2.5} dot={{ r: 3 }} />
                        {hasUserCharge ? <Line isAnimationActive={false} yAxisId="cost" type="monotone" dataKey="userChargeYuan" name="用户扣费折算（元）" stroke="var(--color-success, #3fb37f)" strokeWidth={2} dot={{ r: 2 }} /> : null}
                        {hasUserCharge ? <Line isAnimationActive={false} yAxisId="cost" type="monotone" dataKey="marginYuan" name="毛利（元）" stroke="var(--color-primary)" strokeDasharray="5 4" strokeWidth={2} dot={false} /> : null}
                      </LineChart>
                    ) : (
                      <BarChart
                        data={trendData}
                        margin={{ top: 12, right: 8, left: 0, bottom: 4 }}
                        style={{ cursor: 'pointer' }}
                        onClick={(state) => {
                          const label = (state as { activeLabel?: string | number } | null)?.activeLabel;
                          const range = typeof label === 'string' ? dayRange(label) : null;
                          if (range) drillDown(
                            [`日期 ${label}`, trendScene && sceneLabel(trendScene), trendModel].filter(Boolean).join(' · '),
                            { ...range, scene: trendScene || undefined, modelId: trendModel || undefined },
                          );
                        }}
                      >
                        <CartesianGrid strokeDasharray="3 3" stroke="var(--color-text)" />
                        <XAxis dataKey="date" tick={{ fill: 'var(--color-text-muted)', fontSize: 12 }} />
                        <YAxis yAxisId="calls" allowDecimals={false} tick={{ fill: 'var(--color-text-muted)', fontSize: 12 }} />
                        <YAxis yAxisId="cost" orientation="right" tick={{ fill: 'var(--color-text-muted)', fontSize: 12 }} />
                        <ChartTooltip />
                        <Legend />
                        <Bar isAnimationActive={false} yAxisId="calls" dataKey="callCount" name="调用次数" fill="var(--color-accent)" radius={[4, 4, 0, 0]} />
                        <Bar isAnimationActive={false} yAxisId="cost" dataKey="platformCostYuan" name="平台成本（元）" fill="var(--color-highlight)" radius={[4, 4, 0, 0]} />
                        {hasUserCharge ? <Bar isAnimationActive={false} yAxisId="cost" dataKey="userChargeYuan" name="用户扣费折算（元）" fill="var(--color-success, #3fb37f)" radius={[4, 4, 0, 0]} /> : null}
                        {hasUserCharge ? <Bar isAnimationActive={false} yAxisId="cost" dataKey="marginYuan" name="毛利（元）" fill="var(--color-primary)" radius={[4, 4, 0, 0]} /> : null}
                      </BarChart>
                    )}
                  </ResponsiveContainer>
                </div> : <Empty description="暂无趋势数据" />}
              </Spin>
            </Card>
            <Card
              title="排行"
              className={styles.chartCard}
              extra={<Segmented<RankingView>
                size="small"
                value={effectiveRankingView}
                onChange={setRankingView}
                options={[
                  ...(sceneRows.length ? [{ label: '用途', value: 'scene' as const }] : []),
                  { label: '调用', value: 'calls' },
                  { label: '成本', value: 'cost' },
                ]}
              />}
            >
              <Spin spinning={trendLoading && effectiveRankingView !== 'scene'}>
                {rankingEmpty ? <Empty description="暂无排行数据" /> : <div
                  role="img"
                  aria-label={effectiveRankingView === 'scene' ? '按用途展示平台成本排行' : effectiveRankingView === 'calls' ? '按模型展示调用次数排行' : '按模型展示平台成本排行'}
                  className={styles.chart}
                >
                  <ResponsiveContainer width="100%" height={280}>
                    <BarChart
                      data={(
                        effectiveRankingView === 'scene'
                          ? sceneRanking
                          : effectiveRankingView === 'calls'
                            ? callRanking
                            : costRanking
                      ) as Array<{
                        name: string;
                        modelId?: string;
                        scene?: string;
                        callCount?: number;
                        platformCostMicroYuan?: number;
                        platformCostYuan?: number;
                        share?: number;
                      }>}
                      layout="vertical"
                      margin={{ top: 8, right: 12, left: 8, bottom: 4 }}
                    >
                      <CartesianGrid strokeDasharray="3 3" stroke="var(--color-text)" />
                      <XAxis type="number" allowDecimals={effectiveRankingView !== 'calls'} />
                      <YAxis type="category" dataKey="name" width={136} tick={{ fill: 'var(--color-text-secondary)', fontSize: 11 }} />
                      <ChartTooltip
                        labelFormatter={(_, payload) => {
                          const row = (payload as unknown as { payload?: { modelId?: string; name?: string; scene?: string } }[] | undefined)?.[0]?.payload;
                          if (!row) return _;
                          if (row.modelId) return row.modelId;
                          if (row.scene) return sceneLabel(row.scene);
                          return row.name || _;
                        }}
                      />
                      {effectiveRankingView === 'scene' ? (
                        <Bar
                          isAnimationActive={false}
                          dataKey="platformCostYuan"
                          name="平台成本（元）"
                          fill="var(--color-highlight)"
                          radius={[0, 6, 6, 0]}
                          cursor="pointer"
                          onClick={(d) => {
                            const sceneKey = (d as { payload?: { scene?: string } })?.payload?.scene;
                            if (sceneKey) setTrendScene((current) => current === sceneKey ? '' : sceneKey);
                          }}
                        />
                      ) : effectiveRankingView === 'calls' ? (
                        <Bar
                          isAnimationActive={false}
                          dataKey="callCount"
                          name="调用次数"
                          fill="var(--color-accent)"
                          radius={[0, 6, 6, 0]}
                          cursor="pointer"
                          onClick={(d) => {
                            const id = (d as { payload?: { modelId?: string } })?.payload?.modelId;
                            if (id) setTrendModel((current) => current === id ? '' : id);
                          }}
                        />
                      ) : (
                        <Bar
                          isAnimationActive={false}
                          dataKey="platformCostYuan"
                          name="平台成本（元）"
                          fill="var(--color-highlight)"
                          radius={[0, 6, 6, 0]}
                          cursor="pointer"
                          onClick={(d) => {
                            const id = (d as { payload?: { modelId?: string } })?.payload?.modelId;
                            if (id) drillDown(`模型 ${id}`, { modelId: id, scene: trendScene || undefined });
                          }}
                        />
                      )}
                    </BarChart>
                  </ResponsiveContainer>
                </div>}
              </Spin>
              <p className={styles.rankingHint}>
                {effectiveRankingView === 'scene' ? '点柱子筛选用途，再点一次取消' : effectiveRankingView === 'cost' ? '点柱子查看该模型明细' : '点柱子筛选模型趋势'}
              </p>
            </Card>
          </div>
        </section>

        {userRows.length ? <Card title="用户排行" className={styles.tableCard} extra={<span className={styles.tableHint}>按平台成本排序 · 点「明细」查看该用户的调用</span>}>
          <Table<AiBillingUserRankingRow>
            rowKey="userId"
            size="small"
            columns={userColumns}
            dataSource={[...userRows].sort((a, b) => b.platformCostMicroYuan - a.platformCostMicroYuan).slice(0, 10)}
            pagination={false}
            scroll={{ x: 640 }}
          />
        </Card> : null}

      </Spin>

      <div ref={detailRef} className={styles.detailAnchor}>
        <Card
          className={`${styles.tableCard} ${styles.detailCard}`}
          title={(
            <div className={styles.detailCardTitle}>
              <h3>用量明细</h3>
              <p>按日期或作品筛选均可 · 默认全站作品；总览 / 趋势 / 排行仍为近 7 天。</p>
            </div>
          )}
          extra={(
            <div className={styles.detailCardExtra}>
              <Segmented<TableView>
                size="middle"
                value={tableView}
                onChange={switchTableView}
                options={[
                  { label: '按作品聚合', value: 'aggregate' },
                  { label: '调用明细', value: 'detail' },
                ]}
              />
              <Button
                onClick={() => (tableView === 'aggregate' ? queryAggregate(aggregatePage) : refresh())}
                loading={tableView === 'aggregate' ? aggregateLoading : attemptLoading}
              >刷新</Button>
            </div>
          )}
        >
          <div className={styles.detailFilters}>
            <label className={`${styles.field} ${styles.timeField}`}><span>时间</span><Segmented<PeriodPreset>
              size="middle"
              value={period}
              onChange={setPeriod}
              options={[
                { label: '今日', value: 'today' },
                { label: '近 7 天', value: '7d' },
                { label: '近 30 天', value: '30d' },
                { label: '自定义', value: 'custom' },
              ]}
            /></label>
            {period === 'custom' ? <label className={`${styles.field} ${styles.timeField}`}><span>自定义范围</span><DatePicker.RangePicker
              size="middle"
              showTime
              allowClear
              onChange={(dates) => setCustomRange(dates?.[0] && dates?.[1] ? {
                from: dates[0].toISOString(),
                to: dates[1].toISOString(),
              } : null)}
            /></label> : null}
            <label className={styles.field}><span>作品</span><Input
              size="middle"
              allowClear
              value={gameKeyword}
              onChange={(event) => setGameKeyword(event.target.value)}
              onPressEnter={runTableQuery}
              placeholder="全站作品"
              aria-label="作品，留空为全站作品"
            /></label>
            {tableView === 'detail' ? (
              <>
                <label className={styles.field}><span>用户</span><Input size="middle" allowClear value={userKeyword} onChange={(event) => setUserKeyword(event.target.value)} placeholder="昵称 / userCode / userId" /></label>
                <label className={styles.field}><span>模型</span><Select
                  size="middle"
                  allowClear
                  showSearch
                  optionFilterProp="label"
                  value={modelId || undefined}
                  onChange={(value) => setModelId(value || '')}
                  options={modelOptions}
                  placeholder="全部模型"
                /></label>
                <label className={styles.field}><span>状态</span><Select size="middle" value={status} onChange={setStatus} options={[
                  { label: '全部状态', value: '' },
                  { label: '进行中', value: 'started' },
                  { label: '成功', value: 'succeeded' },
                  { label: '失败', value: 'failed' },
                  { label: '未完整交付', value: 'incomplete' },
                  { label: '已取消', value: 'cancelled' },
                ]} /></label>
                <label className={styles.field}><span>是否实际扣费</span><Select<BilledToUserFilter> size="middle" value={billedToUser} onChange={setBilledToUser} options={[
                  { label: '全部', value: '' },
                  { label: '已实际扣费', value: 'true' },
                  { label: '未实际扣费', value: 'false' },
                ]} /></label>
                <label className={styles.field}><span>币种</span><Select<CurrencyTypeFilter> size="middle" value={currencyType} onChange={setCurrencyType} options={[
                  { label: '全部币种', value: '' },
                  { label: 'KK币', value: 'kk' },
                  { label: '织梦豆', value: 'points' },
                ]} /></label>
                <label className={styles.field}><span>用途</span><Select size="middle" value={scene} onChange={setScene} options={[
                  { label: '全部用途', value: '' },
                  ...Object.entries(SCENE_LABEL).filter(([value]) => value.startsWith('romance_admin_') || value === 'txt_doc_parse' || value === 'unknown').map(([value, label]) => ({ label, value })),
                ]} /></label>
                {hasTraceData ? <label className={styles.field}><span>请求编号 / 任务分组</span><Input size="middle" allowClear value={traceKeyword} onChange={(event) => setTraceKeyword(event.target.value)} placeholder="clientRequestId / traceGroupId" /></label> : null}
              </>
            ) : null}
            <Button
              type="primary"
              className={styles.queryButton}
              onClick={runTableQuery}
              loading={tableView === 'aggregate' ? aggregateLoading : attemptLoading}
              disabled={period === 'custom' && !customRange}
            >查询</Button>
          </div>
          {drill && tableView === 'detail' ? <div className={styles.drillBar} role="status">
            <span className={styles.drillLabel}>正在查看</span>
            <Tag closable onClose={(e) => { e.preventDefault(); clearDrill(); }} className={styles.drillTag}>{drill.label}</Tag>
            <span className={styles.tableHint}>来自图表或聚合行下钻</span>
          </div> : null}
          {tableView === 'aggregate' ? (
            <>
              {aggregateError ? <Alert type="error" showIcon message={aggregateError} action={<Button onClick={() => queryAggregate(aggregatePage)}>重试</Button>} /> : null}
              <Table<AiBillingUsageRow>
                rowKey={(row) => `${row.fileId || 'none'}-${row.platformSource}-${row.gatewayRoute}-${row.modelId}-${row.currencyType}`}
                columns={aggregateColumns}
                dataSource={summary.items}
                loading={aggregateLoading}
                pagination={{
                  current: summary.aggregatePagination.page,
                  pageSize: summary.aggregatePagination.pageSize,
                  total: summary.aggregatePagination.total,
                  showSizeChanger: false,
                  showQuickJumper: true,
                  showTotal: (total) => `共 ${total} 条`,
                }}
                onChange={(paginationState, _filters, sorter) => {
                  const size = 10;
                  const activeSorter = Array.isArray(sorter) ? sorter[0] : sorter;
                  const sortBy: AggregateSortBy = activeSorter?.columnKey === 'platformCostMicroYuan'
                    ? 'cost'
                    : activeSorter?.columnKey === 'billedUnits'
                      ? 'charge'
                      : 'calls';
                  const sortOrder: AggregateSortOrder = activeSorter?.order === 'ascend' ? 'ascend' : 'descend';
                  const sortChanged = sortBy !== aggregateSortBy || sortOrder !== aggregateSortOrder;
                  setAggregateSortBy(sortBy);
                  setAggregateSortOrder(sortOrder);
                  queryAggregate(sortChanged ? 1 : paginationState.current || 1, size, sortBy, sortOrder);
                }}
                scroll={{ x: 980 }}
                locale={{ emptyText: <Empty description="暂无符合条件的聚合数据" /> }}
              />
            </>
          ) : (
            <>
              {attemptError ? <Alert type="error" showIcon message={attemptError} action={<Button onClick={() => void loadAttempts(appliedFilters, pagination.page, pagination.pageSize)}>重试</Button>} /> : null}
              <Table<AiBillingUsageDisplayRow>
                rowKey="id"
                columns={attemptColumns}
                dataSource={displayAttempts}
                expandable={{
                  expandedRowRender: renderTrace,
                  rowExpandable: (row) => !row.isTxtDocParseSummary,
                  columnTitle: '溯源',
                }}
                loading={attemptLoading}
                scroll={{ x: 1720 }}
                locale={{ emptyText: <Empty description="暂无符合条件的调用明细" /> }}
                pagination={{
                  current: pagination.page,
                  pageSize: pagination.pageSize,
                  total: pagination.total,
                  pageSizeOptions: PAGE_SIZE_OPTIONS,
                  showSizeChanger: true,
                  components: { sizeChanger: AttemptPageSizeSelect },
                  showQuickJumper: true,
                  showTotal: (total) => `共 ${total} 条上游记录，TXT 文档解析按任务汇总显示`,
                  onChange: changePage,
                }}
              />
            </>
          )}
        </Card>
      </div>
    </div>
  </ConfigProvider>;
};

export default AiUsageDashboard;
