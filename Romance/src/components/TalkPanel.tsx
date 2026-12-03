import { withPlaySampling } from "../lib/sampling";
import { npcFactionOf } from "../game/factions";
import { LIVE_PERSON_BY_ID as PERSON_BY_ID_TALK } from "../mods/registry";
import { moodLine } from "@/lib/npcIdentity";
import { useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { romancePortalRoot } from "../lib/romancePortalRoot";
import { commPromptHint, isAncientComm } from "../lib/commSkin";
import { useGame } from "../store/gameCtx";
import { Avatar } from "./ui";
import { IconChevronLeft, IconClose, IconSend } from "../lib/icons";
import { streamChat, complete, isConfigured, mapSpotBlock } from "../lib/ai";
import { affinityOf, kbBlock, kbOf, toNpcPov, recentStoryBlock, remember, romanceBlock, toneCue } from "../game/npcKnowledge";
import { applyChatEffects, gameTimeLabel, ensurePhone, wxApply, wxRelation, wxResolve } from "../game/phone";
import { grantTalkItems, notifyTalkLoot, type TalkLootItem } from "../game/talkLoot";
import { faceTalkLiveText, isTalkNarrationAside, resolveTalkDisplay, talkBubbles } from "../game/talkDisplay";
import { noteContactDay, relOf } from "../game/relations";
import { meetPerson } from "../game/npcIntro";
import { apPerTalk, tripPoints } from "../game/mud";

/* 大世界层级的线下【对话】面板（非手机浮层）。
 * - NPC 可自主选择好好回应 / 敷衍 / 无视（ignore）；无视时面板保持打开但无有效台词。
 * - non_friend / pending 底部有添加联系入口（pending 置灰）。
 * - 微信关系只认 AI 输出的 agree / reject / shelve 指令，口头表态不改变关系。
 * - 当面可递东西 / 一起做事（items_give · act），获物写入行囊。
 * - 玩家 room（location_id）一旦变化，强制结束本次交谈。
 * - 显示层保留说话过程与旁白，不因 wx 结果摘要把流式台词冲掉。 */

// hint：只给玩家看的系统提示（如爱慕变化），不回传给模型，避免它提起数值
type Line = { who: "me" | "npc" | "sys"; text: string; hint?: boolean };
const GESTURES = ["微微一笑", "轻轻点头", "皱起眉头", "欲言又止", "压低声音", "移开视线"];
const INTERACTS_MODERN = ["接过对方递来的东西", "请对方帮个小忙", "和对方一道做点眼前的事"];
const INTERACTS_ANCIENT = ["接过对方递来的东西", "请对方帮个小忙", "和对方一道做点手头的事"];

type TalkRank = "subordinate" | "peer" | "superior";
function talkRankOf(blob: string): TalkRank {
  if (/丫鬟|奴婢|婢女|侍女|下人|小厮|仆妇|宫女|太监|家丁|侍卫|随从|跑堂|店小二/.test(blob)) return "subordinate";
  if (/主子|主人|老爷|夫人|世子|太子|皇|妃|小姐|少爷|公子|掌柜|大人/.test(blob) && /服侍|贴身|身边|主家/.test(blob)) return "subordinate";
  if (/师父|师傅|前辈|上司|老板|领导|老师/.test(blob)) return "superior";
  return "peer";
}

const talkSystem = (contact: string, ancient: boolean, rank: TalkRank) => `【对话】是当面交谈入口，无论是否认识对方，玩家都可以发起对话。
你可以根据自身性格、心情、对玩家的印象，自由选择好好回应、敷衍，或是直接无视玩家。
无视的时候输出：\`ignore\`，描述：对方并没有打算搭理你。

关系规则：
non_friend / pending状态：你们尚未建立${contact}联系，只能当面交谈，分开之后就无法沟通。
pending代表已经收到${contact}请求，你可以当场决定同意/拒绝，也可以口头表示需要再想想继续搁置，也可以之后再处理。口头表态不等于生效，必须输出系统指令agree/reject/shelve才变更好友状态。
friend状态：既可以当面【对话】，也可以随时用${contact}联系，不受地点约束。
一旦玩家离开当前地点，本次当面交谈直接结束。

【当面互动 · 可获物】你们可以递东西、帮个忙、一起做手头的事。若本轮你真的把一件具体物件交到主角手里并让其留下，写入 items_give（[{"name":"物品全名","desc":"一句外观或来源"}]）；只是提到、暂放、或主角没收下则省略。共同做过的一件小事可写入 act（一句客观叙述，如「帮她把灶台擦净」），没有就省略。favor 为好感小幅变化（-2~2），普通寒暄省略。

【活人感·演绎要求】你是一个正在过自己日子的真人，不是 NPC，也不是客服：
· 你此刻手上有自己的事（在忙、等人、用饭……），注意力不全在玩家身上，可以边做事边答、被打断、走神。
· 说人话：口语、短句、断句；${ancient ? "可用「嗯」「啊」「欸」等合时代的语气，勿用现代网络口气" : "可以有「嗯」「啊？」「哈」「等下」这类语气词"}；也可以说一半咽回去；不要工整的书面长句，不要排比，不要说教，不要一次把信息讲完。
· ${rank === "subordinate"
    ? "你是下人/侍从一辈：可有小心思与碎碎念，但对主子须恭敬——自称合身份（如奴婢），勿用「行了行了」「随便你」等驳主子的口气，勿训斥、平辈玩笑式顶撞。"
    : rank === "superior"
      ? "你的辈分/地位高于主角：口吻可威严或慈和，但不要无故辱骂；态度由性格与过往决定。"
      : "有自己的立场和情绪：会反问、会开玩笑、会嫌麻烦、会试探、会护短、会嘴硬；态度由性格、心情和你们的过往决定，不必讨好玩家，也不必每句都接得圆满。"}
· 记得之前发生过的事（见上方知识库与近期剧情），会自然提起、翻旧账或刻意回避。
· 动作神态用全角括号，只写一两个具体的小动作（拢了拢衣袖、把杯子推过来），别写成大段旁白，也别写心理独白。
· 玩家消息括号里的神态和动作是你当面观察到的举止，可以据此回应；玩家若要接东西、请你帮忙、一起做事，优先用当面动作接住，必要时再配 items_give / act。
· 回复长短随情绪变化：可以只有一个字，也可以多说几句；想连着说几句时，用换行分成 1~3 条，像当面一句接一句地讲。
· reply 必须是你当面说出口的话或括号里的小动作；台词优先用「」包住。禁止第三人称旁白、舞台调度、语气点评（如「她语气还是平的，听不出恼」「你只听见她又近半步」）——这些不是对话，不要写进 reply，也不要写在 JSON 前。
· 禁止只写第三人称「是否同意${contact}」的结果摘要来代替台词。是否同意/拒绝/搁置只写在 wx 字段，系统会另行提示玩家。
· 严禁提到好感度、心情值等任何数值或游戏术语；严禁"作为……我""总之""希望你……"这类 AI 腔。
· 只输出一行 JSON，JSON 前不要另写总结或旁白。
${ancient ? `${commPromptHint()} 言谈、称谓与举止须符合本世界的时代与人物身份。` : ""}`;

export default function TalkPanel({ pid, name, role, onClose }: { pid: string; name: string; role: string; onClose: (msg?: string) => void }) {
  const { game, cfg, commitGame, patchGame } = useGame();
  const [lines, setLines] = useState<Line[]>([]);
  const [draft, setDraft] = useState("");
  const [gesturesOpen, setGesturesOpen] = useState(false);
  const gesturesId = useId();
  const [busy, setBusy] = useState(false);
  const [live, setLive] = useState("");
  const [thinking, setThinking] = useState(false);
  const [thinkText, setThinkText] = useState("");
  const [, setDiag] = useState("");
  const room0 = useRef(game?.sim.room);
  const gRef = useRef(game);
  const paidRef = useRef(false); // 本次当面交谈是否已扣过行动点（每次打开对话只扣一次）
  gRef.current = game;
  const endRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const linesRef = useRef(lines);
  linesRef.current = lines;
  // 回复结束后把焦点还给输入框，方便连续交谈
  useEffect(() => { if (!busy) inputRef.current?.focus(); }, [busy]);

  // 规则 3：玩家地点变化 → 强制关闭
  useEffect(() => {
    if (game && game.sim.room !== room0.current) onClose("你离开了此地，当面交谈结束");
  }, [game?.sim.room]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { endRef.current?.scrollIntoView({ block: "end" }); }, [lines, busy, live, thinkText]);

  if (!game) return null;
  const ancient = isAncientComm();
  const contact = ancient ? "传讯" : "微信";
  const invitation = ancient ? "若日后有事，可否传讯相告？" : "要不……加个微信？";
  const pendingLabel = ancient ? "传讯请求待回应" : "已申请 · 等待通过";
  const closingLabel = ancient ? "告辞" : "结束交谈";
  const rel = wxRelation(game, pid);
  const npc = game.npcs.find((n) => n.id === pid);
  const known = (game.sim.metPeople ?? []).includes(pid);
  const mood = moodLine(npc);

  async function ask(playerLine: string, applying = false) {
    const g0 = gRef.current!;
    if (!isConfigured(cfg)) { setLines((l) => [...l, { who: "sys", text: "需要先接入 AI，对方才会回应你" }]); return; }
    const talkCost = paidRef.current ? 0 : apPerTalk();
    if (talkCost > 0 && tripPoints(g0.sim) < talkCost) { setLines((l) => [...l, { who: "sys", text: `行动点不足：当面交谈需要 ${talkCost} 点，当前只剩 ${tripPoints(g0.sim)} 点。推进到下一回合即可回满。` }]); return; }
    setBusy(true);
    const r = applying ? "pending" : wxRelation(g0, pid);
    const history = linesRef.current.filter((l) => !l.hint).slice(-12).map((l) => (l.who === "me" ? `玩家：${l.text}` : l.who === "npc" ? `${name}：${l.text}` : `（${l.text}）`)).join("\n");
    // 与主角的既定关系：内容池以玩家视角写（「你的经纪人」），交给 NPC 前改成主角视角，并作为不可违背的前提单独强调
    const pov = toNpcPov;
    const prof = kbOf(g0, pid).profile;
    const bond = [pov(prof.relation), pov(prof.identity)].filter(Boolean).filter((x, i, a) => a.indexOf(x) === i).join("；");
    const bondBlock = bond && known
      ? `\n【你和主角的关系 · 既定事实】${bond}。你们早就认识，你清楚主角是谁、和你是什么关系，交谈必须以此为前提，绝不能表现得像陌生人或忘了这层关系；尚未建立${contact}联系不影响你们原有的交情。`
      : "";
    const persona = npc ? `${pov(npc.identity) || npc.identity}，与主角关系：${pov(npc.relation) || npc.relation || "相识"}，对主角好感${affinityOf(g0, pid)}，心情${npc.mood || "平常"}${npc.tags?.length ? `，性格标签：${npc.tags.join("、")}（口吻、态度要体现这些标签）` : ""}${(() => { const f = npcFactionOf(pid, PERSON_BY_ID_TALK[pid]?.factionId); return f ? `，所属势力：${f.name}${f.desc ? `（${f.desc.slice(0, 60)}）` : ""}（立场与说话要符合这个身份）` : ""; })()}${npc.persona?.text ? `，人设：${npc.persona.text}` : ""}${npc.persona?.voice ? `，口吻：${npc.persona.voice}` : ""}` : role;
    const rank = talkRankOf([npc?.identity, npc?.relation, role, persona].filter(Boolean).join(" "));
    // 爱慕段落 + 相处分寸：只给爱慕段落的话，不熟但爱慕很高的人仍容易被演成冷淡
    const romance = [romanceBlock(g0, pid), npc ? `【相处分寸】${toneCue(g0, pid)}。` : ""].filter(Boolean).join("\n");
    const spotCtx = mapSpotBlock(g0);
    try {
      setLive("");
      const t0 = performance.now();
      let tThink = 0, tFirst = 0, chunks = 0;
      const sec = (t: number) => ((t - t0) / 1000).toFixed(1);
      const out = await streamChat(withPlaySampling(cfg, "dialogue"), [
        { role: "system", content: `${talkSystem(contact, ancient, rank)}\n\n你现在扮演「${name}」（${persona}）。你与玩家${known ? "已经认识" : "还不认识"}，当前${contact}联系状态：${r}。${bondBlock}${romance ? `\n${romance}` : ""}${spotCtx ? `\n\n${spotCtx}` : ""}\n\n${kbBlock(g0, pid)}\n\n${recentStoryBlock(g0)}\n\n只输出 JSON：{"mode":"talk|perfunctory|ignore","reply":"你当面说出口的话或括号动作（台词用「」；禁止语气旁白/舞台调度；禁止只用第三人称总结是否同意${contact}；ignore 时留空）","wx":"agree|reject|shelve 或省略","memo":"用你的第一人称，把这一轮交谈概括成一句记忆（≤30字，只记事实与约定，不写动作神态）","love":0,"favor":0,"act":"可选：本轮共同做的一件事","items_give":[{"name":"交到主角手里的物品","desc":"外观或来源"}] }。wx 只在你真正做出决定时输出；未收到申请（non_friend）时不要输出 wx。love 是爱慕变化（-2~3），favor 是好感小幅变化（-2~2），普通寒暄都省略；家人或不可攻略不写 love。没有递物就省略 items_give，没有共事就省略 act。` },
        { role: "user", content: `【当前】${gameTimeLabel(g0)}，地点：${g0.world?.location || g0.sim.room || "此地"}\n主角：${g0.player.name}（${g0.player.identity}）\n【本次当面交谈】\n${history || "（刚开口）"}\n${applying ? `（玩家当面提出：${invitation} 你已收到${contact}请求，状态为 pending。reply 里先写出你当面说的话/反应，再在 wx 里写决定；不要让 reply 只剩「同意/拒绝/搁置」结果句。）` : "（请回应玩家最后一句）"}` },
      ], (_d, full) => { chunks++; if (!tFirst) tFirst = performance.now(); setThinking(false); setLive(faceTalkLiveText(full)); }, undefined, (full) => { if (!tThink) tThink = performance.now(); setThinking(true); setThinkText(full); });
      const tEnd = performance.now();
      setDiag(`${cfg.model || "未知模型"} · ${tThink ? `思考 ${sec(tThink)}s 起 · ` : ""}首字 ${tFirst ? sec(tFirst) : "-"}s · 共 ${sec(tEnd)}s · ${chunks} 段${cfg.stream && chunks <= 2 ? "（接口未真正流式）" : ""}`);
      setLive("");
      // 功能注释：最终气泡与流式同一套抽取——保留 JSON 前旁白/台词，不被 wx 结果摘要盖掉
      const { parsed: p, display } = resolveTalkDisplay(out);
      let g = gRef.current!;
      const add: Line[] = [];
      const ignored = !p || p.mode === "ignore" || !display;
      if (ignored) add.push({ who: "sys", text: "对方并没有打算搭理你。" });
      else {
        // 换行即分句：像真人一样一句接一句；滤掉第三人称旁白，只留台词与括号神态
        talkBubbles(display).forEach((t) => add.push({ who: "npc", text: t }));
        // 记忆只存一句摘要：优先用模型给的 memo；缺省时去掉动作描写、截短兜底（用完整 display，不丢说话过程）
        const memo = (p?.memo?.trim() || `她说「${playerLine.trim().slice(0, 16)}」，我回「${display.replace(/[（(][^）)]*[）)]/g, "").replace(/\s+/g, "").slice(0, 18)}」`).slice(0, 40);
        if (playerLine.trim()) g = remember(g, pid, "player", `当面交谈：${memo}`, gameTimeLabel(g));
        if (!known) g = meetPerson(g, pid); // 当面聊上了就算结识（顺带收起剧情里还没处理的初遇名片）
        // 当面交谈同样会让人心动：爱慕变化与微信同一套落账（单次封顶、家人不计）
        const love = Number(p?.love) || 0;
        const favor = Number(p?.favor) || 0;
        if (love || favor) {
          const love0 = relOf(g.sim, pid).romantic;
          const aff0 = affinityOf(g, pid);
          g = applyChatEffects(g, pid, {
            ...(love ? { romanticDelta: love } : {}),
            ...(favor ? { relDelta: Math.max(-2, Math.min(2, Math.round(favor))) } : {}),
          });
          const dLove = relOf(g.sim, pid).romantic - love0;
          const dAff = affinityOf(g, pid) - aff0;
          if (dLove) add.push({ who: "sys", text: `${name} 对你的爱慕 ${dLove > 0 ? "+" : ""}${dLove}`, hint: true });
          if (dAff) add.push({ who: "sys", text: `${name} 对你的好感 ${dAff > 0 ? "+" : ""}${dAff}`, hint: true });
        }
        // 功能注释：act 只展示共同做过的事；语气旁白误写入时不进聊天气泡
        const act = typeof p?.act === "string" ? p.act.trim().slice(0, 80) : "";
        if (act && !isTalkNarrationAside(act)) add.push({ who: "sys", text: act });
        const loot = grantTalkItems(g, Array.isArray(p?.items_give) ? (p.items_give as TalkLootItem[]) : undefined);
        if (loot.gained.length) {
          g = loot.next;
          notifyTalkLoot(loot.gained);
          for (const it of loot.gained) add.push({ who: "sys", text: `获得物品：${it.name}` });
        }
      }
      // 对方回应了才扣行动点（没搭理 / 请求失败不扣），整段对话只扣一次
      if (talkCost > 0 && display && p?.mode !== "ignore") {
        paidRef.current = true;
        g = { ...g, sim: { ...g.sim, ap: Math.max(0, tripPoints(g.sim) - talkCost) } };
        add.push({ who: "sys", text: `行动点 -${talkCost}（当面交谈）`, hint: true });
      }
      const cmd = p?.wx;
      if (wxRelation(g, pid) === "pending" && (cmd === "agree" || cmd === "reject" || cmd === "shelve")) {
        g = wxResolve(ensurePhone(g), pid, cmd);
        add.push({ who: "sys", text: cmd === "agree" ? `${name} 接受了你的${contact}请求，日后可以用${contact}联系` : cmd === "reject" ? `${name} 婉拒了你的${contact}请求` : `${name} 把申请先搁置了` });
      }
      // 功能注释：当面交谈算真实联系，替代已下线的「私下联系」按钮，避免只剩冷落衰减
      if (display && p?.mode !== "ignore") g = { ...g, sim: noteContactDay(g.sim, pid) };
      if (g !== gRef.current) commitGame(g);
      setLines((l) => [...l, ...add]);
    } catch (e) {
      const msg = e instanceof Error && e.message ? `（${e.message.slice(0, 80)}）` : "";
      setLines((l) => [...l, { who: "sys", text: `对方好像没听清，再说一次吧${msg}` }]);
    } finally { setBusy(false); setLive(""); setThinking(false); setThinkText(""); }
  }

  const sayText = (text: string) => {
    const t = text.trim();
    if (!t || busy) return;
    setDraft("");
    setGesturesOpen(false);
    linesRef.current = [...linesRef.current, { who: "me", text: t }];
    setLines(linesRef.current);
    void ask(t);
  };
  const say = () => sayText(draft);

  const applyWx = () => {
    if (rel !== "non_friend" || busy) return;
    const nextGame = wxApply(ensurePhone(gRef.current!), pid);
    gRef.current = nextGame;
    commitGame(nextGame);
    const next: Line[] = [...linesRef.current, { who: "me", text: invitation }, { who: "sys", text: `已递出${contact}请求，等待对方回应` }];
    linesRef.current = next;
    setLines(next);
    void ask("", true);
  };
  const end = () => {
    const g = gRef.current!;
    const said = lines.filter((l) => l.who !== "sys").length;
    onClose();
    if (!said || !npc) return;
    // 整段交谈压成一条摘要，同时写进主线记忆和人物互动记录，让后续主线剧情能接上当面聊过的内容。
    // 只写记忆、不动任何数值（爱慕等已在逐句回复时落账）。
    // 功能注释：摘要用完整说话过程（含 NPC 台词），禁止只留「同意/拒绝微信」结果句
    const transcript = linesRef.current.filter((l) => !l.hint && l.who !== "sys").map((l) => `${l.who === "me" ? g.player.name : name}：${l.text}`).join("\n").slice(-3000);
    const where = g.world?.location || g.sim.room || "";
    const when = gameTimeLabel(g);
    void (async () => {
      let sum = "";
      if (isConfigured(cfg)) {
        try {
          sum = (await complete(withPlaySampling(cfg, "structured"), [{ role: "user", content: `把下面这段${g.player.name}与${name}的当面交谈压成一句不超过 80 字的客观记忆摘要：必须点出对方说过的关键原话或态度（勿只写「同意/拒绝了微信」这类结果），写清谈了什么、约定/承诺/态度变化，不加评论、不写数值：\n${transcript}` }], 30000)).trim().replace(/\s+/g, " ").slice(0, 120);
        } catch { /* 退回本地摘要 */ }
      }
      if (!sum) {
        const npcSaid = linesRef.current.filter((l) => l.who === "npc").map((l) => l.text.replace(/[（(][^）)]*[）)]/g, "").trim()).filter(Boolean).join("；");
        sum = (npcSaid || transcript.replace(/[（(][^）)]*[）)]/g, "").replace(/\s+/g, " ")).slice(0, 100);
      }
      const text = `【当面交谈·${name}${where ? `·${where}` : ""}·${when}】${sum}`;
      patchGame((lg) => ({
        ...lg,
        memory: (lg.memory ?? "").includes(text) ? lg.memory : `${lg.memory ? `${lg.memory}\n` : ""}· ${text}`.slice(-4000),
        npcs: lg.npcs.map((n) => (n.id === pid ? { ...n, interactions: [...n.interactions, { turn: lg.turnCount, time: lg.world.time, text: `当面交谈：${sum}` }] } : n)),
      }));
    })();
  };

  return createPortal(
    <div className="ui-overlay z-50">
      <div
        role="dialog"
        aria-modal="true"
        aria-label={`与${name}对话`}
        className="ui-sheet ui-dialog ui-dialog-game talk-panel animate-pop"
        data-letter={ancient || undefined}
      >
        {/* 顶部：返回 + 头像 + 姓名/心境；返回/关闭都结束交谈（不再在底部重复） */}
        <header className="flex items-center gap-2 border-b border-line/50 px-3 py-3 sm:gap-2.5 sm:px-5">
          <button
            type="button"
            onClick={end}
            aria-label="返回"
            title="返回"
            className="ui-icon-btn shrink-0"
          >
            <IconChevronLeft width={18} height={18} strokeWidth={2.2} />
          </button>
          <Avatar src={npc?.avatar || undefined} name={name} size={40} square editable={false} />
          <div className="min-w-0 flex-1">
            <h3 className="truncate font-serif text-[15.5px] font-bold leading-tight text-ink">{name}</h3>
            {mood && <p className="mt-0.5 line-clamp-1 text-[11.5px] leading-snug text-ink-soft" title={mood}>{mood}</p>}
          </div>
          <button type="button" onClick={end} aria-label={closingLabel} className="ui-icon-btn shrink-0">
            <IconClose />
          </button>
        </header>

        {/* 对话消息流 */}
        <div className="ui-dialog-body dialogue-scroll w-full space-y-2.5 px-4 py-4 sm:px-6">
          {lines.length === 0 && !busy && (
            <p className="talk-opening px-1 py-2 text-center text-[12.5px] leading-relaxed text-ink-soft">
              {ancient ? "你上前与" : "你走到 "}<b className="font-semibold text-ink">{name}</b>{ancient ? "相见。" : " 面前。"}
            </p>
          )}

          {lines.map((l, i) => {
            if (l.who === "sys")
              return (
                <div key={i} className={`flex justify-center ${l.hint ? "-my-1" : "py-1"}`}>
                  <span className={`max-w-[85%] text-center leading-relaxed ${l.hint ? "text-[10.5px] text-ink-soft/55" : "text-[11.5px] text-ink-soft/80"}`}>
                    {l.text}
                  </span>
                </div>
              );
            const me = l.who === "me";
            // 同一人连续发言合并成一组：只在首条显示头像，间距收紧
            const first = lines[i - 1]?.who !== l.who;
            return (
              <div key={i} className={`flex items-start gap-2.5 ${me ? "flex-row-reverse" : ""} ${first ? "pt-1.5" : "!mt-1"}`}>
                <div className="w-[34px] shrink-0">
                  {first && (me
                    ? <Avatar src={game?.player.avatar || undefined} name={game?.player.name ?? "我"} size={34} square editable={false} />
                    : <Avatar src={npc?.avatar || undefined} name={name} size={34} square editable={false} />)}
                </div>
                <div className={me ? `${BUBBLE} dlg-bubble-me ${first ? "rounded-tr-md" : ""} bg-gradient-to-r from-[var(--jade)] to-[var(--coral)] font-medium text-white shadow-sm` : `${BUBBLE} ${NPC_BUBBLE} ${first ? "rounded-tl-md" : ""}`}>
                  {me ? l.text : <Gesture text={l.text} />}
                </div>
              </div>
            );
          })}

          {busy && (
            <div className={`flex items-start gap-2.5 ${lines[lines.length - 1]?.who === "npc" ? "!mt-1" : "pt-1.5"}`}>
              <div className="w-[34px] shrink-0">
                {lines[lines.length - 1]?.who !== "npc" && <Avatar src={npc?.avatar || undefined} name={name} size={34} square editable={false} />}
              </div>
              {live ? (
                <div className={`${BUBBLE} ${NPC_BUBBLE} rounded-tl-md`}><Gesture text={live} /></div>
              ) : (
                <div className="min-w-0 max-w-[78%]">
                  <div className={`${NPC_BUBBLE} inline-flex items-center gap-1 rounded-2xl rounded-tl-md px-3.5 py-3`} aria-label={thinking ? `${name} 在想` : `${name} 正在回应`}>
                    {[0, 150, 300].map((d) => <span key={d} className="h-1.5 w-1.5 animate-bounce rounded-full bg-ink-soft/50" style={{ animationDelay: `${d}ms` }} />)}
                  </div>
                  {thinkText && (
                    <p className="mt-1.5 max-h-24 overflow-y-auto whitespace-pre-wrap border-l-2 border-line pl-2.5 text-[11px] italic leading-relaxed text-ink-soft/70">
                      {thinkText.slice(-400)}
                    </p>
                  )}
                </div>
              )}
            </div>
          )}
          <div ref={endRef} />
        </div>

        {/* 底部：联系/互动/神态合成一条快捷轨 + 输入栏；结束交谈只留顶栏关闭 */}
        <footer className="border-t border-line/55 bg-paper-2/85 px-3.5 pb-3 pt-2 sm:px-5">
          <div className="talk-quick mb-2 flex items-center gap-1.5 overflow-x-auto pb-0.5">
            {rel !== "friend" && (
              <button
                type="button"
                onClick={applyWx}
                disabled={rel === "pending" || busy}
                title={rel === "pending" ? pendingLabel : undefined}
                className="inline-flex shrink-0 items-center gap-0.5 rounded-full border border-jade/35 bg-jade/[0.08] px-2.5 py-1 text-[11px] font-semibold text-jade-deep transition hover:bg-jade/15 disabled:opacity-45"
              >
                {rel !== "pending" && <span aria-hidden="true">＋</span>}
                <span>{rel === "pending" ? pendingLabel : "添加联系"}</span>
              </button>
            )}
            {(ancient ? INTERACTS_ANCIENT : INTERACTS_MODERN).map((act) => (
              <button
                key={act}
                type="button"
                disabled={busy}
                onClick={() => sayText(`（${act}）`)}
                className="inline-flex shrink-0 rounded-full border border-line/70 bg-paper/70 px-2.5 py-1 text-[11px] font-medium text-ink-soft transition hover:border-jade/35 hover:text-jade-deep disabled:opacity-50"
              >
                {act}
              </button>
            ))}
          </div>

          {gesturesOpen && (
            <div id={gesturesId} role="group" aria-label="神态" className="talk-quick mb-2 flex items-center gap-1.5 overflow-x-auto pb-0.5">
              {GESTURES.map((gesture) => (
                <button
                  key={gesture}
                  type="button"
                  disabled={busy}
                  onClick={() => {
                    setDraft((text) => `（${gesture}）${text}`);
                    setGesturesOpen(false);
                    inputRef.current?.focus();
                  }}
                  className="inline-flex shrink-0 rounded-full border border-jade/25 bg-jade/[0.06] px-2.5 py-1 text-[11px] text-jade-deep transition hover:bg-jade/12 disabled:opacity-50"
                >
                  {gesture}
                </button>
              ))}
            </div>
          )}

          <div className="talk-composer flex items-center gap-1.5 p-1.5">
            <button
              type="button"
              aria-expanded={gesturesOpen}
              aria-controls={gesturesOpen ? gesturesId : undefined}
              aria-label="选择神态"
              disabled={busy}
              onClick={() => setGesturesOpen((open) => !open)}
              className={`h-8 shrink-0 rounded-full border px-2.5 text-[12px] font-semibold transition disabled:opacity-50 ${
                gesturesOpen
                  ? "border-jade/45 bg-jade/10 text-jade-deep"
                  : "border-line text-jade-deep hover:bg-jade/10"
              }`}
            >
              神态
            </button>
            <input
              ref={inputRef}
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.nativeEvent.isComposing) say();
              }}
              aria-label={`对${name}说的话`}
              placeholder={ancient ? `与${name}说些什么…` : `对${name}当面说点什么…`}
              disabled={busy}
              className="talk-input min-w-0 flex-1 border-0 bg-transparent px-2 py-1.5 text-[13.5px] text-ink placeholder:text-ink-soft/60 outline-none focus:outline-none focus:ring-0 disabled:opacity-50"
            />
            <button
              type="button"
              onClick={say}
              disabled={busy || !draft.trim()}
              aria-label="发送"
              className="send-btn flex h-8 shrink-0 items-center gap-1 rounded-full px-3.5 text-[12.5px] font-bold transition disabled:opacity-35"
            >
              <span>{ancient ? "开口" : "说"}</span>
              {!ancient && <IconSend />}
            </button>
          </div>
        </footer>
      </div>
    </div>,
    romancePortalRoot()!,
  );
}

