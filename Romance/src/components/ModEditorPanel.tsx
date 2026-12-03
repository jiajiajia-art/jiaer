import ModRoomTreeEditor from "./ModRoomTreeEditor";
import FactionsEditor from "./FactionsEditor";
import ModuleAiCompleteControls, { type ModuleAiContentSnapshot } from "./ModuleAiCompleteControls";
import { shouldOfferExtractFromSettings, type ModuleAiWorldContext } from "../lib/moduleAiComplete";
import {
  useDraft,
  fmtDraftTime,
  peekDraft,
  writeSavedVersionAt,
  resolveSavedVersionAt,
  shouldSoftContinueDraft,
  markDraftSoftContinue,
  clearDraftSoftContinue,
  type DraftCursor,
} from "../lib/useDraft";
import { Avatar, Modal } from "./ui";
import { loadConfig } from "../lib/store";
import { speakOut, synthSpeech, ttsAvailable } from "./phone/screenShare";
import AiRoutePicker from "./AiRoutePicker";
import { fmtRoutePriceBadge, useAiRoutes } from "../lib/platformAiRoutes";
import { hasPlatformPlayAuth } from "../lib/platformPlayAi";
import { completeViaPlatform } from "../lib/platformWorldGenAi";
import { friendlyAIError } from "../lib/aiError";
import { createContext, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { scrollActiveTabIntoContainer } from "../lib/modEditorStepsScroll";
import { importModJson, useMods, validateMod } from "../mods/registry";
import { applyPlatformThemeToMod, patchWorldTheme, readWorldThemeHint } from "../lib/worldTheme";
import { fetchPlatformGameTheme, fetchPlatformThemeTags, type PlatformThemeTag } from "../lib/platformThemeTags";
import WorldThemeFields from "./WorldThemeFields";
import DraftConflictChoice from "./DraftConflictChoice";
import { IconClock } from "../lib/icons";
import { readRomancePlatformDraftId } from "../lib/platformRomanceDraft";
import {
  AUTHOR_PREVIEW_END,
  AUTHOR_PREVIEW_FATAL,
  assessAuthorPreview,
  assessAuthorRequiredFields,
  isAuthorPreview,
  requestAuthorPreview,
  type AuthorPreviewSession,
  type AuthorRequiredIssue,
} from "../lib/authorPreview";
import {
  assessRomancePublishReady,
  isPublishCoverError,
  type RomancePublishReadyIssue,
} from "../lib/romancePublishReady";
import type { Mod, ModKind, PromptFragments, TermKey } from "../mods/types";
import type { Option } from "../game/data";
import type { Dir, PersonContent, RoomContent } from "../worlds/star2005/content";
import ModBgmEditor from "./ModBgmEditor";
import { locationBgmOptions } from "../lib/modMusic";
import { PLATFORM_AUDIO } from "../game/platformAudio";
import { useGame } from "../store/gameCtx";
import ModTravelEditor from "./ModTravelEditor";
import StartDateSelects from "./StartDateSelects";
import ModAvatarPoolsEditor from "./ModAvatarPoolsEditor";
import ModCarsEditor from "./ModCarsEditor";
import SlotDataEditor from "./DataForm";
import { ModGigsEditor, ModMealsEditor, ModPregnancyEditor, packAttrKeys } from "./ModPackEditors";
import { contractsStarter, projectsStarter, industryStarter, imageCrisisStarter } from "../lib/packStarters";
import { METRIC_ROLES } from "../game/metricBind";
import { STAT_LABELS, RAW_STAT_LABELS, ALL_STAT_KEYS } from "../game/data";
import { perkKeyOptions } from "../game/perkKeys";
import ModWorldBookEditor from "./ModWorldBookEditor";
import ModRelationsEditor from "./ModRelationsEditor";
import ImagePicker from "./ImagePicker";
import {
  workImageGenFromParts,
  workImageSettingsOf,
  type EditorImagePromptParts,
  type WorkImageGenBinding,
} from "../lib/editorImagePrompts";
import { blankWorldBookEntry, foldLoreFestivalsIntoWorldBook, worldBookMissingDepsErrors } from "../lib/worldBookDeps";
import {
  CANONICAL_PLAYER_AFF_ID,
  collectProtagonistAffTargetIds,
  foldPlayerAffToIntoInit,
  isProtagonistAffTargetId,
  protagonistAffOptionLabel,
  readCreationProtagonistName,
  resolveNpcTowardPlayer,
  resolveProtagonistDisplayName,
} from "../lib/npcTowardPlayer";
import { DraftRefsContext } from "./draftRefsContext";
import { buildDraftRefs } from "../lib/draftRefs";
import { authorFactionsOf } from "../lib/authorFactions";
import { valueSources } from "../game/valueSources";
import { workMetricKeys } from "../lib/gameRulePresets";
import { keywordTexts } from "../lib/worldBookKeywords";
import {
  humanizeSaveError,
  prepareModForSave,
  healAttrRefs,
  healFactionRefs,
  resolveSaveErrorJump,
} from "../lib/modSaveHeal";
import FixedEventsPanel, { CounterNamesList, collectCounterNames } from "./FixedEventsPanel";
import EndingsPanel from "./EndingsPanel";
import ModIncomeEditor from "./ModIncomeEditor";
import ModOpeningEditor, { ModCoverEditor } from "./ModOpeningEditor";
import { coverDisplayUrl } from "./Cover";
import OpeningStyleStudio from "./OpeningStyleStudio";
import ModTrainingsEditor from "./ModTrainingsEditor";
import ModActsEditor from "./ModActsEditor";
import ModScheduleEditor from "./ModScheduleEditor";
import ModRulesEditor from "./ModRulesEditor";
import ModTuningEditor from "./ModTuningEditor";
import ModEconomyRulesPanel from "./ModEconomyRulesPanel";
import {
  GROW_MODULE_META,
  GROW_TUNING_SUB_META,
  type GrowModuleId,
  type GrowTuningSubId,
  isGrowEnabled,
  isGrowModuleOn,
  setGrowEnabled,
  clearGrowModule,
  enableGrowModule,
  ensureGrowScheduleCats,
} from "../game/growModules";
import { isTuningModuleOn, clearTuningModule, enableTuningModule, pruneTuningSlot } from "../game/tuningModules";
import TimelineEditor from "./TimelineEditor";
import { worksMarkPreview } from "../lib/worksChip";
import NpcTagsPicker from "./NpcTagsPicker";
import type { StartFaction } from "../game/data";
import ModCreationFieldsEditor from "./ModCreationFieldsEditor";
import { normalizeGenderOptions } from "../game/creationSystemFields";
import ModThemeEditor from "./ModThemeEditor";
import AddPlayModModal from "./AddPlayModModal";
import toast from "react-hot-toast";
import { improperPersonNameReason, inPhoneContacts, mergeGeneratedNpcRows, phoneContactsPatch, sanitizeNpcFactionId, sanitizeNpcFactionStance } from "../lib/personName";
import { STANCE_LABEL } from "../game/factions";
import type { FactionStance } from "../lib/types";
import { sanitizeModStrings } from "../lib/sanitizeModStrings";
import { applyScriptTone, consolidateScriptTone, readScriptTone } from "../lib/scriptTone";
import { clampWritingStyleIds } from "../../../src/lib/galgame/writingStylePresets";
import WritingStylePresetPicker from "./WritingStylePresetPicker";
import {
  isModDescOverLimit,
  isScriptToneOverLimit,
  MOD_DESC_MAX,
  modDescLen,
  SCRIPT_TONE_MAX,
  scriptToneLen,
  validateModBasicInfoLimits,
} from "../lib/modBasicInfoLimits";
import { readFunloomAuthorLabel } from "../lib/platformAvatarLibrary";
import {
  orphanedAutoPlayDeps,
  playModsDependingOn,
  summarizePlayModDeps,
} from "../lib/playModDepsSummary";
import {
  catalogBySlug,
  makeInstallFromCatalog,
  missingPlayModDepNames,
  pickPlayModOpenConfig,
  recommendPlayModsFromSetting,
  resolveInstalledEditorPanels,
  resolvePlayModInstallChain,
  syncFeaturesFromPlayModInstalls,
  type PlayModEditorPanelId,
} from "../mods/playModCatalog";
import GameRulesEditor from "./GameRulesEditor";
import PublishReviewModal from "./PublishReviewModal";
import GigConfigEditor from "./GigConfigEditor";
import CreatorAssetLibrary from "./CreatorAssetLibrary";
import type { RomancePublishInput, RomancePublishResult } from "../lib/platformRomanceDraft";
import StorylinesEditor, { StorylineAddButton } from "./StorylinesEditor";
import SidelinesEditor, { SidelineAddButton } from "./SidelinesEditor";
import PlotLinesTabs from "./PlotLinesTabs";
import PhoneAppsEditor from "./PhoneAppsEditor";
import NavTabsModEditor from "./NavTabsModEditor";
import type { PlaySlot } from "../lib/types";
import { Dirty, EmptyState, FieldErr, Help, ScopeBanner, useConfirm } from "./EditorKit";
import { IconCheck, IconRedo, IconSpark, IconUndo, IconVolume, StatusMark } from "../lib/icons";

/* 模组可视化编辑器：无需手写 JSON 即可新建 / 编辑用户模组的常用槽位。
 * 保存走 importModJson（与 JSON 导入同一套校验），在下次开新局时生效。 */

const ID_RE = /^[a-z0-9][a-z0-9_-]{1,40}$/;
const VER_RE = /^\d+\.\d+\.\d+([-+].*)?$/;
/** 功能注释：校验兼容旧稿 2005-01-03；写入统一走 StartDateSelects → YYYY.MM.DD */
const DATE_RE = /^\d{4}[-./]\d{2}[-./]\d{2}$/;

/** 底栏页签术语键（编辑器同步写入；档案/支线是本体入口，不进底栏术语） */
const NAV_TAB_TERMS: { k: TermKey; label: string }[] = [
  { k: "tabWorld", label: "页签 · 世界" }, { k: "tabIndustry", label: "页签 · 行业" }, { k: "tabNpc", label: "页签 · 人物" },
  { k: "tabPhone", label: "页签 · 手机" }, { k: "tabImage", label: "页签 · 形象" },
];
const inp = "w-full min-w-0 rounded-xl border border-line bg-paper-2 px-3 py-2 text-[13px] text-ink shadow-[inset_0_1px_2px_rgba(0,0,0,0.12)] transition placeholder:text-ink-soft/60 hover:border-ink-soft/40 focus:border-jade focus:outline-none focus:ring-2 focus:ring-jade/20";
const btn = "inline-flex items-center gap-1 rounded-full border border-line bg-paper px-3 py-1.5 text-[12px] font-semibold text-ink transition hover:border-jade hover:bg-jade/5 hover:text-jade active:scale-[0.98] disabled:opacity-40";
const lbl = "mb-1 block text-[11px] font-semibold tracking-wide text-ink-soft";
/** 功能注释：人物卡专用更紧凑的输入/标签，避免整页表单被人物区撑得过空 */
const inpNpc = "w-full min-w-0 rounded-lg border border-line bg-paper-2 px-2.5 py-1.5 text-[12.5px] text-ink shadow-[inset_0_1px_2px_rgba(0,0,0,0.1)] transition placeholder:text-ink-soft/60 hover:border-ink-soft/40 focus:border-jade focus:outline-none focus:ring-2 focus:ring-jade/20";
const lblNpc = "mb-0.5 block text-[10.5px] font-semibold tracking-wide text-ink-soft";
const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9_-]+/g, "-").replace(/^-+|-+$/g, "");
const shortId = (p: string) => `${p}${Date.now().toString(36).slice(-4)}${Math.random().toString(36).slice(2, 4)}`;

export function blankMod(kind: ModKind): Mod {
  // 功能注释：新建世界默认开局资金 0、货币名「元」，预览不因资金缺项拦截；创作者可改名称
  return {
    id: "", name: "", version: "0.1.0", author: "", description: "", kind,
    dependencies: kind === "addon" ? ["ent"] : [],
    content: kind === "world" ? { startMoney: 0, moneyLabel: "元" } : {},
  };
}

/* 编辑器分组：玩法并入①基础；外观归「④ 美化」。
 * 功能注释：不再提供「全部」页签与独立「玩法 Mod」页；默认停在「① 基础」。搜索关键词仍可跨分组命中区块。 */
const GROUPS = [
  { k: "base", label: "① 基础", hint: "作品封面、名称与简介、系统提示词、时间与推进、头像、建角、地点、音乐、已添加的玩法、底栏 DIY" },
  { k: "role", label: "② 角色", hint: "开局人物（关系档位由平台统一；表白、婚礼门槛在「① 基础 · 建角 · 关系玩法」）" },
  { k: "story", label: "③ 推进", hint: "世界书、固定 / 首次事件（含支线）、剧情线（主线 · 结局）" },
  { k: "look", label: "④ 美化", hint: "手机外观、皮肤美化、开场页外观" },
  { k: "pack", label: "本包内容", hint: "只列出这个叠加包里实际写了内容的区块；要加别的内容，去其他分组找" },
] as const;
const STEPS = GROUPS.filter((x) => x.k !== "pack");
type GroupKey = (typeof GROUPS)[number]["k"];
const GroupCtx = createContext<{ cur: GroupKey; q: string }>({ cur: "base", q: "" });

/* 各分组里「已填写内容」的区块数，显示在分组页签上，一眼看出哪里还没动过 */
const has = (x: unknown) => Array.isArray(x) ? x.length > 0 : x && typeof x === "object" ? Object.keys(x).length > 0 : x !== undefined && x !== "";
function groupFilled(c: Mod["content"], skinOn = false): Record<Exclude<GroupKey, "pack">, number> {
  const n = (...xs: boolean[]) => xs.filter(Boolean).length;
  return {
    base: n(
      has(c.cover),
      !!readScriptTone(c.prompt),
      has(c.startDate) || has(c.travel?.apPerTurn) || has(c.travel?.advanceUnit),
      has(c.avatars),
      has(c.customAttrs) || has(c.creation?.fields) || has(c.creation?.builtin) || c.startMoney !== undefined,
      has(c.creation?.paths),
      has(c.startRoom) || has(c.rooms),
      has(c.bgm) || has(c.audioRefs) || has(c.platformAudioRefs),
      has(c.playModInstalls),
      has(c.navTabs) || has(c.navSize) || NAV_TAB_TERMS.some(({ k }) => !!c.terms?.[k]),
      has(c.travel) || has(c.cars),
      has(c.gigs) || has(c.gigPrices) || has(c.contracts) || has(c.projects) || has(c.industry),
      has(c.imageCrisis) || has(c.weeklyPaper) || has(c.meals) || has(c.titles) || has(c.relations),
    ),
    role: n(has(c.npcs), has(c.contacts)),
    story: n(
      has(c.worldBook), has(c.fixedEvents) || has(c.events) || has(c.sidelines),
      has(c.storylines) || has(c.endings) || has(c.timeLimit) || has(c.gradeDims) || has(c.tuning?.economy),
      isGrowEnabled(c), has(c.schedule?.cats), has(c.trainings), has(c.sideJobs) || has(c.weekendActs),
      has(c.bills), has(c.income), has(c.gameRules), has(c.tuning),
    ),
    look: n(
      has(c.phoneAppsCfg),
      has(c.theme),
      has(c.opening),
      has(c.lookRules),
      skinOn,
    ),
  };
}
const isTextField = (t: EventTarget | null) => t instanceof HTMLElement && (t.isContentEditable || t.tagName === "TEXTAREA" || t.tagName === "SELECT" || (t.tagName === "INPUT" && !["checkbox", "radio", "button", "range", "color", "file"].includes((t as HTMLInputElement).type)));

/* on：本区块在这个模组里写了内容（「本包内容」视图只列这些） */
function Section({ g, title, hint, count, children, defaultOpen, collapsed, on, target, onAdd, headerControl }: { g: Exclude<GroupKey, "pack">; title: string; hint?: string; count?: number; children: ReactNode; defaultOpen?: boolean; collapsed?: boolean; on?: boolean; target?: string; onAdd?: () => void; headerControl?: ReactNode }) {
  const { cur, q } = useContext(GroupCtx);
  const s = String(q ?? "").trim().toLowerCase();
  // 功能注释：有搜索词时跨分组展示命中项；无搜索时只显示当前分组（本包内容另按 on）
  if (s ? !(title + (hint ?? "")).toLowerCase().includes(s) : cur === "pack" ? !on : cur !== g) return null;
  // 功能注释：当前分组 / 搜索命中 / 本包内容一览时默认展开，避免叠包作者还要逐块点开
  const open = defaultOpen || !!s || (!collapsed && (cur === g || cur === "pack"));
  return (
    <details data-author-section={target} open={open || undefined} className="group solid-sheet relative overflow-hidden rounded-2xl border border-line bg-paper transition open:border-line">
      <summary className={`flex cursor-pointer list-none items-start gap-2 px-3 py-2 transition hover:bg-paper-2 ${onAdd ? "pr-28" : ""}`}>
        <span aria-hidden className={`mt-[7px] h-1.5 w-1.5 shrink-0 rounded-full ${on ? "bg-jade" : "bg-line"}`} />
        <span className="min-w-0 flex-1">
          <span className="flex items-center gap-2">
            <span className="text-[14px] font-bold text-ink">{title}</span>
            {headerControl}
            {!!count && <span className="grid h-5 min-w-5 place-items-center rounded-full bg-coral px-1.5 text-[11px] font-black leading-none text-white shadow-sm">{count}</span>}
          </span>
          {hint && <span className="mt-0.5 block text-[11.5px] leading-snug text-ink-soft group-open:whitespace-normal line-clamp-1 group-open:line-clamp-none">{hint}</span>}
        </span>
        <span aria-hidden className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[13px] text-ink-soft transition group-open:rotate-90 group-hover:bg-paper-2">›</span>
      </summary>
      <div className={children ? `border-t border-line/60 ${g === "role" ? "space-y-1.5 px-2.5 py-2" : "space-y-2 px-3 py-2.5"}` : "hidden"}>
        {onAdd && <button type="button" className="absolute right-4 top-3 rounded-full border border-line bg-paper px-2 py-1 text-[11.5px] font-semibold text-ink" aria-label={`新增${title}条目`} onClick={onAdd}>＋ 新增</button>}
        {children}
      </div>
    </details>
  );
}


/** 功能注释：同一玩法包内的子面板——轻量折叠，避免每个子项再占一张大 Section 把包拆散 */
function PackSub({ title, hint, count, on, children, defaultOpen }: {
  title: string; hint?: string; count?: number; on?: boolean; children: ReactNode; defaultOpen?: boolean;
}) {
  return (
    <details open={defaultOpen || undefined} className="group/packsub rounded-xl border border-line/70 bg-paper-2/40 open:bg-paper">
      <summary className="flex cursor-pointer list-none items-start gap-2 px-3 py-2.5 transition hover:bg-paper-2">
        <span aria-hidden className={`mt-[6px] h-1.5 w-1.5 shrink-0 rounded-full ${on ? "bg-jade" : "bg-line"}`} />
        <span className="min-w-0 flex-1">
          <span className="flex items-center gap-2">
            <span className="text-[13px] font-bold text-ink">{title}</span>
            {!!count && <span className="grid h-5 min-w-5 place-items-center rounded-full bg-coral/90 px-1.5 text-[10px] font-black leading-none text-white">{count}</span>}
          </span>
          {hint ? <span className="mt-0.5 block text-[11px] leading-snug text-ink-soft">{hint}</span> : null}
        </span>
        <span aria-hidden className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center text-[12px] text-ink-soft transition group-open/packsub:rotate-90">›</span>
      </summary>
      <div className="space-y-2.5 border-t border-line/50 px-3 py-2.5">{children}</div>
    </details>
  );
}

const GROUP_KEYS = new Set<string>(GROUPS.map((g) => g.k));

