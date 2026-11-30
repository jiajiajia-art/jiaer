import { npcFactionOf } from "../game/factions";
import { LIVE_PERSON_BY_ID as PERSON_BY_ID_FAC } from "../mods/registry";
import { liveTerm as T } from "../mods/live";
import { useEffect, useState, type ReactNode } from "react";
import { useGame } from "../store/gameCtx";
import type { Npc } from "../lib/types";
import { Avatar, Chip, Modal } from "./ui";
import { COMPANIES, companyMeta } from "../worlds/star2005/content";
import { worldPersonById as profileOf } from "../mods/registry";
import { contactsCfg, contactsTitle, groupContactsByStage, metricKey, visibleContactMetrics, type ContactIcon as ContactIconKind, type ContactSrc } from "../game/contacts";
import ContactIcon from "./ContactIcon";
import IndustryPageHeader from "./IndustryPageHeader";
import CustomPersonModal from "./CustomPersonModal";
import PersonProfile from "./PersonProfile";
import { affiliationOf } from "./personFields";
import { takePendingPerson } from "../lib/openPerson";

export { openPerson } from "../lib/openPerson";

const TONE_VAR: Record<string, string> = { jade: "var(--jade)", coral: "var(--coral)", gold: "var(--gold)", danger: "var(--danger)", "ink-soft": "var(--ink-soft)", ink: "var(--ink-soft)" };

type CardMetric = { key: string; icon: ContactIconKind; value: number; tone?: string };
const Metric = ({ icon, value, tone }: Omit<CardMetric, "key">) => (
  <span className="inline-flex items-center gap-0.5 text-[11px] font-semibold tabular-nums" style={{ color: TONE_VAR[tone || "ink-soft"] || TONE_VAR["ink-soft"] }}>
    <ContactIcon name={icon} size={11} />
    {value}
  </span>
);

const LIST = "grid grid-cols-1 gap-2 sm:grid-cols-2";
const PersonCard = ({ name, avatar, sub, chip, metrics, dead, dating, onClick }: {
  name: string; avatar?: string; sub?: string; chip?: ReactNode; metrics?: CardMetric[]; dead?: boolean; dating?: boolean; onClick: () => void;
}) => (
  <button type="button" onClick={onClick} className={`flex w-full items-center gap-2.5 rounded-[var(--radius-ui)] border border-line bg-paper px-2.5 py-2 text-left shadow-[var(--shadow-ui)] transition hover:border-coral/40 ${dead ? "opacity-70" : ""}`}>
    <div className={`shrink-0 ${dead ? "grayscale" : ""}`}>
      <Avatar src={avatar} name={name} size={40} square />
    </div>
    <div className="min-w-0 flex-1">
      <div className="flex items-center gap-1.5">
        <p className="min-w-0 truncate text-[13.5px] font-bold text-ink">{name}</p>
        {chip}
        {!dead && dating && !chip && <Chip tone="coral">恋人</Chip>}
      </div>
      {sub && <p className="mt-0.5 truncate text-[11.5px] text-ink-soft">{sub}</p>}
      {metrics && metrics.length > 0 && (
        <div className="mt-1 flex flex-wrap gap-x-2 gap-y-0.5">
          {metrics.map((m) => <Metric key={m.key} icon={m.icon} value={m.value} tone={m.tone} />)}
        </div>
      )}
    </div>
  </button>
);

const GroupHead = ({ label, count }: { label: string; count: number }) => (
  <div className="mb-1 flex items-center gap-1.5 px-0.5">
    <p className="text-[12px] font-bold text-ink-soft">{label}</p>
    <span className="text-[11px] tabular-nums text-ink-soft/70">{count}</span>
  </div>
);

export default function NpcTab() {
  const { game } = useGame();
  const [sel, setSel] = useState<string | null>(() => takePendingPerson());
  useEffect(() => {
    const on = (e: Event) => { setSel((e as CustomEvent<string>).detail); };
    const onClose = () => setSel(null);
    window.addEventListener("star:openperson", on);
    // 功能注释：表白/亲密回主剧情时关掉人物档案弹窗
    window.addEventListener("star:closeperson", onClose);
    return () => {
      window.removeEventListener("star:openperson", on);
      window.removeEventListener("star:closeperson", onClose);
    };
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

  // 功能注释：点开人物一律弹窗，与其它入口共用 PersonProfile，避免两套档案界面
  const detail: ReactNode = npc ? (
    <Modal panelClassName="ui-dialog-game npc-tab" title="人物档案" titleIcon={false} onClose={() => setSel(null)}>
      <PersonProfile pid={npc.id} name={npc.name} known={metSet.has(npc.id)} />
    </Modal>
  ) : null;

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
  // 功能注释：娱乐圈池里已结识的才进友好度分组；未结识不在此列表计数提示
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

  const Card = ({ e }: { e: Entry }) => {
    const metrics: CardMetric[] = shownMetrics.flatMap((m) => {
      const v = e.vals(m.src);
      return v === undefined || Number.isNaN(v) ? [] : [{ key: metricKey(m.src), icon: m.icon, value: Math.round(v), tone: m.tone }];
    });
    return (
      <PersonCard
        onClick={() => setSel(e.id)}
        name={e.name} avatar={e.avatar} dead={e.dead} dating={e.dating}
        chip={e.dead ? <Chip tone="danger">已故</Chip> : e.dating ? <Chip tone="coral">恋人</Chip> : null}
        sub={e.sub}
        metrics={metrics}
      />
    );
  };

  return (
    <div className="npc-tab w-full pb-4">
      {/* 功能注释：人脉刊头不用 compact，顶部栏留足高度，避免标题贴顶 */}
      <IndustryPageHeader
        title={contactsTitle()}
        en="CONTACTS"
        subtitle={cfg.subtitle?.trim() || undefined}
        action={
          <button
            onClick={() => setAddOpen(true)}
            aria-label="添加人物"
            className="flex h-9 items-center gap-0.5 rounded-full border border-line bg-paper/80 px-3 text-[12.5px] font-semibold text-ink transition hover:border-coral hover:text-coral"
          >
            <span className="text-[15px] leading-none">＋</span>添加
          </button>
        }
      />
      {addOpen && <CustomPersonModal onClose={() => setAddOpen(false)} />}
      {detail}

      <div className="mx-auto max-w-2xl px-3.5 pt-2.5">
        {entries.length === 0 ? (
          <div className="rounded-[var(--radius-ui)] border border-dashed border-line px-4 py-8 text-center">
            {/* 功能注释：空态只说温柔一句，不报「还有 N 人尚未结识」计数 */}
            <p className="text-[13.5px] font-semibold text-ink">暂无认识的人</p>
            <p className="mt-1.5 text-[12px] leading-relaxed text-ink-soft">在世界里遇见之后，他们会出现在这里。</p>
          </div>
        ) : (
          <div className="space-y-3">
            {grouped.map((g) => (
              <section key={g.stage.id}>
                <GroupHead label={g.stage.label} count={g.people.length} />
                <div className={LIST}>
                  {g.people.map((e) => <Card key={e.id} e={e} />)}
                </div>
              </section>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
