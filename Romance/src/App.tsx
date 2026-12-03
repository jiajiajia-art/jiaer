import { applyFreeStyle } from "./lib/freeStyle";
import KkAppPreviewHost, { isKkAppPreviewRoute } from "./components/phone/KkAppPreviewHost";
import { ensureGameFontsLoaded } from "./lib/gameFonts";
import { applyLookCss } from "./lib/plotLook";
import { loadGlobal, saveGlobal } from "./lib/saveScope";
import { normalizeSkin, resolveSkinTheme, SKIN_AMBIENTS, SKIN_DECORS } from "./lib/skins";
import { clearWorldGenQuery, shouldOpenWorldGenWizard } from "./lib/worldGenWizard";
import {
  blockWorldGenPersist,
  clearWorldGenSession,
  demoteWorldGenSessionToStep1,
  ensureWorldGenQuery,
  isWorldGenTrimRecovering,
  loadWorldGenSession,
  markWorldGenTrimRecover,
  shouldResumeWorldGenSession,
} from "./lib/worldGenSession";
import { getAuthorPreviewSession, isAuthorPreview, subscribeAuthorPreview } from "./lib/authorPreview";
import { Component, useEffect, useState, useSyncExternalStore, type ReactNode } from "react";
import { GameProvider } from "./store/GameContext";
import { useGame } from "./store/gameCtx";
import { getWorld } from "./mods/registry";
import CharacterCreate from "./components/CharacterCreate";
import Opening from "./components/Opening";
import GameShell from "./components/GameShell";
import Ending from "./components/Ending";
import WorldGenWizard from "./components/WorldGenWizard";
import PlayModCreateShell from "./components/PlayModCreateShell";
import AuthorPreviewChrome from "./components/AuthorPreviewChrome";
import AuthorPreviewPlayShell from "./components/AuthorPreviewPlayShell";
import { installKkAppSdk } from "./lib/kkAppSdk";
import PlatformShellGate from "./components/PlatformShellGate";
import PlayerPlayBootstrap, { readPlayerPlayBoot } from "./components/PlayerPlayBootstrap";
import PlayerPlayChrome from "./components/PlayerPlayChrome";
import SkinDecorBed from "./components/SkinDecorBed";
import { readFunloomStaffFromStorage, shouldGateRomancePlatformShell } from "./lib/platformShellGate";
import {
  clearPlayModCreateQuery,
  ensurePlayModCreateQuery,
  PLAY_MOD_CREATE_LOCKED,
  PLAY_MOD_CREATE_LOCKED_HINT,
  shouldOpenPlayModCreate,
} from "./lib/playModCreate";

import { isStaleChunkLoadErrorMessage, reloadOnceForStaleChunk } from "./lib/worldGenGenerate";

/** 功能注释：发版后旧 chunk 404 常表现为动态 import 失败；仅清 error 不够，须整页重载。 */
function isStaleChunkLoadError(error: unknown): boolean {
  return isStaleChunkLoadErrorMessage(
    (error as { message?: string })?.message || error,
  );
}

/** 功能注释：AI 脏会话导致 .trim 崩页；重试前须清世界生成会话并硬刷新，否则会循环报错 */
function isDirtyWorldGenTrimError(error: unknown): boolean {
  const msg = String((error as { message?: string })?.message || error || "");
  return /\.trim is not a function|trim is not a function|\.map is not a function|is not iterable|Objects are not valid as a React child|reading 'startsWith'|reading 'join'|forEach is not a function|reading 'kind'/i.test(msg);
}

function hardReloadWithCacheBust(): void {
  if (typeof window === "undefined") return;
  const url = new URL(window.location.href);
  url.searchParams.set("_r", String(Date.now()));
  // 功能注释：去掉可能把人又带回半残状态的时间戳外参数外，保留 createWorld
  window.location.replace(url.toString());
}

