import {
  parseBirthdayPreset,
  normalizeGenderOptions,
  sanitizeCreationBuiltin,
  resolveAgeRange,
  randomAgeInRange,
  validatePlayerAge,
} from "../game/creationSystemFields";
import { feature } from "../mods/registry";
import { wallet } from "../game/wallet";
import { useState, useEffect, useLayoutEffect, useRef, type ReactNode } from "react";
import { useGame } from "../store/gameCtx";
import { randomPlayerSeed } from "../lib/store";
import { syncPlayerNameChange } from "../lib/syncPlayerName";
import { randomName, type NameGender } from "../game/names";
import type { Player } from "../lib/types";
import { fxSummary } from "../game/optFx";
import type { OptFx } from "../game/data";
import { Avatar, Modal } from "./ui";
import { worldCoverImageUrl } from "./Cover";
import { IconCake, IconDiceDuo, IconIdCard, IconLock, IconPlay, IconUser } from "../lib/icons";
import { creationCopy, zodiacOf, optFx, defaultWorldRules, type BuiltinFieldCfg, type BuiltinFieldKey, type CreationField } from "../game/data";
import { commitSelection, getSelectedWorld, getWorldStorylines, selectedFeature, selectedSlot, setStartDateOverride, useMods, setPlayModPlayerOverrides, worldPersonById } from "../mods/registry";
import { factionSigningOffers, rollSigningOffers, type SigningContract } from "../worlds/star2005/content";
import { creationVars, fillText } from "../game/creationText";
import { rollCreatorAttrStarts, visibleCreatorAttrs } from "../lib/creationItems";
import { attrChoiceOptions, attrStartMode, attrStartValue, attrUsesRandomStart, clampAttrStart } from "../lib/attrInit";
import type { AttrDef } from "../lib/types";
import { shouldShowPathPicker } from "../lib/pathPicker";
import { getAuthorPreviewSession, isAuthorPreview, requestAuthorPreviewEnd } from "../lib/authorPreview";
import { asModArray } from "../lib/asModArray";
import PathRouteMap from "./PathRouteMap";
import { pathRouteNodes } from "../lib/pathRoute";
import { WorldRuleCards } from "./WorldRulesPanel";
import ContinueSavePicker, { type ContinueSavePickerMode } from "./ContinueSavePicker";
import {
  clearRomanceNewGameTarget,
  markRomanceCloudSaveLoaded,
  markRomanceLocalSaveLoaded,
  markRomanceNewGameTarget,
} from "../lib/romanceActiveSave";
import { parseRomancePlayIntent } from "../lib/romanceDetailPlay";
import { takeRomancePlayHandoff } from "../lib/romancePlayHandoff";
import { cloudGet } from "../lib/cloudSaves";
import { getSlot, setStorageGameFileId } from "../lib/storage";
import { resolveRomancePlayMode } from "../lib/platformRomancePlay";
import type { GameState } from "../lib/types";

/** 功能注释：锁定图标统一走 Lucide；open=true 时略透明表示「未锁」。 */
function LockGlyph({ open, className }: { open?: boolean; className?: string }) {
  return <IconLock size={13} className={`${open ? "opacity-45" : ""} ${className ?? ""}`} />;
}

/** 功能注释：去掉创作者自定义 label 里残留的 Emoji / 装饰符，改由线性图标表达。 */
function stripFieldEmoji(s: string) {
  return s.replace(/^[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}\u{FE0F}\u{200D}\s]+/u, "").trim() || s;
}

/** 功能注释：建角字段头左侧线性图标（禁止人物/蛋糕/证件类 Emoji）。 */
const FIELD_ICONS: Record<string, typeof IconUser> = {
  gender: IconUser,
  birthday: IconCake,
  identity: IconIdCard,
  name: IconUser,
};

/* 建角分组卡：一组相关字段放一张卡，标题 + 一句说明；titleAction 放标题行右侧（如属性整组重掷）
 * 功能注释：人设字段多，分区间距再收一档，避免「标题—输入」之间留白过多 */
function Card({ title, desc, titleAction, children }: { title?: string; desc?: ReactNode; titleAction?: ReactNode; children: ReactNode }) {
  return (
    /* 功能注释：建角分区不再套描边卡片框，只留轻分隔，避免整页「被框起来」 */
    <section className="create-card relative py-0">
      {title && (
        <div className="mb-0.5">
          <div className="flex items-center gap-1.5">
            <h3 className="flex min-w-0 flex-1 items-center gap-1.5 text-[13px] font-black tracking-[0.04em] text-ink">
              <span aria-hidden className="h-3 w-0.5 shrink-0 rounded-full bg-gradient-to-b from-[var(--coral)] to-[var(--jade)] shadow-[0_0_10px_color-mix(in_srgb,var(--coral)_35%,transparent)]" />
              {title}
            </h3>
            {titleAction}
          </div>
          {desc && <p className="mt-0.5 text-[11px] leading-snug text-ink-soft">{desc}</p>}
        </div>
      )}
      <div className="space-y-1">{children}</div>
    </section>
  );
}

/* 选项说明 / 开局效果：选中项下面的一行补充 */
function Note({ children, tone = "soft" }: { children: ReactNode; tone?: "soft" | "jade" | "gold" }) {
  if (!children) return null;
  const c = tone === "jade" ? "bg-jade/[0.07] text-jade" : tone === "gold" ? "bg-gold/[0.08] text-gold" : "bg-ink/[0.04] text-ink-soft";
  return <p className={`mt-1.5 rounded-lg px-2.5 py-1.5 text-[11.5px] leading-snug ${c}`}>{children}</p>;
}

// 选项去重：模组里重复的选项只出现一次（也保证下拉 key 唯一）；脏非数组按空
const uniq = (a: unknown): string[] => [...new Set(asModArray<string>(a).map((o) => String(o ?? "").trim()).filter(Boolean))];
const rand = <T,>(a: T[]): T => a[Math.floor(Math.random() * a.length)];

/* 合约配色：内容池 tone → 界面色板 */
const TONE: Record<string, { text: string; ring: string; soft: string }> = {
  coral: { text: "text-coral", ring: "border-coral", soft: "bg-coral/10" },
  jade: { text: "text-jade", ring: "border-jade", soft: "bg-jade/10" },
  gold: { text: "text-gold", ring: "border-gold", soft: "bg-gold/10" },
};