const BUBBLE = "max-w-[78%] whitespace-pre-wrap break-words rounded-2xl px-3.5 py-2 text-[13.5px] leading-[1.7]";
const NPC_BUBBLE = "border border-line/70 bg-paper/95 text-ink shadow-[0_4px_14px_-8px_rgba(30,20,35,0.12)]";

/* 当面气泡分色：说出口的话（「」『』“…”）保持正文色；旁白解析 / 括号神态用灰色。
 * 无引号时：长段第三人称描写按旁白灰显，短句口语仍作台词。 */
const TALK_QUOTE_RE = /(「[^「」]*」|『[^『』]*』|“[^“”]*”)/g;
function isTalkSpeech(part: string): boolean {
  if (/^[「『]/.test(part)) return true;
  if (/^“/.test(part) && /”$/.test(part)) return part.length > 4; // “腾”等拟声仍按旁白
  return false;
}
function looksLikeTalkNarration(text: string): boolean {
  const bare = text.replace(/[（(][^）)]*[）)]/g, "").replace(/\s+/g, "").trim();
  if (!bare) return true; // 只剩括号神态
  if (/(?:他|她)(?:正|在|把|将|看|听|笑|点|递|站|坐|走|望|抬|低|皱|拢|转|放|退|捏|立|没|随)/.test(bare)) return true;
  return bare.length >= 40; // 当面旁白常见长段客观描写
}
function Gesture({ text }: { text: string }) {
  const parts = text.split(TALK_QUOTE_RE).filter(Boolean);
  const hasSpeech = parts.some(isTalkSpeech);
  if (!hasSpeech) {
    const narr = looksLikeTalkNarration(text);
    return (
      <>
        {text.split(/([（(][^（）()]*[）)])/).map((part, i) =>
          /^[（(].*[）)]$/.test(part) || narr ? (
            <span key={i} className="text-ink-soft">{part}</span>
          ) : (
            part
          ),
        )}
      </>
    );
  }
  return (
    <>
      {parts.map((part, i) =>
        isTalkSpeech(part) ? (
          <span key={i}>{part}</span>
        ) : (
          <span key={i} className="text-ink-soft">{part}</span>
        ),
      )}
    </>
  );
}
