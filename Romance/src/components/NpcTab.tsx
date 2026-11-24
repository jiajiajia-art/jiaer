import { npcFactionOf } from "../game/factions";
import { LIVE_PERSON_BY_ID as PERSON_BY_ID_FAC } from "../mods/registry";
import { liveTerm as T } from "../mods/live";
import { ProfileTabs } from "./personFields";
import { ageLabel, birthdayLabel, ownField } from "../lib/npcIdentity";
import { useEffect, useState, type ReactNode } from "react";
import { useGame } from "../store/gameCtx";
import { bridgeEnabled, bridgeModes, bridgePerDay, type BridgeMode } from "../game/bridge";
import type { Npc } from "../lib/types";
import { affinityLevel, Avatar, Chip, Modal, SectionHead } from "./ui";
import { IconExternal, IconHeart, IconSend, IconUsers } from "../lib/icons";
import { ActionTile } from "./personFields";
import Wedding from "./Wedding";
import { canConfess, relOf } from "../game/relations";
import { ROMANCE_ARCS, arcView, canRomance, hasPartner, romanceFixedOff, isFamilyNpc } from "../game/logic";
import { MOVIE_TITLES, COMPANIES, companyMeta, creditsOf, romanticCapOf, type FamilyRef } from "../worlds/star2005/content";
import { feature, getWorldNpcs, worldPersonById as profileOf } from "../mods/registry";
import { locOf } from "../game/mud";
import { contactsCfg, contactsTitle, groupContactsByStage, metricKey, visibleContactMetrics, type ContactIcon as ContactIconKind, type ContactSrc, type ContactStage } from "../game/contacts";
import ContactIcon from "./ContactIcon";
import { FAMILY_NPC_IDS } from "../game/family";
import { CreditsList, WorksChips, ProfileRelations, ProfileGroup, BondMeterRow, ProfileBio, ProfileMemory, affiliationOf, relationRefsOf } from "./personFields";
import IndustryPageHeader from "./IndustryPageHeader";
import CustomPersonModal from "./CustomPersonModal";
import PersonProfile from "./PersonProfile";
import { NpcDiary, NpcCgStrip } from "./DiaryCg";
import { onClearPlayerMemory } from "../lib/saveScope";

/* 关系维度 → 语义色 */
const DIM_TONE: Record<string, string> = { 信任: "jade", 爱慕: "coral", 友善: "gold", 敌意: "danger", 好感: "jade", 心动: "coral", 私人信任: "jade", 近况心情: "gold" };
const TONE_VAR: Record<string, string> = { jade: "var(--jade)", coral: "var(--coral)", gold: "var(--gold)", danger: "var(--danger)", "ink-soft": "var(--ink-soft)", ink: "var(--ink-soft)" };
const UNKNOWN = "尚未得知";
/* 情感线在人物页只显示进度与提示；这一段的经历和确认关系都在线下见面时进行（地图上见到 TA、点 TA） */
const arcHint = (today: boolean) => today ? "今天你们已经经历过一段了，留点余味，改天再见。" : "时机到了。这一段要当面经历——去 TA 常在的地方，见到 TA 时点 TA 就能展开。";
const DATING_HINT = "火候到了。这句话要当面说——见到 TA 时点 TA，就能确认关系。";

/* 统一字段行：标签 + 值（缺省显示「尚未得知」，不泄露后台真相） */
function Field({ label, children }: { label: string; children?: ReactNode }) {
  const empty = children === undefined || children === null || children === "" || (Array.isArray(children) && children.length === 0);
  return (
    <div className="flex gap-2 py-0.5 text-[13px]">
      <span className="w-16 shrink-0 text-ink-soft">{label}</span>
      <span className="min-w-0 flex-1 break-words text-ink">{empty ? <span className="text-ink-soft/70">{UNKNOWN}</span> : children}</span>
    </div>
  );
}

/* 统一分节：终端平铺分节标题 + 内容（无卡片外框） */
function Section({ title, code, children }: { title: string; code?: string; children: ReactNode }) {
  return (
    <section>
      <SectionHead code={code} cn={title} />
      {children}
    </section>
  );
}

