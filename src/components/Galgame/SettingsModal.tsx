import React from 'react';
import styles from './SettingsModal.module.css';
import { useTranslation } from 'react-i18next';
import {
  GALGAME_PLAY_SKIN_OPTIONS,
  type GalgamePlaySkin,
} from '../../lib/galgame/playSkin';

export interface SettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  /**
   * 功能注释：主按钮「完成」——先落盘设置（如最大回复），再关弹窗；不离开游戏。
   * 未传时主按钮仅关弹窗。
   */
  onConfirmSettings?: () => void | Promise<void>;
  /** 次要：真正离开当前局（可选；与「完成」分离） */
  onExitGame?: () => void;
  onDeleteSession?: () => void;
  /** 隐藏「退出游戏」次要入口；主按钮「完成」始终保留 */
  hideExitButton?: boolean;
  isMusicPlaying: boolean;
  onToggleMusic: () => void;
  volume: number;
  onVolumeChange: (v: number) => void;
  /** 最大回复字数（汉字）；与创作台 llmConfig 解耦的玩家偏好 */
  maxResponseChars?: number;
  maxResponseCharsMin?: number;
  maxResponseCharsMax?: number;
  onMaxResponseCharsChange?: (chars: number) => void;
  /** 当前场景无 soundtrack 时禁用音乐开关 */
  musicDisabled?: boolean;
  musicDisabledReason?: string;
  /** 积分只读 */
  points?: number | string | null;
  onOpenSave?: () => void;
  onOpenHistory?: () => void;
  /** 功能注释：局内 HUD 皮肤（与 Romance 隔离） */
  playSkin?: GalgamePlaySkin;
  onPlaySkinChange?: (skin: GalgamePlaySkin) => void;
  isTextMode?: boolean;
  onToggleTextMode?: () => void;
  isAutoPlay?: boolean;
  onToggleAutoPlay?: () => void;
  autoPlayDisabled?: boolean;
  /** Debug：仅原逻辑开启时传入回调即显示 */
  onOpenMemoryDebug?: () => void;
  onToggleAutoToCompression?: () => void;
  isAutoToCompression?: boolean;
  autoToCompressionDisabled?: boolean;
}

