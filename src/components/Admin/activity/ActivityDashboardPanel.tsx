import React, { useCallback, useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import activityApi from '../../../api/activity/activityApi';
import type { WorkActivityDashboard } from '../../../api/activity/activity.type';
import { getApiErrorMessage } from '../../../utils/error';
import styles from './ActivityAdminManager.module.css';

type ActivityDashboardPanelProps = {
  activityId: string;
};

const ActivityDashboardPanel: React.FC<ActivityDashboardPanelProps> = ({ activityId }) => {
  const [data, setData] = useState<WorkActivityDashboard | null>(null);
  const [loading, setLoading] = useState(false);
  const [exporting, setExporting] = useState(false);

  const load = useCallback(async () => {
    try {
      setLoading(true);
      const response = await activityApi.adminDashboard(activityId);
      if (!response.data.success || !response.data.data) {
        throw new Error(response.data.message || '加载看板失败');
      }
      setData(response.data.data);
    } catch (error) {
      toast.error(getApiErrorMessage(error, '加载看板失败'));
      setData(null);
    } finally {
      setLoading(false);
    }
  }, [activityId]);

  useEffect(() => {
    void load();
  }, [load]);

  const handleExport = async () => {
    try {
      setExporting(true);
      const { blob, filename } = await activityApi.adminExport(activityId);
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = filename.endsWith('.xlsx') ? filename : `${filename}.xlsx`;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      URL.revokeObjectURL(url);
      toast.success('Excel 已开始下载');
    } catch (error) {
      toast.error(getApiErrorMessage(error, '导出失败'));
    } finally {
      setExporting(false);
    }
  };

  const submissions = data?.submissions;
  const wall = data?.wall;

  return (
    <div className={styles.pagePanel}>
      <div className={styles.pageStatusCard}>
        <div className={styles.pageStatusInfo}>
          <strong>数据看板</strong>
          <span>
            {data?.updatedAt ? `更新于 ${data.updatedAt}` : '投稿与结算进度汇总'}
          </span>
        </div>
        <div className={styles.pageStatusActions}>
          <button type="button" className={styles.ghostButton} disabled={loading} onClick={() => { void load(); }}>
            刷新
          </button>
          <button type="button" className={styles.primaryButton} disabled={exporting} onClick={() => { void handleExport(); }}>
            导出 Excel
          </button>
        </div>
      </div>

      {loading && !data ? (
        <div className={styles.emptyState}>加载看板…</div>
      ) : !data || !submissions || !wall ? (
        <div className={styles.emptyState}>暂无看板数据</div>
      ) : (
        <div className={styles.statsGrid}>
          <div className={styles.statCard}>
            <span>待审</span>
            <strong>{submissions.pendingCount}</strong>
          </div>
          <div className={styles.statCard}>
            <span>有效投稿</span>
            <strong>{submissions.approvedCount}</strong>
          </div>
          <div className={styles.statCard}>
            <span>无效投稿</span>
            <strong>{submissions.rejectedCount}</strong>
          </div>
          <div className={styles.statCard}>
            <span>作品数</span>
            <strong>{wall.workCount}</strong>
          </div>
          <div className={styles.statCard}>
            <span>创作者数</span>
            <strong>{wall.creatorCount}</strong>
          </div>
          <div className={styles.statCard}>
            <span>游玩次数</span>
            <strong>{wall.playCount}</strong>
          </div>
          {wall.likeCount != null ? (
            <div className={styles.statCard}>
              <span>点赞</span>
              <strong>{wall.likeCount}</strong>
            </div>
          ) : null}
          {wall.favoriteCount != null ? (
            <div className={styles.statCard}>
              <span>收藏</span>
              <strong>{wall.favoriteCount}</strong>
            </div>
          ) : null}
          <div className={styles.statCard}>
            <span>结算快照数</span>
            <strong>{data.snapshotCount ?? 0}</strong>
          </div>
          <div className={styles.statCard}>
            <span>获奖名次数</span>
            <strong>{data.winnersCount ?? 0}</strong>
          </div>
          <div className={styles.statCard}>
            <span>推荐作品数</span>
            <strong>{data.recommendationCount ?? 0}</strong>
          </div>
          <div className={styles.statCard}>
            <span>结果公示</span>
            <strong>{data.resultAnnouncementPublished ? '已发布' : '未发布'}</strong>
          </div>
        </div>
      )}
    </div>
  );
};

export default ActivityDashboardPanel;
