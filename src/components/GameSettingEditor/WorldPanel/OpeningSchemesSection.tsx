/**
 * 开场方案编辑区：支持多套开场白/开场剧情/标签；至少保留一条默认方案。
 */
import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { MdKeyboardArrowDown } from 'react-icons/md';
import toast from 'react-hot-toast';
import styles from './WorldPanel.module.css';
import { useWordCount, useWordLimit } from '../../../hooks/editor/useWordLimit';
import {
  OPENING_SCHEME_LIMITS,
  createBlankOpeningScheme,
  removeOpeningScheme,
  setDefaultOpeningScheme,
  type OpeningScheme,
} from '../../../lib/galgame/openingSchemes';

interface OpeningSchemesSectionProps {
  schemes: OpeningScheme[];
  onChange: (next: OpeningScheme[]) => void;
  openingError?: string;
  openingPlotError?: string;
  disabled?: boolean;
}

const SchemeFields: React.FC<{
  scheme: OpeningScheme;
  onPatch: (patch: Partial<OpeningScheme>) => void;
  openingError?: string;
  openingPlotError?: string;
  disabled?: boolean;
}> = ({ scheme, onPatch, openingError, openingPlotError, disabled }) => {
  const { t } = useTranslation();
  const nameWords = useWordCount(scheme.name);
  const preambleWords = useWordCount(scheme.preamble);
  const plotWords = useWordCount(scheme.initialPlot);
  const nameLimit = useWordLimit(
    OPENING_SCHEME_LIMITS.name.max,
    (value) => onPatch({ name: value }),
  );
  const preambleLimit = useWordLimit(
    OPENING_SCHEME_LIMITS.preamble.max,
    (value) => onPatch({ preamble: value }),
  );
  const plotLimit = useWordLimit(
    OPENING_SCHEME_LIMITS.initialPlot.max,
    (value) => onPatch({ initialPlot: value }),
  );
  const tagsText = Array.isArray(scheme.tags) ? scheme.tags.join('、') : '';

  return (
    <div className={styles.storylineContent}>
      <div className={styles.storylineMeta}>
        <label>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', width: '100%' }}>
            <span>方案名称<span className={styles.required}>*</span></span>
            <span className={styles.wordCounter}>
              {nameWords}/{OPENING_SCHEME_LIMITS.name.max}
            </span>
          </div>
          <input
            type="text"
            value={scheme.name}
            disabled={disabled}
            placeholder="例如：侍女线 / 公主线"
            {...nameLimit}
          />
        </label>
      </div>

      <label className={styles.wide}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', width: '100%' }}>
          <span>
            {t('createGame.openingStatement')}
            <span className={styles.required}>*</span>
          </span>
          <span className={styles.wordCounter}>
            {preambleWords}/{OPENING_SCHEME_LIMITS.preamble.max}
          </span>
        </div>
        <textarea
          rows={4}
          value={scheme.preamble}
          disabled={disabled}
          placeholder={t('createGame.openingStatementPlaceholder')}
          className={openingError ? styles.errorInput : ''}
          {...preambleLimit}
        />
        {openingError ? <div className={styles.errorMessage}>{openingError}</div> : null}
      </label>

      <label className={styles.wide}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', width: '100%' }}>
          <span>
            {t('createGame.openingPlot')}
            <span className={styles.required}>*</span>
          </span>
          <span className={styles.wordCounter}>
            {plotWords}/{OPENING_SCHEME_LIMITS.initialPlot.max}
          </span>
        </div>
        <textarea
          rows={4}
          value={scheme.initialPlot}
          disabled={disabled}
          placeholder={t('createGame.openingPlotPlaceholder')}
          className={openingPlotError ? styles.errorInput : ''}
          {...plotLimit}
        />
        {openingPlotError ? <div className={styles.errorMessage}>{openingPlotError}</div> : null}
      </label>

      <label className={styles.wide}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', width: '100%' }}>
          <span>身份 / 路线标签（可选）</span>
          <span className={styles.fieldHint}>用顿号分隔，如「侍女、暗线」</span>
        </div>
        <input
          type="text"
          value={tagsText}
          disabled={disabled}
          placeholder="侍女、平民身份"
          onChange={(e) => {
            const tags = e.target.value
              .split(/[、,，]/)
              .map((s) => s.trim())
              .filter(Boolean)
              .slice(0, OPENING_SCHEME_LIMITS.tagsMax)
              .map((s) => s.slice(0, OPENING_SCHEME_LIMITS.tagMaxLen));
            onPatch({ tags });
          }}
        />
      </label>
    </div>
  );
};