/* 极简人物行：头像 + 名字 / 阶段词 + 一行身份 · 所属；右侧是作者在人物上方配的卡片数值（条数不限、可隐藏） */
export type CardMetric = { key: string; icon: ContactIconKind; value: number; tone?: string };
function PersonCard({ onClick, name, avatar, chip, sub, metrics, dead, dating }: {
  onClick: () => void; name: string; avatar?: string; chip: ReactNode; sub: string; metrics: CardMetric[]; dead?: boolean; dating?: boolean;
}) {
  return (
    <button onClick={onClick} className="group flex w-full items-center gap-3 px-3 py-2.5 text-left transition hover:bg-paper-2 active:bg-paper-2">
      <div className={`relative shrink-0 ${dead ? "opacity-50 grayscale" : ""}`}>
        <Avatar src={avatar} name={name} size={40} editable={false} />
        {dating && (
          <span className="absolute -bottom-1 -right-1 flex h-4 w-4 items-center justify-center rounded-full bg-coral text-white ring-2 ring-paper-2">
            <IconHeart width={9} height={9} />
          </span>
        )}
      </div>
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-1.5">
          <p className="truncate text-[14px] font-bold text-ink">{name}</p>
          {chip}
        </div>
        <p className="mt-0.5 truncate text-[11.5px] text-ink-soft">{sub}</p>
      </div>
      {metrics.map((m) => (
        <span key={m.key} className="flex shrink-0 items-center gap-1 text-[12px] font-semibold tabular-nums"
          style={{ color: m.value < 0 ? "var(--danger)" : TONE_VAR[m.tone ?? "jade"] ?? "var(--ink-soft)" }}>
          <ContactIcon kind={m.icon} />{m.value}
        </span>
      ))}
      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden className="shrink-0 text-ink-soft/35"><path d="m9 18 6-6-6-6" /></svg>
    </button>
  );
}
const LIST = "ui-list";
/** 功能注释：关系档位小说明，列表分区要有叙述，不只贴标签 */
function stageHint(stage: ContactStage): string {
  if (stage.min >= 65) return "情意渐深，往来已不同于寻常点头之交。";
  if (stage.min >= 40) return "彼此熟悉，说话做事都更自在。";
  if (stage.min >= 20) return "开始有好感，愿意多留心对方几分。";
  if (stage.min >= 1) return "认得脸、打过招呼，交情尚浅。";
  if (stage.min >= 0) return "萍水相逢，一面之缘或刚刚结识。";
  if (stage.min >= -39) return "心里有刺，相处时难免别扭。";
  return "积怨已深，见面也多半不愉快。";
}
const GroupHead = ({ label, count, hint }: { label: string; count: number; hint?: string }) => (
  <div className="mb-1.5 px-1">
    <p className="ui-label">{label}<span className="ml-1.5 font-medium tabular-nums text-ink-soft/60">{count}</span></p>
    {hint ? <p className="mt-0.5 text-[11.5px] leading-snug text-ink-soft/80">{hint}</p> : null}
  </div>
);

/* 从别处（如娱乐圈页）直接打开某人的人物详情：记下目标并切到「人脉」 */
let pendingPerson: string | null = null;
onClearPlayerMemory(() => { pendingPerson = null; }); // 切档：丢弃指向上一局人物的跳转
export function openPerson(id: string) {
  pendingPerson = id;
  window.dispatchEvent(new CustomEvent("star:openperson", { detail: id }));
  window.dispatchEvent(new CustomEvent("star:navtab", { detail: "npc" }));
}

