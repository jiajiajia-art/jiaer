import React, { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import styles from './AssetGapBanner.module.css';
import {
  createInitialIdeaAssetProgress,
  IDEA_ASSET_PROGRESS_EVENT,
  peekIdeaAssetProgress,
  promoteFirstPendingPhaseAsActive,
  resolveBannerPhaseRow,
  resolveDisplayIdeaAssetPercent,
  synthesizeIdeaAssetProgressFromLive,
  type IdeaAssetPhaseState,
  type IdeaAssetProgressSnapshot,
} from '../../lib/galgame/ideaFullWorkProgress';
import { peekIdeaFullWorkAssets } from '../../lib/galgame/ideaFullWorkSession';
import type { EditorAssetImageCounts } from '../../lib/galgame/assetCompleteness';
import { visibleAssetGapActions } from '../../lib/galgame/assetGapBannerActions';

interface AssetGapBannerProps {
  kind: 'text' | 'full' | 'generating';
  fileId?: string;
  /** 当前创作面板；已在目标页时隐藏对应跳转按钮 */
  activePanel?: string;
  missingPortraits: number;
  missingScenes: number;
  missingCover: boolean;
  /** 编辑器真实张数：进度分子必须与侧栏已有图对齐 */
  liveAssetCounts?: EditorAssetImageCounts | null;
  onGoCharacters: () => void;
  onGoScenes: () => void;
  onGoCover?: () => void;
  onDismiss: () => void;
}

type RailStep = {
  id: 'text' | 'portraits' | 'scenes' | 'cover';
  label: string;
  state: IdeaAssetPhaseState | 'done';
  meta?: string;
  currentLabel?: string;
};

/**
 * 功能注释：创作流程页顶部素材提醒；生成中展示分阶段进度轨、进度条与当前生成项。
 */
const AssetGapBanner: React.FC<AssetGapBannerProps> = ({
  kind,
  fileId,
  activePanel = '',
  missingPortraits,
  missingScenes,
  missingCover,
  liveAssetCounts = null,
  onGoCharacters,
  onGoScenes,
  onGoCover,
  onDismiss,
}) => {
  const { t } = useTranslation();
  const [progress, setProgress] = useState<IdeaAssetProgressSnapshot | null>(() => (
    fileId ? peekIdeaAssetProgress(fileId) : null
  ));

  useEffect(() => {
    if (!fileId || kind !== 'generating') return;
    setProgress(peekIdeaAssetProgress(fileId));
    const onEvt = (event: Event) => {
      const detail = (event as CustomEvent<IdeaAssetProgressSnapshot>).detail;
      if (detail?.fileId === fileId) {
        setProgress(detail);
      }
    };
    window.addEventListener(IDEA_ASSET_PROGRESS_EVENT, onEvt);
    const timer = window.setInterval(() => {
      setProgress(peekIdeaAssetProgress(fileId));
    }, 1200);
    return () => {
      window.removeEventListener(IDEA_ASSET_PROGRESS_EVENT, onEvt);
      window.clearInterval(timer);
    };
  }, [fileId, kind]);

  const flags = progress?.flags || (fileId ? peekIdeaFullWorkAssets(fileId) : null);
  // 功能注释：session 进度丢失时用勾选 / live 张数合成快照，禁止成功清快照后长期 0%
  const progressForPercent = useMemo(() => {
    if (progress) return progress;
    if (!fileId) return null;
    const fallbackFlags = peekIdeaFullWorkAssets(fileId);
    if (fallbackFlags) return createInitialIdeaAssetProgress(fileId, fallbackFlags);
    if (liveAssetCounts) {
      return synthesizeIdeaAssetProgressFromLive(fileId, liveAssetCounts, fallbackFlags);
    }
    return null;
  }, [progress, fileId, liveAssetCounts]);

  // 功能注释：缺口张数以编辑器真实列表为准（liveAssetCounts），避免父级 props 滞后显示旧预计值
  const resolvedMissingPortraits = liveAssetCounts
    ? Math.max(0, liveAssetCounts.portraitsTotal - liveAssetCounts.portraitsPresent)
    : missingPortraits;
  const resolvedMissingScenes = liveAssetCounts
    ? Math.max(0, liveAssetCounts.scenesTotal - liveAssetCounts.scenesPresent)
    : missingScenes;
  const resolvedMissingCover = liveAssetCounts
    ? !liveAssetCounts.coverPresent
    : missingCover;

  const steps: RailStep[] = useMemo(() => {
    const phaseMeta = (
      row: { state: IdeaAssetPhaseState; completed: number; total: number; failed?: number } | undefined,
    ) => {
      if (!row || row.state === 'skipped') return undefined;
      if (row.total > 0) {
        const failed = Number(row.failed) || 0;
        if (failed > 0 || row.state === 'failed') {
          return t('createGame.assetProgressCountPartial', {
            completed: Math.min(row.completed, row.total),
            total: row.total,
            failed,
          });
        }
        return t('createGame.assetProgressCount', {
          completed: Math.min(row.completed, row.total),
          total: row.total,
        });
      }
      if (row.state === 'active') return t('createGame.assetProgressStarting');
      return undefined;
    };

    // 功能注释：即使用户刷新丢了 session 进度，也用 flags + live 张数合成 0/N，避免空白轨
    const portraitsRow = resolveBannerPhaseRow(
      'portraits',
      progress?.portraits,
      liveAssetCounts,
      !flags || Boolean(flags.portraits),
    );
    const scenesRow = resolveBannerPhaseRow(
      'scenes',
      progress?.scenes,
      liveAssetCounts,
      !flags || Boolean(flags.scenes),
    );
    const coverRow = resolveBannerPhaseRow(
      'cover',
      progress?.cover,
      liveAssetCounts,
      Boolean(flags?.cover),
    );

    const list: RailStep[] = [
      {
        id: 'text',
        label: t('createGame.assetProgressStepText'),
        state: 'done',
      },
    ];
    if (!flags || flags.portraits) {
      list.push({
        id: 'portraits',
        label: t('createGame.assetProgressStepPortraits'),
        state: portraitsRow.state,
        meta: phaseMeta(portraitsRow),
        currentLabel: portraitsRow.currentLabel,
      });
    }
    if (!flags || flags.scenes) {
      list.push({
        id: 'scenes',
        label: t('createGame.assetProgressStepScenes'),
        state: scenesRow.state,
        meta: phaseMeta(scenesRow),
        currentLabel: scenesRow.currentLabel,
      });
    }
    if (flags?.cover) {
      list.push({
        id: 'cover',
        label: t('createGame.assetProgressStepCover'),
        state: coverRow.state,
        meta: phaseMeta(coverRow),
        currentLabel: coverRow.currentLabel,
      });
    }
    return kind === 'generating' ? promoteFirstPendingPhaseAsActive(list) : list;
  }, [flags, progress, liveAssetCounts, kind, t]);

  const message = kind === 'generating'
    ? t('createGame.assetGapBannerGenerating')
    : kind === 'full'
      ? t('createGame.assetGapBannerFull')
      : t('createGame.assetGapBannerText');
  const title = kind === 'generating'
    ? t('createGame.assetGapBannerGeneratingTitle')
    : t('createGame.assetGapBannerTitle');

  // 功能注释：百分比必须跟 live 张数走，禁止只读 session 里可能长期为 0 的 percent
  const percent = kind === 'generating'
    ? resolveDisplayIdeaAssetPercent(progressForPercent, liveAssetCounts)
    : 0;
  const activeStep = steps.find((s) => s.state === 'active');
  const nowDetail = activeStep?.currentLabel
    ? t('createGame.assetProgressNowItems', {
      step: activeStep.label,
      items: activeStep.currentLabel,
    })
    : activeStep
      ? `${t('createGame.assetProgressNow', { step: activeStep.label })}${
        activeStep.meta ? ` · ${activeStep.meta}` : ''
      }`
      : '';
  // 功能注释：当前页已是立绘/场景/封面所在面板时，不渲染「去那里」按钮
  const gapActions = visibleAssetGapActions({
    activePanel,
    missingPortraits: resolvedMissingPortraits > 0,
    missingScenes: resolvedMissingScenes > 0,
    missingCover: resolvedMissingCover,
  });

  return (
    <div
      className={`${styles.banner} ${kind === 'generating' ? styles.bannerGenerating : ''}`}
      role="status"
      aria-live="polite"
    >
      <div className={styles.icon} aria-hidden />
      <div className={styles.body}>
        <div className={styles.titleRow}>
          <p className={styles.title}>{title}</p>
          {kind === 'generating' && (
            <span className={styles.percentBadge}>
              {t('createGame.assetProgressPercent', { percent })}
            </span>
          )}
        </div>
        <p className={styles.message}>{message}</p>

        {kind === 'generating' && (
          <div className={styles.pipeline}>
            <div
              className={`${styles.track} ${percent <= 0 ? styles.trackIndeterminate : ''}`}
              aria-hidden={false}
            >
              <div
                className={styles.trackFill}
                style={percent > 0 ? { width: `${percent}%` } : undefined}
              />
            </div>
            <ol className={styles.steps}>
              {steps.map((step, index) => {
                const isActive = step.state === 'active';
                const isDone = step.state === 'done';
                const isFailed = step.state === 'failed';
                return (
                  <li
                    key={step.id}
                    className={[
                      styles.step,
                      isDone ? styles.stepDone : '',
                      isActive ? styles.stepActive : '',
                      isFailed ? styles.stepFailed : '',
                    ].filter(Boolean).join(' ')}
                  >
                    <span className={styles.stepIndex} aria-hidden>
                      {isDone ? '✓' : isFailed ? '!' : index + 1}
                    </span>
                    <span className={styles.stepCopy}>
                      <span className={styles.stepLabel}>{step.label}</span>
                      {step.meta && <span className={styles.stepMeta}>{step.meta}</span>}
                    </span>
                  </li>
                );
              })}
            </ol>
            {nowDetail && (
              <p className={styles.nowLine}>
                {nowDetail}
              </p>
            )}
          </div>
        )}

        {kind !== 'generating' && (
          <>
            <div className={styles.meta}>
              {resolvedMissingPortraits > 0 && (
                <span>{t('createGame.missingPortraitsCount', { count: resolvedMissingPortraits })}</span>
              )}
              {resolvedMissingScenes > 0 && (
                <span>{t('createGame.missingScenesCount', { count: resolvedMissingScenes })}</span>
              )}
              {resolvedMissingCover && <span>{t('createGame.missingCoverLabel')}</span>}
            </div>
            {gapActions.length > 0 && (
              <div className={styles.actions}>
                {gapActions.includes('portraits') && (
                  <button type="button" className={styles.linkBtn} onClick={onGoCharacters}>
                    {t('createGame.goGeneratePortraits')}
                  </button>
                )}
                {gapActions.includes('scenes') && (
                  <button type="button" className={styles.linkBtn} onClick={onGoScenes}>
                    {t('createGame.goGenerateScenes')}
                  </button>
                )}
                {gapActions.includes('cover') && onGoCover && (
                  <button type="button" className={styles.linkBtn} onClick={onGoCover}>
                    {t('createGame.goUploadCover')}
                  </button>
                )}
              </div>
            )}
          </>
        )}
      </div>
      {kind !== 'generating' && (
        <button
          type="button"
          className={styles.close}
          onClick={onDismiss}
          aria-label={t('common.close')}
        >
          ×
        </button>
      )}
    </div>
  );
};

export default AssetGapBanner;
