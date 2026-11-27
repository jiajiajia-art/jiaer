import type { ApiResponse } from '../api.types';
import { api, authFetch } from '../base';
import { HOST_ADDRESS } from '../../config';
import type {
  AdminActivityListItem,
  AdminWorkSubmissionFilters,
  AdminWorkSubmissionListResult,
  ClientActivityBadge,
  ClientActivityCarouselItem,
  ClientActivityListResult,
  ClientActivityListTab,
  SelectableActivitiesData,
  WorkActivity,
  WorkActivityAward,
  WorkActivityAwardCreatePayload,
  WorkActivityAwardMember,
  WorkActivityAwardUpdatePayload,
  WorkActivityDashboard,
  WorkActivityPayload,
  WorkActivityPublicDetail,
  WorkActivityPublicWork,
  WorkActivityRecommendation,
  WorkActivityRecommendationPayload,
  WorkActivitySubmission,
  WorkActivityWinnerDraft,
  WorkActivityWinnerDraftPayload,
  WorkActivityWinnerListMeta,
  WorkActivityWinnerSearchFilters,
  WorkActivityWinnerSearchResult,
  WorkActivityWinnersResult,
  WorkActivityWorksResult,
  WorkActivityWorksSort,
  WorkSubmissionReviewPayload,
  WinnerListStatus,
} from './activity.type';

async function parseJsonResponse<T>(response: Response, fallbackMessage: string): Promise<ApiResponse<T>> {
  const data = await response.json() as ApiResponse<T>;
  if (!response.ok || !data.success) {
    throw new Error(data.message || fallbackMessage);
  }
  return data;
}

function asArray<T>(data: unknown): T[] {
  return Array.isArray(data) ? (data as T[]) : [];
}

function normalizePagedList<T>(data: unknown, fallbackPageSize = 20): {
  list: T[];
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
} {
  if (data && typeof data === 'object' && !Array.isArray(data)) {
    const record = data as {
      list?: T[];
      page?: number;
      pageSize?: number;
      total?: number;
      totalPages?: number;
    };
    const list = Array.isArray(record.list) ? record.list : [];
    const page = record.page ?? 1;
    const pageSize = record.pageSize ?? fallbackPageSize;
    const total = record.total ?? list.length;
    const totalPages = record.totalPages ?? Math.max(1, Math.ceil(total / pageSize) || 1);
    return { list, page, pageSize, total, totalPages };
  }
  return { list: [], page: 1, pageSize: fallbackPageSize, total: 0, totalPages: 1 };
}

function normalizeAward(raw: unknown): WorkActivityAward | null {
  if (!raw || typeof raw !== 'object') return null;
  const record = raw as Record<string, unknown>;
  const awardIdRaw = record.awardId ?? record.id;
  if (awardIdRaw == null || (typeof awardIdRaw !== 'string' && typeof awardIdRaw !== 'number')) {
    return null;
  }
  const awardId: string | number = awardIdRaw;
  const members = asArray<WorkActivityAwardMember>(record.members).map((member) => ({
    ...member,
    fileId: String(member.fileId || ''),
  })).filter((member) => member.fileId);
  const capacityRaw = record.capacity;
  const capacity = capacityRaw == null || capacityRaw === ''
    ? null
    : Number(capacityRaw);
  return {
    awardId,
    name: String(record.name || ''),
    capacity: Number.isFinite(capacity as number) ? (capacity as number) : null,
    sortOrder: record.sortOrder != null ? Number(record.sortOrder) : undefined,
    memberCount: record.memberCount != null ? Number(record.memberCount) : members.length,
    members,
  };
}

function normalizeAwards(data: unknown): WorkActivityAward[] {
  return asArray<unknown>(data)
    .map((item) => normalizeAward(item))
    .filter((item): item is WorkActivityAward => Boolean(item));
}