/* 表白卡：好感与心动两条进度，达标才可表白；被世界规则拦截时说明原因 */
/* 牵线：主角促成当前人物与另一位人物之间的往来 */
function NpcBridge({ pid, name }: { pid: string; name: string }) {
  const { game, busy, simBridge } = useGame();
  const [other, setOther] = useState("");
  const [mode, setMode] = useState<BridgeMode>("");
  const [msg, setMsg] = useState("");
  if (!game?.sim) return null;
  // 功能注释：牵线入口属于游戏本体的关系玩法
  if (!feature("relationsPlay")) return null;
  const s = game.sim;
  const list = game.npcs.filter((n) => n.id !== pid && profileOf(n.id)?.status !== "dead");
  const modes = bridgeModes(), order = Object.keys(modes);
  // 功能注释：无创作者配置的牵线方式时不展示（引擎不再预置五种固定方式）
  if (!list.length || !bridgeEnabled() || !order.length) return null;
  const cur = modes[mode] ? mode : order[0];
  const spec = modes[cur];
  const perDay = bridgePerDay();
  const ra = s.rel?.[pid] ?? 0, rb = other ? s.rel?.[other] ?? 0 : 0;
  const used = s.flags?.[`bridge_d${s.day}`] ?? 0;
  const otherName = list.find((n) => n.id === other)?.name ?? "";
  const lack = !other ? "先选一位人物" : Math.min(ra, rb) < spec.need ? `需与两人好感都 ≥ ${spec.need}` : used >= perDay ? "今天的牵线次数用完了" : "";
  const fmt = (d: number) => `${d >= 0 ? "+" : ""}${d}`;
  return (
    <div className="rounded-2xl border border-line bg-paper p-3.5">
      <div className="mb-2.5 flex items-baseline gap-2">
        <p className="text-[13px] font-bold text-ink">牵线</p>
        <p className="min-w-0 flex-1 truncate text-[11px] text-ink-soft">让{name}与别人产生交集</p>
        <span className="shrink-0 text-[11px] tabular-nums text-ink-soft">今日 {used}/{perDay}</span>
      </div>
      <select aria-label="另一位人物" value={other} onChange={(e) => { setOther(e.target.value); setMsg(""); }} className="ui-input mb-2.5 w-full">
        <option value="">选择另一位人物…</option>
        {list.map((n) => <option key={n.id} value={n.id}>{n.name}{n.identity ? ` · ${n.identity.slice(0, 12)}` : ""}（好感 {s.rel?.[n.id] ?? 0}）</option>)}
      </select>
      <div role="radiogroup" aria-label="方式" className="mb-2 flex flex-wrap gap-1.5">
        {order.map((k) => {
          const on = k === cur, m = modes[k];
          return (
            <button key={k} type="button" role="radio" aria-checked={on} onClick={() => { setMode(k); setMsg(""); }}
              className={`rounded-full border px-3 py-1 text-[12px] font-semibold transition ${on ? (m.tone === "coral" ? "border-coral bg-coral/10 text-coral" : m.tone === "jade" ? "border-jade bg-jade/10 text-jade" : "border-ink bg-ink text-paper") : "border-line text-ink-soft hover:text-ink"}`}>
              {m.label}
            </button>
          );
        })}
      </div>
      <p className="mb-3 text-[11.5px] leading-relaxed text-ink-soft">
        {spec.desc} · 门槛好感 {spec.need} · 你与{name} {fmt(spec.fx[0])}{otherName ? `，与${otherName} ${fmt(spec.fx[1])}` : `，与对方 ${fmt(spec.fx[1])}`}
      </p>
      {msg && <p className="mb-2 text-[11.5px] text-danger">{msg}</p>}
      <button type="button" disabled={busy || !!lack} onClick={() => setMsg(simBridge(pid, other, cur))}
        className="w-full rounded-xl bg-ink py-2.5 text-[13px] font-bold text-paper transition active:scale-[0.99] disabled:cursor-not-allowed disabled:bg-paper-2 disabled:text-ink-soft">
        {lack || `${spec.label} · ${name} × ${otherName}`}
      </button>
    </div>
  );
}

/* 可攻略开关：默认开启；关闭后爱慕冻结。compact=名字旁一行（人物卡）；完整版带说明。
 * 家人 / 子女恒不可攻略；已确认关系的人不能关。颜色读皮肤 --coral。 */