const OpeningSchemesSection: React.FC<OpeningSchemesSectionProps> = ({
  schemes,
  onChange,
  openingError,
  openingPlotError,
  disabled = false,
}) => {
  const { t } = useTranslation();
  const [activeId, setActiveId] = useState(schemes[0]?.id || '');
  const [expanded, setExpanded] = useState(true);

  React.useEffect(() => {
    if (!schemes.some((s) => s.id === activeId) && schemes[0]) {
      setActiveId(schemes[0].id);
    }
  }, [schemes, activeId]);

  const active = schemes.find((s) => s.id === activeId) || schemes[0];

  const handleAdd = () => {
    if (schemes.length >= OPENING_SCHEME_LIMITS.schemesMax) {
      toast.error(`最多 ${OPENING_SCHEME_LIMITS.schemesMax} 个开场方案`);
      return;
    }
    const next = [
      ...schemes,
      createBlankOpeningScheme({ order: schemes.length, name: `开场方案 ${schemes.length + 1}` }),
    ];
    onChange(next);
    setActiveId(next[next.length - 1].id);
    setExpanded(true);
  };

  const handleRemove = (id: string) => {
    const result = removeOpeningScheme(schemes, id);
    if (!result.ok) {
      toast.error(result.message);
      return;
    }
    onChange(result.schemes);
    setActiveId(result.schemes[0]?.id || '');
  };

  const handleSetDefault = (id: string) => {
    onChange(setDefaultOpeningScheme(schemes, id));
  };

  const patchActive = (patch: Partial<OpeningScheme>) => {
    if (!active) return;
    onChange(
      schemes.map((s) => (s.id === active.id ? { ...s, ...patch } : s)),
    );
  };

  return (
    <section className={styles.detailBlock}>
      <div className={styles.sectionTitleRow}>
        <div>
          <h3 className={styles.sectionTitle}>开场方案</h3>
          <p className={styles.sectionDescription}>
            可配置多套开场白与开场剧情；玩家进入游戏时若有多套将先选择路线。默认方案会同步到作品主开场内容。
          </p>
        </div>
      </div>

      <div className={styles.storylineSection}>
        <button
          type="button"
          className={styles.accordionTrigger}
          onClick={() => setExpanded((v) => !v)}
          aria-expanded={expanded}
        >
          <span className={styles.accordionTitle}>
            开场方案列表
            <span className={styles.accordionRequiredHint}>
              {schemes.length} 套 · 默认「{schemes.find((s) => s.isDefault)?.name || schemes[0]?.name || '—'}」
            </span>
          </span>
          <MdKeyboardArrowDown
            className={`${styles.accordionChevron} ${expanded ? styles.accordionChevronOpen : ''}`}
            size={22}
            aria-hidden
          />
        </button>

        {expanded ? (
          <div className={styles.storylineList}>
            <div className={styles.themeTagsWrap} style={{ marginBottom: 12 }}>
              {schemes.map((scheme) => {
                const selected = scheme.id === active?.id;
                return (
                  <button
                    key={scheme.id}
                    type="button"
                    className={`${styles.themeTagChip} ${selected ? styles.themeTagChipActive : ''}`}
                    onClick={() => setActiveId(scheme.id)}
                    aria-pressed={selected}
                  >
                    {scheme.name || '未命名'}
                    {scheme.isDefault ? ' · 默认' : ''}
                  </button>
                );
              })}
            </div>

            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 12 }}>
              <button
                type="button"
                className={styles.ghostSmall}
                onClick={handleAdd}
                disabled={disabled || schemes.length >= OPENING_SCHEME_LIMITS.schemesMax}
              >
                + 添加开场方案
              </button>
              {active ? (
                <>
                  {!active.isDefault ? (
                    <button
                      type="button"
                      className={styles.ghostSmall}
                      onClick={() => handleSetDefault(active.id)}
                      disabled={disabled}
                    >
                      设为默认
                    </button>
                  ) : null}
                  <button
                    type="button"
                    className={styles.ghostTiny}
                    onClick={() => handleRemove(active.id)}
                    disabled={disabled || schemes.length <= 1}
                  >
                    删除当前方案
                  </button>
                </>
              ) : null}
            </div>

            {active ? (
              <SchemeFields
                scheme={active}
                onPatch={patchActive}
                openingError={active.isDefault ? openingError : undefined}
                openingPlotError={active.isDefault ? openingPlotError : undefined}
                disabled={disabled}
              />
            ) : (
              <p className={styles.fieldHint}>{t('createGame.noStorylineYet')}</p>
            )}
          </div>
        ) : null}
      </div>
    </section>
  );
};

export default OpeningSchemesSection;
