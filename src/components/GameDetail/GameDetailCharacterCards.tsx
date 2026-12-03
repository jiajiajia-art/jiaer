import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { useTranslation } from 'react-i18next';
import getGalgamePresetApi from '../../api/galgame/getGalgamePreset';
import type { NPC, NpcSetting } from '../../api/galgame/getGalgamePreset.type';
import { getImageUrl } from '../../utils/constants';
import {
    fetchRomanceCreatorTestContent,
    fetchRomancePublishedContent,
} from '../../../Romance/src/lib/platformRomancePlay';
import { resolvePlatformAvatarUrl } from '../../../Romance/src/lib/platformAvatarLibrary';
import styles from './GameDetailCharacterCards.module.css';

type CharacterCard = {
    id: string;
    name: string;
    role: string;
    bio: string;
    image: string;
};

const asNpcList = (npcs: NpcSetting | NPC[] | null | undefined): NPC[] => {
    if (Array.isArray(npcs)) return npcs;
    if (npcs && Array.isArray(npcs.npcs)) return npcs.npcs;
    return [];
};

const clean = (value: unknown): string => String(value || '').replace(/\s+/g, ' ').trim();

const toCard = (npc: NPC, index: number): CharacterCard | null => {
    const name = clean(npc?.name);
    if (!name) return null;
    const role = clean(npc.job || npc.relationship || npc.personality);
    const bio = clean(npc.description || npc.appearance || '');
    const rawImage = npc.images?.base || npc.images?.happy || '';
    return {
        id: String(npc.id || `${name}-${index}`),
        name,
        role: role === bio ? '' : role,
        bio,
        image: getImageUrl(rawImage),
    };
};

type Props = {
    fileId: string;
    /** 功能注释：ROMANCE 作品从剧本发布包 content.npcs 读人物卡；其余走 Galgame 预设 */
    gameMode?: string;
};

type RomancePerson = {
    id?: unknown;
    name?: unknown;
    role?: unknown;
    relation?: unknown;
    summary?: unknown;
    bio?: unknown;
    avatar?: unknown;
    status?: unknown;
    showOnDetail?: unknown;
};

/** 功能注释：发布包可能是 { mod } / { draft } / 直接 mod，人物都在 content.npcs */
const romancePeopleOf = (content: unknown): RomancePerson[] => {
    if (!content || typeof content !== 'object') return [];
    const root = content as Record<string, unknown>;
    const mod = (root.mod && typeof root.mod === 'object' ? root.mod
        : root.draft && typeof root.draft === 'object' ? root.draft
            : root) as { content?: { npcs?: unknown } };
    const npcs = mod?.content?.npcs;
    return Array.isArray(npcs) ? npcs.filter((p) => p && typeof p === 'object') as RomancePerson[] : [];
};

const romanceToCard = (person: RomancePerson, index: number): CharacterCard | null => {
    const name = clean(person.name);
    if (!name) return null;
    const role = clean(person.role || person.relation);
    // 功能注释：卡片优先用短简介 summary，没有再用小传 bio
    const bio = clean(person.summary || person.bio);
    return {
        id: String(person.id || `${name}-${index}`),
        name,
        role: role === bio ? '' : role,
        bio,
        image: resolvePlatformAvatarUrl(clean(person.avatar)),
    };
};

const loadRomanceCards = async (fileId: string): Promise<CharacterCard[]> => {
    let result = await fetchRomancePublishedContent(fileId);
    // 功能注释：未上架作品作者本人看详情时回落到测玩内容（非作者接口 403，静默不显示）
    if (!result.ok) result = await fetchRomanceCreatorTestContent(fileId);
    if (!result.ok) return [];
    return romancePeopleOf(result.content)
        // 功能注释：作者在人物编辑器取消「在详情页展示」的人物不出卡；缺省展示
        .filter((person) => person.showOnDetail !== false)
        .map(romanceToCard)
        .filter((card): card is CharacterCard => Boolean(card));
};

const loadGalgameCards = async (fileId: string): Promise<CharacterCard[]> => {
    const response = await getGalgamePresetApi.getGalgameFileId(fileId);
    const list = asNpcList(response.data?.data?.npcs);
    return list.map(toCard).filter((card): card is CharacterCard => Boolean(card));
};

const Portrait: React.FC<{ card: CharacterCard }> = ({ card }) => (
    card.image ? (
        <img src={card.image} alt="" />
    ) : (
        <span className={styles.fallback} aria-hidden="true">{card.name.slice(0, 1)}</span>
    )
);

/** 剧情简介下的竖长斜四边形角色卡：横滑预览下一张，点开放大看全文 */
const GameDetailCharacterCards: React.FC<Props> = ({ fileId, gameMode }) => {
    const { t } = useTranslation();
    const [cards, setCards] = useState<CharacterCard[]>([]);
    const [openedId, setOpenedId] = useState<string | null>(null);
    const isRomance = String(gameMode || '').toUpperCase() === 'ROMANCE';

    useEffect(() => {
        let cancelled = false;
        setCards([]);
        setOpenedId(null);
        if (!fileId) return undefined;
        void (isRomance ? loadRomanceCards(fileId) : loadGalgameCards(fileId))
            .then((list) => {
                if (!cancelled) setCards(list);
            })
            .catch(() => {
                if (!cancelled) setCards([]);
            });
        return () => {
            cancelled = true;
        };
    }, [fileId, isRomance]);

    const opened = cards.find((card) => card.id === openedId) || null;

    useEffect(() => {
        if (!opened) return undefined;
        const onKey = (event: KeyboardEvent) => {
            if (event.key === 'Escape') setOpenedId(null);
        };
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
    }, [opened]);

    if (cards.length === 0) return null;

    const lightbox = opened ? (
        <div className={styles.lightbox} role="dialog" aria-modal="true" aria-label={opened.name}>
            <button type="button" className={styles.backdrop} aria-label={t('common.close')} onClick={() => setOpenedId(null)} />
            <article className={styles.zoomCard}>
                <button type="button" className={styles.close} aria-label={t('common.close')} onClick={() => setOpenedId(null)}>×</button>
                <div className={styles.zoomPortrait}>
                    <Portrait card={opened} />
                </div>
                <div className={styles.zoomCopy}>
                    <h4 className={styles.zoomName}>{opened.name}</h4>
                    {opened.role ? <p className={styles.zoomRole}>{opened.role}</p> : null}
                    {opened.bio ? <p className={styles.zoomBio}>{opened.bio}</p> : null}
                </div>
            </article>
        </div>
    ) : null;

    return (
        <section className={styles.section} aria-label={t('gameDetail.characterCards')}>
            <h3 className={styles.title}>{t('gameDetail.characterCards')}</h3>
            <p className={styles.hint}>{t('gameDetail.characterCardsHint')}</p>
            <div className={styles.rail}>
                {cards.map((card) => (
                    <button
                        key={card.id}
                        type="button"
                        className={styles.card}
                        onClick={() => setOpenedId(card.id)}
                    >
                        <div className={styles.portrait}>
                            <Portrait card={card} />
                        </div>
                        <span className={styles.copy}>
                            {/* 功能注释：小卡只放姓名+身份，简介进点开详情，避免斜四边卡被字糊满 */}
                            <span className={styles.name}>{card.name}</span>
                            {card.role ? <span className={styles.role}>{card.role}</span> : null}
                        </span>
                    </button>
                ))}
            </div>
            {lightbox && typeof document !== 'undefined' ? createPortal(lightbox, document.body) : lightbox}
        </section>
    );
};

export default GameDetailCharacterCards;
