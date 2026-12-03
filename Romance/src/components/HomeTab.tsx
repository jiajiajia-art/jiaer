import { wallet } from "../game/wallet";
import { THEATER_FORMATS, type TheaterFormatId } from "../lib/theaterFormats";
import { THEATER_ICON } from "./theaterIcons";
import TheaterStage from "./TheaterStage";
import { FrameOverlay } from "./FrameDiy";
import { turnsInCurrentScene } from "../lib/sceneTurns";
import IntelAsk from "./IntelAsk";
import { shopPrice } from "../game/factions";
import DiyIcon from "./DiyIcon";
import { GLYPHS } from "../lib/iconGlyphs";
import { saveGlobal } from "../lib/saveScope";
import { relOf } from "../game/relations";
import { romanticCapOf } from "../worlds/star2005/content";
import { STAT_LABELS } from "../game/data";
import { limitDays } from "../lib/types";
import { resolveStart, spotUnlocked } from "../game/mapStart";
import { autoPos, roomPin } from "../game/mapPos";
import { jumpOf, playableMapSheets, sheetOf } from "../game/mapSheets";
import { useEffect, useMemo, useRef, useState, type ReactNode, type RefObject } from "react";
import { isAuthorPreview } from "../lib/authorPreview";
import { playPrefsOf } from "../lib/ai";
import { useGame } from "../store/gameCtx";
import TalkPanel from "./TalkPanel";
import { isAncientComm, weddingTerm } from "../lib/commSkin";
import { pregWeeks } from "../game/pregnancy";
import { wxResolve } from "../game/phone";
import { Segments, LiveNarration, Thoughts, ErrorBanner, sameTurnError, TurnActions, ChangeChips, useStoryScroll } from "./StoryTab";
import { introState, meetPerson } from "../game/npcIntro";
import { findNpc } from "../lib/npcIdentity";
import { shownAvatar } from "../game/avatarPools";
import { departedNpcIdsFromTurn } from "../game/stageCast";
import ProducerParley from "./ProducerParley";
import GigBoard from "./GigBoard";
import { HeartMeter, Modal, Chip, Avatar } from "./ui";
import PersonProfile from "./PersonProfile";
import Wedding from "./Wedding";
import NpcResumeModal from "./NpcResumeModal";
import AiImageGen, { type AiImageGenPhase } from "./AiImageGen";
import { buildNpcAvatarPromptParts, NPC_AVATAR_GEN_SIZE } from "../lib/editorImagePrompts";
import { IconCalendar, IconCheck, IconChevronRight, IconExternal, IconEye, IconHeart, IconImage, IconMessage, IconPin, IconScroll, IconSpark, IconSparkle, IconWand, IconDrama, IconForward, IconHourglass, StarRating } from "../lib/icons";
import {
  directionHint,
  mapNodeState,
  arcMomentHere,
  encountersHere,
  exitsOf,
  intelOf,
  itemsHere,
  locOf,
  mobsHere,
  roomStatus,
  travelPlan,
  insideTree,
  fareFor,
  TRANSPORT,
  fareText,
  travelText,
  defaultTransport,
  transportOn,
  carShopId,
  childEntries,
  type ChildEntry,
  roomBgOf,
  roomParent,
  roomPath,
  roomUpLabel,
} from "../game/mud";
import { CARS, carById, resaleValue, attrLabelOf } from "../game/data";
import { BRANCH_POINTS } from "../store/GameContext";
import { tripPoints, apPerMove, roomHiddenFrom } from "../game/mud";
import { customActsOf, customItemsOf, firedOf, spotBackground, spotEventsOf, spotName, activityApCost } from "../game/mapedits";
import { LIVE_PEOPLE as PEOPLE, LIVE_PERSON_BY_ID as PERSON_BY_ID, feature, getWorldMap, getWorldMaps, getWorldRooms, getWorldStartRoom, worldActivitiesOfRoom as activitiesOfRoom } from "../mods/registry";
import { factsOf, isManager, knows, producerProjects } from "../game/producer";
import { categoryLabel, roleLabel } from "../game/projects";
import { dayDateLabel, pendingTodos, startDateLabel, type GameState as SimState } from "../game/logic";
import { homeMainQuest } from "../lib/homeMainQuest";
import { buildActionIdeas, eventOptionIndexes } from "../lib/actionIdeas";
import { getWorldStorylines, getWorldEventDates } from "../mods/registry";
import { liveTerm as T } from "../mods/live";


const fmtBonus = (b: Record<string, number>) => Object.entries(b).map(([k, v]) => `${attrLabelOf(k)}${v > 0 ? "+" : ""}${v}`).join(" ");
/* 交通工具售卖点：买车 / 置换 / 卖车（残值回收，差价即折旧）。座驾在「主角」页选定。
 * 以弹窗形式呈现——在 4S 店点「进店选购」唤出。 */
