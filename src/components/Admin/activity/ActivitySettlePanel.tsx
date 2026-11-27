import React, { useCallback, useEffect, useMemo, useState } from 'react';
import toast from 'react-hot-toast';
import activityApi from '../../../api/activity/activityApi';
import type {
  WorkActivity,
  WorkActivityAward,
  WorkActivityWinnerDraft,
} from '../../../api/activity/activity.type';
import { getApiErrorMessage } from '../../../utils/error';
import { appPath } from '../../../lib/appBasePath';
import styles from './ActivityAdminManager.module.css';

type ActivitySettlePanelProps = {
  activity: WorkActivity;
  pendingCount: number;
  onActivityRefresh: () => Promise<void>;
};

function capacityLabel(capacity: number | null | undefined): string {
  if (capacity == null) return '不限人数';
  return `限 ${capacity} 人`;
}

/** 解析奖项人数：不限 → null；否则须为正整数 */
function parseAwardCapacity(
  unlimited: boolean,
  raw: string,
): { ok: true; capacity: number | null } | { ok: false; message: string } {
  if (unlimited) return { ok: true, capacity: null };
  const trimmed = raw.trim();
  if (!trimmed) return { ok: false, message: '请填写人数，或不限人数' };
  const value = Number(trimmed);
  if (!Number.isFinite(value) || !Number.isInteger(value) || value < 1) {
    return { ok: false, message: '人数须为正整数，或不限人数' };
  }
  return { ok: true, capacity: value };
}

function countUniqueMemberFiles(awards: WorkActivityAward[]): number {
  const ids = new Set<string>();
  awards.forEach((award) => {
    award.members.forEach((member) => {
      if (member.fileId) ids.add(member.fileId);
    });
  });
  return ids.size;
}

function applyDraft(
  next: WorkActivityWinnerDraft | null | undefined,
  setDraft: (value: WorkActivityWinnerDraft | null) => void,
  setAwards: (value: WorkActivityAward[]) => void,
) {
  if (!next) {
    setDraft(null);
    setAwards([]);
    return;
  }
  setDraft(next);
  setAwards(next.awards || []);
}

