/** 作品活动（work_activity）域类型；与推广 promotion_* 分离 */

export type WorkActivityStatus =
  | 'draft'
  | 'pending_publish'
  | 'scheduled'
  | 'ongoing'
  | 'settling'
  | 'ended'
  | 'archived'
  | 'offline';

export type WorkSubmissionStatus = 'pending' | 'approved' | 'rejected';

export type WorkParticipationMode = 'MULTIPLE' | 'EXCLUSIVE_GROUP' | 'EXCLUSIVE_ALL';

export type WorkActivityWorksSort = 'hot' | 'latest' | 'recommend';

export type ClientActivityListTab = 'ongoing' | 'ended';

export type WinnerListStatus = 'editing' | 'published' | 'discarded';

export interface WorkActivityStats {
  workCount: number;
  creatorCount: number;
  playCount: number;
}

export interface WorkActivityPublicDetail {
  activityId: string;
  name: string;
  status: WorkActivityStatus;
  submitDeadlineAt: string | null;
  stats: WorkActivityStats;
  resultAnnouncementPublished: boolean;
  resultAnnouncementUrl: string | null;
  /** P1：名单发布时间 */
  winnersPublishedAt?: string | null;
  /** P1：是否可跳转结果公示 */
  canOpenResultAnnouncement?: boolean;
}

export interface WorkActivityPublicWork {
  submissionId?: number | string;
  activityId?: string;
  fileId: string;
  title: string;
  coverUrl?: string | null;
  portraitCoverUrl?: string | null;
  authorName?: string | null;
  likeCount?: number;
  favoriteCount?: number;
  viewCount?: number;
  playCount?: number;
  hotScore?: number;
  reviewedAt?: string | null;
}

export interface WorkActivityWorksResult {
  list: WorkActivityPublicWork[];
  page: number;
  pageSize: number;
  total: number;
  totalPages?: number;
}

/** 奖项下的作品成员 */
export interface WorkActivityAwardMember {
  fileId: string;
  submissionId?: number | string | null;
  title?: string | null;
  coverUrl?: string | null;
  authorName?: string | null;
  creatorId?: string | number | null;
  sortOrder?: number;
  likeCount?: number;
  favoriteCount?: number;
  playCount?: number;
  viewCount?: number;
  hotScore?: number;
}

/** 奖项定义 + 成员 */
export interface WorkActivityAward {
  awardId: number | string;
  name: string;
  /** null = 不限人数 */
  capacity: number | null;
  sortOrder?: number;
  memberCount?: number;
  members: WorkActivityAwardMember[];
}

export interface WorkActivityWinnerListMeta {
  id?: number | string;
  activityId?: string;
  version?: number;
  status: WinnerListStatus;
  snapshotId?: number | string | null;
  reopenReason?: string | null;
  publishedAt?: string | null;
  updatedAt?: string | null;
}

export interface WorkActivityWinnersResult {
  activityId?: string;
  publishedAt?: string | null;
  awards: WorkActivityAward[];
}

export interface SelectableJoinedActivity {
  activityId: string;
  name: string;
  submissionStatus: WorkSubmissionStatus;
}

export interface SelectableActivityItem {
  activityId: string;
  name: string;
  status: WorkActivityStatus;
  submitDeadlineAt: string | null;
  participationMode: WorkParticipationMode;
  exclusiveGroupId: string | null;
  disabled: boolean;
  disableReason: string | null;
}

export interface SelectableActivitiesData {
  joined: SelectableJoinedActivity[];
  selectable: SelectableActivityItem[];
}

/** 创作顶栏滚动位 */
export interface ClientActivityCarouselItem {
  activityId: string;
  name: string;
  summary?: string | null;
  bannerUrl?: string | null;
  pageUrl: string | null;
  submitDeadlineAt?: string | null;
  status?: WorkActivityStatus;
}

/** 我的→活动列表卡片 */
export interface ClientActivityListItem {
  activityId: string;
  name: string;
  summary?: string | null;
  bannerUrl?: string | null;
  status: WorkActivityStatus;
  /** 用户侧展示：进行中 / 评选中 / 已结束 */
  displayStatus?: 'ongoing' | 'settling' | 'ended';
  submitDeadlineAt?: string | null;
  pageUrl?: string | null;
  submissionStatus?: WorkSubmissionStatus | null;
  /** 仅进行中且未截止时可去创作 */
  canCreate?: boolean;
  winnersPublished?: boolean;
  resultAnnouncementPublished?: boolean;
  resultAnnouncementUrl?: string | null;
}

