import React, { useState } from 'react';
import toast from 'react-hot-toast';
import activityApi from '../../../api/activity/activityApi';
import type { WorkActivity } from '../../../api/activity/activity.type';
import {
  ACTIVITY_RESULT_HTML_NAME_HINT,
  validateActivityHtmlFileName,
} from '../../../lib/activityHtmlFileName';
import { getApiErrorMessage } from '../../../utils/error';
import styles from './ActivityAdminManager.module.css';

type ActivityResultHtmlPanelProps = {
  activity: WorkActivity;
  onActivityRefresh: () => Promise<void>;
};

const ActivityResultHtmlPanel: React.FC<ActivityResultHtmlPanelProps> = ({
  activity,
  onActivityRefresh,
}) => {
  const [htmlFile, setHtmlFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const ended = activity.status === 'ended' || activity.status === 'archived';
  const hasPreview = Boolean(activity.resultAnnouncementPreviewUrl);
  const hasOfficial = Boolean(
    activity.resultAnnouncementOfficialUrl || activity.resultAnnouncementPublished,
  );
  const hasPage = hasPreview || hasOfficial;

  const handlePreview = async () => {
    if (!htmlFile) {
      toast.error('请先选择 HTML 文件');
      return;
    }
    const nameError = validateActivityHtmlFileName(htmlFile.name, 'result');
    if (nameError) {
      toast.error(nameError);
      setHtmlFile(null);
      return;
    }
    try {
      setBusy(true);
      const response = await activityApi.adminResultHtmlPreview(activity.activityId, htmlFile);
      if (!response.data.success || !response.data.data) {
        throw new Error(response.data.message || '结果公示预览失败');
      }
      toast.success('结果公示预览已生成');
      const url = response.data.data.resultAnnouncementPreviewUrl;
      if (url) window.open(url, '_blank', 'noopener,noreferrer');
      setHtmlFile(null);
      await onActivityRefresh();
    } catch (error) {
      toast.error(getApiErrorMessage(error, '结果公示预览失败'));
    } finally {
      setBusy(false);
    }
  };

  const handlePublish = async () => {
    if (!ended) {
      toast.error('仅「已结束」后可发布结果公示正式页');
      return;
    }
    if (!hasPreview) {
      toast.error('请先生成结果公示预览');
      return;
    }
    if (!window.confirm(hasOfficial ? '确认用当前预览更新结果公示正式页？' : '确认发布结果公示正式页？')) {
      return;
    }
    try {
      setBusy(true);
      const response = await activityApi.adminResultHtmlPublish(activity.activityId);
      if (!response.data.success || !response.data.data) {
        throw new Error(response.data.message || '发布失败');
      }
      toast.success('结果公示页已发布');
      const url = response.data.data.resultAnnouncementOfficialUrl;
      if (url) window.open(url, '_blank', 'noopener,noreferrer');
      await onActivityRefresh();
    } catch (error) {
      toast.error(getApiErrorMessage(error, '发布结果公示失败'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className={styles.pagePanel}>
      <div className={styles.sectionHead}>
        <strong>结果公示页</strong>
        {!ended ? (
          <span>可先做预览稿；名单发布且活动结束后才能上线</span>
        ) : null}
      </div>

      <p className={styles.pageBundleHint}>{ACTIVITY_RESULT_HTML_NAME_HINT}</p>

      <div className={`${styles.pageUnit} ${hasPage ? styles.pageUnitReady : styles.pageUnitEmpty}`}>
        {hasPage ? (
          <div className={styles.pageUnitHead}>
            <div className={styles.pageUnitLinks}>
              {hasPreview ? (
                <button
                  type="button"
                  className={styles.pageUnitLink}
                  onClick={() => window.open(activity.resultAnnouncementPreviewUrl || '', '_blank', 'noopener,noreferrer')}
                >
                  打开预览稿
                </button>
              ) : null}
              {hasOfficial ? (
                <button
                  type="button"
                  className={styles.pageUnitLink}
                  onClick={() => window.open(activity.resultAnnouncementOfficialUrl || '', '_blank', 'noopener,noreferrer')}
                >
                  打开正式页
                </button>
              ) : null}
            </div>
          </div>
        ) : null}

        <label className={styles.pageUnitPick}>
          <span className={styles.pageUnitPickText}>
            <strong>{htmlFile ? htmlFile.name : hasPage ? '更换 HTML' : '选择 HTML 文件'}</strong>
            <span>
              {htmlFile
                ? '已选中，点下方生成'
                : hasPage
                  ? '更换后需重新生成'
                  : '须含年月与 -result，如 furry-healing-202608-result.html'}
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
              const nameError = validateActivityHtmlFileName(file.name, 'result');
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
          disabled={busy || !htmlFile}
          onClick={() => { void handlePreview(); }}
        >
          {hasPreview ? '更新预览' : '生成预览'}
        </button>
        <button
          type="button"
          className={styles.primaryButton}
          disabled={busy || !ended || !hasPreview}
          onClick={() => { void handlePublish(); }}
        >
          {hasOfficial ? '更新正式页' : '发布正式页'}
        </button>
      </div>
    </div>
  );
};

export default ActivityResultHtmlPanel;
