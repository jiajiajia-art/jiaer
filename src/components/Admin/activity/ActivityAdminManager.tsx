import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import activityApi from '../../../api/activity/activityApi';
import type {
  AdminActivityListItem,
  WorkActivity,
  WorkActivityAward,
  WorkActivityPayload,
  WorkActivityStatus,
  WorkActivitySubmission,
  WorkParticipationMode,
  WorkSubmissionMetricKey,
  WorkSubmissionSortKey,
  WorkSubmissionStatus,
  WorkSubmissionStatusFilter,
} from '../../../api/activity/activity.type';
import { WORK_SUBMISSION_REJECT_REASONS } from '../../../api/activity/activity.type';
import { getApiErrorMessage } from '../../../utils/error';
import { appPath } from '../../../lib/appBasePath';
import {
  ACTIVITY_PAGE_HTML_NAME_HINT,
  validateActivityHtmlFileName,
} from '../../../lib/activityHtmlFileName';
import { HOST_ADDRESS } from '../../../config';
import { getImageUrl } from '../../../utils/constants';
import { bumpCacheBust, withCacheBust } from '../../../utils/imageCache';
import { toDisplayCoverUrl } from '../../../utils/displayCoverUrl';
import { getGameTypeLabel } from '../../../utils/gameTypeLabel';
import { useImageCropper } from '../../../hooks/useImageCropper';
import ActivitySettlePanel from './ActivitySettlePanel';
import ActivityResultHtmlPanel from './ActivityResultHtmlPanel';
import ActivityRecommendPanel from './ActivityRecommendPanel';
import ActivityDashboardPanel from './ActivityDashboardPanel';
import ImageCropModal from '../../CommonModal/ImageCropModal';
import styles from './ActivityAdminManager.module.css';

function resolveSubmissionCoverSrc(item: WorkActivitySubmission): string {
  const raw = (item.coverUrlSnapshot || item.portraitCoverUrlSnapshot || '').trim();
  if (!raw) return '';
  const display = toDisplayCoverUrl(raw) || raw;
  return getImageUrl(display);
}

type DetailTab =
  | 'config'
  | 'submissions'
  | 'settle'
  | 'result'
  | 'recommend'
  | 'dashboard';

type ActivityFormState = {
  name: string;
  themeName: string;
  themeTag: string;
  summary: string;
  startAt: string;
  submitDeadlineAt: string;
  settleAt: string;
  resultAt: string;
  participationMode: WorkParticipationMode;
  exclusiveGroupId: string;
  exclusiveGroupName: string;
  status: WorkActivityStatus;
  /** ACTIVITY_CONFIG.submitUrl */
  submitUrl: string;
  /** ACTIVITY_CONFIG.apiBase */
  pageApiBase: string;
  clientVisible: boolean;
  creatorCarouselEnabled: boolean;
  creatorCarouselOrder: string;
  clientBannerUrl: string;
  clientSummary: string;
};

function defaultSubmitUrl(): string {
  if (typeof window === 'undefined') return '';
  return `${window.location.origin}${appPath('/create/new')}`;
}

/** 活动页拉接口用；开发空 HOST 时回退本机 wrangler */
function defaultPageApiBase(): string {
  const fromEnv = String(HOST_ADDRESS || '').trim().replace(/\/$/, '');
  if (fromEnv) return fromEnv;
  if (typeof window !== 'undefined') return 'http://localhost:3000';
  return '';
}

const STATUS_LABEL: Record<WorkActivityStatus, string> = {
  draft: '草稿',
  pending_publish: '待发布',
  scheduled: '未开始',
  ongoing: '进行中',
  settling: '结算中',
  ended: '已结束',
  archived: '已归档',
  offline: '已下线',
};

const PARTICIPATION_MODE_LABEL: Record<WorkParticipationMode, string> = {
  MULTIPLE: '可同时参加多个',
  EXCLUSIVE_GROUP: '同组互斥',
  EXCLUSIVE_ALL: '与全部互斥',
};

/**
 * 仅写回库内 status 时用（恢复上线 / 正式页发布把 draft 推进赛程态）。
 * 列表/详情/筛选展示一律用接口 displayStatus，不在此重复推算。
 */
function nextScheduleStatus(input: {
  startAt?: string | null;
  submitDeadlineAt?: string | null;
  nowMs?: number;
}): WorkActivityStatus {
  const now = input.nowMs ?? Date.now();
  const startMs = input.startAt ? Date.parse(input.startAt) : Number.NaN;
  const deadlineMs = input.submitDeadlineAt ? Date.parse(input.submitDeadlineAt) : Number.NaN;
  if (!Number.isNaN(deadlineMs) && now > deadlineMs) return 'settling';
  if (!Number.isNaN(startMs) && now < startMs) return 'scheduled';
  return 'ongoing';
}

function pageStatusLabel(item: Pick<AdminActivityListItem, 'pageOfficialUrl' | 'pagePreviewUrl'>): string {
  if (item.pageOfficialUrl) return '已发布HTML';
  if (item.pagePreviewUrl) return '仅预览';
  return '未上传';
}

const emptyForm = (): ActivityFormState => ({
  name: '',
  themeName: '',
  themeTag: '',
  summary: '',
  startAt: '',
  submitDeadlineAt: '',
  settleAt: '',
  resultAt: '',
  participationMode: 'MULTIPLE',
  exclusiveGroupId: '',
  exclusiveGroupName: '',
  status: 'draft',
  submitUrl: defaultSubmitUrl(),
  pageApiBase: defaultPageApiBase(),
  clientVisible: true,
  creatorCarouselEnabled: false,
  creatorCarouselOrder: '',
  clientBannerUrl: '',
  clientSummary: '',
});

/** datetime-local ↔ ISO(+08:00) */
function toDatetimeLocalValue(value?: string | null): string {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  const offsetMs = 8 * 60 * 60 * 1000;
  const local = new Date(date.getTime() + offsetMs);
  return local.toISOString().slice(0, 16);
}

function fromDatetimeLocalValue(value: string): string | null {
  const trimmed = value.trim();
  if (!trimmed) return null;
  return `${trimmed}:00+08:00`;
}

function formatDisplayTime(value?: string | null): string {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  const hh = String(date.getHours()).padStart(2, '0');
  const mm = String(date.getMinutes()).padStart(2, '0');
  return `${y}-${m}-${d} ${hh}:${mm}`;
}

function activityToForm(activity: WorkActivity): ActivityFormState {
  return {
    name: activity.name || '',
    themeName: activity.themeName || '',
    themeTag: activity.themeTag || '',
    summary: activity.summary || '',
    startAt: toDatetimeLocalValue(activity.startAt),
    submitDeadlineAt: toDatetimeLocalValue(activity.submitDeadlineAt),
    settleAt: toDatetimeLocalValue(activity.settleAt),
    resultAt: toDatetimeLocalValue(activity.resultAt),
    participationMode: activity.participationMode || 'MULTIPLE',
    exclusiveGroupId: activity.exclusiveGroupId || '',
    exclusiveGroupName: activity.exclusiveGroupName || '',
    status: activity.status || 'draft',
    submitUrl: (activity.submitUrl || '').trim() || defaultSubmitUrl(),
    pageApiBase: (activity.pageApiBase || '').trim() || defaultPageApiBase(),
    clientVisible: activity.clientVisible !== false,
    creatorCarouselEnabled: Boolean(activity.creatorCarouselEnabled),
    creatorCarouselOrder: activity.creatorCarouselOrder != null ? String(activity.creatorCarouselOrder) : '',
    clientBannerUrl: activity.clientBannerUrl || '',
    clientSummary: activity.clientSummary || '',
  };
}

