/**
 * 开场方案选择页：多套 openingSchemes 时在自动开局前展示。
 * schemePickOnly 模式下姓名/性别静默沿用创作台默认，只让玩家选路线。
 */
import React, { useMemo, useState } from 'react';
import toast from 'react-hot-toast';
import {
  isStartAdventureEnabled,
  normalizeGameStartGender,
  resolveOpeningRouteSelection,
  validateGameStartConfig,
  type GameStartConfig,
  type OpeningRouteOption,
} from '../../lib/galgame/gameStartConfig';
import styles from './GameStartWizard.module.css';
import PanelSelect from './panels/PanelSelect';

interface GameStartWizardProps {
  isOpen: boolean;
  title: string;
  routes: OpeningRouteOption[];
  defaultPlayerName?: string;
  defaultGender?: GameStartConfig['player']['gender'];
  /** 仅选开场方案：隐藏姓名/性别表单，用默认值写入开局包 */
  schemePickOnly?: boolean;
  isLoading?: boolean;
  onConfirm: (config: GameStartConfig) => void;
  onCancel?: () => void;
}

const GameStartWizard: React.FC<GameStartWizardProps> = ({
  isOpen,
  title,
  routes,
  defaultPlayerName = '',
  defaultGender = 'other',
  schemePickOnly = false,
  isLoading = false,
  onConfirm,
}) => {
  const [playerName, setPlayerName] = useState(defaultPlayerName || '旅人');
  const [gender, setGender] = useState<GameStartConfig['player']['gender']>(
    normalizeGameStartGender(defaultGender),
  );
  const [routeId, setRouteId] = useState('');

  const routeOptions = useMemo(() => {
    if (routes.length > 0) return routes;
    return [{ id: 'default', title: '默认开场', openingMonologue: '' }];
  }, [routes]);

  React.useEffect(() => {
    if (!isOpen) return;
    setPlayerName(defaultPlayerName || '旅人');
    setGender(normalizeGameStartGender(defaultGender));
  }, [isOpen, defaultPlayerName, defaultGender]);

  React.useEffect(() => {
    if (routeOptions.length === 1) {
      setRouteId(routeOptions[0].id);
      return;
    }
    // 功能注释：多方案时默认勾选第一条（通常为创作者默认方案），仍须玩家确认
    if (!routeId && routeOptions[0]) {
      setRouteId(routeOptions[0].id);
    }
  }, [routeOptions, routeId]);

  const draft: Partial<GameStartConfig> = {
    player: { name: playerName, gender },
    openingRouteId: routeId,
  };
  const canStart = schemePickOnly
    ? Boolean(String(routeId || '').trim())
    : isStartAdventureEnabled(draft);
  const selected = resolveOpeningRouteSelection(routeOptions, routeId);

  if (!isOpen) return null;

  const handleStart = () => {
    const resolved = resolveOpeningRouteSelection(routeOptions, routeId);
    if (!resolved.ok) {
      toast.error(resolved.message || '请选择开场方案');
      return;
    }
    const checked = validateGameStartConfig({
      player: {
        name: playerName || defaultPlayerName || '旅人',
        gender: normalizeGameStartGender(gender || defaultGender),
      },
      openingRouteId: resolved.openingRouteId,
      openingMonologue: resolved.openingMonologue,
      openingPlot: resolved.openingPlot,
      retainedStorylineIds: resolved.retainedStorylineIds,
    });
    if (!checked.ok) {
      toast.error(checked.message || '开局配置无效');
      return;
    }
    onConfirm(checked.data);
  };

  return (
    <div className={styles.overlay}>
      <div className={styles.panel}>
        <h1 className={styles.title}>{title}</h1>
        <p className={styles.hint}>选择开场方案后开始冒险；不同方案对应不同开场白与剧情起点</p>

        {!schemePickOnly ? (
          <>
            <label className={styles.field}>
              <span>姓名 *</span>
              <input value={playerName} onChange={(e) => setPlayerName(e.target.value)} maxLength={40} />
            </label>
            <label className={styles.field}>
              <span>性别 *</span>
              <PanelSelect
                aria-label="性别"
                value={gender}
                onChange={(v) => setGender(v as GameStartConfig['player']['gender'])}
                options={[
                  { value: 'male', label: '男' },
                  { value: 'female', label: '女' },
                  { value: 'other', label: '其他' },
                ]}
              />
            </label>
          </>
        ) : null}

        <div className={styles.section}>开场方案 *（必选）</div>
        <div className={styles.routeList}>
          {routeOptions.map((r) => (
            <button
              key={r.id}
              type="button"
              className={`${styles.routeCard} ${routeId === r.id ? styles.routeActive : ''}`}
              onClick={() => setRouteId(r.id)}
            >
              <div className={styles.routeTitle}>{r.title}</div>
              {Array.isArray(r.tags) && r.tags.length > 0 ? (
                <div className={styles.routeSummary}>{r.tags.join(' · ')}</div>
              ) : r.summary ? (
                <div className={styles.routeSummary}>{r.summary}</div>
              ) : null}
            </button>
          ))}
        </div>

        {selected.ok && selected.openingMonologue ? (
          <div className={styles.monoBox}>
            <div className={styles.section}>开场白预览</div>
            <p>{selected.openingMonologue}</p>
          </div>
        ) : null}

        <button
          type="button"
          className={styles.startBtn}
          disabled={!canStart || isLoading}
          onClick={handleStart}
        >
          {isLoading ? '进入中…' : '开始冒险'}
        </button>
      </div>
    </div>
  );
};

export default GameStartWizard;
