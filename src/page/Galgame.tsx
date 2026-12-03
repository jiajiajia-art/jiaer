import { CiLocationOn } from "react-icons/ci";
import styles from './Galgame.module.css';
import { copyTextToClipboard as copyTextWithFallback } from '../utils/clipboard';
import { useAuthStore } from "../store/useAuthStore";
import { useGameStore } from "../store/gameStore";
import { RiLogoutCircleRLine } from "react-icons/ri";
import { MdSettings, MdTimeline, MdPerson, MdOutlineAssessment, MdFlag, MdDns, MdContentCopy, MdAutoStories, MdArrowBack, MdMenu } from "react-icons/md";
import {
  buildPlayOpeningRoutes,
  buildSilentDefaultGameStartConfig,
  clampMaxResponseChars,
  GAME_START_LIMITS,
  GAME_START_UE_COPY,
  isMultiChoicePersonaText,
  normalizeGameStartGender,
  resolveOpeningRouteSelection,
  resolveRoutePersona,
  validateGameStartConfig,
  type GameStartConfig,
  type GameStartPersonaBlocks,
  type GameStartWorldBookEntry,
  type GameStartWritingStyle,
} from "../lib/galgame/gameStartConfig";
import { shouldShowOpeningSchemePicker } from "../lib/galgame/openingSchemes";
import GameStartWizard from "../components/Galgame/GameStartWizard";
import { isPlaceholderPlayerName, resolvePlayerDisplayName } from "../lib/galgame/playerDisplayName";
import { sessionPlayerProfileApi } from "../api/galgame/playerCharacterCards";
import type { SessionPlayerProfile } from "../lib/galgame/playerCharacterCard";
import { resolveSessionPlayerPortraitPath, resolvePlayPortraitScale, isImportedCardPortraitUrl } from "../lib/galgame/playerCharacterCard";
import { pickSessionNpcAvatarUrl, resolvePlayNpcDoc } from "../lib/galgame/npcPlayPortrait";
import {
  mergePlayerAvatarIntoProfile,
  subscribePlayerAvatarGenComplete,
} from "../lib/galgame/playerAvatarBackgroundJob";
import { mergeIncomingSessionPlayerProfile } from "../lib/galgame/playerAvatarMerge";
import {
  mergeNpcAvatarIntoProfiles,
  mergeIncomingNpcProfiles,
  type NpcAvatarMergeInput,
} from "../lib/galgame/npcAvatarMerge";
import { subscribeNpcAvatarGenComplete } from "../lib/galgame/npcAvatarBackgroundJob";
import { useImageBusinessPrice } from '../hooks/useImageBusinessPrice';
import {
    formatSessionProfileCharge,
    getSessionProfileBillingPreview,
    resolveSessionProfileBalancePatch,
} from '../lib/sessionProfileBilling';
import { ensureMinPlayChoiceOptions } from "../lib/galgame/playChoiceOptions";
import { shouldCollapsePlayPanel } from "../lib/galgame/playPanelCollapse";
import {
  readGalgamePlaySkin,
  writeGalgamePlaySkin,
  type GalgamePlaySkin,
} from "../lib/galgame/playSkin";
import type { SystemsConfigPatch } from "../components/Galgame/panels/SystemsPanel";
import type { PlayerEditableNpc } from "../lib/galgame/characterProfile";
import {
  applyNameMapToSteps,
  applyDisplayNameRewrites,
  buildNpcNameReplacementMap,
  buildPlayerNameReplacementMap,
} from "../lib/galgame/npcNameOverlay";
import NormalModeDisplay from "../components/Galgame/NormalModeDisplay";
import { useCharacterAnimation } from "../hooks/galgame/useCharacterAnimation";
import CharacterLayer from "../components/Galgame/CharacterLayer";
import { useMusicPlayer } from "../hooks/mapGalgame/useMusicPlayer";
import GalgameHistoryModal from "../components/Galgame/GalgameHistoryModal";
import ExportVisualNovelModal from "../components/Galgame/ExportVisualNovelModal";
import TextModeDisplay from "../components/Galgame/TextModeDisplay";
import SettingsModal from "../components/Galgame/SettingsModal";
import ErrorModal from "../components/GalgameMap/Modal/WorldModal";
import { useGalgameController } from "../hooks/galgame/useGalgameController";
import type { Message } from "../hooks/galgame/useGalgameMessage";
import toast from "react-hot-toast";
import FullPageLoading from "../components/Skeleton/FullPageLoading";
import PlayBootLoading from "../components/Galgame/PlayBootLoading";
import { useState, useEffect, useRef, useMemo, useCallback, type CSSProperties } from "react";
import { useTranslation } from 'react-i18next';
import GameBackgroundRenderer from "../components/Galgame/GameBackgroundRenderer";
import { useLocation, useNavigate } from "react-router-dom";
import createGalgameSessionApi from "../api/galgame/createGalgameSession";
import GameAction from "../api/rpgGame/gameAction";
import replayModalStyles from "../components/Galgame/ShareReplayModal.module.css";
import replayApi from "../api/galgame/replay";
import AttributesPanel from "../components/Galgame/panels/AttributesPanel";
import SystemsPanel from "../components/Galgame/panels/SystemsPanel";
import { getImageUrl, getPlayerImageUrl } from "../utils/constants";
import { withCacheBust } from "../utils/imageCache";
import {
  clearPlayBootEntryFlags,
  readPlayBootEntryFlags,
  resolvePlayBootCoverUrl,
  resolvePlayBootProgress,
  shouldKeepPlayBootPending,
  shouldShowPlayBootOverlay,
  writePlayBootEntryFlags,
} from "../lib/galgame/playBootLoading";
import CharactersPanel from "../components/Galgame/panels/CharactersPanel";
import QuestsPanel from "../components/Galgame/panels/QuestsPanel";
import SaveModal from "../components/Galgame/SaveModal";
import LoadSaveListModal from "../components/CreateGame/LoadSaveListModal";
import SavePreviewModal from "../components/CreateGame/SavePreviewModal";
import { savesApi, type SaveSummaryItem } from "../api/galgame/saves";
import GameConfirmModal from "../components/Galgame/GameConfirmModal";
import { useGameDurationTracking } from "../hooks/useGameDurationTracking";
import { logVisualButtonClick } from "../api/statistics/scriptButtonEvent";
import type { AxiosError } from "axios";
import {
    togglePlayBottomPanel,
    type PlayBottomPanelId,
} from "../lib/galgame/playBottomPanel";
import {
    mergeEncounteredIds,
    resolveEncounteredCharacterIds,
    type NpcProfileLike,
    type PlayerProfileLike,
} from "../lib/galgame/encounteredCharacters";
import {
    getQuestTrackerLabel,
    getTrackedQuest,
    mergeQuests,
    normalizeQuests,
    resolveQuestsPanelRefreshPlan,
    shouldSkipQuestAutoRefresh,
    type QuestItem,
} from "../lib/galgame/quests";
import { useQuestTrackerTypewriter } from "../hooks/galgame/useQuestTrackerTypewriter";
import { buildLocationNameTypewriterVars } from "../lib/galgame/locationNameTypewriter";
import {
    isAbortError,
    hasNonEmptyPanelText,
    normalizeAttributePanels,
    shouldSkipAttributeAutoRefresh,
} from "../lib/galgame/attributePanelValues";
import { isNarrativeGenerationBusy } from "../lib/galgame/privateChatGate";
import { fetchPlayUiState } from "../api/galgame/playUi";
import { fetchCachedQuests, streamQuests } from "../api/galgame/questsStream";
import { streamAttributePanels } from "../api/galgame/attributePanelsStream";
import { runSessionAutoStartOnce } from "../lib/galgame/sessionStartInflight";
import { ensurePlayUiHydratedOnce, resetPlayUiHydrationGate } from "../lib/galgame/playUiHydrationGate";
import RechargeModal from "../components/Purchase/RechargeModal";
import AiRouteFab from "../components/AiRoute/AiRouteFab";
import payApi from "../api/pay/payApi";
import type { PayOrderRequest } from "../api/pay/pay.type";
import { auth } from "../api/account/authApi";