function formToPayload(form: ActivityFormState): WorkActivityPayload {
  const orderRaw = form.creatorCarouselOrder.trim();
  const orderNum = orderRaw ? Number(orderRaw) : null;
  return {
    name: form.name.trim(),
    themeName: form.themeName.trim(),
    themeTag: form.themeTag.trim(),
    summary: form.summary.trim() || undefined,
    startAt: fromDatetimeLocalValue(form.startAt),
    submitDeadlineAt: fromDatetimeLocalValue(form.submitDeadlineAt),
    settleAt: fromDatetimeLocalValue(form.settleAt),
    resultAt: fromDatetimeLocalValue(form.resultAt),
    participationMode: form.participationMode,
    exclusiveGroupId: form.participationMode === 'EXCLUSIVE_GROUP'
      ? (form.exclusiveGroupId.trim() || null)
      : null,
    exclusiveGroupName: form.participationMode === 'EXCLUSIVE_GROUP'
      ? (form.exclusiveGroupName.trim() || null)
      : null,
    status: form.status,
    submitUrl: form.submitUrl.trim() || defaultSubmitUrl(),
    pageApiBase: form.pageApiBase.trim() || null,
    clientVisible: form.clientVisible,
    creatorCarouselEnabled: form.creatorCarouselEnabled,
    creatorCarouselOrder: orderNum != null && Number.isFinite(orderNum) ? orderNum : null,
    clientBannerUrl: form.clientBannerUrl.trim() || null,
    clientSummary: form.clientSummary.trim() || null,
  };
}

/** 四个时间必填，且活动开始 < 投稿截止 ≤ 计划结算日 ≤ 计划公示日 */
function validateActivityScheduleTimes(
  payload: Pick<WorkActivityPayload, 'startAt' | 'submitDeadlineAt' | 'settleAt' | 'resultAt'>,
): string | null {
  if (!payload.startAt || !payload.submitDeadlineAt || !payload.settleAt || !payload.resultAt) {
    return '请完整填写活动开始、投稿截止、计划结算日与计划公示日';
  }
  const start = Date.parse(payload.startAt);
  const deadline = Date.parse(payload.submitDeadlineAt);
  const settle = Date.parse(payload.settleAt);
  const result = Date.parse(payload.resultAt);
  if ([start, deadline, settle, result].some((t) => Number.isNaN(t))) {
    return '时间格式无效，请重新选择';
  }
  if (!(start < deadline)) return '投稿截止须晚于活动开始';
  if (deadline > settle) return '计划结算日须不早于投稿截止';
  if (settle > result) return '计划公示日须不早于计划结算日';
  return null;
}

function openWork(fileId: string) {
  const url = `${window.location.origin}${appPath(`/game/${encodeURIComponent(fileId)}`)}`;
  window.open(url, '_blank', 'noopener,noreferrer');
}

type ActivityAdminManagerProps = {
  /** 路由前缀：/operator/activities */
  basePath?: string;
};