const ActivitySettlePanel: React.FC<ActivitySettlePanelProps> = ({
  activity,
  pendingCount,
  onActivityRefresh,
}) => {
  const activityId = activity.activityId;
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [draft, setDraft] = useState<WorkActivityWinnerDraft | null>(null);
  const [awards, setAwards] = useState<WorkActivityAward[]>([]);
  const [selectedAwardIds, setSelectedAwardIds] = useState<Array<number | string>>([]);
  const [newAwardName, setNewAwardName] = useState('');
  const [newAwardUnlimited, setNewAwardUnlimited] = useState(false);
  const [newAwardCapacity, setNewAwardCapacity] = useState('1');
  const [editingAwardId, setEditingAwardId] = useState<number | string | null>(null);
  const [editName, setEditName] = useState('');
  const [editUnlimited, setEditUnlimited] = useState(false);
  const [editCapacity, setEditCapacity] = useState('1');
  const [reopenReason, setReopenReason] = useState('');
  const [showReopen, setShowReopen] = useState(false);

  /** 仅当名单头明确为 editing 才可写；list=null 且已发布 → 只读展示线上名单 */
  const listStatus = draft?.list?.status ?? null;
  const isEditingDraft = listStatus === 'editing';
  const hasLivePublished = Boolean(activity.winnersPublishedAt) || listStatus === 'published';
  /** editing 可写；从未发布且尚无名单头时也可新建 */
  const canEdit = isEditingDraft || (!hasLivePublished && listStatus == null);
  const showPublishedReadonly = hasLivePublished && !isEditingDraft;

  const seatCount = useMemo(
    () => awards.reduce((sum, award) => sum + (award.memberCount ?? award.members.length), 0),
    [awards],
  );
  const uniqueWorkCount = useMemo(() => countUniqueMemberFiles(awards), [awards]);

  const load = useCallback(async () => {
    try {
      setLoading(true);
      const draftRes = await activityApi.adminGetWinnersDraft(activityId);
      const next = draftRes.data.data;
      applyDraft(next, setDraft, setAwards);
      setSelectedAwardIds([]);

      const nextListStatus = next?.list?.status ?? null;
      const publishedLive = Boolean(activity.winnersPublishedAt) || nextListStatus === 'published';
      const editing = nextListStatus === 'editing';
      const needPublishedSnapshot = publishedLive
        && !editing
        && !(next?.awards && next.awards.length > 0);
      if (needPublishedSnapshot) {
        const winnersRes = await activityApi.getWinners(activityId);
        const publishedAwards = winnersRes.data.data?.awards || [];
        if (publishedAwards.length > 0) {
          setAwards(publishedAwards);
        }
      }
    } catch (error) {
      toast.error(getApiErrorMessage(error, '加载奖项配置失败'));
    } finally {
      setLoading(false);
    }
  }, [activityId, activity.winnersPublishedAt]);

  useEffect(() => {
    void load();
  }, [load]);

  const ensureDraft = async () => {
    if (draft?.list && draft.status === 'editing') return draft;
    const response = await activityApi.adminEnsureWinnersDraft(activityId);
    if (!response.data.success) throw new Error(response.data.message || '创建草稿失败');
    const next = response.data.data;
    applyDraft(next, setDraft, setAwards);
    return next;
  };

  const handleCreateAward = async () => {
    const name = newAwardName.trim();
    if (!name) {
      toast.error('请填写奖项名称');
      return;
    }
    const parsed = parseAwardCapacity(newAwardUnlimited, newAwardCapacity);
    if (!parsed.ok) {
      toast.error(parsed.message);
      return;
    }
    try {
      setBusy(true);
      await ensureDraft();
      const response = await activityApi.adminCreateAward(activityId, {
        name,
        capacity: parsed.capacity,
      });
      if (!response.data.success) throw new Error(response.data.message || '新建失败');
      applyDraft(response.data.data, setDraft, setAwards);
      setNewAwardName('');
      setNewAwardUnlimited(false);
      setNewAwardCapacity('1');
      toast.success('奖项已创建');
    } catch (error) {
      toast.error(getApiErrorMessage(error, '新建奖项失败'));
    } finally {
      setBusy(false);
    }
  };

  const beginEditAward = (award: WorkActivityAward) => {
    setEditingAwardId(award.awardId);
    setEditName(award.name);
    setEditUnlimited(award.capacity == null);
    setEditCapacity(String(award.capacity ?? 1));
  };

  const handleSaveAward = async (awardId: number | string) => {
    const name = editName.trim();
    if (!name) {
      toast.error('奖项名称不能为空');
      return;
    }
    const parsed = parseAwardCapacity(editUnlimited, editCapacity);
    if (!parsed.ok) {
      toast.error(parsed.message);
      return;
    }
    try {
      setBusy(true);
      const response = await activityApi.adminUpdateAward(activityId, awardId, {
        name,
        capacity: parsed.capacity,
      });
      if (!response.data.success) throw new Error(response.data.message || '保存失败');
      applyDraft(response.data.data, setDraft, setAwards);
      setEditingAwardId(null);
      toast.success('奖项已更新');
    } catch (error) {
      toast.error(getApiErrorMessage(error, '更新奖项失败'));
    } finally {
      setBusy(false);
    }
  };

  const handleDeleteAward = async (award: WorkActivityAward) => {
    const memberCount = award.memberCount ?? award.members.length;
    if (memberCount > 0) {
      const ok = window.confirm(
        `「${award.name}」下已有 ${memberCount} 部作品，确认删除将一并清空这些成员。`,
      );
      if (!ok) return;
    } else if (!window.confirm(`确认删除奖项「${award.name}」？`)) {
      return;
    }
    try {
      setBusy(true);
      const response = await activityApi.adminDeleteAward(activityId, award.awardId, {
        confirm: true,
      });
      if (!response.data.success) throw new Error(response.data.message || '删除失败');
      applyDraft(response.data.data, setDraft, setAwards);
      setSelectedAwardIds((prev) => prev.filter((id) => String(id) !== String(award.awardId)));
      toast.success('奖项已删除');
    } catch (error) {
      toast.error(getApiErrorMessage(error, '删除奖项失败'));
    } finally {
      setBusy(false);
    }
  };

  const handleBatchDelete = async () => {
    if (selectedAwardIds.length === 0) {
      toast.error('请先勾选要删除的奖项');
      return;
    }
    const withMembers = awards.filter(
      (award) => selectedAwardIds.some((id) => String(id) === String(award.awardId))
        && (award.memberCount ?? award.members.length) > 0,
    );
    const ok = window.confirm(
      withMembers.length > 0
        ? `将删除 ${selectedAwardIds.length} 个奖项；其中 ${withMembers.length} 个含作品，确认后级联清空成员。`
        : `确认删除已选的 ${selectedAwardIds.length} 个奖项？`,
    );
    if (!ok) return;
    try {
      setBusy(true);
      const response = await activityApi.adminBatchDeleteAwards(activityId, selectedAwardIds, true);
      if (!response.data.success) throw new Error(response.data.message || '批量删除失败');
      applyDraft(response.data.data, setDraft, setAwards);
      setSelectedAwardIds([]);
      toast.success('已批量删除');
    } catch (error) {
      toast.error(getApiErrorMessage(error, '批量删除失败'));
    } finally {
      setBusy(false);
    }
  };

  const handleRemoveMember = async (awardId: number | string, fileId: string, title?: string | null) => {
    if (!window.confirm(`确认从该奖项移除「${title || fileId}」？`)) return;
    try {
      setBusy(true);
      const response = await activityApi.adminRemoveAwardMember(activityId, awardId, fileId);
      if (!response.data.success) throw new Error(response.data.message || '移除失败');
      applyDraft(response.data.data, setDraft, setAwards);
      toast.success('已移除');
    } catch (error) {
      toast.error(getApiErrorMessage(error, '移除作品失败'));
    } finally {
      setBusy(false);
    }
  };

  const handlePublish = async () => {
    if (awards.length === 0 || seatCount < 1) {
      toast.error('请至少配置 1 个奖项且导入至少 1 部作品');
      return;
    }
    if (!window.confirm('确认正式发布获奖名单？发布后活动将进入「已结束」。')) return;
    try {
      setBusy(true);
      const response = await activityApi.adminPublishWinners(activityId);
      if (!response.data.success) throw new Error(response.data.message || '发布失败');
      toast.success('名单已发布，活动已结束');
      await load();
      await onActivityRefresh();
    } catch (error) {
      toast.error(getApiErrorMessage(error, '发布名单失败'));
    } finally {
      setBusy(false);
    }
  };

  const handleReopen = async () => {
    if (!reopenReason.trim()) {
      toast.error('请填写重新打开原因');
      return;
    }
    try {
      setBusy(true);
      const response = await activityApi.adminReopenWinners(activityId, reopenReason.trim());
      if (!response.data.success) throw new Error(response.data.message || '重开失败');
      toast.success('名单已重新打开，可编辑新版本');
      setShowReopen(false);
      setReopenReason('');
      applyDraft(response.data.data, setDraft, setAwards);
      await onActivityRefresh();
    } catch (error) {
      toast.error(getApiErrorMessage(error, '重新打开失败'));
    } finally {
      setBusy(false);
    }
  };

  const handleExport = async () => {
    try {
      setBusy(true);
      const { blob, filename } = await activityApi.adminExportAwards(activityId);
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = filename;
      anchor.click();
      URL.revokeObjectURL(url);
      toast.success('已开始下载');
    } catch (error) {
      toast.error(getApiErrorMessage(error, '下载 Excel 失败'));
    } finally {
      setBusy(false);
    }
  };

  const toggleSelectAward = (awardId: number | string) => {
    setSelectedAwardIds((prev) => {
      const exists = prev.some((id) => String(id) === String(awardId));
      if (exists) return prev.filter((id) => String(id) !== String(awardId));
      return [...prev, awardId];
    });
  };

  if (loading && !draft) {
    return <div className={styles.emptyState}>加载奖项配置…</div>;
  }

  return (
    <div className={styles.pagePanel}>
      <div className={styles.awardToolbar}>
        <div className={styles.awardToolbarInfo}>
          {showPublishedReadonly ? (
            <>
              <strong>已发布名单</strong>
              <span>
                只读
                {activity.winnersPublishedAt ? ` · ${activity.winnersPublishedAt}` : ''}
                {` · ${awards.length} 个奖项 · ${uniqueWorkCount} 部作品`}
              </span>
            </>
          ) : (
            <>
              <strong>
                {awards.length} 个奖项 · 已导入 {uniqueWorkCount} 部
              </strong>
              <span>
                {pendingCount > 0
                  ? `待审 ${pendingCount} 条；导入请到「投稿作品 → 有效」`
                  : '导入作品请到「投稿作品 → 有效」'}
              </span>
            </>
          )}
        </div>
        <div className={styles.awardToolbarActions}>
          <button type="button" className={styles.secondaryButton} disabled={busy} onClick={() => { void handleExport(); }}>
            下载 Excel
          </button>
          {canEdit ? (
            <button type="button" className={styles.primaryButton} disabled={busy} onClick={() => { void handlePublish(); }}>
              正式发布名单
            </button>
          ) : (
            <button type="button" className={styles.secondaryButton} disabled={busy} onClick={() => setShowReopen(true)}>
              重新打开名单
            </button>
          )}
        </div>
      </div>

      {isEditingDraft && hasLivePublished ? (
        <p className={styles.awardDraftNote}>
          正在编辑新版本草稿
          {draft?.reopenReason ? `（${draft.reopenReason}）` : ''}
          ，正式发布后才会替换线上名单。
        </p>
      ) : null}

      {showReopen ? (
        <div className={styles.pageStatusCard}>
          <div className={styles.pageStatusInfo}>
            <strong>重新打开名单</strong>
            <p className={styles.detailMeta}>填写原因后确认，将深拷贝奖项与成员并解锁编辑。</p>
            <textarea
              value={reopenReason}
              onChange={(e) => setReopenReason(e.target.value)}
              placeholder="请填写原因"
              rows={3}
              style={{ width: '100%', marginTop: 8, padding: 10, borderRadius: 12, border: '1px solid rgba(205,157,120,0.36)' }}
            />
            <div className={styles.pageActions}>
              <button type="button" className={styles.secondaryButton} onClick={() => setShowReopen(false)}>取消</button>
              <button type="button" className={styles.primaryButton} disabled={busy} onClick={() => { void handleReopen(); }}>
                确认重开
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {canEdit ? (
        <div className={styles.awardCreateBlock}>
          <div className={styles.awardCreateHead}>
            <h3 className={styles.awardCreateTitle}>新建奖项</h3>
            <div className={styles.awardCreateActions}>
              <button type="button" className={styles.primaryButton} disabled={busy} onClick={() => { void handleCreateAward(); }}>
                添加
              </button>
              <button
                type="button"
                className={styles.dangerButton}
                disabled={busy || selectedAwardIds.length === 0}
                onClick={() => { void handleBatchDelete(); }}
              >
                删除已选
              </button>
            </div>
          </div>
          <div className={styles.awardCreateGrid}>
            <label className={styles.awardField}>
              <span>奖项名称</span>
              <input
                className={styles.settleRewardInput}
                value={newAwardName}
                onChange={(e) => setNewAwardName(e.target.value)}
                placeholder="同名单不可重名"
              />
            </label>
            <label className={styles.awardField}>
              <span>人数</span>
              <input
                className={styles.awardCapacityInput}
                type="number"
                min={1}
                step={1}
                value={newAwardUnlimited ? '' : newAwardCapacity}
                disabled={newAwardUnlimited}
                onChange={(e) => setNewAwardCapacity(e.target.value)}
                placeholder={newAwardUnlimited ? '不限' : '正整数'}
              />
            </label>
            <label className={styles.awardField}>
              <span>人数规则</span>
              <select
                className={styles.awardRuleSelect}
                value={newAwardUnlimited ? 'unlimited' : 'limited'}
                onChange={(e) => {
                  const unlimited = e.target.value === 'unlimited';
                  setNewAwardUnlimited(unlimited);
                  if (!unlimited && !newAwardCapacity.trim()) setNewAwardCapacity('1');
                }}
              >
                <option value="limited">正整数</option>
                <option value="unlimited">不限人数</option>
              </select>
            </label>
          </div>
          <p className={styles.awardCreateHint}>人数须为正整数，或不限人数。</p>
        </div>
      ) : null}

      {awards.length === 0 ? (
        <div className={styles.emptyState}>
          {showPublishedReadonly ? '暂无已发布获奖作品' : '暂无奖项，请先新建'}
        </div>
      ) : (
        <div className={styles.awardTree}>
          {awards.map((award) => {
            const memberCount = award.memberCount ?? award.members.length;
            const selected = selectedAwardIds.some((id) => String(id) === String(award.awardId));
            const editing = canEdit && editingAwardId != null && String(editingAwardId) === String(award.awardId);
            const capacityText = award.capacity == null
              ? capacityLabel(null)
              : `${capacityLabel(award.capacity)} · ${memberCount}/${award.capacity}`;
            return (
              <article key={String(award.awardId)} className={styles.awardBlock}>
                <header className={styles.awardHead}>
                  <div className={styles.awardHeadMain}>
                    {canEdit ? (
                      <input
                        type="checkbox"
                        className={styles.awardHeadCheck}
                        checked={selected}
                        onChange={() => toggleSelectAward(award.awardId)}
                        aria-label={`选择 ${award.name}`}
                      />
                    ) : null}
                    {editing ? (
                      <div className={styles.awardEditFields}>
                        <label className={styles.awardField}>
                          <span>名称</span>
                          <input
                            className={styles.settleRewardInput}
                            value={editName}
                            onChange={(e) => setEditName(e.target.value)}
                            autoFocus
                          />
                        </label>
                        <label className={styles.awardInlineCheck}>
                          <input
                            type="checkbox"
                            checked={editUnlimited}
                            onChange={(e) => setEditUnlimited(e.target.checked)}
                          />
                          不限人数
                        </label>
                        {!editUnlimited ? (
                          <label className={styles.awardField}>
                            <span>人数</span>
                            <input
                              className={styles.awardCapacityInput}
                              type="number"
                              min={1}
                              step={1}
                              value={editCapacity}
                              onChange={(e) => setEditCapacity(e.target.value)}
                            />
                          </label>
                        ) : null}
                      </div>
                    ) : (
                      <div className={styles.awardHeadText}>
                        {canEdit ? (
                          <button
                            type="button"
                            className={styles.awardNameButton}
                            onClick={() => beginEditAward(award)}
                            title="点击编辑名称与人数"
                          >
                            {award.name}
                          </button>
                        ) : (
                          <h3 className={styles.awardName}>{award.name}</h3>
                        )}
                        <p className={styles.awardMeta}>
                          {award.capacity == null
                            ? `${capacityText} · ${showPublishedReadonly ? '获奖' : '已导入'} ${memberCount}`
                            : capacityText}
                        </p>
                      </div>
                    )}
                  </div>
                  <div className={styles.awardHeadActions}>
                    {canEdit && editing ? (
                      <>
                        <button type="button" className={styles.primaryButton} disabled={busy} onClick={() => { void handleSaveAward(award.awardId); }}>
                          保存
                        </button>
                        <button type="button" className={styles.ghostButton} onClick={() => setEditingAwardId(null)}>
                          取消
                        </button>
                      </>
                    ) : null}
                    {canEdit && !editing ? (
                      <>
                        <button type="button" className={styles.secondaryButton} onClick={() => beginEditAward(award)}>
                          编辑
                        </button>
                        <button type="button" className={styles.dangerButton} disabled={busy} onClick={() => { void handleDeleteAward(award); }}>
                          删除
                        </button>
                      </>
                    ) : null}
                  </div>
                </header>

                <div className={styles.awardBody}>
                  {award.members.length === 0 ? (
                    <div className={styles.awardEmpty}>
                      {showPublishedReadonly ? '该奖项下暂无作品' : '暂无作品 · 请到「投稿作品 → 有效」勾选导入'}
                    </div>
                  ) : (
                    <ul className={styles.awardMemberList}>
                      {award.members.map((member) => {
                        const author = (member.authorName || '').trim();
                        const showAuthor = Boolean(author) && author !== '昵称' && author !== member.fileId;
                        return (
                          <li key={member.fileId} className={styles.awardMemberRow}>
                            <div className={styles.awardMemberText}>
                              <span className={styles.awardMemberTitle}>{member.title || member.fileId}</span>
                              {showAuthor ? (
                                <span className={styles.awardMemberAuthor}>{author}</span>
                              ) : null}
                            </div>
                            <div className={styles.awardMemberActions}>
                              <button
                                type="button"
                                className={styles.awardTextBtn}
                                onClick={() => window.open(`${window.location.origin}${appPath(`/game/${encodeURIComponent(member.fileId)}`)}`, '_blank', 'noopener,noreferrer')}
                              >
                                打开
                              </button>
                              {canEdit ? (
                                <button
                                  type="button"
                                  className={styles.awardTextBtnDanger}
                                  disabled={busy}
                                  onClick={() => { void handleRemoveMember(award.awardId, member.fileId, member.title); }}
                                >
                                  移除
                                </button>
                              ) : null}
                            </div>
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
};

export default ActivitySettlePanel;