export default function CharacterCreate() {
  const { startNew, loadState } = useGame();
  // 功能注释：正式进局由作品详情页选好存档；此处只消费 handoff / URL 兜底，不再二次选开局
  const playFileId = resolveRomancePlayMode().fileId;
  const previewing = isAuthorPreview();
  const formalPlay = !!playFileId && !previewing;
  const [entryPhase, setEntryPhase] = useState<"create" | "load">("create");
  const [savePickerOpen, setSavePickerOpen] = useState(false);
  const [savePickerMode, setSavePickerMode] = useState<ContinueSavePickerMode>("load");
  const [handoffBusy, setHandoffBusy] = useState(() => formalPlay);
  const [handoffErr, setHandoffErr] = useState<string | null>(null);
  const handoffBooted = useRef(false);
  const { selection: modSel } = useMods();
  // 建角页预览所选世界观：星座 / 八维叫法 / 开局合约等内容槽都按「所选」读取
  useEffect(() => { commitSelection(); }, [modSel.world, modSel.addons.join("|")]);
  const seed = randomPlayerSeed();
  const selectedCreation = selectedSlot("creation") ?? {};
  // 功能注释：作者预览时以当前草稿 creation.builtin 为准，避免合并链上玩法包整槽盖掉预设姓名
  const draftCreation = previewing ? getAuthorPreviewSession()?.mod?.content?.creation : undefined;
  const previewCreation = previewing
    ? {
        ...selectedCreation,
        ...(draftCreation ?? {}),
        builtin: sanitizeCreationBuiltin(draftCreation?.builtin ?? selectedCreation.builtin)
          ?? draftCreation?.builtin
          ?? selectedCreation.builtin,
      }
    : selectedCreation;
  const cc = previewing ? previewCreation : creationCopy(selectedCreation);
  const creationPresetKey = JSON.stringify([cc.builtin, cc.fixedAge, cc.fields]);
  // 功能注释：AI 常把 paths/fields/startFactions 写成单对象；一律 asModArray，禁止 .filter / 展开崩建角
  const PATHS = asModArray<NonNullable<typeof cc.paths>[number]>(cc.paths);
  // 功能注释：开放路径 >1 才弹窗自选；仅 1 条直接用，不再看 pathPicker
  const PICKABLE = shouldShowPathPicker(PATHS);
  const [pathId, setPathId] = useState<string | null>(PATHS.find((p) => p.open)?.id ?? "free");
  const [wizOpen, setWizOpen] = useState(() => !formalPlay);

  useEffect(() => {
    if (!formalPlay || handoffBooted.current) return;
    handoffBooted.current = true;
    const fileId = String(playFileId || "").trim();
    if (fileId) setStorageGameFileId(fileId);

    const applyCreate = (channel?: "local" | "cloud", slotId?: string) => {
      if (channel && slotId) markRomanceNewGameTarget(channel, slotId);
      else clearRomanceNewGameTarget();
      setEntryPhase("create");
      setSavePickerOpen(false);
      setWizOpen(true);
      setHandoffBusy(false);
    };

    const openFallbackPicker = (mode: ContinueSavePickerMode) => {
      clearRomanceNewGameTarget();
      setSavePickerMode(mode);
      setEntryPhase("load");
      setWizOpen(false);
      setSavePickerOpen(true);
      setHandoffBusy(false);
    };

    const handoff = takeRomancePlayHandoff(fileId);
    if (handoff?.kind === "new") {
      applyCreate(handoff.channel, handoff.slotId);
      return;
    }
    if (handoff?.kind === "load") {
      setEntryPhase("load");
      setWizOpen(false);
      void (async () => {
        try {
          let state: GameState | null = null;
          if (handoff.channel === "local") {
            const slot = await getSlot(handoff.slotId);
            state = slot?.state ?? null;
            if (state) markRomanceLocalSaveLoaded(handoff.slotId, state);
          } else {
            const full = await cloudGet(fileId, handoff.slotId);
            state = (full?.state as GameState | undefined) ?? null;
            if (state) markRomanceCloudSaveLoaded(handoff.slotId, state);
          }
          if (!state) {
            setHandoffErr("存档读取失败，请重新选择");
            openFallbackPicker("load");
            return;
          }
          setHandoffBusy(false);
          loadState(state);
        } catch (e) {
          setHandoffErr(e instanceof Error ? e.message : "存档读取失败");
          openFallbackPicker("load");
        }
      })();
      return;
    }

    const intent = parseRomancePlayIntent();
    if (intent === "continue") openFallbackPicker("load");
    else if (intent === "new") openFallbackPicker("new");
    else applyCreate();
  }, [formalPlay, playFileId, loadState]);
  const [stepK, setStepK] = useState<string>(PICKABLE ? "path" : "who");
  const topRef = useRef<HTMLDivElement>(null);
  // 功能注释：建角顶栏封面渐隐；图裂了就回落到实底标题栏
  const coverUrl = worldCoverImageUrl();
  const [coverBroken, setCoverBroken] = useState(false);
  useEffect(() => { setCoverBroken(false); }, [coverUrl]);
  const showCoverHero = !!(coverUrl && !coverBroken);
  // 功能注释：创作者在「建角 · 内置字段」预设的值优先作开局默认（不锁定时玩家仍可改），没预设才随机——避免中世纪作品一进来就是中文名
  // 兼容旧清洗把 builtin.name/gender 收成纯字符串的脏稿
  const bfOf = (c: typeof cc, k: BuiltinFieldKey): BuiltinFieldCfg => {
    const raw = c.builtin?.[k] as BuiltinFieldCfg | string | undefined;
    if (typeof raw === "string") return { value: raw };
    return raw ?? {};
  };
  const preset = (c: typeof cc, k: BuiltinFieldKey) => String(bfOf(c, k).value ?? "").trim();
  const presetGender = (c: typeof cc, fb: string) => {
    const opts = normalizeGenderOptions(bfOf(c, "gender").options);
    const v = preset(c, "gender");
    return v && opts.includes(v) ? v : opts.includes(fb) ? fb : "女";
  };
  // 功能注释：年龄允许范围（含端点）；未配则不限制，随机仍走旧默认
  const ageRange = resolveAgeRange(bfOf(cc, "age"));
  const defaultAge = () => preset(cc, "age") || cc.fixedAge || randomAgeInRange(ageRange);
  const [form, setForm] = useState({
    name: preset(cc, "name") || seed.name!,
    age: defaultAge(),
    gender: presetGender(cc, seed.gender!),
    description: preset(cc, "description") || seed.description!,
    birthMonth: 1 + Math.floor(Math.random() * 12),
    birthDay: 1 + Math.floor(Math.random() * 28),
    ...parseBirthdayPreset(preset(cc, "birthday")),
    avatar: "",
  });
  // 功能注释：自定义字段可按人物线路过滤；系统四项不走线路过滤
  const curPath = pathId ?? "";
  /* 系统字段：年龄、生日名称固定；姓名/性别仍可读旧稿里的显示名。旧稿 hidden 对系统四项无效 */
  const bf = (k: BuiltinFieldKey): BuiltinFieldCfg => bfOf(cc, k);
  const bl = (k: BuiltinFieldKey, fb: string) => (k === "age" || k === "birthday" ? fb : bf(k).label || fb);
  // 功能注释：创作者锁定的系统字段——有有效预设时玩家只能看，不能改
  const nameFixed = !!(bf("name").locked && String(bf("name").value ?? "").trim());
  const presetName = preset(cc, "name");
  const presetGenderValue = preset(cc, "gender");
  const genderFixed = !!(bf("gender").locked && normalizeGenderOptions(bf("gender").options).includes(presetGenderValue));
  const ageFixed = !!(bf("age").locked && /^\d+$/.test(String(bf("age").value ?? "").trim()));
  const birthdayPreset = parseBirthdayPreset(preset(cc, "birthday"));
  const birthdayFixed = !!(bf("birthday").locked && birthdayPreset);
  const ageCheck = validatePlayerAge(form.age, ageRange);
  const ageError = ageCheck.ok ? "" : (ageCheck.message || "");
  // 功能注释：建角页预览隐藏项不展示；开局仍按完整 customAttrs 写入
  const creatorAttrDefs = selectedSlot("customAttrs");
  const creatorAttrs = visibleCreatorAttrs(creatorAttrDefs);
  const creatorAttrsKey = JSON.stringify(creatorAttrs.map(({ id, init, initMode, min, max, options }) => [id, init, initMode, min, max, options]));
  /* 功能注释：属性开局值在建角页先掷好，标题骰子可整组重掷；入局沿用同一批 */
  const [attrStarts, setAttrStarts] = useState<Record<string, number>>(() => rollCreatorAttrStarts(creatorAttrs));
  useEffect(() => {
    setAttrStarts(rollCreatorAttrStarts(creatorAttrs));
    setAttrDraft({});
    // eslint-disable-next-line react-hooks/exhaustive-deps -- 只在开局取值配置变化时重置
  }, [creatorAttrsKey, modSel.world]);
  /** 功能注释：仅当至少一项可随机时显示骰子；全固定则隐藏，避免点了无变化（3.16） */
  const canRerollAttrs = creatorAttrs.some((a) => attrUsesRandomStart(a));
  // 功能注释：整组重掷只动「开局随机」项；锁定 / 玩家选择 / 玩家自定义的值保持不变
  const rerollAttrs = () => {
    if (!canRerollAttrs) return;
    const fresh = rollCreatorAttrStarts(creatorAttrs.filter((a) => attrStartMode(a) === "random"));
    setAttrStarts((cur) => ({ ...cur, ...fresh }));
  };
  const rerollOne = (a: AttrDef) => setAttrStarts((cur) => ({ ...cur, [a.id]: attrStartValue(a) }));
  const setAttrValue = (a: AttrDef, v: number) => setAttrStarts((cur) => ({ ...cur, [a.id]: clampAttrStart(a, v) }));
  // 功能注释：玩家自定义输入框的草稿（失焦时夹进范围）
  const [attrDraft, setAttrDraft] = useState<Record<string, string>>({});
  /* 创作者自定义字段：仅按人物线路过滤；系统四项始终显示、不进此列 */
  const CUSTOM = asModArray<CreationField>(cc.fields).filter((f) => f.label && (!asModArray(f.paths).length || asModArray<string>(f.paths).includes(curPath)));
  const [customVals, setCustomVals] = useState<Record<string, string>>({});
  /** 自定义单选/下拉：按人物线路收窄选项（家庭背景池已下线，bgs 条件忽略以免误藏） */
  const customOptions = (f: CreationField) => uniq(f.options ?? []).filter((option) => {
    const link = f.optionLinks?.[option];
    // 功能注释：optionLinks.paths 常被写成对象；asModArray 后再判断，禁止 .includes 崩更多设定
    const linkPaths = asModArray<string>(link?.paths);
    return !link || !linkPaths.length || linkPaths.includes(curPath);
  });
  const customFixed = (f: CreationField) => !!f.locked &&
    ((f.type !== "select" && f.type !== "radio") || customOptions(f).includes(f.init ?? ""));
  const cv = (f: CreationField) => {
    const value = (customFixed(f) ? f.init : customVals[f.id] ?? f.init) ?? "";
    return (f.type === "select" || f.type === "radio") && !customOptions(f).includes(value) ? "" : value;
  };
  const fxOf = (f: CreationField): OptFx | undefined => (f.type === "select" || f.type === "radio" ? f.optFx?.[cv(f)] : undefined);
  // 功能注释：customAttrs / 合并后的 npcs 都可能是 AI 脏对象；禁止 .find / flatMap 直接啃非数组
  const attrName = (id: string) => asModArray<{ id?: string; label?: string }>(selectedSlot("customAttrs")).find((a) => a.id === id)?.label;
  const npcName = (id: string) => asModArray<{ id?: string; name?: string }>(getSelectedWorld().content.npcs).find((p) => p.id === id)?.name;
  const playSlot = selectedSlot("play");
  const [endless, setEndless] = useState(false);
  useEffect(() => { setPlayModPlayerOverrides(null); }, []);
  // 功能注释：开局日期只用创作者填的那天；进入建角时清掉上一局可能残留的玩家日期覆盖
  useEffect(() => { setStartDateOverride(undefined); }, []);
  const [locked, setLocked] = useState<Record<string, boolean>>({});
  // 记录自动生成过的名字：切换性别时，若名字仍是自动生成的就按新性别换一个（手动输入的不动）
  const autoNames = useRef(new Set<string>());
  const genName = (g: string) => { const n = randomName(g as NameGender, "any"); autoNames.current.add(n); return n; };
  if (!autoNames.current.size && !presetName) autoNames.current.add(form.name);
  // 配置了开局阵营 → 合约来自这些阵营（签约即入阵营）；否则按公司名气随机递合约
  // 功能注释：startFactions.name 偶发非字符串；禁止 .trim 崩建角势力/合约
  // 功能注释：势力签约 / 加入势力属于「阵营声望」玩法；未添加时不出现
  const repOn = feature("factionRep");
  const factionOffers = () => repOn ? factionSigningOffers(asModArray<NonNullable<typeof cc.startFactions>[number]>(cc.startFactions).filter((f) => f.id && String(f.name ?? "").trim())) : [];
  const [offers, setOffers] = useState<SigningContract[]>(() => { const fo = factionOffers(); return fo.length ? fo : rollSigningOffers(); });
  const boundToFaction = offers.some((o) => o.factionId);
  const [contractId, setContractId] = useState<string>(() => offers[0]?.id ?? "");
  const [joinedRaw, setJoined] = useState<string[]>([]); // 开局勾选加入的势力
  // 所签合约绑定的阵营总是计入「已加入」
  const signedFaction = offers.find((o) => o.id === contractId)?.factionId;
  const joined = signedFaction && !joinedRaw.includes(signedFaction) ? [signedFaction, ...joinedRaw] : joinedRaw;
  // 功能注释：开局可选世界规则（恋爱/婚姻/生育等）；默认循现实，偏离任一维即启用
  const [worldRules, setWorldRules] = useState(defaultWorldRules);

  // 切换世界观：按新世界的建角池重置选项（避免残留上一个世界的 id）
  useEffect(() => {
    const c = previewing ? (selectedSlot("creation") ?? {}) : creationCopy(selectedSlot("creation") ?? {});
    const nextPaths = asModArray<NonNullable<typeof c.paths>[number]>(c.paths);
    const first = nextPaths.find((p) => p.open)?.id ?? null;
    setPathId(first ?? "free");
    setStepK(shouldShowPathPicker(nextPaths) ? "path" : "who");
    setWizOpen(true);
  }, [modSel.world, modSel.addons.join("|"), creationPresetKey, previewing]);

  const upd = (patch: Partial<typeof form>) => setForm((f) => ({ ...f, ...patch }));
  const toggleLock = (k: string) => setLocked((l) => ({ ...l, [k]: !l[k] }));

  const nameBeforeEdit = useRef<{ name: string; description: string } | null>(null);
  /** 用开始编辑时的全名同步描述，避免把删到一半的姓氏当成待替换的旧名。 */
  const setPlayerName = (next: string) => {
    const before = nameBeforeEdit.current;
    setForm((f) => {
      const synced = syncPlayerNameChange(before ? { ...f, ...before } : f, next, {
        descLocked: locked.description,
        seedDescription: cc.seedDescription,
      });
      return { ...synced, name: before ? next : synced.name };
    });
  };

  /* 单字段掷骰（尊重锁定）；只覆盖系统四项 */
  const rollField = (k: string) => {
    if (locked[k] || (k === "name" && nameFixed) || (k === "gender" && genderFixed) || (k === "age" && ageFixed) || (k === "birthday" && birthdayFixed)) return;
    const s = randomPlayerSeed();
    switch (k) {
      case "name": setPlayerName(genName(form.gender)); break;
      case "age": if (!cc.fixedAge) upd({ age: randomAgeInRange(ageRange) }); break;
      case "gender": {
        const opts = normalizeGenderOptions(bf("gender").options);
        const g = opts.includes(s.gender!) ? s.gender! : (opts[0] ?? "女");
        if (locked.name || nameFixed) upd({ gender: g });
        else setForm((f) => syncPlayerNameChange({ ...f, gender: g }, genName(g), {
          descLocked: locked.description,
          seedDescription: cc.seedDescription,
        }));
        break;
      }
      case "birthday": upd({ birthMonth: 1 + Math.floor(Math.random() * 12), birthDay: 1 + Math.floor(Math.random() * 28) }); break;
    }
  };

  const rerollAll = () => {
    const seed = randomPlayerSeed();
    const gender = locked.gender || genderFixed ? form.gender : rand(normalizeGenderOptions(bf("gender").options));
    const name = locked.name || nameFixed ? form.name : genName(gender);
    setForm({
      ...syncPlayerNameChange(form, name, { descLocked: locked.description, seedDescription: cc.seedDescription }),
      gender,
      age: locked.age || ageFixed || cc.fixedAge ? form.age : randomAgeInRange(ageRange),
      ...(locked.birthday || birthdayFixed ? {} : {
        birthMonth: 1 + Math.floor(Math.random() * 12),
        birthDay: 1 + Math.floor(Math.random() * 28),
      }),
    });
    rerollAttrs();
    const choices = CUSTOM.filter((f) => !customFixed(f) && (f.type === "select" || f.type === "radio"))
      .flatMap((f) => {
        const options = customOptions(f);
        return options.length ? [[f.id, rand(options)] as const] : [];
      });
    setCustomVals((current) => ({ ...current, ...Object.fromEntries(choices) }));
  };

  // 功能注释：整页「随机」挂在「基本信息」标题旁（姓名区上方），不进弹窗顶栏
  const whoRerollBtn = (
    <button
      type="button"
      onClick={rerollAll}
      title="随机生成人设页中可随机且未锁定的项"
      className="inline-flex shrink-0 items-center gap-1 rounded-full border border-coral/35 bg-gradient-to-r from-coral/12 to-jade/10 px-2.5 py-1 text-[11.5px] font-semibold text-coral transition hover:brightness-105"
    >
      <IconDiceDuo size={13} />随机
    </button>
  );


  const begin = () => {
    // 功能注释：越界年龄禁止入局，即使按钮态被绕过
    if (!validatePlayerAge(form.age, ageRange).ok) return;
    const submittedAttrStarts = ({
      ...attrStarts,
      ...Object.fromEntries(creatorAttrs
        .filter((a) => attrStartMode(a) === "custom" && attrDraft[a.id]?.trim())
        .map((a) => [a.id, clampAttrStart(a, Number(attrDraft[a.id]))])),
    });
    const path = PATHS.find((p) => p.id === pathId) ?? PATHS.find((p) => p.open);
    const extra = [
      ...(path?.name ? [{ label: "人物线路", value: path.name }] : []),
      { label: bl("birthday", "生日"), value: `${form.birthMonth}月${form.birthDay}日` },
      // 功能注释：玩家选择的属性写进档案（如 出身：书香门第），AI 可读到选了什么
      ...creatorAttrs.filter((a) => attrStartMode(a) === "choice").flatMap((a) => {
        const o = attrChoiceOptions(a).find((x) => clampAttrStart(a, x.value) === submittedAttrStarts[a.id]);
        return o ? [{ label: a.label, value: o.desc ? `${o.label}（${o.desc}）` : o.label }] : [];
      }),
      ...CUSTOM.filter((f) => cv(f).trim()).map((f) => {
        const note = fxOf(f)?.note?.trim();
        return { label: f.label, value: [cv(f), note && `（${note}）`, f.desc && `（${f.desc}）`].filter(Boolean).join("") };
      }),
    ];
    const fx = [
      ...CUSTOM.map(fxOf),
    ].filter((x): x is OptFx => !!x);
    const contract = needSigning ? offers.find((c) => c.id === contractId) : undefined;
    const player: Player = {
      name: form.name || "无名",
      age: form.age,
      gender: form.gender,
      // 功能注释：旧内置身份/家世/阶层不再由系统字段写入；作者可用自定义字段写进 extra
      identity: "",
      background: "",
      klass: "",
      description: form.description,
      avatar: form.avatar,
      // 功能注释：不预填演技/歌艺等八维；创作者属性由开局 GameContext 按 customAttrs 写入（只掷一次）
      attrs: [],
      history: [],
      extra,
    };
    setPlayModPlayerOverrides(null);
    commitSelection(); // 所选世界观 / 叠加包在开新局时正式生效
    startNew(
      player,
      // 功能注释：外形/家庭/职业方向不再由系统内置字段写入；星座由生日推算
      { name: player.name, styleId: "", identityId: "", backgroundId: "", directionId: "", zodiacId: zodiac.id },
      contract,
      worldRules,
      {
        fx,
        // 功能注释：始终带上游玩偏好（含屏幕方向），开局写入 theme.orient，不再弹首次方向窗；开局日期不由玩家覆盖
        playPrefs: { mode: "novel", pov: playSlot?.pov, orient: "portrait" },
        endless: hasWorkLimit && endless,
        // 功能注释：线路人际 npcs 也可能是脏对象；开局前收成数组
        pathNpcs: asModArray(path?.npcs),
        route: path,
        // 功能注释：startFactions 可能是 AI 单对象；开局前收成数组，避免 GameContext 侧再炸
        factions: asModArray<NonNullable<typeof cc.startFactions>[number]>(cc.startFactions),
        joined,
        cattrStarts: submittedAttrStarts,
      },
    );
  };

  const field = "create-field w-full rounded-[10px] border border-line/55 bg-paper-2/70 px-2.5 text-[13px] font-semibold text-ink outline-none shadow-[inset_0_1px_2px_rgb(0_0_0/3%)] transition placeholder:font-normal placeholder:text-ink-soft/55 hover:border-line focus:border-coral/55 focus:bg-paper focus:ring-2 focus:ring-coral/15 disabled:opacity-70";
  const control = `${field} h-8`;
  /* 功能注释：pr-8 给自定义下拉箭头留空，避免箭头压住文字 */
  const selectField = `${control} pr-8`;

  /* 字段头：线性图标 · 名称 · 右侧锁定 / 重掷 */
  const Head = ({ k, text, hint }: { k: string; text: string; hint?: string }) => {
    const I = FIELD_ICONS[k];
    const label = stripFieldEmoji(text);
    return (
      <div className="mb-0.5 flex min-w-0 items-center gap-1">
        {I && (
          <span className="grid h-3.5 w-3.5 shrink-0 place-items-center rounded-md bg-coral/10 text-coral">
            <I size={10} />
          </span>
        )}
        <span className="shrink-0 text-[12px] font-bold tracking-wide text-ink">{label}</span>
        {hint && <span className="min-w-0 truncate text-[10.5px] text-ink-soft">{hint}</span>}
        <div className="ml-auto flex shrink-0 items-center gap-0.5">
          <button type="button" onClick={() => toggleLock(k)} aria-pressed={!!locked[k]} title={locked[k] ? "已锁定，重掷时保留" : "锁定此项，重掷时保留"} aria-label={locked[k] ? "解锁" : "锁定"}
            className={`grid h-6 w-6 place-items-center rounded-full transition ${locked[k] ? "bg-jade/14 text-jade shadow-[0_0_0_1px_color-mix(in_srgb,var(--jade)_25%,transparent)]" : "text-ink-soft/50 hover:bg-ink/5 hover:text-ink"}`}>
            <LockGlyph open={!locked[k]} />
          </button>
          <button type="button" onClick={() => rollField(k)} disabled={locked[k] || (k === "name" && nameFixed) || (k === "gender" && genderFixed) || (k === "age" && ageFixed) || (k === "birthday" && birthdayFixed)} title="单独掷一次" aria-label="单独重掷"
            className="grid h-6 w-6 place-items-center rounded-full text-ink-soft/50 transition hover:bg-coral/10 hover:text-coral disabled:opacity-30">
            <IconDiceDuo size={13} />
          </button>
        </div>
      </div>
    );
  };

  // 当前所选世界观是否有演艺事业线：没有则走通用建角（无人物线路 / 母校 / 经纪合约）
  const career = selectedFeature("career");
  // 功能注释：事业包默认开着，但本体空白底稿 / starter 会清空公司与签约列表；
  // 作者未填公司时合约池为空——禁止再展示空「经纪合约」并把「开始」永久灰掉。
  const needSigning = career && offers.length > 0;
  // 功能注释：作者预览标题用草稿作品名，禁止解析落到娱乐圈时显示「本体」
  const previewMod = previewing ? getAuthorPreviewSession()?.mod : undefined;
  const selWorld = previewMod ?? getSelectedWorld().chain[0];
  // 功能注释：年龄须为正整数且落在创作者配置范围内（含端点），越界禁止下一步/开局
  const systemFieldsComplete = !!form.name.trim() && ageCheck.ok && !!form.gender && form.birthMonth > 0 && form.birthDay > 0;
  const customFieldsComplete = CUSTOM.every((field) => {
    if (!field.required) return true;
    const value = cv(field).trim();
    return !!value && (!(field.type === "select" || field.type === "radio") || customOptions(field).includes(value));
  });
  const whoComplete = systemFieldsComplete && customFieldsComplete;
  const okToFinish = whoComplete && (!needSigning || !!contractId);
  useLayoutEffect(() => {
    const fresh = randomPlayerSeed();
    const gender = presetGender(cc, fresh.gender!);
    const name = presetName || randomName(gender as NameGender, "any");
    autoNames.current.clear();
    if (!presetName) autoNames.current.add(name);
    setCustomVals({});
    setLocked({});
    const range = resolveAgeRange(bfOf(cc, "age"));
    setForm({
      name,
      age: preset(cc, "age") || cc.fixedAge || randomAgeInRange(range),
      gender,
      description: preset(cc, "description") || (presetName ? "" : fresh.description!),
      birthMonth: 1 + Math.floor(Math.random() * 12),
      birthDay: 1 + Math.floor(Math.random() * 28),
      ...parseBirthdayPreset(preset(cc, "birthday")),
      avatar: "",
    });
  }, [modSel.world, modSel.addons.join("|"), creationPresetKey]);
  const path = PATHS.find((p) => p.id === pathId);
  // 人物线路 · 预设主角 / 线路个人描述：选中后填好自设页（玩家仍可微调）
  // 功能注释：创作者已配姓名/性别预设（或锁定）时，不让线路主角盖掉；个人描述优先人物 bio → heroCustom.bio → 线路 heroDesc
  const heroId = path?.hero;
  useEffect(() => {
    const h = heroId ? worldPersonById(heroId) : undefined;
    const pathDesc = (h?.bio || path?.heroCustom?.bio || path?.heroDesc || "").trim();
    if (!h && !pathDesc) return;
    setForm((f) => {
      const name = !(presetName || nameFixed) && h?.name ? (h.name || f.name) : f.name;
      const description = pathDesc
        ? pathDesc.replace(/\{name\}/g, name)
        : f.description;
      return {
        ...f,
        ...(h && !(presetName || nameFixed) ? { name } : {}),
        ...(h?.age ? { age: String(h.age) } : {}),
        ...(h && !(presetGenderValue || genderFixed) && (
          h.gender === "男" || h.gender === "女" || normalizeGenderOptions(bf("gender").options).includes(String(h.gender || ""))
        ) ? { gender: String(h.gender) } : {}),
        description,
      };
    });
  }, [pathId, heroId, path?.heroDesc, path?.heroCustom?.bio, presetName, nameFixed, presetGenderValue, genderFixed]);
  // 文案占位：世界名 / 路径 / 城市 / 年份季节 / 母校…随世界观自动替换
  const worldTitle = String(previewMod?.name || selWorld?.name || "").trim() || "角色";
  const tv = creationVars({ world: worldTitle, path: path?.name });
  const pv = (name: string) => ({ ...tv, path: name });
  const zodiac = zodiacOf(form.birthMonth, form.birthDay);
  const pathWord = fillText(cc.pathTitle, tv).replace(/^选择/, "") || "开局路径";
  const formTitle = fillText(cc.formTitle || (path ? "{path}" : "{world}"), { ...tv, world: worldTitle }).replace(/\s*·\s*自设\s*$/u, "").trim()
    || fillText(path ? "{path}" : "{world}", { ...tv, world: worldTitle });
  const hasMore = CUSTOM.length > 0;

  /* —— 向导步骤：同类内容放一页，最多三步 —— */
  const workLimit = [...getSelectedWorld().chain].reverse().map((m) => m.content?.timeLimit).find((t) => t !== undefined);
  const hasWorkLimit = !!(workLimit && (workLimit.endDate || (workLimit.value ?? 0) > 0));
  const SF = asModArray<NonNullable<typeof cc.startFactions>[number]>(cc.startFactions).filter((f) => f.id && String(f.name ?? "").trim());
  // 功能注释：世界规则固定在第二页「开局」；步骤名只挂标题，不再单独步骤条
  const STEPS = [
    ...(PICKABLE ? [{ k: "path", label: pathWord.length > 4 ? "路径" : pathWord }] : []),
    { k: "who", label: "人设" },
    { k: "setup", label: "开局" },
  ];
  const si = Math.max(0, STEPS.findIndex((x) => x.k === stepK));
  const step = STEPS[si];
  const last = si === STEPS.length - 1;
  const goStep = (k: string) => setStepK(k);
  useLayoutEffect(() => {
    topRef.current?.closest(".ui-dialog-body")?.scrollTo({ top: 0, behavior: "instant" });
  }, [stepK, wizOpen]);

  /* ① 路径：多条开放路径时弹窗；卡片只展示路径名 + 开局处境 */
  const STORYLINES = asModArray<import("../lib/types").Storyline>(getWorldStorylines());
  const stepPath = (
    <div className="space-y-2.5">
      {cc.pathIntro ? <p className="text-[12.5px] leading-relaxed text-ink-soft">{fillText(cc.pathIntro, tv)}</p> : null}
      {PATHS.filter((p) => p.open).map((p) => {
        const current = pathId === p.id;
        return (
          <button
            key={p.id}
            type="button"
            onClick={() => {
              setPathId(p.id);
              if (STEPS[si + 1]) goStep(STEPS[si + 1].k);
            }}
            className={`w-full rounded-2xl border bg-paper-2/70 px-3.5 py-3 text-left transition ${
              current ? "border-jade shadow-[0_0_0_3px_color-mix(in_srgb,var(--jade)_14%,transparent)]" : "border-line hover:border-jade/40"
            }`}
          >
            <div className="flex items-start gap-2.5">
              <span className={`mt-1 grid h-4 w-4 shrink-0 place-items-center rounded-full border-2 ${current ? "border-jade" : "border-line"}`} aria-hidden>
                {current && <span className="h-1.5 w-1.5 rounded-full bg-jade" />}
              </span>
              <div className="min-w-0 flex-1">
                <span className="text-[15px] font-bold text-ink">{p.name}</span>
                {p.about ? (
                  <p className="mt-1 text-[12.5px] leading-relaxed text-ink-soft">{fillText(p.about, pv(p.name))}</p>
                ) : p.blurb ? (
                  <p className="mt-1 text-[12.5px] leading-relaxed text-ink-soft">{fillText(p.blurb, pv(p.name))}</p>
                ) : null}
                {(() => { const nodes = pathRouteNodes(p, STORYLINES); return nodes.length ? <div className="mt-2.5"><PathRouteMap nodes={nodes} active={current} /></div> : null; })()}
              </div>
            </div>
          </button>
        );
      })}
    </div>
  );

  const fieldNote = (id: string) => {
    const note = cc.fieldNotes?.[id];
    return typeof note === "string" && note.trim()
      ? <p className="mt-1 whitespace-pre-wrap break-words text-[11px] leading-relaxed text-ink-soft">{note.trim()}</p>
      : null;
  };

  /* 自定义字段按作者顺序渲染；系统四项不参与线路/背景过滤。 */
  const stepCustom = hasMore ? (
    <div className="grid gap-2.5 border-t border-line/50 pt-2.5 sm:grid-cols-2">
      {CUSTOM.map((f, fi) => {
        const set = (value: string) => setCustomVals((current) => ({ ...current, [f.id]: value }));
        const val = cv(f);
        const options = customOptions(f);
        const fxs = fxSummary(fxOf(f), { attr: attrName, npc: npcName });
        return (
          <fieldset key={`${f.id}-${fi}`} disabled={customFixed(f)} className={`min-w-0 ${f.type === "textarea" ? "sm:col-span-2" : ""}`}>
            <div className="mb-1.5 flex items-center gap-2">
              <span className="text-[12.5px] font-bold text-ink">{f.label}</span>
              {f.required && <span className="text-[10.5px] font-semibold text-coral">必填</span>}
            </div>
            {f.type === "select" ? (
              <>
                <select className={selectField} value={val} onChange={(e) => set(e.target.value)}>
                  {!val && <option value="">请选择</option>}
                  {options.map((option) => <option key={option}>{option}</option>)}
                </select>
                {fxs.length > 0 && <Note tone="jade">开局：{fxs.join(" · ")}</Note>}
              </>
            ) : f.type === "radio" ? (
              <div role="radiogroup" className="flex flex-wrap gap-1.5">
                {options.map((option) => <button key={option} type="button" role="radio" aria-checked={val === option} onClick={() => set(option)}
                  className={`rounded-lg border px-3 py-2 text-[12.5px] ${val === option ? "border-jade bg-jade/10 text-jade" : "border-line text-ink-soft"}`}>{option}</button>)}
              </div>
            ) : f.type === "textarea" ? (
              <textarea className={`${field} h-20 resize-none`} value={val} placeholder={f.placeholder} onChange={(e) => set(e.target.value)} />
            ) : f.type === "number" ? (
              <input type="number" className={control} value={val} min={f.min} max={f.max} placeholder={f.placeholder}
                onChange={(e) => { const n = Number(e.target.value); set(e.target.value === "" ? "" : String(Math.min(f.max ?? Infinity, Math.max(f.min ?? -Infinity, n)))); }} />
            ) : f.type === "date" ? (
              /* 功能注释：自定义日期用文本，禁止 type=date（与「建角不可自选开局日期」契约冲突） */
              <input className={control} value={val} placeholder={f.placeholder || "如：3月15日"} onChange={(e) => set(e.target.value)} />
            ) : (
              <input className={control} value={val} placeholder={f.placeholder} onChange={(e) => set(e.target.value)} />
            )}
            {fieldNote(`custom:${f.id}`)}
          </fieldset>
        );
      })}
    </div>
  ) : null;

  /* ② 人设 · 身份：名字 · 年龄性别 · 生日 · 登记身份（线路已在上一步选定，自设页不再重复展示「人物线路选择」）
   * 功能注释：人设页不展示 formIntro / 作品简介——地点季节与生成提示词只干扰填表；星座由生日推算写入存档，界面不展示 */
  const stepWho = (
    <>
      {/* 功能注释：创作者备注——告诉玩家扮演的是谁、怎么填 */}
      {String(cc.playerNote ?? "").trim() && (
        <p className="rounded-[16px] border border-coral/20 bg-gradient-to-r from-coral/[0.07] to-jade/[0.05] px-3 py-2 text-[12px] leading-snug text-ink shadow-[inset_0_1px_0_color-mix(in_srgb,white_40%,transparent)]">{String(cc.playerNote).trim()}</p>
      )}
      {/* 功能注释：整页「随机」从弹窗顶栏挪到「基本信息」标题旁，紧挨姓名区上方 */}
      <Card title="基本信息" titleAction={whoRerollBtn}>
        <div className="flex items-center gap-2">
          <div className="create-avatar-ring shrink-0 rounded-[12px] p-[2px] shadow-[0_8px_18px_-14px_color-mix(in_srgb,var(--coral)_70%,transparent)]">
            <div className="overflow-hidden rounded-[10px] bg-paper">
              <Avatar
                src={form.avatar}
                name={form.name}
                appearance={form}
                fallback="+"
                size={48}
                onPick={(d) => upd({ avatar: d })}
                /* 功能注释：建角默认无头像，开局再按匹配规则补；恢复默认应清空，禁止重抽池图 */
                onReset={() => upd({ avatar: "" })}
                avatarSlot={selectedSlot("avatars") ?? null}
              />
            </div>
          </div>
          <fieldset className="min-w-0 flex-1">
            <Head k="name" text={bl("name", "姓名")} />
            <input className={control} value={form.name} readOnly={nameFixed} title={nameFixed ? "创作者已固定主角姓名" : undefined}
              onFocus={() => { nameBeforeEdit.current = { name: form.name, description: form.description }; }}
              onBlur={() => { nameBeforeEdit.current = null; }}
              onChange={(e) => setPlayerName(e.target.value)} placeholder={form.gender === "男" ? "为他取个名字" : "为她取个名字"} />
            {fieldNote("name")}
          </fieldset>
        </div>
        <div className="grid grid-cols-2 gap-1.5">
          <div className="min-w-0">
            <Head k="age" text={bl("age", "年龄")} />
            <input
              type="number"
              min={ageRange?.min ?? 1}
              max={ageRange?.max}
              className={`${control}${ageError ? " !border-danger" : ""}`}
              value={form.age}
              readOnly={ageFixed}
              title={ageFixed ? "创作者已固定年龄" : (ageRange ? ageError || `允许 ${ageRange.min}–${ageRange.max} 岁` : undefined)}
              aria-invalid={!!ageError}
              onChange={(e) => upd({ age: e.target.value })}
            />
            {ageError ? <p className="mt-0.5 text-[10.5px] text-danger" role="alert">{ageError}</p> : fieldNote("age")}
          </div>
          <fieldset className="min-w-0">
            <Head k="gender" text={bl("gender", "性别")} />
            <div role="radiogroup" className="grid h-8 gap-0.5 rounded-[10px] bg-ink/[0.045] p-0.5 ring-1 ring-inset ring-line/40" style={{ gridTemplateColumns: `repeat(${normalizeGenderOptions(bf("gender").options).length}, minmax(0, 1fr))` }}>
              {normalizeGenderOptions(bf("gender").options).map((g) => (
                <button key={g} type="button" role="radio" aria-checked={form.gender === g} disabled={genderFixed && form.gender !== g}
                  onClick={() => upd(!nameFixed && !locked.name && autoNames.current.has(form.name) ? { gender: g, name: genName(g) } : { gender: g })}
                  className={`rounded-[8px] text-[12px] font-bold transition ${form.gender === g ? "bg-gradient-to-r from-[var(--coral)] to-[var(--jade)] text-white shadow-[0_6px_14px_-8px_color-mix(in_srgb,var(--coral)_65%,transparent)]" : "text-ink-soft hover:bg-paper/80"}`}>{g}</button>
              ))}
            </div>
            {fieldNote("gender")}
          </fieldset>
        </div>
        <div>
          <Head k="birthday" text={bl("birthday", "生日")} />
          <div className="grid grid-cols-2 gap-1.5">
            <select className={selectField} value={form.birthMonth} disabled={birthdayFixed} title={birthdayFixed ? "创作者已固定生日" : undefined} onChange={(e) => upd({ birthMonth: Number(e.target.value) })}>
              {Array.from({ length: 12 }, (_, i) => i + 1).map((m) => <option key={m} value={m}>{m} 月</option>)}
            </select>
            <select className={selectField} value={form.birthDay} disabled={birthdayFixed} title={birthdayFixed ? "创作者已固定生日" : undefined} onChange={(e) => upd({ birthDay: Number(e.target.value) })}>
              {Array.from({ length: 31 }, (_, i) => i + 1).map((d) => <option key={d} value={d}>{d} 日</option>)}
            </select>
          </div>
          {fieldNote("birthday")}
        </div>
        {/* 功能注释：个人描述与属性紧挨同一组，禁止中间再垫大块空白 */}
        <div className="space-y-1" data-creator-who-tail="1">
        <fieldset className="min-w-0">
          <div className="mb-0.5 flex min-w-0 items-center gap-1">
            <span className="shrink-0 text-[12px] font-bold tracking-wide text-ink">个人描述</span>
            <span className="min-w-0 truncate text-[10.5px] text-ink-soft">选线路后自动带入，可改</span>
          </div>
          <textarea
            className={`${field} min-h-[2.5rem] resize-y py-1 leading-snug`}
            value={form.description}
            rows={2}
            maxLength={400}
            placeholder="外观、性格与开局处境…"
            onChange={(e) => upd({ description: e.target.value })}
          />
          <p className="mt-0.5 text-right text-[10px] tabular-nums text-ink-soft">{form.description.length}/400</p>
        </fieldset>
        {creatorAttrs.length > 0 ? (
          <div className="border-t border-line/40 pt-1" data-creator-attrs-inline="1">
            <div className="mb-0.5 flex items-center justify-between gap-2">
              <p className="flex items-center gap-1.5 text-[12.5px] font-black tracking-wide text-ink">
                <span aria-hidden className="h-2.5 w-0.5 shrink-0 rounded-full bg-gradient-to-b from-[var(--coral)] to-[var(--jade)]" />
                属性
              </p>
              {canRerollAttrs ? (
                <button
                  type="button"
                  onClick={rerollAttrs}
                  title="整组重掷属性开局值"
                  aria-label="整组重掷属性"
                  className="grid h-6 w-6 place-items-center rounded-full text-ink-soft/60 transition hover:bg-ink/5 hover:text-jade"
                >
                  <IconDiceDuo size={13} />
                </button>
              ) : null}
            </div>
            <ul className="space-y-0.5">
              {creatorAttrs.map((a) => {
                const mode = attrStartMode(a);
                const v = attrStarts[a.id];
                const maxN = Number(a.max);
                const range = `${a.min ?? 0}~${Number.isFinite(maxN) && maxN > 0 ? maxN : "∞"}`;
                return (
                  <li key={a.id} className="rounded-[10px] border border-line/35 bg-paper-2/70 px-2.5 py-1.5 shadow-[inset_0_1px_0_color-mix(in_srgb,white_30%,transparent)]" data-attr-mode={mode}>
                    <div className="flex items-center gap-1.5">
                      <span className="min-w-0 flex-1 truncate text-[12.5px] font-semibold text-ink">{a.label}</span>
                      {mode === "custom" ? (
                        <input
                          type="number"
                          inputMode="numeric"
                          aria-label={`${a.label}（${range}）`}
                          className="w-16 rounded-md border border-line bg-paper-2 px-1.5 py-0.5 text-right text-[12.5px] font-bold text-ink outline-none focus:border-jade"
                          value={attrDraft[a.id] ?? String(v ?? "")}
                          onChange={(e) => setAttrDraft((d) => ({ ...d, [a.id]: e.target.value }))}
                          onBlur={(e) => {
                            if (e.target.value.trim()) setAttrValue(a, Number(e.target.value));
                            setAttrDraft((d) => { const n = { ...d }; delete n[a.id]; return n; });
                          }}
                        />
                      ) : (
                        <span className="shrink-0 text-[12.5px] font-bold tabular-nums text-ink">{typeof v === "number" ? v : "—"}</span>
                      )}
                      <span className="shrink-0 text-[10.5px] text-ink-soft">{mode === "custom" ? range : Number.isFinite(maxN) && maxN > 0 ? `/ ${maxN}` : ""}</span>
                      {mode === "random" ? (
                        <button type="button" onClick={() => rerollOne(a)} title={`重掷${a.label}（${range}）`} aria-label={`重掷${a.label}`}
                          className="grid h-5 w-5 place-items-center rounded-full text-ink-soft transition hover:bg-ink/5 hover:text-jade">
                          <IconDiceDuo size={12} />
                        </button>
                      ) : mode === "locked" ? (
                        <span className="grid h-5 w-5 place-items-center text-ink-soft/70" title="作者已锁定" aria-label="作者已锁定"><LockGlyph /></span>
                      ) : null}
                    </div>
                    {mode === "choice" && (
                      <div className="mt-1 flex flex-wrap gap-1" role="radiogroup" aria-label={a.label}>
                        {attrChoiceOptions(a).map((o) => {
                          const on = clampAttrStart(a, o.value) === v;
                          return (
                            <button key={o.label} type="button" role="radio" aria-checked={on} title={o.desc} onClick={() => setAttrValue(a, o.value)}
                              className={`rounded-full border px-2.5 py-0.5 text-[11.5px] font-semibold transition ${on ? "border-jade bg-jade/10 text-jade" : "border-line bg-paper-2 text-ink-soft hover:border-jade/50"}`}>
                              {o.label}<span className="ml-1 text-[10px] opacity-70">{o.value}</span>
                            </button>
                          );
                        })}
                      </div>
                    )}
                    {fieldNote(`attr:${a.id}`)}
                  </li>
                );
              })}
            </ul>
          </div>
        ) : null}
        </div>
        {stepCustom}
        {[
          { id: "startMoney", label: "开局资金" },
          ...(!repOn || SF.length === 0 ? [{ id: "factionSettings", label: "势力" }] : []),
          { id: "relationshipSettings", label: "关系玩法" },
        ].map(({ id, label }) => {
          const note = fieldNote(id);
          return note && (
            <div key={id} className="border-t border-line/50 pt-2">
              <p className="text-[13px] font-semibold text-ink">{label}</p>
              {note}
            </div>
          );
        })}
        {/* 功能注释：创作者在建角绑了开局配偶/恋人时，建角页给玩家一眼确认 */}
        {(cc.startSpouse || cc.startDating) && (
          <div className="rounded-[14px] border border-coral/25 bg-gradient-to-br from-coral/[0.08] to-gold/[0.05] px-3 py-2.5">
            <p className="text-[12.5px] font-bold tracking-wide text-coral">开局关系</p>
            <p className="mt-1 text-[12.5px] leading-relaxed text-ink">
              {cc.startSpouse ? <>开局即与「{npcName(cc.startSpouse) || worldPersonById(cc.startSpouse)?.name || cc.startSpouse}」结为夫妻</> : null}
              {cc.startSpouse && cc.startDating && cc.startDating !== cc.startSpouse ? "；" : null}
              {cc.startDating && cc.startDating !== cc.startSpouse
                ? <>开局即与「{npcName(cc.startDating) || worldPersonById(cc.startDating)?.name || cc.startDating}」确认恋爱</>
                : null}
            </p>
            {fieldNote("startSpouse")}
          </div>
        )}
      </Card>
    </>
  );

  /* ③ 开局 · 世界规则：不再单独挂「世界规则」大标题；直接列出各维选项 */
  const stepRules = (
    <section data-world-rules-step="1">
      <WorldRuleCards rules={worldRules} onChange={setWorldRules} female={/女/.test(form.gender)} />
    </section>
  );
  const stepEndless = hasWorkLimit ? (() => {
    const lim = workLimit!;
    const scriptLabel = lim.endDate
      ? `截止 ${lim.endDate}`
      : `${lim.value ?? 0}${({ year: "年", month: "个月", week: "周", day: "天" } as const)[lim.unit] ?? "天"}`;
    const pill = (on: boolean) =>
      `rounded-full px-3 py-1.5 text-[12.5px] transition ${
        on
          ? "bg-[var(--coral)] font-semibold text-white shadow-[0_6px_16px_-8px_color-mix(in_srgb,var(--coral)_70%,transparent)]"
          : "bg-ink/[0.04] font-medium text-ink hover:bg-ink/[0.07]"
      }`;
    return (
      <section className="space-y-2" data-playtime-step="1">
        <div>
          <h3 className="text-[13.5px] font-black tracking-[0.04em] text-ink">游玩时长</h3>
          <p className="mt-0.5 text-[11.5px] leading-snug text-ink-soft">按剧本时限结算，或自选无限。</p>
        </div>
        <div role="radiogroup" aria-label="游玩时长" className="flex flex-wrap gap-1.5">
          <button type="button" role="radio" aria-checked={!endless} onClick={() => setEndless(false)} className={pill(!endless)}>
            按剧本设定
          </button>
          <button type="button" role="radio" aria-checked={endless} onClick={() => setEndless(true)} className={pill(endless)}>
            无限模式
          </button>
        </div>
        <p className="text-[11px] leading-snug text-ink-soft">
          {endless ? "不按作品时限结算，玩到你想结束为止。" : `按剧本时限进入结局（${scriptLabel}）。`}
        </p>
      </section>
    );
  })() : null;

  /* ③ 开局 · 势力：创作者在「人物线路」编辑器里自设，可多选（受上限约束）；不选也能开局 */
  const sfMax = cc.factionPickMax && cc.factionPickMax > 0 ? cc.factionPickMax : SF.length;
  const stepFactions = repOn && SF.length > 0 && (
    <Card title="加入势力" desc={<>勾选开局就加入的势力{sfMax < SF.length ? `（最多 ${sfMax} 个）` : ""}。加入后获得初始声望，成员态度、店铺价格与剧情都会随之变化；也可以都不选，做个自由人。<span className="mt-1 block text-[11.5px] text-ink-soft">{boundToFaction ? "签约的经纪公司就是你的东家阵营，会自动加入；其余势力可按需再选。" : "势力是你的人脉圈子，与经纪合约互不绑定。"}</span></>}>
      {fieldNote("factionSettings")}
      <div className="grid gap-2 sm:grid-cols-2">
        {SF.map((f) => {
          const on = joined.includes(f.id);
          const isBoss = f.id === signedFaction; // 签约东家：由合约决定，不能在这里取消
          const full = !on && joined.length >= sfMax;
          return (
            <label key={f.id} className={`flex cursor-pointer items-start gap-2.5 rounded-xl border p-3 transition ${on ? "border-jade bg-jade/5 shadow-[0_0_0_3px_color-mix(in_srgb,var(--jade)_12%,transparent)]" : "border-line bg-paper-2/60 hover:border-jade/50"} ${full ? "cursor-not-allowed opacity-50" : ""}`}>
              <input type="checkbox" className="mt-0.5 h-4 w-4 shrink-0 accent-[var(--jade)]" checked={on} disabled={full || isBoss}
                onChange={() => setJoined((j) => (on ? j.filter((x) => x !== f.id) : [...j, f.id]))} />
              <span className="min-w-0 flex-1">
                <span className="flex items-center gap-2">
                  <b className="text-[14px] text-ink">{f.name}</b>
                  {isBoss && <span className="rounded-full bg-coral/12 px-1.5 py-px text-[10.5px] font-bold text-coral">签约东家</span>}
                  <span className="ml-auto shrink-0 text-[11px] text-jade-deep">初始声望 {f.rep ?? 20}</span>
                </span>
                {f.desc && <span className="mt-0.5 block text-[12px] leading-relaxed text-ink-soft">{f.desc}</span>}
                {!!asModArray<string>(f.tags).length && <span className="mt-1 flex flex-wrap gap-1">{asModArray<string>(f.tags).map((t) => <span key={t} className="rounded-full bg-ink/[0.05] px-1.5 py-px text-[10.5px] text-ink-soft">{t}</span>)}</span>}
              </span>
            </label>
          );
        })}
      </div>
    </Card>
  );

  /* ③ 开局 · 经纪合约（有演艺事业时，排在开局页最上面） */
  const stepSign = (
    <Card title="经纪合约" desc={<>{offers.length || "几"} 家经纪公司递来合约。<span className="font-semibold text-ink">三年之内替公司回本</span>，你才算真正立住脚——挑一份签下去。<span className="mt-1 block text-[11.5px] text-ink-soft">{boundToFaction ? "递合约的就是本世界的各大势力：签下哪家，就加入哪个阵营——它的成员态度、资源与剧情都会向你倾斜。" : "合约决定你的东家、分成与回本压力，按公司名气递来；不满意可以「换几家公司」。"}</span></>}>
      {!boundToFaction && <div className="-mt-1 mb-1 flex justify-end">
        <button type="button" onClick={() => { const o = rollSigningOffers(); setOffers(o); setContractId(o[0]?.id ?? ""); }}
          className="inline-flex items-center gap-1 rounded-full border border-line px-2.5 py-1 text-[11px] font-semibold text-ink-soft transition hover:text-ink">
          <IconDiceDuo size={12} />换几家公司
        </button>
      </div>}
      {offers.map((c) => {
        const on = c.id === contractId;
        const t = TONE[c.tone] ?? TONE.jade;
        return (
          <button key={c.id} type="button" onClick={() => setContractId(c.id)} aria-pressed={on}
            className={`w-full rounded-2xl border p-3.5 text-left transition ${on ? `${t.ring} ${t.soft} shadow-sm` : "border-line bg-paper hover:border-ink-soft/40"}`}>
            <div className="mb-1.5 flex items-center gap-2">
              <span className={`grid h-4 w-4 shrink-0 place-items-center rounded-full border-2 ${on ? t.ring : "border-line"}`} aria-hidden>{on && <span className={`h-1.5 w-1.5 rounded-full bg-current ${t.text}`} />}</span>
              <span className="text-[15px] font-bold text-ink">{c.company}</span>
              <span className={`rounded-full px-2 py-0.5 text-[10.5px] font-semibold ${t.soft} ${t.text}`}>{c.focusLabel}</span>
              <span className="ml-auto truncate text-[11px] text-ink-soft">{c.companyStyle}</span>
            </div>
            <p className="mb-2 text-[12.5px] leading-relaxed text-ink-soft">{c.blurb}</p>
            {c.prestige != null && (
              <div className="mb-2 flex items-center gap-2 text-[11px] text-ink-soft">
                <span className="shrink-0">业内声望</span>
                <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-ink/[0.06]"><span className={`block h-full rounded-full bg-current ${t.text}`} style={{ width: `${c.prestige}%` }} /></span>
                <span className="w-6 text-right font-semibold tabular-nums text-ink">{c.prestige}</span>
              </div>
            )}
            {c.boss?.quote && <p className="mb-3 border-l-2 border-line pl-2 text-[11.5px] italic leading-relaxed text-ink-soft">「{c.boss.quote}」<span className="not-italic">—— {c.boss.name}</span></p>}
            <ContractTerms c={c} />
          </button>
        );
      })}
    </Card>
  );

  // 人设一页填完；开局第二页：合约 / 势力 / 时长 + 世界规则
  const body: Record<string, ReactNode> = {
    path: stepPath,
    // 功能注释：基本信息与属性紧挨，避免中间空一大截
    who: <div className="space-y-1">{stepWho}</div>,
    setup: <div className="space-y-2.5">{needSigning && stepSign}{stepFactions}{stepEndless}{stepRules}</div>,
  };

  // 功能注释：底栏走 Modal.footer；弹窗高度随内容（最高 85dvh），短表单不撑空白；溢出才在 body 内滚
  // 第一步：作者预览可退出；开局线路已删，正式游玩不再显示「开局方式」
  const wizardFoot = (
    <div className="ui-sheet-foot">
      <div className="flex items-center gap-2">
        {si > 0 ? (
          <button type="button" onClick={() => goStep(STEPS[si - 1].k)} className="ui-btn ui-btn-lg shrink-0">‹ 上一步</button>
        ) : previewing ? (
          <button type="button" onClick={() => requestAuthorPreviewEnd()} className="ui-btn ui-btn-lg shrink-0">退出预览</button>
        ) : null}
        {last ? (
          <button type="button" onClick={begin} disabled={!okToFinish} className="ui-btn ui-btn-primary tone-jade ui-btn-lg min-w-0 flex-1 disabled:opacity-40">
            <IconPlay width={16} height={16} /><span className="truncate">{cc.cta ?? "开启故事"}</span>
          </button>
        ) : (
          <button type="button" onClick={() => goStep(STEPS[si + 1].k)} disabled={step.k === "who" && !whoComplete} className="ui-btn ui-btn-primary tone-jade ui-btn-lg min-w-0 flex-1 disabled:opacity-40">
            <span className="truncate">下一步 · {STEPS[si + 1].label}</span> ›
          </button>
        )}
      </div>
    </div>
  );

  /* 功能注释：弹窗顶栏显示作品名 + 当前步（人设 / 开局）；有封面时改由 create-hero 承接标题 */
  const wizardTitle = step.k === "path" ? (fillText(cc.pathTitle, tv) || "选择开局") : `${formTitle} · ${step.label}`;
  const createHero = showCoverHero ? (
    <header className="create-hero" data-create-hero="1">
      <img
        src={coverUrl}
        alt=""
        className="create-hero-img"
        onError={() => setCoverBroken(true)}
      />
      <div className="create-hero-shade" aria-hidden />
      <div className="create-hero-copy">
        <p className="create-hero-kicker">{worldTitle}</p>
        <h3 className="create-hero-title">{wizardTitle}</h3>
      </div>
    </header>
  ) : null;
  const wizard = wizOpen && entryPhase === "create" ? (
    <Modal
      title={wizardTitle}
      onClose={() => {
        setWizOpen(false);
        if (formalPlay) {
          clearRomanceNewGameTarget();
          // 功能注释：详情页已选过存档，关掉人设回到作品详情，不再弹开局方式
          if (typeof history !== "undefined" && history.length > 1) history.back();
        }
      }}
      locked
      heavyBackdrop
      hideHead={showCoverHero}
      titleIcon={showCoverHero ? false : undefined}
      panelClassName={showCoverHero ? "ui-dialog-create ui-dialog-create--cover" : "ui-dialog-create"}
      /* 功能注释：预览时遮罩从 REC 下缘起、弹窗顶对齐，仍保留圆角弹窗，不铺满、不居中留粉底空档 */
      overlayClassName={previewing ? "ui-overlay-create-preview" : undefined}
      footer={wizardFoot}
    >
      <div ref={topRef} />
      {createHero}
      {body[step.k]}
    </Modal>
  ) : null;

  /* 弹窗背后：建角进度卡，关掉弹窗后可继续 */
  return (
    /* 功能注释：吃满舞台高度；背景跟创作编辑器壳，禁止空灰底；勿 min-h-screen 顶破底栏 */
    <div className="flex h-full min-h-0 items-center justify-center overflow-auto bg-[var(--paper)] px-5 py-10" data-create-stage="1">
      {handoffBusy ? (
        <p className="text-center text-sm text-ink-soft" role="status">正在加载游玩进度…</p>
      ) : null}
      {handoffErr && !handoffBusy ? (
        <p className="mb-3 text-center text-[12px] text-danger">{handoffErr}</p>
      ) : null}
      {wizard}
      <ContinueSavePicker
        open={savePickerOpen}
        fileId={playFileId}
        mode={savePickerMode}
        onClose={() => {
          setSavePickerOpen(false);
          clearRomanceNewGameTarget();
          // 功能注释：详情未带 handoff 的兜底选档；取消则回作品详情
          if (formalPlay && typeof history !== "undefined" && history.length > 1) history.back();
          else {
            setEntryPhase("create");
            setWizOpen(true);
          }
        }}
        onLoad={(state) => {
          loadState(state);
        }}
        onSelectNew={(target) => {
          markRomanceNewGameTarget(target.channel, target.slotId);
          setSavePickerOpen(false);
          setEntryPhase("create");
          setWizOpen(true);
        }}
      />
    </div>
  );
}

function Term({ label, value, tone }: { label: string; value: string; tone?: string }) {
  return (
    <div className="rounded-lg bg-paper/80 px-2.5 py-1.5">
      <div className="text-[10px] text-ink-soft">{label}</div>
      <div className={`text-[13px] font-semibold ${tone ?? "text-ink"}`}>{value}</div>
    </div>
  );
}

function ContractTerms({ c }: { c: SigningContract }) {
  return (
    <div>
      <div className="grid grid-cols-3 gap-2">
        <Term label="保底月薪" value={wallet.fmt(c.baseSalary)} />
        <Term label="分成" value={`${c.revenueShare}%`} tone="text-jade" />
        <Term label="签约金" value={wallet.fmt(c.signBonus)} tone="text-gold" />
        <Term label="违约金" value={wallet.fmt(c.penalty)} tone="text-danger" />
        <Term label="信任" value={`+${c.trust}`} />
        <Term label="口碑" value={`${c.reputation >= 0 ? "+" : ""}${c.reputation}`} tone={c.reputation < 0 ? "text-danger" : undefined} />
      </div>
      <p className="mt-2 text-[11px] leading-snug text-ink-soft"><b className="font-semibold text-ink">独家条款</b> · {c.exclusive}</p>
    </div>
  );
}


