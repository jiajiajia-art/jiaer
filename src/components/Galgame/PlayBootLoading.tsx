import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { PlayBootProgress } from '../../lib/galgame/playBootLoading';
import styles from './PlayBootLoading.module.css';

export type PlayBootLoadingProps = {
  coverSrc?: string | null;
  progress: PlayBootProgress;
  /** failed 态展示重试 */
  failed?: boolean;
  failedMessage?: string | null;
  retrying?: boolean;
  onRetry?: () => void;
  className?: string;
};

/**
 * 功能注释：进局全屏加载——竖版优先封面 + 底部进度条；失败可重试。遮住顶栏避免「按钮已出、剧情空白」。
 */
const PlayBootLoading: React.FC<PlayBootLoadingProps> = ({
  coverSrc,
  progress,
  failed = false,
  failedMessage,
  retrying = false,
  onRetry,
  className,
}) => {
  const { t } = useTranslation();
  const [coverFailed, setCoverFailed] = useState(false);
  const showCover = Boolean(coverSrc) && !coverFailed;
  const indeterminate = !failed && progress.mode === 'indeterminate';
  const percentValue = Math.round(Math.max(0, Math.min(100, progress.percent)));
  const label = failed
    ? (failedMessage?.trim() || t('common.fullPageLoading.loadGameFailed'))
    : t('common.fullPageLoading.loadingGame');

  return (
    <div
      className={`${styles.root}${className ? ` ${className}` : ''}`}
      role={failed ? 'alert' : 'status'}
      aria-busy={!failed}
      aria-live="polite"
    >
      <div className={styles.backdrop} aria-hidden>
        {showCover ? (
          <img
            className={styles.cover}
            src={coverSrc || ''}
            alt=""
            draggable={false}
            onError={() => setCoverFailed(true)}
          />
        ) : (
          <div className={styles.coverFallback} />
        )}
        <div className={styles.scrim} />
      </div>

      <div className={styles.dock}>
        <div className={`${styles.meta}${failed ? ` ${styles.metaFailed}` : ''}`}>
          <p className={styles.label}>{label}</p>
          {!failed ? (
            <span className={styles.percent} aria-hidden="true">
              {percentValue}%
            </span>
          ) : null}
        </div>
        {failed ? (
          <button
            type="button"
            className={styles.retryBtn}
            disabled={retrying || !onRetry}
            onClick={() => onRetry?.()}
          >
            {retrying
              ? t('common.fullPageLoading.loadingGame')
              : t('common.fullPageLoading.retryLoadPlayProgress')}
          </button>
        ) : (
          <div
            className={`${styles.track}${indeterminate ? ` ${styles.trackIndeterminate}` : ''}`}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={indeterminate ? undefined : percentValue}
            role="progressbar"
            aria-label={`${label} ${percentValue}%`}
          >
            <div
              className={`${styles.fill}${indeterminate ? ` ${styles.fillIndeterminate}` : ''}`}
              style={indeterminate ? undefined : { width: `${Math.max(6, Math.min(100, progress.percent))}%` }}
            />
          </div>
        )}
      </div>
    </div>
  );
};

export default PlayBootLoading;
