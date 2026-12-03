import React, { useEffect, useMemo, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import styles from './Sidebar.module.css';
import { isWorldBookActive } from '../../utils/worldBookPanel';
import { isGameDatabaseActive } from '../../utils/dataPromptPanel';

interface SidebarProps {
    activePanel: string;
    onPanelChange: (panelId: string) => void;
    isParsing: boolean;
    isParsed: boolean;
    mode?: string;
}

interface NavItem {
    id: string;
    i18nKey: string;
}

/** 功能注释：品牌标必须跟包静态资源；禁止写死 api.kurangames.com 头像（国内/gogo 常跨域失败） */
const BRAND_IMAGE_URL = `${import.meta.env.BASE_URL}data/assets/funloom_icon.png`;
const BRAND_IMAGE_SRCSET = `${import.meta.env.BASE_URL}data/assets/funloom_icon.png 1x, ${import.meta.env.BASE_URL}data/assets/funloom_icon@2x.png 2x`;

const modeConfigs: Record<string, NavItem[]> = {
    visual: [
        { id: 'documents', i18nKey: 'documents' },
        { id: 'world', i18nKey: 'world' },
        { id: 'characters', i18nKey: 'characters' },
        { id: 'scenes', i18nKey: 'scenes' },
        { id: 'worldBook', i18nKey: 'worldBook' },
        { id: 'gameDatabase', i18nKey: 'gameDatabase' },
    ],
    worldInteraction: [
        { id: 'documents', i18nKey: 'documents' },
        { id: 'world', i18nKey: 'world' },
        { id: 'attributeGrowth', i18nKey: 'attributeGrowth' },
        { id: 'characters', i18nKey: 'characters' },
        { id: 'scenes', i18nKey: 'scenes' },
        { id: 'functionalNPCs', i18nKey: 'functionalNPCs' },
        { id: 'mapEdit', i18nKey: 'mapEdit' },
    ],
};

const Sidebar: React.FC<SidebarProps> = ({
    activePanel,
    onPanelChange,
    isParsing,
    isParsed,
    mode = 'visual',
}) => {
    const { t } = useTranslation();
    const navigate = useNavigate();
    const navItems = modeConfigs[mode] || modeConfigs.visual;
    const navRef = useRef<HTMLElement | null>(null);
    const navButtonRefs = useRef<Record<string, HTMLButtonElement | null>>({});

    const isItemDisabled = (itemId: string) => {
        if (itemId === 'documents') return false;
        if (isParsing || !isParsed) return true;
        return false;
    };

    const getItemStatus = (itemId: string) => {
        if (itemId === 'documents') {
            if (isParsing) return 'active';
            if (activePanel === itemId) return 'active';
            if (isParsed) return 'done';
            return '';
        }
        if (itemId === 'worldBook' && isWorldBookActive(activePanel)) {
            return 'active';
        }
        if (itemId === 'gameDatabase' && isGameDatabaseActive(activePanel)) {
            return 'active';
        }
        if (isParsed) {
            return activePanel === itemId ? 'active' : '';
        }
        return 'disabled';
    };

    const currentIndex = useMemo(() => {
        if (isGameDatabaseActive(activePanel)) {
            const gameDatabaseIndex = navItems.findIndex((item) => item.id === 'gameDatabase');
            return gameDatabaseIndex >= 0 ? gameDatabaseIndex : 0;
        }
        if (isWorldBookActive(activePanel)) {
            const worldBookIndex = navItems.findIndex((item) => item.id === 'worldBook');
            return worldBookIndex >= 0 ? worldBookIndex : 0;
        }
        const matchedIndex = navItems.findIndex((item) => item.id === activePanel);
        return matchedIndex >= 0 ? matchedIndex : 0;
    }, [activePanel, navItems]);

    const currentItem = navItems[currentIndex];
    const currentStatus = currentItem ? getItemStatus(currentItem.id) : '';
    const progressLabel = `${currentIndex + 1} / ${navItems.length}`;
    const progressStateLabel = isParsing ? t('createGame.sidebar.parsing') : currentStatus === 'done' ? t('createGame.sidebar.completed') : t('createGame.sidebar.inProgress');
    const mobileSummaryText = `${t('createGame.sidebar.step')} ${progressLabel} · ${t(`createGame.sidebar.${currentItem?.i18nKey}Short` as const)}：${t(`createGame.sidebar.${currentItem?.i18nKey}Subtitle` as const)}`;

    useEffect(() => {
        if (typeof window === 'undefined' || !window.matchMedia('(max-width: 768px)').matches) {
            return;
        }

        const container = navRef.current;
        const activeButton = currentItem ? navButtonRefs.current[currentItem.id] : null;
        if (!container || !activeButton) {
            return;
        }

        const scrollLeft = activeButton.offsetLeft - (container.clientWidth - activeButton.clientWidth) / 2;
        window.requestAnimationFrame(() => {
            container.scrollTo({
                left: Math.max(0, scrollLeft),
                behavior: 'smooth',
            });
        });
    }, [currentItem]);

    return (
        <aside className={styles.sidebar}>
            {/* 功能注释：点击品牌区回首页，与顶栏 Logo 行为一致 */}
            <button
                type="button"
                className={styles.brand}
                onClick={() => navigate('/home')}
                aria-label={t('nav.logoHome')}
            >
                <div className={styles.brandAvatarWrap}>
                    <img
                        className={styles.brandAvatar}
                        src={BRAND_IMAGE_URL}
                        srcSet={BRAND_IMAGE_SRCSET}
                        alt=""
                        decoding="async"
                    />
                </div>
                <div>
                    <p className={styles.brandLabel}>{t('createGame.kuranStudio')}</p>
                    <p className={styles.brandDesc}>{t('createGame.aiVisualNovelWorkshop')}</p>
                </div>
            </button>

            <div className={styles.mobileProgressCard}>
                <p className={styles.mobileProgressTitle}>{mobileSummaryText}</p>
                <span className={styles.mobileProgressStatus}>{progressStateLabel}</span>
            </div>

            <div className={styles.navColumn}>
                <nav ref={navRef} className={styles.nav}>
                    {navItems.map((item, index) => {
                        const status = getItemStatus(item.id);
                        const disabled = isItemDisabled(item.id);

                        return (
                            <button
                                key={item.id}
                                ref={(node) => {
                                    navButtonRefs.current[item.id] = node;
                                }}
                                className={`${styles.navBtn} ${status === 'active' ? styles.active : ''} ${status === 'disabled' ? styles.disabled : ''} ${status === 'done' ? styles.done : ''}`}
                                onClick={() => !disabled && onPanelChange(item.id)}
                                disabled={disabled}
                                aria-current={status === 'active' ? 'step' : undefined}
                            >
                                <span className={styles.navBadge}>{index + 1}</span>
                                <span className={styles.navText}>
                                    <span className={styles.navTitleDesktop}>{index + 1} · {t(`createGame.sidebar.${item.i18nKey}` as const)}</span>
                                    <span className={styles.navTitleMobile}>{t(`createGame.sidebar.${item.i18nKey}Short` as const)}</span>
                                    <small>{t(`createGame.sidebar.${item.i18nKey}Subtitle` as const)}</small>
                                </span>
                            </button>
                        );
                    })}
                </nav>
            </div>
        </aside>
    );
};

export default Sidebar;