function RomanceSwitch({ pid, arc, compact = false }: { pid: string; arc: boolean; compact?: boolean }) {
  const { game, setRomanceable } = useGame();
  const [why, setWhy] = useState("");
  if (!game?.sim) return null;
  const s = game.sim;
  const family = isFamilyNpc(pid);
  const fixed = romanceFixedOff(s, pid) && !family; // 只有子女锁死；家人可手动开启
  const on = canRomance(s, pid);
  const bound = hasPartner(s, pid) || !!s.spouses?.includes(pid);
  const hint = fixed
    ? "子女之间只有亲情，恒不可攻略"
    : family && !on
      ? "TA 是你的家人，默认只有亲情；打开后可发展恋爱线"
      : !on
      ? `TA 不会对你心动${arc ? "，情感线停在当前进度" : ""}；好感与信任照常发展`
      : bound
        ? "你们已确认关系，不能关闭"
        : arc
          ? "可推进专属情感线；关闭后 TA 不会再对你心动"
          : "TA 可能对你心动，好感与心动够了就能表白";
  const sw = fixed ? (
    <Chip>{family ? "亲情" : "恒不可攻略"}</Chip>
  ) : (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      aria-label="可攻略"
      disabled={on && bound}
      onClick={() => setWhy(setRomanceable(pid, !on))}
      className={`relative h-5 w-9 shrink-0 rounded-full transition disabled:cursor-not-allowed disabled:opacity-50 ${on ? "bg-coral" : "bg-line"}`}
    >
      <span className={`absolute left-0.5 top-0.5 h-4 w-4 rounded-full bg-paper shadow transition-transform ${on ? "translate-x-4" : ""}`} />
    </button>
  );
  if (compact) {
    return (
      <span className="inline-flex shrink-0 items-center gap-1.5 text-[11.5px] font-bold text-ink" title={why || hint}>
        <IconHeart width={13} height={13} className={on ? "text-coral" : "text-ink-soft"} aria-hidden />
        <span>可攻略</span>
        {sw}
      </span>
    );
  }
  return (
    <div className="flex items-center gap-3 rounded-[var(--radius-ui)] border border-line bg-paper px-3 py-2.5">
      <span className={`grid h-8 w-8 shrink-0 place-items-center rounded-full ${on ? "bg-coral/15 text-coral" : "bg-line/60 text-ink-soft"}`}>
        <IconHeart width={16} height={16} aria-hidden />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-sm font-bold text-ink">可攻略</span>
        <span className="mt-0.5 block text-xs leading-snug text-ink-soft">{why || hint}</span>
      </span>
      {sw}
    </div>
  );
}