function Dealership({ s, onClose }: { s: SimState; onClose: () => void }) {
  const { game, buyCar, sellCar, setActiveCar, busy } = useGame();
  const owned = s.cars ?? [];
  const yuan = (n: number) => wallet.fmt(n);
  return (
    <Modal panelClassName="ui-dialog-game" title={(game && spotName(game, carShopId() ?? "")) || locOf(carShopId() ?? "")?.name || "汽车城"} onClose={onClose}>
      <p className="mb-3 text-[12px] text-ink-soft">
        {wallet.name(undefined, "现金")} <b className="text-ink">{wallet.fmt(wallet.balance(s), undefined, yuan)}</b>。买车后到「主角」页把它选为座驾，出行就能「自己开车」——免费又体面。
      </p>

      {owned.length > 0 && (
        <div className="mb-3">
          <p className="mb-1.5 text-[11.5px] font-bold text-ink">我的车库（{owned.length}）</p>
          <div className="space-y-1.5">
            {owned.map((id) => {
              const c = carById(id);
              if (!c) return null;
              const on = s.activeCar === id;
              return (
                <div key={id} className="flex items-center gap-2 rounded-sm border border-line/70 bg-paper px-2.5 py-2">
                  <span className="min-w-0 flex-1">
                    <span className="flex items-center gap-1.5 text-[13px] font-medium text-ink">
                      {c.name}
                      {on ? <span className="inline-flex items-center gap-0.5 text-[10px] text-jade"><IconCheck size={10} /> 当前座驾</span> : null}
                    </span>
                    <span className="block text-[10.5px] text-ink-soft">回收价 {yuan(resaleValue(c))} · 折旧 {yuan(c.price - resaleValue(c))}</span>
                  </span>
                  <button
                    onClick={() => setActiveCar(on ? null : id)}
                    className={`shrink-0 rounded-sm border px-2 py-1 text-[11.5px] transition ${on ? "border-solid border-jade bg-jade/10 text-jade" : "border-dashed border-jade/50 text-jade hover:bg-jade/8"}`}
                  >
                    {on ? "取消座驾" : "设为座驾"}
                  </button>
                  <button
                    onClick={() => sellCar(id)}
                    disabled={busy}
                    className="shrink-0 rounded-sm border border-dashed border-danger/50 px-2 py-1 text-[11.5px] text-danger transition hover:bg-danger/8 disabled:opacity-50"
                  >
                    卖车
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      )}

      <p className="mb-1.5 text-[11.5px] font-bold text-ink">展厅新车</p>
      <div className="grid gap-1.5 sm:grid-cols-2">
        {CARS.map((c) => {
          const have = owned.includes(c.id);
          const afford = wallet.can(s, c.price);
          return (
            <div key={c.id} className="rounded-sm border border-dashed border-line p-2.5">
              <div className="flex items-baseline justify-between gap-2">
                <span className="text-[13px] font-medium text-ink">{c.name}</span>
                <Chip tone="gold">{c.tag}</Chip>
              </div>
              <p className="mt-0.5 text-[11px] leading-snug text-ink-soft">{c.desc}</p>
              {(c.buyBonus || c.tripBonus) && (
                <p className="mt-1 flex flex-wrap gap-1 text-[10.5px]">
                  {c.buyBonus && <span className="rounded-full bg-gold/12 px-1.5 py-px text-gold">购入 {fmtBonus(c.buyBonus)}</span>}
                  {c.tripBonus && <span className="rounded-full bg-jade/12 px-1.5 py-px text-jade">每次驾驶 {fmtBonus(c.tripBonus)}</span>}
                </p>
              )}
              <div className="mt-1.5 flex items-center justify-between gap-2">
                <span className="text-[12px] font-semibold text-ink">{yuan(c.price)}</span>
                {have ? (
                  <span className="rounded-sm bg-jade/10 px-2 py-1 text-[11.5px] font-medium text-jade">已拥有</span>
                ) : (
                  <button
                    onClick={() => buyCar(c.id)}
                    disabled={busy || !afford}
                    className="rounded-sm border border-solid border-gold bg-gold/10 px-2.5 py-1 text-[11.5px] font-semibold text-gold transition hover:bg-gold/20 disabled:opacity-40"
                  >
                    {afford ? "购入" : "资金不足"}
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </Modal>
  );
}

/* 剧本资料袋：查看在此地已解锁的项目资料（只读，由 s.knownFacts 派生，不调用 AI）。 */
function ScriptDossier({ s }: { s: SimState }) {
  const room = s.room ?? getWorldStartRoom();
  const managers = PEOPLE.filter((m) => m.home === room && isManager(m.id));
  const rows: { tpl: ReturnType<typeof producerProjects>[number]; manager: string }[] = [];
  for (const m of managers) {
    for (const tpl of producerProjects(s, m.id)) {
      if ((factsOf(s, tpl.id).length ?? 0) > 0) rows.push({ tpl, manager: m.name });
    }
  }
  if (!rows.length) {
    return (
      <p className="mt-2.5 rounded-sm border border-dashed border-line px-3 py-2.5 text-[12px] leading-relaxed text-ink-soft">
        袋里还是空的——这里的项目你尚未打听过。找负责人「洽谈{T("gig")}」，问到的细节才会归档到这里。
      </p>
    );
  }
  return (
    <div className="mt-2.5 space-y-2">
      <p className="text-[11px] text-ink-soft">已归档的项目资料（问到多少记多少，翻阅不产生新进展）：</p>
      {rows.map(({ tpl, manager }) => (
        <div key={tpl.id} className="rounded-sm border border-dashed border-line p-3">
          <p className="text-[14px] font-bold text-ink">
            {knows(s, tpl.id, "starLevel") ? <><StarRating n={tpl.starLevel} className="mr-1 inline-flex align-middle" /> </> : null}
            {tpl.title}
            <span className="ml-1.5 text-[11px] font-normal text-ink-soft">· {manager}</span>
          </p>
          <div className="mt-1.5 flex flex-wrap gap-1">
            {knows(s, tpl.id, "category") && <Chip tone="jade">{categoryLabel(tpl.category)}</Chip>}
            {knows(s, tpl.id, "roleType") && <Chip>{roleLabel(tpl.roleSlot.roleType)}</Chip>}
            {knows(s, tpl.id, "deadline") && <Chip tone="gold">截止第 {tpl.deadlineWeek} 周</Chip>}
          </div>
          {knows(s, tpl.id, "synopsis") && (
            <p className="story-prose mt-1.5 text-[12px] leading-relaxed text-ink/80">{tpl.synopsis}</p>
          )}
        </div>
      ))}
    </div>
  );
}

/* 地点实景 / 舆图点位：取自世界观模组的 map 槽（娱乐圈 = worlds/star2005/map.ts）。
 * 未声明照片的世界用中性占位底色；未声明点位的世界自动铺点。 */
const roomImage = (id: string): string | undefined => { const m = getWorldMap(); return m.photos?.[id] ?? m.defaultPhoto; };
// 横屏（橙光式）背景：同一批场景图，Unsplash 图改用顶天立地的大尺寸裁切；其他 URL 原样返回。
export const sceneImageWide = (id: string): string | undefined => {
  const url = roomImage(id);
  const pid = url?.match(/images\.unsplash\.com\/photo-([^?]+)/)?.[1];
  return pid ? `https://images.unsplash.com/photo-${pid}?w=1600&h=1000&fit=crop&auto=format&q=80` : url;
};

function MapNode({
  s,
  id,
  current,
  onPick,
  mode,
  mapEdits,
  jump,
}: {
  s: SimState;
  id: string;
  current: boolean;
  onPick: (id: string) => void;
  jump?: { name: string; go: () => void };
  mode: "panorama" | "single";
  mapEdits?: import("../lib/types").MapEdits;
  autoPosition?: { x: number; y: number };
}) {
  const loc = locOf(id);
  const edits = mapEdits?.[id];
  const hs = getWorldMap().hotspots?.[mode]?.[id] ?? roomPin(id);
  const defaultPos = hs ? { label: loc?.name ?? id, ...hs } : { ...autoPos(id, mode), label: loc?.name ?? id };

  const x = edits?.x ?? defaultPos.x;
  const y = edits?.y ?? defaultPos.y;
  const displayName = edits?.name?.trim() || defaultPos.label || loc?.name || id;

  // 突发事件：此地有未触发的剧情事件 / 条件邂逅，或当前危机发生在你所在之处
  const { game } = useGame();
  const fired = game ? firedOf(game, "spot") : [];
  const isHome = id === homeRoomOf(game);
  // 功能注释：可展开的特殊事件（支线条目）在其发生地亮「!」
  const noticeHere = (game?.eventNotices ?? []).some((n) => n.status === "open" && n.room === id);
  const alert = noticeHere || (game ? spotEventsOf(game, id, fired).length > 0 : false) || encountersHere(s, id, game?.npcs).length > 0 || (current && !!s.crisis);

  // 地标：主题色水滴图钉 + 地名；颜色取局部皮肤的 jade / coral，随皮肤切换。按钮外圈留出触控余量
  return (
    <button
      onClick={() => (jump ? jump.go() : onPick(id))}
      title={jump ? `进入「${jump.name}」` : isHome && !current ? `回家（${displayName}）` : current ? `${displayName}（你在这里）` : `前往「${displayName}」`}
      style={{ left: `${x}%`, top: `${y}%` }}
      aria-label={`${displayName}${current ? "（你在这里）" : ""}${alert ? "（有事件）" : ""}${jump ? `，进入「${jump.name}」` : ""}`}
      className={`group absolute z-10 flex -translate-x-1/2 -translate-y-full flex-col items-center rounded-xl px-1.5 pt-1 transition-transform duration-200 hover:-translate-y-[calc(100%+3px)] focus-visible:z-30 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-jade ${current ? "z-20" : ""}`}
    >
      <span className={`mb-1.5 whitespace-nowrap rounded-full border px-2.5 py-1 text-[12px] font-bold leading-none shadow-[0_6px_16px_-8px_rgba(20,10,20,0.55)] ring-1 backdrop-blur-md ${
        current
          ? "border-coral/80 bg-coral text-white ring-coral/30"
          : "border-white/85 bg-paper/95 text-ink ring-black/8 group-hover:border-jade group-hover:text-jade"
      }`}>
        {current && <span className="mr-1 text-[10px] font-semibold opacity-90">你在</span>}
        {isHome && <span className={`mr-1 rounded-full px-1 text-[10px] font-black ${current ? "bg-white/25" : "bg-coral/15 text-coral"}`}>家</span>}
        {displayName}{jump && <span className="ml-1 inline-flex opacity-80"><IconExternal size={10} /></span>}
      </span>
      <span className="relative">
        {current && (
          <span
            aria-hidden
            className="pointer-events-none absolute left-1/2 top-[92%] h-3 w-7 -translate-x-1/2 rounded-[100%] bg-coral/35 blur-[3px]"
          />
        )}
        {edits?.icon ? (
          <>
        <svg width={current ? 28 : 22} height={current ? 36 : 28} viewBox="0 0 28 35" aria-hidden className="drop-shadow-[0_3px_5px_rgba(0,0,0,0.38)]">
          <path d="M14 1C6.8 1 1 6.6 1 13.6 1 23 14 34 14 34s13-11 13-20.4C27 6.6 21.2 1 14 1z"
            fill={current ? "var(--coral)" : "var(--jade)"} stroke="white" strokeWidth="1.6" />
          {!edits?.icon && <circle cx="14" cy="13.5" r="4.6" fill="white" />}
        </svg>
        {edits?.icon && (/^(data:|https?:|\/)/.test(edits.icon)
          ? <img src={(edits.icon) || undefined} alt="" className="pointer-events-none absolute left-1/2 top-[38%] h-[13px] w-[13px] -translate-x-1/2 -translate-y-1/2 rounded-full object-cover" />
          : <span className="pointer-events-none absolute left-1/2 top-[38%] -translate-x-1/2 -translate-y-1/2 text-[10px] leading-none">{edits.icon}</span>)}
          </>
        ) : (
          <svg width={current ? 28 : 24} height={current ? 34 : 29} viewBox="0 0 28 34" aria-hidden className="drop-shadow-[0_3px_4px_rgba(0,0,0,0.25)]">
            <path d="M14 32S2 21 2 14a12 12 0 0 1 24 0c0 7-12 18-12 18Z" fill={current ? "var(--coral)" : "var(--jade-deep)"} stroke="white" strokeWidth="1.6" />
            {current ? <path d="m8 14 6-5 6 5m-10-1v6h8v-6" fill="none" stroke="white" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" /> : <circle cx="14" cy="14" r="4" fill="white" />}
          </svg>
        )}
        {current && edits?.icon && <span className="pointer-events-none absolute left-1/2 top-[34%] h-8 w-8 -translate-x-1/2 -translate-y-1/2 animate-ping rounded-full bg-coral/30" />}
        {alert && <span className="pointer-events-none absolute -right-2 -top-1 h-[14px] w-[14px] animate-ping rounded-full bg-red-500/60" />}
        {alert && (
          <span className="absolute -right-2 -top-1 flex h-[14px] w-[14px] items-center justify-center rounded-full bg-red-600 text-[10px] font-black leading-none text-white shadow ring-2 ring-white">
            !
          </span>
        )}
      </span>
    </button>
  );
}

/** 主角的家：开局住处（推进日子后也会回到这里）；旧存档无设定时回落到世界起点 */
export function homeRoomOf(game: import("../lib/types").GameState | null | undefined): string {
  return (game && resolveStart(game.mapEdits, game.player)) || getWorldStartRoom();
}

/* 交通方式图标（线性，随 currentColor 着色） */
function TransportIcon({ id }: { id: string }) {
  const p = { width: 18, height: 18, viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 2, strokeLinecap: "round" as const, strokeLinejoin: "round" as const };
  if (id === "walk") return <svg {...p}><circle cx="13" cy="4" r="2" /><path d="m9 21 2-6 3 3v3M7 12l3-4 4 1 2 3h3M11 15l1-6" /></svg>;
  if (id === "bus") return <svg {...p}><rect x="4" y="3" width="16" height="14" rx="2" /><path d="M4 11h16M8 21v-4M16 21v-4" /><circle cx="8" cy="14" r=".6" /><circle cx="16" cy="14" r=".6" /></svg>;
  if (id === "subway") return <svg {...p}><rect x="5" y="3" width="14" height="14" rx="3" /><path d="M5 10h14M8 21l2-4M16 21l-2-4" /><circle cx="9" cy="13.5" r=".6" /><circle cx="15" cy="13.5" r=".6" /></svg>;
  if (id === "bike") return <svg {...p}><circle cx="6" cy="17" r="3" /><circle cx="18" cy="17" r="3" /><path d="M6 17l4-8h5l3 8M10 9l-1-3H7M12 17l3-8" /></svg>;
  if (id === "taxi") return <svg {...p}><path d="M5 17V12l2-5h10l2 5v5M3 12h18M9 4h6" /><circle cx="7.5" cy="17" r="1.6" /><circle cx="16.5" cy="17" r="1.6" /></svg>;
  return <svg {...p}><path d="M3 16v-3l2-5h14l2 5v3H3z" /><circle cx="7" cy="16.5" r="1.8" /><circle cx="17" cy="16.5" r="1.8" /></svg>;
}

/** 功能注释：舆图底图层——有图用实景；无图用纸质舆图氛围（经纬网 + 雾气 + 暗角），避免一片灰紫空底 */
function CityMapBackdrop({ mapBg, mapAlt }: { mapBg?: string; mapAlt: string }) {
  return (
    <>
      {mapBg ? (
        <img
          src={mapBg}
          alt={mapAlt}
          className="absolute inset-0 h-full w-full object-cover object-center"
        />
      ) : (
        <div className="city-map-atlas" aria-hidden>
          <div className="city-map-atlas__grain" />
          <div className="city-map-atlas__paths" />
          <div className="city-map-atlas__mist" />
          <div className="city-map-atlas__mist city-map-atlas__mist--b" />
        </div>
      )}
      <div className="city-map-vignette" aria-hidden />
      <svg className="city-map-compass" viewBox="0 0 64 64" aria-hidden>
        <circle cx="32" cy="32" r="29" fill="var(--paper)" fillOpacity="0.78" stroke="currentColor" strokeWidth="1.4" />
        <circle cx="32" cy="32" r="22" fill="none" stroke="currentColor" strokeWidth="0.8" opacity="0.45" />
        <path d="M32 8 L36 32 L32 28 L28 32 Z" fill="var(--coral)" />
        <path d="M32 56 L28 32 L32 36 L36 32 Z" fill="currentColor" opacity="0.55" />
        <path d="M8 32 L32 28 L28 32 L32 36 Z" fill="currentColor" opacity="0.35" />
        <path d="M56 32 L32 36 L36 32 L32 28 Z" fill="currentColor" opacity="0.35" />
        <circle cx="32" cy="32" r="3.2" fill="var(--paper-2)" stroke="currentColor" strokeWidth="1" />
        <text x="32" y="15.5" textAnchor="middle" fontSize="7" fontWeight="800" fill="var(--coral)">N</text>
      </svg>
    </>
  );
}

function CityMap({ s, onPick }: { s: SimState; onPick: (id: string) => void; wide?: boolean }) {
  const { game } = useGame();
  const cur = s?.room ?? getWorldStartRoom();
  const mapEdits = game?.mapEdits;
  const config = mapEdits?._config;

  // 地图显示形式：360° 全景卷轴已移除，统一一屏全貌
  const [mode, setModeRaw] = useState<"panorama" | "single">("single");
  const setMode = (fn: (m: "panorama" | "single") => "panorama" | "single") =>
    setModeRaw((m) => { const n = fn(m); saveGlobal("map-view-mode", n); return n; });
  const scrollRef = useRef<HTMLDivElement>(null);

  const worldMap = getWorldMap();
  // 多底图：箭头切换；开图时停在玩家所在地点的底图
  const contentMaps = getWorldMaps();
  const rooms = getWorldRooms();
  const sheets = playableMapSheets(contentMaps, config);
  const roomMapId = (id: string) => rooms[id]?.mapId ?? rooms[roomParent(id) ?? ""]?.mapId;
  const [sheetId, setSheetId] = useState(() => sheetOf(mapEdits, cur, sheets, roomMapId(cur)));
  const sheetIdx = Math.max(0, sheets.findIndex((x) => x.id === sheetId));
  const sheet = sheets[sheetIdx];
  const stepSheet = (d: number) => setSheetId(sheets[(sheetIdx + d + sheets.length) % sheets.length].id);
  // 功能注释：优先手绘底图 → 大地图层 worldMaps.bg（生图/上传）→ 旧 MapVisuals.background
  const mapBg = sheet.bgUrl || (sheetIdx === 0 ? worldMap.background : undefined);
  const mapAlt = sheet.name;
  // 娱乐圈沿用手绘点位；其它世界观铺出全部房间（自动排布）
  // 点位跟随模组：当前世界的全部房间都上图；有手绘坐标的用手绘，没有的自动排布（叠加包新增地点也会出现）
  // 舆图只放顶层地点；子地点（正殿、禅房……）在所属地点里逐层进入
  const roomIds = Object.keys(rooms).filter((id) => !roomParent(id));
  const hotspotIds = Object.keys(getWorldMap().hotspots?.panorama ?? {}).filter((id) => roomIds.includes(id));
  const displayNodes = [...hotspotIds, ...roomIds.filter((id) => !hotspotIds.includes(id))].filter((id) => {
    if (sheetOf(mapEdits, id, sheets, roomMapId(id)) !== sheet.id) return false;
    if (roomHiddenFrom(s, id)) return false;
    return id === cur || id === homeRoomOf(game) || spotUnlocked(mapEdits, id, s);
  });
  const jumpFor = (id: string) => {
    const to = jumpOf(mapEdits, id, sheets, roomMapId(id));
    const t = to ? sheets.find((x) => x.id === to) : undefined;
    return t ? { name: t.name, go: () => { setSheetId(t.id); scrollRef.current?.scrollTo({ left: 0 }); } } : undefined;
  };

  const handlePan = (direction: "left" | "right") => {
    if (!scrollRef.current) return;
    const amount = 380;
    scrollRef.current.scrollBy({
      left: direction === "left" ? -amount : amount,
      behavior: "smooth",
    });
  };

  return (
    <div className="city-map-stage relative flex min-h-0 w-full flex-1 flex-col overflow-hidden">
      {/* 多底图切换 */}
      {sheets.length > 1 && (
        <div className="absolute bottom-3 left-1/2 z-20 flex -translate-x-1/2 items-center gap-1 rounded-full border border-line bg-paper/95 p-1 shadow-lg backdrop-blur-md">
          <button type="button" onClick={() => stepSheet(-1)} aria-label="上一张底图" className="flex h-10 w-10 items-center justify-center rounded-full text-ink transition hover:bg-jade/15 hover:text-jade active:scale-95 focus-visible:outline focus-visible:outline-2 focus-visible:outline-jade">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="m15 18-6-6 6-6" /></svg>
          </button>
          <span className="min-w-[6.5rem] px-1 text-center text-[13px] font-bold text-ink" aria-live="polite">
            {sheet.name}<span className="ml-1.5 text-[11.5px] font-medium text-ink-soft tabular-nums">{sheetIdx + 1}/{sheets.length}</span>
          </span>
          <button type="button" onClick={() => stepSheet(1)} aria-label="下一张底图" className="flex h-10 w-10 items-center justify-center rounded-full text-ink transition hover:bg-jade/15 hover:text-jade active:scale-95 focus-visible:outline focus-visible:outline-2 focus-visible:outline-jade">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="m9 18 6-6-6-6" /></svg>
          </button>
        </div>
      )}

      {/* 360° 全景左右平移控制按钮 */}
      {mode === "panorama" && (
        <>
          <button
            type="button"
            onClick={() => handlePan("left")}
            aria-label="视角向左平移"
            className="group absolute left-3 top-1/2 z-20 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full border border-line bg-paper/95 text-ink shadow-lg backdrop-blur-md transition hover:border-jade hover:text-jade active:scale-95 focus-visible:outline focus-visible:outline-2 focus-visible:outline-jade"
          >
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden className="group-hover:-translate-x-0.5 transition-transform">
              <path d="m15 18-6-6 6-6" />
            </svg>
          </button>
          <button
            type="button"
            onClick={() => handlePan("right")}
            aria-label="视角向右平移"
            className="group absolute right-3 top-1/2 z-20 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full border border-line bg-paper/95 text-ink shadow-lg backdrop-blur-md transition hover:border-jade hover:text-jade active:scale-95 focus-visible:outline focus-visible:outline-2 focus-visible:outline-jade"
          >
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden className="group-hover:translate-x-0.5 transition-transform">
              <path d="m9 18 6-6-6-6" />
            </svg>
          </button>
        </>
      )}

      {/* 地图内容画布 */}
      {mode === "panorama" ? (
        <div ref={scrollRef} className="relative min-h-0 w-full flex-1 overflow-x-auto overflow-y-hidden scrollbar-none">
          <div className="relative h-full min-h-[280px] w-[1800px] select-none">
            <CityMapBackdrop mapBg={mapBg} mapAlt={mapAlt} />
            {displayNodes.map((id) => (
              <MapNode key={id} s={s} id={id} current={id === cur} onPick={onPick} mode="panorama" mapEdits={mapEdits} jump={jumpFor(id)} />
            ))}
          </div>
        </div>
      ) : (
        <div className="relative min-h-[280px] w-full flex-1 overflow-hidden select-none">
          <CityMapBackdrop mapBg={mapBg} mapAlt={mapAlt} />
          {displayNodes.map((id) => (
            <MapNode key={id} s={s} id={id} current={id === cur} onPick={onPick} mode="single" mapEdits={mapEdits} jump={jumpFor(id)} />
          ))}
        </div>
      )}
    </div>
  );
}

/* 场景点位：叠在实景照片上的可点标记（居家活动 / 物件 / 探索）。 */
export type Spot = {
  key: string;
  label: string;
  glyph: string;
  tone: "explore" | "act" | "item" | "event";
  locked?: boolean;
  owned?: boolean;
  onClick: () => void;
};
/* 点位落点（百分比坐标）——避开底部场景名区域，散布在画面中上部。 */
/* 点位错落感：在自由区内换行排布（保证不压文字、彼此不重叠），只做轻微上下错位 */

export function SceneSpot({ spot, active, index }: { spot: Spot; active: boolean; index: number }) {
  const { look } = useGame();
  const ic = look.icons ?? {};
  const x = index * 37, y = index * 13;
  const dim = spot.tone === "item" ? spot.owned : spot.locked;
  const style = ic.spot ?? "glint";
  const size = ic.spotSize ?? (style === "glint" ? 14 : style === "dot" ? 12 : 16);
  // 点位颜色：玩家自定 → 按类型（探索珊瑚 / 事件流金 / 其余白）；选中恒为金
  const tint = active ? "var(--gold)" : ic.spotColor ?? (spot.tone === "explore" ? "var(--coral)" : spot.tone === "event" || spot.locked ? "var(--gold)" : "#fff");
  const dot = active
    ? "border-white bg-gold text-ink shadow-lg shadow-black/50 ring-2 ring-gold/50"
    : ic.spotColor ? "border-white/60"
    : spot.tone === "explore"
      ? "border-coral/70 bg-coral/90 text-white"
      : spot.tone === "event"
      ? "border-gold/80 bg-gradient-to-br from-coral to-gold text-white shadow-md shadow-black/40"
      : spot.locked
        ? "border-gold/60 bg-black/55 text-gold"
        : "border-white/45 bg-black/55 text-white";
  const SHAPE = { star: GLYPHS.star, heart: GLYPHS.heart, diamond: GLYPHS.diamond, sparkle: GLYPHS.sparkle, flower: GLYPHS.flower } as const;
  const shape = SHAPE[style as keyof typeof SHAPE];
  const mark = style === "img" && ic.spotImg
    ? <img src={ic.spotImg} alt="" style={{ width: size * 1.4, height: size * 1.4 }} className="spot-shape object-contain" />
    : shape
      ? <shape.C width={size * 1.3} height={size * 1.3} fill="currentColor" stroke="rgba(255,255,255,.85)" strokeWidth={1.2} className="spot-shape" />
      // 细小亮光：size 是星芒长度，光核约为其三成；负延迟让各点错落闪烁、首帧不跳
      : style === "glint" ? <span className={`spot-glint ${active ? "is-on" : dim ? "is-still" : ""}`} style={{ width: size, height: size, "--gc": `${Math.max(3, Math.round(size * 0.3))}px`, animationDelay: `-${(x * 37 + y * 13) % 2400}ms` } as React.CSSProperties} />
      : style === "glow" ? <span className="spot-glow block" style={{ width: size * 0.8, height: size * 0.8 }} />
      : style === "ring" ? <span className="spot-ring block" style={{ width: size, height: size }} />
      : <span className={`relative block shrink-0 rounded-full border transition ${dot} ${dim ? "" : "spot-shine"}`} style={{ width: size, height: size, animationDelay: `${(x * 37 + y * 13) % 1800}ms`, ...(ic.spotColor && !active ? { background: ic.spotColor } : {}) }} />;
  const lab = ic.spotLabel ?? "dark";
  const labCls = active ? "bg-gold text-ink"
    : lab === "light" ? `bg-white/85 text-ink ${dim ? "opacity-60" : "group-hover:bg-white"}`
    : lab === "accent" ? `bg-jade/85 text-white ${dim ? "opacity-60" : "group-hover:bg-jade"}`
    : lab === "outline" ? `border border-white/70 bg-black/10 text-white ${dim ? "opacity-60" : "group-hover:bg-black/30"}`
    : dim ? "bg-black/45 text-white/60" : "bg-black/55 text-white group-hover:bg-black/75";
  return (
    <button
      type="button"
      onClick={spot.onClick}
      aria-label={spot.locked ? `${spot.label}（未解锁）` : spot.label}
      className="group pointer-events-auto flex max-w-full items-center gap-1.5 transition active:scale-95"
    >
      <span aria-hidden className={`spot-mark ${dim ? "opacity-60" : ""}`} style={{ "--spot-c": tint } as React.CSSProperties}>{mark}</span>
      <span className={`truncate rounded-sm px-1.5 py-1 text-[11px] font-bold leading-none backdrop-blur-sm drop-shadow transition ${labCls} ${lab === "hidden" && !active ? "hidden" : ""}`}>
        {spot.label}
        {spot.locked && <span className="ml-1 text-[9px] text-gold">·未解锁</span>}
        {spot.owned && <span className="ml-1 text-[9px] opacity-60">·已收</span>}
      </span>
    </button>
  );
}

/* 在场头像下显示玩家当前知道的称呼。 */
function PersonCard({ name, known: met, named, encounterLabel, active, onClick, avatar, firstMeet }: { name: string; known: boolean; named?: boolean; encounterLabel?: string; active: boolean; onClick: () => void; avatar?: string; firstMeet?: boolean }) {
  const known = met || !!named;
  // 功能注释：已有档案真名时绝不挂「陌生人」；初遇可用外观称呼，未建档才回落陌生人
  const enc = String(encounterLabel || "").trim();
  const encOk = !!enc && enc !== "陌生人" && !/^陌生/.test(enc);
  const label = met ? name : named ? (encOk ? enc : name) : (encOk ? enc : "陌生人");
  return (
    <button onClick={onClick} aria-pressed={active} aria-label={firstMeet ? `初遇 ${label}` : label} className="relative flex min-w-10 max-w-24 shrink-0 flex-col items-center gap-1">
      <span className={`grid h-10 w-10 place-items-center overflow-hidden rounded-[10px] border text-[14px] font-bold transition ${
        active
          ? "border-jade bg-jade text-paper-2 ring-2 ring-jade/30 scale-105"
          : known
            ? "border-line/70 bg-paper text-jade"
            : "border-line/70 bg-paper-2 text-ink-soft"
      }`}>
        {known && avatar ? <img src={(avatar) || undefined} alt="" className="h-full w-full object-cover" /> : met ? name.slice(0, 1) : (
          <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor" className="text-ink-soft/80" aria-hidden><circle cx="12" cy="8.2" r="4" /><path d="M4.5 20.5c.8-4 3.9-6.3 7.5-6.3s6.7 2.3 7.5 6.3z" /></svg>
        )}
      </span>
      <span className="w-full break-words text-center text-[11px] leading-tight text-ink">{label}</span>
      {firstMeet && (
        <span className="absolute -right-0.5 -top-0.5 rounded-[5px] bg-jade px-1 py-px text-[9px] font-bold leading-none text-white">初</span>
      )}
    </button>
  );
}

/* 线下见面：乙游式右下角动作——清透线框 + 线性图标 */
function MeetOption({ icon: Icon, label, onClick, disabled, active, highlight }: { icon?: (p: { width?: number; height?: number; className?: string; strokeWidth?: number }) => React.ReactNode; label: string; onClick: () => void; disabled?: boolean; active?: boolean; highlight?: boolean }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-expanded={active}
      className={`flex min-w-[7.5rem] max-w-[11rem] items-center gap-2 rounded-full border px-3 py-2 text-left shadow-[0_6px_18px_-12px_rgba(40,20,40,0.45)] backdrop-blur-[8px] transition active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-45 ${
        active || highlight
          ? "border-jade/45 bg-paper/90 text-jade-deep"
          : "border-white/55 bg-paper/75 text-ink hover:border-jade/35 hover:bg-paper/90"
      }`}
    >
      {Icon ? <span className="shrink-0 text-current opacity-80"><Icon width={15} height={15} strokeWidth={1.6} /></span> : null}
      <span className="min-w-0 flex-1 truncate text-[12.5px] font-semibold tracking-wide">{label}</span>
    </button>
  );
}

/* 功能注释：见面页「生图」——复用 AiImageGen，生成结果写回该人物头像（立绘底图同源） */
function MeetAvatarGenModal({
  name,
  current,
  appearance,
  onPick,
  onClose,
}: {
  name: string;
  current?: string;
  appearance?: Parameters<typeof buildNpcAvatarPromptParts>[0];
  onPick: (url: string) => void;
  onClose: () => void;
}) {
  const [phase, setPhase] = useState<AiImageGenPhase>("edit");
  const parts = buildNpcAvatarPromptParts(appearance ?? {});
  return (
    <Modal
      title={phase === "done" ? `「${name}」形象 · 生成结果` : `AI 生成「${name}」形象`}
      onClose={onClose}
      locked={phase === "busy"}
      panelClassName="ui-dialog-compact"
    >
      <AiImageGen
        bare
        size={NPC_AVATAR_GEN_SIZE}
        placeholder="描述形象：性别、年龄感、发型、面容、衣着、表情……"
        initialParts={parts.subject ? parts : buildNpcAvatarPromptParts({ appearancePrompt: "面容清晰，表情自然" })}
        initialRefs={current ? [current] : undefined}
        autoRun={false}
        autoApply={false}
        onPhaseChange={setPhase}
        onPick={onPick}
      />
    </Modal>
  );
}

/* 地点实景横幅：进入一处后展示该地实景照片 + 场景名 + 营业状态 + 可点位标记，右下角可切回星城舆图。 */
/* 地点树导航：面包屑（任意一层可点回）+ 入口区（返回上层 · 直接子地点胶囊）。只在多级地点里出现 */
/** mode: all=完整；actions=子地点/返回（塞进外出旁）；trail=面包屑 */
function TreeNav({ s, onGo, tone = "overlay", mode = "all" }: {
  s: SimState; onGo: (id: string) => void;
  /** overlay=叠在场景图上；card=小说内容卡顶栏浅色 */
  tone?: "overlay" | "card";
  mode?: "all" | "actions" | "trail";
}) {
  const [mapOpen, setMapOpen] = useState(false);
  const room = s.room ?? getWorldStartRoom();
  const path = roomPath(room);
  const kids = childEntries(s, room);
  const up = roomParent(room);
  const showTrail = mode !== "actions";
  const showActions = mode !== "trail";
  if (showTrail && !showActions && path.length < 2) return null;
  if (showActions && !showTrail && !kids.length && !up) return null;
  if (path.length < 2 && !kids.length) return null;
  const upName = up ? path[path.length - 2]?.name : "";
  const onCard = tone === "card";
  const pill = onCard
    ? "flex shrink-0 items-center gap-1 rounded-full border px-2.5 py-1 text-[11.5px] font-bold transition active:scale-95"
    : "flex shrink-0 items-center gap-1 rounded-full border px-3 py-1.5 text-[12px] font-bold backdrop-blur-md transition active:scale-95";
  // 功能注释：此地有内部地图时可展开，子地点按作者点位上图点选进入
  const innerMap = getWorldRooms()[room]?.innerMap;
  const trail = showTrail && path.length > 1 && (
    <nav aria-label="所在位置" className="flex flex-wrap items-center gap-1 text-[11.5px]">
      {path.map((p, i) => {
        const last = i === path.length - 1;
        return (
          <span key={p.id} className="flex items-center gap-1">
            {last ? (
              <span aria-current="page" className={onCard
                ? "rounded-full bg-jade/12 px-2 py-0.5 font-bold text-jade"
                : "rounded-full bg-white/90 px-2.5 py-0.5 font-bold text-ink shadow"}>{p.name}</span>
            ) : (
              <button type="button" onClick={() => onGo(p.id)} className={onCard
                ? "rounded-full border border-line bg-paper px-2 py-0.5 text-ink-soft transition hover:border-jade hover:text-jade"
                : "rounded-full border border-white/25 bg-black/40 px-2.5 py-0.5 text-white/90 backdrop-blur-md transition hover:bg-black/60"}>{p.name}</button>
            )}
            {!last && <span className={onCard ? "text-ink-soft/50" : "text-white/60"} aria-hidden>›</span>}
          </span>
        );
      })}
    </nav>
  );
  const actions = showActions && (kids.length > 0 || up || (innerMap && kids.length > 0)) && (
    <div className={`flex flex-wrap items-center gap-1.5 ${mode === "actions" ? "justify-end" : ""}`}>
      {up && (
        <button type="button" onClick={() => onGo(up)} className={onCard
          ? `${pill} border-line bg-paper text-ink hover:border-jade hover:text-jade`
          : `${pill} border-white/30 bg-black/50 text-white hover:bg-black/70`} title={`返回${upName}`}>
          <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="m15 18-6-6 6-6" /></svg>
          {roomUpLabel(room) || `返回${upName}`}
        </button>
      )}
      {innerMap && kids.length > 0 && (
        <button type="button" onClick={() => setMapOpen(true)} className={`${pill} border-jade/70 bg-jade text-paper-2 hover:brightness-110`} title={`展开${path[path.length - 1]?.name ?? ""}地图`}>
          <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M9 4 3 6.5V20l6-2.5 6 2.5 6-2.5V4l-6 2.5L9 4z" /><path d="M9 4v13.5M15 6.5V20" /></svg>
          地图
        </button>
      )}
      {kids.map((k) => (
        <button key={k.id} type="button" onClick={() => k.ok && onGo(k.id)} disabled={!k.ok} title={k.ok ? k.desc.slice(0, 60) : k.note}
          className={`${pill} ${k.ok
            ? (onCard ? "border-line bg-paper text-ink hover:border-jade" : "border-white/70 bg-white/85 text-ink hover:bg-white")
            : (onCard ? "cursor-not-allowed border-line bg-paper-2 text-ink-soft/60" : "cursor-not-allowed border-white/20 bg-black/40 text-white/55")}`}>
          {!k.ok && <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden><rect x="5" y="11" width="14" height="10" rx="2" /><path d="M8 11V7a4 4 0 0 1 8 0v4" /></svg>}
          {k.name}
          {k.ok && !k.visited && <span className="h-1.5 w-1.5 rounded-full bg-coral" aria-label="未去过" />}
        </button>
      ))}
    </div>
  );
  if (mode === "actions") {
    return (
      <>
        {actions}
        {mapOpen && innerMap && (
          <Modal title={path.map((p) => p.name).join(" / ")} onClose={() => setMapOpen(false)}>
            <SubMapView map={innerMap} kids={kids} onGo={(id) => { setMapOpen(false); onGo(id); }} />
          </Modal>
        )}
      </>
    );
  }
  if (mode === "trail") return trail;
  return (
    <div className={onCard ? "shrink-0 space-y-1.5" : "mx-3 mt-2 shrink-0 space-y-1.5"}>
      {trail}
      {actions}
      {mapOpen && innerMap && (
        <Modal title={path.map((p) => p.name).join(" / ")} onClose={() => setMapOpen(false)}>
          <SubMapView map={innerMap} kids={kids} onGo={(id) => { setMapOpen(false); onGo(id); }} />
        </Modal>
      )}
    </div>
  );
}

/* 功能注释：内部地图——子地点按作者点位叠在图上；可进入的点亮、上锁的置灰并提示原因；没标点的列在图下 */
function SubMapView({ map, kids, onGo }: { map: string; kids: ChildEntry[]; onGo: (id: string) => void }) {
  const rooms = getWorldRooms();
  const pos = (id: string) => {
    const r = rooms[id];
    return typeof r?.mapX === "number" && typeof r?.mapY === "number" ? { x: r.mapX, y: r.mapY } : null;
  };
  const unplaced = kids.filter((k) => !pos(k.id));
  return (
    <div className="space-y-2">
      <div className="relative w-full overflow-hidden rounded-xl">
        <img src={map} alt="地图" className="block h-auto w-full select-none" draggable={false} />
        {kids.map((k) => {
          const p = pos(k.id);
          if (!p) return null;
          return (
            <button key={k.id} type="button" disabled={!k.ok} onClick={() => k.ok && onGo(k.id)} title={k.ok ? k.desc.slice(0, 60) : k.note}
              className="group absolute flex -translate-x-1/2 -translate-y-1/2 items-center gap-1 disabled:cursor-not-allowed"
              style={{ left: `${p.x}%`, top: `${p.y}%` }}>
              <span className="glow-pin" data-tone={k.ok ? (k.visited ? "visited" : undefined) : "off"} />
              <span className={`whitespace-nowrap rounded-md px-1.5 py-px text-[11px] font-bold shadow ${k.ok ? "bg-white/90 text-ink group-hover:bg-white" : "bg-black/55 text-white/70"}`}>{k.name}</span>
            </button>
          );
        })}
      </div>
      {unplaced.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {unplaced.map((k) => (
            <button key={k.id} type="button" disabled={!k.ok} onClick={() => k.ok && onGo(k.id)} title={k.ok ? "" : k.note}
              className={`rounded-full border px-2.5 py-1 text-[12px] ${k.ok ? "border-line bg-paper text-ink hover:border-jade" : "cursor-not-allowed border-line text-ink-soft"}`}>
              {k.name}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

/**
 * 地点实景：
 * - 游戏模式（正式游玩）：矮横幅（约 16:10，限高），正文叠图底，少翻屏；
 * - 小说模式：场景图铺满，中间叠一张内容卡（地点/天气 + 外出 + 正文 + 输入），色与圆角只读皮肤变量；
 * - Studio 作者预览竖屏 fill：仍铺满，正文叠图（无内容卡），与正式小说排版区分。
 * 不改任何模拟结算。
 */
function LocationHero({ s, spots, activeKey, onOpenMap, onGo, fill, novelCard, bg: bgProp, name, prose, proseRef, onProseScroll, footer }: {
  onGo?: (id: string) => void; s: SimState; spots: Spot[]; activeKey: string | null; onOpenMap: () => void;
  fill?: boolean;
  /** 功能注释：小说模式内容卡（叠在场景图上） */
  novelCard?: boolean;
  bg?: string; name?: string;
  /** 功能注释：叠在背景图 / 内容卡里的 AI 正文 / 地点说明 */
  prose?: ReactNode;
  proseRef?: RefObject<HTMLDivElement | null>;
  onProseScroll?: React.UIEventHandler<HTMLDivElement>;
  /** 功能注释：小说内容卡底部输入区 */
  footer?: ReactNode;
}) {
  const { game, look: theme } = useGame();
  const room = s.room ?? getWorldStartRoom();
  const bg = bgProp || roomBgOf(room) || theme.sceneBg || undefined;
  const src = bg || roomImage(room) || undefined;
  const title = name || locOf(room)?.name || game?.world?.location;
  // 功能注释：天气在局内 world 上，不在 sim；内容卡顶栏左侧展示
  const weather = game?.world?.weather?.trim() || "";
  const mapBtn = (
    <button
      type="button"
      onClick={onOpenMap}
      data-tour="map"
      aria-label={`外出：打开${T("city")}舆图，选择要去的地方`}
      title="外出 · 打开舆图"
      className={novelCard
        ? "flex h-9 shrink-0 items-center gap-1.5 rounded-[var(--radius-ui-sm)] border border-line bg-paper px-3 text-[12.5px] font-bold text-ink shadow-[var(--shadow-ui)] transition hover:border-jade hover:text-jade active:scale-95"
        : "flex h-[52px] min-w-[52px] shrink-0 flex-col items-center justify-center gap-0.5 rounded-2xl border border-white/70 bg-jade px-2 text-[11.5px] font-bold leading-none text-paper-2 shadow-lg shadow-black/30 transition hover:brightness-110 active:scale-95 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"}
    >
      <svg width={novelCard ? 15 : 20} height={novelCard ? 15 : 20} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
        <path d="M9 4 3 6.5V20l6-2.5 6 2.5 6-2.5V4l-6 2.5L9 4z" />
        <path d="M9 4v13.5M15 6.5V20" />
      </svg>
      <span className="scene-story-font">外出</span>
    </button>
  );
  const bgLayer = (
    <>
      <div className="absolute inset-0 bg-gradient-to-b from-jade-deep/40 to-ink/30" aria-hidden />
      {src && (
        <img
          key={src}
          src={src}
          alt=""
          onError={(event) => { event.currentTarget.hidden = true; }}
          loading="lazy"
          className="scene-img absolute inset-0 h-full w-full object-cover object-center"
        />
      )}
      <div className="pointer-events-none absolute inset-0 scene-dim bg-gradient-to-t from-black/75 via-black/25 to-black/5" aria-hidden />
    </>
  );
  const spotLayer = !!spots.length && (
    <div data-tour="spots" className="pointer-events-none absolute inset-0 z-10 flex flex-wrap content-center items-center justify-center gap-x-4 gap-y-5 px-4 py-10">
      {spots.map((sp, i) => {
        const dy = [0, 6, -4, 8, -2, 5, -6][i % 7];
        return (
          <span key={sp.key} className="pointer-events-auto" style={{ transform: `translate(0, ${dy}px)` }}>
            <SceneSpot spot={sp} active={activeKey === sp.key} index={i} />
          </span>
        );
      })}
    </div>
  );
  // 功能注释：小说模式 → 场景铺满 + 内容卡；游戏 fill（作者预览）→ 正文仍直接叠图
  if (fill && novelCard) {
    // 功能注释：画面边框（含藤蔓）挂在阅读卡外圈；卡内 overflow 剪裁正文，外层留白让卷须探出
    const cardFrame = theme.gameFrame;
    const vinePad = cardFrame?.style === "vine" ? "px-3 pb-3 pt-4" : "px-4 pb-2 pt-3";
    return (
      <div data-scene-layout="fill" data-novel-card="1" className="relative h-full min-h-0 w-full overflow-hidden bg-ink/20">
        <div className="absolute inset-0 overflow-hidden">{bgLayer}</div>
        {/* 功能注释：阅读卡铺满场景区；顶边多留一点露出场景，底边留给下方输入坞 */}
        <div className={`absolute inset-0 z-[15] flex min-h-0 flex-col items-stretch gap-1 ${vinePad}`}>
          <div className="relative flex min-h-0 w-full flex-1 flex-col">
            <div
              data-circ="story"
              data-dstyle={theme.dialogStyle ?? "soft"}
              className="novel-read-card relative flex min-h-0 w-full flex-1 flex-col overflow-hidden rounded-[var(--radius-ui-lg)] border border-line text-ink shadow-[var(--shadow-ui-lift)] backdrop-blur-[2px]"
            >
              <div className="scene-story-font flex shrink-0 flex-col gap-1.5 border-b border-line/70 px-3 py-2.5">
                {/* 功能注释：子地点标签与外出同一行，塞进标题与外出之间的空位 */}
                <div className="flex items-center gap-2">
                  {/* 功能注释：地点/天气用同一 14px 图标列网格左对齐，文案起笔在同一竖线 */}
                  <div className="grid min-w-0 shrink grid-cols-[14px_minmax(0,1fr)] items-center gap-x-1.5 gap-y-0.5">
                    <IconPin width={14} height={14} className="shrink-0 text-jade" aria-hidden />
                    <p className="truncate text-[13.5px] font-bold text-ink">{title || "所在地"}</p>
                    {weather ? (
                      <>
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" className="shrink-0 text-gold" aria-hidden>
                          <circle cx="12" cy="12" r="4" />
                          <path d="M12 2v2.5M12 19.5V22M4.2 4.2l1.8 1.8M18 18l1.8 1.8M2 12h2.5M19.5 12H22M4.2 19.8l1.8-1.8M18 6l1.8-1.8" stroke="currentColor" strokeWidth="1.6" fill="none" strokeLinecap="round" />
                        </svg>
                        <p className="truncate text-[11.5px] text-ink-soft">{weather}</p>
                      </>
                    ) : null}
                  </div>
                  {onGo && (
                    <div className="flex min-w-0 flex-1 flex-wrap items-center justify-end gap-1.5">
                      <TreeNav s={s} onGo={onGo} tone="card" mode="actions" />
                    </div>
                  )}
                  {mapBtn}
                </div>
                {onGo && <TreeNav s={s} onGo={onGo} tone="card" mode="trail" />}
              </div>
              {prose != null && (
                <div
                  ref={proseRef}
                  onScroll={onProseScroll}
                  data-circ="scene-prose"
                  className="scene-prose-scroll min-h-0 flex-1 overflow-y-auto py-3 [scrollbar-width:thin]"
                >
                  <div className="scene-prose-inner space-y-2.5">{prose}</div>
                </div>
              )}
              {footer != null && (
                <div className="shrink-0 border-t border-line/70 px-2.5 py-2">{footer}</div>
              )}
            </div>
            {/* 功能注释：美化·画面边框围住阅读卡（藤蔓等款式沿卡边生长） */}
            {cardFrame && (
              <FrameOverlay
                f={{
                  ...cardFrame,
                  // 功能注释：藤蔓默认贴卡边（gap=0）；其它框略内缩
                  gap: cardFrame.style === "vine" ? (cardFrame.gap ?? 0) : (cardFrame.gap ?? 6),
                  radius: cardFrame.radius ?? 16,
                  width: cardFrame.style === "vine" ? (cardFrame.width ?? 2.5) : cardFrame.width,
                  cornerSize: cardFrame.style === "vine" ? (cardFrame.cornerSize ?? 56) : cardFrame.cornerSize,
                }}
              />
            )}
          </div>
        </div>
      </div>
    );
  }
  const layers = (
    <>
      {bgLayer}
      <div className="absolute right-3 top-3 z-20">{mapBtn}</div>
      {spotLayer}
      {prose != null && (
        <div
          ref={proseRef}
          onScroll={onProseScroll}
          data-tour="scene-prose"
          className={`absolute inset-x-0 bottom-0 z-[15] space-y-2.5 overflow-y-auto px-3.5 pt-10 text-white [scrollbar-width:thin] ${fill ? "max-h-[78%] pb-16" : "max-h-[68%] pb-3.5"}`}
        >
          {prose}
        </div>
      )}
    </>
  );
  // 功能注释：作者预览等 fill 铺满可视区；游戏模式仍用矮横幅卡片
  if (fill) {
    return (
      <div data-scene-layout="fill" className="relative h-full min-h-0 w-full overflow-hidden bg-ink/20">
        <div className="absolute inset-0 overflow-hidden">{layers}</div>
        {onGo && (
          <div className="absolute inset-x-0 bottom-0 z-[18]">
            <TreeNav s={s} onGo={onGo} />
          </div>
        )}
      </div>
    );
  }
  return (
    <div data-scene-layout="banner" className="relative mx-auto w-full max-w-md overflow-hidden rounded-2xl bg-ink/10">
      <div className="relative aspect-[16/10] max-h-[38vh] w-full overflow-hidden">
        {layers}
      </div>
      {onGo && <TreeNav s={s} onGo={onGo} />}
    </div>
  );
}

/* 世界 Tab：图形化房间制 MUD 主入口。
 * 星城舆图（战争迷雾）→ 点击节点看详情/确认前往 → 当前场景（在场人物·物品·行动）→ 故事线。 */
// 功能注释：无剧情选项时的行动灵感改由 lib/actionIdeas.buildActionIdeas 按当前地点 / 在场人物 / 主线生成，禁止写死他作品人名

export default function HomeTab({ viewedDay }: { viewedDay?: number } = {}) {
  const { game, busy, popup, look: theme, commitGame, patchGame, submit, directTurn, theaterTurn, simMove, simVisit, simEvent, simChooseArc, simConfirmDating, simPickup, simActivity, simBuy, simConfess, simIntimate, simWedding, simAskIntel, playSpotEvent, playEventNotice, meetNewcomer, setNpcAvatar } = useGame();
  const landscape = theme.orient === "landscape";
  const [input, setInput] = useState("");
  const [ideasOpen, setIdeasOpen] = useState(false);
  // 选择剧情选项后关闭面板，等待玩家主动打开下一组选项。
  const suppressIdeasAutoOpen = useRef(false);
  // 功能注释：魔法棒——推进 / 切换视角推进 / 完结 / 后日谈
  const [wandOpen, setWandOpen] = useState(false);
  const [povPick, setPovPick] = useState(false);
  const [theaterPick, setTheaterPick] = useState(false);
  const [theaterTopic, setTheaterTopic] = useState("");
  const [theaterFormat, setTheaterFormat] = useState<TheaterFormatId>("moments");
  const [theaterView, setTheaterView] = useState<string | null>(null); // 小剧场舞台：单场 id 或 "shelf" 合集
  const inputRef = useRef<HTMLInputElement>(null);
  const [custom, setCustom] = useState(false);
  // 选项面板展开时按 1~9 直接选择（输入框里打字时不拦截）
  const submitRef = useRef(submit);
  submitRef.current = submit;
  useEffect(() => {
    const opts = game?.options ?? [];
    if (!ideasOpen || busy || !opts.length) return;
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement | null;
      if (el && (el.tagName === "INPUT" || el.tagName === "TEXTAREA" || el.isContentEditable)) return;
      if (e.key === "Escape") { setIdeasOpen(false); return; }
      const n = Number(e.key);
      if (!Number.isInteger(n) || n < 1 || n > opts.length) return;
      e.preventDefault();
      setIdeasOpen(false);
      setInput("");
      void submitRef.current(opts[n - 1].value.trim());
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [ideasOpen, busy, game?.options]);
  const [openId, setOpenId] = useState<string | null>(null);
  const [todoOpen, setTodoOpen] = useState(false);
  const [todoDismissed, setTodoDismissed] = useState("");
  const [pending, setPending] = useState<string | null>(null);
  const [companion, setCompanion] = useState<string | null>(null);
  const [modeId, setModeId] = useState<string>(() => defaultTransport().id); // 玩家所选交通方式（默认值随模组）
  const [note, setNote] = useState<string>("");
  // 进入游戏 / 开新局 / 读档：先展示主角此刻所在地点（开局即设定的开局地点）的实景，舆图从地名条旁的「外出」按钮打开
  const [showMap, setShowMap] = useState(false);
  useEffect(() => { setShowMap(false); }, [game?.id]);
  const [carShopOpen, setCarShopOpen] = useState(false); // 星辉 4S 汽车城以弹窗呈现
  const { scrollRef, following, onScroll } = useStoryScroll(game?.id);
  useEffect(() => {
    const el = scrollRef.current;
    if (el && following.current) el.scrollTop = el.scrollHeight;
  }, [game?.id, game?.story.length, busy, scrollRef, following]);

  const s = game?.sim;
  const plan = useMemo(() => (s && pending ? travelPlan(s, pending) : null), [s, pending]);

  const [talkWith, setTalkWith] = useState<{ pid: string; name: string; role: string } | null>(null);
  const [toast, setToast] = useState("");
  const toastTimer = useRef(0);
  // 连续提示时重置计时，避免上一条的计时器把新提示提前关掉
  const flash = (t: string) => { setToast(t); window.clearTimeout(toastTimer.current); toastTimer.current = window.setTimeout(() => setToast(""), 3200); };

  // 新人物进入世界：npc 名单出现新面孔时弹出「进入世界」提示
  const seenNpc = useRef<Set<string> | null>(null);
  const [arrivals, setArrivals] = useState<{ id: string; name: string; identity: string }[]>([]);
  useEffect(() => {
    if (!game) return;
    if (!seenNpc.current) { seenNpc.current = new Set(game.npcs.map((n) => n.id)); return; }
    const fresh = game.npcs.filter((n) => !seenNpc.current!.has(n.id));
    if (!fresh.length) return;
    fresh.forEach((n) => seenNpc.current!.add(n.id));
    setArrivals((a) => [...a, ...fresh.map((n) => ({ id: n.id, name: n.name, identity: n.identity }))]);
  }, [game?.npcs.length]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!arrivals.length) return;
    const t = window.setTimeout(() => setArrivals((a) => a.slice(1)), 4200);
    return () => window.clearTimeout(t);
  }, [arrivals]);

  // 虚拟时间后台处理好友申请：每过一天，按好感决定同意 / 拒绝 / 继续搁置
  const lastDay = useRef(game?.sim.day);
  useEffect(() => {
    if (!game) return;
    const prev = lastDay.current;
    lastDay.current = game.sim.day;
    if (prev === undefined || game.sim.day <= prev || !(game.phone?.pending ?? []).length) return;
    let g = game;
    const msgs: string[] = [];
    const request = isAncientComm() ? "传讯请求" : "好友申请";
    for (const pid of game.phone!.pending!) {
      const r = (game.sim.rel?.[pid] ?? 0) / 100;
      const roll = Math.random();
      const nm = game.npcs.find((n) => n.id === pid)?.name ?? PERSON_BY_ID[pid]?.name ?? "对方";
      if (roll < 0.15 + r * 0.5) { g = wxResolve(g, pid, "agree"); msgs.push(`${nm} 接受了你的${request}`); }
      else if (roll > 0.9 - r * 0.2) { g = wxResolve(g, pid, "reject"); msgs.push(`${nm} 婉拒了你的${request}`); }
    }
    if (g !== game) { commitGame(g); flash(msgs.join("；")); }
  }, [game?.sim.day]); // eslint-disable-line react-hooks/exhaustive-deps

  // 新一轮选项可点时直接展开；场景页不再等逐句读完
  const optsReady = !!game && !busy && (game.options?.length ?? 0) > 0 && !custom;
  useEffect(() => {
    if (!optsReady) { suppressIdeasAutoOpen.current = false; return; }
    if (suppressIdeasAutoOpen.current) return;
    setIdeasOpen(true);
  }, [optsReady, game?.options]);
  if (!game || !s) return null;
  const room = s.room ?? getWorldStartRoom();
  const loc = locOf(room);
  // 玩家在地图编辑器里对本点位的覆写（名称/描述/背景图/自定义物件）
  const bgOverride = spotBackground(game, room);
  const nameOverride = spotName(game, room);
  // 地图同房；优先最近一回合 AI scene_cast.left，缺省再扫正文离场句
  const lastAi = [...(game.story ?? [])].reverse().find((t) => t.role === "ai" && !t.error);
  const hereNow = mobsHere(s, room, game.npcs).filter((p) => p.present);
  const leftIds = new Set<string>();
  if (lastAi?.scene_cast && Array.isArray(lastAi.scene_cast.left)) {
    for (const name of lastAi.scene_cast.left) {
      const hit = findNpc(game.npcs, undefined, name);
      if (hit) leftIds.add(hit.id);
    }
  } else if (lastAi) {
    for (const id of departedNpcIdsFromTurn(lastAi.segments, game.npcs, hereNow.map((p) => p.id))) leftIds.add(id);
  }
  const people = hereNow.filter((p) => !leftIds.has(p.id));
  const encounters = encountersHere(s, room, game.npcs); // 同处一地方可触发的条件邂逅
  // 内容池物件 + 玩家自定义物件，统一带上是否已入行囊
  const items = [
    ...itemsHere(s, room),
    ...customItemsOf(game, room).map((it) => ({ id: it.id, name: it.name, icon: it.icon ?? "", desc: it.desc, owned: (s.bag ?? []).includes(it.id), price: undefined as number | undefined, linksProjects: false })),
  ];
  const acts = [
    ...activitiesOfRoom(room),
    ...customActsOf(game, room).map((a) => {
      const lbl = attrLabelOf;
      const valOf = (k: string) => Number((s.stats as Record<string, number>)[k] ?? (s as unknown as Record<string, unknown>)[k] ?? s.cattrs?.[k] ?? 0) || 0;
      const pay = -(a.effects?.money ?? 0);
      const lack = Object.entries(a.require ?? {}).filter(([k, v]) => valOf(k) < v);
      const used = s.actUses?.[a.id];
      const usedN = used && used.week === s.week ? used.n : 0;
      const tags = [
        pay > 0 ? `${wallet.fmt(pay)}${!wallet.can(s, pay) ? "（钱不够）" : ""}` : "",
        ...Object.entries(a.effects ?? {}).filter(([k, v]) => k !== "money" && v).map(([k, v]) => `${lbl(k)}${v > 0 ? "+" : ""}${v}`),
        ...Object.entries(a.require ?? {}).map(([k, v]) => `${lack.some(([x]) => x === k) ? "未达成 " : ""}${lbl(k)}≥${v}`),
        a.perWeek ? `本周 ${usedN}/${a.perWeek}` : "",
        a.id.startsWith("good_") && (s.bag ?? []).includes(a.id) ? "已在行囊" : "",
      ].filter(Boolean);
      const base = a.hint || (a.id.startsWith("good_") ? "" : a.prompt) || `在此地进行「${a.label}」`;
      return {
      id: a.id,
      name: a.label,
      icon: a.id.startsWith("good_") ? "¥" : "",
      desc: [base, tags.join(" · ")].filter(Boolean).join(" ｜ "),
      msg: `你进行了「${a.label}」${a.hint ? `（${a.hint}）` : ""}。`,
      requiresItem: undefined as string | undefined,
      };
    }),
  ];
  // 玩家在此点位自建的剧情事件（一次性事件触发后隐去；已收进剧情志的按 srcId 判定）
  const spotEvents = spotEventsOf(game, room, firedOf(game, "spot"));
  // 当前被点选的人物（点石牌弹出行动条：交谈/洽谈/打听/端详）
  // 前缀须覆盖行动条里所有子面板（含资料 bio / 接洽通告 gigs / 档案 dossier / 情感线 arc），否则点开即被当成关闭
  const activePid = openId && /^(menu|bio|intel|parley|gigs|dossier|wedding|arc):/.test(openId) ? openId.slice(openId.indexOf(":") + 1) : null;
  /* 在场人物：在剧情下方展示头像和当前称呼。 */
  /* 功能注释：名标跟设置·剧情字体（--font-serif），与正文/地点条同一套，避免竖屏 app-root 回落成平台 --font-ui */
  const peopleUnderStory = people.length > 0 ? (
    <div className="scene-story-font mt-2.5 flex gap-2 overflow-x-auto [scrollbar-width:none]" aria-label="在场人物">
      {people.map((p) => {
        const active = activePid === p.id;
        const met = (s.metPeople ?? []).includes(p.id);
        const npc = game.npcs.find((n) => n.id === p.id);
        return (
          <PersonCard
            key={`p:${p.id}`}
            name={p.name}
            known={met}
            named={!!npc}
            encounterLabel={npc?.encounterLabel}
            avatar={shownAvatar({ id: p.id, name: p.name, avatar: npc?.avatar, avatarVariant: npc?.avatarVariant, age: npc?.age, gender: npc?.persona?.gender }, { peers: game.npcs })}
            firstMeet={!met && introState(game, p.id) === "pending"}
            active={active}
            onClick={() => {
              if (active) { setOpenId(null); return; }
              // 功能注释：点开初遇在场人物即结识，不必再点一次「结识」
              if (!met && introState(game, p.id) === "pending") {
                patchGame((g) => meetPerson(g, p.id));
              }
              setOpenId(`menu:${p.id}`);
            }}
          />
        );
      })}
    </div>
  ) : null;

  // 场景点位：探索 + 居家活动 + 物件，铺在实景照片上作可点标记
  // 「踩点」只在该地定义了专属行动时出现；没有定义的地点点进去只会得到空结果，故不显示
  const exploreLabel = loc?.action?.split(/[：:]/)[0]?.trim();
  const spots = [
    ...(exploreLabel ? [{
      key: "explore",
      label: exploreLabel,
      glyph: "",
      tone: "explore" as const,
      onClick: () => { if (!busy) setNote(simVisit(room)); },
    }] : []),
    // 本周日程不再作为场景点位出现：由底栏「推进」唤出；舆图改由地名条旁的「外出」按钮打开，也不再占场景点位
    // 特殊事件：触发后进支线等玩家选择；在发生地列出，点开才演绎
    ...(game.eventNotices ?? []).filter((n) => n.status === "open" && (n.room === room || !n.room)).map((n) => ({
      key: `notice:${n.id}`,
      label: `! ${n.name}`,
      glyph: "",
      tone: "event" as const,
      onClick: () => { if (!busy) playEventNotice(n.id); },
    })),
    // 剧情事件：点击进入支线（入口扣体力，支线内行动免体力），结束后落入剧情志
    ...spotEvents.map((ev) => ({
      key: `evt:${ev.id}`,
      label: ev.title,
      glyph: "",
      tone: "event" as const,
      onClick: () => { if (!busy) playSpotEvent(ev.id); },
    })),
    ...acts.map((a) => ({
      key: `act:${a.id}`,
      label: a.name,
      glyph: "",
      tone: "act" as const,
      locked: !!a.requiresItem && !(s.bag ?? []).includes(a.requiresItem),
      onClick: () => setOpenId(openId === `act:${a.id}` ? null : `act:${a.id}`),
    })),
    // 已收进行囊的物件不再在场景里列出（拿走即消失）；可购的标价商品不受影响
    ...items
      .filter((it) => !(it.owned && it.price == null))
      .map((it) => ({
        key: `item:${it.id}`,
        label: it.name,
        glyph: "",
        tone: "item" as const,
        owned: it.owned,
        onClick: () => setOpenId(openId === `item:${it.id}` ? null : `item:${it.id}`),
      })),
  ];

  // 功能注释：正文固定在场景图下累积留屏，不再进可消失对话框；底部只留输入与行动选项。
  // 功能注释：换场景即翻篇——正文区只显示到达当前地点之后的剧情（记录完整保留，剧情志 / AI 上下文不受影响）
  const sceneStory = turnsInCurrentScene(game.story, room);
  const hasOpts = !busy && (game.options?.length ?? 0) > 0 && !custom;
  // 功能注释：无剧情选项时的行动灵感，按当前地点 / 在场人物 / 主线生成（3.6.1）
  const ideaTexts = buildActionIdeas({
    locationName: nameOverride ?? loc?.name,
    presentNames: people.map((p) => p.name),
    mainQuestLabel: homeMainQuest(s, getWorldStorylines(), dayDateLabel(s.day ?? 0), getWorldEventDates())?.stepName,
  });
  // 功能注释：进行中事件 → 提示回复里对应项标色（3.6）；无事件时集合为空，不乱标
  const shownOpts = (game.options ?? []).slice(0, 3);
  const activeEventHints = (s.eventsActive ?? [])
    .map((id) => (game.fixedEvents ?? []).find((e) => e.id === id))
    .map((e) => (e ? { name: e.name, keywords: e.keywords } : { name: "", keywords: [] as string[] }));
  const eventIdx = hasOpts ? eventOptionIndexes(shownOpts, activeEventHints) : new Set<number>();

  const send = (text: string) => {
    if (!text.trim() || busy) return;
    setInput("");
    setCustom(false);
    void submit(text.trim());
  };
  // 地点树内逐层进出：免路费、免行动点，不弹出行面板；去不了时就地提示原因
  const goLocal = (id: string) => {
    if (busy || !s) return;
    const p = travelPlan(s, id);
    if (!p.reachable) { flash(p.reason ?? "去不了那里。"); return; }
    simMove(id);
    setOpenId(null);
  };
  const confirmMove = () => {
    if (!pending || busy || !plan) return;
    const myCar = feature("cars") ? carById(s?.activeCar) : undefined; // 座驾包关闭：已有车辆也不能开
    const picked = TRANSPORT.find((m) => m.id === modeId) ?? TRANSPORT[0];
    const mode = picked.ownCar && !myCar ? defaultTransport() : picked;
    const t = fareFor(plan, mode);
    simMove(pending, companion ?? undefined, { fee: t.fee, minutes: t.minutes, modeLabel: mode.label, ownCar: !!mode.ownCar }); // 抵达叙事已落入下方对话框
    setPending(null);
    setCompanion(null);
    setOpenId(null);
    setNote("");
    setShowMap(false); // 抵达新地点后收起舆图，直接看新场景实景
  };
  // 可邀同行者：此刻与你同处一地、已结识、关系≥20 的在场人物
  const companions = people.filter((p) => (s.metPeople ?? []).includes(p.id) && (s.rel?.[p.id] ?? 0) >= 20);
  // 线下【对话】：同处一地才可发起；离开此地由面板自行强制结束


  const daysLeft = game.timeLimit ? Math.max(0, limitDays(game.timeLimit, game.startDate || startDateLabel()) - s.day) : null;
  const TONE = { coral: "var(--coral)", gold: "var(--gold)", jade: "var(--jade)" };
  // 功能注释：小说模式 → 场景铺满 + 内容卡；游戏模式正式游玩仍用矮横幅。
  // Studio 作者预览：场景资源已统一 9:16，预览时也铺满，避免未改游玩模式时刷新仍见中间矮卡。
  const playPrefs = playPrefsOf(game);
  const isNovel = playPrefs.mode === "novel";
  const novelFill =
    isNovel ||
    (isAuthorPreview() && (playPrefs.orient ?? "portrait") !== "landscape");

  // 功能注释：行动输入区；小说/游戏都挂在场景下方，贴着底栏一起，不进内容卡
  const actionInput = (
        <div className="relative pt-0.5">
          {ideasOpen && (
            <div id="action-ideas" className="mb-2 animate-pop">
              <p className="mb-2 flex items-center justify-between px-0.5 text-[10.5px] font-semibold tracking-[0.18em] text-jade-deep/70">
                <span className="flex items-center gap-1.5">
                  <IconSparkle width={11} height={11} />
                  {hasOpts ? "剧情选项" : "行动灵感"}
                  <span className="font-normal tracking-normal text-ink-soft/55">{hasOpts ? "点选或按数字键" : "点一下填入"}</span>
                </span>
                <button type="button" onClick={() => setIdeasOpen(false)} aria-label="收起选项" className="flex h-6 w-6 items-center justify-center rounded-[var(--radius-ui-sm)] text-ink-soft/60 transition hover:bg-coral/10 hover:text-coral">
                  <svg width="10" height="10" viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden><path d="M2 2l8 8M10 2l-8 8" /></svg>
                </button>
              </p>
              <div className="grid max-h-[36vh] gap-1.5 overflow-y-auto">
                {(hasOpts ? shownOpts : ideaTexts.map((t) => ({ label: t, value: t }))).map((o, i) => (
                  <button
                    key={i}
                    type="button"
                    data-event-option={eventIdx.has(i) ? "1" : undefined}
                    onClick={() => { setIdeasOpen(false); if (hasOpts) suppressIdeasAutoOpen.current = true; if (hasOpts) send(o.value); else { setInput(o.value); inputRef.current?.focus(); } }}
                    className={`option-btn group flex items-center gap-2.5 rounded-[var(--radius-ui)] border py-2 pl-2 pr-3 text-left text-[13px] leading-snug text-ink shadow-[0_1px_2px_rgba(0,0,0,0.03)] transition-all duration-200 active:scale-[0.99] ${
                      eventIdx.has(i)
                        ? "option-btn-event border-coral/60 bg-coral/10 hover:border-coral hover:bg-coral/15"
                        : "border-jade/12 bg-paper/70 hover:border-jade/35 hover:bg-paper"
                    }`}
                  >
                    <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-[var(--radius-ui-sm)] bg-jade/10 text-[11px] tabular-nums text-jade transition group-hover:bg-jade group-hover:text-paper">
                      {/* 功能注释：序号也跟游戏字体，避免 option 正文宋体、数字黑体两套字；字重与选项正文统一 */}
                      {hasOpts ? <kbd>{i + 1}</kbd> : <IconSparkle width={11} height={11} />}
                    </span>
                    <span className={`min-w-0 flex-1 font-normal leading-snug${hasOpts ? " text-[0.875em]" : ""}`}>{o.label}</span>
                    {eventIdx.has(i) && <span className="shrink-0 rounded-full bg-coral px-1.5 py-px text-[10px] font-bold leading-snug text-white">事件</span>}
                    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" className="shrink-0 -translate-x-1 text-jade opacity-0 transition-all duration-200 group-hover:translate-x-0 group-hover:opacity-100" aria-hidden>
                      <path d="m9 18 6-6-6-6" />
                    </svg>
                  </button>
                ))}
              </div>
            </div>
          )}
          {wandOpen && (
            <div id="action-wand" className="mb-2 animate-pop overflow-hidden rounded-[var(--radius-ui-lg)] border border-coral/25 bg-paper/90 p-2.5 shadow-[var(--shadow-ui-lift)] backdrop-blur-md"
              style={{ backgroundImage: "radial-gradient(110% 80% at 0% 0%, color-mix(in srgb, var(--coral) 12%, transparent), transparent 60%), radial-gradient(90% 70% at 100% 100%, color-mix(in srgb, var(--jade) 10%, transparent), transparent 60%)" }}>
              <div className="mb-2 flex items-center justify-between px-1">
                <span className="flex items-center gap-1.5 text-[11px] font-bold tracking-[0.2em] text-coral">
                  <IconWand width={12} height={12} aria-hidden /> 魔法棒
                </span>
                {(game.theaters?.length ?? 0) > 0 && (
                  <button type="button" onClick={() => { setWandOpen(false); setTheaterView("shelf"); }} className="text-[11px] font-semibold text-ink-soft transition hover:text-coral">
                    <span className="inline-flex items-center gap-0.5">小剧场合集 · {game.theaters!.length}<IconChevronRight width={12} height={12} aria-hidden /></span>
                  </button>
                )}
              </div>
              <div className="grid grid-cols-4 gap-1.5">
                {([
                  { k: "advance", label: "推进", sub: "让剧情走一段", Icon: IconForward },
                  { k: "pov", label: "换视角", sub: "从 TA 眼中看", Icon: IconEye },
                  { k: "after", label: "后日谈", sub: "之后的日子", Icon: IconHourglass },
                  { k: "theater", label: "小剧场", sub: "番外短剧", Icon: IconDrama },
                ] as const).map((b) => {
                  const off = busy || (b.k === "pov" && people.length === 0);
                  const on = (b.k === "pov" && povPick) || (b.k === "theater" && theaterPick);
                  return (
                    <button
                      key={b.k}
                      type="button"
                      disabled={off}
                      aria-pressed={b.k === "pov" || b.k === "theater" ? on : undefined}
                      title={b.k === "pov" && people.length === 0 ? "此地没有其他人物，无法切换视角" : b.sub}
                      onClick={() => {
                        if (b.k === "pov") { setPovPick((v) => !v); setTheaterPick(false); return; }
                        if (b.k === "theater") { setTheaterPick((v) => !v); setPovPick(false); return; }
                        setWandOpen(false); setPovPick(false); directTurn(b.k);
                      }}
                      className={`group flex min-w-0 flex-col items-center gap-1 rounded-[var(--radius-ui)] border px-1 py-2 text-center transition active:scale-95 disabled:cursor-not-allowed disabled:opacity-40 ${
                        on ? "border-coral bg-coral/12" : "border-transparent hover:border-coral/30 hover:bg-coral/[0.06]"
                      }`}
                    >
                      <span className={`grid h-9 w-9 place-items-center rounded-full transition ${
                        on ? "bg-coral text-white shadow-[0_6px_14px_-6px_var(--coral)]" : "bg-gradient-to-br from-coral/18 to-jade/15 text-coral group-hover:from-coral/28"
                      }`}>
                        <b.Icon width={17} height={17} aria-hidden />
                      </span>
                      <span className="text-[12px] font-bold leading-tight text-ink">{b.label}</span>
                      <span className="w-full truncate text-[9.5px] leading-tight text-ink-soft/80">{b.sub}</span>
                    </button>
                  );
                })}
              </div>
              {theaterPick && (
                <div className="mt-2.5 space-y-2">
                  {/* 功能注释：小剧场形式——朋友圈 / 群聊 / 论坛帖 / 日记 / 直播间 / 搜索记录 / 备忘录 / 纯文字番外 */}
                  <div className="grid grid-cols-4 gap-1.5" role="radiogroup" aria-label="小剧场形式">
                    {THEATER_FORMATS.map((f) => {
                      const on = theaterFormat === f.id;
                      const FIcon = THEATER_ICON[f.id];
                      return (
                        <button key={f.id} type="button" role="radio" aria-checked={on} onClick={() => setTheaterFormat(f.id)} title={f.hint}
                          className={`flex min-w-0 items-center gap-1.5 rounded-full border px-2 py-1.5 text-[11.5px] font-semibold transition active:scale-95 ${on ? "border-coral bg-coral text-white shadow-[0_4px_12px_-6px_var(--coral)]" : "border-line bg-paper text-ink hover:border-coral/50"}`}>
                          <FIcon width={13} height={13} className="shrink-0" aria-hidden />
                          <span className="truncate">{f.label}</span>
                        </button>
                      );
                    })}
                  </div>
                  <form
                    className="flex items-center gap-1.5 rounded-full border border-coral/30 bg-paper p-1 pl-3"
                    onSubmit={async (e) => {
                      e.preventDefault();
                      if (busy) return;
                      setWandOpen(false); setTheaterPick(false);
                      const id = await theaterTurn(theaterTopic, theaterFormat);
                      setTheaterTopic("");
                      if (id) setTheaterView(id);
                    }}
                  >
                    <IconDrama width={14} height={14} className="shrink-0 text-coral" aria-hidden />
                    <input
                      value={theaterTopic}
                      onChange={(e) => setTheaterTopic(e.target.value)}
                      maxLength={80}
                      placeholder={`可选主题 · ${THEATER_FORMATS.find((f) => f.id === theaterFormat)?.hint ?? ""}`}
                      aria-label="小剧场主题"
                      className="min-w-0 flex-1 bg-transparent py-1 text-[12.5px] text-ink outline-none placeholder:text-ink-soft/60"
                    />
                    <button type="submit" disabled={busy} className="shrink-0 rounded-full bg-coral px-3.5 py-1.5 text-[12.5px] font-bold text-white transition hover:brightness-110 disabled:opacity-40">开演</button>
                  </form>
                </div>
              )}
              {povPick && people.length > 0 && (
                <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
                  <span className="text-[11px] text-ink-soft">从谁的视角：</span>
                  {people.map((p) => {
                    const av = game.npcs.find((n) => n.id === p.id)?.avatar;
                    return (
                      <button key={p.id} type="button" disabled={busy}
                        onClick={() => { setWandOpen(false); setPovPick(false); directTurn("pov", p.name); }}
                        className="flex items-center gap-1.5 rounded-full border border-line bg-paper py-0.5 pl-0.5 pr-2.5 text-[12px] font-semibold text-ink transition hover:border-coral hover:text-coral disabled:opacity-40">
                        {av ? <img src={av} alt="" className="h-6 w-6 rounded-full object-cover" /> : <span className="grid h-6 w-6 place-items-center rounded-full bg-coral/15 text-[11px] text-coral">{p.name.slice(0, 1)}</span>}
                        {p.name}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          )}
          {theaterView && (
            <TheaterStage
              key={theaterView}
              openId={theaterView}
              onClose={() => setTheaterView(null)}
              onEncore={async (topic, format) => { setTheaterView(null); const id = await theaterTurn(topic, format); if (id) setTheaterView(id); }}
            />
          )}
          <div className="action-capsule flex items-center gap-1.5 rounded-[12px] border border-line/80 bg-paper px-1.5 py-1.5 transition-all duration-300">
            <div className="flex flex-1 items-center gap-1.5 pl-0.5">
              <div className="relative shrink-0">
                <button
                  type="button"
                  onClick={() => setIdeasOpen((v) => !v)}
                  aria-label={hasOpts ? `展开剧情选项（${Math.min(game.options?.length ?? 0, 3)} 个）` : "灵感提示"}
                  aria-expanded={ideasOpen}
                  aria-controls="action-ideas"
                  className={`flex h-8 items-center justify-center gap-1 rounded-[8px] transition ${
                    ideasOpen
                      ? "bg-jade/15 px-2.5 text-jade-deep ring-1 ring-jade/30"
                      : hasOpts
                        ? "bg-coral/12 px-2.5 text-coral hover:bg-coral/18 ring-1 ring-coral/25"
                        : "w-8 bg-jade/[0.08] text-jade/85 hover:bg-jade/15"
                  }`}
                >
                  <DiyIcon slot="input.pen" size={15}>
                    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                      <path d="M20.24 12.24a6 6 0 0 0-8.49-8.49L3 12.5V21h8.5z" />
                      <line x1="16" y1="8" x2="2" y2="22" />
                      <line x1="17.5" y1="15" x2="9" y2="15" />
                    </svg>
                  </DiyIcon>
                  {hasOpts && (
                    <span className="flex h-4 min-w-4 items-center justify-center rounded-[5px] bg-coral px-1 text-[10px] font-bold leading-none text-white shadow-xs">
                      {Math.min(game.options?.length ?? 0, 3)}
                    </span>
                  )}
                </button>
              </div>
              <button
                type="button"
                onClick={() => { setWandOpen((v) => !v); setPovPick(false); setTheaterPick(false); setIdeasOpen(false); }}
                aria-label="魔法棒：推进 / 切换视角 / 完结 / 后日谈 / 小剧场"
                aria-expanded={wandOpen}
                aria-controls="action-wand"
                className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-[8px] transition ${wandOpen ? "bg-coral/15 text-coral ring-1 ring-coral/30" : "bg-coral/[0.08] text-coral/85 hover:bg-coral/15"}`}
              >
                <IconWand width={15} height={15} />
              </button>
              <input
                type="text"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.nativeEvent.isComposing) { e.preventDefault(); send(input); }
                  else if (e.key === "Escape" && ideasOpen) setIdeasOpen(false);
                }}
                ref={inputRef}
                placeholder="写下你的行动，或说一句台词……"
                disabled={busy}
                className="story-input w-full bg-transparent text-[13px] text-ink placeholder:text-ink-soft/55 outline-none"
              />
            </div>
            <button
              onClick={() => send(input)}
              disabled={busy || !input.trim()}
              aria-label="发送"
              className="send-btn diy-btn flex h-8 w-8 shrink-0 items-center justify-center rounded-[8px] bg-jade text-paper-2 transition-all hover:brightness-110 active:scale-[0.94] disabled:bg-jade/12 disabled:text-jade/40 disabled:shadow-none"
            >
              <DiyIcon slot="input.send" size={15}>
                <svg width="15" height="15" viewBox="0 0 24 24" fill="currentColor">
                  <path d="M2.01 21L23 12 2.01 3 2 10l15 2-15 1z" />
                </svg>
              </DiyIcon>
            </button>
          </div>
        </div>
  );

  return (
    <div className="flex h-full flex-col" data-novel-play={isNovel ? "1" : undefined}>
      {/* 上半：场景 + 星城舆图（占据剩余空间，独立滚动） */}
      {/* 看场景时上半只占内容高度，余下空间留给对话框；看地图时地图占满 */}
      {/* 功能注释：开地图时顶贴顶栏、底贴导航，去掉内边距与圆角留白（不要留空 / 紧凑一些） */}
      <div className={`story-scene-scroll flex min-h-0 flex-1 flex-col ${novelFill && !showMap ? "overflow-hidden" : showMap ? "overflow-hidden" : "overflow-y-auto"}`}>
        <div className={novelFill && !showMap
          ? "relative flex min-h-0 w-full flex-1 flex-col"
          : showMap
            ? `mx-auto flex h-full min-h-0 w-full flex-1 flex-col ${landscape ? "max-w-5xl" : ""}`
            : `mx-auto flex w-full min-h-0 flex-1 flex-col space-y-5 ${landscape ? "max-w-none px-3 py-3" : "max-w-2xl px-4 py-3"}`}>
          {/* ═══ 当前场景（纯文字 MUD 控制台，直接铺在纸面上） ═══ */}
          <section className="relative flex min-h-0 flex-1 flex-col">
            {/* 待办：悬而未决的事件线（违约追责 / 危机 / 通告截止 / 透支 / 孕期），保证每条线都有可见的后续；情感线由玩家自己去推进，不在这里催 */}
            {/* 状态栏下：创作者当前主线；作者预览已挪到顶栏，这里不再重复 */}
            {/* 功能注释：小说铺满时主线/待办浮在场景图上方，避免挤出上下留白 */}
            <div className={novelFill && !showMap ? "pointer-events-none absolute inset-x-0 top-0 z-30 px-3 pt-2" : undefined}>
            {/* 功能注释：小说模式主线已进顶栏可展开行，这里不再重复 */}
            {!showMap && !isNovel && !isAuthorPreview() && (() => {
              const q = homeMainQuest(s, getWorldStorylines(), dayDateLabel(s.day ?? 0), getWorldEventDates());
              if (!q) return null;
              // 功能注释：开局几天内把主线卡展成「眼下要做」，避免只剩一行标题、玩家仍不知道点哪里
              const early = (s.day ?? 0) <= 2 && (q.done ?? 0) === 0;
              return (
                <button
                  type="button"
                  onClick={() => window.dispatchEvent(new CustomEvent("star:navtab", { detail: "quest" }))}
                  className={`mb-2 w-full rounded-xl border border-line/70 bg-paper/90 px-3 py-2 text-left shadow-sm transition hover:border-coral/40 ${novelFill ? "pointer-events-auto" : ""} ${early ? "border-coral/35 bg-gradient-to-br from-coral/[0.07] to-paper/95" : ""}`}
                >
                  <div className="flex items-center gap-2">
                    <span className="shrink-0 rounded-full bg-coral px-2 py-0.5 text-[10px] font-black tracking-[0.14em] text-white">{early ? "眼下" : "主线"}</span>
                    <span className="min-w-0 flex-1 truncate text-[13px] font-semibold text-ink">{q.stepName}</span>
                    <span aria-hidden className="shrink-0 text-[12px] text-ink-soft">›</span>
                  </div>
                  {early && (q.stepDesc || q.lineName) ? (
                    <p className="mt-1 line-clamp-2 pl-[2.6rem] text-[11.5px] leading-relaxed text-ink-soft">
                      {q.stepDesc || `推进「${q.lineName}」`}
                      {q.waitLabel ? ` · ${q.waitLabel}` : ""}
                    </p>
                  ) : null}
                </button>
              );
            })()}
            {!showMap && (() => {
              const todos = pendingTodos(s);
              const sig = todos.map((t) => t.id).join("|");
              if (!todos.length || todoDismissed === sig) return null; // 关闭后，出现新事项才再次提示
              const C = { danger: "var(--danger, #c0392b)", gold: "var(--gold)", jade: "var(--jade)" };
              const urgent = todos.some((t) => t.tone === "danger");
              return (
                <div className={`mb-2 flex flex-col items-start ${novelFill ? "pointer-events-auto" : ""}`}>
                  <div className="flex items-center gap-1 rounded-full border border-white/40 bg-paper/70 py-1 pl-3 pr-1 shadow-[0_4px_16px_-6px_rgba(0,0,0,0.25)] backdrop-blur-md">
                    <button onClick={() => setTodoOpen((v) => !v)} className="flex items-center gap-2 text-[11px] font-bold tracking-[0.16em] text-ink" aria-expanded={todoOpen}>
                      <span className={`inline-block h-2 w-2 rounded-full ${urgent ? "animate-pulse" : ""}`} style={{ background: C[urgent ? "danger" : todos[0].tone] }} />
                      <span>待办 · {todos.length}</span>
                      <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" className={`transition-transform ${todoOpen ? "rotate-180" : ""}`}><path d="m6 9 6 6 6-6" /></svg>
                    </button>
                    <button onClick={() => { setTodoDismissed(sig); setTodoOpen(false); }} aria-label="关闭待办" className="grid h-6 w-6 place-items-center rounded-full text-ink-soft transition hover:bg-ink/10 hover:text-ink">
                      <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3"><path d="M18 6 6 18M6 6l12 12" /></svg>
                    </button>
                  </div>
                  {todoOpen && (
                    <ul className="mt-2 w-full space-y-1 rounded-2xl border border-white/40 bg-paper/80 p-2 shadow-[0_8px_24px_-10px_rgba(0,0,0,0.3)] backdrop-blur-md">
                      {todos.map((t) => (
                        <li key={t.id} className="flex items-start gap-2 rounded-xl px-2 py-1.5 text-[12px] leading-snug text-ink/90" style={{ background: `color-mix(in srgb, ${C[t.tone]} 8%, transparent)` }}>
                          <span className="mt-[5px] inline-block h-1.5 w-1.5 shrink-0 rounded-full" style={{ background: C[t.tone] }} />
                          <span>{t.text}</span>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              );
            })()}
            </div>
            <div className={novelFill && !showMap ? "relative min-h-0 flex-1" : landscape && !showMap ? "flex min-h-0 flex-1 flex-col" : showMap ? "flex min-h-0 flex-1 flex-col" : "flex min-h-0 flex-col"}>
              {showMap ? (
                <div data-tour="map" className="relative flex min-h-0 w-full flex-1 flex-col overflow-hidden">
                  <div className="pointer-events-none absolute inset-x-3 top-2 z-30 flex items-center justify-between gap-2">
                      <button
                        type="button"
                        aria-label="返回此地"
                        onClick={() => setShowMap(false)}
                        className="pointer-events-auto flex min-h-10 shrink-0 items-center gap-1.5 rounded-full bg-gradient-to-br from-[var(--jade)] to-[var(--jade-deep)] px-4 text-[13.5px] font-bold text-paper-2 shadow-[0_8px_18px_-10px_color-mix(in_srgb,var(--jade)_70%,transparent)] transition hover:brightness-110 active:scale-95 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-jade"
                      >
                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                          <path d="m15 18-6-6 6-6" />
                        </svg>
                        <span>返回</span>
                      </button>
                      {homeRoomOf(game) !== room && (
                        <button type="button" disabled={busy} onClick={() => setPending(homeRoomOf(game))}
                          className="pointer-events-auto ml-auto flex min-h-10 shrink-0 items-center rounded-full border border-coral/40 bg-paper px-3 text-[13px] font-bold text-coral transition hover:bg-coral/10 active:scale-95 disabled:opacity-50">
                          回家
                        </button>
                      )}
                  </div>
                  <CityMap s={s} wide={landscape} onPick={(id) => (id === room ? setShowMap(false) : setPending(id))} />
                </div>
              ) : (
                <>
                  {/* 功能注释：小说模式 = 场景铺满 + 内容卡；游戏模式矮横幅 + 正文叠图 */}
                  <div className={novelFill ? "absolute inset-0" : "-mx-4 w-[calc(100%+2rem)]"}>
                    <LocationHero
                      s={s}
                      spots={isNovel ? [] : spots}
                      activeKey={openId}
                      onOpenMap={() => setShowMap(true)}
                      onGo={goLocal}
                      fill={novelFill}
                      novelCard={isNovel}
                      bg={bgOverride}
                      name={nameOverride}
                      proseRef={scrollRef}
                      onProseScroll={onScroll}
                      prose={
                        <>
                          {(() => {
                            // 功能注释：本场景回合按出现序；连续相同错误只留最后一张，避免叠三张「织梦豆不足」
                            const sceneTurns = game.story.filter((t) => sceneStory.some((row) => row.id === t.id));
                            return sceneTurns.map((t, i) => {
                              if (t.role === "player") {
                                return (
                                  <div key={t.id} className="flex justify-end">
                                    <div className="dlg-bubble-me max-w-[85%] rounded-[var(--radius-ui)] rounded-tr-sm bg-gradient-to-r from-[var(--jade)] to-[var(--coral)] px-3.5 py-2 text-[13.5px] text-white shadow-sm">
                                      {t.segments.map((seg) => (seg.kind === "narration" ? seg.text : "")).join("")}
                                    </div>
                                  </div>
                                );
                              }
                              if (t.error) {
                                if (sameTurnError(t.error, sceneTurns[i + 1]?.error)) return null;
                                // 功能注释：解析失败也走普通提示条，不再居中留白大卡
                                return <ErrorBanner key={t.id} error={t.error} />;
                              }
                              return (
                                <div key={t.id} className={isNovel
                                  ? "story-prose whitespace-pre-line leading-[1.8] tracking-[0.02em] text-[color:var(--story-ink)]"
                                  : "story-prose story-narration-panel whitespace-pre-line rounded-xl px-3 py-2 leading-[1.85] tracking-[0.015em]"}>
                                  {/* 功能注释：小说内容卡=普通段落+皮肤气泡；游戏模式叠图旁白用可调浅色底+黑字 */}
                                  <Segments segments={t.segments} npcs={game.npcs} playerAvatar={game.player.avatar} playerName={game.player.name} overlay={!isNovel} plain={isNovel} />
                                  {/* 功能注释：小说内容卡不展示「心事」块，避免打断正文；游戏模式仍保留 */}
                                  {!isNovel && <Thoughts thoughts={t.thoughts} npcs={game.npcs} />}
                                  {/* 功能注释：主线回合也展示物品 / 人物 / 属性变动解析条 */}
                                  <ChangeChips changes={t.changes} />
                                  <TurnActions turnId={t.id} latest={t.id === [...game.story].reverse().find((x) => x.role === "ai" && !x.error)?.id} />
                                </div>
                              );
                            });
                          })()}
                          {busy && !popup?.streaming && <LiveNarration scrollRef={scrollRef} following={following} overlay={!isNovel} plain={isNovel} />}
                          {/* 功能注释：初遇并入「在场」一条；点头像即结识并打开互动，不必再点「结识」 */}
                          {peopleUnderStory}
                        </>
                      }
                    />
                  </div>
                </>
              )}
            </div>

            {/* 居家活动 / 物件的详情与操作已改到下半部分「对话框」里展开（见下方场景点位卡片） */}

            {/* 功能注释：小说铺满时不在图下再占一行，避免破坏全屏背景 */}
            {!novelFill && room === carShopId() && feature("cars") && (
              <div className="mt-3 rounded-sm border border-dashed border-gold/50 bg-gold/[0.04] p-3">
                <p className="mb-1 text-[11px] font-bold tracking-widest text-gold/80">{locOf(room)?.name}</p>
                <p className="mb-2.5 text-[12px] text-ink-soft">这里可以购买属于自己的交通工具。要不要进去挑一挑？</p>
                <button
                  onClick={() => setCarShopOpen(true)}
                  className="rounded-sm border border-solid border-gold bg-gold/10 px-3 py-1.5 text-[12px] font-semibold text-gold transition hover:bg-gold/20"
                >
                  进店选购 →
                </button>
              </div>
            )}
            {carShopOpen && room === carShopId() && feature("cars") && <Dealership s={s} onClose={() => setCarShopOpen(false)} />}

            {/* 功能注释：作者预览不展示「主线剩 N 天」；孕期/子女仍可提示；小说铺满时不另占行 */}
            {!novelFill && !showMap && ((daysLeft !== null && !landscape && !isAuthorPreview()) || s.pregnancy?.known || (s.children?.length ?? 0) > 0) && (
              <p className="mt-3 flex flex-wrap gap-x-2 text-[11.5px] text-ink-soft">
                {daysLeft !== null && !landscape && !isAuthorPreview() && <span>主线剩 <b className="tabular-nums" style={{ color: "var(--coral)" }}>{daysLeft}</b> 天</span>}
                {s.pregnancy?.known && <span>· 孕 <b className="tabular-nums" style={{ color: "var(--coral)" }}>{pregWeeks(s)}</b> 周（{s.pregnancy.fatherName}）</span>}
                {(s.children?.length ?? 0) > 0 && <span>· 子女 {s.children!.map((c) => c.name).join("、")}</span>}
              </p>
            )}
          </section>
        </div>
      </div>

      {/* ═══ 底部输入坞：与 MudChrome 同底贴合；小说模式去掉第二层玻璃阴影，避免底栏看起来「怪」 ═══ */}
      {/* 功能注释：开地图时不渲染空坞，避免顶栏↔底栏之间再留一截空白 */}
      {!showMap && <div data-tour="story" data-dstyle={theme.dialogStyle ?? "soft"}
        className={`relative z-10 flex shrink-0 flex-col text-ink ${isNovel
          ? "border-t border-line/50 bg-paper-2/92 px-3 pb-1.5 pt-2 backdrop-blur-xl"
          : "mx-4 mb-3 mt-2 sm:mx-auto sm:w-[calc(100%-2rem)] sm:max-w-2xl"}`}>

        {/* 点位操作信息（若有） */}
        {(() => {
          const actSel = acts.find((a) => openId === `act:${a.id}`);
          const itemSel = items.find((it) => openId === `item:${it.id}`);
          if (!actSel && !itemSel) return null;
          const close = () => { setNote(""); setOpenId(null); };
          const run = (fn: () => string) => { if (busy) return; const m = fn(); if (m) setNote(m); else close(); };
          const btn = "mt-4 w-full rounded-full bg-gradient-to-r from-[var(--jade)] to-[var(--coral)] py-2.5 text-[13.5px] font-bold text-white shadow-sm transition active:scale-[0.98] disabled:opacity-50";
          return (
            <Modal panelClassName="ui-dialog-game" title={actSel?.name ?? itemSel?.name ?? ""} onClose={close}>
              <div className="text-center [&_p]:text-[13px] [&_p]:leading-relaxed">
              {actSel && (
                <>
                  <p className="text-[12px] text-ink-soft">{actSel.desc}</p>
                  {(() => {
                    const cost = activityApCost(game, room, actSel.id);
                    const short = tripPoints(s) < cost;
                    // 与结算逻辑（doActivity）同口径：缺道具 / 现金不足时直接说明并禁用，而不是点了才失败
                    const ex = actSel as { requiresItem?: string; lockedMsg?: string; money?: number };
                    const lockedNow = !!ex.requiresItem && !(s.bag ?? []).includes(ex.requiresItem);
                    const fee = ex.money && ex.money < 0 ? -ex.money : 0;
                    const broke = !wallet.can(s, fee);
                    return (
                      <>
                        {lockedNow && <p className="mt-3 rounded-lg bg-gold/10 px-3 py-2 text-[12px] text-ink">{ex.lockedMsg ?? "还差点什么才能做这件事。"}</p>}
                        <p className="mt-3 text-[12px] font-bold text-jade-deep">
                          {cost > 0 ? `消耗 ${cost} 行动点 · 剩余 ${tripPoints(s)}` : "不消耗行动点"}
                          {fee > 0 && <span className={broke ? "text-coral" : ""}> · 花费 ¥{fee}</span>}
                        </p>
                        <button type="button" onClick={() => run(() => simActivity(actSel.id))} disabled={busy || short || lockedNow || broke} className={btn}>
                          {lockedNow ? "尚未解锁" : short ? "行动点不足" : broke ? "现金不足" : busy ? "剧情进行中…" : actSel.name}
                        </button>
                      </>
                    );
                  })()}
                </>
              )}
              {itemSel && (
                <>
                  <p className="text-[12px] text-ink-soft">{itemSel.desc}</p>
                  {!itemSel.owned && itemSel.price ? (
                    <button type="button" onClick={() => run(() => simBuy(itemSel.id))} disabled={busy || !wallet.can(s, shopPrice(s, itemSel.price))} className={btn}>
                      {!wallet.can(s, shopPrice(s, itemSel.price)) ? `${wallet.name(undefined, "现金")}不足（余 ${wallet.fmt(wallet.balance(s))}）· ` : ""}购买 · {wallet.fmt(shopPrice(s, itemSel.price))}{shopPrice(s, itemSel.price) !== itemSel.price && <s className="ml-1 opacity-60">{wallet.fmt(itemSel.price)}</s>}
                    </button>
                  ) : !itemSel.owned ? (
                    <button type="button" onClick={() => run(() => simPickup(itemSel.id))} disabled={busy} className={btn}>
                      收入行囊
                    </button>
                  ) : (
                    <p className="mt-4 inline-flex w-full items-center justify-center gap-1 rounded-full bg-paper py-2 text-[12px] text-ink-soft"><IconCheck size={14} /> 已在行囊中</p>
                  )}
                </>
              )}
                {note && <p className="mt-2 text-[12px] text-coral">{note}</p>}
              </div>
            </Modal>
          );
        })()}

        {/* 人物互动：点人物后行动条直接出现；结果写入场景图下正文流 */}
            {people.map((p) => {
              if (talkWith || activePid !== p.id) return null;
              const known = (s.metPeople ?? []).includes(p.id);
              const intel = known ? intelOf(s, p.id) : [];
              // 情感线这一段：只在与 TA 当面、时机到了且今天还没经历过一段时出现
              const arcNow = arcMomentHere(s, room, p.id, game.npcs);
              const meetNpc = game.npcs.find((npc) => npc.id === p.id);
              const meetEnc = String(meetNpc?.encounterLabel || "").trim();
              const meetLabel = known
                ? p.name
                : (meetEnc && meetEnc !== "陌生人" && !/^陌生/.test(meetEnc) ? meetEnc : p.name);
              const meetAvatar = shownAvatar(
                { id: p.id, name: p.name, avatar: meetNpc?.avatar, avatarVariant: meetNpc?.avatarVariant, age: meetNpc?.age, gender: meetNpc?.persona?.gender },
                { peers: game.npcs },
              );
              const meetAff = meetNpc?.affinity ?? s.rel?.[p.id] ?? 0;
              const meetRom = relOf(s, p.id).romantic;
              const meetCap = romanticCapOf(p.id) || 100;
              const meetRole = meetNpc?.identity || p.role || "";
              const showSheet = openId === `bio:${p.id}`;
              const meetTitle = isAncientComm() ? "当面相见" : "线下见面";
              return (
                <Modal
                  panelClassName="ui-dialog-game ui-dialog-meet"
                  hideHead
                  key={p.id}
                  title={meetTitle}
                  onClose={() => setOpenId(null)}
                >
                  <div className="relative">
                    {/* 功能注释：乙游结构——立绘占满一屏，名字在左下，动作浮在右下 */}
                    <div className="relative aspect-[3/4] max-h-[min(72vh,680px)] w-full overflow-hidden bg-paper-2">
                      {meetAvatar ? (
                        <img src={meetAvatar} alt="" className="absolute inset-0 h-full w-full object-cover object-top" />
                      ) : (
                        <div className="absolute inset-0 grid place-items-center bg-gradient-to-b from-paper to-paper-2">
                          <span className="font-serif text-[72px] font-black text-ink-soft/35">{meetLabel.slice(0, 1)}</span>
                        </div>
                      )}
                      <div aria-hidden className="pointer-events-none absolute inset-x-0 bottom-0 h-[48%] bg-gradient-to-t from-black/55 via-black/20 to-transparent" />
                      <button
                        type="button"
                        aria-label="关闭"
                        onClick={() => setOpenId(null)}
                        className="absolute right-3 top-3 z-20 grid h-9 w-9 place-items-center rounded-full border border-white/45 bg-paper/70 text-ink backdrop-blur-md transition hover:bg-paper/90"
                      >
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
                          <path d="M6 6l12 12M18 6 6 18" />
                        </svg>
                      </button>
                      <div className="absolute bottom-0 left-0 right-0 z-10 flex items-end justify-between gap-3 p-3.5 pb-4">
                        <div className="min-w-0 flex-1 text-white drop-shadow-[0_1px_8px_rgba(0,0,0,0.45)]">
                          <p className="truncate font-serif text-[22px] font-black tracking-wide">{meetLabel}</p>
                          {meetRole ? <p className="mt-0.5 truncate text-[12px] text-white/80">{meetRole}</p> : null}
                          {known ? (
                            <div className="mt-2 space-y-1">
                              <div className="flex items-center gap-2">
                                <span className="w-7 shrink-0 text-[10.5px] font-semibold text-white/75">友好</span>
                                <HeartMeter pct={((meetAff + 100) / 200) * 100} glyph="leaf" color="var(--jade)" size={12} />
                              </div>
                              <div className="flex items-center gap-2">
                                <span className="w-7 shrink-0 text-[10.5px] font-semibold text-white/75">爱慕</span>
                                <HeartMeter pct={(meetRom / meetCap) * 100} glyph="heart" size={12} />
                              </div>
                            </div>
                          ) : (
                            <p className="mt-2 text-[11.5px] text-white/75">尚未结识</p>
                          )}
                        </div>
                        <div className="flex max-h-[58%] shrink-0 flex-col items-end gap-1.5 overflow-y-auto [scrollbar-width:none]" role="group" aria-label="互动">
                          {!known && (
                            <MeetOption
                              icon={IconSpark}
                              label="结识"
                              highlight
                              disabled={busy}
                              onClick={() => {
                                if (busy) return;
                                setOpenId(null);
                                meetNewcomer(p.id);
                              }}
                            />
                          )}
                          <MeetOption icon={IconMessage} label={isAncientComm() ? "交谈" : "对话"} disabled={busy} onClick={() => setTalkWith({ pid: p.id, name: p.name, role: p.role })} />
                          {known && (
                            <>
                              <MeetOption
                                icon={IconScroll}
                                label="资料"
                                active={showSheet}
                                onClick={() => setOpenId(showSheet ? `menu:${p.id}` : `bio:${p.id}`)}
                              />
                              <MeetOption icon={IconScroll} label="履历" active={openId === `dossier:${p.id}`}
                                onClick={() => setOpenId(openId === `dossier:${p.id}` ? `menu:${p.id}` : `dossier:${p.id}`)} />
                              <MeetOption
                                icon={IconImage}
                                label="生图"
                                active={openId === `gen:${p.id}`}
                                onClick={() => setOpenId(openId === `gen:${p.id}` ? `menu:${p.id}` : `gen:${p.id}`)}
                              />
                              {feature("relationsPlay") && (
                                <MeetOption icon={IconHeart} label="表白" disabled={busy}
                                  onClick={() => { setOpenId(null); simConfess(p.id, p.name); }} />
                              )}
                              <MeetOption icon={IconHeart} label="亲密" disabled={busy}
                                onClick={() => { setOpenId(null); simIntimate(p.id, p.name); }} />
                              {feature("relationsPlay") && (
                                <MeetOption icon={IconHeart} label={weddingTerm()} disabled={busy}
                                  onClick={() => { setOpenId(null); simWedding(p.id); }} />
                              )}
                            </>
                          )}
                          {known && feature("career") && isManager(p.id) && (
                            <MeetOption icon={IconScroll} label={`查看${T("gig")}`} active={openId === `parley:${p.id}`}
                              onClick={() => setOpenId(openId === `parley:${p.id}` ? `menu:${p.id}` : `parley:${p.id}`)} />
                          )}
                          {known && feature("career") && PERSON_BY_ID[p.id]?.offers && (
                            <MeetOption icon={IconCalendar} label={`接洽${T("gig")}`} active={openId === `gigs:${p.id}`}
                              onClick={() => setOpenId(openId === `gigs:${p.id}` ? `menu:${p.id}` : `gigs:${p.id}`)} />
                          )}
                          {known && intel.length > 0 && (
                            <MeetOption icon={IconEye} label="打听" active={openId === `intel:${p.id}`}
                              onClick={() => setOpenId(openId === `intel:${p.id}` ? `menu:${p.id}` : `intel:${p.id}`)} />
                          )}
                          {encounters.filter((e) => e.personId === p.id).map((e) => (
                            <MeetOption key={e.id} icon={IconSpark} label={`邂逅 · ${e.label}`} highlight disabled={busy} onClick={() => { if (!busy) simEvent(e.id); }} />
                          ))}
                          {arcNow && (
                            <MeetOption icon={IconHeart} label={arcNow.stage ? `情感线 · ${arcNow.stage.name}` : "确认关系"} highlight active={openId === `arc:${p.id}`} disabled={busy}
                              onClick={() => setOpenId(openId === `arc:${p.id}` ? `menu:${p.id}` : `arc:${p.id}`)} />
                          )}
                        </div>
                      </div>
                    </div>

                    {showSheet ? (
                      <div className="max-h-[42vh] overflow-y-auto border-t border-line px-3 py-3">
                        <PersonProfile
                          pid={p.id}
                          name={p.name}
                          known={known}
                          showEncounterAvatar
                          encounterLabel={meetNpc?.encounterLabel || undefined}
                        />
                      </div>
                    ) : null}

                    {openId && openId !== `menu:${p.id}` && openId !== `dossier:${p.id}` && openId !== `wedding:${p.id}` && openId !== `bio:${p.id}` && openId !== `gen:${p.id}` && (
                      <span key={openId} aria-hidden ref={(el) => { el?.nextElementSibling?.scrollIntoView?.({ block: "nearest", behavior: "smooth" }); }} />
                    )}
                    {openId === `dossier:${p.id}` && <NpcResumeModal pid={p.id} name={p.name} onClose={() => setOpenId(`menu:${p.id}`)} />}
                    {openId === `gen:${p.id}` && (
                      <MeetAvatarGenModal
                        name={meetLabel}
                        current={meetAvatar || undefined}
                        appearance={{
                          gender: meetNpc?.persona?.gender ?? PERSON_BY_ID[p.id]?.gender,
                          age: meetNpc?.age ?? PERSON_BY_ID[p.id]?.age,
                          appearancePrompt: PERSON_BY_ID[p.id]?.appearancePrompt,
                          bio: meetNpc?.bio ?? PERSON_BY_ID[p.id]?.bio,
                          role: meetNpc?.identity || p.role || PERSON_BY_ID[p.id]?.role,
                        }}
                        onPick={(url) => {
                          setNpcAvatar(p.id, url);
                          setOpenId(`menu:${p.id}`);
                        }}
                        onClose={() => setOpenId(`menu:${p.id}`)}
                      />
                    )}
                    {openId === `wedding:${p.id}` && (
                      <Modal panelClassName="ui-dialog-game" title={weddingTerm()} onClose={() => setOpenId(`menu:${p.id}`)}>
                        <Wedding pid={p.id} name={p.name} onWedding={() => setOpenId(null)} />
                      </Modal>
                    )}
                    {openId === `arc:${p.id}` && arcNow && (
                      <div className="border-t border-line px-3.5 py-3">
                        <p className="text-[14px] font-bold text-ink">{arcNow.stage ? `第 ${arcNow.stage.id} 段 · ${arcNow.stage.name}` : `和${p.name}确认关系`}</p>
                        <p className="mt-0.5 text-[12px] text-ink-soft">{arcNow.stage ? `${p.name}就在眼前——你会怎么做？` : `火候到了。确认后获得专属状态「${arcNow.buff}」。`}</p>
                        <div className="mt-2 space-y-2">
                          {arcNow.stage ? arcNow.stage.choices.map((c, i) => (
                            <button key={i} type="button" disabled={busy} onClick={() => { if (!busy) { setOpenId(null); simChooseArc(p.id, i); } }}
                              className="block w-full rounded-xl border border-dashed border-line p-3 text-left transition hover:border-coral hover:bg-coral/5 disabled:cursor-not-allowed disabled:opacity-50">
                              <p className="text-[14px] font-medium text-ink">{c.label}</p>
                              <p className="mt-0.5 text-[12px] text-ink-soft">→ {c.result}</p>
                            </button>
                          )) : (
                            <button type="button" disabled={busy} onClick={() => { if (!busy) { setOpenId(null); simConfirmDating(p.id); } }}
                              className="w-full rounded-xl border border-dashed border-coral bg-coral/10 py-3 text-sm font-semibold text-coral transition hover:bg-coral/20 disabled:cursor-not-allowed disabled:opacity-50">确认交往</button>
                          )}
                        </div>
                      </div>
                    )}
                    {openId === `intel:${p.id}` && known && intel.length > 0 && (
                      <div className="border-t border-line px-3 py-2">
                        <IntelAsk pid={p.id} name={p.name} role={p.role} intel={intel} />
                      </div>
                    )}
                    {openId === `parley:${p.id}` && known && feature("career") && isManager(p.id) && (
                      <div className="border-t border-line px-3.5 py-3">
                        <ProducerParley pid={p.id} name={p.name} />
                      </div>
                    )}
                    {openId === `gigs:${p.id}` && known && feature("career") && PERSON_BY_ID[p.id]?.offers && (
                      <div className="border-t border-line px-3.5 py-3">
                        <GigBoard pid={p.id} name={p.name} />
                      </div>
                    )}
                  </div>
                </Modal>
              );
            })}

        {!showMap && actionInput}
      </div>}

      {/* ═══ 移动确认 ═══ */}
      {pending && plan && (() => {
        const dest = locOf(pending);
        const myCar = feature("cars") ? carById(s.activeCar) : undefined;
        const picked = TRANSPORT.find((m) => m.id === modeId) ?? TRANSPORT[0];
        const mode = picked.ownCar && !myCar ? defaultTransport() : picked;
        const local = insideTree(s.room ?? "", pending);
        const trip = local ? { fee: 0 } : fareFor(plan, mode);
        const apCost = local ? 0 : apPerMove();
        const legsOk = tripPoints(s) >= apCost;
        const cashOk = wallet.can(s, trip.fee); // 免费出行（步行）不看余额，欠款时也能走
        const afford = cashOk && legsOk;
        const rowCls = "flex justify-between gap-3 text-[13px]";
        const blocked = !plan.reachable;
        const previewRStatus = plan.explore ? null : roomStatus(s, pending);
        return (
          <Modal panelClassName="ui-dialog-game" title={plan.explore ? "前往探索" : blocked ? "暂时无法前往" : "确认前往"} onClose={() => { setPending(null); setCompanion(null); }}>
            <div className="space-y-3">
              <p className="font-serif text-[19px] font-black text-ink">
                {(() => {
                  // 功能注释：首访不再写「未知地点」——已发现（frontier）直接用地点名；灰雾才只露方向
                  if (!plan.explore) return dest?.name;
                  if (mapNodeState(s, pending) !== "unknown" && dest?.name) return dest.name;
                  return directionHint(s, pending);
                })()}
              </p>
              {!plan.explore && <p className="text-[12.5px] text-ink-soft">{dest?.func}</p>}
              {!blocked && companions.length > 0 && (
                <div className="rounded-xl border border-dashed border-jade/40 bg-jade/[0.04] px-3.5 py-3">
                  {/* 功能注释：门槛由列表过滤（已结识·同地·关系≥20），结算写死关系+2/压力-4；界面不堆规则解析文案 */}
                  <p className="mb-2 text-[11px] font-bold tracking-widest text-jade/80">邀人同行</p>
                  <p className="mb-2 text-[11px] leading-relaxed text-ink-soft">可邀在场熟人结伴，路上关系升温、压力舒缓。</p>
                  <div className="flex flex-wrap gap-2">
                    {companions.map((c) => (
                      <button
                        key={c.id}
                        onClick={() => setCompanion(companion === c.id ? null : c.id)}
                        className={`rounded-sm border px-2.5 py-1 text-[12.5px] font-medium transition ${
                          companion === c.id ? "border-solid border-jade bg-jade/15 text-jade" : "border-dashed border-line text-ink-soft hover:border-jade/60"
                        }`}
                      >
                        {companion === c.id ? <IconCheck size={12} className="mr-0.5 inline" /> : null}{c.name}
                      </button>
                    ))}
                  </div>
                </div>
              )}
              {blocked ? (
                <p className="rounded-xl border border-gold/40 bg-gold/8 px-3.5 py-3 text-[12.5px] leading-relaxed text-ink/85">{plan.reason}</p>
              ) : (
                <div className="space-y-3">
                  {/* 交通方式：仅在模组内置交通系统时出现；花费由作者为每种方式配置 */}
                  <div>
                    {transportOn() && (<>
                    <p className="mb-2 text-[11px] font-bold tracking-[0.2em] text-ink-soft">{travelText().title}</p>
                    <div className="grid gap-2" style={{ gridTemplateColumns: `repeat(${Math.min(3, Math.max(2, TRANSPORT.filter((m) => !m.ownCar || myCar).length))}, minmax(0, 1fr))` }} /* 功能注释：游戏弹窗宽 ≤520px，最多 3 列，多的换行，避免名字和价格挤成省略号 */>
                      {TRANSPORT.filter((m) => !m.ownCar || myCar).map((m) => {
                        const t = fareFor(plan, m);
                        const on = mode.id === m.id;
                        const label = m.ownCar && myCar ? myCar.name : m.label;
                        return (
                          <button
                            key={m.id}
                            onClick={() => setModeId(m.id)}
                            aria-pressed={on}
                            className={`flex flex-col items-center gap-1 rounded-2xl border px-1 py-2.5 transition active:scale-[0.97] ${
                              on ? "border-jade bg-jade/10 shadow-sm ring-1 ring-jade/40" : "border-line bg-paper hover:border-jade/50"
                            }`}
                          >
                            <span className={`flex h-9 w-9 items-center justify-center rounded-full ${on ? "bg-jade text-paper-2" : "bg-paper-2 text-ink-soft"}`}>
                              <TransportIcon id={m.icon ?? m.id} />
                            </span>
                            <span className={`max-w-full truncate text-[12.5px] font-bold ${on ? "text-jade" : "text-ink"}`}>{label}</span>
                            <span className={`text-[11px] tabular-nums ${t.fee > 0 ? "text-ink-soft" : "font-semibold text-jade"}`}>{fareText(t.fee)}</span>
                          </button>
                        );
                      })}
                    </div>
                    </>)}
                    {/* 合并摘要：方式说明 · 耗时 · 费用 · 营业/探索状态，一行看完 */}
                    {(() => {
                      const open = previewRStatus ? /开放|营业/.test(previewRStatus.label) : true;
                      const sub = previewRStatus?.label.match(/[（(]([^）)]*)[）)]/)?.[1] ?? previewRStatus?.label.replace(/^[^·]*·\s*/, "");
                      return (
                        <div className="mt-2.5 flex flex-wrap items-center justify-center gap-x-2 gap-y-1 text-[11.5px] text-ink-soft">
                          {transportOn() && <><span>{mode.note}</span>
                          <span className="text-line">|</span></>}
                          {transportOn() && <><span className={`font-bold tabular-nums ${cashOk ? "text-ink" : "text-danger"}`}>{fareText(trip.fee)}{!cashOk && " · 现金不足"}</span>
                          <span className="text-line">|</span></>}
                          <span className={`font-bold tabular-nums ${legsOk ? "text-ink" : "text-danger"}`}>{local ? "同一地点内移动" : legsOk ? `行动点 -${apCost}` : `行动点不足：需 ${apCost}，现有 ${tripPoints(s)}`}</span>
                          {plan.explore ? (
                            <><span className="text-line">|</span><span className="font-semibold text-jade">新地点 · 将点亮地图</span></>
                          ) : previewRStatus ? (
                            <><span className="text-line">|</span>
                              <span className="flex items-center gap-1 font-semibold text-ink">
                                <span className={`h-1.5 w-1.5 rounded-full ${open ? "bg-jade" : "bg-danger"}`} />
                                {previewRStatus.label.split(/[·（(]/)[0].trim()}
                                {sub && sub !== previewRStatus.label && <span className="font-normal text-ink-soft">（{sub}）</span>}
                              </span>
                            </>
                          ) : null}
                        </div>
                      );
                    })()}
                  </div>

                </div>
              )}
              <div className="flex gap-3 pt-1">
                <button onClick={() => setPending(null)} className="flex-1 rounded-lg border border-line py-2.5 text-sm font-medium text-ink transition hover:bg-line/40">{blocked ? "知道了" : "再想想"}</button>
                {!blocked && (
                  <button
                    onClick={confirmMove}
                    disabled={busy || !afford}
                    className="flex-1 rounded-lg bg-jade py-2.5 text-sm font-semibold text-paper-2 transition hover:brightness-110 active:scale-[0.98] disabled:opacity-50"
                  >
                    {!legsOk ? "行动点不足 · 先点「日程」" : !afford ? "现金不足" : plan.explore ? "前往探索" : "确认前往"}
                  </button>
                )}
              </div>
            </div>
          </Modal>
        );
      })()}
      {talkWith && <TalkPanel pid={talkWith.pid} name={talkWith.name} role={talkWith.role} onClose={(msg) => { setTalkWith(null); if (msg) flash(msg); }} />}
      {(toast || arrivals[0]) && (
        <div className="pointer-events-none fixed inset-x-0 top-[max(16px,env(safe-area-inset-top))] z-[60] flex flex-col items-center gap-2 px-4">
          {arrivals[0] && (
            <div key={arrivals[0].id} className="animate-pop pointer-events-auto flex max-w-sm items-center gap-3 rounded-2xl border border-gold/50 bg-paper-2/95 px-4 py-3 shadow-xl backdrop-blur">
              <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-gold/15 font-serif font-bold text-gold">{arrivals[0].name.slice(0, 1)}</span>
              <div className="min-w-0">
                <p className="text-[10.5px] tracking-[0.2em] text-gold">新人物 · 进入世界</p>
                <p className="truncate text-[14px] font-semibold text-ink">{arrivals[0].name}<span className="ml-1.5 text-[12px] font-normal text-ink-soft">{arrivals[0].identity}</span></p>
              </div>
            </div>
          )}
          {toast && <div className="animate-pop rounded-full bg-ink/85 px-4 py-2 text-[13px] text-paper shadow-lg">{toast}</div>}
        </div>
      )}
    </div>
  );
}