/** 功能注释：trim 崩页 → 强制 step1（保留设定）并硬刷新；禁止再进脏编辑器 */
function recoverDirtyWorldGenTrim(forceWipe = false): void {
  // 功能注释：先挡住 beforeunload 把编辑器会话写回去，否则切分区崩页会被立刻刷回原页，看起来像按钮没反应
  markWorldGenTrimRecover();
  blockWorldGenPersist();
  try {
    if (forceWipe) {
      clearWorldGenSession();
    } else {
      const s1 = loadWorldGenSession()?.s1;
      demoteWorldGenSessionToStep1(s1);
    }
  } catch {
    try {
      clearWorldGenSession();
    } catch {
      /* ignore */
    }
  }
  hardReloadWithCacheBust();
}

class ErrorBoundary extends Component<{ children: ReactNode }, { error: Error | null }> {
  state: { error: Error | null } = { error: null };
  static getDerivedStateFromError(error: Error) {
    return { error };
  }
  /**
   * 功能注释：trim 崩页自动恢复。
   * 若已在恢复中仍再次崩（旧缓存/半残标记），禁止空 return 卡死在报错页，改为清空会话再刷。
   */
  componentDidCatch(error: Error) {
    if (typeof window === "undefined") return;
    // 功能注释：点「继续填写草稿」等路径上的旧 chunk 404 → 自动硬刷，不必先停在红屏等用户点重试
    if (isStaleChunkLoadError(error)) {
      if (reloadOnceForStaleChunk(error)) return;
    }
    if (!isDirtyWorldGenTrimError(error)) return;
    recoverDirtyWorldGenTrim(isWorldGenTrimRecovering());
  }
  private retry = () => {
    const err = this.state.error;
    if (isDirtyWorldGenTrimError(err)) {
      // 功能注释：用户点重试时一律强清，避免 recover 标记把人钉在报错页
      recoverDirtyWorldGenTrim(true);
      return;
    }
    if (isStaleChunkLoadError(err)) {
      // 功能注释：带时间戳绕过中间层对 index/入口的短期缓存，拉到新 hash 资源
      hardReloadWithCacheBust();
      return;
    }
    this.setState({ error: null });
  };
  render() {
    if (this.state.error) {
      const stale = isStaleChunkLoadError(this.state.error);
      const dirtyTrim = isDirtyWorldGenTrimError(this.state.error);
      const platformUi =
        typeof document !== "undefined" &&
        !!document.querySelector('[data-platform-ui="1"]');
      return (
        <div
          className={`${platformUi ? "romance-platform" : "paper-grain"} flex min-h-screen flex-col items-center justify-center px-6 text-center`}
        >
          <h1 className="mb-2 font-serif text-2xl font-black text-ink">出了一点小状况</h1>
          <p className="mb-5 max-w-md text-sm text-ink-soft">
            {dirtyTrim
              ? "生成草稿里有不兼容字段。点「重试」会退回设定页并刷新（保留作品名与故事设定）；游戏存档不受影响。"
              : stale
                ? "页面资源已更新，点「重试」将刷新加载最新版本。你的存档仍保存在本地。"
                : "页面渲染时遇到错误。你的存档仍安全保存在本地，刷新即可继续。"}
          </p>
          <pre className="mb-5 max-w-md overflow-auto rounded-lg border border-line bg-paper-2 p-3 text-left text-[11px] text-danger">
            {String(this.state.error.message || this.state.error)}
          </pre>
          <button
            type="button"
            onClick={this.retry}
            className="rounded-xl bg-jade px-5 py-2.5 text-sm font-semibold text-paper-2 transition hover:brightness-110"
          >
            重试
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}

function PlayScreens({ returnHref }: { returnHref?: string } = {}) {
  const { screen, saveEpoch, game, go, theme } = useGame();
  // 功能注释：正式游玩顶栏挂在建角 / 开幕 / 局内之上，避免只在 GameShell 出现而建角页漏掉
  const chrome = returnHref ? <PlayerPlayChrome returnHref={returnHref} /> : null;
  const skinBed = <SkinDecorBed skin={theme.skin} />;
  let body: ReactNode;
  if (screen === "create" || screen === "cover") body = <CharacterCreate />;
  else if (screen === "opening") {
    if (!game) {
      // 功能注释：无存档却进开幕 → 脏切屏；回到建角重开，禁止再进封面开始菜单
      body = (
        <div className="flex min-h-[70vh] flex-col items-center justify-center px-6 text-center" data-author-preview-empty="opening">
          <p className="text-sm text-ink-soft">开幕页缺少存档，请重新建角开局。</p>
          <button type="button" className="mt-4 rounded-xl bg-jade px-5 py-2.5 text-sm font-semibold text-paper-2" onClick={() => go("create")}>
            回到建角
          </button>
        </div>
      );
    } else {
      // 功能注释：预览壳 flex 子项须显式 h-full，否则自定义开场 iframe 高度塌成黑屏
      body = (
        <div className="h-full min-h-0" data-opening-stage="1">
          <Opening key={`opening-${saveEpoch}`} />
        </div>
      );
    }
  } else if (screen === "game") {
    if (!game) {
      // 功能注释：GameShell 在 !game 时 return null 会变成静默空白；须可回到建角
      body = (
        <div className="flex min-h-[70vh] flex-col items-center justify-center px-6 text-center" data-author-preview-empty="game">
          <p className="text-sm text-ink-soft">局内界面尚未就绪（测试存档为空）。请重新建角开局。</p>
          <button type="button" className="mt-4 rounded-xl bg-jade px-5 py-2.5 text-sm font-semibold text-paper-2" onClick={() => go("create")}>
            回到建角
          </button>
        </div>
      );
    } else body = <GameShell key={`shell-${saveEpoch}`} returnHref={returnHref} />;
  } else if (screen === "ending") body = <Ending />;
  else {
    // 功能注释：默认建角；封面开始菜单（标题+开始/继续/配置 AI）已下线
    body = <CharacterCreate />;
  }
  // 功能注释：有正式游玩顶栏时整屏分栏，避免 GameShell 再吃满 100dvh 把底栏顶出视口
  // 建角页背景跟创作编辑器壳（world-gen-shell），禁止空灰底
  // 皮肤装饰是背景层（z=0），正文/控件在上层，禁止再缩一圈画框
  // 作者预览嵌在顶栏下方的剩余高度里：必须 h-full 吃满舞台，禁止再用 min-h-100vh，
  // 否则开场 h-full 百分比失效 → 只剩正文高度，「进入游戏」卡在中间，下面露出皮肤雾底。
  const createStage = screen === "create" || screen === "cover";
  const previewEmbed = isAuthorPreview();
  const stageClass = previewEmbed
    ? "h-full min-h-0 overflow-hidden"
    : "min-h-[100vh] min-h-[100dvh]";
  const stageBodyClass = previewEmbed ? "relative z-[1] h-full min-h-0" : "relative z-[1]";
  if (!chrome) {
    return createStage ? (
      <div className={`world-gen-shell relative ${stageClass}`}>
        {skinBed}
        <div className={stageBodyClass}>{body}</div>
      </div>
    ) : (
      <div className={`relative bg-[var(--paper)] ${stageClass}`}>
        {skinBed}
        <div className={stageBodyClass}>{body}</div>
      </div>
    );
  }
  return (
    <div
      className={`relative flex h-[100vh] h-[100dvh] max-h-[100dvh] flex-col overflow-hidden ${
        createStage ? "world-gen-shell" : "bg-[var(--paper)]"
      }`}
    >
      {skinBed}
      <div className="relative z-[1] flex min-h-0 flex-1 flex-col overflow-hidden">
        <div className="shrink-0">{chrome}</div>
        <div className="min-h-0 flex-1 overflow-hidden">{body}</div>
      </div>
    </div>
  );
}

function Root() {
  const { screen, theme, setTheme, look, lookCss, game, saveEpoch } = useGame();
  // 功能注释：一进 Romance 就拉本地剧情字库，避免进局首屏还在系统黑体、霞鹜文楷未就绪
  useEffect(() => { ensureGameFontsLoaded(); }, []);
  // 功能注释：挂 window.FunloomAppSDK + postMessage 桥，让游戏 / H5 游戏调用应用对话生成能力
  useEffect(() => { installKkAppSdk(); }, []);
  /** 功能注释：?createPlayMod=1 → 玩法 Mod 对话工坊（创作游戏二级入口） */
  const [playModCreateOpen, setPlayModCreateOpen] = useState(() => shouldOpenPlayModCreate());
  /** 功能注释：?createWorld=1 或未完成向导会话 → 打开向导；玩法对话页不叠创建世界 */
  const [worldGenOpen, setWorldGenOpen] = useState(
    () => !shouldOpenPlayModCreate() && !readPlayerPlayBoot().mode && (shouldOpenWorldGenWizard() || shouldResumeWorldGenSession()),
  );
  /** 功能注释：详情/审核进局：play=1 读发布镜像；reviewPreview=1 读待审快照 */
  const [playerPlayBoot] = useState(() => readPlayerPlayBoot());
  const previewSession = useSyncExternalStore(subscribeAuthorPreview, getAuthorPreviewSession, () => null);
  const previewing = !!previewSession;
  /** 功能注释：跳回平台前挡住 PlayScreens，避免卸向导后闪一帧娱乐圈本体 */
  const [suppressPlayShell, setSuppressPlayShell] = useState(false);

  useEffect(() => {
    if (!worldGenOpen) return;
    // 功能注释：向导打开期间保持 URL 标记，刷新后仍能识别；离开时再清查询与会话
    ensureWorldGenQuery();
  }, [worldGenOpen]);

  useEffect(() => {
    if (!playModCreateOpen) return;
    ensurePlayModCreateQuery();
    // 功能注释：玩法页只留对话；清掉 URL 上的 createWorld，避免刷新后又把创建世界表单垫在下面。会话本身保留，从「游戏世界」入口仍能续编。
    clearWorldGenQuery();
  }, [playModCreateOpen]);

  const closeWorldGen = (keepMounted = false) => {
    // 功能注释：挂了平台 draftId 的作品保留本机会话，书架按 ID 续编可先命中本地；无 draftId 的临时向导仍清掉
    let keepByDraft = false;
    try {
      keepByDraft = !!new URLSearchParams(location.search).get("draftId")?.trim();
    } catch {
      keepByDraft = false;
    }
    if (!keepByDraft) clearWorldGenSession();
    clearWorldGenQuery();
    // 功能注释：离开去平台页时不卸向导，否则跳转前会先渲染 PlayScreens，闪现游戏本体
    if (!keepMounted) setWorldGenOpen(false);
  };

  const leaveToPlatform = (destination: "/create/new" | "/bookshelf") => {
    // 功能注释：先挡住局内壳，再 replace；否则卸向导后会闪一帧默认娱乐圈本体
    setSuppressPlayShell(true);
    const path = location.pathname;
    const idx = path.indexOf("/romance");
    const base = idx >= 0 ? path.slice(0, idx) : "";
    location.replace(`${base}${destination}`);
  };

  const closePlayModCreate = (keepMounted = false) => {
    clearPlayModCreateQuery();
    if (!keepMounted) setPlayModCreateOpen(false);
  };

  // 模组界面风格：进入某世界时套用一次（记录已套用的世界+配置，玩家之后自改不再覆盖）
  useEffect(() => {
    if (screen !== "game" || !game) return;
    const mt = getWorld().content.theme;
    if (!mt || !Object.keys(mt).length) return;
    const key = `${game.worldId ?? "ent"}:${JSON.stringify(mt)}`;
    if (loadGlobal<string>("mod-theme-applied", "") === key) return;
    saveGlobal("mod-theme-applied", key);
    setTheme({ ...theme, ...resolveSkinTheme(mt) });
  }, [screen, game?.worldId]); // eslint-disable-line react-hooks/exhaustive-deps

  // 应用主题：深浅色（含 auto 跟随系统）+ 主题色；读「实际生效外观」（含剧情美化）
  // 功能注释：生成世界平台表单打开时，卸掉局内皮肤；配色由 .romance-platform / .world-gen-shell 对齐 funloom 暗色酒红创作壳
  useEffect(() => {
    const root = document.documentElement;
    const platformOnly = (worldGenOpen || playModCreateOpen) && !previewing;
    const apply = () => {
      if (platformOnly) {
        root.classList.remove(
          "dark",
          "accent-jade", "accent-plum", "accent-ink", "accent-fuchsia", "accent-gold", "accent-cyan", "accent-rose", "accent-coral",
          "skin-glass", "skin-bloody", "skin-cute", "skin-dream", "skin-paper",
          "font-song", "font-songti", "font-hei", "font-round", "font-elegant", "font-brush", "font-hand", "font-cursive", "font-pixel",
          "nav-icon-c", "nav-label-c", "nav-has-img", "ico-c", "ico-sw",
        );
        // 功能注释：创作壳/平台弹窗一律走主站 --font-ui；游戏字体只在局内剧情区生效，禁止带到平台
        delete root.dataset.bubble;
        delete root.dataset.avatar;
        delete root.dataset.aframe;
        delete root.dataset.stone;
        delete root.dataset.navshape;
        delete root.dataset.navfill;
        delete root.dataset.navanim;
        delete root.dataset.ibtn;
        delete root.dataset.ibtnfill;
        applyFreeStyle(undefined, undefined, undefined);
        applyLookCss("");
        for (const k of ["--nav-c", "--nav-icon", "--nav-label", "--nav-img", "--ico-c", "--btn-c", "--ico-sw", "--ico-scale", "--scene-dim", "--scene-blur", "--skin-ambient", "--skin-decor"]) {
          root.style.removeProperty(k);
        }
        return;
      }
      // 功能注释：局内不挂 .dark；血色靠自身黑红 token。旧 glass 经 normalizeSkin 迁 bloody
      root.classList.remove("dark");
      root.classList.remove("accent-jade", "accent-plum", "accent-ink", "accent-fuchsia", "accent-gold", "accent-cyan", "accent-rose", "accent-coral");
      root.classList.add(`accent-${look.accent}`);
      const skin = normalizeSkin(look.skin);
      root.classList.remove("skin-glass");
      root.classList.toggle("skin-bloody", skin === "bloody");
      root.classList.toggle("skin-cute", skin === "cute");
      root.classList.toggle("skin-dream", skin === "dream");
      root.classList.toggle("skin-paper", skin === "paper");
      // 功能注释：氛围底 + 边角图床，CSS 分别读 --skin-ambient / --skin-decor
      root.style.setProperty("--skin-ambient", `url("${SKIN_AMBIENTS[skin]}")`);
      root.style.setProperty("--skin-decor", `url("${SKIN_DECORS[skin]}")`);
      root.classList.remove("font-song", "font-songti", "font-hei", "font-round", "font-elegant", "font-brush", "font-hand", "font-cursive", "font-pixel");
      root.classList.add(`font-${look.font ?? "song"}`);
      // 功能注释：预设字体依赖镜像 stylesheet；未加载时 class 换了字却还是系统默认
      ensureGameFontsLoaded();
      root.dataset.bubble = look.bubbleStyle ?? "frost";
      root.dataset.avatar = look.avatarShape ?? "rounded";
      root.dataset.aframe = look.avatarFrame ?? "white";
      root.dataset.stone = look.sceneTone ?? "none";
      applyFreeStyle(look.free, look.dialogDiy, look.topbarDiy);
      applyLookCss(lookCss); // 剧情美化的条件 CSS
      const na = look.navActive ?? {};
      root.dataset.navshape = na.shape ?? "pill";
      root.dataset.navfill = na.fill ?? "gradient";
      root.dataset.navanim = na.anim ?? "pop";
      const cssv = (k: string, v?: string) => (v ? root.style.setProperty(k, v) : root.style.removeProperty(k));
      cssv("--nav-c", na.color); cssv("--nav-icon", na.iconColor); cssv("--nav-label", na.labelColor);
      cssv("--nav-img", na.bgImg ? `url("${na.bgImg.replace(/"/g, "")}")` : undefined);
      root.classList.toggle("nav-icon-c", !!na.iconColor);
      root.classList.toggle("nav-label-c", !!na.labelColor);
      root.classList.toggle("nav-has-img", !!na.bgImg);
      // 图标与按钮 DIY
      const ic = look.icons ?? {};
      root.classList.toggle("ico-c", !!ic.color);
      root.classList.toggle("ico-sw", ic.stroke != null);
      cssv("--ico-c", ic.color); cssv("--btn-c", ic.btnColor);
      cssv("--ico-sw", ic.stroke != null ? String(ic.stroke) : undefined);
      cssv("--ico-scale", ic.scale ? String(ic.scale / 100) : undefined);
      if (ic.btnShape) root.dataset.ibtn = ic.btnShape; else delete root.dataset.ibtn;
      if (ic.btnFill) root.dataset.ibtnfill = ic.btnFill; else delete root.dataset.ibtnfill;
      root.style.setProperty("--scene-dim", String((look.sceneDim ?? 45) / 100));
      root.style.setProperty("--scene-blur", `${look.sceneBlur ?? 0}px`);
      // 功能注释：叙事段落半透明底；设置里可调，正文黑字叠在浅底上才看得清
      const storyA = Math.min(100, Math.max(40, look.storyBgAlpha ?? 65));
      root.style.setProperty("--story-panel-a", String(storyA / 100));
      // 功能注释：正文/地点描写字号跟对话框 DIY「字号」；未设则清掉，回落 CSS 默认 15px
      const storyFs = look.dialogDiy?.on !== false ? look.dialogDiy?.fontSize : undefined;
      if (storyFs != null && storyFs > 0) root.style.setProperty("--story-font-size", `${storyFs}px`);
      else root.style.removeProperty("--story-font-size");
    };
    apply();
    if (!platformOnly && look.mode === "auto") {
      const mq = matchMedia("(prefers-color-scheme: dark)");
      mq.addEventListener("change", apply);
      return () => mq.removeEventListener("change", apply);
    }
  }, [look, lookCss, worldGenOpen, playModCreateOpen, previewing]);

  const gatePlatform = shouldGateRomancePlatformShell({
    search: typeof window !== 'undefined' ? window.location.search : '',
    hasWorldGenSession: worldGenOpen || playModCreateOpen || shouldResumeWorldGenSession(),
    isAuthorPreview: previewing,
    isStaff: readFunloomStaffFromStorage(),
  });

  // 功能注释：创作向导在预览时保持挂载（隐藏），滚动与草稿不丢；局内进预览则退出后按 takeReopenEditorMod 重开编辑器
  if (gatePlatform) {
    return <PlatformShellGate />;
  }

  return (
    <>
      {playerPlayBoot.mode && playerPlayBoot.fileId && (!previewing || playerPlayBoot.mode === "reviewPreview") ? (
        <PlayerPlayBootstrap mode={playerPlayBoot.mode} fileId={playerPlayBoot.fileId}>
          {!playModCreateOpen && !worldGenOpen ? <PlayScreens returnHref={playerPlayBoot.mode === "play"
            ? `${window.location.pathname.replace(/\/romance(?:\/.*)?$/, "")}/game/${encodeURIComponent(playerPlayBoot.fileId)}?from=romance-play`
            : undefined} /> : null}
        </PlayerPlayBootstrap>
      ) : null}
      {/* 功能注释：C2.2 玩法对话壳在预览时保活（hidden），避免聊完一轮预览后对话丢失；大屏与预览左右分栏 */}
      {playModCreateOpen ? (
        <div
          className={
            previewing
              ? "fixed inset-y-0 left-0 z-[40] hidden w-full max-w-xl overflow-y-auto border-r border-line bg-[var(--paper)] lg:block"
              : "romance-platform min-h-screen"
          }
          data-platform-ui={previewing ? undefined : "1"}
          aria-hidden={previewing || undefined}
        >
          {PLAY_MOD_CREATE_LOCKED ? (
            <div className="mx-auto flex min-h-screen max-w-md flex-col items-center justify-center gap-3 px-6 text-center">
              <p className="text-[18px] font-bold text-ink">玩法 Mod 暂时测试中</p>
              <p className="text-[13px] leading-relaxed text-ink-soft">{PLAY_MOD_CREATE_LOCKED_HINT}</p>
              <button
                type="button"
                className="rounded-full bg-jade px-5 py-2 text-[13px] font-bold text-white"
                onClick={() => {
                  closePlayModCreate(true);
                  leaveToPlatform("/create/new");
                }}
              >
                返回
              </button>
            </div>
          ) : (
            <PlayModCreateShell
              onClose={() => {
                closePlayModCreate(true);
                leaveToPlatform("/create/new");
              }}
            />
          )}
        </div>
      ) : null}
      {worldGenOpen && !playModCreateOpen ? (
        <div
          /* 功能注释：预览时向导壳保活但 hidden；去掉 data-platform-ui，避免 Modal 误挂进不可见树 */
          className={previewing ? "hidden" : "romance-platform min-h-screen"}
          {...(previewing ? {} : { "data-platform-ui": "1" })}
          aria-hidden={previewing || undefined}
        >
          <WorldGenWizard
            onBack={() => {
              closeWorldGen(true);
              leaveToPlatform("/create/new");
            }}
            onReturnToBookshelf={() => leaveToPlatform("/bookshelf")}
            onComplete={() => {
              // 功能注释：保存/离开须 keepMounted + 跳平台；禁止 closeWorldGen() 卸掉后露出 PlayScreens（娱乐圈本体）
              closeWorldGen(true);
              leaveToPlatform("/bookshelf");
            }}
          />
        </div>
      ) : null}
      {!suppressPlayShell && !playerPlayBoot.mode && !previewing && !playModCreateOpen && !worldGenOpen ? (
        <PlayScreens />
      ) : null}

      {previewing ? (
        /* 功能注释：玩法对话页预览时右侧占满（大屏留左栏对话）；其它入口仍全屏预览 */
        <div
          className={`author-preview-runtime flex h-[100vh] h-[100dvh] max-h-[100dvh] flex-col overflow-hidden bg-[var(--paper)] text-[var(--ink)] ${
            playModCreateOpen ? "lg:ml-[min(28rem,42vw)]" : ""
          }`}
          data-author-preview-shell="1"
        >
          <AuthorPreviewChrome />
          {/* 结局页自带纵向滚动容器，预览舞台允许滚动以免裁掉后记和按钮。 */}
          <div
            className={`author-preview-stage min-h-0 flex-1 ${screen === "ending" ? "overflow-y-auto overflow-x-hidden" : "overflow-hidden"}`}
            data-author-preview-stage="1"
          >
            <AuthorPreviewPlayShell scrollOpening={screen === "opening"}>
              <PlayScreens key={`preview-${saveEpoch}`} />
            </AuthorPreviewPlayShell>
          </div>
        </div>
      ) : null}
    </>
  );
}

export default function App() {
  // 功能注释：手机应用实时预览页（平台创作页 iframe 嵌入）只用沙盒，不挂游戏存档
  if (isKkAppPreviewRoute()) return <KkAppPreviewHost />;
  return (
    <GameProvider>
      <ErrorBoundary>
        <Root />
      </ErrorBoundary>
    </GameProvider>
  );
}

// 供单测 / 外部探测：是否处于作者预览（避免 tree-shake 误删）
void isAuthorPreview;