export interface ClientActivityListResult {
  list: ClientActivityListItem[];
  page: number;
  pageSize: number;
  total: number;
  totalPages?: number;
}

export interface ClientActivityBadge {
  ongoingCount: number;
}

/** 管理端列表轻量项（GET /admin/activities） */
export interface AdminActivityListItem {
  activityId: string;
  name: string;
  /** 库内态（不做时间驱动） */
  status: WorkActivityStatus;
  /** 展示态（与公开接口同一套 resolveDrivenStatus） */
  displayStatus: WorkActivityStatus;
  startAt?: string | null;
  submitDeadlineAt: string | null;
  pagePreviewUrl: string | null;
  pageOfficialUrl: string | null;
  pendingCount: number;
  approvedCount: number;
  rejectedCount: number;
  updatedAt?: string | null;
}
/** 管理端详情 / 创建更新响应 */
export interface WorkActivity {
  activityId: string;
  name: string;
  themeName: string;
  themeTag: string;
  summary?: string | null;
  startAt: string | null;
  submitDeadlineAt: string | null;
  /** 计划结算日（排期备注；过投稿截止即进结算中，不靠本字段） */
  settleAt?: string | null;
  /** 计划公示日（排期备注；不是结果公示页实际上线时间） */
  resultAt?: string | null;
  participationMode: WorkParticipationMode;
  exclusiveGroupId: string | null;
  exclusiveGroupName: string | null;
  /** 库内态（不做时间驱动） */
  status: WorkActivityStatus;
  /** 展示态（与公开接口同一套 resolveDrivenStatus） */
  displayStatus: WorkActivityStatus;
  statusReason?: string | null;
  submitUrl?: string | null;
  /** 活动 HTML 注入 ACTIVITY_CONFIG.apiBase；空则后端按环境默认 */
  pageApiBase?: string | null;
  pagePreviewUrl?: string | null;
  pageOfficialUrl?: string | null;
  pagePreviewPublishedAt?: string | null;
  pageOfficialPublishedAt?: string | null;
  clientVisible?: boolean;
  creatorCarouselEnabled?: boolean;
  creatorCarouselOrder?: number | null;
  clientBannerUrl?: string | null;
  clientSummary?: string | null;
  resultAnnouncementPreviewUrl?: string | null;
  resultAnnouncementOfficialUrl?: string | null;
  resultAnnouncementPublished?: boolean;
  resultAnnouncementPreviewPublishedAt?: string | null;
  resultAnnouncementOfficialPublishedAt?: string | null;
  winnersPublishedAt?: string | null;

  createdAt?: string | null;
  updatedAt?: string | null;
}

export interface WorkActivityPayload {
  name: string;
  themeName: string;
  themeTag: string;
  summary?: string;
  startAt: string | null;
  submitDeadlineAt: string | null;
  /** 计划结算日（排期备注） */
  settleAt?: string | null;
  /** 计划公示日（排期备注） */
  resultAt?: string | null;
  participationMode: WorkParticipationMode;
  exclusiveGroupId?: string | null;
  exclusiveGroupName?: string | null;
  status?: WorkActivityStatus;
  submitUrl?: string | null;
  /** 活动 HTML 注入 ACTIVITY_CONFIG.apiBase */
  pageApiBase?: string | null;
  clientVisible?: boolean;
  creatorCarouselEnabled?: boolean;
  creatorCarouselOrder?: number | null;
  clientBannerUrl?: string | null;
  clientSummary?: string | null;
}

export interface WorkActivitySubmission {
  id: number | string;
  activityId: string;
  fileId: string;
  creatorId?: string | number | null;
  creatorName?: string | null;
  titleSnapshot?: string | null;
  coverUrlSnapshot?: string | null;
  portraitCoverUrlSnapshot?: string | null;
  tagsSnapshot?: string | null;
  submissionStatus: WorkSubmissionStatus;
  rejectReason?: string | null;
  reviewRemark?: string | null;
  selectedAt?: string | null;
  gamePublishedAt?: string | null;
  createdAt?: string | null;
  updatedAt?: string | null;
  reviewedAt?: string | null;
  reviewedByUserId?: string | null;
  activityName?: string | null;
  participationMode?: WorkParticipationMode | null;
  exclusiveGroupId?: string | null;
  likeCount: number;
  favoriteCount: number;
  playCount: number;
  viewCount: number;
  hotScore: number;
}