const Galgame = () => {
    const { t } = useTranslation();
    const navigate = useNavigate();
    const location = useLocation();
    const { user, updateUser } = useAuthStore();
    const { fileId, sessionId, gameDetail } = useGameStore();
    const {
        data: sessionAvatarPricing,
        estimatedPoints: sessionAvatarPrice,
    } = useImageBusinessPrice('session_avatar_control', undefined, sessionId);
    const sessionAvatarBillingPreview = getSessionProfileBillingPreview(
        location.search,
        sessionAvatarPrice ?? 0,
        sessionAvatarPricing,
    );
    const [isSettingsOpen, setIsSettingsOpen] = useState(false);
    /** 功能注释：局内功能入口收进右上角下拉，底栏不再常驻 */
    const [isPlayMenuOpen, setIsPlayMenuOpen] = useState(false);
    const playMenuRef = useRef<HTMLDivElement | null>(null);
    // 功能注释：局内 HUD 皮肤，默认黑色；与 Romance / 全站 theme 隔离
    const [playSkin, setPlaySkin] = useState<GalgamePlaySkin>(() => readGalgamePlaySkin());
    const handlePlaySkinChange = useCallback((next: GalgamePlaySkin) => {
        setPlaySkin(next);
        writeGalgamePlaySkin(next);
    }, []);
    const [isExportNovelOpen, setIsExportNovelOpen] = useState(false);
    const [isReplayControlsOpen, setIsReplayControlsOpen] = useState(false);
    const [activePlayPanel, setActivePlayPanel] = useState<PlayBottomPanelId | null>(null);
    const [encounteredIds, setEncounteredIds] = useState<string[]>([]);
    const [quests, setQuests] = useState<QuestItem[]>([]);
    const [questsLoading, setQuestsLoading] = useState(false);
    const [questsRefreshing, setQuestsRefreshing] = useState(false);
    const [questsError, setQuestsError] = useState<string | null>(null);
    const [attributePanelsCache, setAttributePanelsCache] = useState<Record<string, string>>({});
    const questsRef = useRef<QuestItem[]>([]);
    questsRef.current = quests;
    const questsAbortRef = useRef<AbortController | null>(null);
    const questsStreamingRef = useRef(false);
    const questsLastStartedAtRef = useRef<number | null>(null);
    const attrsAbortRef = useRef<AbortController | null>(null);
    const attrsStreamingRef = useRef(false);
    const attrsLastStartedAtRef = useRef<number | null>(null);
    const [isSaveOpen, setIsSaveOpen] = useState(false);
    const [defaultSaveMode, setDefaultSaveMode] = useState<'create' | 'overwrite' | undefined>(() => {
        const saveEntry = (location.state as { saveEntry?: string } | null)?.saveEntry;
        return saveEntry === 'load' ? undefined : 'create';
    });
    const [isLoadSaveOpen, setIsLoadSaveOpen] = useState(false);
    const [previewItem, setPreviewItem] = useState<SaveSummaryItem | null>(null);
    const [bootPending, setBootPending] = useState(() => {
        const fromState = (location.state as { bootPending?: boolean } | null)?.bootPending === true;
        if (fromState) return true;
        // 功能注释：StrictMode 可能先清掉 location.state，用 sessionStorage 扛住进局遮罩
        return readPlayBootEntryFlags(fileId).bootPending === true;
    });
    /** 功能注释：继续体验建会话失败时留在本页提示，可重试 */
    const [bootError, setBootError] = useState<string | null>(() => {
        const msg = (location.state as { bootError?: string } | null)?.bootError;
        if (typeof msg === "string" && msg.trim()) return msg.trim();
        const stored = readPlayBootEntryFlags(fileId).bootError;
        return typeof stored === "string" && stored.trim() ? stored.trim() : null;
    });
    const [bootRetryRestart] = useState(() => {
        if ((location.state as { bootRetryRestart?: boolean } | null)?.bootRetryRestart === true) {
            return true;
        }
        return readPlayBootEntryFlags(fileId).bootRetryRestart === true;
    });
    const [bootRetrying, setBootRetrying] = useState(false);
    /** 功能注释：首屏剧情/对白出过后闩上加载壳，避免后续推演再次盖住游玩区 */
    const [bootShellDone, setBootShellDone] = useState(false);
    /** 新开局：进页不拉 history，直接自动开始游戏 */
    const [bootNewStart] = useState(() => {
        if ((location.state as { bootNewStart?: boolean } | null)?.bootNewStart === true) {
            return true;
        }
        return readPlayBootEntryFlags(fileId).bootNewStart === true;
    });
    const [isDeleteConfirmOpen, setIsDeleteConfirmOpen] = useState(false);
    const [isRechargeModalOpen, setIsRechargeModalOpen] = useState(false);
    const [overwriteDraftConfirm, setOverwriteDraftConfirm] = useState<{
        title: string;
        description?: string;
    } | null>(null);
    /** 局内当前开场路线（系统面板可改；新开局静默写入首条） */
    const [openingRouteId, setOpeningRouteId] = useState('');
    const [systemWorldBookEntries, setSystemWorldBookEntries] = useState<GameStartWorldBookEntry[] | null>(null);
    const [systemWritingStyle, setSystemWritingStyle] = useState<GameStartWritingStyle | null>(null);
    const [systemPersonaBlocks, setSystemPersonaBlocks] = useState<GameStartPersonaBlocks | null>(null);
    /** 设置「最大回复」；默认 800，进局后可被 gameStartConfig 覆盖 */
    const [maxResponseChars, setMaxResponseChars] = useState(
      GAME_START_LIMITS.maxResponseChars.default,
    );
    const maxResponsePersistTimerRef = useRef<number | null>(null);
    const [sessionNpcEdits, setSessionNpcEdits] = useState<PlayerEditableNpc[]>([]);
    /** 新角色尚未保存时，后台头像先挂这里，保存后再合并 */
    const pendingNpcAvatarsRef = useRef<Record<string, NpcAvatarMergeInput>>({});
    /** A/B：未手改性别时跟创作台预设（默认 true=全开验收；play-ui 显式 false 才关） */
    const [npcGenderPreferPresetAb, setNpcGenderPreferPresetAb] = useState(true);
    /** 局内「我的档案」：改档后必须进父状态 + play-ui 回传，下一轮推演才稳定读到 */
    const [sessionPlayerProfile, setSessionPlayerProfile] = useState<SessionPlayerProfile | null>(null);
    /** 主角曾用名（含文档原名），用于改名后文案/人名牌/文本模式统一替换 */
    const [playerNameAliases, setPlayerNameAliases] = useState<string[]>([]);
    const autoStartInFlightRef = useRef(false);
    const playUiHydrateInFlightRef = useRef(false);
    const panelLlmTriedRef = useRef<PlayBottomPanelId | null>(null);

    // 使用统一的控制器 hook
    const controller = useGalgameController({
        bootNewStart,
        sessionPlayerAvatarUrl: sessionPlayerProfile?.avatarUrl || null,
        sessionPlayerName: sessionPlayerProfile?.name || null,
        sessionNpcEdits,
    });

    const openingRoutes = useMemo(
        () => buildPlayOpeningRoutes(controller.presetData?.world || null),
        [controller.presetData?.world],
    );
    const needsOpeningSchemePick = shouldShowOpeningSchemePicker(
        controller.presetData?.world?.openingSchemes as Parameters<typeof shouldShowOpeningSchemePicker>[0],
    );
    const [showOpeningSchemeWizard, setShowOpeningSchemeWizard] = useState(false);

    const persistGameStartConfig = useCallback(
        async (config: GameStartConfig) => {
            if (!sessionId || !user?.token) return;
            await sessionPlayerProfileApi.putGameStartConfig(user.token, sessionId, config);
        },
        [sessionId, user?.token],
    );

    /**
     * 功能注释：把开局包写入 session 并种子档案，再真正开始游戏。
     * 多开场方案选择页与静默开局共用。
     * 定位 personaBlocks 与人设独立，禁止把身份/立场/秘密拼进人设。
     */
    const commitGameStartAndBegin = useCallback(async (config: GameStartConfig) => {
        const presetPlayer = controller.presetData?.world?.player as
            | {
                name?: string;
                gender?: string;
                persona?: string;
                background?: string;
                description?: string;
              }
            | undefined;
        const docPersona = String(
            presetPlayer?.persona
            || presetPlayer?.background
            || presetPlayer?.description
            || '',
        ).trim();
        setOpeningRouteId(config.openingRouteId);
        const routePersona = resolveRoutePersona(
            openingRoutes.find((r) => r.id === config.openingRouteId),
        );
        const personaSeed =
            routePersona
            || (!isMultiChoicePersonaText(docPersona) ? docPersona : '');
        setSessionPlayerProfile((prev) => {
            if (prev?.name && !isPlaceholderPlayerName(prev.name)) {
                return {
                    ...prev,
                    persona: prev.persona || personaSeed || prev.persona,
                    gender: prev.gender || config.player.gender,
                };
            }
            const seededName = resolvePlayerDisplayName([
                config.player.name,
                presetPlayer?.name,
            ]);
            if (!seededName) return prev;
            return {
                name: seededName,
                gender: config.player.gender,
                persona: prev?.persona || personaSeed || '',
                customAttributes: prev?.customAttributes || {},
                importedCardId: prev?.importedCardId ?? null,
            };
        });
        if (presetPlayer?.name) {
            setPlayerNameAliases((prev) => {
                const n = String(presetPlayer.name || '').trim();
                return n && !prev.includes(n) ? [...prev, n] : prev;
            });
        }
        try {
            await persistGameStartConfig(config);
        } catch (err) {
            console.warn('[Galgame] putGameStartConfig failed', err);
        }
        setShowOpeningSchemeWizard(false);
        await controller.handleStartGame();
    }, [
        controller.presetData?.world?.player,
        controller.handleStartGame,
        openingRoutes,
        persistGameStartConfig,
    ]);

    /** 新开局：会话级 inflight，挡住 StrictMode 双发 game-start-config + stream */
    useEffect(() => {
        if (controller.isReplay) return;
        if (!controller.shouldAutoStartGame) return;
        if (!sessionId || !controller.presetData) return;
        if (autoStartInFlightRef.current) return;

        // 功能注释：多开场方案且尚未选定路线时，任意自动开局（含普通「开始游戏」）都先出选择页；单套仍静默进入
        // 注意：勿再绑 bootNewStart——详情页首次开局只带 bootPending，不会设 bootNewStart
        if (needsOpeningSchemePick && !openingRouteId) {
            controller.acknowledgeAutoStartGame();
            setShowOpeningSchemeWizard(true);
            return;
        }

        autoStartInFlightRef.current = true;
        controller.acknowledgeAutoStartGame();

        void runSessionAutoStartOnce(sessionId, async () => {
            const presetPlayer = controller.presetData?.world?.player as
                | {
                    name?: string;
                    gender?: string;
                    persona?: string;
                    background?: string;
                    description?: string;
                    defaultPersonaBlocks?: GameStartPersonaBlocks;
                    secret?: string;
                  }
                | undefined;
            const docPersona = String(
                presetPlayer?.persona
                || presetPlayer?.background
                || presetPlayer?.description
                || '',
            ).trim();
            const built = buildSilentDefaultGameStartConfig({
                playerName: presetPlayer?.name,
                gender: presetPlayer?.gender,
                routes: openingRoutes,
                documentPersona: docPersona,
                defaultPersonaBlocks: presetPlayer?.defaultPersonaBlocks
                    || (presetPlayer?.secret
                        ? { secret: String(presetPlayer.secret) }
                        : null),
            });
            if (built.ok && built.data) {
                await commitGameStartAndBegin(built.data);
            } else {
                await controller.handleStartGame();
            }
        }).finally(() => {
            autoStartInFlightRef.current = false;
        });
    }, [
        controller.isReplay,
        controller.shouldAutoStartGame,
        controller.presetData,
        controller.acknowledgeAutoStartGame,
        controller.handleStartGame,
        sessionId,
        openingRoutes,
        persistGameStartConfig,
        needsOpeningSchemePick,
        openingRouteId,
        commitGameStartAndBegin,
    ]);

    const handlePersistSystemConfig = useCallback(
        async (patch: SystemsConfigPatch) => {
            const routeId = patch.openingRouteId || openingRouteId || openingRoutes[0]?.id || '';
            const resolved = resolveOpeningRouteSelection(openingRoutes, routeId);
            if (!resolved.ok || !resolved.openingRouteId) {
                toast.error(resolved.message || '故事线无效');
                throw new Error(resolved.message || '故事线无效');
            }
            const presetPlayer = controller.presetData?.world?.player as
                | { name?: string; gender?: string }
                | undefined;
            const selectedRoute = openingRoutes.find((r) => r.id === resolved.openingRouteId);
            const routePersona = resolveRoutePersona(selectedRoute);
            // 功能注释：系统配置保存优先保留局内「我的档案」姓名/性别，避免用文档主角覆盖
            const checked = validateGameStartConfig({
                player: {
                    name: resolvePlayerDisplayName(
                        [sessionPlayerProfile?.name, presetPlayer?.name],
                    ) || GAME_START_UE_COPY.fallbackPlayerName,
                    gender: normalizeGameStartGender(
                        sessionPlayerProfile?.gender || presetPlayer?.gender,
                    ),
                    personaBlocks: patch.personaBlocks
                      ?? systemPersonaBlocks
                      ?? undefined,
                    attributes: sessionPlayerProfile?.customAttributes,
                },
                worldBookEntries: patch.worldBookEntries,
                writingStyle: patch.writingStyle,
                maxResponseChars,
                openingRouteId: resolved.openingRouteId,
                openingMonologue: patch.openingMonologue ?? resolved.openingMonologue,
                openingPlot: patch.openingPlot ?? resolved.openingPlot,
                retainedStorylineIds: patch.retainedStorylineIds ?? resolved.retainedStorylineIds,
            });
            if (!checked.ok) {
                toast.error(checked.message || '系统配置无效');
                throw new Error(checked.message || '系统配置无效');
            }
            await persistGameStartConfig(checked.data);
            setOpeningRouteId(checked.data.openingRouteId);
            setSystemWorldBookEntries(checked.data.worldBookEntries || []);
            setSystemWritingStyle(checked.data.writingStyle || null);
            setSystemPersonaBlocks(checked.data.player.personaBlocks || null);
            if (checked.data.maxResponseChars != null) {
                setMaxResponseChars(checked.data.maxResponseChars);
            }
            // 换路线后写入确定性人设
            if (routePersona) {
                setSessionPlayerProfile((prev) => {
                    if (!prev) {
                        return {
                            name: checked.data.player.name,
                            gender: checked.data.player.gender,
                            persona: routePersona,
                            customAttributes: {},
                        };
                    }
                    return { ...prev, persona: routePersona };
                });
            }
        },
        [
            openingRouteId,
            openingRoutes,
            controller.presetData?.world?.player,
            sessionPlayerProfile,
            persistGameStartConfig,
            systemPersonaBlocks,
            maxResponseChars,
        ],
    );

    /**
     * 功能注释：把最大回复立即写入 session（取消防抖），下一回合 narrative 即用新上限。
     * @param overrideChars 拖条当帧值；不传则用当前 state（供「完成」按钮）
     */
    const flushMaxResponseCharsPersist = useCallback(async (overrideChars?: number) => {
        if (controller.isReplay) return;
        if (maxResponsePersistTimerRef.current != null) {
            window.clearTimeout(maxResponsePersistTimerRef.current);
            maxResponsePersistTimerRef.current = null;
        }
        const clamped = clampMaxResponseChars(
            overrideChars != null ? overrideChars : maxResponseChars,
        );
        if (clamped == null) return;
        const routeId = openingRouteId || openingRoutes[0]?.id || '';
        const resolved = resolveOpeningRouteSelection(openingRoutes, routeId);
        if (!resolved.ok || !resolved.openingRouteId) return;
        const presetPlayer = controller.presetData?.world?.player as
            | { name?: string; gender?: string }
            | undefined;
        const checked = validateGameStartConfig({
            player: {
                name: resolvePlayerDisplayName(
                    [sessionPlayerProfile?.name, presetPlayer?.name],
                ) || GAME_START_UE_COPY.fallbackPlayerName,
                gender: normalizeGameStartGender(
                    sessionPlayerProfile?.gender || presetPlayer?.gender,
                ),
                personaBlocks: systemPersonaBlocks ?? undefined,
                attributes: sessionPlayerProfile?.customAttributes,
            },
            worldBookEntries: systemWorldBookEntries ?? undefined,
            writingStyle: systemWritingStyle ?? undefined,
            maxResponseChars: clamped,
            openingRouteId: resolved.openingRouteId,
            openingMonologue: resolved.openingMonologue,
            openingPlot: resolved.openingPlot,
            retainedStorylineIds: resolved.retainedStorylineIds,
        });
        if (!checked.ok) return;
        try {
            await persistGameStartConfig(checked.data);
        } catch (err) {
            console.warn('[Galgame] putGameStartConfig maxResponse flush failed', err);
        }
    }, [
        controller.isReplay,
        controller.presetData?.world?.player,
        maxResponseChars,
        openingRouteId,
        openingRoutes,
        persistGameStartConfig,
        sessionPlayerProfile,
        systemPersonaBlocks,
        systemWorldBookEntries,
        systemWritingStyle,
    ]);

    /**
     * 功能注释：设置里拖「最大回复」时本地立即生效，防抖写入 gameStartConfig，
     * 避免滑条拖动时打爆 PUT；点「完成」时走 flush 立即落盘。
     */
    const handleMaxResponseCharsChange = useCallback(
        (chars: number) => {
            const clamped = clampMaxResponseChars(chars);
            if (clamped == null) return;
            setMaxResponseChars(clamped);
            if (controller.isReplay) return;
            if (maxResponsePersistTimerRef.current != null) {
                window.clearTimeout(maxResponsePersistTimerRef.current);
            }
            maxResponsePersistTimerRef.current = window.setTimeout(() => {
                maxResponsePersistTimerRef.current = null;
                void flushMaxResponseCharsPersist(clamped);
            }, 400);
        },
        [controller.isReplay, flushMaxResponseCharsPersist],
    );

    /** 功能注释：完成设置——立即落盘后关弹窗；不离开当前局。 */
    const handleConfirmSettings = useCallback(async () => {
        await flushMaxResponseCharsPersist();
    }, [flushMaxResponseCharsPersist]);

    useEffect(() => {
        return () => {
            if (maxResponsePersistTimerRef.current != null) {
                window.clearTimeout(maxResponsePersistTimerRef.current);
            }
        };
    }, []);

    // 自动追踪游戏时长（监听页面可见性变化和页面卸载）
    useGameDurationTracking(!controller.isReplay ? (fileId || undefined) : undefined);

    useEffect(() => {
        setIsReplayControlsOpen(false);
    }, [controller.isReplay, location.key]);

    // 根据进入来源初始化默认保存模式：
    // 读取存档进入 -> 让用户选择新建/覆盖；其余入口 -> 直接新建。
    useEffect(() => {
        const saveEntry = (location.state as { saveEntry?: string } | null)?.saveEntry;
        setDefaultSaveMode(saveEntry === 'load' ? undefined : 'create');
    }, [location.key, location.state]);

    // 功能注释：进局旗标写入 sessionStorage，并推迟清 location.state 到首屏/失败后，避免 StrictMode 丢遮罩
    useEffect(() => {
        const state = location.state as {
            bootPending?: boolean;
            bootNewStart?: boolean;
            bootError?: string;
            bootRetryRestart?: boolean;
            saveEntry?: string;
        } | null;
        if (state?.bootPending || state?.bootNewStart || state?.bootError) {
            writePlayBootEntryFlags(fileId, {
                bootPending: state.bootPending === true || bootPending,
                bootNewStart: state.bootNewStart === true || bootNewStart,
                bootError: typeof state.bootError === 'string' ? state.bootError : bootError,
                bootRetryRestart: state.bootRetryRestart === true || bootRetryRestart,
            });
        }
        if (!bootShellDone && !bootError) return;
        if (state?.bootPending || state?.bootNewStart || state?.bootError) {
            navigate(location.pathname, {
                replace: true,
                state: state.saveEntry ? { saveEntry: state.saveEntry } : {},
            });
        }
        if (bootShellDone || bootError) {
            clearPlayBootEntryFlags(fileId);
        }
    }, [
        location.pathname,
        location.state,
        navigate,
        fileId,
        bootPending,
        bootNewStart,
        bootError,
        bootRetryRestart,
        bootShellDone,
    ]);

    useEffect(() => {
        if (!bootPending || bootError) return;
        // 功能注释：有 bootPending 须等首屏剧情/对白；禁止仅凭 sessionId 收起导致顶栏已出、剧情空白
        const keep = shouldKeepPlayBootPending({
            bootPending,
            bootError,
            bootNewStart,
            hasSessionId: Boolean(sessionId),
            hasFirstContent: Boolean(
                controller.stepHandlers.currentStep || controller.currentMessage,
            ),
            historyBootstrapped: controller.historyBootstrapped,
            historyLoading: controller.historyLoading,
            isStartingGame: controller.isStartingGame,
            waitingForData: controller.stepHandlers.isWaitingForData,
            historyLength: Array.isArray(controller.history) ? controller.history.length : 0,
        });
        if (!keep) setBootPending(false);
    }, [
        bootPending,
        bootError,
        bootNewStart,
        sessionId,
        controller.historyBootstrapped,
        controller.historyLoading,
        controller.history,
        controller.isStartingGame,
        controller.stepHandlers.isWaitingForData,
        controller.stepHandlers.currentStep,
        controller.currentMessage,
    ]);

    const retryBootSession = useCallback(async () => {
        if (!fileId || bootRetrying) return;
        setBootRetrying(true);
        setBootError(null);
        setBootPending(true);
        try {
            const resp = await createGalgameSessionApi.createGalgamePlaySession({
                fileId,
                source: 'game_detail',
                restart: bootRetryRestart,
            });
            if (resp.data?.success) {
                const nextSessionId = resp.data.data?.session?.session_id;
                if (nextSessionId) {
                    useGameStore.getState().setSessionId(nextSessionId);
                    return;
                }
            }
            setBootError(resp.data?.message || t('common.fullPageLoading.loadPlayProgressFailed'));
            setBootPending(false);
        } catch {
            setBootError(t('common.fullPageLoading.loadPlayProgressFailed'));
            setBootPending(false);
        } finally {
            setBootRetrying(false);
        }
    }, [fileId, bootRetrying, bootRetryRestart, t]);

    const hasFirstPlayContent = Boolean(
        controller.stepHandlers.currentStep || controller.currentMessage,
    );
    useEffect(() => {
        if (hasFirstPlayContent) setBootShellDone(true);
    }, [hasFirstPlayContent]);

    // 功能注释：首屏未到一律封面遮罩（不依赖 bootPending，防 StrictMode/异步建 session 露出空白顶栏）
    const showBootOverlay = shouldShowPlayBootOverlay({
        isReplay: controller.isReplay,
        bootError,
        bootShellDone,
        hasFirstContent: hasFirstPlayContent,
        openingWizardOpen: showOpeningSchemeWizard,
    });

    // 功能注释：局内主舞台恒为竖版手机框（mainContent 414×896），桌面测玩时 window 仍是横屏；
    // 若按 window 取图会误用横版封面再被 object-fit 裁切。进局遮罩一律优先竖屏封面图。
    const bootCoverSrc = useMemo(() => {
        const path = resolvePlayBootCoverUrl(gameDetail, {
            preferPortrait: true,
        });
        return path ? getImageUrl(path) : '';
    }, [gameDetail]);

    const bootProgress = useMemo(
        () => resolvePlayBootProgress({
            failed: Boolean(bootError),
            hasFirstContent: hasFirstPlayContent,
            hasSessionId: Boolean(sessionId),
            documentLoading: controller.isLoading,
            historyLoading: controller.historyLoading,
            historyBootstrapped: controller.historyBootstrapped,
            isStartingGame: controller.isStartingGame,
            waitingForData: controller.stepHandlers.isWaitingForData,
            bootNewStart,
        }),
        [
            bootError,
            hasFirstPlayContent,
            sessionId,
            controller.isLoading,
            controller.historyLoading,
            controller.historyBootstrapped,
            controller.isStartingGame,
            controller.stepHandlers.isWaitingForData,
            bootNewStart,
        ],
    );

    // 处理历史按钮点击（切换显示/隐藏）
    const handleHistoryClick = () => {
        logVisualButtonClick('history');
        if (controller.showGalgameHistory) {
            controller.setShowGalgameHistory(false);
        } else {
            controller.refreshHistory();
            controller.setShowGalgameHistory(true);
        }
    };

    // 处理文本模式切换
    const handleTextModeToggle = () => {
        logVisualButtonClick('text');
        // 如果历史弹窗打开，先关闭它
        if (controller.showGalgameHistory) {
            controller.setShowGalgameHistory(false);
        }
        const newTextMode = !controller.isTextMode;
        controller.setIsTextMode(newTextMode);
    };

    const openPlayPanel = useCallback((id: PlayBottomPanelId) => {
        setIsPlayMenuOpen(false);
        setIsSettingsOpen(false);
        setActivePlayPanel((prev) => togglePlayBottomPanel(prev, id));
    }, []);

    useEffect(() => {
        if (!isPlayMenuOpen) return;
        const onPointerDown = (event: PointerEvent) => {
            const root = playMenuRef.current;
            if (root && !root.contains(event.target as Node)) {
                setIsPlayMenuOpen(false);
            }
        };
        const onKeyDown = (event: KeyboardEvent) => {
            if (event.key === 'Escape') setIsPlayMenuOpen(false);
        };
        document.addEventListener('pointerdown', onPointerDown);
        document.addEventListener('keydown', onKeyDown);
        return () => {
            document.removeEventListener('pointerdown', onPointerDown);
            document.removeEventListener('keydown', onKeyDown);
        };
    }, [isPlayMenuOpen]);

    useEffect(() => {
        if (controller.showGalgameHistory) setIsPlayMenuOpen(false);
    }, [controller.showGalgameHistory]);

    const npcsList = useMemo(
        () => (controller.presetData?.npcs?.npcs || []) as NpcProfileLike[],
        [controller.presetData]
    );

    const npcNameMap = useMemo(
        () => buildNpcNameReplacementMap(sessionNpcEdits, npcsList),
        [sessionNpcEdits, npcsList],
    );

    const attributeNpcNames = useMemo(() => {
        const names = [
            ...sessionNpcEdits.map((n) => n?.name),
            ...sessionNpcEdits.map((n) => (n as { originalName?: string })?.originalName),
            ...npcsList.map((n) => (n as { name?: string })?.name),
        ];
        return [...new Set(names.map((n) => String(n || '').trim()).filter(Boolean))];
    }, [sessionNpcEdits, npcsList]);

    const playerNameMap = useMemo(() => {
        const docName = String(
            (controller.presetData?.world?.player as { name?: string } | undefined)?.name || '',
        ).trim();
        const current = String(sessionPlayerProfile?.name || '').trim();
        return buildPlayerNameReplacementMap({
            currentName: current,
            aliases: [docName, ...playerNameAliases],
        });
    }, [controller.presetData?.world?.player, sessionPlayerProfile?.name, playerNameAliases]);

    const displayNameMap = useMemo(
        () => [...npcNameMap, ...playerNameMap],
        [npcNameMap, playerNameMap],
    );

    const displayNameCollapseList = useMemo(
        () => [
            sessionPlayerProfile?.name,
            ...sessionNpcEdits.map((n) => n?.name),
            ...npcsList.map((n) => (n as { name?: string })?.name),
        ],
        [sessionPlayerProfile?.name, sessionNpcEdits, npcsList],
    );

    const textModeDisplaySteps = useMemo(
        () => applyNameMapToSteps(
            controller.convertStepsToTextModalFormat(controller.allStepsForTextModal),
            displayNameMap,
            displayNameCollapseList,
        ),
        [
            controller.convertStepsToTextModalFormat,
            controller.allStepsForTextModal,
            displayNameMap,
            displayNameCollapseList,
        ],
    );

    const normalModeMessage = useMemo((): Message | null => {
        const msg = controller.currentMessage;
        if (!msg) return null;
        const sessionName = String(sessionPlayerProfile?.name || '').trim();
        const map = displayNameMap;
        const rewrite = (value: string) => applyDisplayNameRewrites(value, map, displayNameCollapseList);
        const options: Message['options'] = Array.isArray(msg.options)
            ? ensureMinPlayChoiceOptions(msg.options.map((opt) => {
                const mapped: { id: number; text: string; isMain?: boolean } = {
                    id: Number(opt.id),
                    text: typeof opt.text === 'string'
                        ? rewrite(opt.text)
                        : String(opt.text ?? ''),
                };
                if (typeof opt.isMain === 'boolean') mapped.isMain = opt.isMain;
                return mapped;
            }), {
                sceneName: controller.currentScene?.name || '',
                npcNames: (controller.presetData?.npcs?.npcs || [])
                    .map((n) => n?.name)
                    .filter(Boolean)
                    .slice(0, 3),
                playerName: sessionName
                    || String(controller.presetData?.world?.player?.name || '').trim()
                    || '你',
            })
            : undefined;
        // 主角台词人名牌：局内档案名优先（改名后立即生效）
        const isPlayerBubble = msg.characterPosition === 'right';
        const rewrittenCharName = typeof msg.characterName === 'string'
            ? rewrite(msg.characterName)
            : msg.characterName;
        // 主角立绘：局内生成头像优先替换文档原图（与人名牌同步即时生效）
        const sessionPortraitPath = resolveSessionPlayerPortraitPath(
            sessionPlayerProfile,
            controller.presetData?.world?.player,
        );
        const sessionPortraitUrl = isPlayerBubble && sessionPortraitPath
            ? (withCacheBust(getImageUrl(sessionPortraitPath)) || undefined)
            : undefined;
        const importedCardPortrait = isPlayerBubble
            && isImportedCardPortraitUrl(sessionPlayerProfile?.avatarUrl);
        const dialogueSpeakerName = rewrittenCharName || msg.characterName;
        // 功能注释：缩放/局内立绘覆盖也走 id+姓名纠偏，禁止 .find 先命中错 id 就停
        const resolvedNpcDoc = !isPlayerBubble
            ? resolvePlayNpcDoc(controller.presetData?.npcs?.npcs || [], {
                npcId: msg.npcId,
                speakerName: dialogueSpeakerName,
                sessionEdits: sessionNpcEdits,
            })
            : null;
        const npcSessionAvatarPath = !isPlayerBubble
            ? pickSessionNpcAvatarUrl(sessionNpcEdits, {
                npcId: resolvedNpcDoc?.speakerId || msg.npcId,
                speakerName: dialogueSpeakerName,
            })
            : '';
        const sessionNpcPortraitUrl = npcSessionAvatarPath
            ? (withCacheBust(getImageUrl(npcSessionAvatarPath)) || undefined)
            : undefined;
        const npcDoc = resolvedNpcDoc?.npc || undefined;
        // 功能注释：必须用创作台文档缩放，禁止用 msg.portraitScale（可能已是导入 0.8 的解析结果）
        const portraitScale = isPlayerBubble
            ? resolvePlayPortraitScale({
                sessionAvatarUrl: sessionPlayerProfile?.avatarUrl,
                documentPortraitScale: controller.presetData?.world?.player?.portraitScale,
            })
            : resolvePlayPortraitScale({
                sessionAvatarUrl: npcSessionAvatarPath,
                documentPortraitScale: npcDoc?.portraitScale ?? msg.portraitScale,
            });
        const npcImportedCardPortrait = Boolean(
            npcSessionAvatarPath && isImportedCardPortraitUrl(npcSessionAvatarPath),
        );
        return {
            id: msg.id,
            type: msg.type,
            message: typeof msg.message === 'string'
                ? rewrite(msg.message)
                : msg.message,
            characterName: isPlayerBubble && sessionName
                ? sessionName
                : rewrittenCharName,
            characterImage: isPlayerBubble
                ? (sessionPortraitUrl || msg.characterImage)
                : (sessionNpcPortraitUrl || msg.characterImage),
            characterPosition: msg.characterPosition,
            portraitScale,
            portraitOffsetX: (importedCardPortrait || npcImportedCardPortrait) ? undefined : msg.portraitOffsetX,
            portraitOffsetY: (importedCardPortrait || npcImportedCardPortrait) ? undefined : msg.portraitOffsetY,
            options,
        };
    }, [
        controller.currentMessage,
        controller.currentScene?.name,
        controller.presetData?.npcs?.npcs,
        controller.presetData?.world?.player,
        displayNameMap,
        displayNameCollapseList,
        sessionPlayerProfile,
        sessionNpcEdits,
    ]);

    const normalModeDisplayText = useMemo(() => {
        const text = controller.finalDisplayText;
        if (!text) return text;
        return applyDisplayNameRewrites(String(text), displayNameMap, displayNameCollapseList);
    }, [controller.finalDisplayText, displayNameMap, displayNameCollapseList]);

    // 功能注释：无对白/选项时收起底栏；纯等待走场景居中「剧情展开中」，有 live step 时仍展开底栏
    const collapsePlayPanel = useMemo(() => {
        const msg = normalModeMessage;
        return shouldCollapsePlayPanel({
            isTextMode: controller.isTextMode,
            showHistory: controller.showGalgameHistory,
            waiting: controller.stepHandlers.isWaitingForData
                || controller.stepHandlers.isCompressingContext,
            loading: controller.stepHandlers.loading,
            messageType: msg?.type ?? null,
            messageText: msg?.message ?? null,
            hasLiveStep: Boolean(controller.stepHandlers.currentStep),
            allowCollapseForSceneLoading: true,
        });
    }, [
        controller.isTextMode,
        controller.showGalgameHistory,
        controller.stepHandlers.isWaitingForData,
        controller.stepHandlers.isCompressingContext,
        controller.stepHandlers.loading,
        controller.stepHandlers.currentStep,
        normalModeMessage,
    ]);

    // 功能注释：场景正中「剧情展开中」——圆环在左、文案在右；有正文/选项时不盖
    const showSceneStoryLoading = useMemo(() => {
        if (controller.isTextMode || controller.showGalgameHistory) return false;
        const waiting = controller.stepHandlers.isWaitingForData
            || controller.stepHandlers.isCompressingContext;
        if (!waiting) return false;
        if (controller.stepHandlers.currentStep) return false;
        return collapsePlayPanel;
    }, [
        collapsePlayPanel,
        controller.isTextMode,
        controller.showGalgameHistory,
        controller.stepHandlers.isWaitingForData,
        controller.stepHandlers.isCompressingContext,
        controller.stepHandlers.currentStep,
    ]);

    // 功能注释：选项步使用更高底栏，避免多行选项被固定矮高度裁切后看起来被「自定义输入」挡住
    const expandChoicePlayPanel = useMemo(() => {
        if (controller.isTextMode || controller.showGalgameHistory || collapsePlayPanel) return false;
        const msg = normalModeMessage;
        const waiting = controller.stepHandlers.isWaitingForData
            || controller.stepHandlers.isCompressingContext;
        return Boolean(
            msg
            && msg.type === 'choice'
            && !waiting
            && !controller.stepHandlers.loading,
        );
    }, [
        collapsePlayPanel,
        controller.isTextMode,
        controller.showGalgameHistory,
        controller.stepHandlers.isWaitingForData,
        controller.stepHandlers.isCompressingContext,
        controller.stepHandlers.loading,
        normalModeMessage,
    ]);

    const handleSessionPlayerProfileChange = useCallback((next: SessionPlayerProfile | null) => {
        setSessionPlayerProfile((prev) => {
            const merged = mergeIncomingSessionPlayerProfile(next, prev);
            const oldName = String(prev?.name || '').trim();
            const newName = String(merged?.name || '').trim();
            if (oldName && newName && oldName !== newName) {
                setPlayerNameAliases((aliases) => (
                    aliases.includes(oldName) ? aliases : [...aliases, oldName]
                ));
            }
            return merged;
        });
    }, []);

    // 功能注释：主角头像后台生成完成后写回本局档案（面板已关也能收到）
    useEffect(() => {
        if (!sessionId) return undefined;
        return subscribePlayerAvatarGenComplete((sid, result) => {
            if (sid !== sessionId) return;
            setSessionPlayerProfile((prev) => mergePlayerAvatarIntoProfile(prev, result));
            const balancePatch = resolveSessionProfileBalancePatch(result.billing);
            if (balancePatch) {
                useAuthStore.getState().updateUser(balancePatch);
            } else if (typeof result.remainingPoints === 'number') {
                useAuthStore.getState().updateUser({ points: result.remainingPoints });
            }
            toast.success(
                `头像已生成并保存（-${formatSessionProfileCharge(
                    result.billing || sessionAvatarBillingPreview,
                )}）`,
            );
        });
    }, [location.search, sessionAvatarPrice, sessionId]);

    // 功能注释：角色头像后台生成完成后写回列表；未保存的新角色先挂 pending
    useEffect(() => {
        if (!sessionId) return undefined;
        return subscribeNpcAvatarGenComplete((sid, result) => {
            if (sid !== sessionId) return;
            setSessionNpcEdits((prev) => {
                const merged = mergeNpcAvatarIntoProfiles(prev, result);
                const found = merged.some((p) => String(p?.id || '') === result.npcId);
                if (!found) pendingNpcAvatarsRef.current[result.npcId] = result;
                else delete pendingNpcAvatarsRef.current[result.npcId];
                return merged;
            });
            const balancePatch = resolveSessionProfileBalancePatch(result.billing);
            if (balancePatch) {
                useAuthStore.getState().updateUser(balancePatch);
            } else if (typeof result.remainingPoints === 'number') {
                useAuthStore.getState().updateUser({ points: result.remainingPoints });
            }
            toast.success(
                `角色头像已生成（-${formatSessionProfileCharge(
                    result.billing || sessionAvatarBillingPreview,
                )}）`,
            );
        });
    }, [location.search, sessionAvatarPrice, sessionId]);

    const applyPendingNpcAvatars = useCallback((profiles: PlayerEditableNpc[]) => {
        let next = profiles;
        const pending = pendingNpcAvatarsRef.current;
        for (const id of Object.keys(pending)) {
            const merged = mergeNpcAvatarIntoProfiles(next, pending[id]);
            if (merged !== next) {
                delete pending[id];
                next = merged;
            }
        }
        return next;
    }, []);

    const playerProfile = useMemo((): PlayerProfileLike | null => {
        const raw = controller.presetData?.world?.player;
        if (!raw || typeof raw !== 'object') return null;
        const images =
            typeof raw.images === 'string' && raw.images.trim()
                ? { base: raw.images.trim() }
                : (raw.images as unknown as PlayerProfileLike['images']);
        return {
            name: String(raw.name || '').trim(),
            job: String((raw as { job?: string }).job || (raw as { race?: string }).race || '').trim(),
            description: String(
                (raw as { description?: string }).description
                || raw.background
                || raw.appearance
                || ''
            ).trim(),
            personality: String(raw.personality || '').trim(),
            images,
        };
    }, [controller.presetData]);

    const morePromptForms = useMemo(
        () => (controller.presetData?.world as { morePromptForms?: unknown } | undefined)?.morePromptForms,
        [controller.presetData]
    );

    const trackedQuest = useMemo(() => getTrackedQuest(quests), [quests]);
    const questTrackerText = useMemo(() => getQuestTrackerLabel(trackedQuest), [trackedQuest]);
    const { displayed: questTrackerDisplayed, isTyping: isQuestTrackerTyping } =
        useQuestTrackerTypewriter(questTrackerText);

    // 地点切换时用 CSS steps 打字机重播；同名不 remount 则不会重动画
    const locationName = String(controller.currentScene?.name || '').trim();
    const locationTypewriterVars = useMemo(
        () => buildLocationNameTypewriterVars(locationName),
        [locationName]
    );

    const hydratePlayUiFromServer = useCallback(async () => {
        if (!sessionId || controller.isReplay) return;
        try {
            const data = await fetchPlayUiState(sessionId);
            setEncounteredIds(mergeEncounteredIds(data.encounteredCharacterIds));
            setQuests(normalizeQuests(data.quests));
            if (data.attributePanels && Object.keys(data.attributePanels).length > 0) {
                setAttributePanelsCache(normalizeAttributePanels(data.attributePanels, {
                    npcNames: [
                        ...(Array.isArray(data.playerEditableNpcs)
                            ? data.playerEditableNpcs.map((n) =>
                                (n && typeof n === 'object' && 'name' in n
                                  ? String((n as { name?: string }).name || '')
                                  : ''))
                            : []),
                        ...npcsList.map((n) => String((n as { name?: string })?.name || '')),
                    ],
                }));
            }
            if (Array.isArray(data.playerEditableNpcs)) {
                setSessionNpcEdits((prev) => mergeIncomingNpcProfiles(
                    data.playerEditableNpcs as PlayerEditableNpc[],
                    prev,
                ));
            }
            if (typeof data.ab?.npcGenderPreferPreset === 'boolean') {
                setNpcGenderPreferPresetAb(!!data.ab.npcGenderPreferPreset);
            }
            if (data.sessionPlayerProfile && typeof data.sessionPlayerProfile === 'object') {
                const incoming = data.sessionPlayerProfile as SessionPlayerProfile;
                const docName = resolvePlayerDisplayName([
                    (controller.presetData?.world?.player as { name?: string } | undefined)?.name,
                ]);
                const fixed =
                    isPlaceholderPlayerName(incoming.name) && docName
                        ? { ...incoming, name: docName }
                        : incoming;
                // 本地已有有效自设名时保留姓名，但补齐空人设/空性别；占位名允许整表替换
                // 立绘按时间戳取新，禁止 play-ui 旧快照把刚生成的头像冲掉
                setSessionPlayerProfile((prev) => {
                    if (prev?.name && !isPlaceholderPlayerName(prev.name)) {
                        const mergedPersona =
                            String(prev.persona || '').trim()
                            || (!isMultiChoicePersonaText(fixed.persona) ? String(fixed.persona || '').trim() : '')
                            || prev.persona
                            || '';
                        const picked = mergeIncomingSessionPlayerProfile(fixed, prev);
                        return {
                            ...prev,
                            ...(picked || {}),
                            name: prev.name,
                            persona: mergedPersona,
                            gender: prev.gender || fixed.gender || prev.gender,
                        };
                    }
                    const persona = !isMultiChoicePersonaText(fixed.persona)
                        ? fixed.persona
                        : '';
                    return mergeIncomingSessionPlayerProfile(
                        { ...fixed, persona: persona || fixed.persona || '' },
                        prev,
                    );
                });
                if (docName) {
                    setPlayerNameAliases((prev) => (prev.includes(docName) ? prev : [...prev, docName]));
                }
            }
            const gsc = data.gameStartConfig;
            if (gsc && typeof gsc === 'object') {
                if (typeof gsc.openingRouteId === 'string' && gsc.openingRouteId) {
                    setOpeningRouteId(gsc.openingRouteId);
                }
                if (Array.isArray(gsc.worldBookEntries)) {
                    setSystemWorldBookEntries(gsc.worldBookEntries as GameStartWorldBookEntry[]);
                }
                if (gsc.writingStyle && typeof gsc.writingStyle === 'object') {
                    setSystemWritingStyle(gsc.writingStyle as GameStartWritingStyle);
                }
                const clampedMax = clampMaxResponseChars(
                    (gsc as { maxResponseChars?: unknown }).maxResponseChars,
                );
                if (clampedMax != null) {
                    setMaxResponseChars(clampedMax);
                }
                const player = gsc.player as { personaBlocks?: GameStartPersonaBlocks } | undefined;
                if (player?.personaBlocks) {
                    setSystemPersonaBlocks(player.personaBlocks);
                }
            }
        } catch {
            /* 旧局无字段时忽略 */
        }
    }, [sessionId, controller.isReplay, controller.presetData?.world?.player, npcsList]);

    /** 文档主角名就绪后，纠正本地仍是占位名的档案 */
    useEffect(() => {
        const docPlayer = controller.presetData?.world?.player as
            | { name?: string; gender?: string }
            | undefined;
        const docName = resolvePlayerDisplayName([docPlayer?.name]);
        if (!docName) return;
        setSessionPlayerProfile((prev) => {
            if (!prev || !isPlaceholderPlayerName(prev.name)) return prev;
            return {
                ...prev,
                name: docName,
                gender: normalizeGameStartGender(prev.gender || docPlayer?.gender),
            };
        });
    }, [controller.presetData?.world?.player]);

    /** 单侧：仅首屏可交互时拉一次 play-ui（不与面板打开叠加） */
    const firstScreenInteractive = Boolean(
        controller.gameStarted
        && !controller.isStartingGame
        && !controller.isReplay
        && !controller.showStoryIntro
        && (controller.currentMessage || controller.stepHandlers?.currentStep),
    );

    useEffect(() => {
        if (!sessionId || controller.isReplay) return;
        if (!firstScreenInteractive) return;
        if (playUiHydrateInFlightRef.current) return;
        playUiHydrateInFlightRef.current = true;
        void ensurePlayUiHydratedOnce(sessionId, hydratePlayUiFromServer).finally(() => {
            playUiHydrateInFlightRef.current = false;
        });
    }, [sessionId, controller.isReplay, firstScreenInteractive, hydratePlayUiFromServer]);

    useEffect(() => {
        if (!sessionId) return;
        return () => {
            resetPlayUiHydrationGate(sessionId);
        };
    }, [sessionId]);

    // 本局 step 变化时本地累计出场（含主角 / 姓名回退；与后端 merge 互补）
    useEffect(() => {
        if (controller.isReplay || !controller.gameStarted) return;
        const steps = Array.isArray(controller.allStepsForTextModal)
            ? controller.allStepsForTextModal
            : [];
        const scenes = controller.presetData?.scenes?.scenes || [];
        setEncounteredIds((prev) =>
            resolveEncounteredCharacterIds(steps, scenes, npcsList, playerProfile, prev)
        );
    }, [
        controller.isReplay,
        controller.gameStarted,
        controller.allStepsForTextModal,
        controller.presetData,
        npcsList,
        playerProfile,
    ]);

    const narrativeBusy = isNarrativeGenerationBusy({
        streamLoading: controller.stepHandlers?.loading,
        isCompressingContext: controller.stepHandlers?.isCompressingContext,
    });

    // 功能注释：主线叙事一占用 epone，立刻取消属性/任务旁路 LLM，避免与 stream 三路并发拖慢首包
    useEffect(() => {
        if (!narrativeBusy) return;
        attrsAbortRef.current?.abort();
        questsAbortRef.current?.abort();
    }, [narrativeBusy]);

    const refreshAttributePanels = useCallback(async () => {
        if (!sessionId || controller.isReplay) return;
        if (
            shouldSkipAttributeAutoRefresh({
                isStreaming: attrsStreamingRef.current,
                lastStartedAt: attrsLastStartedAtRef.current,
                now: Date.now(),
                narrativeBusy: isNarrativeGenerationBusy({
                    streamLoading: controller.stepHandlers?.loading,
                    isCompressingContext: controller.stepHandlers?.isCompressingContext,
                }),
            })
        ) {
            return;
        }
        attrsAbortRef.current?.abort();
        const controllerAbort = new AbortController();
        attrsAbortRef.current = controllerAbort;
        attrsStreamingRef.current = true;
        attrsLastStartedAtRef.current = Date.now();
        try {
            const result = await streamAttributePanels<{
                panels: Record<string, string>;
                playerEditableNpcs?: unknown[];
            }>(
                sessionId,
                {},
                controllerAbort.signal
            );
            if (controllerAbort.signal.aborted) return;
            if (result?.panels && typeof result.panels === 'object') {
                const normalizedPanels = normalizeAttributePanels(result.panels, {
                    npcNames: attributeNpcNames,
                });
                if (hasNonEmptyPanelText(normalizedPanels)) {
                    setAttributePanelsCache(normalizedPanels);
                }
            }
            if (Array.isArray(result?.playerEditableNpcs)) {
                setSessionNpcEdits((prev) => mergeIncomingNpcProfiles(
                    result.playerEditableNpcs as PlayerEditableNpc[],
                    prev,
                ));
            }
        } catch (e: unknown) {
            if (isAbortError(e) || (e as Error)?.name === 'AbortError') return;
        } finally {
            if (attrsAbortRef.current === controllerAbort) {
                attrsStreamingRef.current = false;
            }
        }
    }, [
        sessionId,
        controller.isReplay,
        attributeNpcNames,
        controller.stepHandlers?.loading,
        controller.stepHandlers?.isCompressingContext,
    ]);

    const refreshQuests = useCallback(async (opts?: { background?: boolean }) => {
        if (!sessionId || controller.isReplay) return;
        if (
            shouldSkipQuestAutoRefresh({
                isStreaming: questsStreamingRef.current,
                lastStartedAt: questsLastStartedAtRef.current,
                now: Date.now(),
                narrativeBusy: isNarrativeGenerationBusy({
                    streamLoading: controller.stepHandlers?.loading,
                    isCompressingContext: controller.stepHandlers?.isCompressingContext,
                }),
            })
        ) {
            return;
        }
        const plan = resolveQuestsPanelRefreshPlan(questsRef.current);
        const background = opts?.background ?? plan.hasCache;
        questsAbortRef.current?.abort();
        const controllerAbort = new AbortController();
        questsAbortRef.current = controllerAbort;
        questsStreamingRef.current = true;
        questsLastStartedAtRef.current = Date.now();
        if (background) {
            setQuestsRefreshing(true);
        } else {
            setQuestsLoading(true);
        }
        setQuestsError(null);
        try {
            // 无本地缓存时先拉 mode=cache / play-ui 同源持久化，页面先有数
            if (!plan.hasCache) {
                try {
                    const cached = await fetchCachedQuests(sessionId, controllerAbort.signal);
                    if (controllerAbort.signal.aborted) return;
                    if (cached?.quests?.length) {
                        setQuests((prev) => mergeQuests(prev, cached.quests));
                        setQuestsLoading(false);
                        setQuestsRefreshing(true);
                    }
                } catch {
                    /* 缓存失败仍走 LLM */
                }
            }

            const result = await streamQuests(
                sessionId,
                {
                    onError: (msg) => {
                        if (msg === 'INVALID_JSON') {
                            if (questsRef.current.length > 0) {
                                setQuestsError(null);
                                return;
                            }
                            setQuestsError(t('galgame.panelQuestsInvalid'));
                            return;
                        }
                        // 功能注释：会话写锁忙（含历史 Failed to acquire lock 文案）
                        if (
                            msg === 'Session is busy' ||
                            msg === 'LOCKED' ||
                            /Failed to acquire lock/i.test(msg || '') ||
                            /Lock acquisition timeout/i.test(msg || '')
                        ) {
                            setQuestsError(t('galgame.panelAttrsBusy'));
                            return;
                        }
                        if (msg === 'PERSIST_FAILED') {
                            if (questsRef.current.length > 0) {
                                setQuestsError(null);
                                return;
                            }
                            setQuestsError(t('galgame.panelQuestsInvalid'));
                            return;
                        }
                        setQuestsError(msg || t('galgame.requestError'));
                    },
                    onDone: (payload) => {
                        if (payload?.quests) {
                            setQuests((prev) => mergeQuests(prev, payload.quests));
                            setQuestsError(null);
                        }
                    },
                },
                controllerAbort.signal
            );
            if (result?.quests) {
                setQuests((prev) => mergeQuests(prev, result.quests));
                setQuestsError(null);
            }
        } catch (e: unknown) {
            if (isAbortError(e) || (e as Error)?.name === 'AbortError') return;
            if (questsRef.current.length === 0) {
                setQuestsError(e instanceof Error ? e.message : t('galgame.requestError'));
            }
        } finally {
            if (questsAbortRef.current === controllerAbort) {
                setQuestsLoading(false);
                setQuestsRefreshing(false);
                questsStreamingRef.current = false;
            }
        }
    }, [
        sessionId,
        controller.isReplay,
        t,
        controller.stepHandlers?.loading,
        controller.stepHandlers?.isCompressingContext,
    ]);

    // 属性：每轮剧情结束后自动 LLM 更新；打开空面板时补一次；失败可重试
    const attrsLastAutoTurnRef = useRef(false);
    useEffect(() => {
        if (controller.isReplay || !sessionId || !controller.gameStarted) return;
        if (narrativeBusy) return;
        const waiting = Boolean(controller.stepHandlers?.isWaitingForData);
        // 等待 → 结束：本轮叙事落盘完成，刷属性
        if (attrsLastAutoTurnRef.current && !waiting) {
            void refreshAttributePanels();
        }
        attrsLastAutoTurnRef.current = waiting;
    }, [
        sessionId,
        controller.isReplay,
        controller.gameStarted,
        controller.stepHandlers?.isWaitingForData,
        narrativeBusy,
        refreshAttributePanels,
    ]);

    // 任务：每轮剧情结束后后台刷新，与属性面板对齐，避免完成态/截止时间滞后
    const questsLastAutoTurnRef = useRef(false);
    useEffect(() => {
        if (controller.isReplay || !sessionId || !controller.gameStarted) return;
        if (narrativeBusy) return;
        const waiting = Boolean(controller.stepHandlers?.isWaitingForData);
        if (questsLastAutoTurnRef.current && !waiting) {
            void refreshQuests({ background: true });
        }
        questsLastAutoTurnRef.current = waiting;
    }, [
        sessionId,
        controller.isReplay,
        controller.gameStarted,
        controller.stepHandlers?.isWaitingForData,
        narrativeBusy,
        refreshQuests,
    ]);

    // 打开属性/任务面板：缓存先展示；任务 LLM 异步 merge（不因有缓存而跳过）
    useEffect(() => {
        if (!activePlayPanel) {
            panelLlmTriedRef.current = null;
            return;
        }
        if (controller.isReplay || !sessionId || !controller.gameStarted) return;
        // 功能注释：叙事生成中只展示缓存，不另开 DeepSeek 旁路流
        if (narrativeBusy) return;

        if (activePlayPanel === 'attrs') {
            if (Object.keys(attributePanelsCache).length > 0) return;
            if (panelLlmTriedRef.current === 'attrs') return;
            panelLlmTriedRef.current = 'attrs';
            void refreshAttributePanels().finally(() => {
                // 空结果不锁死：关闭/再开或点「刷新」可再试
                panelLlmTriedRef.current = null;
            });
            return;
        }
        if (activePlayPanel === 'quests') {
            if (panelLlmTriedRef.current === 'quests') return;
            panelLlmTriedRef.current = 'quests';
            const plan = resolveQuestsPanelRefreshPlan(questsRef.current);
            void refreshQuests({ background: plan.hasCache }).finally(() => {
                panelLlmTriedRef.current = null;
            });
        }
    }, [
        activePlayPanel,
        sessionId,
        controller.isReplay,
        controller.gameStarted,
        attributePanelsCache,
        narrativeBusy,
        refreshAttributePanels,
        refreshQuests,
    ]);

    // 处理重新生成
    const handleRegenerate = (messageIndex: number) => {
        logVisualButtonClick('history_regenerate');
        controller.setShowGalgameHistory(false);
        controller.resetDisplayedSteps();
        controller.stepHandlers.handleRegenerate(messageIndex, {
            onError: (error) => {
                // 功能注释：生成锁冲突只保留等待态，禁止失败 toast「请稍后再试」
                if (String(error || '').includes('正在生成中')) return;
                toast.error(error || t('galgame.regenerateFailed'));
            }
        });
    };

    const currentAssistantHistoryIndex = useMemo(() => {
        if (controller.isReplay || controller.isTextMode || controller.stepHandlers.isWaitingForData) {
            return null;
        }
        if (!controller.currentMessage || controller.currentMessage.type === 'choice') {
            return null;
        }

        for (let i = controller.history.length - 1; i >= 0; i -= 1) {
            const item = controller.history[i];
            if (item?.role === 'assistant' && Number.isFinite(item.absoluteIndex)) {
                return item.absoluteIndex + 1;
            }
        }

        return null;
    }, [
        controller.currentMessage,
        controller.history,
        controller.isReplay,
        controller.isTextMode,
        controller.stepHandlers.isWaitingForData,
    ]);

    /*
    const contextMemoryPercent = useMemo(() => {
        const status = controller.contextMemory;
        const totalTokens = status?.thresholdTokens || status?.safePromptBudgetTokens || status?.modelContextWindow;
        if (!status?.modelContextWindowConfigured || !totalTokens) {
            return 0;
        }
        return Math.min(999, Math.max(0, Math.round((status.estimatedTokens / totalTokens) * 100)));
    }, [controller.contextMemory]);
    const formatContextTokenCount = (value?: number | null) => {
        const n = Number(value || 0);
        if (!Number.isFinite(n) || n <= 0) {
            return '0';
        }
        if (n < 1000) {
            return String(Math.ceil(n));
        }
        if (n < 10000) {
            return `${(n / 1000).toFixed(1).replace(/\.0$/, '')}k`;
        }
        return `${Math.round(n / 1000)}k`;
    };
    const contextMemoryUsedLabel = formatContextTokenCount(controller.contextMemory?.estimatedTokens);
    const contextMemoryTotalLabel = controller.contextMemory?.modelContextWindowConfigured
        ? formatContextTokenCount(controller.contextMemory?.thresholdTokens || controller.contextMemory?.safePromptBudgetTokens || controller.contextMemory?.modelContextWindow)
        : '未配置';
    const totalStoryRounds = Math.floor(Number(controller.historyTotal || 0) / 2);
    const memoryCycleRounds = Math.max(0, Math.floor(Number(controller.contextMemory?.turnsSinceCompression || 0)));
    const memoryCycleLimit = Math.max(0, Math.floor(Number(controller.contextMemory?.safeRoundLimit || 0)));
    const memoryCycleLabel = memoryCycleLimit > 0
        ? `${memoryCycleRounds}/${memoryCycleLimit}`
        : String(memoryCycleRounds);
    */

    const memoryDebugCurrent = controller.memoryDebugData?.current || null;
    const memoryDebugHistory = controller.memoryDebugData?.history || [];
    const memoryDebugStructured = memoryDebugCurrent?.structured
        ? JSON.stringify(memoryDebugCurrent.structured, null, 2)
        : '{}';

    const handleCurrentMessageRegenerate = () => {
        if (!currentAssistantHistoryIndex) {
            return;
        }
        handleRegenerate(currentAssistantHistoryIndex);
    };

    const characterAnimation = useCharacterAnimation({
        message: controller.currentMessage?.message,
        messageType: controller.currentMessage?.type,
    });

    const { isMusicPlaying, handleMusicToggle, volume, setVolume, hasMusic, isMusicLoading } = useMusicPlayer({
        presetId: fileId || '',
        currentScene: controller.currentScene,
        gameStarted: controller.gameStarted,
        isLoading: controller.isLoading,
    });

    // 退出/删除统一回到上一个页面（或兜底首页）
    const navigateBackSafe = () => {
        if (window.history.length > 1) {
            navigate(-1);
        } else {
            navigate('/home');
        }

    };
    const handleDeleteSessionInGame = async () => {
        setIsDeleteConfirmOpen(true);
    };

    const handleConfirmDeleteSession = async () => {
        logVisualButtonClick("settings_restart");
        const userId = user?.user?.id;
        if (!userId || !fileId) {
            toast.error(t('galgame.cannotDeleteSave'));
            return;
        }

        try {
            const response = await GameAction.deletGameSession({ fileId });
            if (response.data.success) {
                toast.success(t('galgame.deleteSuccess'));
                navigateBackSafe();
            } else {
                toast.error(response.data.message || t('galgame.deleteFailed'));
            }
        } catch (error) {
            console.error('删除存档失败:', error);
            toast.error(t('galgame.tryAgainLater'));
        } finally {
            setIsDeleteConfirmOpen(false);
        }
    };

    const copyTextToClipboard = async (text: string) => {
        try {
            await copyTextWithFallback(text);
            return true;
        } catch (error) {
            console.warn('[Replay] Failed to copy text:', error);
            return false;
        }
    };

    const handleCopyMemoryDebugText = async (text: string, successMessage: string) => {
        if (!text.trim()) {
            return;
        }

        const copied = await copyTextToClipboard(text);
        if (!copied) {
            toast.error('复制失败');
            return;
        }

        toast.success(successMessage);
    };

    /** 从历史导出视觉小说草稿（底层仍走 session→private replay→novel，对用户只暴露草稿箱） */
    const handleExportVisualNovel = async ({
        title,
        description,
        overwrite = false,
    }: {
        title: string;
        description?: string;
        overwrite?: boolean;
    }) => {
        logVisualButtonClick(overwrite ? 'export_visual_novel_overwrite' : 'export_visual_novel_create');
        if (!sessionId || !fileId) {
            toast.error(t('galgame.sessionNotFound'));
            return;
        }

        const runExport = async () =>
            replayApi.createFromSession({
                sessionId,
                fileId,
                title,
                description,
                visibility: 'private',
                createAsNovel: true,
                overwrite,
            });

        try {
            let resp;
            try {
                resp = await runExport();
            } catch (firstError) {
                const firstCode = (firstError as AxiosError<{ code?: string }>).response?.data?.code;
                // 吐字刚结束时后端可能仍持锁/落库：自动重试一次
                if (firstCode === 'GENERATION_IN_PROGRESS') {
                    await new Promise((resolve) => setTimeout(resolve, 1600));
                    resp = await runExport();
                } else {
                    throw firstError;
                }
            }

            if (resp.data?.success && resp.data?.novelFileId) {
                setOverwriteDraftConfirm(null);
                setIsExportNovelOpen(false);
                controller.setShowGalgameHistory(false);
                toast.success(t('galgame.exportVisualNovelCreated'));
                return;
            }
            toast.error(t('galgame.exportVisualNovelFailed'));
        } catch (error) {
            const axiosError = error as AxiosError<{ code?: string; message?: string }>;
            const errorCode = axiosError.response?.data?.code;

            if (errorCode === 'REPLAY_TITLE_CONFLICT' && !overwrite) {
                // 本人同名草稿：二次确认后再带 overwrite 重试（不影响其他账号）
                setOverwriteDraftConfirm({ title, description });
                return;
            }

            if (errorCode === 'NOVEL_PUBLISHED_CONFLICT') {
                toast.error(t('galgame.novelPublishedConflict'));
                return;
            }

            if (errorCode === 'GENERATION_IN_PROGRESS') {
                // 功能注释：导出撞锁时用 loading 提示，禁止 error toast 赶人走
                toast.loading(t('galgame.generationInProgress'), { duration: 2800 });
                return;
            }

            if (errorCode === 'NOVEL_SCHEMA_OUTDATED') {
                toast.error(t('galgame.exportVisualNovelSchemaOutdated'));
                return;
            }

            if (errorCode === 'NO_STEPS_AVAILABLE') {
                toast.error(t('galgame.exportVisualNovelNoSteps', {
                    defaultValue: '当前会话没有可导出的剧情步骤，请先多玩几轮再导出',
                }));
                return;
            }

            const serverMessage = String(axiosError.response?.data?.message || '').trim();
            toast.error(serverMessage || t('galgame.exportVisualNovelFailed'));
        }
    };

    const renderErrorModal = (
        visible: boolean,
        title: string,
        message: string,
        options: {
            confirmText: string;
            cancelText?: string;
            primaryType?: "confirm" | "cancel";
            onConfirm: () => void;
            onCancel?: () => void;
        }
    ) => (
        <ErrorModal
            visible={visible}
            title={title}
            message={message}
            confirmText={options.confirmText}
            cancelText={options.cancelText}
            primaryType={options.primaryType}
            onConfirm={options.onConfirm}
            onCancel={options.onCancel}
        />
    );

    const handleRecharge = useCallback(async (order: PayOrderRequest) => {
        try {
            const response = await payApi.getPayQrCode(order);
            if (response.data.code === 200 && response.data.data) {
                return response.data.data;
            }
            toast.error(response.data.message || t('galgame.rechargeFailed'));
        } catch (error) {
            console.error('[Galgame] Failed to create recharge order:', error);
            toast.error(t('galgame.rechargeFailed'));
        }
        return null;
    }, [t]);

    const handleRechargeClose = useCallback(() => {
        controller.setInsufficientDiamondsVisible(false);
        setIsRechargeModalOpen(false);
        void auth.getUserInfo()
            .then((response) => {
                if (response.data.success && response.data.data) {
                    updateUser(response.data.data);
                }
            })
            .catch((error) => {
                console.error('[Galgame] Failed to refresh user after recharge:', error);
            });
    }, [controller.setInsufficientDiamondsVisible, updateUser]);

    // 功能注释：AI 线路悬浮球在加载中也挂上（回放不调用 AI 则不显示），避免进局后半天才出现或一直看不到
    const aiRouteFab = !controller.isReplay ? <AiRouteFab /> : null;

    if (controller.isLoading && !bootShellDone && !controller.isReplay) {
        return (
            <>
                {aiRouteFab}
                <div className={styles.pageRoot}>
                    <div className={styles.mainContent} style={{ position: 'relative' }}>
                        <PlayBootLoading
                            coverSrc={bootCoverSrc}
                            progress={bootProgress}
                        />
                    </div>
                </div>
            </>
        );
    }

    if (controller.isLoading) {
        return (
            <>
                {aiRouteFab}
                <FullPageLoading
                    rootClassName={styles.pageRoot}
                    contentClassName={styles.mainContent}
                />
            </>
        );
    }

    return (
        <>
            {aiRouteFab}
            <div className={styles.pageRoot} data-play-skin={playSkin}>
                <div
                    className={`${styles.mainContent} ${characterAnimation === 'injury' ? styles.worldInjury : ''}${controller.isTextMode ? ` ${styles.mainContentTextMode}` : ''}`}
                    style={{
                        backgroundColor: 'transparent',
                        position: 'relative',
                    }}
                >
                    <GameBackgroundRenderer
                        src={controller.backgroundImage}
                        className={`${styles.gameBackground}${controller.isTextMode ? ` ${styles.gameBackgroundTextMode}` : ''}`}
                        useCanvas={true}
                        transitionDuration={300}
                    />
                    {controller.isTextMode ? (
                        <div className={styles.textModeBgScrim} aria-hidden="true" />
                    ) : null}
                    {showBootOverlay ? (
                        <PlayBootLoading
                            coverSrc={bootCoverSrc}
                            progress={bootProgress}
                        />
                    ) : null}
                    {bootError ? (
                        <PlayBootLoading
                            coverSrc={bootCoverSrc}
                            progress={bootProgress}
                            failed
                            failedMessage={bootError}
                            retrying={bootRetrying}
                            onRetry={() => { void retryBootSession(); }}
                        />
                    ) : null}
                    {characterAnimation === 'injury' && (
                        <div className={styles.injuryBloodSplatter}></div>
                    )}
                    <div id="custom-ui-root" className={styles.customUIRoot}></div>
                    <div className={styles.topBar}>
                        <div className={styles.topBarLeft}>
                            <button
                                type="button"
                                className={styles.topBackButton}
                                onClick={() => {
                                    logVisualButtonClick('play_back');
                                    if (controller.isReplay) {
                                        controller.handleExitGame();
                                        return;
                                    }
                                    navigateBackSafe();
                                }}
                                aria-label={t('galgame.back')}
                                title={t('galgame.back')}
                            >
                                <span className={styles.topBackButtonInner}>
                                    <MdArrowBack aria-hidden />
                                    <span>{t('galgame.back')}</span>
                                </span>
                            </button>
                            {hasMusic && (
                                <div
                                    className={`${styles.musicButton} ${!isMusicPlaying && !isMusicLoading ? styles.musicButtonMuted : ''}`}
                                    onClick={handleMusicToggle}
                                >
                                    <div className={styles.musicButtonInner}>
                                        {isMusicLoading ? (
                                            <div className={styles.musicLoading}></div>
                                        ) : !isMusicPlaying ? (
                                            <>
                                                <img src={`${import.meta.env.BASE_URL}data/assets/bgm.png`} alt="BGM" />
                                                <div className={styles.muteSlash}></div>
                                            </>
                                        ) : (
                                            <img src={`${import.meta.env.BASE_URL}data/assets/bgm.png`} alt="BGM" />
                                        )}
                                        <span>{t('galgame.music')}</span>
                                    </div>
                                </div>
                            )}
                        </div>
                        <div className={`${styles.topHeader} ${controller.isTextMode ? styles.topHeaderTextMode : ''}`}>
                            <span className={styles.topHeaderLocationIcon} aria-hidden="true">
                                <CiLocationOn />
                            </span>
                            {locationName ? (
                                <span
                                    key={locationName}
                                    className={styles.topHeaderLocationText}
                                    style={
                                        locationTypewriterVars
                                            ? ({
                                                '--location-type-steps': locationTypewriterVars.steps,
                                                '--location-type-ms': `${locationTypewriterVars.durationMs}ms`,
                                            } as CSSProperties)
                                            : undefined
                                    }
                                >
                                    {locationName}
                                </span>
                            ) : null}
                        </div>
                        <div className={styles.topBarRight}>
                            {!controller.isReplay && controller.gameStarted && !controller.showGalgameHistory ? (
                                <button
                                    type="button"
                                    className={styles.topExportButton}
                                    disabled={!sessionId || !fileId || controller.history.length === 0}
                                    onClick={() => {
                                        logVisualButtonClick('export_visual_novel');
                                        setIsPlayMenuOpen(false);
                                        setIsExportNovelOpen(true);
                                    }}
                                    aria-label={t('galgame.exportVisualNovel')}
                                >
                                    <span className={styles.topExportButtonInner}>
                                        <MdAutoStories aria-hidden />
                                        <span>{t('galgame.exportShort')}</span>
                                    </span>
                                </button>
                            ) : null}
                            {controller.gameStarted && !controller.showGalgameHistory ? (
                                <div className={styles.playMenuWrap} ref={playMenuRef}>
                                    <button
                                        type="button"
                                        className={`${styles.topMenuButton} ${isPlayMenuOpen ? styles.topMenuButtonOpen : ''}`}
                                        onClick={() => {
                                            logVisualButtonClick('play_menu');
                                            setIsPlayMenuOpen((prev) => !prev);
                                        }}
                                        aria-label={t('galgame.menu')}
                                        aria-expanded={isPlayMenuOpen}
                                        title={t('galgame.menu')}
                                    >
                                        <span className={styles.topMenuButtonInner}>
                                            <MdMenu aria-hidden />
                                            <span>{t('galgame.menuShort')}</span>
                                        </span>
                                    </button>
                                    {isPlayMenuOpen ? (
                                        <div className={styles.playMenuDropdown} role="menu">
                                            {!controller.isReplay ? (
                                                <>
                                                    <button
                                                        type="button"
                                                        role="menuitem"
                                                        className={`${styles.playMenuItem} ${activePlayPanel === 'character' ? styles.playMenuItemActive : ''}`}
                                                        onClick={() => openPlayPanel('character')}
                                                    >
                                                        <MdPerson aria-hidden />
                                                        <span>{t('galgame.tabCharacter')}</span>
                                                    </button>
                                                    <button
                                                        type="button"
                                                        role="menuitem"
                                                        className={`${styles.playMenuItem} ${activePlayPanel === 'attrs' ? styles.playMenuItemActive : ''}`}
                                                        onClick={() => openPlayPanel('attrs')}
                                                    >
                                                        <MdOutlineAssessment aria-hidden />
                                                        <span>{t('galgame.tabAttrs')}</span>
                                                    </button>
                                                    <button
                                                        type="button"
                                                        role="menuitem"
                                                        className={`${styles.playMenuItem} ${activePlayPanel === 'quests' ? styles.playMenuItemActive : ''}`}
                                                        onClick={() => openPlayPanel('quests')}
                                                    >
                                                        <MdFlag aria-hidden />
                                                        <span>{t('galgame.tabQuests')}</span>
                                                    </button>
                                                    <button
                                                        type="button"
                                                        role="menuitem"
                                                        className={`${styles.playMenuItem} ${activePlayPanel === 'systems' ? styles.playMenuItemActive : ''}`}
                                                        onClick={() => openPlayPanel('systems')}
                                                    >
                                                        <MdDns aria-hidden />
                                                        <span>{t('galgame.tabSystems')}</span>
                                                    </button>
                                                </>
                                            ) : (
                                                <button
                                                    type="button"
                                                    role="menuitem"
                                                    className={`${styles.playMenuItem} ${isReplayControlsOpen ? styles.playMenuItemActive : ''}`}
                                                    onClick={() => {
                                                        setIsPlayMenuOpen(false);
                                                        setIsReplayControlsOpen((prev) => !prev);
                                                    }}
                                                >
                                                    <MdTimeline aria-hidden />
                                                    <span>{t('galgame.progress')}</span>
                                                </button>
                                            )}
                                            <button
                                                type="button"
                                                role="menuitem"
                                                className={`${styles.playMenuItem} ${isSettingsOpen ? styles.playMenuItemActive : ''}`}
                                                onClick={() => {
                                                    setIsPlayMenuOpen(false);
                                                    setActivePlayPanel(null);
                                                    setIsSettingsOpen((prev) => !prev);
                                                }}
                                            >
                                                <MdSettings aria-hidden />
                                                <span>{t('galgame.settings')}</span>
                                            </button>
                                            {controller.isReplay ? (
                                                <button
                                                    type="button"
                                                    role="menuitem"
                                                    className={styles.playMenuItem}
                                                    onClick={() => {
                                                        setIsPlayMenuOpen(false);
                                                        controller.handleExitGame();
                                                    }}
                                                >
                                                    <RiLogoutCircleRLine aria-hidden />
                                                    <span>{t('galgame.exit')}</span>
                                                </button>
                                            ) : null}
                                        </div>
                                    ) : null}
                                </div>
                            ) : (
                                <div className={styles.topExportSpacer} aria-hidden />
                            )}
                        </div>
                    </div>
                    {/* {!controller.isReplay && controller.gameStarted && (
                        <div className={styles.contextMemoryMeter}>
                            <div className={styles.contextMemoryTextGroup}>
                                <span className={styles.contextMemoryText}>
                                    已用 {contextMemoryUsedLabel} 标记，共 {contextMemoryTotalLabel}
                                </span>
                                {controller.contextMemoryDebugEnabled && (
                                    <span className={styles.contextMemoryRoundText}>
                                        总剧情轮次 {totalStoryRounds}，本周期轮次 {memoryCycleLabel}
                                    </span>
                                )}
                            </div>
                            <span
                                className={`${styles.contextMemoryProgress} ${controller.stepHandlers.isCompressingContext ? styles.contextMemoryProgressActive : ''}`}
                                style={{
                                    background: `conic-gradient(color-mix(in srgb, var(--color-surface) 92%, transparent) ${Math.min(contextMemoryPercent, 100) * 3.6}deg, color-mix(in srgb, var(--color-text) 24%, transparent) 0deg)`
                                }}
                            />
                            {controller.stepHandlers.isCompressingContext && (
                                <span className={styles.contextMemoryBusy}>整理中</span>
                            )}
                        </div>
                    )} */}
                    {/* 功能注释：旁路立绘优先；若消息层已是另一说话人则改用消息立绘，禁止名牌与立绘各跟一人 */}
                    {(() => {
                        if (controller.isTextMode) return null;
                        const bridge = controller.rawBridgePortrait;
                        const msg = normalModeMessage;
                        const msgSpeakerKey = msg?.npcId
                            ? `npc:${msg.npcId}`
                            : (msg?.characterPosition === 'right'
                                ? 'player'
                                : (msg?.characterName ? `name:${msg.characterName}` : ''));
                        const bridgeMismatch = Boolean(
                            bridge?.speakerKey
                            && msgSpeakerKey
                            && bridge.speakerKey !== msgSpeakerKey
                            && msg?.characterImage,
                        );
                        const characterImage = bridgeMismatch
                            ? msg?.characterImage
                            : (bridge?.characterImage || msg?.characterImage);
                        if (!characterImage) return null;
                        return (
                        <CharacterLayer
                            characterImage={characterImage}
                            characterPosition={
                                bridgeMismatch
                                    ? msg?.characterPosition
                                    : (bridge?.characterPosition || msg?.characterPosition)
                            }
                            portraitScale={
                                bridgeMismatch
                                    ? msg?.portraitScale
                                    : (bridge?.portraitScale ?? msg?.portraitScale)
                            }
                            portraitOffsetX={
                                bridgeMismatch
                                    ? msg?.portraitOffsetX
                                    : (bridge?.portraitOffsetX ?? msg?.portraitOffsetX)
                            }
                            portraitOffsetY={
                                bridgeMismatch
                                    ? msg?.portraitOffsetY
                                    : (bridge?.portraitOffsetY ?? msg?.portraitOffsetY)
                            }
                            animation={characterAnimation}
                        />
                        );
                    })()}
                    {showSceneStoryLoading ? (
                        <div
                            className={styles.storyLoadingOverlay}
                            data-testid="story-loading-overlay"
                            role="status"
                            aria-live="polite"
                        >
                            <div className={styles.storyLoadingInner}>
                                <div className={styles.storyAiLoader} aria-hidden>
                                    <div className={styles.storyOrbit}></div>
                                    <div className={styles.storyOrbitInner}></div>
                                    <div className={styles.storyCore}></div>
                                </div>
                                <div className={styles.storyLoadingText}>
                                    {controller.stepHandlers.isCompressingContext
                                        ? t('createGame.organizingMemory')
                                        : t('createGame.aiThinking')}
                                    <span className={styles.storyLoadingDots}></span>
                                </div>
                            </div>
                        </div>
                    ) : null}
                    <div className={`${styles.gameContentWrapper} ${controller.isTextMode ? styles.gameContentWrapperTextMode : ''} ${collapsePlayPanel ? styles.gameContentWrapperCollapsed : ''} ${expandChoicePlayPanel ? styles.gameContentWrapperChoice : ''}`}>
                        {!controller.showGalgameHistory && !controller.isTextMode && (
                            <>
                                <NormalModeDisplay
                                    currentMessage={normalModeMessage}
                                    finalDisplayText={normalModeDisplayText}
                                    finalIsTyping={controller.finalIsTyping}
                                    canRegenerateCurrentMessage={currentAssistantHistoryIndex !== null}
                                    stepHandlers={{
                                        isWaitingForData: controller.stepHandlers.isWaitingForData,
                                        isCompressingContext: controller.stepHandlers.isCompressingContext,
                                        loading: controller.stepHandlers.loading,
                                        currentStep: controller.stepHandlers.currentStep,
                                        showNextButton: controller.stepHandlers.showNextButton,
                                        selectedOptionIndex: controller.stepHandlers.selectedOptionIndex,
                                    }}
                                    isAutoPlay={controller.isAutoPlay}
                                    historyLength={controller.history.length}
                                    onNextMessage={controller.handleNextMessage}
                                    onRegenerateCurrentMessage={handleCurrentMessageRegenerate}
                                    onChoiceClick={controller.handleChoiceClick}
                                    onCustomInputSubmit={(value) => controller.handleCustomInputSubmit(value)}
                                    isFreeRound={controller.isFreeRound}
                                />
                            </>
                        )}
                        {!controller.showGalgameHistory && controller.isTextMode && (
                            <TextModeDisplay
                                key="galgame-text-mode-display"
                                steps={textModeDisplaySteps}
                                currentStepIndex={controller.currentStepIndex}
                                currentDisplayText={controller.textModalDisplayText}
                                isTyping={controller.finalIsTyping}
                                isWaitingForData={controller.stepHandlers.isWaitingForData}
                                isCompressingContext={controller.stepHandlers.isCompressingContext}
                                historyLength={controller.history.length}
                                onChoiceClick={(option) => {
                                    controller.handleChoiceClick(option);
                                }}
                                onCustomInputSubmit={(value) => {
                                    controller.handleCustomInputSubmit(value);
                                }}
                                isFreeRound={controller.isFreeRound}
                            />
                        )}
                    </div>
                    {/* 顶栏任务追踪（与任务面板同源）；文本模式隐藏，避免与可滚动正文重叠 */}
                    {!controller.isTextMode && !controller.isReplay && controller.gameStarted && questTrackerText ? (
                        <div
                            key={questTrackerText}
                            className={`${styles.questTracker} ${styles.questTrackerEnter}`}
                        >
                            <div className={styles.questTrackerLabel}>{t('galgame.questTracker')}</div>
                            <div
                                className={`${styles.questTrackerBody}${isQuestTrackerTyping ? ` ${styles.questTrackerBodyTyping}` : ''}`}
                            >
                                {questTrackerDisplayed}
                            </div>
                        </div>
                    ) : null}

                    {controller.isReplay && isReplayControlsOpen && (
                        <div className={styles.replayControlBar}>
                            <div className={styles.replayProgressHeader}>
                                <span>{t('galgame.progress')}</span>
                                <span>
                                    {controller.replayStepsCount > 0
                                        ? `${controller.replayIndex + 1}/${controller.replayStepsCount}`
                                        : '0/0'}
                                </span>
                            </div>
                            <input
                                className={styles.replayProgressRange}
                                type="range"
                                min={0}
                                max={Math.max(controller.replayStepsCount - 1, 0)}
                                step={1}
                                value={Math.min(controller.replayIndex, Math.max(controller.replayStepsCount - 1, 0))}
                                disabled={controller.replayStepsCount <= 1}
                                onChange={(event) => {
                                    controller.handleReplaySeek(Number(event.currentTarget.value));
                                }}
                                aria-label="Replay progress"
                            />
                            <div className={styles.replaySpeedRow}>
                                <span className={styles.replaySpeedLabel}>{t('galgame.autoPlaySpeed')}</span>
                                <div className={styles.replaySpeedOptions}>
                                    {controller.replaySpeedOptions.map((speed) => (
                                        <button
                                            key={speed}
                                            type="button"
                                            className={`${styles.replaySpeedButton} ${controller.replaySpeed === speed ? styles.replaySpeedButtonActive : ''}`}
                                            onClick={() => controller.handleReplaySpeedChange(speed)}
                                        >
                                            {speed}x
                                        </button>
                                    ))}
                                </div>
                            </div>
                        </div>
                    )}

                    {/* 功能注释：常驻底栏已迁到右上角下拉；历史页仍用底条「导出 / 返回」 */}
                    {controller.showGalgameHistory ? (
                    <div
                        className={`${styles.buttonContainer} ${styles.historyActionBar}`}
                    >
                                <button
                                    type="button"
                                    className={styles.historyExportButton}
                                    disabled={
                                        controller.isReplay
                                        || !sessionId
                                        || !fileId
                                        || controller.history.length === 0
                                    }
                                    onClick={() => {
                                        logVisualButtonClick('export_visual_novel');
                                        setIsExportNovelOpen(true);
                                    }}
                                >
                                    {t('galgame.exportVisualNovel')}
                                </button>
                                <button
                                    type="button"
                                    className={styles.historyBackButton}
                                    onClick={() => {
                                        logVisualButtonClick('history_back');
                                        controller.setShowGalgameHistory(false);
                                    }}
                                >
                                    {t('galgame.historyBack')}
                                </button>
                    </div>
                    ) : null}

                    <GalgameHistoryModal
                        isOpen={controller.showGalgameHistory}
                        history={controller.history}
                        backgroundImage={controller.backgroundImage}
                        hasMoreBefore={controller.hasMoreHistoryBefore}
                        loadingMoreBefore={controller.loadingMoreHistoryBefore}
                        onLoadMoreBefore={controller.loadMoreHistoryBefore}
                        onRegenerate={controller.isReplay ? undefined : handleRegenerate}
                        onEditSave={controller.isReplay ? undefined : controller.editHistory}
                    />

                    <ExportVisualNovelModal
                        isOpen={isExportNovelOpen}
                        onClose={() => setIsExportNovelOpen(false)}
                        onSubmit={handleExportVisualNovel}
                        defaultTitle={controller.presetData?.world?.title || t('galgame.exportVisualNovelDefaultTitle')}
                        sessionId={sessionId}
                        fileId={fileId}
                    />

                    {controller.contextMemoryDebugEnabled && controller.memoryDebugOpen && (
                        <div
                            className={styles.memoryDebugOverlay}
                            onClick={() => controller.setMemoryDebugOpen(false)}
                        >
                            <div
                                className={styles.memoryDebugPanel}
                                role="dialog"
                                aria-modal="true"
                                aria-labelledby="memory-debug-title"
                                onClick={(event) => event.stopPropagation()}
                            >
                                <div className={styles.memoryDebugHeader}>
                                    <div>
                                        <div id="memory-debug-title" className={styles.memoryDebugTitle}>记忆调试</div>
                                        <div className={styles.memoryDebugMeta}>
                                            {memoryDebugCurrent?.updatedAt || '暂无记忆快照'}
                                        </div>
                                    </div>
                                    <div className={styles.memoryDebugActions}>
                                        <button
                                            type="button"
                                            onClick={() => void controller.openContextMemoryDebug()}
                                            disabled={controller.memoryDebugLoading}
                                        >
                                            刷新
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => controller.setMemoryDebugOpen(false)}
                                        >
                                            关闭
                                        </button>
                                    </div>
                                </div>
                                <div className={styles.memoryDebugBody}>
                                    {controller.memoryDebugLoading ? (
                                        <div className={styles.memoryDebugEmpty}>加载中...</div>
                                    ) : (
                                        <>
                                            <section className={styles.memoryDebugSection}>
                                                <div className={styles.memoryDebugSectionHeader}>
                                                    <div className={styles.memoryDebugSectionTitle}>当前摘要</div>
                                                    <button
                                                        type="button"
                                                        className={styles.memoryDebugCopyButton}
                                                        onClick={() => void handleCopyMemoryDebugText(memoryDebugCurrent?.summaryText || '', '已复制当前摘要')}
                                                        disabled={!memoryDebugCurrent?.summaryText?.trim()}
                                                        title="Copy summary"
                                                        aria-label="Copy summary"
                                                    >
                                                        <MdContentCopy />
                                                    </button>
                                                </div>
                                                <div className={styles.memoryDebugSummary}>
                                                    {memoryDebugCurrent?.summaryText || '暂无可用摘要。'}
                                                </div>
                                                <div className={styles.memoryDebugMetaGrid}>
                                                    <span>次数：{memoryDebugCurrent?.compressionCount ?? 0}</span>
                                                    <span>原因：{memoryDebugCurrent?.triggerReason || 'none'}</span>
                                                    <span>压缩至：{memoryDebugCurrent?.compressedThroughMessageCount ?? 0}</span>
                                                </div>
                                            </section>
                                            <section className={styles.memoryDebugSection}>
                                                <div className={styles.memoryDebugSectionHeader}>
                                                    <div className={styles.memoryDebugSectionTitle}>结构化 JSON</div>
                                                    <button
                                                        type="button"
                                                        className={styles.memoryDebugCopyButton}
                                                        onClick={() => void handleCopyMemoryDebugText(memoryDebugStructured, '已复制结构化 JSON')}
                                                        disabled={!memoryDebugStructured.trim() || memoryDebugStructured === '{}'}
                                                        title="Copy structured JSON"
                                                        aria-label="Copy structured JSON"
                                                    >
                                                        <MdContentCopy />
                                                    </button>
                                                </div>
                                                <pre className={styles.memoryDebugJson}>{memoryDebugStructured}</pre>
                                            </section>
                                            <section className={styles.memoryDebugSection}>
                                                <div className={styles.memoryDebugSectionTitle}>压缩历史</div>
                                                {memoryDebugHistory.length === 0 ? (
                                                    <div className={styles.memoryDebugEmpty}>暂无压缩历史。</div>
                                                ) : (
                                                    <div className={styles.memoryDebugHistoryList}>
                                                        {memoryDebugHistory.map((item, index) => (
                                                            <div
                                                                key={item.id || `${item.compressedAt || item.updatedAt || 'history'}-${index}`}
                                                                className={styles.memoryDebugHistoryItem}
                                                            >
                                                                <div className={styles.memoryDebugHistoryMeta}>
                                                                    <span>#{item.compressionCount ?? index + 1}</span>
                                                                    <span>{item.triggerReason || 'none'}</span>
                                                                    <span>{item.compressedAt || item.updatedAt || ''}</span>
                                                                </div>
                                                                <div className={styles.memoryDebugHistoryText}>
                                                                    {item.summaryText || item.snapshot?.summaryText || '暂无摘要文本。'}
                                                                </div>
                                                            </div>
                                                        ))}
                                                    </div>
                                                )}
                                            </section>
                                        </>
                                    )}
                                </div>
                            </div>
                        </div>
                    )}

                    {/* 设置弹窗放在 mainContent 内，确保限制在容器内 */}
                    <SettingsModal
                        isOpen={isSettingsOpen}
                        onClose={() => setIsSettingsOpen(false)}
                        onConfirmSettings={
                            controller.isReplay ? undefined : handleConfirmSettings
                        }
                        onExitGame={controller.isReplay ? controller.handleExitGame : navigateBackSafe}
                        onDeleteSession={controller.isReplay ? undefined : handleDeleteSessionInGame}
                        hideExitButton={controller.isReplay}
                        isMusicPlaying={isMusicPlaying}
                        musicDisabled={!hasMusic}
                        onToggleMusic={() => {
                            if (!hasMusic) return;
                            logVisualButtonClick("settings_toggle_bgm");
                            void handleMusicToggle();
                        }}
                        volume={volume}
                        onVolumeChange={setVolume}
                        maxResponseChars={maxResponseChars}
                        maxResponseCharsMin={GAME_START_LIMITS.maxResponseChars.min}
                        maxResponseCharsMax={GAME_START_LIMITS.maxResponseChars.max}
                        onMaxResponseCharsChange={
                            controller.isReplay ? undefined : handleMaxResponseCharsChange
                        }
                        points={controller.isReplay ? null : user?.user?.points}
                        onOpenSave={
                            controller.isReplay
                                ? undefined
                                : () => {
                                      setIsSaveOpen(true);
                                  }
                        }
                        onOpenHistory={
                            controller.isReplay
                                ? undefined
                                : () => {
                                      handleHistoryClick();
                                  }
                        }
                        playSkin={playSkin}
                        onPlaySkinChange={handlePlaySkinChange}
                        isTextMode={controller.isTextMode}
                        onToggleTextMode={handleTextModeToggle}
                        isAutoPlay={controller.isAutoPlay}
                        autoPlayDisabled={controller.isTextMode || controller.showGalgameHistory}
                        onToggleAutoPlay={() => {
                            logVisualButtonClick('auto');
                            controller.handleAutoPlayToggle();
                        }}
                        onOpenMemoryDebug={
                            controller.contextMemoryDebugEnabled && !controller.isReplay
                                ? () => {
                                      void controller.openContextMemoryDebug();
                                  }
                                : undefined
                        }
                        onToggleAutoToCompression={
                            controller.contextMemoryDebugEnabled && !controller.isReplay
                                ? controller.handleAutoToCompressionToggle
                                : undefined
                        }
                        isAutoToCompression={controller.isAutoToCompression}
                        autoToCompressionDisabled={!controller.gameStarted || controller.showGalgameHistory}
                    />

                    {!controller.isReplay && controller.gameStarted ? (
                        <>
                            <CharactersPanel
                                isOpen={activePlayPanel === 'character'}
                                onClose={() => setActivePlayPanel(null)}
                                encounteredIds={encounteredIds}
                                npcs={npcsList}
                                player={playerProfile}
                                editableProfiles={sessionNpcEdits}
                                onProfilesChange={(profiles) => {
                                    setSessionNpcEdits(applyPendingNpcAvatars(profiles));
                                }}
                                sessionPlayerProfile={sessionPlayerProfile}
                                onSessionPlayerProfileChange={handleSessionPlayerProfileChange}
                                preferPresetGenderAb={npcGenderPreferPresetAb}
                                displayNameMap={displayNameMap}
                                displayNameCollapseList={displayNameCollapseList}
                                narrativeBusy={isNarrativeGenerationBusy({
                                    streamLoading: controller.stepHandlers?.loading,
                                    isCompressingContext: controller.stepHandlers?.isCompressingContext,
                                })}
                            />
                            <AttributesPanel
                                isOpen={activePlayPanel === 'attrs'}
                                onClose={() => setActivePlayPanel(null)}
                                suppressAutoRefresh
                                cachedPanels={attributePanelsCache}
                                onPanelsUpdated={setAttributePanelsCache}
                                sessionPlayerProfile={sessionPlayerProfile}
                                onSessionPlayerProfileChange={handleSessionPlayerProfileChange}
                                npcNames={attributeNpcNames}
                                documentPlayerName={
                                    (controller.presetData?.world?.player as { name?: string } | undefined)
                                        ?.name || null
                                }
                                documentPlayerGender={
                                    (controller.presetData?.world?.player as { gender?: string } | undefined)
                                        ?.gender || null
                                }
                                documentPlayerAvatarUrl={getPlayerImageUrl(
                                    controller.presetData?.world?.player,
                                ) || null}
                                onHistoryMaybeChanged={() => {
                                    void controller.refreshHistory();
                                }}
                                onPlayerEditableNpcsUpdated={(profiles) => {
                                    setSessionNpcEdits((prev) => mergeIncomingNpcProfiles(
                                        profiles as PlayerEditableNpc[],
                                        prev,
                                    ));
                                }}
                            />
                            <QuestsPanel
                                isOpen={activePlayPanel === 'quests'}
                                onClose={() => setActivePlayPanel(null)}
                                quests={quests}
                                loading={questsLoading}
                                refreshing={questsRefreshing}
                                error={questsError}
                            />
                            <SystemsPanel
                                isOpen={activePlayPanel === 'systems'}
                                onClose={() => setActivePlayPanel(null)}
                                morePromptForms={morePromptForms}
                                openingRoutes={openingRoutes}
                                currentOpeningRouteId={openingRouteId || openingRoutes[0]?.id || ''}
                                initialWorldBookEntries={systemWorldBookEntries}
                                initialWritingStyle={systemWritingStyle}
                                initialPersonaBlocks={systemPersonaBlocks}
                                onPersistSystemConfig={handlePersistSystemConfig}
                                routeChangeDisabled={controller.isReplay || controller.isStartingGame}
                            />
                        </>
                    ) : null}

                    <GameStartWizard
                        isOpen={showOpeningSchemeWizard}
                        title={controller.presetData?.world?.title || '选择开场'}
                        routes={openingRoutes}
                        schemePickOnly
                        defaultPlayerName={
                            resolvePlayerDisplayName([
                                sessionPlayerProfile?.name,
                                (controller.presetData?.world?.player as { name?: string } | undefined)?.name,
                            ]) || GAME_START_UE_COPY.fallbackPlayerName
                        }
                        defaultGender={normalizeGameStartGender(
                            sessionPlayerProfile?.gender
                            || (controller.presetData?.world?.player as { gender?: string } | undefined)?.gender,
                        )}
                        isLoading={controller.isStartingGame}
                        onConfirm={(config) => {
                            void commitGameStartAndBegin(config);
                        }}
                    />

                    {/* 存档弹窗 */}
                    <SaveModal
                        isOpen={isSaveOpen}
                        onClose={() => setIsSaveOpen(false)}
                        sessionId={sessionId}
                        fileId={fileId}
                        defaultSaveMode={defaultSaveMode}
                    />

                    {/* 读取存档（游戏内也复用同一列表界面，并允许“空位新建”） */}
                    <LoadSaveListModal
                        isOpen={isLoadSaveOpen}
                        onClose={() => setIsLoadSaveOpen(false)}
                        fileId={fileId}
                        onPreview={async (item) => {
                            try {
                                if (!fileId) return setPreviewItem(item);
                                const resp = await savesApi.getDetail(item.saveId, fileId);
                                const detail = resp.data;
                                setPreviewItem({ saveId: detail.saveId, summaryText: detail.summaryText, createdAt: detail.createdAt });
                            } catch {
                                setPreviewItem(item);
                            }
                        }}
                        allowCreateSlot={true}
                        onCreateSlotClick={() => {
                            // 从“读取存档”入口进入：让用户选择新建或覆盖
                            setIsLoadSaveOpen(false);
                            setDefaultSaveMode(undefined);
                            setIsSaveOpen(true);
                        }}
                    />
                    <SavePreviewModal
                        isOpen={!!previewItem}
                        onClose={() => setPreviewItem(null)}
                        item={previewItem}
                        onLoad={() => {
                            // 游戏内“从存档开始”通常用于从详情页；在游戏内这里仅做预览关闭
                            setPreviewItem(null);
                        }}
                    />

                    {/* 请求超时弹窗 */}
                    {renderErrorModal(
                        controller.requestTimeoutVisible,
                        t('galgame.requestTimeout'),
                        t('galgame.networkBusy'),
                        {
                            confirmText: t('galgame.retry'),
                            cancelText: t('galgame.cancel'),
                            primaryType: "confirm",
                            onConfirm: async () => {
                                await controller.handleRetryLastRequest();
                            },
                            onCancel: async () => {
                                controller.setRequestTimeoutVisible(false);
                                await controller.refreshHistory();
                                if (typeof window !== "undefined") {
                                    window.location.reload();
                                }
                            },
                        }
                    )}

                    {/* KK币不足提示 */}
                    {renderErrorModal(
                        controller.insufficientDiamondsVisible && !isRechargeModalOpen,
                        t('galgame.insufficientKkCoins'),
                        t('galgame.insufficientKkCoinsMessage'),
                        {
                            confirmText: t('galgame.goRecharge'),
                            cancelText: t('galgame.cancel'),
                            primaryType: "confirm",
                            onConfirm: () => {
                                controller.setInsufficientDiamondsVisible(false);
                                setIsRechargeModalOpen(true);
                            },
                            onCancel: () => {
                                controller.setInsufficientDiamondsVisible(false);
                            },
                        }
                    )}

                    <RechargeModal
                        isOpen={isRechargeModalOpen}
                        onClose={handleRechargeClose}
                        onRecharge={handleRecharge}
                        fixedTab="diamonds"
                        constrainToGameViewport
                    />

                    {/* 一般请求错误弹窗 */}
                    {renderErrorModal(
                        controller.errorModalVisible,
                        t('galgame.requestError'),
                        controller.errorMessage,
                        {
                            confirmText: t('galgame.retry'),
                            cancelText: t('galgame.cancel'),
                            primaryType: "confirm",
                            onConfirm: async () => {
                                await controller.handleRetryLastRequest();
                            },
                            onCancel: async () => {
                                controller.setErrorModalVisible(false);
                                await controller.refreshHistory();
                                if (typeof window !== "undefined") {
                                    window.location.reload();
                                }
                            },
                        }
                    )}

                    {/* 回放结束提示（退出按钮） */}
                    {controller.isReplay && controller.replayFinished && (
                        <div className={replayModalStyles.endMask}>
                            <div className={replayModalStyles.endCard}>
                                <div className={replayModalStyles.endHeader}>
                                    <div className={replayModalStyles.endTitle}>{t('galgame.replayEnded')}</div>
                                </div>
                                <div className={replayModalStyles.endBody}>{t('galgame.thanksForWatching')}</div>
                                <div className={replayModalStyles.endFooter}>
                                    <button
                                        className={`${replayModalStyles.btn} ${replayModalStyles.btnSecondary}`}
                                        onClick={controller.handleExitGame}
                                    >{t('galgame.exit')}</button>
                                </div>
                            </div>
                        </div>
                    )}

                    {/* 删除存档确认弹窗（游戏内，保持与 Settings 弹窗相同比例） */}
                    <GameConfirmModal
                        isOpen={isDeleteConfirmOpen}
                        onConfirm={handleConfirmDeleteSession}
                        onCancel={() => setIsDeleteConfirmOpen(false)}
                        title={t('galgame.restartGame')}
                        message={t('galgame.confirmRestart')}
                        confirmText={t('galgame.confirmRestartBtn')}
                        cancelText={t('galgame.cancel')}
                    />

                    {/* 导出同名草稿覆盖确认（叠在导出弹窗之上） */}
                    <GameConfirmModal
                        isOpen={Boolean(overwriteDraftConfirm)}
                        overlayZIndex={3500}
                        onConfirm={() => {
                            if (!overwriteDraftConfirm) return;
                            const payload = overwriteDraftConfirm;
                            setOverwriteDraftConfirm(null);
                            void handleExportVisualNovel({ ...payload, overwrite: true });
                        }}
                        onCancel={() => setOverwriteDraftConfirm(null)}
                        title={t('galgame.overwriteDraftTitle')}
                        message={t('galgame.overwriteDraftMessage')}
                        confirmText={t('galgame.overwriteDraftConfirm')}
                        cancelText={t('galgame.cancel')}
                    />
                </div>
            </div>
        </>
    );
};

export default Galgame;