export default function NpcTab() {
  const { game, setNpcAvatar, setRelValue, simContact, simConfess, busy } = useGame();
  const [sel, setSel] = useState<string | null>(() => { const p = pendingPerson; pendingPerson = null; return p; });
  useEffect(() => {
    const on = (e: Event) => { setSel((e as CustomEvent<string>).detail); pendingPerson = null; };
    window.addEventListener("star:openperson", on);
    return () => window.removeEventListener("star:openperson", on);
  }, []);
  const [addOpen, setAddOpen] = useState(false);
  if (!game) return null;
  const s = game.sim;
  const metSet = new Set(s.metPeople ?? []);
  const heroId = s.hero;
  // 艺人即 NPC：圈内艺人没有人脉条目时，就地合成一个，走同一套人物详情界面
  const starOf = (id?: string | null) => (id ? (s.npcs ?? []).find((x) => x.id === id) : undefined);
  const asNpc = (st: NonNullable<ReturnType<typeof starOf>>): Npc => ({
    id: st.id, name: st.name, age: "", identity: `${T("member")} · ${st.dir}`, relation: "同行", avatar: "", bio: "", mood: "",
    affinity: s.rel?.[st.id] ?? 0, dims: [], tags: [], attrs: [], affinityHistory: [], interactions: [],
  });
  const npc = game.npcs.find((n) => n.id === sel) ?? (starOf(sel) ? asNpc(starOf(sel)!) : undefined);
  // 功能注释：点开人物一律弹窗，人脉列表留在后面；未结识只出「？？？」说明
  let detail: ReactNode = null;
  if (npc && !metSet.has(npc.id)) {
    detail = (
      <Modal panelClassName="ui-dialog-game npc-tab" title="？？？" onClose={() => setSel(null)}>
        <PersonProfile pid={npc.id} known={false} />
      </Modal>
    );
  }

  else if (npc) {
    const pid = npc.id;
    const profile = profileOf(pid);
    const star = starOf(pid);
    const dead = profile?.status === "dead";
    const rx = relOf(s, pid);
    const isDating = s.dating === pid;
    const arc = ROMANCE_ARCS[pid];
    const view = arc ? arcView(s, pid) : null;
    const confess = canConfess(s, pid);
    const romanceOn = canRomance(s, pid); // 可攻略开关；家人 / 子女恒为 false
    const toward = (profile?.affTo ?? []).flatMap((r) => {
      if (!r || !Number.isFinite(r.value)) return [];
      const who = game.npcs.find((x) => x.id === r.id)?.name;
      return who ? [`对${who} ${Math.round(r.value)}`] : [];
    });
    // 功能注释：表白/婚礼/牵线是游戏本体，人物页直接给出入口
    const relationsPlayOn = feature("relationsPlay");
    const romanceFixed = romanceFixedOff(s, pid);

    // 性别：编辑器「人设」里明确选过的优先，其次内容池存的确定性数据；家人（无 profile）按父/母称谓落定，均无则留白
    const genderText: string | undefined =
      npc.persona?.gender ?? profile?.gender ?? star?.gender ?? (npc.relation === "父亲" ? "男" : npc.relation === "母亲" ? "女" : undefined);
    // 年龄：编辑器里改过的存档值优先，其次内容池存的数字，再次存档 / 家人档案里的 age；纯数字显示为「N 岁」，自由文本原样，缺则不展示该行
    const ageText = ageLabel(ownField(npc, "age", profile?.age ? String(profile.age) : undefined));
    const bioText = ownField(npc, "bio", profile?.bio);

    const isFamily = FAMILY_NPC_IDS.includes(pid as (typeof FAMILY_NPC_IDS)[number]);
    // 情感关系：统一取自人物关系网（只列明确设定的人物），不设结识门槛
    const rels = relationRefsOf(game, pid);

    // 亲属引用渲染：命中花名册者可点击跳转，否则纯文本；带备注附注
    const refList = (refs?: FamilyRef[] | FamilyRef | null): ReactNode => {
      const arr = Array.isArray(refs) ? refs : refs ? [refs] : [];
      if (arr.length === 0) return undefined;
      return (
        <span className="flex flex-wrap gap-1.5">
          {arr.map((r, i) => {
            const label = r.note ? `${r.name}（${r.note}）` : r.name;
            // 主角本人：跳转到「人物档案」页签
            if (r.id === "__player__") {
              return (
                <button
                  key={i}
                  onClick={() => window.dispatchEvent(new CustomEvent("star:navtab", { detail: "sim" }))}
                  className="rounded-sm border border-dashed border-jade/50 px-2 py-0.5 text-[12px] text-jade transition hover:bg-jade/10"
                >
                  {label} <IconExternal size={10} />
                </button>
              );
            }
            const target = r.id ? game.npcs.find((n) => n.id === r.id) ?? starOf(r.id) : undefined;
            return target ? (
              <button
                key={i}
                onClick={() => setSel(target.id)}
                className="rounded-sm border border-dashed border-jade/50 px-2 py-0.5 text-[12px] text-jade transition hover:bg-jade/10"
              >
                {label} <IconExternal size={10} />
              </button>
            ) : (
              <span key={i} className="rounded-sm border border-dashed border-line px-2 py-0.5 text-[12px] text-ink-soft">{label}</span>
            );
          })}
        </span>
      );
    };

    // 情感关系各行预渲染：确无记录者返回 undefined，格子淡显「暂无记录」
    const spouseRefsNode = refList(rels.现任);
    const parentsNode = refList(rels.父母);
    const childRefsNode = refList(rels.子女);

    // ═══ 人物详情：上下两块（人物卡 + 资料/情感），样式读皮肤变量 ═══
    const affinityPct = Math.round(((npc.affinity + 100) / 200) * 100);
    const cap = romanticCapOf(pid) || 100;
    const romPct = Math.max(0, Math.min(100, (rx.romantic / cap) * 100));
    const affil = isFamily ? "家人" : star ? companyMeta(star.companyId).name : affiliationOf(npc.identity);
    const quickFacts = [genderText, ageText, birthdayLabel(npc), affil].filter(Boolean);

    // 功能注释：资料 / 情感 两页签；能力只读作品配置；关系经营包含私下联系与表白
    const profileTabsNode = (
      <ProfileTabs tabs={[
        { id: "info", label: "资料", body: <div>
          <ProfileBio bio={bioText} />
          {/* 代表作只在有作品时出现（非娱乐圈模组、素人 NPC 没有作品，不留空栏） */}
          {(() => {
            const works = profile?.works?.map((x) => x.trim()).filter(Boolean) ?? (star ? [...new Set((star.works ?? []).map((w) => MOVIE_TITLES[w % MOVIE_TITLES.length]))] : []);
            if (!creditsOf(pid).length && !works.length) return null;
            return (
              <ProfileGroup title={profile?.worksLabel?.trim() || "代表作"}>
                <div className="py-2">
                  {creditsOf(pid).length > 0 ? (
                    <CreditsList
                      credits={creditsOf(pid)}
                      onOpenPerson={(id) => { if (game.npcs.some((n) => n.id === id)) setSel(id); }}
                    />
                  ) : (
                    <WorksChips works={works} plain={profile?.worksPlain} />
                  )}
                </div>
              </ProfileGroup>
            );
          })()}
          <NpcDiary pid={pid} />
          <NpcCgStrip pid={pid} />
        </div> },
        { id: "heart", label: "情感", body: <div>
          <ProfileRelations values={{ 现任: spouseRefsNode, 父母: parentsNode, 子女: childRefsNode }} noParents={rels.noParents} />
          {dead ? (
            <div className="space-y-2 pt-2.5">
              <p className="text-[13px] text-ink-soft">斯人已逝，档案就此封存。</p>
            </div>
          ) : (
            <div className="space-y-2.5 pt-2.5">
              {arc && romanceOn && <p className="mb-1 text-[11.5px] font-semibold text-gold">固定角色 · 专属情感长线</p>}
              <div className={`grid grid-cols-1 gap-2 ${relationsPlayOn ? "sm:grid-cols-2" : ""}`}>
                <ActionTile icon={IconSend} tone="coral" title={busy ? "生成中…" : "私下联系"} sub="约 TA 单独见面聊聊" onClick={() => simContact(pid, npc.name)} disabled={busy} />
                {relationsPlayOn && (
                  <ActionTile
                    icon={IconHeart}
                    tone="coral"
                    title="表白"
                    sub="与TA关系更进一步"
                    onClick={() => { if (confess.ok) simConfess(pid, npc.name); }}
                    disabled={!confess.ok || busy || !romanceOn || isDating}
                  />
                )}
              </div>
              <ProfileMemory pid={pid} button />
              {relationsPlayOn && game.npcs.some((n) => n.id === pid) && <NpcBridge pid={pid} name={npc.name} />}
              {arc && view && romanceOn && (
                <div className="mt-3 border-t border-dashed border-line pt-3">
                  <p className="mb-2 text-[12px] text-ink-soft">专属状态「{view.buff}」· 需长线经营，火候到了自会水到渠成。</p>
                  {view.stage ? (
                    <div>
                      <p className="mb-1.5 text-[14px] font-bold text-ink">第 {view.stage.id} 段 · {view.stage.name}</p>
                      {view.locked ? (
                        <p className="rounded-xl border border-dashed border-danger/40 bg-danger/[0.04] px-3 py-2 text-[13px] text-ink-soft">时机未到，你们的缘分还需要沉淀——继续经营名声与彼此的默契。</p>
                      ) : (
                        <p className="rounded-xl border border-dashed border-coral/40 bg-coral/[0.04] px-3 py-2 text-[13px] text-ink-soft">{arcHint(view.today)}</p>
                      )}
                    </div>
                  ) : isDating && relationsPlayOn ? (
                    <div className="space-y-2"><p className="text-center text-[12px] text-coral">状态「{view.buff}」生效中</p><Wedding pid={pid} name={npc.name} /></div>
                  ) : view.datingReady ? (
                    <p className="rounded-xl border border-dashed border-coral bg-coral/10 px-3 py-3 text-center text-[13px] text-coral">{DATING_HINT}</p>
                  ) : (
                    <p className="px-3 py-3 text-center text-[13px] text-ink-soft">剧情已推进完，但你们之间还差一点火候——再沉淀些名声与代表作，缘分自会成熟。</p>
                  )}
                </div>
              )}
              {!arc && romanceOn && isDating && relationsPlayOn && (
                <div className="mt-3 border-t border-dashed border-line pt-3">
                  <Wedding pid={pid} name={npc.name} />
                </div>
              )}
            </div>
          )}
        </div> },
      ]} />
    );

    // 功能注释：人物档案放进弹窗，关掉回到人脉列表，不再整页换成「返回人脉」
    detail = (
      <Modal panelClassName="ui-dialog-game npc-tab" title={npc.name} onClose={() => setSel(null)}>
      <div className="space-y-3">
        <section className={`rounded-[var(--radius-ui-lg)] border border-line bg-paper p-3.5 shadow-[var(--shadow-ui)] ${dead ? "opacity-80" : ""}`}>
          <div className="flex items-start gap-3.5">
            <div className={`shrink-0 ${dead ? "grayscale" : ""}`}>
              <Avatar src={npc.avatar} name={npc.name} size={72} square uploadDirectly onPick={dead ? undefined : (d) => setNpcAvatar(npc.id, d)} editable={!dead} />
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="min-w-0 truncate font-serif text-[22px] font-black leading-tight tracking-wide text-ink">{npc.name}</h2>
                {dead ? (
                  <Chip tone="danger">已故</Chip>
                ) : (
                  <RomanceSwitch key={pid} pid={pid} arc={!!arc} compact />
                )}
              </div>
              {(quickFacts.length > 0 || npc.identity) && (
                <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                  {genderText && (
                    <span className="rounded-full border border-line bg-paper-2 px-2.5 py-0.5 text-[11px] font-medium text-ink-soft">{genderText}</span>
                  )}
                  {(affil || npc.identity) && (
                    <span className="rounded-full border border-line bg-paper-2 px-2.5 py-0.5 text-[11px] font-medium text-ink-soft">{affil || npc.identity}</span>
                  )}
                  {ageText && (
                    <span className="rounded-full border border-line bg-paper-2 px-2.5 py-0.5 text-[11px] font-medium text-ink-soft">{ageText}</span>
                  )}
                  {!dead && isDating && <Chip tone="coral">恋人</Chip>}
                </div>
              )}
              {!dead && (
                <div className="mt-2.5 space-y-0.5 border-t border-line/70 pt-2">
                  <BondMeterRow
                    label="友好"
                    value={npc.affinity}
                    pct={affinityPct}
                    min={-100}
                    max={100}
                    onChange={(v) => setRelValue(pid, "friendship", v)}
                  />
                  {romanceOn ? (
                    <BondMeterRow
                      label="爱慕"
                      value={rx.romantic}
                      pct={romPct}
                      min={0}
                      max={cap}
                      onChange={(v) => setRelValue(pid, "romantic", v)}
                    />
                  ) : (
                    <div className="flex items-center gap-2 py-1 text-[12px] text-ink-soft">
                      <span className="w-8 shrink-0 font-bold text-ink">爱慕</span>
                      <span>{romanceFixed ? (isFamilyNpc(pid) ? "亲情 · 家人" : "子女亲情") : "不可攻略"}</span>
                    </div>
                  )}
                  {toward.length > 0 && (
                    <p className="pt-1 text-[12px] leading-relaxed text-ink-soft">{toward.join(" · ")}</p>
                  )}
                </div>
              )}
            </div>
          </div>
        </section>

        <div className="rounded-[var(--radius-ui-lg)] border border-line bg-paper p-3.5 shadow-[var(--shadow-ui)]">
          {profileTabsNode}
        </div>
      </div>
      </Modal>
    );
  }

  // 功能注释：已结识按友好度档位分组；创作者写过 / 花名册有档但未结识的，一律显示「？？？」神秘卡
  const known = game.npcs.filter((n) => metSet.has(n.id) && n.id !== heroId);

  const cfg = contactsCfg();
  type Entry = { id: string; name: string; avatar?: string; sub: string; rel: number; vals: (src: ContactSrc) => number | undefined; dead?: boolean; dating?: boolean };
  const npcEntries: Entry[] = known.map((n) => {
    const prof = profileOf(n.id);
    const org = npcFactionOf(n.id, PERSON_BY_ID_FAC[n.id]?.factionId)?.name || prof?.org?.trim() || affiliationOf(n.identity);
    return {
      id: n.id, name: n.name, avatar: n.avatar, rel: n.affinity,
      sub: [n.identity || "—", org].filter(Boolean).join(" · "),
      vals: (src) => src.kind === "rel" ? n.affinity
        : n.attrs.find((a) => a.key === src.key || a.label === src.label)?.value ?? n.dims.find((d) => d.label === src.label)?.value,
      dead: prof?.status === "dead", dating: s.dating === n.id,
    };
  });
  // 功能注释：娱乐圈池里已结识的才进友好度分组；未结识的并入下方「？？？」
  const knownIds = new Set(npcEntries.map((e) => e.id));
  const poolKnown: Entry[] = COMPANIES.length > 0
    ? (s.npcs ?? []).filter((n) => metSet.has(n.id) && !knownIds.has(n.id) && n.id !== heroId).map((n) => {
      const rel = s.rel?.[n.id] ?? 0;
      const org = companyMeta(n.companyId).name;
      return {
        id: n.id, name: n.name, rel,
        sub: [n.dir, org].filter(Boolean).join(" · "),
        vals: (src) => src.kind === "rel" ? rel : src.key === "fame" ? n.fame : src.kind === "stat" ? (n.stats as Record<string, number>)[src.key] : undefined,
      };
    })
    : [];
  const entries = [...npcEntries, ...poolKnown];
  const shownMetrics = visibleContactMetrics(cfg);
  const primary = shownMetrics[0];
  const sortVal = (e: Entry) => (primary ? e.vals(primary.src) : e.rel) ?? -Infinity;
  const grouped = groupContactsByStage(cfg, entries, (entry) => entry.rel)
    .map((group) => ({ ...group, people: [...group.people].sort((a, b) => sortVal(b) - sortVal(a)) }));

  // 未结识：创作者角色卡 + 花名册已有档但未结识 + 圈内未结识艺人
  const mysteryIds = new Set<string>();
  for (const p of getWorldNpcs()) {
    if (p.id === heroId || p.status === "dead" || metSet.has(p.id)) continue;
    mysteryIds.add(p.id);
  }
  for (const n of game.npcs) {
    if (n.id === heroId || metSet.has(n.id)) continue;
    mysteryIds.add(n.id);
  }
  if (COMPANIES.length > 0) {
    for (const n of s.npcs ?? []) {
      if (n.id === heroId || metSet.has(n.id)) continue;
      mysteryIds.add(n.id);
    }
  }
  const Card = ({ e, stage }: { e: Entry; stage?: ContactStage }) => {
    const metrics: CardMetric[] = shownMetrics.flatMap((m) => {
      const v = e.vals(m.src);
      return v === undefined || Number.isNaN(v) ? [] : [{ key: metricKey(m.src), icon: m.icon, value: Math.round(v), tone: m.tone }];
    });
    return (
      <PersonCard
        onClick={() => setSel(e.id)}
        name={e.name} avatar={e.avatar} dead={e.dead} dating={e.dating}
        chip={e.dead ? <Chip tone="danger">已故</Chip> : stage ? <Chip tone={stage.tone}>{stage.label}</Chip> : null}
        sub={e.sub}
        metrics={metrics}
      />
    );
  };

  return (
    <div className="npc-tab w-full pb-5">
      <IndustryPageHeader
        title={contactsTitle()}
        subtitle={cfg.subtitle ?? "CONTACTS"}
        action={<button onClick={() => setAddOpen(true)} aria-label="添加人物" className="flex h-8 items-center gap-1 rounded-[8px] border border-coral/40 bg-paper/80 px-2.5 text-[12px] font-bold text-coral transition hover:bg-coral/10"><span className="text-[15px] leading-none">＋</span>添加</button>}
      />
      {addOpen && <CustomPersonModal onClose={() => setAddOpen(false)} />}
      {detail}

      <div className="mx-auto max-w-2xl px-4 pt-3">

        {entries.length === 0 && mysteryIds.size === 0 ? (
          <p className="rounded-xl border border-dashed border-line bg-paper-2/40 px-4 py-4 text-center text-[12.5px] text-ink-soft">
            暂未结识任何人
          </p>
        ) : (
          <div className="space-y-4">
            {grouped.map((g) => (
              <section key={g.stage.id}>
                <GroupHead label={g.stage.label} count={g.people.length} hint={stageHint(g.stage)} />
                <div className={LIST}>
                  {g.people.map((e) => <Card key={e.id} e={e} stage={g.stage} />)}
                </div>
              </section>
            ))}
            {mysteryIds.size > 0 && (
              <div className="rounded-xl border border-line bg-paper-2/40 px-3.5 py-3">
                <GroupHead label="尚未结识" count={mysteryIds.size} hint="在世界中结识后，人物档案会显示在人脉里。" />
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