function normalizeListMeta(raw: unknown, activityId: string): WorkActivityWinnerListMeta | null {
  if (raw == null) return null;
  if (typeof raw !== 'object') return null;
  const list = raw as Record<string, unknown>;
  const statusRaw = String(list.status || 'editing');
  const status: WinnerListStatus =
    statusRaw === 'published' || statusRaw === 'discarded' || statusRaw === 'editing'
      ? statusRaw
      : 'editing';
  return {
    id: list.id as string | number | undefined,
    activityId: String(list.activityId || activityId),
    version: list.version != null ? Number(list.version) : undefined,
    status,
    snapshotId: (list.snapshotId ?? null) as string | number | null,
    reopenReason: (list.reopenReason ?? null) as string | null,
    publishedAt: (list.publishedAt ?? null) as string | null,
    updatedAt: (list.updatedAt ?? null) as string | null,
  };
}

function normalizeWinnerDraft(data: unknown, activityId: string): WorkActivityWinnerDraft {
  if (!data || typeof data !== 'object') {
    return { activityId, list: null, awards: [], status: 'editing' };
  }
  const raw = data as Record<string, unknown>;
  const awards = normalizeAwards(raw.awards);
  const list = normalizeListMeta(raw.list, activityId);
  return {
    activityId: list?.activityId || activityId,
    list,
    awards,
    status: list?.status || 'editing',
    version: list?.version,
    snapshotId: list?.snapshotId ?? null,
    reopenReason: list?.reopenReason ?? null,
    updatedAt: list?.updatedAt ?? null,
    publishedAt: list?.publishedAt ?? null,
  };
}

function normalizeWinnersResult(data: unknown): WorkActivityWinnersResult {
  if (data && typeof data === 'object') {
    const record = data as Record<string, unknown>;
    return {
      activityId: record.activityId != null ? String(record.activityId) : undefined,
      publishedAt: (record.publishedAt ?? null) as string | null,
      awards: normalizeAwards(record.awards),
    };
  }
  return { awards: [] };
}

function normalizeWorksResult(data: unknown, fallbackPageSize = 8): WorkActivityWorksResult {
  return normalizePagedList<WorkActivityPublicWork>(data, fallbackPageSize);
}