export type WorkSubmissionStatusFilter = 'all' | WorkSubmissionStatus;

export type WorkSubmissionMetricKey = 'likeCount' | 'playCount' | 'favoriteCount' | 'hotScore';

export type WorkSubmissionSortKey =
  | WorkSubmissionMetricKey
  | 'reviewedAt'
  | 'updatedAt';

export interface AdminWorkSubmissionFilters {
  status?: WorkSubmissionStatusFilter;
  keyword?: string;
  /** 有效池筛选：指标字段 */
  metric?: WorkSubmissionMetricKey;
  /** 与 metric 联用，字段值 >= min */
  min?: number;
  sort?: WorkSubmissionSortKey;
  order?: 'asc' | 'desc';
  page?: number;
  pageSize?: number;
}

export interface AdminWorkSubmissionListResult {
  list: WorkActivitySubmission[];
  page: number;
  pageSize: number;
  total: number;
  totalPages?: number;
}

export interface WorkSubmissionReviewPayload {
  reviewStatus: WorkSubmissionStatus;
  reviewRemark?: string;
}

export interface WorkActivityWinnerDraft {
  activityId: string;
  list: WorkActivityWinnerListMeta | null;
  awards: WorkActivityAward[];
  /** 由 list.status 推导，便于 UI */
  status: WinnerListStatus;
  version?: number;
  snapshotId?: number | string | null;
  reopenReason?: string | null;
  updatedAt?: string | null;
  publishedAt?: string | null;
}

/** PUT .../winners/draft：只确保 editing 草稿，可带 snapshotId */
export interface WorkActivityWinnerDraftPayload {
  snapshotId?: number | string | null;
}

export interface WorkActivityAwardCreatePayload {
  name: string;
  capacity: number | null;
}

export interface WorkActivityAwardUpdatePayload {
  name?: string;
  capacity?: number | null;
}

export interface WorkActivityWinnerSearchFilters {
  keyword?: string;
  metric?: WorkSubmissionMetricKey;
  min?: number;
  sort?: WorkSubmissionSortKey;
  order?: 'asc' | 'desc';
  page?: number;
  pageSize?: number;
  awardId?: number | string;
}

export interface WorkActivityWinnerSearchResult {
  list: WorkActivityAwardMember[];
  page?: number;
  pageSize?: number;
  total?: number;
}

export interface WorkActivityRecommendation {
  id?: number | string;
  activityId?: string;
  fileId: string;
  title?: string | null;
  coverUrl?: string | null;
  order: number;
  startAt?: string | null;
  endAt?: string | null;
  reason?: string | null;
  createdAt?: string | null;
}

/** POST .../recommendations upsert */
export interface WorkActivityRecommendationPayload {
  fileId: string;
  order?: number;
  startAt?: string | null;
  endAt?: string | null;
  reason?: string | null;
}

export interface WorkActivityDashboardSubmissions {
  pendingCount: number;
  approvedCount: number;
  rejectedCount: number;
  totalCount?: number;
  validCount?: number;
  invalidCount?: number;
}

export interface WorkActivityDashboardWall {
  workCount: number;
  creatorCount: number;
  playCount: number;
  likeCount?: number;
  favoriteCount?: number;
}

export interface WorkActivityDashboard {
  activityId?: string;
  status?: WorkActivityStatus;
  updatedAt?: string | null;
  submissions: WorkActivityDashboardSubmissions;
  wall: WorkActivityDashboardWall;
  snapshotCount?: number;
  latestSnapshotVersion?: number | null;
  winnersPublished?: boolean;
  winnersCount?: number;
  recommendationCount?: number;
  resultAnnouncementPublished?: boolean;
}

export const WORK_SUBMISSION_REJECT_REASONS = [
  '主题不符',
  '无法运行',
  '违规',
  '重复',
  '异常数据',
  '截止后提交',
  '其他',
] as const;
