import React, { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import toast from 'react-hot-toast';
import activityApi from '../api/activity/activityApi';
import type { ClientActivityListItem } from '../api/activity/activity.type';
import { useExternalLinkCopyModal } from '../hooks/useExternalLinkCopyModal';
import { getApiErrorMessage } from '../utils/error';
import { withCacheBust } from '../utils/imageCache';
import { isMiniProgramEnv } from '../utils/miniProgram';
import styles from './Activities.module.css';

/** 功能注释：同域静态活动页在小程序 web-view 内用当前页跳转；外链才走复制/新开 */
function resolveActivityPageTarget(rawUrl: string): { mode: 'same-document' | 'external'; href: string } {
  const trimmed = rawUrl.trim();
  if (!trimmed) {
    return { mode: 'external', href: '' };
  }

  if (trimmed.startsWith('/') && !trimmed.startsWith('//')) {
    return { mode: 'same-document', href: trimmed };
  }

  try {
    const parsed = new URL(trimmed, window.location.origin);
    if (parsed.origin === window.location.origin) {
      return {
        mode: 'same-document',
        href: `${parsed.pathname}${parsed.search}${parsed.hash}`,
      };
    }
  } catch {
    // 非法 URL 按外链兜底
  }

  return { mode: 'external', href: trimmed };
}

type RowTone = 'ongoing' | 'settling' | 'ended';

function resolveTone(item: ClientActivityListItem): RowTone {
  if (item.displayStatus === 'settling' || item.status === 'settling') return 'settling';
  if (
    item.displayStatus === 'ended'
    || item.status === 'ended'
    || item.status === 'archived'
    || item.status === 'offline'
  ) {
    return 'ended';
  }
  return 'ongoing';
}

function daysRemaining(submitDeadlineAt?: string | null): number | null {
  if (!submitDeadlineAt) return null;
  const end = new Date(submitDeadlineAt).getTime();
  if (Number.isNaN(end)) return null;
  const diff = end - Date.now();
  if (diff <= 0) return 0;
  return Math.ceil(diff / (24 * 60 * 60 * 1000));
}

const Activities: React.FC = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { requestCopy, modal: externalLinkCopyModal } = useExternalLinkCopyModal();
  const [list, setList] = useState<ClientActivityListItem[]>([]);
  const [loading, setLoading] = useState(false);

  const handleBack = () => {
    if (window.history.length > 1) {
      window.history.back();
      return;
    }
    navigate('/create');
  };

  const load = useCallback(async () => {
    try {
      setLoading(true);
      const [ongoingRes, endedRes] = await Promise.all([
        activityApi.getClientList({ tab: 'ongoing', page: 1, pageSize: 50 }),
        activityApi.getClientList({ tab: 'ended', page: 1, pageSize: 50 }),
      ]);
      if (!ongoingRes.data.success || !endedRes.data.success) {
        throw new Error(ongoingRes.data.message || endedRes.data.message || 'load failed');
      }
      const ongoing = ongoingRes.data.data?.list || [];
      const ended = endedRes.data.data?.list || [];
      const seen = new Set<string>();
      const merged: ClientActivityListItem[] = [];
      [...ongoing, ...ended].forEach((item) => {
        if (!item?.activityId || seen.has(item.activityId)) return;
        seen.add(item.activityId);
        merged.push(item);
      });
      setList(merged);
    } catch (error) {
      toast.error(getApiErrorMessage(error, t('activity.loadFailed')));
      setList([]);
    } finally {
      setLoading(false);
    }
  }, [t]);

  useEffect(() => {
    void load();
  }, [load]);

  const subtitleFor = (item: ClientActivityListItem, tone: RowTone) => {
    if (tone === 'ended') return t('activity.statusEnded');
    if (tone === 'settling') return t('activity.statusSettling');
    const days = daysRemaining(item.submitDeadlineAt);
    if (days == null) return t('activity.statusOngoing');
    if (days <= 0) return t('activity.deadlinePassed');
    return t('activity.daysLeft', { days });
  };

  const statusPillLabel = (tone: RowTone) => {
    if (tone === 'ended') return t('activity.statusEnded');
    if (tone === 'settling') return t('activity.statusSettling');
    return t('activity.statusOngoing');
  };

  const openActivity = (item: ClientActivityListItem) => {
    const url = item.pageUrl
      || (item.resultAnnouncementPublished ? item.resultAnnouncementUrl : null);
    if (!url) {
      toast.error(t('activity.pageUnavailable'));
      return;
    }

    const target = resolveActivityPageTarget(url);
    if (!target.href) {
      toast.error(t('activity.pageUnavailable'));
      return;
    }

    if (target.mode === 'same-document') {
      // 功能注释：同域 /public/work-activities 在当前 web-view/页内打开，避免小程序拦截 _blank
      window.location.assign(target.href);
      return;
    }

    if (isMiniProgramEnv()) {
      requestCopy(target.href);
      return;
    }

    window.open(target.href, '_blank', 'noopener,noreferrer');
  };

  return (
    <div className={styles.page}>
      <main className={styles.main}>
        <header className={styles.header}>
          <button
            type="button"
            className={styles.backButton}
            onClick={handleBack}
            aria-label={t('activity.backAria')}
            title={t('activity.backAria')}
          >
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M15 6L9 12L15 18" />
            </svg>
          </button>
          <div className={styles.titleWrap}>
            <h1 className={styles.title}>{t('activity.listTitle')}</h1>
          </div>
        </header>

        {loading && list.length === 0 ? (
          <div className={styles.empty}>{t('activity.loading')}</div>
        ) : list.length === 0 ? (
          <div className={styles.empty}>{t('activity.emptyAll')}</div>
        ) : (
          <ul className={styles.list}>
            {list.map((item) => {
              const tone = resolveTone(item);
              return (
                <li key={item.activityId}>
                  <button
                    type="button"
                    className={styles.row}
                    onClick={() => openActivity(item)}
                  >
                    {item.bannerUrl ? (
                      <img className={styles.thumb} src={withCacheBust(item.bannerUrl)} alt="" />
                    ) : (
                      <div className={styles.thumbFallback} aria-hidden="true" />
                    )}
                    <div className={styles.meta}>
                      <div className={styles.titleRow}>
                        <span className={styles.name}>{item.name}</span>
                      </div>
                      <p className={styles.subline}>{subtitleFor(item, tone)}</p>
                    </div>
                    <span
                      className={`${styles.statusPill} ${
                        tone === 'ongoing'
                          ? styles.statusOngoing
                          : tone === 'settling'
                            ? styles.statusSettling
                            : styles.statusEnded
                      }`}
                    >
                      {statusPillLabel(tone)}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </main>
      {externalLinkCopyModal}
    </div>
  );
};

export default Activities;