/** 功能注释：原底栏功能（除设置外）收纳于此；Debug 仅迁移入口，行为由调用方保持原逻辑。 */
const SettingsModal: React.FC<SettingsModalProps> = ({
  isOpen,
  onClose,
  onConfirmSettings,
  onExitGame,
  onDeleteSession,
  hideExitButton = false,
  isMusicPlaying,
  onToggleMusic,
  volume,
  onVolumeChange,
  maxResponseChars,
  maxResponseCharsMin = 200,
  maxResponseCharsMax = 2000,
  onMaxResponseCharsChange,
  musicDisabled = false,
  musicDisabledReason,
  points,
  onOpenSave,
  onOpenHistory,
  playSkin = 'black',
  onPlaySkinChange,
  isTextMode,
  onToggleTextMode,
  isAutoPlay,
  onToggleAutoPlay,
  autoPlayDisabled,
  onOpenMemoryDebug,
  onToggleAutoToCompression,
  isAutoToCompression,
  autoToCompressionDisabled,
}) => {
  const { t } = useTranslation();
  if (!isOpen) return null;
  const volumePercent = Math.round((volume ?? 0) * 100);
  const responseChars = Number.isFinite(maxResponseChars)
    ? Math.round(maxResponseChars as number)
    : maxResponseCharsMin;
  const responsePercent =
    maxResponseCharsMax > maxResponseCharsMin
      ? ((responseChars - maxResponseCharsMin) / (maxResponseCharsMax - maxResponseCharsMin)) * 100
      : 0;

  const runAndClose = (fn?: () => void) => {
    fn?.();
    onClose();
  };

  /**
   * 功能注释：主行动「完成」——立即落盘设置并关弹窗，不退出游戏，下一回合即生效。
   */
  const handleConfirmAndClose = () => {
    const maybePromise = onConfirmSettings?.();
    if (maybePromise && typeof (maybePromise as Promise<void>).then === 'function') {
      void (maybePromise as Promise<void>).finally(() => onClose());
      return;
    }
    onClose();
  };

  /**
   * 功能注释：文本/自动/压测会立刻改游玩态，若弹窗仍开着会挡住画面。
   * 先关设置，再在下一帧执行切换，避免「功能已开、弹窗还在」的体验。
   */
  const togglePlayModeAndClose = (fn?: () => void) => {
    onClose();
    if (!fn) return;
    window.setTimeout(() => {
      fn();
    }, 0);
  };

  return (
    <div className={styles.overlay} onClick={onClose}>
      <div className={styles.modal} onClick={(e) => e.stopPropagation()}>
        <div className={styles.header}>
          <h3 className={styles.title}>{t('createGame.settings')}</h3>
        </div>

        <div className={styles.body}>
          {points != null && points !== '' ? (
            <div className={styles.row}>
              <div className={styles.rowLabel}>
                <div className={styles.rowTitle}>{t('galgame.points')}</div>
                <div className={styles.rowDesc}>{t('galgame.pointsReadonly')}</div>
              </div>
              <span className={styles.value}>{points}</span>
            </div>
          ) : null}

          <div className={`${styles.row} ${musicDisabled ? styles.rowDisabled : ''}`}>
            <div className={styles.rowLabel}>
              <div className={styles.rowTitle}>{t('createGame.music')}</div>
              <div className={styles.rowDesc}>
                {musicDisabled
                  ? musicDisabledReason || t('galgame.musicUnavailable')
                  : t('createGame.musicToggle')}
              </div>
            </div>
            <label className={styles.toggle}>
              <input
                type="checkbox"
                checked={!!isMusicPlaying && !musicDisabled}
                disabled={musicDisabled}
                onChange={() => {
                  if (!musicDisabled) onToggleMusic();
                }}
              />
              <span className={styles.toggleSlider}></span>
            </label>
          </div>

          <div className={`${styles.row} ${styles.meterRow}`}>
            <div className={styles.meterHead}>
              <div className={styles.rowLabel}>
                <div className={styles.rowTitle}>{t('createGame.volume')}</div>
                <div className={styles.rowDesc}>0 – 100</div>
              </div>
              <span className={styles.meterValue} aria-hidden>
                {volumePercent}
                <span className={styles.meterUnit}>%</span>
              </span>
            </div>
            <div className={styles.meterTrack}>
              <input
                className={`${styles.slider} ${styles.meterSlider}`}
                type="range"
                min={0}
                max={100}
                value={Number.isFinite(volumePercent) ? volumePercent : 50}
                aria-label={t('createGame.volume')}
                style={
                  {
                    ['--percent' as const]: `${Number.isFinite(volumePercent) ? volumePercent : 50}%`,
                  } as React.CSSProperties
                }
                onChange={(e) => onVolumeChange(Number(e.target.value) / 100)}
              />
            </div>
          </div>

          {onMaxResponseCharsChange ? (
            <div className={`${styles.row} ${styles.meterRow} ${styles.meterRowAccent}`}>
              <div className={styles.meterHead}>
                <div className={styles.rowLabel}>
                  <div className={styles.rowTitle}>{t('createGame.maxResponse')}</div>
                  <div className={styles.rowDesc}>
                    {t('createGame.maxResponseDesc')}
                    <span className={styles.meterRange}>
                      {t('createGame.maxResponseRange', {
                        min: maxResponseCharsMin,
                        max: maxResponseCharsMax,
                      })}
                    </span>
                  </div>
                </div>
                <span className={styles.meterValue} aria-hidden>
                  {responseChars}
                  <span className={styles.meterUnit}>{t('createGame.maxResponseUnit')}</span>
                </span>
              </div>
              <div className={styles.meterTrack}>
                <input
                  className={`${styles.slider} ${styles.meterSlider}`}
                  type="range"
                  min={maxResponseCharsMin}
                  max={maxResponseCharsMax}
                  step={100}
                  value={responseChars}
                  aria-label={t('createGame.maxResponse')}
                  style={
                    {
                      ['--percent' as const]: `${Number.isFinite(responsePercent) ? responsePercent : 0}%`,
                    } as React.CSSProperties
                  }
                  onChange={(e) => onMaxResponseCharsChange(Number(e.target.value))}
                />
              </div>
            </div>
          ) : null}

          {onPlaySkinChange ? (
            <div className={styles.row}>
              <div className={styles.rowLabel}>
                <div className={styles.rowTitle}>{t('galgame.playSkin')}</div>
                <div className={styles.rowDesc}>{t('galgame.playSkinDesc')}</div>
              </div>
              <div className={styles.skinSwitch} role="group" aria-label={t('galgame.playSkin')}>
                {GALGAME_PLAY_SKIN_OPTIONS.map((option) => (
                  <button
                    key={option.value}
                    type="button"
                    className={`${styles.skinOption} ${playSkin === option.value ? styles.skinOptionActive : ''}`}
                    aria-pressed={playSkin === option.value}
                    onClick={() => onPlaySkinChange(option.value)}
                  >
                    {t(option.labelKey)}
                  </button>
                ))}
              </div>
            </div>
          ) : null}

          {onOpenSave ? (
            <button type="button" className={styles.actionRow} onClick={() => runAndClose(onOpenSave)}>
              <span className={styles.rowTitle}>{t('galgame.save')}</span>
              <span className={styles.rowDesc}>{t('galgame.settingsActionOpen')}</span>
            </button>
          ) : null}

          {onOpenHistory ? (
            <button type="button" className={styles.actionRow} onClick={() => runAndClose(onOpenHistory)}>
              <span className={styles.rowTitle}>{t('galgame.history')}</span>
              <span className={styles.rowDesc}>{t('galgame.settingsActionOpen')}</span>
            </button>
          ) : null}

          {onToggleTextMode ? (
            <div className={styles.row}>
              <div className={styles.rowLabel}>
                <div className={styles.rowTitle}>{t('galgame.text')}</div>
                <div className={styles.rowDesc}>{t('galgame.settingsTextToggle')}</div>
              </div>
              <label className={styles.toggle}>
                <input
                  type="checkbox"
                  checked={!!isTextMode}
                  onChange={() => togglePlayModeAndClose(onToggleTextMode)}
                />
                <span className={styles.toggleSlider}></span>
              </label>
            </div>
          ) : null}

          {onToggleAutoPlay ? (
            <div className={styles.row}>
              <div className={styles.rowLabel}>
                <div className={styles.rowTitle}>{t('galgame.auto')}</div>
                <div className={styles.rowDesc}>{t('galgame.settingsAutoToggle')}</div>
              </div>
              <label className={styles.toggle}>
                <input
                  type="checkbox"
                  checked={!!isAutoPlay}
                  disabled={autoPlayDisabled}
                  onChange={() => {
                    if (!autoPlayDisabled) togglePlayModeAndClose(onToggleAutoPlay);
                  }}
                />
                <span className={styles.toggleSlider}></span>
              </label>
            </div>
          ) : null}

          {onOpenMemoryDebug ? (
            <button
              type="button"
              className={styles.actionRow}
              onClick={() => runAndClose(onOpenMemoryDebug)}
            >
              <span className={styles.rowTitle}>{t('galgame.debugMemory')}</span>
              <span className={styles.rowDesc}>{t('galgame.settingsActionOpen')}</span>
            </button>
          ) : null}

          {onToggleAutoToCompression ? (
            <div className={styles.row}>
              <div className={styles.rowLabel}>
                <div className={styles.rowTitle}>{t('galgame.debugCompression')}</div>
                <div className={styles.rowDesc}>{t('galgame.debugCompressionDesc')}</div>
              </div>
              <label className={styles.toggle}>
                <input
                  type="checkbox"
                  checked={!!isAutoToCompression}
                  disabled={autoToCompressionDisabled}
                  onChange={() => {
                    if (!autoToCompressionDisabled) {
                      togglePlayModeAndClose(onToggleAutoToCompression);
                    }
                  }}
                />
                <span className={styles.toggleSlider}></span>
              </label>
            </div>
          ) : null}

        </div>

        <div className={styles.footer}>
          <div className={styles.buttonContainer}>
            {onDeleteSession && (
              <button type="button" className={styles.restartButton} onClick={onDeleteSession}>
                <span className={styles.btnIcon} aria-hidden>
                  <svg viewBox="0 0 16 16" width="1em" height="1em" fill="none">
                    <path
                      d="M3.2 8a4.8 4.8 0 0 1 8.2-3.3M12.8 8a4.8 4.8 0 0 1-8.2 3.3"
                      stroke="currentColor"
                      strokeWidth="1.3"
                      strokeLinecap="round"
                    />
                    <path d="M11.2 2.6v2.6H8.6M4.8 13.4v-2.6H7.4" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                </span>
                <span>{t('createGame.restart')}</span>
              </button>
            )}
            <button type="button" className={styles.doneButton} onClick={handleConfirmAndClose}>
              <span className={styles.btnIcon} aria-hidden>
                <svg viewBox="0 0 16 16" width="1em" height="1em" fill="none">
                  <path
                    d="M3.2 8.2 6.4 11.4 12.8 4.6"
                    stroke="currentColor"
                    strokeWidth="1.5"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
              </span>
              <span>{t('createGame.settingsDone')}</span>
            </button>
          </div>
          {onExitGame && !hideExitButton ? (
            <button type="button" className={styles.exitGameLink} onClick={onExitGame}>
              {t('createGame.exitGame')}
            </button>
          ) : null}
        </div>
      </div>
    </div>
  );
};

export default SettingsModal;