async function downloadBlob(
  response: Response,
  fallbackFilename: string,
  fallbackMessage: string,
): Promise<{ blob: Blob; filename: string }> {
  if (!response.ok) {
    let message = fallbackMessage;
    try {
      const data = await response.json() as { message?: string };
      if (data?.message) message = data.message;
    } catch {
      // ignore
    }
    throw new Error(message);
  }
  const blob = await response.blob();
  const disposition = response.headers.get('Content-Disposition') || '';
  const matched = /filename\*?=(?:UTF-8'')?["']?([^"';]+)/i.exec(disposition);
  const filename = matched?.[1]
    ? decodeURIComponent(matched[1].replace(/\+/g, '%20'))
    : fallbackFilename;
  return { blob, filename };
}

const activityApi = {
  /** 公开：活动 HTML 只读详情 */
  getDetail: (activityId: string) =>
    api.get<ApiResponse<WorkActivityPublicDetail>>('/activity/detail', {
      params: { activityId },
    }),

  /** 公开：亮墙作品 */
  getWorks: async (params: {
    activityId: string;
    page?: number;
    pageSize?: number;
    sort?: WorkActivityWorksSort;
  }) => {
    const response = await api.get<ApiResponse<WorkActivityWorksResult>>('/activity/works', { params });
    return {
      ...response,
      data: {
        ...response.data,
        data: normalizeWorksResult(response.data?.data, params.pageSize ?? 8),
      },
    };
  },

  /** 公开：已发布获奖（未发布 → awards: []） */
  getWinners: async (activityId: string) => {
    const response = await api.get<ApiResponse<WorkActivityWinnersResult>>('/activity/winners', {
      params: { activityId },
    });
    return {
      ...response,
      data: {
        ...response.data,
        data: normalizeWinnersResult(response.data?.data),
      },
    };
  },

  /** 用户发现：创作滚动位 */
  getClientCarousel: async () => {
    const response = await api.get<ApiResponse<ClientActivityCarouselItem[]>>('/activity/client/carousel');
    return {
      ...response,
      data: { ...response.data, data: asArray<ClientActivityCarouselItem>(response.data?.data) },
    };
  },

  /** 用户发现：进行中 / 已结束列表 */
  getClientList: async (params: {
    tab: ClientActivityListTab;
    page?: number;
    pageSize?: number;
  }) => {
    const response = await api.get<ApiResponse<ClientActivityListResult>>('/activity/client/list', { params });
    return {
      ...response,
      data: {
        ...response.data,
        data: normalizePagedList(
          response.data?.data,
          params.pageSize ?? 20,
        ) as ClientActivityListResult,
      },
    };
  },

  /** 用户发现：进行中角标（含结算中） */
  getClientBadge: () =>
    api.get<ApiResponse<ClientActivityBadge>>('/activity/client/badge'),

  /** 创作者：可勾选活动列表 */
  getSelectable: (fileId?: string) =>
    api.get<ApiResponse<SelectableActivitiesData>>('/auth/activities/selectable', {
      params: fileId ? { fileId } : undefined,
    }),

  adminList: async () => {
    const response = await api.get<ApiResponse<AdminActivityListItem[]>>('/admin/activities');
    return {
      ...response,
      data: {
        ...response.data,
        data: asArray<AdminActivityListItem>(response.data?.data),
      },
    };
  },

  adminCreate: (payload: WorkActivityPayload) =>
    api.post<ApiResponse<WorkActivity>>('/admin/activities', payload),

  adminGet: (activityId: string) =>
    api.get<ApiResponse<WorkActivity>>(`/admin/activities/${activityId}`),

  adminUpdate: (activityId: string, payload: WorkActivityPayload) =>
    api.put<ApiResponse<WorkActivity>>(`/admin/activities/${activityId}`, payload),

  adminDelete: (activityId: string) =>
    api.delete<ApiResponse<boolean>>(`/admin/activities/${activityId}`),

  adminHtmlPreview: async (activityId: string, file: File) => {
    const formData = new FormData();
    formData.append('file', file);
    const response = await authFetch(`${HOST_ADDRESS}/api/admin/activities/${activityId}/html/preview`, {
      method: 'POST',
      body: formData,
    });
    return {
      data: await parseJsonResponse<WorkActivity>(response, '活动页预览上传失败'),
    };
  },

  adminHtmlPublish: (activityId: string) =>
    api.post<ApiResponse<WorkActivity>>(`/admin/activities/${activityId}/html/publish`),

  /** 上传活动封面 → clientBannerUrl（服务端转 webp） */
  adminUploadBanner: async (activityId: string, file: File) => {
    const formData = new FormData();
    formData.append('file', file);
    const response = await authFetch(`${HOST_ADDRESS}/api/admin/activities/${activityId}/banner`, {
      method: 'POST',
      body: formData,
    });
    return {
      data: await parseJsonResponse<WorkActivity>(response, '活动封面上传失败'),
    };
  },

  /** 清除活动封面 */
  adminDeleteBanner: (activityId: string) =>
    api.delete<ApiResponse<WorkActivity>>(`/admin/activities/${activityId}/banner`),

  adminSubmissions: async (activityId: string, params: AdminWorkSubmissionFilters = {}) => {
    const response = await api.get<ApiResponse<AdminWorkSubmissionListResult>>(
      `/admin/activities/${activityId}/submissions`,
      { params },
    );
    return {
      ...response,
      data: {
        ...response.data,
        data: normalizePagedList<WorkActivitySubmission>(response.data?.data, params.pageSize ?? 20),
      },
    };
  },

  adminReviewSubmission: (submissionId: number | string, payload: WorkSubmissionReviewPayload) =>
    api.post<ApiResponse<WorkActivitySubmission>>(
      `/admin/activities/submissions/${submissionId}/review`,
      payload,
    ),

  adminGetWinnersDraft: async (activityId: string) => {
    const response = await api.get<ApiResponse<WorkActivityWinnerDraft>>(
      `/admin/activities/${activityId}/winners/draft`,
    );
    return {
      ...response,
      data: {
        ...response.data,
        data: normalizeWinnerDraft(response.data?.data, activityId),
      },
    };
  },

  /** PUT 只确保 editing 草稿（可带 snapshotId）；奖项/成员写走分资源接口 */
  adminEnsureWinnersDraft: async (activityId: string, payload: WorkActivityWinnerDraftPayload = {}) => {
    const response = await api.put<ApiResponse<WorkActivityWinnerDraft>>(
      `/admin/activities/${activityId}/winners/draft`,
      payload,
    );
    return {
      ...response,
      data: {
        ...response.data,
        data: normalizeWinnerDraft(response.data?.data, activityId),
      },
    };
  },

  adminCreateAward: async (activityId: string, payload: WorkActivityAwardCreatePayload) => {
    const response = await api.post<ApiResponse<WorkActivityWinnerDraft>>(
      `/admin/activities/${activityId}/winners/awards`,
      payload,
    );
    return {
      ...response,
      data: {
        ...response.data,
        data: normalizeWinnerDraft(response.data?.data, activityId),
      },
    };
  },

  adminUpdateAward: async (
    activityId: string,
    awardId: number | string,
    payload: WorkActivityAwardUpdatePayload,
  ) => {
    const response = await api.put<ApiResponse<WorkActivityWinnerDraft>>(
      `/admin/activities/${activityId}/winners/awards/${encodeURIComponent(String(awardId))}`,
      payload,
    );
    return {
      ...response,
      data: {
        ...response.data,
        data: normalizeWinnerDraft(response.data?.data, activityId),
      },
    };
  },

  adminDeleteAward: async (
    activityId: string,
    awardId: number | string,
    options?: { confirm?: boolean },
  ) => {
    const response = await api.delete<ApiResponse<WorkActivityWinnerDraft>>(
      `/admin/activities/${activityId}/winners/awards/${encodeURIComponent(String(awardId))}`,
      {
        params: options?.confirm ? { confirm: true } : undefined,
        data: options?.confirm ? { confirm: true } : undefined,
      },
    );
    return {
      ...response,
      data: {
        ...response.data,
        data: normalizeWinnerDraft(response.data?.data, activityId),
      },
    };
  },

  adminBatchDeleteAwards: async (
    activityId: string,
    awardIds: Array<number | string>,
    confirm = true,
  ) => {
    const response = await api.post<ApiResponse<WorkActivityWinnerDraft>>(
      `/admin/activities/${activityId}/winners/awards/batch-delete`,
      { awardIds, confirm },
    );
    return {
      ...response,
      data: {
        ...response.data,
        data: normalizeWinnerDraft(response.data?.data, activityId),
      },
    };
  },

  adminAddAwardMembers: async (
    activityId: string,
    awardId: number | string,
    fileIds: string[],
  ) => {
    const response = await api.post<ApiResponse<WorkActivityWinnerDraft>>(
      `/admin/activities/${activityId}/winners/awards/${encodeURIComponent(String(awardId))}/members`,
      { fileIds },
    );
    return {
      ...response,
      data: {
        ...response.data,
        data: normalizeWinnerDraft(response.data?.data, activityId),
      },
    };
  },

  adminRemoveAwardMember: async (
    activityId: string,
    awardId: number | string,
    fileId: string,
  ) => {
    const response = await api.delete<ApiResponse<WorkActivityWinnerDraft>>(
      `/admin/activities/${activityId}/winners/awards/${encodeURIComponent(String(awardId))}/members/${encodeURIComponent(fileId)}`,
    );
    return {
      ...response,
      data: {
        ...response.data,
        data: normalizeWinnerDraft(response.data?.data, activityId),
      },
    };
  },

  adminExportAwards: async (activityId: string) => {
    const response = await authFetch(
      `${HOST_ADDRESS}/api/admin/activities/${activityId}/winners/awards/export`,
      { method: 'GET' },
    );
    return downloadBlob(response, `work-activity-${activityId}-awards.xlsx`, '下载奖项 Excel 失败');
  },

  adminPublishWinners: async (activityId: string) => {
    const response = await api.post<ApiResponse<WorkActivityWinnerDraft | {
      activity?: WorkActivity;
      winners?: WorkActivityWinnersResult;
    }>>(`/admin/activities/${activityId}/winners/publish`);
    const payload = response.data?.data;
    const draftLike = payload && typeof payload === 'object' && 'awards' in payload
      ? normalizeWinnerDraft(payload, activityId)
      : null;
    return {
      ...response,
      data: {
        ...response.data,
        data: draftLike,
      },
    };
  },

  adminReopenWinners: async (activityId: string, reason: string) => {
    const response = await api.post<ApiResponse<WorkActivityWinnerDraft>>(
      `/admin/activities/${activityId}/winners/reopen`,
      { reason },
    );
    return {
      ...response,
      data: {
        ...response.data,
        data: normalizeWinnerDraft(response.data?.data, activityId),
      },
    };
  },

  adminSearchWinnersCandidates: async (
    activityId: string,
    params: WorkActivityWinnerSearchFilters = {},
  ) => {
    const response = await api.get<ApiResponse<WorkActivityWinnerSearchResult>>(
      `/admin/activities/${activityId}/winners/search`,
      { params },
    );
    const normalized = normalizePagedList<WorkActivityAwardMember>(response.data?.data, params.pageSize ?? 20);
    return {
      ...response,
      data: {
        ...response.data,
        data: {
          list: normalized.list,
          page: normalized.page,
          pageSize: normalized.pageSize,
          total: normalized.total,
        },
      },
    };
  },

  adminResultHtmlPreview: async (activityId: string, file: File) => {
    const formData = new FormData();
    formData.append('file', file);
    const response = await authFetch(`${HOST_ADDRESS}/api/admin/activities/${activityId}/result-html/preview`, {
      method: 'POST',
      body: formData,
    });
    return {
      data: await parseJsonResponse<WorkActivity>(response, '结果公示预览上传失败'),
    };
  },

  adminResultHtmlPublish: (activityId: string) =>
    api.post<ApiResponse<WorkActivity>>(`/admin/activities/${activityId}/result-html/publish`),

  adminListRecommendations: async (activityId: string) => {
    const response = await api.get<ApiResponse<WorkActivityRecommendation[]>>(
      `/admin/activities/${activityId}/recommendations`,
    );
    return {
      ...response,
      data: { ...response.data, data: asArray<WorkActivityRecommendation>(response.data?.data) },
    };
  },

  /** POST upsert 推荐 */
  adminUpsertRecommendation: (activityId: string, payload: WorkActivityRecommendationPayload) =>
    api.post<ApiResponse<WorkActivityRecommendation>>(
      `/admin/activities/${activityId}/recommendations`,
      payload,
    ),

  /** DELETE 按 fileId */
  adminDeleteRecommendation: (activityId: string, fileId: string) =>
    api.delete<ApiResponse<boolean>>(
      `/admin/activities/${activityId}/recommendations/${encodeURIComponent(fileId)}`,
    ),

  /** PUT reorder：Body { fileIds: [] } */
  adminReorderRecommendations: (activityId: string, fileIds: string[]) =>
    api.put<ApiResponse<WorkActivityRecommendation[]>>(
      `/admin/activities/${activityId}/recommendations/reorder`,
      { fileIds },
    ),

  adminDashboard: (activityId: string) =>
    api.get<ApiResponse<WorkActivityDashboard>>(`/admin/activities/${activityId}/dashboard`),

  adminExport: async (activityId: string) => {
    const response = await authFetch(`${HOST_ADDRESS}/api/admin/activities/${activityId}/export`, {
      method: 'POST',
    });
    return downloadBlob(response, `work-activity-${activityId}.xlsx`, '导出失败');
  },
};

export default activityApi;
