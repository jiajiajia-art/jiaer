import React, { useCallback, useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import activityApi from '../../../api/activity/activityApi';
import type { WorkActivityRecommendation } from '../../../api/activity/activity.type';
import { getApiErrorMessage } from '../../../utils/error';
import styles from './ActivityAdminManager.module.css';

type ActivityRecommendPanelProps = {
  activityId: string;
};

const ActivityRecommendPanel: React.FC<ActivityRecommendPanelProps> = ({ activityId }) => {
  const [list, setList] = useState<WorkActivityRecommendation[]>([]);
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [fileId, setFileId] = useState('');
  const [reason, setReason] = useState('');

  const load = useCallback(async () => {
    try {
      setLoading(true);
      const response = await activityApi.adminListRecommendations(activityId);
      const next = [...(response.data.data || [])].sort((a, b) => Number(a.order) - Number(b.order));
      setList(next);
    } catch (error) {
      toast.error(getApiErrorMessage(error, '加载推荐失败'));
    } finally {
      setLoading(false);
    }
  }, [activityId]);

  useEffect(() => {
    void load();
  }, [load]);

  const handleAdd = async () => {
    const trimmed = fileId.trim();
    if (!trimmed) {
      toast.error('请填写作品 ID');
      return;
    }
    try {
      setBusy(true);
      const response = await activityApi.adminUpsertRecommendation(activityId, {
        fileId: trimmed,
        order: list.length + 1,
        reason: reason.trim() || undefined,
      });
      if (!response.data.success) throw new Error(response.data.message || '添加失败');
      toast.success('已加入推荐');
      setFileId('');
      setReason('');
      await load();
    } catch (error) {
      toast.error(getApiErrorMessage(error, '添加推荐失败'));
    } finally {
      setBusy(false);
    }
  };

  const handleRemove = async (item: WorkActivityRecommendation) => {
    if (!item.fileId) return;
    if (!window.confirm(`取消推荐「${item.title || item.fileId}」？`)) return;
    try {
      setBusy(true);
      await activityApi.adminDeleteRecommendation(activityId, item.fileId);
      toast.success('已取消推荐');
      await load();
    } catch (error) {
      toast.error(getApiErrorMessage(error, '取消推荐失败'));
    } finally {
      setBusy(false);
    }
  };

  const move = async (index: number, direction: -1 | 1) => {
    const target = index + direction;
    if (target < 0 || target >= list.length) return;
    const next = [...list];
    const [removed] = next.splice(index, 1);
    next.splice(target, 0, removed);
    const fileIds = next.map((item) => item.fileId).filter(Boolean);
    setList(next.map((item, i) => ({ ...item, order: i + 1 })));
    if (fileIds.length !== next.length) return;
    try {
      setBusy(true);
      await activityApi.adminReorderRecommendations(activityId, fileIds);
      await load();
    } catch (error) {
      toast.error(getApiErrorMessage(error, '调整顺序失败'));
      await load();
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className={styles.pagePanel}>
      <div className={styles.pageStatusCard}>
        <div className={styles.pageStatusInfo}>
          <strong>亮墙推荐</strong>
          <span>配置后活动页「推荐」排序按此顺序；未配置时仍按热度。</span>
        </div>
      </div>

      <div className={styles.filterRow}>
        <input
          value={fileId}
          onChange={(e) => setFileId(e.target.value)}
          placeholder="作品 fileId"
          style={{ minWidth: 160, padding: 8, borderRadius: 10, border: '1px solid rgba(205,157,120,0.36)' }}
        />
        <input
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          placeholder="后台理由（可选）"
          style={{ flex: 1, minWidth: 140, padding: 8, borderRadius: 10, border: '1px solid rgba(205,157,120,0.36)' }}
        />
        <button type="button" className={styles.primaryButton} disabled={busy} onClick={() => { void handleAdd(); }}>
          添加推荐
        </button>
        <button type="button" className={styles.ghostButton} disabled={loading} onClick={() => { void load(); }}>
          刷新
        </button>
      </div>

      {loading && list.length === 0 ? (
        <div className={styles.emptyState}>加载中…</div>
      ) : list.length === 0 ? (
        <div className={styles.emptyState}>暂无推荐作品</div>
      ) : (
        <div className={styles.table}>
          {list.map((item, index) => (
            <div key={String(item.id ?? item.fileId)} className={styles.row}>
              <div>
                <div className={styles.rowTitle}>#{item.order} {item.title || item.fileId}</div>
                <div className={styles.rowMeta}>{item.reason || item.fileId}</div>
              </div>
              <div className={styles.rowActions}>
                <button type="button" className={styles.ghostButton} disabled={busy || index === 0} onClick={() => { void move(index, -1); }}>
                  上移
                </button>
                <button type="button" className={styles.ghostButton} disabled={busy || index === list.length - 1} onClick={() => { void move(index, 1); }}>
                  下移
                </button>
                <button type="button" className={styles.dangerButton} disabled={busy} onClick={() => { void handleRemove(item); }}>
                  取消
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export default ActivityRecommendPanel;