export default function ModEditorPanel({ onPublish, initial, isNew, onClose, onAiChat, onReturnToBookshelf, initialGroup, onLiveChange, onChromeChange, onCommitted, resumeDraftChoice, savedVersionAt: savedVersionAtProp, fluid, localDraftKey }: {
  initial: Mod;
  isNew: boolean;
  onClose: (savedName?: string, savedId?: string) => void;
  onAiChat?: (m: Mod) => void;
  /** 创作向导第 2 步：返回第 1 步改设定（不放弃当前编辑草稿） */
  onReturnToBookshelf?: () => void;
  /**
   * 功能注释：仅「继续填写草稿」后由上层传入；有待选草稿时禁止用它抢先跳到上次填写位置。
   */
  initialGroup?: string;
  /**
   * 功能注释：编辑中可回传最新剧本供预览等；禁止把未保存填写写成「已保存作品」会话基线。
   */
  onLiveChange?: (m: Mod) => void;
  /** 功能注释：分区切换时通知向导（未选草稿前不报上次停留位） */
  onChromeChange?: (snap: { group: string }) => void;
  /** 功能注释：用户点保存成功后回传，供向导把会话基线更新为已保存版本 */
  onCommitted?: (m: Mod) => void;
  /**
   * 功能注释：入口已替用户选过版本时跳过弹窗：continue 加载草稿+位置，saved 用已保存并从开头开始。
   */
  resumeDraftChoice?: "continue" | "saved" | null;
  /**
   * 功能注释：已保存版本的时间兜底（如向导会话 updatedAt）；本机有记下的保存时刻时优先用记下的。
   */
  savedVersionAt?: number | null;
  /**
   * 功能注释：生成世界流式宽——手机 100% 设备宽，PC 最大 1200 居中。
   * 默认仍锁 1200 最小宽供桌面模组库（非生成世界入口）。
   */
  fluid?: boolean;
  /**
   * 功能注释：平台书架续编时传入稳定草稿键（如 mod.platform.{fileId}），整次编辑不随 isNew/persisted 改键，避免串稿。
   */
  localDraftKey?: string;
  /**
   * 功能注释：提交发布审核；上层负责先把已保存正文落平台再调发布接口。未传则不显示「发布」。
   */
  onPublish?: (input: RomancePublishInput) => Promise<RomancePublishResult>;
}) {
  // 功能注释：有平台键则全程固定；否则仍按「新建 → new / 已落库 → mod.id」
  const resolveLocalDraftKey = (persistedNow: boolean, modId: string) =>
    localDraftKey || `mod.${persistedNow ? modId : "new"}`;
  const { mods } = useMods();
  const { game } = useGame();
  /**
   * 功能注释：fluid = 生成世界 / 作者态。精简基本信息入口（藏版本/作者/图标/类型/底座依赖），
   * 模组库高级入口仍用完整表单。底层字段一律保留，不因隐藏而清空。
   */
  const authorSimplify = !!fluid;
  /**
   * 功能注释：仅新建作品绑当前账号作者、补全空 id / 版本；编辑旧作绝不覆盖原作者与原 id。
   * 用 ref 保证 baseline 与首屏 m 同一份，避免进页即 dirty。
   */
  const bootModRef = useRef<Mod | null>(null);
  /** 功能注释：进编辑器前的原稿快照；打开时清理过脏属性条件则以它作 baseline，让作者看到「未保存」并保存落地 */
  const bootRawRef = useRef<string | null>(null);
  const bootHealNotesRef = useRef<string[]>([]);
  if (!bootModRef.current) {
    let boot = sanitizeModStrings(structuredClone(initial));
    if (isNew) {
      if (!String(boot.author ?? "").trim()) {
        const label = readFunloomAuthorLabel();
        if (label) boot = { ...boot, author: label };
      }
      if (!String(boot.id ?? "").trim()) {
        boot = { ...boot, id: `ai-${Date.now().toString(36)}` };
      }
      if (!VER_RE.test(String(boot.version ?? ""))) {
        boot = { ...boot, version: "0.1.0" };
      }
    }
    // 功能注释：进编辑器就把旧「详细设定 / 节日」并入世界书，只留一处可编辑
    boot = { ...boot, content: foldLoreFestivalsIntoWorldBook(boot.content) };
    // 功能注释：打开即清理属性 / 势力脏数据（引用内置属性或不存在势力的条件与效果直接删除）
    const raw = JSON.stringify(boot);
    const cleaned = structuredClone(boot);
    const healNotes = cleaned.content
      ? [...healAttrRefs(cleaned.content), ...healFactionRefs(cleaned.content)]
      : [];
    if (healNotes.length) {
      bootRawRef.current = raw;
      bootHealNotesRef.current = healNotes;
      boot = cleaned;
    }
    bootModRef.current = boot;
  }
  const [baseline, setBaseline] = useState(() => bootRawRef.current ?? JSON.stringify(bootModRef.current!));
  useEffect(() => {
    if (bootHealNotesRef.current.length) toast(`${bootHealNotesRef.current.join("；")}。保存后生效。`, { id: "mod-attr-heal", duration: 6000 });
  }, []);
  const [m, setMRaw] = useState<Mod>(() => bootModRef.current!);
  // 功能注释：C0.2 当前作品世界题材（清单可选字段）；安装玩法 / 应用时用来提示适用题材不一致
  const worldTheme = useMemo(() => readWorldThemeHint(m), [m]);
  // 功能注释：平台公共题材只拉一次（lib 内缓存 / 去重），同时供题材下拉、玩法商店与手机应用的「适用题材」解析共用
  const [platformThemeTags, setPlatformThemeTags] = useState<PlatformThemeTag[]>([]);
  useEffect(() => {
    let cancelled = false;
    void fetchPlatformThemeTags().then((list) => { if (!cancelled) setPlatformThemeTags(list); });
    return () => { cancelled = true; };
  }, []);
  const enabledThemeTags = platformThemeTags.length ? platformThemeTags : undefined;
  // 保存后留在编辑器：persisted = 已写入过模组库（id 从此锁定）；savedName 用于返回时提示
  const [persisted, setPersisted] = useState(!isNew);
  const [savedName, setSavedName] = useState<string>();
  const [savedId, setSavedId] = useState<string>();
  const [savedTip, setSavedTip] = useState(false);
  const [savedAt, setSavedAt] = useState<number | null>(null);
  const [previewFatal, setPreviewFatal] = useState<string[]>([]);
  const [requiredGate, setRequiredGate] = useState<{
    action: "预览" | "保存并离开" | "发布";
    issues: Array<AuthorRequiredIssue | RomancePublishReadyIssue>;
  } | null>(null);
  // —— 撤销 / 重做：连续输入（700ms 内）合并为一步；rev 变化时重挂表单，让各子编辑器的本地输入框同步 ——
  const hist = useRef<{ past: Mod[]; future: Mod[]; at: number }>({ past: [], future: [], at: 0 });
  const [rev, setRev] = useState(0);
  const liveCb = useRef(onLiveChange);
  liveCb.current = onLiveChange;
  const setM = (next: Mod) => {
    const h = hist.current; const now = Date.now();
    if (now - h.at > 700 || !h.past.length) { h.past.push(m); if (h.past.length > 100) h.past.shift(); }
    h.at = now; h.future = [];
    setMRaw(next);
    liveCb.current?.(next);
  };
  // 功能注释：平台书架续编时，把平台作品题材补进清单（只补缺，不覆盖创作者已写）；每个作品只取一次
  const mLatestRef = useRef(m);
  mLatestRef.current = m;
  const setMLatestRef = useRef(setM);
  setMLatestRef.current = setM;
  useEffect(() => {
    const fileId = readRomancePlatformDraftId();
    if (!fileId) return;
    const cur = mLatestRef.current;
    const hint = readWorldThemeHint(cur);
    if (hint.themeTagIds.length > 0 && hint.themeLabel) return;
    let cancelled = false;
    void fetchPlatformGameTheme(fileId).then((theme) => {
      if (cancelled || !theme) return;
      const latest = mLatestRef.current;
      const next = applyPlatformThemeToMod(latest, theme);
      if (next !== latest) setMLatestRef.current(next);
    });
    return () => { cancelled = true; };
  }, []);
  const lockId = (x: Mod) => (persisted && x.id !== m.id ? { ...x, id: m.id } : x);
  const undo = () => { const h = hist.current; const prev = h.past.pop(); if (!prev) return; h.future.push(m); h.at = 0; const n = lockId(prev); setMRaw(n); liveCb.current?.(n); setRev((r) => r + 1); };
  const redo = () => { const h = hist.current; const next = h.future.pop(); if (!next) return; h.past.push(m); h.at = 0; const n = lockId(next); setMRaw(n); liveCb.current?.(n); setRev((r) => r + 1); };
  const rootRef = useRef<HTMLDivElement>(null);
  /** 功能注释：把会话/草稿里的分区名收成现行 GroupKey；旧「玩法」页并入基础 */
  const normalizeGroup = (raw?: string | null): GroupKey => {
    const boot =
      raw === "ext" || raw === "play" ? "base"
      : raw === "world" || raw === "all" ? "base"
      : raw === "grow" ? "story"
      : raw;
    if (boot && GROUP_KEYS.has(boot)) return boot as GroupKey;
    return initial.kind === "addon" && Object.keys(initial.content ?? {}).length ? "pack" : "base";
  };
  // 功能注释：有待选草稿时先停在表单开头，禁止用 initialGroup 把人送进上次填写位置
  const [group, setGroup] = useState<GroupKey>(() => {
    const conflict = peekDraft<Mod>(
      resolveLocalDraftKey(!isNew, String(initial.id || "new")),
      JSON.stringify(bootModRef.current),
    );
    if (conflict) return "base";
    return normalizeGroup(initialGroup);
  });
  const tabsListRef = useRef<HTMLDivElement>(null);
  const tabBtnRefs = useRef<Partial<Record<GroupKey, HTMLButtonElement | null>>>({});
  const goGroup = (k: GroupKey) => { setGroup(k); setQ(""); rootRef.current?.scrollIntoView({ block: "start", behavior: "smooth" }); };
  // 功能注释：进页 / 切步骤后，把当前 Tab 滚进横向可见区（只滚 tablist，不带动表单横向）
  useLayoutEffect(() => {
    const container = tabsListRef.current;
    const tab = tabBtnRefs.current[group];
    if (!container || !tab) return;
    scrollActiveTabIntoContainer(tab, container, "smooth");
  }, [group]);
  /** 功能注释：必填弹窗点某项 → 切到对应页签、滚到建角字段并高亮；开局资金须落在①基础·建角行。 */
  const [focusAuthorField, setFocusAuthorField] = useState<string | null>(null);
  /** 功能注释：预览必填与发布就绪（含封面/题材）共用定位跳转。 */
  const goRequiredIssue = (issue: AuthorRequiredIssue | RomancePublishReadyIssue) => {
    setRequiredGate(null);
    setGroup(issue.group);
    setQ("");
    setFocusAuthorField(issue.target);
    window.setTimeout(() => {
      const field = rootRef.current?.querySelector<HTMLElement>(`[data-author-field="${issue.target}"]`);
      const section = rootRef.current?.querySelector<HTMLElement>(`[data-author-section="${issue.target}"]`);
      const target = field ?? section;
      target?.scrollIntoView({ block: "center", behavior: "smooth" });
      if (field && (field.tagName === "INPUT" || field.tagName === "TEXTAREA" || field.tagName === "SELECT")) {
        field.focus({ preventScroll: true });
      }
      window.setTimeout(() => setFocusAuthorField((cur) => (cur === issue.target ? null : cur)), 2800);
    }, 60);
  };
  const blockIfRequiredMissing = (action: "预览" | "保存并离开" | "发布") => {
    // 功能注释：预览/离开仍用作者必填；发布额外拦封面与题材，与后端 publish 400 对齐
    const issues = action === "发布"
      ? assessRomancePublishReady(m)
      : assessAuthorRequiredFields(m);
    if (!issues.length) return false;
    setRequiredGate({ action, issues });
    return true;
  };
  const chromeCb = useRef(onChromeChange);
  chromeCb.current = onChromeChange;
  const filled = useMemo(() => groupFilled(m.content, has(m.ext?.skin)), [m.content, m.ext?.skin]);
  const [q, setQ] = useState("");
  const [errors, setErrors] = useState<string[]>([]);
  const [errorsExpanded, setErrorsExpanded] = useState(false);
  /** 功能注释：保存自愈说明（补 id / 停用未挂靠世界书），成功后短时展示，不挡保存 */
  const [healNotes, setHealNotes] = useState<string[]>([]);
  const [confirm, confirmEl] = useConfirm();
  const dirty = JSON.stringify(m) !== baseline;
  const draftCursor: DraftCursor = {
    group,
    scrollY: typeof window !== "undefined" ? window.scrollY || 0 : 0,
  };
  // 本机草稿：编辑中自动缓存。刚进入且与已保存不一致时先问版本；问完前不打开表单、不跳上次位置。
  const localDraftId = resolveLocalDraftKey(persisted, m.id);
  const draft = useDraft<Mod>(localDraftId, m, baseline, dirty, draftCursor);
  const draftChoiceApplied = useRef(false);
  const applyPendingDraft = (row: { value: Mod; cursor?: DraftCursor }, preferInitialGroup?: boolean) => {
    // 功能注释：本机草稿可能早于自愈逻辑；恢复时再 sanitize，避免缺 branches / 脏 opening 拦保存
    const restored = lockId(sanitizeModStrings(structuredClone(row.value)));
    setMRaw(restored);
    liveCb.current?.(structuredClone(restored));
    setRev((r) => r + 1);
    if (row.cursor?.group) setGroup(normalizeGroup(row.cursor.group));
    else if (preferInitialGroup && initialGroup) setGroup(normalizeGroup(initialGroup));
    const y = row.cursor?.scrollY;
    if (typeof y === "number" && y > 0) requestAnimationFrame(() => window.scrollTo(0, y));
    markDraftSoftContinue(localDraftId);
  };
  // 首屏先判断是否已有续写决定，避免自动恢复前挂载版本选择弹窗。
  const automaticDraftChoice = resumeDraftChoice
    ?? (draft.pending && shouldSoftContinueDraft(localDraftId) ? "continue" : null);
  useEffect(() => {
    if (draftChoiceApplied.current || !automaticDraftChoice || !draft.pending) return;
    draftChoiceApplied.current = true;
    if (automaticDraftChoice === "continue") {
      const row = draft.restore();
      if (!row) return;
      applyPendingDraft(row, resumeDraftChoice === "continue");
      return;
    }
    draft.discard();
    clearDraftSoftContinue(localDraftId);
    setGroup(normalizeGroup(null));
    requestAnimationFrame(() => window.scrollTo(0, 0));
    // eslint-disable-next-line react-hooks/exhaustive-deps -- 仅消费当前待恢复草稿
  }, [automaticDraftChoice, draft.pending, resumeDraftChoice]);
  // 功能注释：选完草稿前不把分区报给会话，避免未保存停留位写进作品会话
  useEffect(() => {
    if (draft.pending) return;
    chromeCb.current?.({ group });
  }, [group, draft.pending]);
  const c = m.content;
  const [openWorldBookEntry, setOpenWorldBookEntry] = useState<string | null>(null);
  // 功能注释：每次写入内容时清掉已下线的「几点几分 / 建角自选开局日期」槽，旧稿打开再保存即对齐新产品约定
  const setC = (p: Partial<Mod["content"]>) => {
    const next = { ...m.content, ...p } as Mod["content"] & {
      startTime?: string; dayStart?: string; dayEnd?: string;
    };
    delete next.startTime;
    delete next.dayStart;
    delete next.dayEnd;
    if (next.play) {
      // 功能注释：年龄随日历已内置开启，创作者不再配置；顺带清掉已下线的建角自选开局日期字段
      const play = { ...next.play } as PlaySlot & {
        pickStartDate?: boolean; startDateMin?: string; startDateMax?: string;
      };
      delete play.ageAuto;
      delete play.pickStartDate;
      delete play.startDateMin;
      delete play.startDateMax;
      next.play = Object.keys(play).length ? play : undefined;
    }
    // 功能注释：换地点 AP、推进叙事字数、叙事开关均内置，剥掉旧稿可配残留
    if (next.travel) {
      const { advanceStory: _as, apPerMove: _ap, advanceWords: _aw, ...travel } = next.travel as typeof next.travel & {
        advanceStory?: boolean; apPerMove?: number; advanceWords?: number;
      };
      void _as; void _ap; void _aw;
      next.travel = travel;
    }
    setM({ ...m, content: next });
  };
  const [addPlayOpen, setAddPlayOpen] = useState(false);
  const [assetLibOpen, setAssetLibOpen] = useState(false);
  /* 功能注释：玩法配置面板按已安装 Mod 动态出现；编辑 addon 本体时按其目录声明的面板展示 */
  const playPanels = useMemo(() => {
    if (m.kind === "addon") {
      const cat = catalogBySlug(m.id);
      if (cat) return new Set<PlayModEditorPanelId>(cat.editorPanels);
    }
    return resolveInstalledEditorPanels(c.playModInstalls);
  }, [m.kind, m.id, c.playModInstalls]);
  const showPlay = (panel: PlayModEditorPanelId) => playPanels.has(panel);
  // 功能注释：已装声誉包但缺 imageCrisis 槽时静默补底稿，避免空态再出「用通用模板开始」
  useEffect(() => {
    if (!playPanels.has("imageCrisis") || c.imageCrisis) return;
    setC({ imageCrisis: imageCrisisStarter.starter() as Mod["content"]["imageCrisis"] });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- 只在缺槽时补一次
  }, [playPanels, c.imageCrisis]);
  // 功能注释：「代表作」等娱乐圈人物栏只在演艺事业相关玩法装上后显示
  const showCareerNpcFields =
    showPlay("gigs") || showPlay("contracts") || showPlay("projects") || showPlay("industry");
  // 功能注释：势力块已从地点页撤下；表单列表可含未命名草稿，引用（人物/条件）只认有名字的
  const startFactions: StartFaction[] = Array.isArray(c.creation?.startFactions) ? c.creation!.startFactions! : [];
  const namedFactions = useMemo(
    () => authorFactionsOf({ creation: { startFactions }, factions: c.factions }),
    [startFactions, c.factions],
  );
  const startFactionIds = useMemo(
    () => new Set(namedFactions.map((f) => f.id)),
    [namedFactions],
  );
  // 功能注释：模块 AI 补全 / 提取共用的世界上下文与表单快照（地点名用于势力范围对回）
  const moduleAiCtx: ModuleAiWorldContext = useMemo(() => {
    const roomMap = c.rooms ?? {};
    return {
      title: m.name,
      setting: m.description,
      scriptTone: readScriptTone(c.prompt),
      worldBook: (c.worldBook ?? []).map((w) => ({
        title: w.title,
        keywords: keywordTexts(w.keywords).join("、"),
        content: w.content,
      })),
      rooms: Object.entries(roomMap).map(([id, r]) => ({ id, name: r?.name || id })),
      npcs: (c.npcs ?? []).map((n) => ({ id: n.id, name: n.name || n.id })),
      factions: namedFactions.map((f) => ({ id: f.id, name: f.name })),
      endings: (c.endings ?? []).map((e) => ({ id: e.id, name: e.title || e.id })),
    };
  }, [m.name, m.description, c.prompt, c.worldBook, c.rooms, c.npcs, namedFactions, c.endings]);
  const moduleAiContent: ModuleAiContentSnapshot = useMemo(
    () => ({
      factions: startFactions,
      npcs: c.npcs ?? [],
      rooms: c.rooms ?? {},
      endings: c.endings ?? [],
      startRoom: c.startRoom,
    }),
    [startFactions, c.npcs, c.rooms, c.endings, c.startRoom],
  );
  const applyModuleAiPatch = (patch: Partial<ModuleAiContentSnapshot>) => {
    const next: Partial<Mod["content"]> = {};
    if (patch.factions) {
      next.creation = { ...(c.creation ?? {}), startFactions: patch.factions.length ? patch.factions : undefined } as typeof c.creation;
    }
    if (patch.npcs) next.npcs = patch.npcs;
    if (patch.rooms) next.rooms = patch.rooms;
    if (patch.endings) next.endings = patch.endings.length ? patch.endings : undefined;
    if (Object.keys(next).length) setC(next);
  };
  const offerExtractFromSettings = shouldOfferExtractFromSettings({
    scriptTone: readScriptTone(c.prompt),
    setting: m.description,
    factionCount: startFactions.length,
    npcCount: (c.npcs ?? []).length,
    roomCount: Object.keys(c.rooms ?? {}).length,
    endingCount: (c.endings ?? []).length,
  });
  // 功能注释：势力列表变化时丢掉已失效 factionId，并清掉主线/事件里挂着的失效势力条件，避免剧情志露出 fac_xxx
  useEffect(() => {
    let npcChanged = false;
    const nextNpcs = npcs.map((n) => {
      const cleaned = sanitizeNpcFactionId(n.factionId, startFactionIds);
      const stance = cleaned ? sanitizeNpcFactionStance(n.factionStance) : undefined;
      if (cleaned === (n.factionId?.trim() || undefined) && stance === (n.factionStance || undefined)) return n;
      npcChanged = true;
      return { ...n, factionId: cleaned, factionStance: stance };
    });
    const probe = structuredClone({
      creation: c.creation,
      factions: c.factions,
      storylines: c.storylines,
      sidelines: c.sidelines,
      fixedEvents: c.fixedEvents,
      events: c.events,
      endings: c.endings,
      gameRules: c.gameRules,
      lookRules: c.lookRules,
      cgs: c.cgs,
    }) as typeof c;
    const facNotes = healFactionRefs(probe);
    if (!npcChanged && !facNotes.length) return;
    setC({
      ...(npcChanged ? { npcs: nextNpcs } : {}),
      ...(facNotes.length
        ? {
            storylines: probe.storylines,
            sidelines: probe.sidelines,
            fixedEvents: probe.fixedEvents,
            events: probe.events,
            endings: probe.endings,
            gameRules: probe.gameRules,
            lookRules: probe.lookRules,
            cgs: probe.cgs,
          }
        : {}),
    });
    // 仅跟势力表走；人物手改不在此重扫
    // eslint-disable-next-line react-hooks/exhaustive-deps -- startFactionIds
  }, [startFactionIds]);
  /** 功能注释：按故事设定推荐玩法 mod，须作者点「安装」才写入；绝不自动添加 */
  const playModRecs = useMemo(() => {
    const seed = [m.description, readScriptTone(c.prompt)].filter(Boolean).join("\n");
    return recommendPlayModsFromSetting(seed, c.playModInstalls);
  }, [m.description, c.prompt, c.playModInstalls]);
  const installRecommended = async (slug: string) => {
    const item = catalogBySlug(slug);
    if (!item) return;
    const cur = c.playModInstalls ?? [];
    const depNames = missingPlayModDepNames(item, cur);
    if (depNames.length) {
      if (!(await confirm(`「${item.name}」需要「${depNames.join("、")}」才能正常使用。是否一并添加？`))) return;
    } else if (!(await confirm(`确认添加「${item.name}」？添加后才会出现对应配置区。`))) {
      return;
    }
    const chain = resolvePlayModInstallChain(item, cur);
    let next = [...cur];
    for (const row of chain) {
      if (next.some((x) => x.slug === row.slug)) continue;
      const rowInst = {
        ...makeInstallFromCatalog(row, next.length),
        ...(row.slug !== item.slug ? { autoInstalled: true as const } : {}),
      };
      next = [...next, rowInst];
    }
    const patch: Partial<Mod["content"]> = {
      playModInstalls: next,
      features: syncFeaturesFromPlayModInstalls(next, c.features) as Mod["content"]["features"],
    };
    // 功能注释：刚装上头衔包且尚无表时给一条空白头衔，方便作者从空表填起
    if (chain.some((row) => row.slug === "pack-titles") && !(c.titles && c.titles.length)) {
      patch.titles = [{ id: `t_${Date.now().toString(36).slice(-5)}`, name: "", tier: "青铜", req: {}, desc: "" }];
    }
    // 功能注释：装上养成包即打开总开关，编辑器出现日程/课程等配置；未添加时本体只用推进
    if (chain.some((row) => row.slug === "pack-grow" || row.editorPanels?.includes("grow"))) {
      const grown = setGrowEnabled({ ...c, ...patch }, true);
      patch.growModules = grown.growModules;
      if (grown.schedule) patch.schedule = grown.schedule;
    }
    // 功能注释：装上关系玩法且尚无 relations 槽时给空对象，打开配置面板便于改门槛
    if (chain.some((row) => row.slug === "pack-relations" || row.editorPanels?.includes("relations")) && !c.relations) {
      // 功能注释：空槽即可打开关系配置面板，缺省字段由下游 normalize 补齐
      patch.relations = {} as NonNullable<Mod["content"]["relations"]>;
    }
    // 功能注释：装上声誉包且尚无舆情人设时直接注入底稿，编辑器不再露出「用通用模板开始」
    if (chain.some((row) => row.slug === "pack-image" || row.editorPanels?.includes("imageCrisis")) && !c.imageCrisis) {
      patch.imageCrisis = imageCrisisStarter.starter() as Mod["content"]["imageCrisis"];
    }
    setC(patch);
  };
  /**
   * 功能注释：从作品移除玩法。若仍被其它玩法依赖则强提示；
   * 移除后对「系统自动装入且无人再需要」的依赖二次确认，手动装入的绝不静默删。
   */
  const removePlayInstall = async (slug: string) => {
    const cur = c.playModInstalls ?? [];
    const target = cur.find((x) => x.slug === slug);
    if (!target) return;
    const name = catalogBySlug(slug)?.name || slug;
    const blockers = playModsDependingOn(slug, cur);
    if (blockers.length) {
      if (!(await confirm(
        `「${name}」仍被「${blockers.map((b) => b.name).join("、")}」依赖。移除后它们可能无法正常使用。仍要移除？`,
        { ok: "仍要移除" },
      ))) return;
    } else if (!(await confirm(`从本作品移除「${name}」？已填配置会一并删除。`, { ok: "移除" }))) {
      return;
    }
    let next = cur.filter((x) => x.slug !== slug);
    const orphans = orphanedAutoPlayDeps(next);
    if (orphans.length) {
      const names = orphans.map((o) => catalogBySlug(o.slug)?.name || o.slug).join("、");
      if (await confirm(
        `以下依赖由系统自动添加，且已不再被其它玩法需要：${names}。是否一并移除？（点取消则保留这些依赖）`,
        { ok: "一并移除" },
      )) {
        const drop = new Set(orphans.map((o) => o.slug));
        next = next.filter((x) => !drop.has(x.slug));
      }
    }
    const patch: Partial<Mod["content"]> = {
      playModInstalls: next.length ? next : undefined,
      features: syncFeaturesFromPlayModInstalls(next, c.features) as Mod["content"]["features"],
    };
    // 功能注释：卸掉头衔包时清掉头衔表，未添加的剧本不应残留头衔
    if (slug === "pack-titles" || catalogBySlug(slug)?.editorPanels.includes("titles")) {
      patch.titles = undefined;
    }
    // 功能注释：卸掉声誉舆情包时清掉 imageCrisis，避免残留内容槽仍被当成「已开启形象」
    if (slug === "pack-image" || catalogBySlug(slug)?.editorPanels.includes("imageCrisis")) {
      patch.imageCrisis = undefined;
    }
    // 功能注释：卸掉养成包即关总开关；底栏改回「推进」，已填课程等保留便于再装
    if (slug === "pack-grow" || catalogBySlug(slug)?.editorPanels.includes("grow")) {
      patch.growModules = setGrowEnabled({ ...c, ...patch }, false).growModules;
    }
    setC(patch);
  };
  // —— 字段级校验 ——
  const builtinIds = new Set(mods.filter((x) => x.builtin).map((x) => x.id));
  const idErr = !ID_RE.test(m.id) ? "2~41 位小写字母 / 数字 / - _，首字符为字母或数字"
    : builtinIds.has(m.id) ? "与内置模组同名，请换一个"
    : !persisted && mods.some((x) => x.id === m.id) ? "已存在同 id 的模组，保存将覆盖它" : "";
  // 功能注释：AI 脏数据可能把 name 写成非字符串，禁止直接 .trim()
  const nameErr = String(m.name ?? "").trim() ? "" : "必填";
  const scriptToneText = readScriptTone(c.prompt);
  const descOver = isModDescOverLimit(m.description);
  const toneOver = isScriptToneOverLimit(scriptToneText);
  const descErr = descOver ? `最多 ${MOD_DESC_MAX} 字` : "";
  const toneErr = toneOver ? `最多 ${SCRIPT_TONE_MAX} 字` : "";
  const verErr = VER_RE.test(m.version) ? "" : "须形如 1.0.0";
  const dateErr = c.startDate && !DATE_RE.test(c.startDate) ? "须形如 2005.01.03" : "";
  const rooms = c.rooms ?? {};
  const roomIds = Object.keys(rooms);
  const npcs = c.npcs ?? [];
  // 功能注释：主角目标 id（player 别名 + 线路 hero + affTo 孤儿 id）与展示名「姓名（主角）」
  const protagonistAffIds = useMemo(
    () => collectProtagonistAffTargetIds({ paths: c.creation?.paths, npcs }),
    [c.creation?.paths, npcs],
  );
  const protagonistAffLabel = useMemo(
    () =>
      protagonistAffOptionLabel(
        resolveProtagonistDisplayName({
          paths: c.creation?.paths,
          npcs,
          creationName: readCreationProtagonistName(c.creation),
        }),
      ),
    [c.creation, npcs],
  );
  // 功能注释：人物性别下拉依赖建角字段里的性别选项（男/女 + 创作者自定义）
  const genderOptions = normalizeGenderOptions(c.creation?.builtin?.gender?.options);
  // 功能注释：当前表单的人物/地点/物品/属性/阵营——条件·效果下拉、默认值与引用审计只读这份，
  // 草稿为空就保持空，禁止回退 LIVE_PEOPLE / LIVE_LOCATIONS（内置娱乐圈）。
  // 功能注释：属性下拉只列本作品属性 + 作品货币，任何题材都不塞演技、歌艺等内置属性
  const draftSrcs = valueSources({ stats: c.stats, attrs: c.customAttrs, paths: c.creation?.paths, moneyLabel: c.moneyLabel });
  const draftRefs = buildDraftRefs({
    // 功能注释：条件下拉势力与「① 基础 → 势力」同源；无名称不进选项，避免选中 fac_xxx 后开局装不进存档
    npcs, rooms, items: c.items, attrs: c.customAttrs, factionRep: showPlay("factionRep"),
    factions: authorFactionsOf(c),
    statKeys: draftSrcs.filter((x) => x.kind === "stat").map((x) => x.key), srcs: draftSrcs,
    metricKeys: workMetricKeys({ attrs: c.customAttrs, metaLabels: c.stats?.metaLabels, startMoney: c.startMoney, moneyLabel: c.moneyLabel }),
  });
  const dupNpc = new Set(npcs.map((n) => n.id).filter((id, i, a) => a.indexOf(id) !== i));

  // —— 地点 ——
  const delRoom = async (id: string) => {
    const refs = npcs.filter((n) => n.home === id).length;
    const kidsN = Object.values(rooms).filter((r) => r.parent === id).length;
    if (!(await confirm(`删除地点「${rooms[id]?.name || id}」？${refs ? `\n有 ${refs} 位人物住在这里，需另选所在地点。` : ""}${kidsN ? `\n它的 ${kidsN} 个子地点会上移一层。` : ""}\n指向它的出口会一并清除。`))) return;
    const next: Record<string, RoomContent> = {};
    for (const [rid, r] of Object.entries(rooms)) if (rid !== id) {
      const exits = Object.fromEntries(Object.entries(r.exits ?? {}).filter(([, to]) => to !== id));
      // 子地点上移一层，挂到被删地点的父地点下（不会连带删掉整枝）
      next[rid] = { ...r, exits, ...(r.parent === id ? { parent: rooms[id]?.parent } : {}) };
    }
    // 功能注释：删掉开局地点后必须由作者重新勾选，禁止自动选列表第一项。
    // 功能注释：被删地点同时移出各势力的势力范围
    const sfDel = c.creation?.startFactions;
    setC({
      rooms: next, startRoom: c.startRoom === id ? undefined : c.startRoom,
      ...(sfDel?.some((f) => f.rooms?.includes(id)) ? { creation: { ...(c.creation ?? {}), startFactions: sfDel.map((f) => ({ ...f, rooms: f.rooms?.filter((r) => r !== id).length ? f.rooms.filter((r) => r !== id) : undefined })) } as typeof c.creation } : {}),
    });
  };
  const renameRoom = (oldId: string, raw: string) => {
    const id = slug(raw);
    if (!id || id === oldId || rooms[id]) return;
    const next: Record<string, RoomContent> = {};
    for (const [rid, r] of Object.entries(rooms)) {
      const exits = Object.fromEntries(Object.entries(r.exits ?? {}).map(([d, to]) => [d, to === oldId ? id : to]));
      next[rid === oldId ? id : rid] = { ...r, exits, ...(r.parent === oldId ? { parent: id } : {}) };
    }
    setC({
      rooms: next, startRoom: c.startRoom === oldId ? id : c.startRoom,
      npcs: npcs.map((n) => ({ ...n, home: n.home === oldId ? id : n.home, roam: (n.roam ?? []).map((x) => (x === oldId ? id : x)) })),
      // 功能注释：地点改 id 时同步势力范围
      ...(c.creation?.startFactions?.some((f) => f.rooms?.includes(oldId))
        ? { creation: { ...(c.creation ?? {}), startFactions: c.creation!.startFactions!.map((f) => ({ ...f, rooms: f.rooms?.map((r) => (r === oldId ? id : r)) })) } as typeof c.creation }
        : {}),
    });
  };

  // —— 人物 ——
  // 功能注释：人物头像生图弹窗（按外观描述三层提示词，可选画风）；合并后折叠「对主角」affTo 进 init
  const setNpc = (i: number, p: Partial<PersonContent>) =>
    setC({
      npcs: npcs.map((n, j) => (j === i ? foldPlayerAffToIntoInit({ ...n, ...p }, protagonistAffIds) : n)),
    });
  const onMergeNpcs = (incoming: Parameters<typeof mergeGeneratedNpcRows>[1]) => {
    setC({ npcs: mergeGeneratedNpcRows(npcs, incoming, { startRoom: c.startRoom, roomIds, factionIds: startFactionIds }) });
  };
  void onMergeNpcs;
  // 功能注释：作品级画风 / 负面词（content.imageGen）——人物 / 地点 / 大地图 / 封面生图共用；点「开始生成」时把创作者改过的画风与负面词存回作品
  const imageGenBinding: WorkImageGenBinding = {
    settings: workImageSettingsOf(c.imageGen),
    onCommit: (parts: EditorImagePromptParts) => {
      const next = workImageGenFromParts(parts);
      if (JSON.stringify(next ?? null) !== JSON.stringify(c.imageGen ?? null)) setC({ imageGen: next });
    },
  };
  const addNpc = () => setC({ npcs: [...npcs, { id: shortId("npc_"), name: "", role: "", kind: "roam", home: c.startRoom ?? roomIds[0] ?? "", roam: [], bio: "", requires: [] }] });
  // 功能注释：每张人物表独立折叠；默认各卡展开（空 Set），与「人物」Section 总折叠互不替代；按 npc id 记状态，互不影响
  const [collapsedNpcIds, setCollapsedNpcIds] = useState<ReadonlySet<string>>(() => new Set());
  const npcCardKey = (n: PersonContent, i: number) => String(n.id || "").trim() || `idx:${i}`;
  const toggleNpcCardCollapsed = (key: string) => {
    setCollapsedNpcIds((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  };

  const clean = (): Mod => {
    const out: Mod = structuredClone(m);
    // 功能注释：详细设定 / 节日并入世界书，只保留一份，避免创作者写两遍
    out.content = foldLoreFestivalsIntoWorldBook(out.content);
    const ct = out.content;
    out.id = String(out.id ?? "").trim(); out.name = String(out.name ?? "").trim();
    if (ct.terms) {
      for (const k of Object.keys(ct.terms) as TermKey[]) {
        const raw = ct.terms[k] as unknown;
        const s = typeof raw === "string" ? raw.trim() : "";
        if (s) ct.terms[k] = s;
        else delete ct.terms[k];
      }
      if (!Object.keys(ct.terms).length) delete ct.terms;
    }
    if (ct.navTabs && !ct.navTabs.length) delete ct.navTabs;
    if (!ct.navSize) delete ct.navSize;
    // 功能注释：保存时把旧三字段并进 scriptTone，作者只维护一处
    if (ct.prompt) {
      ct.prompt = consolidateScriptTone(ct.prompt) ?? {};
      for (const k of Object.keys(ct.prompt) as (keyof PromptFragments)[]) {
        const v = ct.prompt[k];
        if (typeof v === "string" && !v.trim()) delete ct.prompt[k];
      }
      if (!Object.keys(ct.prompt).length) delete ct.prompt;
    }
    if (ct.features && !Object.keys(ct.features).length) delete ct.features;
    if (!ct.startDate) delete ct.startDate;
    // 功能注释：保存时剥掉已下线的换地点 AP / 推进叙事字数，运行时走内置默认
    if (ct.travel) {
      const { advanceStory: _as, apPerMove: _ap, advanceWords: _aw, ...travel } = ct.travel as typeof ct.travel & {
        advanceStory?: boolean; apPerMove?: number; advanceWords?: number;
      };
      void _as; void _ap; void _aw;
      ct.travel = travel;
    }
    if (!ct.weather) delete ct.weather;
    if (ct.rooms && !Object.keys(ct.rooms).length) { delete ct.rooms; delete ct.startRoom; }
    // 功能注释：作者态作品本体不挂 registry 底座；娱乐圈/校园骨架等不得被勾进 dependencies
    if (authorSimplify && out.kind === "world") out.dependencies = [];
    delete out.builtin;
    return out;
  };
  /** 功能注释：点保存错误项 → 切到对应页签并滚到区块（对齐必填弹窗定位体验） */
  const goSaveError = (raw: string) => {
    const jump = resolveSaveErrorJump(raw);
    if (!jump) return;
    setGroup(jump.group);
    setQ("");
    window.setTimeout(() => {
      if (!jump.target) {
        rootRef.current?.scrollIntoView({ block: "start", behavior: "smooth" });
        return;
      }
      // 功能注释：优先区块 details，其次 author-field（开局资金等嵌在建角列表里）
      const section =
        rootRef.current?.querySelector<HTMLElement>(`[data-author-section="${jump.target}"]`)
        ?? rootRef.current?.querySelector<HTMLElement>(`[data-author-field="${jump.target}"]`);
      section?.scrollIntoView({ block: "center", behavior: "smooth" });
      if (section && section.tagName === "DETAILS" && !(section as HTMLDetailsElement).open) {
        (section as HTMLDetailsElement).open = true;
      }
    }, 60);
  };

  const save = (stay = false) => {
    // 功能注释：留在编辑器的「保存」只存草稿；离开编辑器也只是保存草稿并退出，平台上架须走「提交发布审核」。
    if (!stay && blockIfRequiredMissing("保存并离开")) return false;
    const basicLimitErr = validateModBasicInfoLimits({
      description: m.description,
      scriptTone: readScriptTone(c.prompt),
    });
    const local = [idErr && !idErr.startsWith("已存在") ? `id：${idErr}` : "", nameErr && "名称必填", basicLimitErr,
      verErr && `版本号${verErr}`, dateErr && `开局日期${dateErr}`,
      dupNpc.size ? `人物 id 重复：${[...dupNpc].join("、")}` : "",
      npcs.some((n) => !String(n.name ?? "").trim()) ? "有人物未填写名字" : "",
      npcs.some((n) => !(typeof n.age === "number" && n.age >= 0)) ? `人物年龄必填：${npcs.filter((n) => !(typeof n.age === "number" && n.age >= 0)).map((n) => n.name || n.id).join("、")}` : "",
      npcs.some((n) => !String(n.gender ?? "").trim()) ? `人物性别必填：${npcs.filter((n) => !String(n.gender ?? "").trim()).map((n) => n.name || n.id).join("、")}` : "",
    ].filter(Boolean) as string[];
    const cleaned = clean();
    // 功能注释：不可变自愈（含 null 槽）；旧就地写法会跳过 null，validateMod 仍报缺 id
    const { mod: out, notes: healed } = prepareModForSave(cleaned);
    const errs = [...local, ...worldBookMissingDepsErrors(out.content.worldBook), ...validateMod(out)];
    if (errs.length) {
      setHealNotes([]);
      setErrorsExpanded(false);
      setErrors([...new Set(errs)]);
      return false;
    }
    const r = importModJson(JSON.stringify(out));
    if (!r.ok) { setErrors(r.errors); setHealNotes([]); return false; }
    draft.clear();
    // 功能注释：保存成功才把清洗后的版本交给上层作「已保存」基线；未保存填写不得冒充作品
    onCommitted?.(out);
    const committedAt = Date.now();
    // 功能注释：平台键与 mod.id 键都记保存时刻，冲突弹窗才能对照「已保存版本」
    writeSavedVersionAt(resolveLocalDraftKey(true, out.id), committedAt);
    writeSavedVersionAt(`mod.${out.id}`, committedAt);
    if (!localDraftKey) writeSavedVersionAt("mod.new", committedAt);
    if (!stay) { onClose(out.name, out.id); return true; }
    setErrors([]);
    setErrorsExpanded(false);
    setHealNotes(healed);
    setBaseline(JSON.stringify(out));
    setMRaw(out);
    setPersisted(true);
    setSavedName(out.name);
    setSavedId(out.id);
    setSavedTip(true);
    setSavedAt(committedAt);
    return true;
  };
  const cancel = async () => { if (!dirty || (await confirm("放弃未保存的修改？本机草稿也会一并删除。", { ok: "放弃" }))) { draft.clear(); onClose(savedName, savedId); } };

  const openPreview = () => {
    // 功能注释：预览始终使用当前表单；先检查原始值，不能让 clean/默认值替作者补齐，通过后才清洗并启动。
    // 功能注释：预览前立刻落盘本机草稿（不等 800ms 防抖），未点「保存」也能保住刚写的预设
    draft.flushNow();
    if (blockIfRequiredMissing("预览")) return;
    const out = clean();
    const { mod: prepared } = prepareModForSave(out);
    const { fatal, warnings } = assessAuthorPreview(prepared);
    if (fatal.length) {
      setPreviewFatal(fatal);
      return;
    }
    setPreviewFatal([]);
    requestAuthorPreview(prepared, warnings, window.scrollY || 0);
  };

  useEffect(() => { if (!savedTip) return; const t = setTimeout(() => setSavedTip(false), 3200); return () => clearTimeout(t); }, [savedTip]);
  useEffect(() => {
    const onFatal = (ev: Event) => {
      const errors = (ev as CustomEvent<{ errors?: string[] }>).detail?.errors;
      if (errors?.length) setPreviewFatal(errors);
    };
    const onPreviewEnd = (ev: Event) => {
      const y = (ev as CustomEvent<AuthorPreviewSession | null>).detail?.scrollY;
      if (typeof y === "number") {
        requestAnimationFrame(() => window.scrollTo(0, y));
      }
    };
    window.addEventListener(AUTHOR_PREVIEW_FATAL, onFatal);
    window.addEventListener(AUTHOR_PREVIEW_END, onPreviewEnd);
    return () => {
      window.removeEventListener(AUTHOR_PREVIEW_FATAL, onFatal);
      window.removeEventListener(AUTHOR_PREVIEW_END, onPreviewEnd);
    };
  }, []);
  // 快捷键：Ctrl/⌘+S 保存（留在编辑器）；不在输入框里时 Ctrl/⌘+Z 撤销、Ctrl/⌘+Shift+Z 或 Ctrl+Y 重做
  const keyRef = useRef({ save, undo, redo, block: false });
  keyRef.current = { save, undo, redo, block: !!draft.pending };
  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      if (!(e.ctrlKey || e.metaKey) || e.altKey) return;
      const k = e.key.toLowerCase();
      if (keyRef.current.block) { e.preventDefault(); return; }
      if (k === "s") { e.preventDefault(); keyRef.current.save(true); return; }
      if (isTextField(e.target)) return;
      if (k === "z" && !e.shiftKey) { e.preventDefault(); keyRef.current.undo(); }
      else if ((k === "z" && e.shiftKey) || k === "y") { e.preventDefault(); keyRef.current.redo(); }
    };
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
  }, []);

  const [publishOpen, setPublishOpen] = useState(false);
  const [publishBusy, setPublishBusy] = useState(false);
  /** 功能注释：「同意并提交」失败时审核弹层会挡住页内横幅，改用弹窗展示接口/校验错误。 */
  const [publishError, setPublishError] = useState<string | null>(null);
  /** 功能注释：发布先过作者必填拦截与就绪门禁，再保存草稿并打开平台审核协议弹窗。 */
  const startPublish = () => {
    if (!onPublish) return;
    if (blockIfRequiredMissing("发布")) return;
    if (!save(true)) return;
    setPublishError(null);
    setPublishOpen(true);
  };
  const submitPublish = async (input: RomancePublishInput) => {
    if (!onPublish || publishBusy) return;
    setPublishBusy(true);
    const r = await onPublish(input);
    setPublishBusy(false);
    if (r.ok) {
      setPublishOpen(false);
      setPublishError(null);
      toast.success(r.pendingReview ? "已提交审核，结果会通知到消息中心" : "发布成功，作品已上架");
    } else {
      // 功能注释：关闭审核弹层并弹窗展示错误，避免「缺少封面」等提示被同意并提交层挡住
      setPublishOpen(false);
      setPublishError(r.message || "提交失败，请稍后再试");
    }
  };
  /** 功能注释：封面类发布失败时关弹窗并跳到作品封面字段，方便立刻补传横竖封面。 */
  const dismissPublishErrorToCover = () => {
    setPublishError(null);
    goRequiredIssue({
      field: "cover",
      label: "作品封面（发布需要横竖封面，保存后会同步到平台）",
      group: "base",
      target: "author-field-cover",
    });
  };

  const otherMods = mods.filter((x) => x.id !== m.id);
  /** 功能注释：作品是否建在娱乐圈底座上；只有这时才露出名气 / 口碑等内置数值字段 */
  const entBase = m.id === "ent" || (m.dependencies ?? []).includes("ent");
  const deps = m.dependencies ?? [];
  const si = STEPS.findIndex((x) => x.k === group);
  const prevG = si <= 0 ? null : STEPS[si - 1];
  const nextG = group === "pack" || si < 0 || si === STEPS.length - 1 ? null : STEPS[si + 1];
  const canUndo = hist.current.past.length > 0, canRedo = hist.current.future.length > 0;

  const savedLabel = savedAt
    ? `已保存 · ${new Date(savedAt).toLocaleString("zh-CN", { month: "numeric", day: "numeric", hour: "2-digit", minute: "2-digit" })}`
    : null;

  return (
    <DraftRefsContext.Provider value={draftRefs}>
    {/* 功能注释：非 fluid 锁 1200 最小宽；fluid 由 .world-gen-editor CSS 管：手机 100% / PC≤1200 */}
    <div
      ref={rootRef}
      inert={draft.pending ? true : undefined}
      data-author-form={authorSimplify ? "post-gen" : "full"}
      className={`mod-editor-root mx-auto w-full scroll-mt-2 space-y-2 text-ink ${
        fluid ? "min-w-0 max-w-[1200px]" : "min-w-[1200px] max-w-[1200px]"
      }`}
    >
      {confirmEl}
      {publishOpen && (
        <PublishReviewModal
          workName={m.name}
          defaultDescription={m.description ?? ""}
          busy={publishBusy}
          onCancel={() => setPublishOpen(false)}
          onSubmit={(input) => void submitPublish(input)}
        />
      )}
      {publishError ? (
        <Modal
          title="无法提交发布审核"
          onClose={() => setPublishError(null)}
          heavyBackdrop
          footer={
            <div className="flex items-center justify-end gap-2">
              {isPublishCoverError(publishError) ? (
                <button
                  type="button"
                  onClick={dismissPublishErrorToCover}
                  className="rounded-full bg-jade px-5 py-2 text-[13px] font-bold text-white shadow-sm transition hover:brightness-110"
                >
                  去上传封面
                </button>
              ) : null}
              <button
                type="button"
                onClick={() => setPublishError(null)}
                className="rounded-full border border-line px-4 py-2 text-[13px] font-semibold text-ink-soft transition hover:text-ink"
              >
                知道了
              </button>
            </div>
          }
        >
          <p data-publish-error-modal="1" className="text-[13px] leading-relaxed text-ink">{publishError}</p>
        </Modal>
      ) : null}
      {requiredGate && (
        <Modal title={`${requiredGate.action}前还需补全`} onClose={() => setRequiredGate(null)} heavyBackdrop>
          <div className="settings-fixed">
          <p className="text-[13px] leading-relaxed text-ink-soft">
            以下 {requiredGate.issues.length} 项缺失，补全前不能{requiredGate.action}。点击任一项可直接定位：
          </p>
          <div className="mt-3 space-y-1.5">
            {requiredGate.issues.map((issue) => (
              <button
                key={issue.field}
                type="button"
                onClick={() => goRequiredIssue(issue)}
                className="settings-card flex w-full items-center justify-between gap-3 rounded-xl border bg-paper px-3 py-2 text-left text-[12.5px] font-semibold text-ink transition hover:border-jade hover:text-jade"
              >
                <span>{issue.label}</span>
                <span aria-hidden className="text-jade">›</span>
              </button>
            ))}
          </div>
          </div>
        </Modal>
      )}
      {assetLibOpen && (
        <CreatorAssetLibrary onClose={() => setAssetLibOpen(false)} initialScope="mine" />
      )}
      {addPlayOpen && (
        <AddPlayModModal
          installs={c.playModInstalls ?? []}
          gameFileId={readRomancePlatformDraftId() || undefined}
          onChange={(playModInstalls) => {
            const next = playModInstalls.length ? playModInstalls : undefined;
            const addedTitles = (next ?? []).some((x) => x.slug === "pack-titles" || x.editorPanels?.includes("titles"))
              && !(c.playModInstalls ?? []).some((x) => x.slug === "pack-titles" || x.editorPanels?.includes("titles"));
            const addedGrow = (next ?? []).some((x) => x.slug === "pack-grow" || x.editorPanels?.includes("grow"))
              && !(c.playModInstalls ?? []).some((x) => x.slug === "pack-grow" || x.editorPanels?.includes("grow"));
            const removedGrow = (c.playModInstalls ?? []).some((x) => x.slug === "pack-grow" || x.editorPanels?.includes("grow"))
              && !(next ?? []).some((x) => x.slug === "pack-grow" || x.editorPanels?.includes("grow"));
            const addedRelations = (next ?? []).some((x) => x.slug === "pack-relations" || x.editorPanels?.includes("relations"))
              && !(c.playModInstalls ?? []).some((x) => x.slug === "pack-relations" || x.editorPanels?.includes("relations"));
            const patch: Partial<Mod["content"]> = {
              playModInstalls: next,
              features: syncFeaturesFromPlayModInstalls(next, c.features) as Mod["content"]["features"],
            };
            if (addedTitles && !(c.titles && c.titles.length)) {
              patch.titles = [{ id: `t_${Date.now().toString(36).slice(-5)}`, name: "", tier: "青铜", req: {}, desc: "" }];
            }
            if (addedGrow) {
              const grown = setGrowEnabled({ ...c, ...patch }, true);
              patch.growModules = grown.growModules;
              if (grown.schedule) patch.schedule = grown.schedule;
            }
            if (removedGrow) patch.growModules = setGrowEnabled({ ...c, ...patch }, false).growModules;
            if (addedRelations && !c.relations) {
              patch.relations = {} as NonNullable<Mod["content"]["relations"]>;
            }
            setC(patch);
          }}
          onClose={() => setAddPlayOpen(false)}
          onConfirmDeps={(message) => confirm(message, { ok: "一并添加" })}
          worldThemeTagId={worldTheme.themeTagId}
          worldThemeLabel={worldTheme.themeLabel}
          worldThemeCode={worldTheme.themeCode}
          enabledThemeTags={enabledThemeTags}
        />
      )}
      {/* 功能注释：顶栏固定「保存 / 预览」在右侧且 shrink-0；步骤条并进同一块，避免顶栏与页签中间空一截 */}
      <div className="mod-editor-chrome sticky top-0 z-20 border-b border-line/70 bg-paper pt-2 sm:pt-2.5">
        <div className="mod-editor-chrome-main flex items-center gap-2.5 sm:gap-3">
          <button
            type="button"
            className="mod-editor-back shrink-0 inline-flex items-center gap-0.5 rounded-full border border-line/70 bg-paper/80 px-2.5 py-1.5 text-[12.5px] font-semibold text-ink-soft transition hover:border-jade/35 hover:bg-jade/[0.06] hover:text-ink sm:px-3"
            onClick={() => {
              if (!onReturnToBookshelf) { void cancel(); return; }
              draft.prepareToLeave();
              onReturnToBookshelf();
            }}
          >
            <span aria-hidden className="text-[14px] leading-none">‹</span>
            返回
          </button>
          <div className="mod-editor-chrome-title min-w-0 flex-1">
            <div className="flex min-w-0 items-center gap-2">
              <span aria-hidden className="mod-editor-title-bar hidden h-5 w-[3px] shrink-0 rounded-full bg-gradient-to-b from-[var(--coral)] to-[var(--jade)] sm:block" />
              <p className="truncate text-[15px] font-bold leading-tight tracking-tight text-ink sm:text-[16px]">
                {persisted ? `编辑「${m.name || initial.name}」` : "创建世界"}
              </p>
            </div>
            {(dirty || savedLabel || (savedTip && savedLabel)) ? (
              <div className="mt-1 flex min-w-0 flex-wrap items-center gap-x-1.5 gap-y-0.5 [&>span]:truncate">
                {dirty && draft.savedAt ? (
                  <span className="text-[10.5px] text-ink-soft/90">草稿已存本机 · {fmtDraftTime(draft.savedAt)}</span>
                ) : null}
                {!dirty && savedLabel ? (
                  <span className="text-[10.5px] font-semibold text-jade">{savedLabel}</span>
                ) : null}
                {savedTip && savedLabel ? (
                  <span className="text-[10.5px] font-semibold text-jade"><StatusMark kind="ok">{savedLabel} · 下次开新局生效</StatusMark></span>
                ) : null}
                <Dirty on={dirty} />
              </div>
            ) : null}
          </div>
          <div className="mod-editor-chrome-actions flex shrink-0 items-center gap-1.5 sm:gap-2">
            <button
              type="button"
              onClick={() => save(true)}
              disabled={persisted && !dirty}
              title="保存当前全部修改（Ctrl/⌘+S），留在编辑器"
              className="mod-editor-btn-save rounded-full bg-jade px-3.5 py-1.5 text-[12.5px] font-bold text-white shadow-[0_6px_14px_-8px_color-mix(in_srgb,var(--jade)_70%,transparent)] transition hover:brightness-105 disabled:opacity-40 sm:px-4"
            >
              保存
            </button>
            {onPublish ? (
              <button
                type="button"
                onClick={startPublish}
                disabled={publishBusy}
                title="保存当前修改并提交平台发布审核"
                className="wg-ai-action mod-editor-btn-publish rounded-full border border-jade/40 bg-jade/10 px-3.5 py-1.5 text-[12.5px] font-bold text-jade transition hover:bg-jade/16 disabled:opacity-40 sm:px-4"
              >
                发布
              </button>
            ) : null}
            <button
              type="button"
              onClick={openPreview}
              title="用当前编辑内容启动完整游戏测试（无需先保存）"
              className="mod-editor-btn-preview rounded-full border border-line bg-paper/90 px-3.5 py-1.5 text-[12.5px] font-semibold text-ink-soft transition hover:border-jade/45 hover:text-jade sm:px-4"
            >
              预览
            </button>
          </div>
        </div>
        {healNotes.length > 0 && errors.length === 0 ? (
          <div
            role="status"
            className="rounded-xl border border-jade/35 bg-jade/10 px-3 py-2 text-[12px] text-jade"
            data-save-heal-notes="1"
          >
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <b className="font-bold">已自动处理好 {healNotes.length} 处，可以继续编辑</b>
                <ul className="mt-1 space-y-0.5 text-[11.5px] text-jade/90">
                  {(errorsExpanded ? healNotes : healNotes.slice(0, 3)).map((n, i) => (
                    <li key={i}>· {n}</li>
                  ))}
                </ul>
                {healNotes.length > 3 ? (
                  <button
                    type="button"
                    className="mt-1 text-[11px] font-semibold underline-offset-2 hover:underline"
                    onClick={() => setErrorsExpanded((v) => !v)}
                  >
                    {errorsExpanded ? "收起" : `展开其余 ${healNotes.length - 3} 条`}
                  </button>
                ) : null}
              </div>
              <button type="button" onClick={() => setHealNotes([])} aria-label="关闭提示" className="px-1 text-[14px] leading-none hover:text-ink">×</button>
            </div>
          </div>
        ) : null}
        {errors.length > 0 && (
          <div
            role="alert"
            className="fixed left-1/2 top-1/2 z-50 w-[min(92vw,560px)] -translate-x-1/2 -translate-y-1/2 rounded-2xl border border-line bg-paper px-3 py-2.5 shadow-xl"
            data-save-error-banner="1"
          >
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <p className="text-[12.5px] font-bold text-ink">还差 {errors.length} 处才能保存</p>
                <p className="mt-0.5 text-[11px] text-ink-soft">点下面条目可跳到对应栏目修改</p>
              </div>
              <button type="button" onClick={() => { setErrors([]); setErrorsExpanded(false); }} aria-label="关闭提示" className="rounded-lg px-1.5 text-[14px] leading-none text-ink-soft hover:bg-paper-2 hover:text-ink">×</button>
            </div>
            <div className="mt-2 space-y-1.5">
              {(errorsExpanded ? errors : errors.slice(0, 4)).map((e, i) => (
                <button
                  key={`${i}-${e}`}
                  type="button"
                  onClick={() => goSaveError(e)}
                  className="flex w-full items-center justify-between gap-2 rounded-xl border border-line bg-paper-2 px-3 py-2 text-left text-[12.5px] font-semibold text-ink transition hover:border-jade hover:text-jade"
                >
                  <span className="min-w-0 flex-1 leading-snug">{humanizeSaveError(e)}</span>
                  <span aria-hidden className="shrink-0 text-ink-soft">›</span>
                </button>
              ))}
            </div>
            {errors.length > 4 ? (
              <button
                type="button"
                className="mt-2 text-[11.5px] font-semibold text-jade underline-offset-2 hover:underline"
                onClick={() => setErrorsExpanded((v) => !v)}
              >
                {errorsExpanded ? "收起" : `展开其余 ${errors.length - 4} 条`}
              </button>
            ) : null}
          </div>
        )}
        {!draft.pending && (
          <div className="mod-editor-chrome-steps mt-2.5 flex min-w-0 items-center gap-2 border-t border-line/50 pb-2.5 pt-2.5">
            {/* 功能注释：手机端步骤 Tab 完整名称 + 横向滑动；PC 仍均分。滑动只发生在本容器，不带动下方表单。 */}
            <div
              ref={tabsListRef}
              role="tablist"
              aria-label="编辑分组"
              data-mod-editor-steps-tabs="1"
              className="mod-editor-tabs flex min-w-0 flex-1 flex-nowrap gap-0.5 overflow-x-auto overscroll-x-contain touch-pan-x rounded-full border border-line/70 bg-paper-2/90 p-1 shadow-[inset_0_1px_0_color-mix(in_srgb,white_45%,transparent)] [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden"
            >
              {GROUPS.filter((x) => x.k !== "pack" || m.kind === "addon").map((x) => {
                const on = group === x.k && !q;
                const n = x.k === "pack" ? 0 : filled[x.k];
                return (
                  <button
                    key={x.k}
                    ref={(el) => { tabBtnRefs.current[x.k] = el; }}
                    type="button"
                    role="tab"
                    aria-selected={on}
                    onClick={() => goGroup(x.k)}
                    title={x.hint}
                    aria-pressed={on}
                    data-mod-editor-step={x.k}
                    className={`relative flex shrink-0 items-center justify-center gap-1 whitespace-nowrap rounded-full px-3 py-1.5 text-[12px] font-bold transition sm:min-w-0 sm:flex-1 sm:px-3 ${on ? "bg-jade text-white shadow-[0_4px_12px_-6px_color-mix(in_srgb,var(--jade)_75%,transparent)]" : "text-ink-soft hover:bg-paper hover:text-ink"}`}
                  >
                    <span className="whitespace-nowrap sm:truncate">{x.label}</span>
                    {n > 0 && <span className="wg-tab-count inline-flex min-w-4 shrink-0 items-center justify-center rounded-full px-1 py-0.5 text-[10px] leading-none">{n}</span>}
                  </button>
                );
              })}
            </div>
            <div className="mod-editor-history flex shrink-0 items-center gap-0.5 rounded-full border border-line/60 bg-paper/80 p-0.5">
              <button type="button" className="grid size-8 place-items-center rounded-full text-ink-soft transition hover:bg-ink/[0.05] hover:text-ink disabled:opacity-30" onClick={undo} disabled={!canUndo} title="撤销（Ctrl/⌘+Z）" aria-label="撤销"><IconUndo size={15} /></button>
              <button type="button" className="grid size-8 place-items-center rounded-full text-ink-soft transition hover:bg-ink/[0.05] hover:text-ink disabled:opacity-30" onClick={redo} disabled={!canRedo} title="重做（Ctrl/⌘+Shift+Z）" aria-label="重做"><IconRedo size={15} /></button>
            </div>
          </div>
        )}
      </div>
      {previewFatal.length > 0 && (
        <div role="alert" className="rounded-xl border border-danger/50 bg-danger/10 px-3 py-2 text-[12px] text-danger">
          <div className="flex items-center justify-between gap-2">
            <b>无法启动预览：</b>
            <button type="button" onClick={() => setPreviewFatal([])} aria-label="关闭" className="px-1 text-[14px] leading-none">×</button>
          </div>
          <ul className="mt-1 space-y-0.5">{previewFatal.map((e, i) => <li key={i}>· {e}</li>)}</ul>
        </div>
      )}
      {/* 功能注释：作者预览时编辑器壳仍保活；草稿冲突弹窗不得再挂到预览局内页上 */}
      {draft.pending && !automaticDraftChoice && !isAuthorPreview() && (() => {
        // 功能注释：本机草稿与已保存版本时间对照；两张卡点选，避免长段说明看不出差别
        const draftId = resolveLocalDraftKey(persisted, m.id);
        const savedAtMs = resolveSavedVersionAt(draftId, savedVersionAtProp ?? savedAt)
          ?? resolveSavedVersionAt("mod.new", savedVersionAtProp ?? savedAt);
        return (
          <Modal
            title="要接着哪份写？"
            titleIcon={<IconClock size="md" className="shrink-0 text-jade" />}
            panelClassName="ui-dialog-compact"
            locked
            onClose={() => { /* 只能点两张卡，遮罩 / Esc / 关闭都不选版本 */ }}
          >
            <DraftConflictChoice
              draftAtLabel={fmtDraftTime(draft.pending!.at)}
              savedAtLabel={savedAtMs != null ? fmtDraftTime(savedAtMs) : ""}
              stale={draft.stale}
              onPickDraft={() => {
                const row = draft.restore();
                if (!row) return;
                // 功能注释：本机草稿可能缺 branches / 脏 opening；恢复时 sanitize，避免保存被拦
                setM(lockId(sanitizeModStrings(structuredClone(row.value))));
                setRev((r) => r + 1);
                // 功能注释：只有「继续填写草稿」才回到上次分区/滚动；选完前不得抢跳
                if (row.cursor?.group) setGroup(normalizeGroup(row.cursor.group));
                const y = row.cursor?.scrollY;
                if (typeof y === "number" && y > 0) {
                  requestAnimationFrame(() => window.scrollTo(0, y));
                }
              }}
              onPickSaved={() => {
                draft.discard();
                setGroup(normalizeGroup(null));
                requestAnimationFrame(() => window.scrollTo(0, 0));
              }}
            />
          </Modal>
        );
      })()}
      {/* 功能注释：选完版本前不打开表单，只保留顶栏与弹窗，避免先看到/滚到上次填写位 */}
      {!draft.pending && !authorSimplify && (
        <div className="wg-scope-banner">
          <ScopeBanner scope="newgame">模组编辑保存后，在下次「开新局」时生效；当前存档继续使用开局时的内容。想改当前存档，请用世界书 / 地图编辑器等面板。</ScopeBanner>
        </div>
      )}
      {!draft.pending && onAiChat && (
        <button type="button" onClick={() => onAiChat(structuredClone(m))}
          className="wg-ai-chat-banner flex w-full items-center justify-between gap-2 rounded-2xl border border-jade/40 bg-gradient-to-r from-jade/10 to-coral/10 px-3 py-2 text-left transition hover:border-jade">
          <span>
            <span className="flex items-center gap-1 text-[12.5px] font-bold text-ink"><IconSpark size={14} /> 用对话修改这个模组</span>
            <span className="block text-[11px] text-ink-soft">直接说「加个理智值属性」「把打工收入减半」，AI 改好后可再回来手调；未保存的改动会一起带过去</span>
          </span>
          <span className="shrink-0 text-[12px] font-bold text-jade">打开 ›</span>
        </button>
      )}
      {/* 功能注释：旧作设定只在系统提示词里时，提供提取进结构化表单；确认后才写入 */}
      {!draft.pending && offerExtractFromSettings && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-gold/40 bg-gold/10 px-3 py-2">
          <span className="min-w-0 text-[12px] leading-snug text-ink">
            <span className="font-bold">从现有设定提取</span>
            <span className="mt-0.5 block text-[11px] text-ink-soft">系统提示词里已有世界观，但势力 / 人物 / 地点 / 结局表单还不完整。提取后需确认再导入，同名地点会复用。</span>
          </span>
          <ModuleAiCompleteControls
            extractModules={["factions", "npcs", "rooms", "endings"]}
            ctx={moduleAiCtx}
            content={moduleAiContent}
            onApply={applyModuleAiPatch}
          />
        </div>
      )}
      {!draft.pending && (
      <GroupCtx.Provider value={{ cur: group, q }}>
      <div key={rev} className="space-y-2.5 [&:not(:has(>details))>.sec-empty]:block">
      <div className="sec-empty hidden"><EmptyState>没有找到「{String(q ?? "").trim()}」相关的设置项，换个词试试，比如「金钱」可以搜「资金」「收入」「账单」。</EmptyState></div>
      <Section
        g="base"
        title="基本信息"
        target="author-field-name"
        on={true}
        hint={authorSimplify ? "作品封面 · 名称 · 题材 · 简介 · 系统提示词" : "作品封面 · 名称 · 题材 · id · 类型 · 依赖"}
        defaultOpen
      >
        {/* 功能注释：作者态先填名称/题材，再配封面；音乐拆到独立区块，避免塞进封面卡 */}
        {authorSimplify ? (
          <div className="mb-2 space-y-1.5">
            <label className="block">
              <span className={lbl}>作品名称 *</span>
              <input data-author-field="author-field-name" className={`${inp} !py-1.5`} value={m.name} placeholder="如：雾色旅馆" aria-required="true" aria-invalid={Boolean(nameErr)} onChange={(e) => setM({ ...m, name: e.target.value })} />
              <FieldErr>{nameErr}</FieldErr>
            </label>
            <WorldThemeFields
              compact
              value={worldTheme}
              tags={platformThemeTags}
              onPatch={(patch) => setM(patchWorldTheme(m, patch))}
            />
          </div>
        ) : null}
        <div data-author-field="author-field-cover" tabIndex={-1} className="mb-2">
          {!authorSimplify ? <p className="mb-1.5 text-[12px] font-bold text-ink">作品封面</p> : null}
          <ModCoverEditor
            value={c.cover}
            modId={m.id}
            workTitle={m.name}
            workSummary={m.description}
            imageGen={imageGenBinding}
            onChange={(cover) => {
              // 功能注释：背景写入 content.cover；同步首图到 manifest.cover 供列表/详情/书架
              const url = coverDisplayUrl(cover);
              setM({ ...m, cover: url || undefined, content: { ...c, cover } });
            }}
            panelExtra={authorSimplify ? (
              <div className="grid gap-2">
                <label className="min-w-0">
                  <span className={`${lbl} flex items-baseline justify-between gap-2`}>
                    <span>简介</span>
                    <span className={`wg-field-count ${descOver ? "text-coral" : "text-ink-soft"}`}>
                      {modDescLen(m.description)}/{MOD_DESC_MAX}
                    </span>
                  </span>
                  <textarea
                    className={`${inp} world-basic-textarea min-h-[3.5rem] max-h-[40vh] leading-relaxed ${descOver ? "!border-coral" : ""}`}
                    aria-invalid={descOver}
                    rows={2}
                    value={m.description ?? ""}
                    placeholder="约 100 字简介（列表 / 开局页展示，可改）"
                    onChange={(e) => setM({ ...m, description: e.target.value })}
                  />
                  <FieldErr>{descErr}</FieldErr>
                </label>
                <label className="min-w-0">
                  <span className={`${lbl} flex items-baseline justify-between gap-2`}>
                    <span>系统提示词</span>
                    <span className={`wg-field-count ${toneOver ? "text-coral" : "text-ink-soft"}`}>
                      {scriptToneLen(scriptToneText)}/{SCRIPT_TONE_MAX}
                    </span>
                  </span>
                  <textarea
                    data-author-field="author-field-script-tone"
                    className={`${inp} world-basic-textarea min-h-[5rem] max-h-[40vh] leading-relaxed ${toneOver ? "!border-coral" : ""}`}
                    aria-invalid={toneOver}
                    rows={3}
                    value={scriptToneText}
                    placeholder="写下叙事视角、文风和每回合都要遵守的规则"
                    onChange={(e) => setC({ prompt: applyScriptTone(c.prompt, e.target.value) })}
                  />
                  <FieldErr>{toneErr}</FieldErr>
                </label>
                <div className="min-w-0">
                  <span className={lbl}>默认文风预设</span>
                  <Help>新开局自动启用（最多 3 个）；玩家仍可在游戏设置里改。</Help>
                  <WritingStylePresetPicker
                    value={c.defaultWritingStyleIds}
                    hint="为新局预选文风；与上方系统提示词互补，不互相替代。"
                    onChange={(ids) => {
                      const next = clampWritingStyleIds(ids);
                      setC({ defaultWritingStyleIds: next.length ? next : undefined });
                    }}
                  />
                </div>
              </div>
            ) : undefined}
          />
        </div>
        {!authorSimplify ? (
          <>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              <label><span className={lbl}>名称 *</span>
              <input data-author-field="author-field-name" className={inp} value={m.name} placeholder="如：修仙宗门" onChange={(e) => setM({ ...m, name: e.target.value, id: !persisted && (!m.id || m.id === slug(m.name)) ? slug(e.target.value) || m.id : m.id })} />
                <FieldErr>{nameErr}</FieldErr>
              </label>
              <label><span className={lbl}>id *</span>
                <input className={`${inp} font-mono`} value={m.id} placeholder="my-world" disabled={persisted} onChange={(e) => setM({ ...m, id: e.target.value.toLowerCase() })} />
                {!persisted ? <FieldErr>{idErr}</FieldErr> : <Help>已保存的模组 id 不可修改（存档按 id 关联）。</Help>}
              </label>
              <label><span className={lbl}>版本号</span>
                <input className={`${inp} font-mono`} value={m.version} onChange={(e) => setM({ ...m, version: e.target.value })} />
                <FieldErr>{verErr}</FieldErr>
              </label>
              <label><span className={lbl}>作者</span><input className={inp} value={m.author ?? ""} onChange={(e) => setM({ ...m, author: e.target.value })} /></label>
            </div>
            <div className="flex flex-col items-stretch gap-3 sm:flex-row sm:items-start">
              <div className="shrink-0"><span className={lbl}>图标</span>
                <ImagePicker value={m.icon} label="模组图标" max={256} thumb="h-14 w-14" onChange={(icon) => setM({ ...m, icon: icon || undefined })} />
              </div>
              <label className="block min-w-0 flex-1">
                <span className={`${lbl} flex items-baseline justify-between gap-2`}>
                  <span>简介</span>
                  <span className={`wg-field-count ${descOver ? "text-coral" : "text-ink-soft"}`} aria-live="polite">
                    {modDescLen(m.description)}/{MOD_DESC_MAX}
                  </span>
                </span>
                <textarea
                  className={`${inp} ${descOver ? "!border-coral" : ""}`}
                  rows={2}
                  value={m.description ?? ""}
                  placeholder="约 100 字简介（可改，最多 200 字）"
                  onChange={(e) => setM({ ...m, description: e.target.value })}
                />
                <FieldErr>{descErr}</FieldErr>
              </label>
            </div>
            <label className="block">
              <span className={`${lbl} flex items-baseline justify-between gap-2`}>
                <span>系统提示词</span>
                <span className={`wg-field-count ${toneOver ? "text-coral" : "text-ink-soft"}`} aria-live="polite">
                  {scriptToneLen(scriptToneText)}/{SCRIPT_TONE_MAX}
                </span>
              </span>
              <textarea
                data-author-field="author-field-script-tone"
                className={`${inp} max-h-[9.5rem] resize-y overflow-y-auto ${toneOver ? "!border-coral" : ""}`}
                rows={3}
                value={scriptToneText}
                placeholder="AI 生成时可自动填入；开局与每回合注入，最多 5000 字"
                onChange={(e) => setC({ prompt: applyScriptTone(c.prompt, e.target.value) })}
              />
              <FieldErr>{toneErr}</FieldErr>
            </label>
            <div>
              <span className={lbl}>默认文风预设</span>
              <Help>新开局自动启用（最多 3 个）；玩家仍可在游戏设置里改。</Help>
              <WritingStylePresetPicker
                value={c.defaultWritingStyleIds}
                hint="为新局预选文风；与上方系统提示词互补，不互相替代。"
                onChange={(ids) => {
                  const next = clampWritingStyleIds(ids);
                  setC({ defaultWritingStyleIds: next.length ? next : undefined });
                }}
              />
            </div>
            <div>
              <span className={lbl}>类型</span>
              <div className="inline-flex max-w-full flex-wrap rounded-lg border border-line bg-paper-2 p-0.5 text-[12px] font-bold">
                {(["world", "addon"] as const).map((k) => (
                  <button key={k} onClick={() => setM({ ...m, kind: k })} className={`rounded-md px-2.5 py-1 sm:px-3 ${m.kind === k ? "bg-jade/15 text-jade-deep" : "text-ink-soft"}`}>
                    {k === "world" ? "世界观（单选）" : "叠加包（可多选）"}
                  </button>
                ))}
              </div>
              <Help>世界观是一局的底座；叠加包在世界观之上覆盖 / 追加内容。</Help>
            </div>
            {m.kind === "addon" && (
              <div>
                <span className={lbl}>列表内容合并方式</span>
                <div className="inline-flex rounded-lg border border-line bg-paper-2 p-0.5 text-[12px] font-bold">
                  {([["merge", "追加合并（推荐）"], ["replace", "整体替换"]] as const).map(([k, l]) => (
                    <button key={k} onClick={() => setM({ ...m, slotMerge: k })} className={`rounded-md px-3 py-1 ${(m.slotMerge ?? "replace") === k ? "bg-jade/15 text-jade-deep" : "text-ink-soft"}`}>{l}</button>
                  ))}
                </div>
                <Help>头衔、课程、打工、周末活动、建角选项等列表：追加合并 = 只加新条目 / 覆盖同 id 条目，世界观原有的保留；整体替换 = 只用本包写的。</Help>
              </div>
            )}
            <div>
              <span className={lbl}>依赖</span>
              {otherMods.length === 0 ? <p className="text-[11.5px] text-ink-soft">没有其他模组可依赖。</p> : (
                <div className="flex flex-wrap gap-1.5">
                  {otherMods.map((x) => {
                    const on = deps.includes(x.id);
                    return (
                      <button key={x.id} onClick={() => setM({ ...m, dependencies: on ? deps.filter((d) => d !== x.id) : [...deps, x.id] })}
                        className={`rounded-full border px-2.5 py-0.5 text-[11.5px] ${on ? "border-jade bg-jade/15 text-jade-deep" : "border-line text-ink-soft"}`}>
                        {on ? <IconCheck size={12} className="mr-0.5 inline" /> : null}{x.name}
                      </button>
                    );
                  })}
                </div>
              )}
              <Help>叠加包通常依赖某个世界观；缺少依赖时该包会被跳过。</Help>
            </div>
            {/* 功能注释：题材由作者自选；完整编辑器可另调通讯皮肤 */}
            <WorldThemeFields
              value={worldTheme}
              tags={platformThemeTags}
              onPatch={(patch) => setM(patchWorldTheme(m, patch))}
            />
          </>
        ) : null}
        {!authorSimplify ? (
          <div className="mt-3 border-t border-line pt-3">
            <p className="mb-1.5 text-[12.5px] font-bold text-ink">音乐 <span className="font-normal text-ink-soft">· 上传音乐，或从素材库与平台曲库选用</span></p>
            <ModBgmEditor bgm={c.bgm} audioRefs={c.audioRefs} platformAudioRefs={c.platformAudioRefs} platformAutoplay={c.platformAutoplay} musicOrder={c.musicOrder} onChange={(patch) => setC(patch)} />
          </div>
        ) : null}
      </Section>

      <Section
        g="base"
        title="时间与推进"
        target="author-field-start-date"
        on={[c.startDate, c.travel?.apPerTurn, c.travel?.advanceUnit].some(has)}
        hint="开局日历 · 行动点 · 每次推进多久"
        count={[c.startDate, c.travel?.apPerTurn, c.travel?.advanceUnit, c.travel?.advanceDays].filter((x) => x !== undefined && x !== "").length || undefined}
        defaultOpen={authorSimplify || undefined}
      >
        {/* 功能注释：先定开局日历，再配行动点/推进步长；日历规则见行动点旁短提示 */}
        <div className="space-y-1 rounded-xl border border-line bg-paper-2/40 p-2.5">
          <div className="flex flex-wrap items-baseline justify-between gap-x-2 gap-y-0.5">
            <span className="text-[12px] font-bold text-ink">开局日期</span>
            <span className="text-[10.5px] text-ink-soft">本剧日历从这一天起算</span>
          </div>
          <StartDateSelects
            data-author-field="author-field-start-date"
            value={c.startDate}
            prefix={
              <input className={`${inp} !w-28 !rounded-lg !px-2.5 !py-1.5`} aria-label="纪年前缀" value={c.datePrefix ?? ""} maxLength={16} placeholder="纪年前缀" onChange={(e) => setC({ datePrefix: e.target.value || undefined })} />
            }
            onChange={(startDate) => setC({ startDate })}
          />
          <FieldErr>{dateErr}</FieldErr>
        </div>
        <ModTravelEditor part="pace" value={c.travel} rooms={roomIds.map((id) => ({ id, name: rooms[id].name ?? id }))} onChange={(travel) => setC({ travel })} />
      </Section>

      {/* 功能注释：头像（私库/公库/分类）归①基础；单块配置，随模组保存/导入导出，不写平台全局 */}
      <Section
        g="base"
        title="头像"
        on={has(c.avatars)}
        hint="匹配优先级 · 官方风格 · 个人头像池"
        count={(Object.keys(c.avatars?.pools ?? {}).length + (c.avatars?.stylePacks?.length ?? 0) + (c.avatars?.match ? 1 : 0)) || undefined}
        defaultOpen
      >
        <ModAvatarPoolsEditor value={c.avatars} onChange={(avatars) => setC({ avatars })} confirm={confirm} />
      </Section>

      {/* 功能注释：建角在①基础、地点之上；属性/开局资金/字段合并为统一「建角字段」列表；人物线路不再挂在建角下 */}
      <Section
        g="base"
        title="建角"
        target="author-field-start-money"
        on={has(c.customAttrs) || has(c.creation?.fields) || has(c.creation?.builtin) || c.startMoney !== undefined || !!c.moneyLabel || startFactions.length > 0 || has(c.relations) || !!c.creation?.startSpouse || !!c.creation?.startDating}
        hint="建角字段 · 开局资金与关系"
        count={(c.customAttrs?.length ?? 0) + (c.creation?.fields?.length ?? 0) + Object.keys(c.creation?.builtin ?? {}).length + (c.startMoney !== undefined ? 1 : 0) || undefined}
        defaultOpen={authorSimplify || undefined}
      >
        <ModCreationFieldsEditor creation={c.creation} backgrounds={c.backgrounds}
          attrs={c.customAttrs} startMoney={c.startMoney} moneyLabel={c.moneyLabel}
          focusAuthorField={focusAuthorField}
          statLabels={c.stats?.labels} npcs={npcs.map((p) => ({ id: p.id, name: p.name }))}
          onChange={({ creation }) => setC({ creation })}
          onAttrs={(customAttrs) => setC({ customAttrs })}
          onStartMoney={(v) => setC({ startMoney: v })}
          onMoneyLabel={(v) => setC({ moneyLabel: v })}
          factionCount={startFactions.length}
          factionSettings={
            <FactionsEditor
              value={startFactions}
              repOn={showPlay("factionRep")}
              rooms={roomIds.map((id) => ({ id, name: rooms[id]?.name || id, parent: rooms[id]?.parent }))}
              memberCount={(id) => npcs.filter((x) => x.factionId === id).length}
              onChange={(next) => setC({ creation: { ...(c.creation ?? {}), startFactions: next } as typeof c.creation })}
              aiCtx={moduleAiCtx}
              aiContent={moduleAiContent}
              onAiApply={applyModuleAiPatch}
              confirmDelete={(message) => confirm(message, { ok: "删除" })}
            />
          }
          relationshipSettings={
            <ModRelationsEditor value={c.relations} moneyLabel={c.moneyLabel} hasWorkPlay={showPlay("gigs")} npcs={npcs.map((n) => ({ id: n.id, name: n.name || n.id }))}
              keyOptions={perkKeyOptions({
                noBuiltin: true,
                statLabels: {},
                statOrder: [],
                attrs: c.customAttrs,
                metaLabels: c.stats?.metaLabels,
                term: (k, fb) => c.terms?.[k] ?? fb,
              })} onChange={(relations) => setC({ relations: relations as Mod["content"]["relations"] })} />
          }
        />
      </Section>

      {/* 功能注释：地点名字与出口留在①基础、建角之下；作品展示封面已在基本信息名称上方 */}
      <Section g="base" title="地点" target="author-field-rooms" on={has(c.rooms) || has(c.startRoom) || has(c.worldMaps)} hint="先配大地图，再加地点，并选好开局落脚点" count={roomIds.length} defaultOpen={authorSimplify || undefined}
        headerControl={<ModuleAiCompleteControls module="rooms" ctx={moduleAiCtx} content={moduleAiContent} label="AI 补全" onApply={applyModuleAiPatch} />}
      >
        <div data-author-section="author-field-start-room">
          <ModRoomTreeEditor
            rooms={rooms}
            worldMaps={c.worldMaps}
            startRoom={c.startRoom}
            imageGen={imageGenBinding}
            conditionMetrics={[
              ...draftSrcs.filter(({ key }) => key.startsWith("c:")),
              ...(["fame", "stress", "reputation", "energy"] as const).flatMap((key) => {
                const raw = c.stats?.metaLabels?.[key];
                const label = typeof raw === "string" ? raw.trim() : "";
                return label ? [{ key, label }] : [];
              }),
            ]}
            tracks={locationBgmOptions(c, { author: game?.audio ?? [], platform: PLATFORM_AUDIO })}
            emptyHint={m.kind === "world" ? "请至少添加一个地点，玩家才能在故事里走动。" : "叠加包可不单独配地点，沿用世界观里的地图即可。"}
            onChange={(next, startRoom, nextMaps) => setC({ rooms: next, startRoom, worldMaps: nextMaps })}
            onDelete={delRoom}
            onRename={renameRoom}
          />
        </div>
      </Section>

      {/* 功能注释：作者态将音乐置于地点之后，避免打断「时间→头像→建角→地点」主路径 */}
      {authorSimplify ? (
        <Section
          g="base"
          title="音乐"
          collapsed
          on={has(c.bgm) || has(c.audioRefs) || has(c.platformAudioRefs)}
          hint="选填 · 上传音乐，或从素材库与平台曲库选用"
          count={(c.audioRefs?.length ?? 0) + (c.platformAudioRefs?.length ?? 0) + (c.bgm ? 1 : 0) || undefined}
        >
          <ModBgmEditor bgm={c.bgm} audioRefs={c.audioRefs} platformAudioRefs={c.platformAudioRefs} platformAutoplay={c.platformAutoplay} musicOrder={c.musicOrder} onChange={(patch) => setC(patch)} />
        </Section>
      ) : null}

      <Section
        g="role"
        title="人物"
        on={has(c.npcs) || has(c.contacts)}
        hint="须有名有姓 · 身份 · 标签 · 过往经历 · 情感关系"
        count={npcs.length || undefined}
        headerControl={
          <ModuleAiCompleteControls
            module="npcs"
            ctx={moduleAiCtx}
            content={moduleAiContent}
            label="AI 补全"
            onApply={applyModuleAiPatch}
          />
        }
      >
        {/* 功能注释：关系档位已改为平台固定（W-01），编辑器不再提供配置 */}
        {npcs.length === 0 && <EmptyState>还没有人物。</EmptyState>}
        {npcs.map((n, i) => {
          const cardKey = npcCardKey(n, i);
          const cardCollapsed = collapsedNpcIds.has(cardKey);
          return (
          <div key={cardKey} className="npc-edit-card min-w-0 space-y-1.5 overflow-x-hidden rounded-xl border border-line bg-paper px-2 py-1.5" data-npc-card-collapsed={cardCollapsed ? "1" : "0"}>
            {/* ① 身份：头像 + 姓名 + 身份；右上角独立折叠，收起时仅保留本行与展开按钮 */}
            <div className="flex min-w-0 items-end gap-1">
              <Avatar src={n.avatar} name={String(n.name ?? "") || "人物"} appearance={n} size={32} excludeAvatars={npcs.flatMap((x, j) => j !== i && x.avatar ? [x.avatar] : [])} onPick={(url) => setNpc(i, { avatar: url || undefined })} />
              <label className="min-w-0 max-w-[8rem] flex-[1_1_5rem]">
                <span className={lblNpc}>姓名 *</span>
                <input
                  className={`${inpNpc} font-medium ${improperPersonNameReason(n.name) ? "!border-danger" : ""}`}
                  value={String(n.name ?? "")}
                  placeholder="姓名 *"
                  aria-label="姓名（须有名有姓）"
                  onChange={(e) => setNpc(i, { name: e.target.value })}
                />
              </label>
              <label className="min-w-0 flex-[2_1_7rem]">
                  <span className={lblNpc}>身份</span>
                  <input className={inpNpc} value={n.role} placeholder="如：永宁侯府世子" aria-label="身份（一句话定位）" onChange={(e) => setNpc(i, { role: e.target.value })} />
              </label>
              {!cardCollapsed && (
                <>
                  <ModuleAiCompleteControls
                    module="npcs"
                    focusId={n.id}
                    focusName={n.name}
                    ctx={moduleAiCtx}
                    content={moduleAiContent}
                    label="AI 补全"
                    onApply={applyModuleAiPatch}
                  />
                  <button type="button" className="shrink-0 rounded-lg border border-line px-2 py-1 text-[11.5px] font-semibold text-ink-soft transition hover:border-coral hover:bg-coral/10 hover:text-coral" onClick={async () => { if (await confirm(`删除人物「${n.name || n.id}」？`)) setC({ npcs: npcs.filter((_, j) => j !== i) }); }} aria-label="删除人物">删除</button>
                </>
              )}
              <button
                type="button"
                className="ml-auto grid h-8 w-8 shrink-0 place-items-center rounded-full border border-line bg-paper text-[13px] text-ink-soft transition hover:border-jade hover:bg-paper-2 hover:text-ink"
                aria-expanded={!cardCollapsed}
                aria-label={cardCollapsed ? "展开人物表" : "折叠人物表"}
                data-npc-card-toggle="1"
                onClick={() => toggleNpcCardCollapsed(cardKey)}
              >
                <span aria-hidden className={`inline-block transition ${cardCollapsed ? "" : "rotate-90"}`}>›</span>
              </button>
            </div>
            {!cardCollapsed && (
            <>
            {improperPersonNameReason(n.name) && (
              <p className="text-[10.5px] text-coral">{improperPersonNameReason(n.name)}</p>
            )}
            <div className="grid min-w-0 grid-cols-[auto_minmax(0,1fr)_minmax(0,1.2fr)] items-end gap-1.5">
              <label>
                <span className={lblNpc}>年龄 *</span>
                <input type="number" min={0} className={`${inpNpc} !w-[4.5rem] !px-2 ${typeof n.age === "number" ? "" : "!border-danger"}`} value={n.age ?? ""} placeholder="年龄" aria-label="年龄（必填）"
                  onChange={(e) => setNpc(i, { age: e.target.value === "" ? undefined : Math.max(0, Math.trunc(Number(e.target.value))) })} />
              </label>
              <fieldset className="min-w-0">
                <legend className={lblNpc}>性别 *</legend>
                <div
                  role="radiogroup"
                  aria-label="性别（必填，选项来自建角字段）"
                  className={`grid h-9 gap-1 rounded-lg bg-ink/[0.045] p-0.5 ring-1 ring-inset ${String(n.gender ?? "").trim() ? "ring-line/40" : "ring-danger/60"}`}
                  style={{ gridTemplateColumns: `repeat(${Math.max(genderOptions.length, 1)}, minmax(0, 1fr))` }}
                >
                  {genderOptions.map((g) => {
                    // 功能注释：选中用主题红底白字+勾，未选浅底深字浅灰边；始终仅一项高亮，保存值回填时同样生效
                    const on = n.gender === g;
                    return (
                      <button
                        key={g}
                        type="button"
                        role="radio"
                        aria-checked={on}
                        onClick={() => setNpc(i, { gender: g })}
                        className={`inline-flex items-center justify-center gap-0.5 rounded-md text-[12px] font-bold transition ${
                          on
                            ? "bg-coral text-white shadow-sm"
                            : "border border-line/80 bg-paper/90 text-ink hover:bg-paper"
                        }`}
                      >
                        {on ? <IconCheck size={12} aria-hidden className="shrink-0 opacity-95" /> : null}
                        {g}
                      </button>
                    );
                  })}
                  {(() => {
                    const cur = String(n.gender ?? "").trim();
                    return cur && !genderOptions.includes(cur) ? (
                      <button type="button" role="radio" aria-checked className="inline-flex items-center justify-center gap-0.5 rounded-md bg-coral px-1 text-[11px] font-bold text-white shadow-sm" onClick={() => setNpc(i, { gender: undefined })}>
                        <IconCheck size={11} aria-hidden className="shrink-0 opacity-95" />
                        {cur}·点清
                      </button>
                    ) : null;
                  })()}
                </div>
              </fieldset>
              <fieldset className="min-w-0">
                <legend className={lblNpc}>生日</legend>
                <div className="grid grid-cols-2 gap-1">
                  <select
                    className={inpNpc}
                    value={n.birthday?.m ?? ""}
                    aria-label="生日月份（选填）"
                    onChange={(e) => {
                      const m = Number(e.target.value);
                      if (!m) { setNpc(i, { birthday: undefined }); return; }
                      const maxD = [31, 29, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][m - 1];
                      setNpc(i, { birthday: { m, d: Math.min(n.birthday?.d ?? 1, maxD) } });
                    }}
                  >
                    <option value="">月</option>
                    {Array.from({ length: 12 }, (_, k) => <option key={k} value={k + 1}>{k + 1} 月</option>)}
                  </select>
                  <select
                    className={inpNpc}
                    value={n.birthday?.d ?? ""}
                    aria-label="生日日期（选填）"
                    disabled={!n.birthday?.m}
                    onChange={(e) => {
                      const d = Number(e.target.value);
                      if (!n.birthday?.m || !d) return;
                      setNpc(i, { birthday: { m: n.birthday.m, d } });
                    }}
                  >
                    <option value="">日</option>
                    {n.birthday?.m
                      ? Array.from({ length: [31, 29, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][n.birthday.m - 1] }, (_, k) => <option key={k} value={k + 1}>{k + 1} 日</option>)
                      : null}
                  </select>
                </div>
              </fieldset>
            </div>
            <div className={`grid min-w-0 gap-1 ${startFactionIds.size > 0 ? "grid-cols-[minmax(0,3fr)_minmax(0,2fr)]" : "grid-cols-1"}`}>
              <label className="min-w-0">
                <span className={lblNpc}>所在地点（选填）</span>
                <select className={`${inpNpc} truncate`} value={n.home || ""} aria-label="所在地点（可选）" onChange={(e) => setNpc(i, { home: e.target.value })}>
                  <option value="">所在地点</option>
                  {!!n.home && !roomIds.includes(n.home) ? (
                    <option value={n.home}>{n.home}（依赖模组的地点）</option>
                  ) : null}
                  {roomIds.map((x) => <option key={x} value={x}>{rooms[x].name || x}</option>)}
                </select>
              </label>
              {startFactionIds.size > 0 && <label className="min-w-0">
                <span className={lblNpc}>所属势力（选填）</span>
                <select
                  className={`${inpNpc} truncate`}
                  value={startFactionIds.has(n.factionId ?? "") ? (n.factionId ?? "") : ""}
                  aria-label="所属势力（可选）"
                  onChange={(e) => {
                    const factionId = sanitizeNpcFactionId(e.target.value, startFactionIds);
                    setNpc(i, { factionId, factionStance: factionId ? (sanitizeNpcFactionStance(n.factionStance) ?? "member") : undefined });
                  }}
                >
                  <option value="">所属势力（可选）</option>
                  {namedFactions.map((f) => <option key={f.id} value={f.id}>{f.name}</option>)}
                </select>
              </label>}
            </div>
            {/* 功能注释：创作者配置成员立场并可锁死；锁定后局内人脉 / 阵营面板不可改所属与立场 */}
            {startFactionIds.size > 0 && (
              <div className="flex min-w-0 flex-wrap items-end gap-2">
                {startFactionIds.has(n.factionId ?? "") ? (
                  <label className="min-w-0 flex-1 basis-[8rem]">
                    <span className={lblNpc}>成员立场</span>
                    <select
                      className={`${inpNpc} truncate`}
                      value={sanitizeNpcFactionStance(n.factionStance) ?? "member"}
                      aria-label="成员立场"
                      onChange={(e) => setNpc(i, { factionStance: sanitizeNpcFactionStance(e.target.value) ?? "member" })}
                    >
                      {(Object.keys(STANCE_LABEL) as FactionStance[]).map((k) => (
                        <option key={k} value={k}>{STANCE_LABEL[k]}</option>
                      ))}
                    </select>
                  </label>
                ) : null}
                <label className="flex items-center gap-2 self-end pb-1 text-[12px] text-ink">
                  <input
                    type="checkbox"
                    className="accent-[var(--jade)]"
                    checked={!!n.factionLocked}
                    aria-label="锁定所属势力与立场"
                    onChange={(e) => setNpc(i, { factionLocked: e.target.checked || undefined })}
                  />
                  锁定所属（玩家不可改）
                </label>
              </div>
            )}
            <div className="grid gap-1.5 sm:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]">
              <label className="flex min-w-0 flex-col">
                <span className={lblNpc}>外观 · 发型／面容／衣着</span>
                <textarea className={`${inpNpc} max-w-full flex-1 resize-y`} rows={2} value={n.appearancePrompt ?? ""} placeholder="如：黑色齐肩发，圆脸，杏眼，米色针织衫"
                  onChange={(e) => setNpc(i, { appearancePrompt: e.target.value || undefined })} />
              </label>
              <div className="flex flex-col gap-1 self-end pb-1">
                <label className="flex items-center gap-2 text-[12px] text-ink">
                  <input type="checkbox" className="accent-[var(--jade)]" checked={inPhoneContacts(n)} onChange={(e) => setNpc(i, phoneContactsPatch(e.target.checked, n))} />
                  开局进手机通讯录
                </label>
                {/* 功能注释：作者控制该人物是否出现在作品详情页的角色卡里；缺省展示，取消勾选写 false */}
                <label className="flex items-center gap-2 text-[12px] text-ink" title="取消勾选后，该人物不会出现在作品详情页的「本作品角色」里，适合隐藏剧透角色">
                  <input
                    type="checkbox"
                    className="accent-[var(--jade)]"
                    checked={n.showOnDetail !== false}
                    aria-label="在作品详情页展示该人物"
                    onChange={(e) => setNpc(i, { showOnDetail: e.target.checked ? undefined : false })}
                  />
                  在详情页展示
                </label>
              </div>
            </div>
            <NpcTagsPicker value={n.tags} onChange={(tags) => setNpc(i, { tags })} />
            {/* 功能注释：常用语紧挨人物标签下方 */}
            <div className="space-y-1">
              <NpcSpeechSettings key={n.id} npc={n}
                onChange={(v) => setNpc(i, { catchphrase: v })}
                onVoiceChange={(v) => setNpc(i, { ttsVoice: v || undefined })} />
            </div>
            <label className="flex min-w-0 flex-col">
              <span className={lblNpc}>人物描述 · 约 300 字</span>
              <textarea
                className={`${inpNpc} max-w-full resize-y`}
                rows={5}
                value={n.bio}
                placeholder="外观 + 性格 + 特质 + 背景，贴合世界观"
                onChange={(e) => setNpc(i, { bio: e.target.value })}
              />
            </label>
            {/* 功能注释：代表作等栏目仅演艺事业玩法显示，避免每个剧本都塞娱乐圈模板 */}
            {showCareerNpcFields && (
              <div className="min-w-0 space-y-1 rounded-lg border border-line bg-paper-2 p-1.5">
                <div className="flex min-w-0 flex-wrap items-center gap-1">
                  <input className={`${inpNpc} !w-auto min-w-0 flex-1 basis-32`} value={n.worksLabel ?? ""} placeholder="栏目名：代表作" onChange={(e) => setNpc(i, { worksLabel: e.target.value || undefined })} />
                  <button
                    type="button"
                    aria-pressed={!n.worksPlain}
                    className={`shrink-0 rounded-full border px-2.5 py-1 text-[11.5px] font-semibold transition ${!n.worksPlain ? "border-jade/50 bg-jade/15 text-jade" : "border-line bg-paper text-ink-soft hover:border-jade/40 hover:text-ink"}`}
                    onClick={() => setNpc(i, { worksPlain: n.worksPlain ? undefined : true })}
                  >
                    {!n.worksPlain ? "《书名号》" : "纯文字"}
                  </button>
                </div>
                <textarea className={`${inpNpc} max-w-full resize-y`} rows={2} value={(n.works ?? []).join("\n")} placeholder={"每行一条，如：\n风起南巷\n半城烟雨\n（留空 = 资料卡不显示这一栏）"}
                  onChange={(e) => { const w = e.target.value.split(/\n/).map((x) => x.replace(/^《|》$/g, "")); setNpc(i, { works: w.some((x) => x.trim()) ? w : undefined }); }} />
                <p className="truncate text-[10.5px] text-ink-soft">资料卡：{(n.worksLabel ?? "").trim() || "代表作"} · {worksMarkPreview(n.works, n.worksPlain)}</p>
              </div>
            )}
            <details className="rounded-lg border border-line bg-paper-2 p-1.5">
              <summary className="cursor-pointer text-[12px] font-bold text-ink">时间线 <span className="font-normal text-ink-soft">· {n.timeline?.length ? `${n.timeline.length} 条` : "过往经历"}</span></summary>
              <div className="mt-1"><TimelineEditor compact value={n.timeline} onChange={(timeline) => setNpc(i, { timeline })} /></div>
            </details>
            <section className="space-y-2" aria-label="关系网">
              <p className="mb-0 text-[13px] font-bold text-ink">情感关系</p>
              <div className="grid grid-cols-3 gap-2 rounded-[var(--radius-ui)] border border-line bg-paper px-1 py-2 shadow-[var(--shadow-ui)]">
                {([
                  ["spouse", "现任伴侣"] as const,
                  ["parents", "父母"] as const,
                  ["children", "子女"] as const,
                ]).map(([key, label]) => {
                  const value = n.family?.[key];
                  const refs = Array.isArray(value) ? value : value ? [value] : [];
                  const update = (next: typeof refs) => {
                    if (key === "spouse") setNpc(i, { family: { ...n.family, spouse: next[0] ?? null } });
                    else setNpc(i, { family: { ...n.family, [key]: next } });
                  };
                  const options = npcs.filter((person) => person.id && person.id !== n.id && !refs.some((ref) => ref.id === person.id));
                  return (
                    <div key={key} className="flex min-h-[72px] flex-col items-center justify-start gap-1 px-1.5 text-center">
                      <span className="text-[11px] font-semibold text-ink-soft">{label}</span>
                      {refs.length === 0 ? (
                        <span className="text-[12.5px] text-ink-soft">暂无</span>
                      ) : (
                        <div className="flex w-full flex-col items-center gap-0.5">
                          {refs.map((ref, index) => (
                            <button
                              key={index}
                              type="button"
                              title="点击移除"
                              className="max-w-full truncate text-[12.5px] font-bold leading-snug text-ink underline-offset-2 hover:text-coral hover:underline"
                              onClick={() => update(refs.filter((_, j) => j !== index))}
                            >
                              {npcs.find((person) => person.id === ref.id)?.name || ref.name}
                            </button>
                          ))}
                        </div>
                      )}
                      {(key !== "spouse" || refs.length === 0) && options.length > 0 && (
                        <select
                          className="mt-auto w-full truncate rounded-md border border-dashed border-line bg-paper-2 px-1 py-0.5 text-[11px] text-ink-soft outline-none focus:border-jade"
                          aria-label={`添加${label}`}
                          value=""
                          onChange={(event) => {
                            const person = options.find((option) => option.id === event.target.value);
                            if (person) update([...refs, { id: person.id, name: person.name }]);
                          }}
                        >
                          <option value="">添加</option>
                          {options.map((person) => <option key={person.id} value={person.id}>{person.name || "未命名人物"}</option>)}
                        </select>
                      )}
                    </div>
                  );
                })}
              </div>
              {/* 功能注释：对主角的初始友好/爱慕 → init / initRomantic；展示「姓名（主角）」，改名只改文案 */}
              {(() => {
                const toward = resolveNpcTowardPlayer(n, protagonistAffIds);
                return (
                  <div className="space-y-1.5 rounded-[var(--radius-ui)] border border-line bg-paper px-2.5 py-2 shadow-[var(--shadow-ui)]" data-npc-toward-protagonist="1">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="text-[12px] font-bold text-ink">对谁的好感</p>
                      <span className="text-[10.5px] text-ink-soft">友好 -100~100 · 爱慕 0~100 · 正式开局生效</span>
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="min-w-0 flex-1 basis-[8rem] truncate text-[12px] font-semibold text-ink" title={protagonistAffLabel}>
                        {protagonistAffLabel}
                      </span>
                      <label className="flex items-center gap-1 text-[10.5px] text-ink-soft">
                        友好
                        <input
                          type="number"
                          min={-100}
                          max={100}
                          className="w-[4.25rem] rounded-lg border border-line bg-paper-2 px-1.5 py-1 text-center text-[12px] tabular-nums text-ink outline-none focus:border-jade"
                          aria-label="对主角初始友好"
                          value={toward.friendship}
                          onChange={(e) => {
                            const v = Math.max(-100, Math.min(100, Math.round(Number(e.target.value) || 0)));
                            setNpc(i, { init: v });
                          }}
                        />
                      </label>
                      <label className="flex items-center gap-1 text-[10.5px] text-ink-soft">
                        爱慕
                        <input
                          type="number"
                          min={0}
                          max={100}
                          className="w-[4.25rem] rounded-lg border border-line bg-paper-2 px-1.5 py-1 text-center text-[12px] tabular-nums text-ink outline-none focus:border-jade"
                          aria-label="对主角初始爱慕"
                          value={toward.romantic}
                          onChange={(e) => {
                            const v = Math.max(0, Math.min(100, Math.round(Number(e.target.value) || 0)));
                            setNpc(i, { initRomantic: v || undefined });
                          }}
                        />
                      </label>
                    </div>
                  </div>
                );
              })()}
              {/* 功能注释：affTo = 对其他 NPC；对主角行（含线路 hero / 孤儿 id）已折进上方 init */}
              <div className="space-y-1.5 rounded-[var(--radius-ui)] border border-line bg-paper px-2.5 py-2 shadow-[var(--shadow-ui)]">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-[12px] font-bold text-ink">对其他人物的情感</p>
                  <span className="text-[10.5px] text-ink-soft">友好 -100~100 · 爱慕 0~100 · 有方向</span>
                </div>
                {(n.affTo ?? [])
                  .map((row, ri) => ({ row, ri }))
                  .filter(({ row }) => !isProtagonistAffTargetId(row.id, protagonistAffIds))
                  .map(({ row, ri }) => {
                  const others = npcs.filter((person) => person.id && person.id !== n.id);
                  const taken = new Set(
                    (n.affTo ?? [])
                      .map((x) => x.id)
                      .filter((id) => id !== row.id && !isProtagonistAffTargetId(id, protagonistAffIds)),
                  );
                  const love = typeof row.romantic === "number" && Number.isFinite(row.romantic) ? Math.max(0, Math.min(100, Math.round(row.romantic))) : 0;
                  return (
                    <div key={`${row.id}-${ri}`} className="flex flex-wrap items-center gap-1.5">
                      <select
                        className="min-w-0 flex-1 basis-[8rem] rounded-lg border border-line bg-paper-2 px-2 py-1 text-[12px] text-ink outline-none focus:border-jade"
                        aria-label="对方人物"
                        value={row.id}
                        onChange={(e) => {
                          const id = e.target.value;
                          const next = [...(n.affTo ?? [])];
                          next[ri] = { ...row, id };
                          setNpc(i, { affTo: next });
                        }}
                      >
                        {/* 功能注释：可改选为主角，保存时折进上方「对谁的好感」 */}
                        <option value={CANONICAL_PLAYER_AFF_ID}>{protagonistAffLabel}</option>
                        {!others.some((p) => p.id === row.id) && (
                          <option value={row.id}>{row.id || "（请选择）"}</option>
                        )}
                        {others.map((person) => (
                          <option key={person.id} value={person.id} disabled={taken.has(person.id)}>
                            {person.name || "未命名人物"}
                          </option>
                        ))}
                      </select>
                      <label className="flex items-center gap-1 text-[10.5px] text-ink-soft">
                        友好
                        <input
                          type="number"
                          min={-100}
                          max={100}
                          className="w-[4.25rem] rounded-lg border border-line bg-paper-2 px-1.5 py-1 text-center text-[12px] tabular-nums text-ink outline-none focus:border-jade"
                          aria-label="友好"
                          value={row.value}
                          onChange={(e) => {
                            const v = Math.max(-100, Math.min(100, Math.round(Number(e.target.value) || 0)));
                            const next = [...(n.affTo ?? [])];
                            next[ri] = { ...row, value: v };
                            setNpc(i, { affTo: next });
                          }}
                        />
                      </label>
                      <label className="flex items-center gap-1 text-[10.5px] text-ink-soft">
                        爱慕
                        <input
                          type="number"
                          min={0}
                          max={100}
                          className="w-[4.25rem] rounded-lg border border-line bg-paper-2 px-1.5 py-1 text-center text-[12px] tabular-nums text-ink outline-none focus:border-jade"
                          aria-label="爱慕"
                          value={love}
                          onChange={(e) => {
                            const v = Math.max(0, Math.min(100, Math.round(Number(e.target.value) || 0)));
                            const next = [...(n.affTo ?? [])];
                            next[ri] = { ...row, romantic: v || undefined };
                            setNpc(i, { affTo: next });
                          }}
                        />
                      </label>
                      <button
                        type="button"
                        className="shrink-0 rounded-lg border border-danger/30 bg-danger/5 px-2 py-1 text-[11.5px] font-semibold text-danger transition hover:bg-danger/10"
                        aria-label="删除这条情感"
                        onClick={() => {
                          const next = (n.affTo ?? []).filter((_, j) => j !== ri);
                          setNpc(i, { affTo: next.length ? next : undefined });
                        }}
                      >
                        移除
                      </button>
                    </div>
                  );
                })}
                <select
                  className="w-full rounded-lg border border-dashed border-line bg-paper-2 px-2 py-1 text-[12px] text-ink-soft outline-none focus:border-jade"
                  aria-label="添加对谁的好感"
                  data-add-aff-to="1"
                  value=""
                  onChange={(e) => {
                    const id = e.target.value;
                    if (!id) return;
                    // 功能注释：选主角写入规范 player 行，setNpc 会折进 init；选其他人进 affTo
                    setNpc(i, { affTo: [...(n.affTo ?? []), { id, value: 0 }] });
                  }}
                >
                  <option value="">＋ 对谁的好感</option>
                  <option value={CANONICAL_PLAYER_AFF_ID}>{protagonistAffLabel}</option>
                  {npcs
                    .filter(
                      (person) =>
                        person.id &&
                        person.id !== n.id &&
                        !(n.affTo ?? []).some((r) => r.id === person.id),
                    )
                    .map((person) => (
                      <option key={person.id} value={person.id}>
                        {person.name || "未命名人物"}
                      </option>
                    ))}
                </select>
              </div>
              {npcs.length < 2 && <p className="text-[11.5px] text-ink-soft">添加另一位角色后即可建立关系。</p>}
            </section>
            <FieldErr>{dupNpc.has(n.id) ? `id「${n.id}」重复` : ""}</FieldErr>
            </>
            )}
          </div>
          );
        })}
        <button className={btn} onClick={addNpc}>＋ 添加人物</button>
      </Section>

      {/* 功能注释：养成配置仅在已添加「养成包」时出现；未添加时本体只用推进 + 周记 */}
      {showPlay("grow") && (<>
      {/* 功能注释：养成页顺序 = 总开关 → 日程分类 → 已勾子项；养成并入③推进，契约标题仍为「总养成开关」。 */}
      <Section
        g="story"
        title="总养成开关"
        target="grow-modules"
        on={isGrowEnabled(c)}
        hint="先开养成，再勾要做的玩法；玩法内容往下填"
        defaultOpen
      >
        <label className={`flex cursor-pointer items-center gap-3 rounded-2xl border px-3.5 py-3 transition ${isGrowEnabled(c) ? "border-jade/50 bg-jade/10" : "border-line bg-paper-2/60"}`}>
          <span className="min-w-0 flex-1">
            <span className="block text-[13.5px] font-bold text-ink">启用养成</span>
            <span className="mt-0.5 block text-[11.5px] leading-relaxed text-ink-soft">
              {isGrowEnabled(c)
                ? "玩家用日程安排每天做什么；下面勾的是「有哪些玩法」，不是日程里的分组名。"
                : "已关闭：底栏变成「推进」。已填内容会保留，再打开还能用。"}
            </span>
          </span>
          <input
            type="checkbox"
            role="switch"
            className="peer sr-only"
            checked={isGrowEnabled(c)}
            onChange={(e) => setC(setGrowEnabled(c, e.target.checked))}
          />
          <span aria-hidden className="relative h-6 w-11 shrink-0 rounded-full bg-line transition peer-checked:bg-jade peer-focus-visible:ring-2 peer-focus-visible:ring-jade/40 after:absolute after:left-0.5 after:top-0.5 after:h-5 after:w-5 after:rounded-full after:bg-white after:shadow after:transition peer-checked:after:translate-x-5" />
        </label>

        {isGrowEnabled(c) && (
          <div className="space-y-2">
            <div className="flex items-baseline justify-between gap-2 pt-1">
              <p className="text-[12px] font-bold text-ink">要启用的玩法</p>
              <p className="text-[11px] text-ink-soft">勾选后，下方会出现对应配置区</p>
            </div>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {[
                ...GROW_MODULE_META.map((mod) => ({
                  id: mod.id as string, label: mod.label, hint: mod.hint, on: isGrowModuleOn(c, mod.id),
                  toggle: (v: boolean) => setC(v ? enableGrowModule(c, mod.id as GrowModuleId) : clearGrowModule(c, mod.id as GrowModuleId)),
                })),
                ...GROW_TUNING_SUB_META.map((mod) => ({
                  id: mod.id as string, label: mod.label, hint: mod.hint, on: isTuningModuleOn(c.tuning, mod.id),
                  toggle: (v: boolean) => {
                    const id = mod.id as GrowTuningSubId;
                    const nextTuning = v ? enableTuningModule(c.tuning ?? {}, id) : clearTuningModule(c.tuning ?? {}, id);
                    const patched = { ...c, tuning: pruneTuningSlot(nextTuning) as typeof c.tuning };
                    setC(id === "rest" && v ? ensureGrowScheduleCats(patched) : { tuning: patched.tuning });
                  },
                })),
              ].map((mod) => (
                <label
                  key={mod.id}
                  className={`flex cursor-pointer items-start gap-2.5 rounded-xl border px-3 py-2.5 transition ${mod.on ? "border-jade/60 bg-jade/[0.08] shadow-[inset_0_0_0_1px_color-mix(in_srgb,var(--jade)_25%,transparent)]" : "border-line bg-paper-2/40 hover:border-ink-soft/40"}`}
                >
                  <input type="checkbox" className="mt-0.5 h-4 w-4 shrink-0 accent-jade" checked={mod.on} onChange={(e) => mod.toggle(e.target.checked)} />
                  <span className="min-w-0">
                    <span className={`block text-[12.5px] font-bold ${mod.on ? "text-ink" : "text-ink/85"}`}>{mod.label}</span>
                    <span className="mt-0.5 block text-[11px] leading-snug text-ink-soft">{mod.hint}</span>
                  </span>
                </label>
              ))}
            </div>
            <Help>数值属性在「① 基础 → 建角」里定义；头衔请添加「头衔包」，不在养成页做名气分档。扣费、破产等经济规则在「④ 剧情 → 结局」里设置。</Help>
          </div>
        )}
      </Section>

      {isGrowEnabled(c) && (
        <Section
          g="story"
          title="日程分类"
          on={has(c.schedule?.cats)}
          hint="与课程 / 打工 / 休息联动 · 改名 / 说明 / 顺序 / 隐藏"
          defaultOpen
        >
          {/* 功能注释：打开养成后把模块对应分类挂进作品，编辑器与局内日程板同源 */}
          <ModScheduleEditor
            value={(ensureGrowScheduleCats(c).schedule) ?? c.schedule}
            onChange={(schedule) => setC({ schedule })}
            active={{
              work: has(c.gigs) || entBase,
              // 功能注释：分类与养成模块绑定，不要求已经填了课程/打工条目
              lesson: isGrowModuleOn(c, "courses"),
              job: isGrowModuleOn(c, "jobs"),
              rest: entBase || isTuningModuleOn(c.tuning, "rest") || (c.weekendActs ?? []).some(
                (w) => (w.cat ?? (w.id === "recuperate" ? "rest" : "social")) === "rest",
              ),
              social: isGrowModuleOn(c, "jobs") || (c.weekendActs ?? []).some(
                (w) => (w.cat ?? (w.id === "recuperate" ? "rest" : "social")) === "social",
              ),
            }}
          />
        </Section>
      )}

      {isGrowEnabled(c) && isGrowModuleOn(c, "courses") && (
        <Section g="story" title="培训课程" on={has(c.trainings)} hint="学费 · 体力 · 属性收益 · 等级与解锁条件" count={c.trainings?.length || undefined}>
          <ModTrainingsEditor builtinFame={entBase} value={c.trainings} stats={c.stats} attrs={c.customAttrs} onChange={(trainings) => setC({ trainings })} />
        </Section>
      )}

      {isGrowEnabled(c) && isGrowModuleOn(c, "jobs") && (
        <Section g="story" title="打工 · 周末活动" on={has(c.sideJobs) || has(c.weekendActs)} hint="收入 · 压力 · 属性收益 · 解锁条件" count={(c.sideJobs?.length ?? 0) + (c.weekendActs?.length ?? 0) || undefined}>
          <ModActsEditor builtinFame={entBase} jobs={c.sideJobs} acts={c.weekendActs} categories={c.schedule?.cats} stats={c.stats} attrs={c.customAttrs} onChange={(p) => setC(p)} />
        </Section>
      )}

      {isGrowEnabled(c) && isGrowModuleOn(c, "bills") && (
        <>
          <Section g="story" title="固定账单" collapsed target="author-field-bills" on={has(c.bills)} hint="按设定周期自动扣款">
            <ModRulesEditor stats={c.stats} attrs={c.customAttrs} value={{ bills: c.bills }} showTitles={false} onChange={(p) => setC(p)} />
          </Section>
          <Section g="story" title="周期收入" collapsed on={has(c.income)} hint="每周结算时按条件发放 / 扣除" count={c.income?.length}>
            <ModIncomeEditor value={c.income} onChange={(income) => setC({ income })} />
          </Section>
        </>
      )}

      {isGrowEnabled(c) && isGrowModuleOn(c, "gameRules") && (
        <Section g="story" title="规则列表" on={has(c.gameRules)} hint="每天 / 每周检查条件 · 触发事件或记一次数" count={c.gameRules?.length || undefined}>
          <Help>每条规则会在每天结束或每周结算时检查一次条件：满足就触发事件库里的一条事件，或给某个计数器记一次数（用来做「连续几天」「累计几次」这类判断）。显示「未挂钩事件」的规则命中后不会产生任何效果，记得展开挂上事件。</Help>
          <GameRulesEditor
            value={c.gameRules}
            events={c.fixedEvents}
            libraryEvents={c.events}
            metricKeys={draftRefs.metricKeys}
            onChange={({ gameRules, events }) => setC({
              gameRules,
              ...(events !== undefined ? { events } : {}),
            })}
          />
        </Section>
      )}

      {isGrowEnabled(c) && (() => {
        const tuneHint = [
          isTuningModuleOn(c.tuning, "dayGrade") ? "表现评级概率" : "",
          isTuningModuleOn(c.tuning, "rest") ? "休息减压" : "",
          isGrowModuleOn(c, "courses") ? "课程通用等级与倍率" : "",
          isGrowModuleOn(c, "jobs") ? "打工收入倍率" : "",
        ].filter(Boolean).join(" · ");
        if (!tuneHint) return null;
        return (
        <Section g="story" title="数值调节" collapsed on={has(c.tuning)} hint={tuneHint}>
          <ModTuningEditor
            value={c.tuning}
            stats={c.stats}
            attrs={c.customAttrs}
            npcs={npcs.map((p) => ({ id: p.id, name: p.name }))}
            showCourses={isGrowModuleOn(c, "courses")}
            showJobs={isGrowModuleOn(c, "jobs")}
            showCareer={false}
            showModulePicker={false}
            onChange={(tuning) => setC({ tuning })}
          />
        </Section>
        );
      })()}

      </>)}

      <CounterNamesList names={collectCounterNames(c.gameRules, c.fixedEvents, c.events, c.storylines, c.sidelines)} />

      <Section g="story" title="世界书" target="world-book" on={has(c.worldBook)} hint="挂地点或人物后按需注入" count={c.worldBook?.length}
        onAdd={() => {
          const entries = c.worldBook ?? [];
          const entry = blankWorldBookEntry((entries[entries.length - 1]?.order ?? 90) + 10);
          setC({ worldBook: [...entries, entry] });
          setOpenWorldBookEntry(entry.id);
        }}>
        <ModWorldBookEditor
          value={c.worldBook}
          open={openWorldBookEntry}
          setOpen={setOpenWorldBookEntry}
          onChange={(worldBook) => setC({ worldBook })}
          npcs={npcs.map((n) => ({ id: n.id, name: n.name || n.id }))}
          rooms={roomIds.map((id) => ({ id, name: rooms[id].name || id }))}
        />
      </Section>

      {/* 功能注释：固定事件与支线同一入口——桥段上演 / 任务进度共用条件体系，不再拆到剧情线 */}
      <Section
        g="story"
        title="固定事件"
        target="fixed-events"
        on={has(c.fixedEvents) || has(c.events) || has(c.sidelines)}
        hint="条件触发的桥段与可追踪支线"
        count={(c.fixedEvents?.length ?? 0) + (c.sidelines?.length ?? 0) || undefined}
      >
        {/* 功能注释：事件库只传本作品 events/eventGroups；新建为空，禁止回退娱乐圈 123 条预设 */}
        <FixedEventsPanel
          value={c.fixedEvents}
          storylines={c.storylines}
          sidelines={c.sidelines}
          libraryEvents={c.events}
          libraryGroups={c.eventGroups}
          worldContext={{
            title: m.name || m.id,
            setting: [m.description, readScriptTone(c.prompt)].filter(Boolean).join("\n"),
            scriptTone: readScriptTone(c.prompt) || undefined,
            // 功能注释：AI 帮写只读本作品表单：世界书 / 地点 / 人物 / 属性；没有就是空
            worldBook: (c.worldBook ?? []).map((w) => ({ id: w.id, title: w.title, keywords: keywordTexts(w.keywords).join("、"), content: w.content })),
            rooms: roomIds.map((id) => ({ id, name: rooms[id]?.name || id })),
            npcs: npcs.map((n) => ({ id: n.id, name: n.name || n.id })),
            metrics: draftSrcs.filter((x) => x.kind === "metric" && x.group !== "引擎内置（兜底）").map((x) => ({ key: x.key, label: x.label })),
            stats: draftSrcs.filter((x) => x.kind === "stat").map((x) => ({ key: x.key, label: x.label })),
          }}
          onChange={(v) => setC({ fixedEvents: v.length ? v : undefined })}
        />
        <div className="mt-4 space-y-2 border-t border-line/60 pt-3">
          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0">
              <p className="text-[11.5px] font-bold text-ink">支线进度</p>
              <p className="text-[10.5px] leading-snug text-ink-soft">玩家任务列表里的可追踪支线；先写完成条件，出现时机与奖励按需展开。</p>
            </div>
            <SidelineAddButton value={c.sidelines} onChange={(sidelines) => setC({ sidelines })} />
          </div>
          <SidelinesEditor value={c.sidelines} events={c.fixedEvents} storylines={c.storylines} onChange={(sidelines) => setC({ sidelines })} />
        </div>
      </Section>

      {/* 功能注释：主线 / 结局同页；支线已并入固定事件；透支破产等经济规则挂在结局小节 */}
      <Section
        g="story"
        title="剧情线"
        on={has(c.storylines) || has(c.endings) || has(c.timeLimit) || has(c.gradeDims) || has(c.tuning?.economy)}
        hint="主线 · 结局"
        count={(c.storylines?.length ?? 0) + (c.endings?.length ?? 0) || undefined}
      >
        <PlotLinesTabs
          counts={{ main: c.storylines?.length, end: c.endings?.length }}
          actions={{
            main: <StorylineAddButton value={c.storylines} onChange={(storylines) => setC({ storylines })} />,
          }}
          main={<StorylinesEditor value={c.storylines} sidelines={c.sidelines} events={c.fixedEvents} onChange={(storylines) => setC({ storylines })} />}
          end={
            <div className="space-y-4">
              <EndingsPanel
                value={c.endings}
                onChange={(v) => setC({ endings: v.length ? v : undefined })}
                timeLimitValue={c.timeLimit}
                onTimeLimitChange={(t) => setC({ timeLimit: t })}
                gradeDimsValue={c.gradeDims}
                onGradeDimsChange={(d) => setC({ gradeDims: d?.length ? d : undefined })}
                eventsValue={c.fixedEvents}
                startDateValue={c.startDate ?? c.calendar?.startDate}
                statsValue={c.stats}
                attrsValue={c.customAttrs}
                pathsValue={c.creation?.paths}
                peopleValue={npcs.map((p) => ({ id: p.id, name: p.name }))}
                storylinesValue={c.storylines}
                sidelinesValue={c.sidelines}
                aiCtx={moduleAiCtx}
                aiContent={moduleAiContent}
                onAiApply={applyModuleAiPatch}
              />
              <ModEconomyRulesPanel
                c={c}
                showBills={isGrowModuleOn(c, "bills")}
                onChange={setC}
              />
            </div>
          }
        />
      </Section>

      <Section
        g="base"
        title="已添加的玩法"
        on={has(c.playModInstalls) || m.kind === "world" || playModRecs.length > 0}
        count={c.playModInstalls?.length || undefined}
        collapsed={authorSimplify}
        hint={authorSimplify ? "选填 · 出行、事业、座驾等扩展玩法" : undefined}
        defaultOpen={!authorSimplify}
      >
        {(m.kind === "world" || !m.kind) && (
          <div className="overflow-hidden rounded-2xl border border-jade/20 bg-gradient-to-br from-jade/[0.08] via-paper to-paper">
            <div className="flex items-baseline justify-between gap-2 border-b border-jade/10 px-3.5 py-2.5">
              <span className="text-[13px] font-bold text-ink">创意工坊</span>
              <span className="text-[11px] text-ink-soft">可选 · 开放他人为本剧加玩法</span>
            </div>
            <div className="divide-y divide-line/50">
              <label className="flex cursor-pointer items-start gap-3 px-3.5 py-3 transition hover:bg-jade/[0.04]">
                <input
                  type="checkbox"
                  className="mt-0.5 h-4 w-4 shrink-0 accent-[var(--jade)]"
                  checked={!!c.workshop?.enabled}
                  onChange={(e) => {
                    const enabled = e.target.checked;
                    setC({
                      workshop: enabled
                        ? { enabled: true, playerCanToggle: c.workshop?.playerCanToggle !== false }
                        : undefined,
                    });
                  }}
                />
                <span className="min-w-0 flex-1">
                  <span className="block text-[13px] font-semibold text-ink">开启创意工坊</span>
                  <span className="mt-0.5 block text-[11.5px] leading-relaxed text-ink-soft">
                    允许他人为本剧创作专用玩法。
                  </span>
                </span>
              </label>
              {!!c.workshop?.enabled && (
                <label className="flex cursor-pointer items-start gap-3 px-3.5 py-3 transition hover:bg-jade/[0.04]">
                  <input
                    type="checkbox"
                    className="mt-0.5 h-4 w-4 shrink-0 accent-[var(--jade)]"
                    checked={c.workshop?.playerCanToggle !== false}
                    onChange={(e) => {
                      setC({
                        workshop: {
                          enabled: true,
                          playerCanToggle: e.target.checked,
                        },
                      });
                    }}
                  />
                  <span className="min-w-0 flex-1">
                    <span className="block text-[13px] font-semibold text-ink">开局可选玩法</span>
                    <span className="mt-0.5 block text-[11.5px] leading-relaxed text-ink-soft">
                      允许玩家在「游玩偏好」勾选已添加的玩法
                    </span>
                  </span>
                </label>
              )}
            </div>
          </div>
        )}
        <div className="flex flex-wrap items-center gap-2">
          <button type="button" className="rounded-full bg-jade px-3 py-1.5 text-[12px] font-semibold text-paper" onClick={() => setAddPlayOpen(true)}>添加玩法</button>
          <Help>
            玩法是给本剧加的可选内容，例如孕育、出行、座驾。点「添加玩法」就会启用，列表里删掉就关掉。人物、地点、建角请到上面各栏去配，不用在这里勾。
          </Help>
        </div>
        {/* 功能注释：只展示玩法组件互相依赖；作者态永不展示 registry 底座勾选（娱乐圈/校园骨架等） */}
        {(() => {
          const edges = summarizePlayModDeps(c.playModInstalls);
          if (!edges.length) return null;
          return (
            <div className="rounded-xl border border-line bg-paper-2 px-3 py-2.5">
              <p className="text-[12px] font-bold text-ink">玩法依赖摘要</p>
              <p className="mt-0.5 text-[11px] text-ink-soft">由玩法目录自动维护；缺依赖时添加玩法会提示一并安装。</p>
              <ul className="mt-2 space-y-1.5">
                {edges.map((e) => (
                  <li key={e.slug} className="text-[12px] text-ink">
                    <span className="font-semibold">{e.name}</span>
                    <span className="text-ink-soft"> → </span>
                    {e.needs.map((n, i) => (
                      <span key={n.slug}>
                        {i > 0 ? "、" : null}
                        <span className={n.installed ? "text-jade" : "text-danger"}>{n.name}{n.installed ? "" : "（未安装）"}</span>
                      </span>
                    ))}
                  </li>
                ))}
              </ul>
            </div>
          );
        })()}
        {playModRecs.length > 0 && (
          <div className="rounded-xl border border-jade/30 bg-jade/5 px-3 py-2.5">
            <p className="text-[12px] font-bold text-ink">按当前题材推荐</p>
            <p className="mt-0.5 text-[11px] text-ink-soft">不会自动添加；点「添加」后才写入本剧。</p>
            <ul className="mt-2 grid gap-2 sm:grid-cols-2">
              {playModRecs.map((rec) => (
                <li key={rec.id} className="flex items-center gap-2 rounded-xl border border-line/70 bg-paper px-2.5 py-2">
                  <div className="grid h-9 w-9 shrink-0 place-items-center rounded-lg border border-line bg-paper-2 text-jade" dangerouslySetInnerHTML={{ __html: rec.iconSvg }} />
                  <span className="min-w-0 flex-1">
                    <span className="block text-[12.5px] font-semibold text-ink">{rec.name}</span>
                    <span className="block text-[11px] text-ink-soft line-clamp-2">{rec.description}</span>
                  </span>
                  <button
                    type="button"
                    className="shrink-0 rounded-full border border-jade/50 bg-jade/10 px-2.5 py-0.5 text-[11px] font-bold text-jade"
                    onClick={() => void installRecommended(rec.slug)}
                  >
                    添加
                  </button>
                </li>
              ))}
            </ul>
          </div>
        )}
        {/* 功能注释：旧模组已有 travel 数据但不丢；引导到玩法卡片继续编辑 */}
        {!showPlay("travel") && has(c.travel?.modes) && (
          <p className="rounded-xl border border-line bg-paper-2 px-3 py-2 text-[12px] text-ink-soft">
            本剧已保存出行配置（数据仍保留）。请添加「出行与交通」后，才能继续用表单调整出行方式等。
          </p>
        )}
        <ul className="space-y-2">
          {(c.playModInstalls ?? []).map((inst, i) => {
            const cat = catalogBySlug(inst.slug);
            return (
              <li key={inst.modId} className="space-y-2 rounded-2xl border border-jade/40 bg-paper p-3">
                <div className="flex items-start gap-3">
                  <div
                    className="grid h-11 w-11 shrink-0 place-items-center rounded-xl border border-line bg-paper-2 text-jade"
                    dangerouslySetInnerHTML={{ __html: cat?.iconSvg || inst.iconSvg || "" }}
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-[13.5px] font-bold text-ink">{cat?.name || inst.slug}</span>
                      <span className="text-[11px] text-ink-soft">{inst.boundGameFileId ? "剧本专用" : "通用"}</span>
                      <span className="rounded-full border border-line px-2 text-[10.5px] text-ink-soft">
                        {cat?.componentKind === "phone_app" ? "手机应用" : "玩法"}
                      </span>
                    </div>
                    {!!cat?.description && <p className="mt-0.5 text-[11.5px] leading-relaxed text-ink-soft">{cat.description}</p>}
                  </div>
                  <div className="flex shrink-0 items-center gap-1.5">
                    <button
                      type="button"
                      className="rounded-full border border-line px-2.5 py-1 text-[11px] font-semibold text-ink-soft transition hover:border-danger hover:text-danger"
                      onClick={() => void removePlayInstall(inst.slug)}
                    >
                      移除
                    </button>
                  </div>
                </div>
                <div className="grid gap-2 border-t border-line/60 pt-2 sm:grid-cols-2">
                  {!!(cat?.needsNavEntry || inst.navLabel || cat?.defaultNavLabel) && (
                    <label><span className={lbl}>底栏显示名</span>
                      <input className={inp} value={inst.navLabel ?? ""} placeholder={cat?.defaultNavLabel || "不显示在底栏"}
                        onChange={(e) => {
                          const list = [...(c.playModInstalls ?? [])];
                          list[i] = { ...inst, ...pickPlayModOpenConfig({ navLabel: e.target.value }) };
                          setC({ playModInstalls: list });
                        }} />
                    </label>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      </Section>



      <Section
        g="base"
        title="底栏 DIY"
        on={has(c.navTabs) || has(c.navSize) || NAV_TAB_TERMS.some(({ k }) => !!c.terms?.[k])}
        hint="添加页签 · 改名 · 排序 · 显隐"
        count={c.navTabs?.filter((t) => t.on !== false).length || undefined}
        defaultOpen={authorSimplify || undefined}
      >
        <NavTabsModEditor
          terms={c.terms}
          features={c.features}
          navTabs={c.navTabs}
          navSize={c.navSize}
          onChange={(p) => setC(p)}
        />
      </Section>

      {showPlay("travel") && (
        <Section g="base" title="出行与交通" on={has(c.travel)} hint="已添加 · 可自定义出行方式与花费" count={c.travel?.modes?.length} defaultOpen>
          <ModTravelEditor part="transport" value={c.travel} rooms={roomIds.map((id) => ({ id, name: rooms[id].name ?? id }))} onChange={(travel) => setC({ travel })} />
        </Section>
      )}
      {showPlay("cars") && (
        <Section g="base" title="座驾" on={has(c.cars)} hint="已添加 · 购车与切换座驾（建议同时添加出行与交通）" count={c.cars?.length} defaultOpen>
          <ModCarsEditor
            cars={c.cars?.length ? c.cars : [{ id: "car1", name: "", price: 10000, resale: 0.5, comfort: 0, tag: "", desc: "" }]}
            travel={c.travel}
            world={`${m.name}${m.description ? `：${m.description}` : ""}`}
            statLabels={packAttrKeys(c.customAttrs)}
            rooms={roomIds.map((id) => ({ id, name: rooms[id].name ?? id }))}
            onChange={(p) => setC(p)}
          />
        </Section>
      )}
      {(showPlay("gigs") || showPlay("contracts") || showPlay("projects") || showPlay("industry")) && (
        <Section g="base" title="事业经营包" hint="通告 · 合约 · 影视 · 行业生态" on={has(c.gigs) || has(c.contracts) || has(c.projects) || has(c.industry)}>
          <PackSub title="玩法数值绑定" hint="名气 · 口碑 · 负面热度 · 体能 → 建角属性" on={has(c.metricBind)}>
            <p className="text-[11px] leading-snug text-ink-soft">通告、合约、影视项目的结算会读写这些数值。绑定到建角属性后按属性判定与增减；不绑定则该项不参与。</p>
            {c.customAttrs?.length ? (
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {METRIC_ROLES.map(({ role, label, hint }) => (
                  <label key={role} className="block">
                    <span className={lbl}>{label}</span>
                    <select className={inp} value={c.metricBind?.[role] ?? ""} onChange={(e) => {
                      const next = { ...(c.metricBind ?? {}) };
                      if (e.target.value) next[role] = e.target.value;
                      else delete next[role];
                      setC({ metricBind: Object.keys(next).length ? next : undefined });
                    }}>
                      <option value="">不绑定</option>
                      {c.customAttrs!.map((a) => <option key={a.id} value={a.id}>{a.label || a.id}</option>)}
                    </select>
                    <span className="mt-0.5 block text-[10px] text-ink-soft">{hint}</span>
                  </label>
                ))}
              </div>
            ) : (
              <p className="rounded-lg border border-dashed border-line px-2 py-1.5 text-[10.5px] text-ink-soft">本作品还没有建角属性。先在「建角」里添加属性，再回来绑定。</p>
            )}
          </PackSub>
          {showPlay("gigs") && (
            <PackSub title="通告库" hint="分类与阵容设置 · 门槛 · 酬劳 · 成长 · 星级价目表" count={c.gigs?.length || undefined} on={has(c.gigs) || has(c.gigPrices)} defaultOpen>
              <Help>分类、阵容、星级称号都能改成你的题材。</Help>
              <GigConfigEditor value={c.gigConfig} onChange={(gigConfig) => setC({ gigConfig })} />
              <ModGigsEditor value={c.gigs} prices={c.gigPrices} config={c.gigConfig} customAttrs={c.customAttrs} onChange={(gigs) => setC({ gigs })} onPrices={(gigPrices) => setC({ gigPrices })} />
            </PackSub>
          )}
          {showPlay("contracts") && (
            <PackSub title="经纪合约" hint="开局候选合约 · 通告性质 · 议价规则" count={c.contracts?.signing?.length || undefined} on={has(c.contracts)}>
              <SlotDataEditor value={c.contracts} starter={contractsStarter.starter} templates={contractsStarter.templates} onChange={(contracts) => setC({ contracts })}
                emptyText="还没写经纪合约，开局不会生效。" note="「开局候选合约」在建角最后一步让玩家签；「通告档位参数」和「议价规则」决定接通告时怎么谈价、会不会被抢。" />
            </PackSub>
          )}
          {showPlay("projects") && (
            <PackSub title="影视项目" hint="项目模板 · 试镜 · 片场事件 · 质量与上映 · 制片人" count={c.projects?.projects?.length || undefined} on={has(c.projects)}>
              <SlotDataEditor value={c.projects} starter={projectsStarter.starter} templates={projectsStarter.templates} onChange={(projects) => setC({ projects })}
                emptyText="还没写影视项目，开局不会生效。" note="「项目模板」是玩家能接的剧 / 电影 / 综艺；其余是试镜、拍摄、上映的结算参数，不确定就别动。" />
            </PackSub>
          )}
          {showPlay("industry") && (
            <PackSub title="行业生态" hint="经纪公司 · 片名库 · 代言品牌 · 奖项 · 圈内动态" count={c.industry?.companies?.length || undefined} on={has(c.industry)}>
              <SlotDataEditor value={c.industry} starter={industryStarter.starter} templates={industryStarter.templates} onChange={(industry) => setC({ industry })}
                emptyText="还没写行业生态，开局不会生效。" note="人气榜、周报和圈内新闻从这里取公司、片名、品牌与奖项。" />
            </PackSub>
          )}
        </Section>
      )}
      {showPlay("imageCrisis") && (
        <Section g="base" title="声誉舆情包" hint="人设 · 公开行动 · 危机 · 公关应对" on={has(c.imageCrisis)}>
          <PackSub title="舆情人设" hint="人设 · 公开行动 · 危机 · 公关应对 · 判定权重" count={c.imageCrisis?.crises?.length || undefined} on={has(c.imageCrisis)} defaultOpen>
            <SlotDataEditor value={c.imageCrisis} templates={imageCrisisStarter.templates} onChange={(imageCrisis) => setC({ imageCrisis })}
              emptyText="还没写舆情人设，开局不会生效。可在上方玩法区重新添加「声誉舆情包」载入配置。" note="需要已添加「声誉舆情包」。" />
          </PackSub>
        </Section>
      )}
      {showPlay("meals") && (
        <Section g="base" title="每周吃什么" hint="伙食档位 · 每周花费 · 属性变化 · 解锁门槛" count={c.meals?.length || undefined} on={has(c.meals)}>
          <ModMealsEditor value={c.meals} customAttrs={c.customAttrs} onChange={(meals) => setC({ meals })} />
        </Section>
      )}
      {showPlay("titles") && (
        <Section g="base" title="头衔" on={has(c.titles)} hint="达标即获得 · 品阶 · 条件（名气 / 口碑 / 能力 / 自定义属性）" count={c.titles?.length || undefined}>
          <Help>已添加「头衔包」才显示本区。多少分叫什么档，请在「建角」数值属性里配分档。</Help>
          <ModRulesEditor stats={c.stats} attrs={c.customAttrs} value={{ titles: c.titles }} showBills={false} attrsOnly onChange={(p) => setC(p)} />
        </Section>
      )}
      {showPlay("pregnancy") && (
        <Section g="base" title="孕育" hint="孕期 · 受孕率 · 察觉时间 · 孩子名字池" on={has(c.pregnancy) || c.features?.pregnancy === true}>
          <Help>已添加「孕育包」即生效；此处只调孕期参数。从玩法列表移除孕育包即关闭。</Help>
          <ModPregnancyEditor value={c.pregnancy} onChange={(pregnancy) => setC({ pregnancy })} />
        </Section>
      )}



      <Section
        g="look"
        title="手机应用配置"
        on={has(c.phoneAppsCfg) || has(c.phoneHomeWallpaper) || showPlay("phoneApp")}
        hint="通讯皮肤 · 显示名 · 图标 · 主屏顺序 · Dock · 开局预装 · 桌面背景"
        count={(c.phoneAppsCfg?.length ?? 0) + (c.phoneHomeWallpaper ? 1 : 0) || undefined}
      >
        {/* 功能注释：不向创作者展示内部规则说明，只留预览 / 点背景 / 应用清单操作区 */}
        <PhoneAppsEditor
          value={c.phoneAppsCfg}
          wallpaper={c.phoneHomeWallpaper}
          coverUrl={coverDisplayUrl(c.cover) || m.cover}
          onChange={(phoneAppsCfg) => setC({ phoneAppsCfg })}
          onWallpaperChange={(phoneHomeWallpaper) => setC({ phoneHomeWallpaper })}
          worldThemeTagId={worldTheme.themeTagId}
          worldThemeLabel={worldTheme.themeLabel}
          worldThemeCode={worldTheme.themeCode}
          enabledThemeTags={enabledThemeTags}
          commSkin={c.phoneCommSkin}
          onCommSkinChange={(phoneCommSkin) => setC({ phoneCommSkin })}
          worldId={m.id}
          worldName={m.name}
        />
      </Section>

      {/* 功能注释：皮肤美化只留主题皮肤与自定义色/字体；面板级 DIY（色值滑条与动画）入口已下线，旧 ext.skin 运行时仍可读。 */}
      <Section
        g="look"
        title="皮肤美化"
        on={has(c.theme)}
        count={Object.keys(c.theme ?? {}).length || undefined}
      >
        <ModThemeEditor value={c.theme} onChange={(theme) => setC({ theme })} />
      </Section>

      {/* 功能注释：音乐是世界本体，落在①基础（C1.2）；不再挂④美化 */}

      <Section g="look" title="开场剧情" target="author-field-opening" on={has(c.opening)} hint="开场白标题 · 正文 · 开场页外观" count={c.opening?.page ? 1 : undefined}>
        <div data-author-field="author-field-opening" tabIndex={-1} className="space-y-3">
          <ModOpeningEditor value={c.opening} compact onChange={(opening) => setC({ opening })} />
          <OpeningStyleStudio value={c.opening} modId={m.id} modName={m.name}
            onPage={(page) => {
            // 功能注释：只改 page，展开保留旧 kicker/title/paragraphs 等，禁止因改版式而抹掉内置开场白
            const o = { ...(c.opening ?? {}), page };
            if (!page) delete o.page;
            setC({ ...c, opening: Object.keys(o).length ? o : undefined });
            }} />
        </div>
      </Section>

      {/* 功能注释：「剧情美化」已下线（W-07/08），旧稿里的 lookRules 保留但不再生效 */}


      </div>
      </GroupCtx.Provider>
      )}
      {!draft.pending && !String(q ?? "").trim() && (prevG || nextG) && (
        <div className="flex gap-2">
          {prevG && (
            <button type="button" onClick={() => goGroup(prevG.k)} className="shrink-0 rounded-xl border border-line px-3 py-2 text-[12.5px] font-bold text-ink-soft hover:border-jade hover:text-jade">‹ {prevG.label}</button>
          )}
          {nextG && (
            <button type="button" onClick={() => goGroup(nextG.k)} className="flex-1 rounded-xl border border-dashed border-jade/60 py-2 text-[12.5px] font-bold text-jade hover:bg-jade/10">
              下一步：{nextG.label} ›
            </button>
          )}
        </div>
      )}
      {!draft.pending && (
        <p className="text-[11px] text-ink-soft">未在当前页展示的内容会原样保留；保存请用顶部「保存」（Ctrl/⌘+S）。</p>
      )}
    </div>
    </DraftRefsContext.Provider>
  );
}

/** 功能注释：常用语最长 30 字（输入与 AI 回写共用） */
const CATCHPHRASE_MAX = 30;

/* 人物音色：选平台语音线路下的音色；试听免费（preview），不扣积分 */
function VoiceField({ label, value, gender, sample, onChange }: { label: string; value?: string; gender?: string; sample: string; onChange: (v: string) => void }) {
  const [st, setSt] = useState<"" | "busy" | "ok" | string>("");
  const cfg = loadConfig();
  const platform = hasPlatformPlayAuth();
  const { current, loading } = useAiRoutes("tts");
  const voices = current?.voices ?? [];
  const sorted = [...voices].sort((a, b) => Number(b.gender === gender) - Number(a.gender === gender));
  const known = !value || voices.some((v) => v.id === value);
  const enabled = ttsAvailable(cfg);
  const test = async () => {
    setSt("busy");
    try {
      const url = await synthSpeech(cfg, sample, gender, value?.trim() || undefined, {
        preview: true,
        feature: "editor:tts-preview",
      });
      await new Audio(url).play();
      setSt("ok");
    } catch (e) {
      const code = (e as { code?: string }).code;
      if ((code === "TTS_NOT_CONFIGURED" || code === "TTS_UPSTREAM_FAILED") && typeof window !== "undefined" && window.speechSynthesis) {
        window.speechSynthesis.cancel();
        const u = new SpeechSynthesisUtterance(sample);
        u.lang = "zh-CN";
        window.speechSynthesis.speak(u);
        setSt("平台语音暂不可用，已改用浏览器朗读");
        return;
      }
      setSt(e instanceof Error ? e.message : "试听失败");
    }
  };
  return (
    <div className="min-w-0 space-y-1.5">
      {platform ? <AiRoutePicker capability="tts" compact title="语音线路" /> : null}
      <div className="flex items-center gap-1.5">
        <span className="shrink-0 text-[11.5px] text-ink-soft">{label}</span>
        {loading ? (
          <span className="min-w-0 flex-1 truncate text-[12px] text-ink-soft">正在读取平台音色…</span>
        ) : voices.length > 0 ? (
          <select className="min-w-0 flex-1 rounded-lg border border-line bg-paper px-2 py-1 text-[12px] text-ink outline-none focus:border-jade" aria-label={label}
            value={value ?? ""}
            onChange={(e) => onChange(e.target.value)}>
            <option value="">默认（按性别）</option>
            {!known && value ? <option value={value}>{value}</option> : null}
            {sorted.map((v) => <option key={v.id} value={v.id}>{v.name}{v.gender ? ` · ${v.gender}声` : ""}</option>)}
          </select>
        ) : (
          <input className="min-w-0 flex-1 rounded-lg border border-line bg-paper px-2 py-1 text-[12px] text-ink outline-none focus:border-jade" value={value ?? ""}
            placeholder="留空用默认音色" onChange={(e) => onChange(e.target.value)} />
        )}
        <button
          type="button"
          disabled={!enabled || st === "busy"}
          onClick={test}
          title="试听当前线路已配置音色（不扣费）"
          className="shrink-0 rounded-full border border-jade px-2.5 py-0.5 text-[11px] font-bold text-jade transition hover:bg-jade/10 disabled:opacity-40"
        >
          {st === "busy" ? "…" : "试听"}
        </button>
      </div>
      <p className="text-[10.5px] leading-snug text-ink-soft">
        {platform ? "试听免费；音色来自平台为该线路配置的列表，留空则按性别默认。" : "未登录平台：游戏里将使用浏览器朗读，专属音色不生效"}
      </p>
      {st && st !== "busy" && st !== "ok" && <p className={`mt-0.5 truncate text-[10.5px] ${st.includes("浏览器") ? "text-ink-soft" : "text-danger"}`}>{st}</p>}
    </div>
  );
}

/* 常用语：一句口头禅，人物档案名字下方展示并可朗读；可手写，也可按人设生成（≤30 字，花费同平台文案线路） */
function NpcSpeechSettings({ npc, onChange, onVoiceChange }: { npc: { name?: string; role?: string; gender?: string; age?: number; bio?: string; tags?: string[]; catchphrase?: string; ttsVoice?: string }; onChange: (v: string | undefined) => void; onVoiceChange: (v: string) => void }) {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  // 功能注释：AI 生成是异步的；回写时用最新一次渲染的 onChange，避免用点击那一刻的旧人物列表覆盖期间的其他修改（C-09）
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;
  const cfg = loadConfig();
  const { current: textRoute } = useAiRoutes("text");
  const genFee = hasPlatformPlayAuth() && textRoute
    ? `按量 · ${fmtRoutePriceBadge(textRoute, "text")}`
    : "";
  const gen = async () => {
    if (!hasPlatformPlayAuth()) { setErr("请先登录平台账号后再生成。"); return; }
    setBusy(true); setErr("");
    try {
      const persona = [`姓名：${npc.name || "未命名"}`, npc.gender && `性别：${npc.gender}`, typeof npc.age === "number" && `年龄：${npc.age}`, npc.role && `身份：${npc.role}`, npc.tags?.length && `性格标签：${npc.tags.join("、")}`, npc.bio && `小传：${npc.bio.slice(0, 600)}`].filter(Boolean).join("\n");
      const r = await completeViaPlatform([
        { role: "system", content: `你为互动小说里的人物写一句「常用语」（口头禅）：最能体现其性格与说话方式的一句台词，第一人称口语，不超过 ${CATCHPHRASE_MAX} 个字，不加引号、不加动作描写、不解释。只输出这一句。` },
        { role: "user", content: persona },
      ], { moduleId: "npc-catchphrase", feature: "editor:npc-catchphrase", max_tokens: 80 });
      const line = r.text.split("\n").map((x) => x.trim()).find(Boolean)?.replace(/^[「『“"']+|[」』”"']+$/g, "").slice(0, CATCHPHRASE_MAX) ?? "";
      if (line) onChangeRef.current(line); else setErr("没有生成出内容，请重试。");
    } catch (e) { setErr(friendlyAIError(e).text); } finally { setBusy(false); }
  };
  const phrase = npc.catchphrase ?? "";
  const phraseChars = [...phrase];
  const phraseShown = phraseChars.slice(0, CATCHPHRASE_MAX).join("");
  return (
    <div className="flex min-w-0 items-center gap-1.5">
      <button type="button" aria-haspopup="dialog" aria-expanded={open} onClick={() => setOpen(true)}
        className="flex min-w-0 flex-1 items-center gap-2 rounded-lg border border-line bg-paper-2 px-2.5 py-1.5 text-left text-[12px] text-ink hover:border-jade">
        <span className="shrink-0 font-semibold">常用语</span>
        <span className="min-w-0 flex-1 truncate text-ink-soft">{phraseShown.trim() || "添加常用语"}</span>
        <span aria-hidden="true">›</span>
      </button>
      <button type="button" disabled={!phraseShown.trim()} onClick={() => speakOut(phraseShown, npc.gender, undefined, npc.ttsVoice)}
        aria-label="朗读常用语" title={ttsAvailable(cfg) ? "朗读（扣织梦豆）" : "未登录平台，将使用浏览器朗读"}
        className="grid h-8 w-8 shrink-0 place-items-center rounded-full border border-line bg-paper-2 text-ink hover:border-jade disabled:opacity-40">
        <IconVolume width={16} height={16} />
      </button>
      {open && (
        <Modal title="音色与常用语" onClose={() => setOpen(false)}>
          <div className="space-y-3">
            <VoiceField label="音色" value={npc.ttsVoice} gender={npc.gender} sample={`我是${npc.name || "这个人"}，有事找我？`} onChange={onVoiceChange} />
            <div className="space-y-1">
              <div className="flex items-center gap-1.5">
                <span className="shrink-0 text-[11.5px] text-ink-soft">常用语</span>
                <input
                  className="min-w-0 flex-1 rounded-lg border border-line bg-paper px-2 py-1 text-[12px] text-ink outline-none focus:border-jade"
                  value={phraseShown}
                  maxLength={CATCHPHRASE_MAX}
                  placeholder="一句口头禅"
                  aria-label="常用语"
                  onChange={(e) => onChange([...e.target.value].slice(0, CATCHPHRASE_MAX).join("") || undefined)}
                />
                <button
                  type="button"
                  disabled={busy}
                  onClick={gen}
                  title={genFee ? `生成 · ${genFee}` : "生成"}
                  className="inline-flex shrink-0 items-center gap-1 rounded-full border border-jade px-2.5 py-0.5 text-[11px] font-bold text-jade transition hover:bg-jade/10 disabled:opacity-40"
                >
                  <span>{busy ? "生成中…" : "生成"}</span>
                  {genFee && !busy ? <span className="font-semibold tabular-nums text-jade/75">· {genFee}</span> : null}
                </button>
              </div>
              <p className="text-right text-[10.5px] tabular-nums text-ink-soft">{Math.min(phraseChars.length, CATCHPHRASE_MAX)}/{CATCHPHRASE_MAX}</p>
            </div>
            {err && <p role="status" className="text-[11px] text-danger">{err}</p>}
          </div>
        </Modal>
      )}
    </div>
  );
}