const ActivityAdminManager: React.FC<ActivityAdminManagerProps> = ({
  basePath = '/operator/activities',
}) => {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const selectedId = searchParams.get('id') || '';

  const [activities, setActivities] = useState<AdminActivityListItem[]>([]);
  const [selected, setSelected] = useState<WorkActivity | null>(null);
  const [form, setForm] = useState<ActivityFormState>(emptyForm());
  const [detailTab, setDetailTab] = useState<DetailTab>('config');
  const [listLoading, setListLoading] = useState(false);
  const [detailLoading, setDetailLoading] = useState(false);
  const [saving, setSaving] = useState(false);

  const [createOpen, setCreateOpen] = useState(false);
  const [createForm, setCreateForm] = useState<ActivityFormState>(emptyForm());

  const [htmlFile, setHtmlFile] = useState<File | null>(null);
  const [htmlBusy, setHtmlBusy] = useState(false);
  const [bannerBusy, setBannerBusy] = useState(false);

  const [listStatusFilter, setListStatusFilter] = useState<WorkActivityStatus | 'all'>('all');
  const [submissionFilter, setSubmissionFilter] = useState<WorkSubmissionStatusFilter>('all');
  const [submissions, setSubmissions] = useState<WorkActivitySubmission[]>([]);
  const [submissionsLoading, setSubmissionsLoading] = useState(false);
  const [submissionPage, setSubmissionPage] = useState(1);
  const [submissionTotalPages, setSubmissionTotalPages] = useState(1);
  const [submissionKeyword, setSubmissionKeyword] = useState('');
  const [submissionMetric, setSubmissionMetric] = useState<WorkSubmissionMetricKey | ''>('');
  const [submissionMin, setSubmissionMin] = useState('');
  const [submissionSort, setSubmissionSort] = useState<WorkSubmissionSortKey | ''>('');
  const [submissionOrder, setSubmissionOrder] = useState<'asc' | 'desc'>('desc');
  const [approvedQuery, setApprovedQuery] = useState<{
    keyword: string;
    metric: WorkSubmissionMetricKey | '';
    min: string;
    sort: WorkSubmissionSortKey | '';
    order: 'asc' | 'desc';
  }>({ keyword: '', metric: '', min: '', sort: '', order: 'desc' });
  const [selectedSubmissionIds, setSelectedSubmissionIds] = useState<Array<string | number>>([]);
  const [importAwardId, setImportAwardId] = useState('');
  const [awardOptions, setAwardOptions] = useState<WorkActivityAward[]>([]);
  /** 名单草稿可写（editing）才允许从投稿导入 */
  const [awardsDraftEditable, setAwardsDraftEditable] = useState(false);
  const [importBusy, setImportBusy] = useState(false);

  const [rejectTarget, setRejectTarget] = useState<WorkActivitySubmission | null>(null);
  const [rejectReason, setRejectReason] = useState('');
  const [reviewBusyId, setReviewBusyId] = useState<string | number | null>(null);

  const selectActivity = useCallback((activityId: string) => {
    if (!window.location.pathname.startsWith(basePath)) {
      navigate(activityId ? `${basePath}?id=${encodeURIComponent(activityId)}` : basePath);
      return;
    }
    const next = new URLSearchParams(searchParams);
    if (activityId) next.set('id', activityId);
    else next.delete('id');
    setSearchParams(next, { replace: true });
  }, [basePath, navigate, searchParams, setSearchParams]);

  const loadList = useCallback(async (preferId?: string) => {
    try {
      setListLoading(true);
      const response = await activityApi.adminList();
      if (!response.data.success) {
        throw new Error(response.data.message || '加载活动列表失败');
      }
      const list = response.data.data || [];
      setActivities(list);
      const currentId = preferId ?? selectedId;
      if (currentId && list.some((item) => item.activityId === currentId)) {
        return;
      }
      if (list[0]) {
        selectActivity(list[0].activityId);
      }
    } catch (error) {
      toast.error(getApiErrorMessage(error, '加载活动列表失败'));
    } finally {
      setListLoading(false);
    }
  // selectedId 仅用于首次自动选中；列表刷新不因 id 变化重拉
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectActivity]);

  const loadDetail = useCallback(async (activityId: string) => {
    if (!activityId) {
      setSelected(null);
      setForm(emptyForm());
      return;
    }
    try {
      setDetailLoading(true);
      const response = await activityApi.adminGet(activityId);
      if (!response.data.success || !response.data.data) {
        throw new Error(response.data.message || '加载活动详情失败');
      }
      const activity = response.data.data;
      setSelected(activity);
      setForm(activityToForm(activity));
    } catch (error) {
      toast.error(getApiErrorMessage(error, '加载活动详情失败'));
      setSelected(null);
    } finally {
      setDetailLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadList(selectedId || undefined);
    // 仅挂载时拉列表
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    void loadDetail(selectedId);
  }, [loadDetail, selectedId]);

  const loadSubmissions = useCallback(async () => {
    if (!selectedId) return;
    try {
      setSubmissionsLoading(true);
      const minValue = approvedQuery.min.trim() === '' ? undefined : Number(approvedQuery.min);
      const response = await activityApi.adminSubmissions(selectedId, {
        status: submissionFilter === 'all' ? undefined : submissionFilter,
        keyword: submissionFilter === 'approved' && approvedQuery.keyword.trim()
          ? approvedQuery.keyword.trim()
          : undefined,
        metric: submissionFilter === 'approved' && approvedQuery.metric
          ? approvedQuery.metric
          : undefined,
        min: submissionFilter === 'approved'
          && approvedQuery.metric
          && minValue != null
          && Number.isFinite(minValue)
          ? minValue
          : undefined,
        sort: submissionFilter === 'approved' && approvedQuery.sort ? approvedQuery.sort : undefined,
        order: submissionFilter === 'approved' && approvedQuery.sort ? approvedQuery.order : undefined,
        page: submissionPage,
        pageSize: 20,
      });
      if (!response.data.success) {
        throw new Error(response.data.message || '加载投稿失败');
      }
      const data = response.data.data;
      setSubmissions(data.list || []);
      setSubmissionTotalPages(data.totalPages || 1);
      setSelectedSubmissionIds([]);
    } catch (error) {
      toast.error(getApiErrorMessage(error, '加载投稿失败'));
    } finally {
      setSubmissionsLoading(false);
    }
  }, [selectedId, submissionFilter, approvedQuery, submissionPage]);

  const loadAwardOptions = useCallback(async () => {
    if (!selectedId) {
      setAwardOptions([]);
      setAwardsDraftEditable(false);
      return;
    }
    try {
      const response = await activityApi.adminGetWinnersDraft(selectedId);
      const draft = response.data.data;
      const awards = draft?.awards || [];
      const listStatus = draft?.list?.status ?? null;
      const editable = listStatus === 'editing'
        || (!selected?.winnersPublishedAt && listStatus !== 'published');
      setAwardsDraftEditable(editable);
      setAwardOptions(awards);
      if (awards.length > 0) {
        setImportAwardId((prev) => {
          if (prev && awards.some((item) => String(item.awardId) === prev)) return prev;
          return String(awards[0].awardId);
        });
      } else {
        setImportAwardId('');
      }
    } catch {
      setAwardOptions([]);
      setAwardsDraftEditable(false);
    }
  }, [selectedId, selected?.winnersPublishedAt]);

  useEffect(() => {
    if (detailTab === 'submissions') {
      void loadSubmissions();
    }
  }, [detailTab, loadSubmissions]);

  useEffect(() => {
    if (detailTab === 'submissions' && submissionFilter === 'approved') {
      void loadAwardOptions();
    }
  }, [detailTab, submissionFilter, loadAwardOptions]);

  const handleCreate = async () => {
    const payload = formToPayload(createForm);
    if (!payload.name || !payload.themeName || !payload.themeTag) {
      toast.error('请填写活动名称、主题名称与主题标签');
      return;
    }
    const scheduleError = validateActivityScheduleTimes(payload);
    if (scheduleError) {
      toast.error(scheduleError);
      return;
    }
    if (payload.participationMode === 'EXCLUSIVE_GROUP' && !payload.exclusiveGroupId) {
      toast.error('同组互斥需填写互斥组标识');
      return;
    }
    try {
      setSaving(true);
      const response = await activityApi.adminCreate(payload);
      if (!response.data.success || !response.data.data) {
        throw new Error(response.data.message || '创建失败');
      }
      toast.success('活动已创建');
      setCreateOpen(false);
      setCreateForm(emptyForm());
      await loadList();
      selectActivity(response.data.data.activityId);
      setDetailTab('config');
    } catch (error) {
      toast.error(getApiErrorMessage(error, '创建活动失败'));
    } finally {
      setSaving(false);
    }
  };

  const handleSaveConfig = async () => {
    if (!selectedId) return;
    const payload = formToPayload(form);
    if (!payload.name || !payload.themeName || !payload.themeTag) {
      toast.error('请填写活动名称、主题名称与主题标签');
      return;
    }
    const scheduleError = validateActivityScheduleTimes(payload);
    if (scheduleError) {
      toast.error(scheduleError);
      return;
    }
    if (
      (payload.clientVisible || payload.creatorCarouselEnabled)
      && !(payload.clientBannerUrl || selected?.clientBannerUrl)
    ) {
      toast.error('开启「用户可见」或「创作顶栏展示」前，请先上传活动封面');
      return;
    }
    try {
      setSaving(true);
      const response = await activityApi.adminUpdate(selectedId, payload);
      if (!response.data.success) {
        throw new Error(response.data.message || '保存失败');
      }
      toast.success('活动配置已保存');
      await loadList();
      await loadDetail(selectedId);
    } catch (error) {
      toast.error(getApiErrorMessage(error, '保存活动失败'));
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!selected || selected.status !== 'draft') {
      toast.error('仅草稿可删除；其它状态请下线或归档');
      return;
    }
    if (!window.confirm(`确认删除草稿「${selected.name}」？`)) return;
    try {
      setSaving(true);
      const response = await activityApi.adminDelete(selected.activityId);
      if (!response.data.success) {
        throw new Error(response.data.message || '删除失败');
      }
      toast.success('草稿已删除');
      selectActivity('');
      await loadList();
    } catch (error) {
      toast.error(getApiErrorMessage(error, '删除失败'));
    } finally {
      setSaving(false);
    }
  };

  const handleOfflineOrArchive = async (status: 'offline' | 'archived') => {
    if (!selectedId) return;
    const payload = { ...formToPayload(form), status };
    try {
      setSaving(true);
      const response = await activityApi.adminUpdate(selectedId, payload);
      if (!response.data.success) {
        throw new Error(response.data.message || '操作失败');
      }
      toast.success(status === 'offline' ? '活动已下线' : '活动已归档');
      await loadList();
      await loadDetail(selectedId);
    } catch (error) {
      toast.error(getApiErrorMessage(error, '操作失败'));
    } finally {
      setSaving(false);
    }
  };

  /** 下线/归档恢复：有名单则回已结束，否则按开始/截止回到赛程态 */
  const resolveRestoreTargetStatus = (activity: WorkActivity): WorkActivityStatus => {
    if (activity.winnersPublishedAt) return 'ended';
    return nextScheduleStatus({
      startAt: activity.startAt,
      submitDeadlineAt: activity.submitDeadlineAt,
    });
  };

  const handleRestoreOnline = async () => {
    if (!selectedId || !selected) return;
    if (selected.status !== 'offline' && selected.status !== 'archived') return;
    const nextStatus = resolveRestoreTargetStatus(selected);
    const label = STATUS_LABEL[nextStatus] || nextStatus;
    if (!window.confirm(`确认恢复上线？恢复后状态为「${label}」。`)) return;
    const payload = { ...formToPayload(form), status: nextStatus };
    try {
      setSaving(true);
      const response = await activityApi.adminUpdate(selectedId, payload);
      if (!response.data.success) {
        throw new Error(response.data.message || '恢复失败');
      }
      toast.success(`已恢复为「${label}」`);
      await loadList();
      await loadDetail(selectedId);
    } catch (error) {
      toast.error(getApiErrorMessage(error, '恢复失败'));
    } finally {
      setSaving(false);
    }
  };

  const applyActivityDetail = (activity: WorkActivity) => {
    setSelected(activity);
    setForm(activityToForm(activity));
  };

  const handlePreviewHtml = async () => {
    if (!selectedId || !htmlFile) {
      toast.error('请先选择 HTML 文件');
      return;
    }
    const nameError = validateActivityHtmlFileName(htmlFile.name, 'page');
    if (nameError) {
      toast.error(nameError);
      setHtmlFile(null);
      return;
    }
    try {
      setHtmlBusy(true);
      const response = await activityApi.adminHtmlPreview(selectedId, htmlFile);
      if (!response.data.success || !response.data.data) {
        throw new Error(response.data.message || '预览上传失败');
      }
      toast.success('预览页已生成');
      applyActivityDetail(response.data.data);
      const url = response.data.data.pagePreviewUrl;
      if (url) window.open(url, '_blank', 'noopener,noreferrer');
      setHtmlFile(null);
      await loadList();
    } catch (error) {
      toast.error(getApiErrorMessage(error, '预览上传失败'));
    } finally {
      setHtmlBusy(false);
    }
  };

  const handleUploadBanner = useCallback(async (file: File) => {
    if (!selectedId) return;
    try {
      setBannerBusy(true);
      const response = await activityApi.adminUploadBanner(selectedId, file);
      if (!response.data.success || !response.data.data) {
        throw new Error(response.data.message || '上传失败');
      }
      toast.success('活动封面已上传');
      // 服务端路径不变（同 cover.webp），需 bump 才能刷掉浏览器缓存
      bumpCacheBust(response.data.data.clientBannerUrl);
      applyActivityDetail(response.data.data);
      await loadList();
    } catch (error) {
      toast.error(getApiErrorMessage(error, '活动封面上传失败'));
    } finally {
      setBannerBusy(false);
    }
  }, [selectedId, loadList]);

  const {
    cropPreset,
    pendingCropFile,
    openCropper,
    closeCropper,
    handleCropComplete,
  } = useImageCropper({
    preset: 'activityBanner',
    onCropped: async (croppedFile) => {
      await handleUploadBanner(croppedFile);
    },
  });

  const handlePickBanner = (file: File | null) => {
    if (!file) return;
    const okType = /image\/(jpeg|png|webp)/i.test(file.type) || /\.(jpe?g|png|webp)$/i.test(file.name);
    if (!okType) {
      toast.error('仅支持 jpg / png / webp');
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      toast.error('封面需不超过 5MB');
      return;
    }
    void openCropper(file).catch((error) => {
      console.error('open activity banner cropper failed:', error);
      toast.error('无法打开裁剪');
    });
  };

  const handleDeleteBanner = async () => {
    if (!selectedId || !selected?.clientBannerUrl) return;
    if (!window.confirm('确认清除活动封面？')) return;
    try {
      setBannerBusy(true);
      const response = await activityApi.adminDeleteBanner(selectedId);
      if (!response.data.success || !response.data.data) {
        throw new Error(response.data.message || '清除失败');
      }
      toast.success('活动封面已清除');
      applyActivityDetail(response.data.data);
      await loadList();
    } catch (error) {
      toast.error(getApiErrorMessage(error, '清除活动封面失败'));
    } finally {
      setBannerBusy(false);
    }
  };

  const handlePublishHtml = async () => {
    if (!selectedId) return;
    if (!selected?.pagePreviewUrl) {
      toast.error('请先上传并生成预览页');
      return;
    }
    if (!(selected.clientBannerUrl || form.clientBannerUrl)) {
      toast.error('请先上传活动封面，再发布正式页');
      return;
    }
    if (!window.confirm(selected?.pageOfficialUrl ? '确认用当前预览更新正式活动页？' : '确认发布当前预览为正式活动页？')) return;
    try {
      setHtmlBusy(true);
      const response = await activityApi.adminHtmlPublish(selectedId);
      if (!response.data.success || !response.data.data) {
        throw new Error(response.data.message || '发布失败');
      }
      let activity = response.data.data;
      // 正式页已发布时，若库内仍停在草稿/待发布，按时间同步进赛程态
      if (
        activity.pageOfficialUrl
        && (activity.status === 'draft' || activity.status === 'pending_publish')
      ) {
        const nextStatus = nextScheduleStatus({
          startAt: activity.startAt,
          submitDeadlineAt: activity.submitDeadlineAt,
        });
        const sync = await activityApi.adminUpdate(selectedId, {
          ...formToPayload(activityToForm(activity)),
          status: nextStatus,
        });
        if (sync.data.success && sync.data.data) {
          activity = sync.data.data;
        }
      }
      toast.success('活动页已发布/更新');
      applyActivityDetail(activity);
      const url = activity.pageOfficialUrl;
      if (url) window.open(url, '_blank', 'noopener,noreferrer');
      await loadList();
    } catch (error) {
      toast.error(getApiErrorMessage(error, '发布活动页失败'));
    } finally {
      setHtmlBusy(false);
    }
  };

  const handleReview = async (
    submission: WorkActivitySubmission,
    reviewStatus: WorkSubmissionStatus,
    reviewRemark?: string,
  ) => {
    try {
      setReviewBusyId(submission.id);
      const response = await activityApi.adminReviewSubmission(submission.id, {
        reviewStatus,
        reviewRemark,
      });
      if (!response.data.success) {
        throw new Error(response.data.message || '审核失败');
      }
      toast.success(
        reviewStatus === 'approved' ? '已通过' : reviewStatus === 'rejected' ? '已拒绝' : '已恢复待审',
      );
      setRejectTarget(null);
      setRejectReason('');
      await loadSubmissions();
      await loadList();
    } catch (error) {
      toast.error(getApiErrorMessage(error, '审核失败'));
    } finally {
      setReviewBusyId(null);
    }
  };

  const applyApprovedFilters = () => {
    setSubmissionPage(1);
    setApprovedQuery({
      keyword: submissionKeyword,
      metric: submissionMetric,
      min: submissionMin,
      sort: submissionSort,
      order: submissionOrder,
    });
  };

  const toggleSubmissionSelect = (id: string | number) => {
    setSelectedSubmissionIds((prev) => {
      const exists = prev.some((item) => String(item) === String(id));
      if (exists) return prev.filter((item) => String(item) !== String(id));
      return [...prev, id];
    });
  };

  const handleImportSelectedToAward = async (fileIdsOverride?: string[]) => {
    if (!selectedId) return;
    if (!awardsDraftEditable) {
      toast.error('名单已发布为只读，请先到「奖项配置」重新打开后再导入');
      return;
    }
    if (!importAwardId) {
      toast.error('请先在「奖项配置」新建奖项');
      return;
    }
    const fileIds = [...new Set(
      (fileIdsOverride
        || submissions
          .filter((item) => selectedSubmissionIds.some((id) => String(id) === String(item.id)))
          .map((item) => item.fileId)
      ).filter(Boolean),
    )];
    if (fileIds.length === 0) {
      toast.error('请先勾选要导入的作品');
      return;
    }
    const targetAward = awardOptions.find((item) => String(item.awardId) === String(importAwardId));
    const beforeFileIds = new Set((targetAward?.members || []).map((member) => member.fileId).filter(Boolean));
    try {
      setImportBusy(true);
      await activityApi.adminEnsureWinnersDraft(selectedId);
      const response = await activityApi.adminAddAwardMembers(selectedId, importAwardId, fileIds);
      if (!response.data.success) {
        throw new Error(response.data.message || '导入失败');
      }
      const nextAwards = response.data.data?.awards || [];
      const nextAward = nextAwards.find((item) => String(item.awardId) === String(importAwardId));
      const afterFileIds = new Set((nextAward?.members || []).map((member) => member.fileId).filter(Boolean));
      const addedCount = fileIds.filter((fileId) => !beforeFileIds.has(fileId) && afterFileIds.has(fileId)).length;
      const skippedCount = fileIds.length - addedCount;
      if (addedCount === 0) {
        toast.success(skippedCount > 0
          ? `未新增作品（${skippedCount} 部已在该奖项内或未写入）`
          : '未新增作品');
      } else if (skippedCount > 0) {
        toast.success(`新导入 ${addedCount} 部，另有 ${skippedCount} 部已在该奖项内或未写入`);
      } else {
        toast.success(`已导入 ${addedCount} 部作品`);
      }
      setSelectedSubmissionIds([]);
      setAwardOptions(nextAwards);
      const nextListStatus = response.data.data?.list?.status ?? null;
      setAwardsDraftEditable(
        nextListStatus === 'editing'
        || (!selected?.winnersPublishedAt && nextListStatus !== 'published'),
      );
    } catch (error) {
      toast.error(getApiErrorMessage(error, '导入奖项失败'));
    } finally {
      setImportBusy(false);
    }
  };

  const renderFormFields = (
    state: ActivityFormState,
    setState: React.Dispatch<React.SetStateAction<ActivityFormState>>,
    options?: {
      showStatus?: boolean;
      activityId?: string;
      displayStatus?: WorkActivityStatus;
    },
  ) => (
    <div className={styles.formGrid}>
      <label className={styles.field}>
        活动名称
        <input
          value={state.name}
          onChange={(e) => setState((prev) => ({ ...prev, name: e.target.value }))}
          placeholder="十月心动季"
        />
      </label>
      <label className={styles.field}>
        主题名称
        <input
          value={state.themeName}
          onChange={(e) => setState((prev) => ({ ...prev, themeName: e.target.value }))}
          placeholder="心动投稿"
        />
      </label>
      <label className={styles.field}>
        主题标签
        <input
          value={state.themeTag}
          onChange={(e) => setState((prev) => ({ ...prev, themeTag: e.target.value }))}
          placeholder="不可与其它活动重复"
        />
      </label>
      {options?.activityId ? (
        <label className={styles.field}>
          活动编号
          <input className={styles.fieldReadonlyPlain} value={options.activityId} readOnly />
        </label>
      ) : null}
      <label className={styles.field}>
        活动开始
        <input
          type="datetime-local"
          value={state.startAt}
          onChange={(e) => setState((prev) => ({ ...prev, startAt: e.target.value }))}
        />
      </label>
      <label className={styles.field}>
        投稿截止
        <input
          type="datetime-local"
          value={state.submitDeadlineAt}
          onChange={(e) => setState((prev) => ({ ...prev, submitDeadlineAt: e.target.value }))}
        />
      </label>
      <label className={styles.field}>
        <span className={styles.fieldLabel}>
          计划结算日
          <em>必填 · 不自动改状态</em>
        </span>
        <input
          type="datetime-local"
          value={state.settleAt}
          onChange={(e) => setState((prev) => ({ ...prev, settleAt: e.target.value }))}
        />
      </label>
      <label className={styles.field}>
        <span className={styles.fieldLabel}>
          计划公示日
          <em>必填 · 非公示页实际上线时间</em>
        </span>
        <input
          type="datetime-local"
          value={state.resultAt}
          onChange={(e) => setState((prev) => ({ ...prev, resultAt: e.target.value }))}
        />
      </label>
      {options?.showStatus && options.displayStatus ? (
          <div className={`${styles.field} ${styles.statusReadonly}`}>
            <span className={styles.statusReadonlyTitle}>当前状态</span>
            <div className={styles.statusReadonlyItem}>
              <strong>{STATUS_LABEL[options.displayStatus] || options.displayStatus}</strong>
            </div>
          </div>
      ) : null}
      <label className={styles.field}>
        参与模式
        <select
          value={state.participationMode}
          onChange={(e) => setState((prev) => ({
            ...prev,
            participationMode: e.target.value as WorkParticipationMode,
          }))}
        >
          <option value="MULTIPLE">可同时参加多个</option>
          <option value="EXCLUSIVE_GROUP">同组互斥</option>
          <option value="EXCLUSIVE_ALL">与全部互斥</option>
        </select>
      </label>
      {state.participationMode === 'EXCLUSIVE_GROUP' ? (
        <>
          <label className={styles.field}>
            互斥组标识
            <input
              value={state.exclusiveGroupId}
              onChange={(e) => setState((prev) => ({ ...prev, exclusiveGroupId: e.target.value }))}
              placeholder="同组活动填写相同标识"
            />
          </label>
          <label className={styles.field}>
            互斥组名称
            <input
              value={state.exclusiveGroupName}
              onChange={(e) => setState((prev) => ({ ...prev, exclusiveGroupName: e.target.value }))}
            />
          </label>
        </>
      ) : null}
      <label className={`${styles.field} ${styles.fieldWide}`}>
        摘要（可选）
        <textarea
          value={state.summary}
          onChange={(e) => setState((prev) => ({ ...prev, summary: e.target.value }))}
        />
      </label>
      {options?.showStatus ? (
        <>
          <label className={styles.field}>
            用户可见
            <select
              value={state.clientVisible ? '1' : '0'}
              onChange={(e) => setState((prev) => ({ ...prev, clientVisible: e.target.value === '1' }))}
            >
              <option value="1">是</option>
              <option value="0">否</option>
            </select>
          </label>
          <label className={styles.field}>
            创作顶栏展示
            <select
              value={state.creatorCarouselEnabled ? '1' : '0'}
              onChange={(e) => setState((prev) => ({
                ...prev,
                creatorCarouselEnabled: e.target.value === '1',
              }))}
            >
              <option value="0">否</option>
              <option value="1">是</option>
            </select>
          </label>
          <label className={styles.field}>
            顶栏排序
            <input
              value={state.creatorCarouselOrder}
              onChange={(e) => setState((prev) => ({ ...prev, creatorCarouselOrder: e.target.value }))}
              placeholder="数字越小越靠前"
            />
          </label>
          <label className={`${styles.field} ${styles.fieldWide}`}>
            用户侧简介
            <textarea
              value={state.clientSummary}
              onChange={(e) => setState((prev) => ({ ...prev, clientSummary: e.target.value }))}
              placeholder="展示在创作顶栏与活动列表"
            />
          </label>
        </>
      ) : null}
    </div>
  );

  const refreshSelectedActivity = useCallback(async () => {
    if (!selectedId) return;
    await loadList();
    await loadDetail(selectedId);
  }, [selectedId, loadList, loadDetail]);

  const listItem = useMemo(
    () => activities.find((item) => item.activityId === selectedId) || null,
    [activities, selectedId],
  );
  const pendingCount = listItem?.pendingCount ?? 0;

  const filteredActivities = useMemo(() => {
    if (listStatusFilter === 'all') return activities;
    return activities.filter((item) => item.displayStatus === listStatusFilter);
  }, [activities, listStatusFilter]);

  return (
    <div className={styles.panelStack}>
      <section className={styles.heroCard}>
        <div>
          <h2 className={styles.heroTitle}>活动管理</h2>
          <p className={styles.heroDesc}>管理活动页与投稿审核</p>
        </div>
        <button
          type="button"
          className={styles.primaryButton}
          onClick={() => {
            setCreateForm(emptyForm());
            setCreateOpen(true);
          }}
        >
          创建活动
        </button>
      </section>

      <div className={styles.mainGrid}>
        <section className={styles.panel}>
          <div className={styles.panelHead}>
            <h3 className={styles.panelTitle}>活动列表</h3>
            <div className={styles.panelHeadActions}>
              <label className={styles.filterField}>
                <span>状态</span>
                <select
                  className={styles.filterSelect}
                  value={listStatusFilter}
                  onChange={(e) => {
                    const value = e.target.value;
                    setListStatusFilter(value === 'all' ? 'all' : value as WorkActivityStatus);
                  }}
                >
                  <option value="all">全部</option>
                  {Object.entries(STATUS_LABEL)
                    .filter(([value]) => value !== 'pending_publish')
                    .map(([value, label]) => (
                      <option key={value} value={value}>{label}</option>
                    ))}
                </select>
              </label>
              <button type="button" className={styles.ghostButton} onClick={() => { void loadList(); }} disabled={listLoading}>
                刷新
              </button>
            </div>
          </div>
          {listLoading && activities.length === 0 ? (
            <div className={styles.emptyState}>加载中…</div>
          ) : activities.length === 0 ? (
            <div className={styles.emptyState}>暂无活动，请先创建</div>
          ) : filteredActivities.length === 0 ? (
            <div className={styles.emptyState}>当前筛选下暂无活动</div>
          ) : (
            <div className={styles.list}>
              {filteredActivities.map((item) => (
                <button
                  key={item.activityId}
                  type="button"
                  className={`${styles.listItem} ${item.activityId === selectedId ? styles.listItemActive : ''}`}
                  onClick={() => selectActivity(item.activityId)}
                >
                  <b className={styles.listItemName}>{item.name}</b>
                  <span className={styles.listItemMeta}>
                    {STATUS_LABEL[item.displayStatus] || item.displayStatus}
                    {' · '}
                    {pageStatusLabel(item)}
                  </span>
                  <div className={styles.itemStats}>
                    <span>待审<strong>{item.pendingCount}</strong></span>
                    <span>有效<strong>{item.approvedCount}</strong></span>
                  </div>
                </button>
              ))}
            </div>
          )}
        </section>

        <section className={styles.panel}>
          {!selectedId ? (
            <div className={styles.emptyState}>请选择左侧活动</div>
          ) : detailLoading && !selected ? (
            <div className={styles.emptyState}>加载详情…</div>
          ) : !selected ? (
            <div className={styles.emptyState}>活动不存在或加载失败</div>
          ) : (
            <>
              <div className={styles.detailHead}>
                <div>
                  <div className={styles.pillRow}>
                    <span className={styles.sectionBadge}>
                      {STATUS_LABEL[selected.displayStatus] || selected.displayStatus}
                    </span>
                    <span className={styles.sectionBadge}>
                      {PARTICIPATION_MODE_LABEL[selected.participationMode] || selected.participationMode}
                    </span>
                  </div>
                  <h2>{selected.name}</h2>
                  <p className={styles.detailMeta}>
                    {[
                      selected.themeName ? `主题 ${selected.themeName}` : '',
                      selected.exclusiveGroupName
                        ? `互斥组 ${selected.exclusiveGroupName}`
                        : '',
                    ].filter(Boolean).join(' · ') || '未设置主题'}
                  </p>
                  {(selected.startAt && selected.resultAt) || selected.activityId ? (
                    <p className={styles.detailMetaRow}>
                      {selected.startAt && selected.resultAt ? (
                        <span>
                          持续时间 {formatDisplayTime(selected.startAt)} – {formatDisplayTime(selected.resultAt)}
                        </span>
                      ) : null}
                      {selected.activityId ? <span>活动ID {selected.activityId}</span> : null}
                    </p>
                  ) : null}
                </div>
                <div className={styles.headActions}>
                  {selected.status === 'draft' ? (
                    <button type="button" className={styles.dangerButton} disabled={saving} onClick={() => { void handleDelete(); }}>
                      删除草稿
                    </button>
                  ) : selected.status === 'offline' || selected.status === 'archived' ? (
                    <>
                      <button
                        type="button"
                        className={styles.primaryButton}
                        disabled={saving}
                        onClick={() => { void handleRestoreOnline(); }}
                      >
                        恢复上线
                      </button>
                      {selected.status === 'offline' ? (
                        <button type="button" className={styles.secondaryButton} disabled={saving} onClick={() => { void handleOfflineOrArchive('archived'); }}>
                          归档
                        </button>
                      ) : null}
                    </>
                  ) : (
                    <>
                      <button type="button" className={styles.secondaryButton} disabled={saving} onClick={() => { void handleOfflineOrArchive('offline'); }}>
                        下线
                      </button>
                      <button type="button" className={styles.secondaryButton} disabled={saving} onClick={() => { void handleOfflineOrArchive('archived'); }}>
                        归档
                      </button>
                    </>
                  )}
                </div>
              </div>

              <nav className={styles.tabs}>
                {([
                  ['config', '活动配置'],
                  ['submissions', '投稿作品'],
                  ['settle', '奖项配置'],
                  ['result', '结果公示'],
                  ['recommend', '推荐'],
                  ['dashboard', '看板'],
                ] as Array<[DetailTab, string]>).map(([key, label]) => (
                  <button
                    key={key}
                    type="button"
                    className={`${styles.tabButton} ${detailTab === key ? styles.tabButtonActive : ''}`}
                    onClick={() => setDetailTab(key)}
                  >
                    {label}
                  </button>
                ))}
              </nav>

              {detailTab === 'config' ? (
                <div className={styles.configPanel}>
                  {renderFormFields(form, setForm, {
                    showStatus: true,
                    activityId: selected.activityId,
                    displayStatus: selected.displayStatus,
                  })}
                  <div className={styles.modalActions}>
                    <button type="button" className={styles.primaryButton} disabled={saving} onClick={() => { void handleSaveConfig(); }}>
                      保存配置
                    </button>
                  </div>

                  <div className={styles.configDivider} />

                  <div className={styles.pagePanel}>
                    <div className={styles.sectionHead}>
                      <strong>活动封面</strong>
                      <span>3:2 · jpg / png / webp ≤ 5MB</span>
                    </div>

                    <div className={`${styles.bannerFrame} ${selected.clientBannerUrl ? styles.bannerFrameFilled : ''}`}>
                      {selected.clientBannerUrl ? (
                        <img
                          key={withCacheBust(selected.clientBannerUrl)}
                          className={styles.bannerFrameImage}
                          src={withCacheBust(selected.clientBannerUrl)}
                          alt=""
                        />
                      ) : (
                        <div className={styles.bannerFrameEmpty}>
                          <strong>尚未上传封面</strong>
                          <span>发布正式活动页前需上传</span>
                        </div>
                      )}
                      <div className={styles.bannerFrameBar}>
                        <label className={styles.bannerPick}>
                          {bannerBusy ? '处理中…' : selected.clientBannerUrl ? '更换' : '选择图片'}
                          <input
                            type="file"
                            accept="image/jpeg,image/png,image/webp,.jpg,.jpeg,.png,.webp"
                            disabled={bannerBusy}
                            onChange={(e) => {
                              const file = e.target.files?.[0] || null;
                              e.target.value = '';
                              handlePickBanner(file);
                            }}
                          />
                        </label>
                        {selected.clientBannerUrl ? (
                          <button
                            type="button"
                            className={styles.bannerClear}
                            disabled={bannerBusy}
                            onClick={() => { void handleDeleteBanner(); }}
                          >
                            清除
                          </button>
                        ) : null}
                      </div>
                    </div>
                  </div>

                  <div className={styles.configDivider} />

                  <div className={styles.pagePanel}>
                    <div className={styles.sectionHead}>
                      <strong>活动页</strong>
                      <span>先保存注入配置，再上传 HTML 核对上线</span>
                    </div>

                    <div className={styles.pageBundle}>
                      <div className={styles.pageBundleSection}>
                        <p className={styles.pageBundleLabel}>注入配置</p>
                        <p className={styles.pageBundleHint}>
                          预览/发布时写入 HTML；只换文件不会改线上 CONFIG
                        </p>
                        <div className={styles.configFields}>
                          <label className={styles.field}>
                            活动 ID
                            <input className={styles.fieldReadonlyPlain} value={selected.activityId} readOnly />
                          </label>
                          <label className={styles.field}>
                            接口地址
                            <input
                              value={form.pageApiBase}
                              onChange={(e) => setForm((prev) => ({ ...prev, pageApiBase: e.target.value }))}
                              placeholder={defaultPageApiBase()}
                            />
                          </label>
                          <label className={`${styles.field} ${styles.fieldWide}`}>
                            投稿跳转链接
                            <input
                              value={form.submitUrl}
                              onChange={(e) => setForm((prev) => ({ ...prev, submitUrl: e.target.value }))}
                              placeholder={defaultSubmitUrl()}
                            />
                          </label>
                        </div>
                        <div className={styles.pageActions}>
                          <button
                            type="button"
                            className={styles.ghostButton}
                            onClick={() => setForm((prev) => ({
                              ...prev,
                              pageApiBase: defaultPageApiBase(),
                              submitUrl: defaultSubmitUrl(),
                            }))}
                          >
                            恢复默认
                          </button>
                          <button
                            type="button"
                            className={styles.secondaryButton}
                            disabled={saving}
                            onClick={() => { void handleSaveConfig(); }}
                          >
                            保存配置
                          </button>
                        </div>
                      </div>

                      <div className={styles.pageBundleSection}>
                        <p className={styles.pageBundleLabel}>HTML</p>
                        <p className={styles.pageBundleHint}>{ACTIVITY_PAGE_HTML_NAME_HINT}</p>
                        <div
                          className={`${styles.pageUnit} ${
                            selected.pagePreviewUrl || selected.pageOfficialUrl
                              ? styles.pageUnitReady
                              : styles.pageUnitEmpty
                          }`}
                        >
                          {(selected.pagePreviewUrl || selected.pageOfficialUrl) ? (
                            <div className={styles.pageUnitHead}>
                              <div className={styles.pageUnitLinks}>
                                {selected.pagePreviewUrl ? (
                                  <button
                                    type="button"
                                    className={styles.pageUnitLink}
                                    onClick={() => window.open(selected.pagePreviewUrl || '', '_blank', 'noopener,noreferrer')}
                                  >
                                    打开预览稿
                                  </button>
                                ) : null}
                                {selected.pageOfficialUrl ? (
                                  <button
                                    type="button"
                                    className={styles.pageUnitLink}
                                    onClick={() => window.open(selected.pageOfficialUrl || '', '_blank', 'noopener,noreferrer')}
                                  >
                                    打开正式页
                                  </button>
                                ) : null}
                              </div>
                            </div>
                          ) : null}

                          <label className={styles.pageUnitPick}>
                            <span className={styles.pageUnitPickText}>
                              <strong>
                                {htmlFile
                                  ? htmlFile.name
                                  : selected.pagePreviewUrl || selected.pageOfficialUrl
                                    ? '更换 HTML'
                                    : '选择 HTML 文件'}
                              </strong>
                              <span>
                                {htmlFile
                                  ? '已选中，点下方生成'
                                  : selected.pagePreviewUrl || selected.pageOfficialUrl
                                    ? '更换后需重新生成'
                                    : '须含年月，如 furry-healing-202608.html'}
                              </span>
                            </span>
                            <span className={styles.pageUnitPickCta}>{htmlFile ? '重选' : '上传'}</span>
                            <input
                              type="file"
                              accept=".html,text/html"
                              onChange={(e) => {
                                const file = e.target.files?.[0] || null;
                                e.target.value = '';
                                if (!file) {
                                  setHtmlFile(null);
                                  return;
                                }
                                const nameError = validateActivityHtmlFileName(file.name, 'page');
                                if (nameError) {
                                  toast.error(nameError);
                                  setHtmlFile(null);
                                  return;
                                }
                                setHtmlFile(file);
                              }}
                            />
                          </label>
                        </div>

                        <div className={styles.pageActions}>
                          <button
                            type="button"
                            className={styles.secondaryButton}
                            disabled={htmlBusy || !htmlFile}
                            onClick={() => { void handlePreviewHtml(); }}
                          >
                            {selected.pagePreviewUrl ? '更新预览' : '生成预览'}
                          </button>
                          <button
                            type="button"
                            className={styles.primaryButton}
                            disabled={htmlBusy || !selected.pagePreviewUrl}
                            onClick={() => { void handlePublishHtml(); }}
                          >
                            {selected.pageOfficialUrl ? '更新正式页' : '发布正式页'}
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              ) : null}

              {detailTab === 'submissions' ? (
                <div>
                  <div className={styles.filterRow}>
                    <label className={styles.filterField}>
                      <span>状态</span>
                      <select
                        className={styles.filterSelect}
                        value={submissionFilter}
                        onChange={(event) => {
                          setSubmissionFilter(event.target.value as WorkSubmissionStatusFilter);
                          setSubmissionPage(1);
                          setSelectedSubmissionIds([]);
                        }}
                      >
                        <option value="all">全部</option>
                        <option value="pending">待审</option>
                        <option value="approved">有效</option>
                        <option value="rejected">无效</option>
                      </select>
                    </label>
                    <button type="button" className={styles.ghostButton} onClick={() => { void loadSubmissions(); }} disabled={submissionsLoading}>
                      刷新
                    </button>
                  </div>

                  {submissionFilter === 'approved' ? (
                    <>
                      <div className={styles.filterRow}>
                        <label className={styles.filterField}>
                          <span>搜索</span>
                          <input
                            className={styles.filterSelect}
                            value={submissionKeyword}
                            onChange={(e) => setSubmissionKeyword(e.target.value)}
                            placeholder="标题 / fileId / 创作者"
                          />
                        </label>
                        <label className={styles.filterField}>
                          <span>指标</span>
                          <select
                            className={styles.filterSelect}
                            value={submissionMetric}
                            onChange={(e) => setSubmissionMetric(e.target.value as WorkSubmissionMetricKey | '')}
                          >
                            <option value="">不限</option>
                            <option value="likeCount">点赞</option>
                            <option value="playCount">游玩次数</option>
                            <option value="favoriteCount">收藏</option>
                            <option value="hotScore">热度</option>
                          </select>
                        </label>
                        <label className={styles.filterField}>
                          <span>≥</span>
                          <input
                            className={styles.filterSelect}
                            type="number"
                            min={0}
                            step={1}
                            value={submissionMin}
                            onChange={(e) => {
                              const raw = e.target.value;
                              if (raw === '') {
                                setSubmissionMin('');
                                return;
                              }
                              const next = Number(raw);
                              if (!Number.isFinite(next)) return;
                              setSubmissionMin(String(Math.max(0, next)));
                            }}
                            placeholder="最小值"
                            disabled={!submissionMetric}
                          />
                        </label>
                        <label className={styles.filterField}>
                          <span>排序</span>
                          <select
                            className={styles.filterSelect}
                            value={submissionSort}
                            onChange={(e) => setSubmissionSort(e.target.value as WorkSubmissionSortKey | '')}
                          >
                            <option value="">默认</option>
                            <option value="likeCount">点赞</option>
                            <option value="playCount">游玩次数</option>
                            <option value="favoriteCount">收藏</option>
                            <option value="hotScore">热度</option>
                            <option value="reviewedAt">审核时间</option>
                            <option value="updatedAt">更新时间</option>
                          </select>
                        </label>
                        <label className={styles.filterField}>
                          <span>顺序</span>
                          <select
                            className={styles.filterSelect}
                            value={submissionOrder}
                            onChange={(e) => setSubmissionOrder(e.target.value as 'asc' | 'desc')}
                            disabled={!submissionSort}
                          >
                            <option value="desc">倒序</option>
                            <option value="asc">正序</option>
                          </select>
                        </label>
                        <button type="button" className={styles.secondaryButton} onClick={applyApprovedFilters}>
                          查询
                        </button>
                      </div>
                      <div className={styles.filterRow}>
                        <label className={styles.filterField}>
                          <span>导入到奖项</span>
                          <select
                            className={styles.filterSelect}
                            value={importAwardId}
                            onChange={(e) => setImportAwardId(e.target.value)}
                            disabled={!awardsDraftEditable || awardOptions.length === 0}
                          >
                            {awardOptions.length === 0 ? (
                              <option value="">暂无奖项</option>
                            ) : (
                              awardOptions.map((award) => (
                                <option key={String(award.awardId)} value={String(award.awardId)}>
                                  {award.name}
                                  {award.capacity == null
                                    ? '（不限）'
                                    : `（${award.memberCount ?? award.members.length}/${award.capacity}）`}
                                </option>
                              ))
                            )}
                          </select>
                        </label>
                        <button
                          type="button"
                          className={styles.primaryButton}
                          disabled={
                            importBusy
                            || !awardsDraftEditable
                            || !importAwardId
                            || selectedSubmissionIds.length === 0
                          }
                          onClick={() => { void handleImportSelectedToAward(); }}
                        >
                          导入已选（{selectedSubmissionIds.length}）
                        </button>
                        <span className={styles.rowMeta}>
                          {awardsDraftEditable
                            ? '同一作品可进多个奖项；已在目标奖项内会跳过'
                            : '名单已发布只读，请先到「奖项配置」重新打开后再导入'}
                        </span>
                      </div>
                    </>
                  ) : null}

                  {submissionsLoading ? (
                    <div className={styles.emptyState}>加载投稿…</div>
                  ) : submissions.length === 0 ? (
                    <div className={styles.emptyState}>暂无投稿</div>
                  ) : (
                    <div className={styles.table}>
                      {submissions.map((item) => {
                        const coverSrc = resolveSubmissionCoverSrc(item);
                        const typeLabel = getGameTypeLabel(item.tagsSnapshot, item.tagsSnapshot);
                        const remark = (item.reviewRemark || item.rejectReason || '').trim();
                        const checked = selectedSubmissionIds.some((id) => String(id) === String(item.id));
                        return (
                          <div key={String(item.id)} className={styles.submissionRow}>
                            {submissionFilter === 'approved' ? (
                              <input
                                type="checkbox"
                                checked={checked}
                                onChange={() => toggleSubmissionSelect(item.id)}
                                aria-label={`选择 ${item.titleSnapshot || item.fileId}`}
                              />
                            ) : null}
                            {coverSrc ? (
                              <img
                                className={styles.submissionCover}
                                src={coverSrc}
                                alt=""
                                onError={(event) => {
                                  const img = event.currentTarget;
                                  img.style.display = 'none';
                                  const fallback = img.nextElementSibling;
                                  if (fallback instanceof HTMLElement) fallback.style.display = 'block';
                                }}
                              />
                            ) : null}
                            <div
                              className={styles.submissionCoverFallback}
                              aria-hidden="true"
                              style={coverSrc ? { display: 'none' } : undefined}
                            />
                            <div className={styles.submissionText}>
                              <div className={styles.rowTitle}>
                                {item.titleSnapshot?.trim() || '作品标题缺失'}
                              </div>
                              <div className={styles.rowType}>
                                {typeLabel || '类型未知'}
                              </div>
                              <div className={styles.rowType}>
                                创作者 {item.creatorName?.trim() || '—'}
                              </div>
                              <div className={styles.rowFileId}>{item.fileId}</div>
                              <div className={styles.rowMetrics}>
                                <span>点赞<strong>{item.likeCount}</strong></span>
                                <span>收藏<strong>{item.favoriteCount}</strong></span>
                                <span>游玩次数<strong>{item.playCount}</strong></span>
                                <span>浏览量<strong>{item.viewCount}</strong></span>
                                <span>热度<strong>{item.hotScore}</strong></span>
                              </div>
                              {remark ? <div className={styles.rowRemark}>{remark}</div> : null}
                            </div>
                            <div className={styles.rowActions}>
                              <button type="button" className={styles.ghostButton} onClick={() => openWork(item.fileId)}>
                                打开作品
                              </button>
                              {item.submissionStatus === 'pending' ? (
                                <>
                                  <button
                                    type="button"
                                    className={styles.primaryButton}
                                    disabled={reviewBusyId === item.id}
                                    onClick={() => { void handleReview(item, 'approved'); }}
                                  >
                                    通过
                                  </button>
                                  <button
                                    type="button"
                                    className={styles.dangerButton}
                                    disabled={reviewBusyId === item.id}
                                    onClick={() => {
                                      setRejectTarget(item);
                                      setRejectReason(WORK_SUBMISSION_REJECT_REASONS[0]);
                                    }}
                                  >
                                    拒绝
                                  </button>
                                </>
                              ) : null}
                              {item.submissionStatus === 'approved' || item.submissionStatus === 'rejected' ? (
                                <button
                                  type="button"
                                  className={styles.secondaryButton}
                                  disabled={reviewBusyId === item.id}
                                  onClick={() => { void handleReview(item, 'pending'); }}
                                >
                                  恢复待审
                                </button>
                              ) : null}
                              {item.submissionStatus === 'approved' ? (
                                <>
                                  {submissionFilter === 'approved' ? (
                                    <button
                                      type="button"
                                      className={styles.secondaryButton}
                                      disabled={importBusy || !awardsDraftEditable || !importAwardId}
                                      onClick={() => { void handleImportSelectedToAward([item.fileId]); }}
                                      title={awardsDraftEditable ? undefined : '名单只读，请先重新打开'}
                                    >
                                      导入奖项
                                    </button>
                                  ) : null}
                                  <button
                                    type="button"
                                    className={styles.dangerButton}
                                    disabled={reviewBusyId === item.id}
                                    onClick={() => {
                                      setRejectTarget(item);
                                      setRejectReason(WORK_SUBMISSION_REJECT_REASONS[0]);
                                    }}
                                  >
                                    改无效
                                  </button>
                                </>
                              ) : null}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}

                  {submissionTotalPages > 1 ? (
                    <div className={styles.filterRow}>
                      <button
                        type="button"
                        className={styles.ghostButton}
                        disabled={submissionPage <= 1}
                        onClick={() => setSubmissionPage((p) => Math.max(1, p - 1))}
                      >
                        上一页
                      </button>
                      <span className={styles.rowMeta}>{submissionPage} / {submissionTotalPages}</span>
                      <button
                        type="button"
                        className={styles.ghostButton}
                        disabled={submissionPage >= submissionTotalPages}
                        onClick={() => setSubmissionPage((p) => p + 1)}
                      >
                        下一页
                      </button>
                    </div>
                  ) : null}
                </div>
              ) : null}

              {detailTab === 'settle' ? (
                <ActivitySettlePanel
                  activity={selected}
                  pendingCount={pendingCount}
                  onActivityRefresh={refreshSelectedActivity}
                />
              ) : null}

              {detailTab === 'result' ? (
                <ActivityResultHtmlPanel
                  activity={selected}
                  onActivityRefresh={refreshSelectedActivity}
                />
              ) : null}

              {detailTab === 'recommend' ? (
                <ActivityRecommendPanel activityId={selected.activityId} />
              ) : null}

              {detailTab === 'dashboard' ? (
                <ActivityDashboardPanel activityId={selected.activityId} />
              ) : null}
            </>
          )}
        </section>
      </div>

      {createOpen ? (
        <div className={styles.modalMask} onClick={() => !saving && setCreateOpen(false)}>
          <div className={styles.modal} onClick={(e) => e.stopPropagation()}>
            <div className={styles.modalHead}>
              <h3>创建活动</h3>
              <button type="button" className={styles.ghostButton} onClick={() => setCreateOpen(false)} disabled={saving}>
                关闭
              </button>
            </div>
            <p className={styles.detailMeta}>创建后可在「活动配置」里上传活动页，并开始接收投稿。</p>
            {renderFormFields(createForm, setCreateForm)}
            <div className={styles.modalActions}>
              <button type="button" className={styles.secondaryButton} onClick={() => setCreateOpen(false)} disabled={saving}>
                取消
              </button>
              <button type="button" className={styles.primaryButton} onClick={() => { void handleCreate(); }} disabled={saving}>
                创建
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {rejectTarget ? (
        <div className={styles.modalMask} onClick={() => setRejectTarget(null)}>
          <div className={styles.modal} onClick={(e) => e.stopPropagation()}>
            <div className={styles.modalHead}>
              <h3>拒绝投稿</h3>
              <button type="button" className={styles.ghostButton} onClick={() => setRejectTarget(null)}>关闭</button>
            </div>
            <p className={styles.detailMeta}>{rejectTarget.titleSnapshot?.trim() || rejectTarget.fileId}</p>
            <div className={styles.reasonChips}>
              {WORK_SUBMISSION_REJECT_REASONS.map((reason) => (
                <button
                  key={reason}
                  type="button"
                  className={`${styles.reasonChip} ${rejectReason === reason ? styles.reasonChipActive : ''}`}
                  onClick={() => setRejectReason(reason)}
                >
                  {reason}
                </button>
              ))}
            </div>
            <label className={styles.field} style={{ marginTop: 12 }}>
              原因
              <input value={rejectReason} onChange={(e) => setRejectReason(e.target.value)} />
            </label>
            <div className={styles.modalActions}>
              <button type="button" className={styles.secondaryButton} onClick={() => setRejectTarget(null)}>取消</button>
              <button
                type="button"
                className={styles.dangerButton}
                disabled={!rejectReason.trim() || reviewBusyId === rejectTarget.id}
                onClick={() => { void handleReview(rejectTarget, 'rejected', rejectReason.trim()); }}
              >
                确认拒绝
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {pendingCropFile ? (
        <ImageCropModal
          isOpen
          imageSrc={pendingCropFile.imageSrc}
          title={cropPreset.title}
          description={cropPreset.description}
          aspectRatio={cropPreset.aspectRatio}
          aspectLabel={cropPreset.aspectLabel}
          defaultCropScale={cropPreset.defaultCropScale}
          mimeType={pendingCropFile.mimeType}
          onClose={closeCropper}
          onCropComplete={handleCropComplete}
        />
      ) : null}
    </div>
  );
};

export default ActivityAdminManager;
