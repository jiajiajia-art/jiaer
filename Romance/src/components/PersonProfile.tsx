import { npcFactionOf, setNpcFaction, syncFactions } from "../game/factions";
import { useState, type ReactNode } from "react";
import { relOf } from "../game/relations";
import { canRomance, romanceFixedOff, isFamilyNpc, hasPartner, ROMANCE_ARCS, arcView } from "../game/logic";
import { romanticCapOf, MOVIE_TITLES, creditsOf, companyMeta } from "../worlds/star2005/content";
import { ageLabel, birthdayLabel, moodLine, ownField } from "@/lib/npcIdentity";
import { useGame } from "../store/gameCtx";
import { Avatar, Chip, Modal } from "./ui";
import { feature, LIVE_PERSON_BY_ID as PERSON_BY_ID, worldPersonById as profileOf } from "../mods/registry";
import { IconHeart, IconPencil, IconVolume } from "../lib/icons";
import { speakOut, voiceOf } from "./phone/screenShare";
import { bridgeEnabled, bridgeModes, bridgePerDay, type BridgeMode } from "../game/bridge";
import Wedding from "./Wedding";
import { NpcDiary, NpcCgStrip } from "./DiaryCg";
import { openPerson, resumeMainStory } from "../lib/openPerson";
import { NpcEditSheet } from "./FixedPersonPanel";
import {
  ActionTile,
  BondMeterRow,
  CreditsList,
  WorksChips,
  ProfileBio,
  ProfileGroup,
  ProfileRelations,
  ProfileTabs,
  RelRefChips,
  affiliationOf,
  relationRefsOf,
  ProfileMemory,
} from "./personFields";

const arcHint = (today: boolean) =>
  today ? "今天你们已经经历过一段了，留点余味，改天再见。" : "时机到了。这一段要当面经历——去 TA 常在的地方，见到 TA 时点 TA 就能展开。";
const DATING_HINT = "火候到了。这句话要当面说——见到 TA 时点 TA，就能确认关系。";

/** 牵线：主角促成当前人物与另一位人物之间的往来 */
function NpcBridge({ pid, name }: { pid: string; name: string }) {
  const { game, busy, simBridge } = useGame();
  const [other, setOther] = useState("");
  const [mode, setMode] = useState<BridgeMode>("");
  const [msg, setMsg] = useState("");
  if (!game?.sim) return null;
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

/**
 * 功能注释：人物档案弹窗主体——上下两块，色/描边/圆角一律读皮肤变量。
 * 上：头像 + 名 + 可攻略 + 身份标签 + 爱慕/好感 + 心境气泡；下：资料 / 情感 页签。
 * 人脉 / 场景结识 / 文本链点开一律走本组件，避免两套界面。
 */
export default function PersonProfile({ pid, name, known = true, encounterLabel = "陌生人", showEncounterAvatar = false, children }: { pid: string; name?: string; known?: boolean; encounterLabel?: string; showEncounterAvatar?: boolean; children?: ReactNode }) {
  const { game, commitGame, setNpcAvatar, setRomanceable, setRelValue, simConfess, simIntimate, busy } = useGame();
  const [editOpen, setEditOpen] = useState(false);
  if (!game) return null;
  const s = game.sim;
  const wp = PERSON_BY_ID[pid];
  const profile = profileOf(pid);
  const n = game.npcs.find((x) => x.id === pid);
  const star = (s.npcs ?? []).find((x) => x.id === pid);
  const nm = name ?? n?.name ?? star?.name ?? wp?.name ?? "";
  const aff = n?.affinity ?? s.rel?.[pid] ?? 0;
  const rom = relOf(s, pid).romantic;
  const cap = romanticCapOf(pid) || 100;
  const gender = n?.persona?.gender ?? profile?.gender ?? star?.gender ?? wp?.gender ?? (n?.relation === "父亲" ? "男" : n?.relation === "母亲" ? "女" : undefined);
  const age = ageLabel(ownField(n, "age", profile?.age ? String(profile.age) : undefined));
  const avatar = known ? n?.avatar : undefined;
  const bio = ownField(n, "bio", n?.persona?.text?.trim() || profile?.bio || wp?.bio);
  const affil = affiliationOf(n?.identity) || (n?.identity || (star ? companyMeta(star.companyId).name : undefined) || wp?.role);
  // 功能注释：身份作副标题；年龄+生日合成一枚芯片，避免顶栏标签过碎
  const birthday = n ? birthdayLabel(n) : undefined;
  const ageBirth = [age, birthday].filter(Boolean).join(" · ");
  const tags = [gender, ageBirth || undefined].filter(Boolean) as string[];
  const compactCard = showEncounterAvatar;
  // 功能注释：所属势力只读作者在人物卡选的真实势力，不从身份文字推断
  const fac = npcFactionOf(pid, wp?.factionId);
  const catchphrase = known ? wp?.catchphrase?.trim() : undefined;
  const mood = n?.mood == null ? undefined : moodLine({ mood: n.mood, affinity: aff });
  const factionList = (game?.factions ?? []).filter((f) => f.name?.trim());
  const romanceOn = canRomance(s, pid);
  const romanceFixed = romanceFixedOff(s, pid);
  const family = isFamilyNpc(pid);
  const bound = hasPartner(s, pid) || !!s.spouses?.includes(pid);
  const rels = relationRefsOf(game, pid);
  // 功能注释：表白入口属于游戏本体的关系玩法
  const relationsPlayOn = feature("relationsPlay");
  const dead = profile?.status === "dead";
  const isDating = s.dating === pid;
  const isSpouse = !!s.spouses?.includes(pid);
  // 功能注释：孕育与亲密已是本体常驻，不依赖孕育包
  const canIntimate = romanceOn && (isDating || isSpouse);
  const arc = ROMANCE_ARCS[pid];
  const view = arc ? arcView(s, pid) : null;
  const dossierFull = !showEncounterAvatar;

  const toggleRomance = () => {
    if (romanceFixed || (romanceOn && bound)) return;
    setRomanceable(pid, !romanceOn);
  };

  if (!known) {
    // 功能注释：未结识也优先用外观称呼；没有则用档案名，避免标题直接写「陌生人」
    const meetLabel = (() => {
      const enc = String(encounterLabel || "").trim();
      if (enc && enc !== "陌生人" && !/^陌生/.test(enc)) return enc;
      return nm || "陌生人";
    })();
    return (
      <div className={children ? "space-y-2.5 rounded-[var(--radius-ui-lg)] border border-line bg-paper p-3.5 shadow-[var(--shadow-ui)]" : "flex flex-col gap-3 pt-1"}>
        <section className={children ? undefined : "rounded-[var(--radius-ui-lg)] border border-line bg-paper p-3.5 shadow-[var(--shadow-ui)]"}>
          <div className="flex items-start gap-3.5">
            {showEncounterAvatar && n?.avatar ? (
              <Avatar
                src={n.avatar}
                name={meetLabel}
                size={72}
                editable={false}
              />
            ) : (
              <div className="flex h-[72px] w-[72px] shrink-0 items-center justify-center overflow-hidden rounded-[var(--radius-ui)] border border-dashed border-line bg-paper-2">
                <p className="font-serif text-[28px] font-black text-ink-soft/60">？</p>
              </div>
            )}
            <div className="min-w-0 flex-1">
              <p className="font-serif text-[22px] font-black text-ink">{meetLabel}</p>
              <Chip tone="gold">尚未结识</Chip>
            </div>
          </div>
        </section>
        <p className={`text-[13px] leading-[22px] text-ink/85 ${children ? "" : "rounded-[var(--radius-ui)] border border-line bg-paper/70 px-3.5 py-2.5"}`}>
          {showEncounterAvatar ? "点击「结识」后可查看人物档案。" : "你还没结识这位人物。见面并结识后可查看人物档案。"}
        </p>
        {children}
      </div>
    );
  }

  const works = profile?.works?.map((x) => x.trim()).filter(Boolean) ?? (star ? [...new Set((star.works ?? []).map((w) => MOVIE_TITLES[w % MOVIE_TITLES.length]))] : []);
  const creditList = creditsOf(pid);

  const avatarSize = compactCard ? 56 : 72;

  return (
    <div className={`rounded-[var(--radius-ui-lg)] border border-line bg-paper shadow-[var(--shadow-ui)] ${compactCard ? "space-y-2 p-3" : "space-y-2.5 p-3.5"} ${dead ? "opacity-80" : ""}`}>
      {/* ═══ 上块：人物卡 ═══ */}
      <section>
        <div className={`flex items-start ${compactCard ? "gap-2.5" : "gap-3.5"}`}>
          <div className={`flex shrink-0 items-center justify-center overflow-hidden rounded-[var(--radius-ui)] border border-line bg-paper-2 ${dead ? "grayscale" : ""}`} style={{ width: avatarSize, height: avatarSize }}>
            <Avatar
              src={avatar}
              name={nm}
              size={avatarSize}
              editable={Boolean(n) && !dead}
              onPick={n && !dead ? (dataUrl) => setNpcAvatar(pid, dataUrl) : undefined}
              uploadDirectly={!showEncounterAvatar}
              appearance={{ age, role: n?.identity }}
            />
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-1.5">
              <p className={`min-w-0 truncate font-serif font-black leading-tight text-ink ${compactCard ? "text-[18px]" : "text-[22px]"}`}>{nm}</p>
              {dead ? (
                <Chip tone="danger">已故</Chip>
              ) : romanceFixed ? (
                <Chip>{family ? "亲情" : "恒不可攻略"}</Chip>
              ) : (
                <label className="inline-flex shrink-0 items-center gap-1 text-[11px] font-bold text-ink">
                  <IconHeart width={12} height={12} className={romanceOn ? "text-coral" : "text-ink-soft"} aria-hidden />
                  <span>可攻略</span>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={romanceOn}
                    aria-label="可攻略"
                    disabled={romanceOn && bound}
                    onClick={toggleRomance}
                    className={`relative h-4 w-7 rounded-full transition disabled:cursor-not-allowed disabled:opacity-50 ${romanceOn ? "bg-coral" : "bg-line"}`}
                  >
                    <span className={`absolute left-0.5 top-0.5 h-3 w-3 rounded-full bg-paper shadow transition-transform ${romanceOn ? "translate-x-3" : ""}`} />
                  </button>
                </label>
              )}
              {!dead && isDating && <Chip tone="coral">恋人</Chip>}
              {/* 功能注释：局内改年龄 / 人设 / 关系网等统一走此入口，与菜单「人物」编辑器同一套 */}
              {dossierFull && n && !dead && (
                <button
                  type="button"
                  onClick={() => setEditOpen(true)}
                  className="inline-flex shrink-0 items-center gap-1 rounded-full border border-line bg-paper-2 px-2 py-0.5 text-[11px] font-semibold text-ink-soft transition hover:border-jade hover:text-jade"
                >
                  <IconPencil width={12} height={12} aria-hidden />
                  编辑
                </button>
              )}
            </div>
            {/* 功能注释：身份作副标题，不再单独占一枚长芯片 */}
            {affil ? <p className="mt-0.5 truncate text-[11.5px] text-ink-soft">{affil}</p> : null}
            {/* 功能注释：常用语——名字下方一句口头禅，点小喇叭用该人物音色朗读 */}
            {catchphrase && (
              <div className="mt-0.5 flex min-w-0 items-center gap-1.5">
                <p className="min-w-0 truncate text-[12px] italic text-ink-soft">「{catchphrase}」</p>
                <button
                  type="button"
                  onClick={() => speakOut(catchphrase, gender, pid, n?.persona?.ttsVoice || voiceOf(pid))}
                  aria-label="朗读常用语"
                  className="grid h-6 w-6 shrink-0 place-items-center rounded-full text-coral transition hover:bg-coral/10"
                >
                  <IconVolume width={14} height={14} aria-hidden />
                </button>
              </div>
            )}
            {/* 功能注释：作品有势力时显示所属；作者锁定则只读，否则玩家可改，改动写进存档 */}
            {factionList.length > 0 && (
              <label className="mt-1 flex items-center gap-1.5 text-[11.5px] text-ink-soft">
                <span className="shrink-0 font-semibold">所属势力</span>
                {wp?.factionLocked ? (
                  <span
                    aria-label="所属势力（已锁定）"
                    title="创作者已锁定，不可修改"
                    className={`min-w-0 max-w-[12rem] truncate rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${fac ? "border-jade/40 bg-jade/10 text-jade" : "border-line bg-paper-2 text-ink-soft"}`}
                  >
                    {fac?.name?.trim() || "无所属"}
                    <span className="ml-1 text-[10px] font-medium opacity-70">锁</span>
                  </span>
                ) : (
                  <select
                    value={fac?.id ?? ""}
                    aria-label="所属势力"
                    onChange={(e) => {
                      const next = setNpcFaction(game, pid, e.target.value || null);
                      syncFactions(next);
                      commitGame(next);
                    }}
                    className={`min-w-0 max-w-[12rem] truncate rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${fac ? "border-jade/40 bg-jade/10 text-jade" : "border-line bg-paper-2 text-ink-soft"}`}
                  >
                    <option value="">无所属</option>
                    {factionList.map((f) => <option key={f.id} value={f.id}>{f.name || "（未命名势力）"}</option>)}
                  </select>
                )}
              </label>
            )}
            {tags.length > 0 && (
              <div className="mt-1 flex flex-wrap gap-1">
                {tags.map((t) => (
                  <span key={t} className="rounded-full border border-line bg-paper-2 px-2 py-px text-[10.5px] font-medium text-ink-soft">
                    {t}
                  </span>
                ))}
              </div>
            )}
            {!dead && (
              <div className={`border-t border-line/70 ${compactCard ? "mt-1.5 space-y-0 pt-1.5" : "mt-2.5 space-y-0.5 pt-2"}`}>
                <BondMeterRow
                  label="友好"
                  value={aff}
                  pct={((aff + 100) / 200) * 100}
                  min={-100}
                  max={100}
                  bipolar
                  compact={compactCard}
                  glyph="leaf"
                  onChange={(v) => setRelValue(pid, "friendship", v)}
                />
                {romanceOn ? (
                  <BondMeterRow
                    label="爱慕"
                    value={rom}
                    pct={(rom / cap) * 100}
                    min={0}
                    max={cap}
                    compact={compactCard}
                    glyph="heart"
                    onChange={(v) => setRelValue(pid, "romantic", v)}
                  />
                ) : (
                  <div className={`flex items-center gap-2 text-ink-soft ${compactCard ? "py-0.5 text-[11px]" : "py-1 text-[12px]"}`}>
                    <span className={`shrink-0 font-bold text-ink ${compactCard ? "w-7" : "w-8"}`}>爱慕</span>
                    <span>{romanceFixed ? (family ? "亲情 · 家人" : "子女亲情") : "不可攻略"}</span>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
        {/* 功能注释：心境挂在头像卡下方用气泡展示，不塞进情感页底部 */}
        {mood && !dead && (
          <div className={`relative ${compactCard ? "mt-1.5" : "mt-2.5"}`}>
            <span className={`absolute rotate-45 border-l border-t border-line bg-paper-2 ${compactCard ? "-top-1 left-6 h-2.5 w-2.5" : "-top-1.5 left-7 h-3 w-3"}`} aria-hidden />
            <p className={`relative rounded-[var(--radius-ui)] border border-line bg-paper-2 leading-relaxed text-ink/85 ${compactCard ? "px-2.5 py-1.5 text-[12px]" : "px-3 py-2 text-[12.5px]"}`}>
              {mood}
            </p>
          </div>
        )}
      </section>

      {/* ═══ 下块：资料 / 情感 ═══ */}
      <section>
        <ProfileTabs
          compact={compactCard}
          tabs={[
            {
              id: "info",
              label: "资料",
              body: (
                <div>
                  <ProfileBio bio={bio} compact={compactCard} />
                  {/* 功能注释：人物档案不再展示「个人能力」栏；年龄/身份/人设等改动统一走顶部「编辑」 */}
                  {(creditList.length > 0 || works.length > 0) && (
                    <ProfileGroup title={profile?.worksLabel?.trim() || "代表作"}>
                      <div className="py-2">
                        {creditList.length > 0 ? (
                          <CreditsList credits={creditList} onOpenPerson={(id) => openPerson(id)} />
                        ) : (
                          <WorksChips works={works} plain={profile?.worksPlain} />
                        )}
                      </div>
                    </ProfileGroup>
                  )}
                  {/* 功能注释：日记改走情感页互动按钮，资料页只留 CG */}
                  {dossierFull && <NpcCgStrip pid={pid} />}
                </div>
              ),
            },
            {
              id: "heart",
              label: "情感",
              body: (
                <div>
                  <ProfileRelations
                    values={{
                      现任: rels.现任.length ? <RelRefChips refs={rels.现任} /> : undefined,
                      父母: rels.父母.length ? <RelRefChips refs={rels.父母} /> : undefined,
                      子女: rels.子女.length ? <RelRefChips refs={rels.子女} /> : undefined,
                    }}
                    noParents={rels.noParents}
                    compact={showEncounterAvatar}
                  />
                  {/* 功能注释：关系网改动统一走顶部「编辑」，资料页不再另挂入口 */}
                  {dead ? (
                    <div className="space-y-2 pt-2.5">
                      <p className="text-[13px] text-ink-soft">斯人已逝，档案就此封存。</p>
                    </div>
                  ) : dossierFull ? (
                    <>
                      <ProfileGroup title="关系经营" compact>
                        <p className="pb-1.5 text-[11px] leading-snug text-ink-soft">
                          好感靠当面交谈、手机消息与剧情选择慢慢养
                          {relationsPlayOn ? "；这里只保留表白与亲密。" : "；需要亲近时再点亲密。"}
                        </p>
                        <div className={`grid grid-cols-1 gap-2 py-0 ${relationsPlayOn ? "sm:grid-cols-2" : ""}`}>
                          {relationsPlayOn && (
                            <ActionTile
                              icon={IconHeart}
                              tone="coral"
                              title="表白"
                              sub="与TA关系更进一步"
                              onClick={() => {
                                // 功能注释：先关档案并回主剧情，事件弹窗叠在正文上；点「继续」即可接着玩
                                resumeMainStory();
                                simConfess(pid, nm);
                              }}
                              disabled={busy || !romanceOn}
                            />
                          )}
                          <ActionTile
                            icon={IconHeart}
                            tone="coral"
                            title={busy ? "生成中…" : "亲密"}
                            sub={canIntimate ? "共度亲密时光" : romanceOn ? "可能被拒绝" : "对方不可攻略"}
                            onClick={() => {
                              resumeMainStory();
                              simIntimate(pid, nm);
                            }}
                            disabled={busy || !romanceOn}
                          />
                        </div>
                      </ProfileGroup>
                      <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-2">
                        <NpcDiary pid={pid} button />
                        <ProfileMemory pid={pid} button />
                      </div>
                      {relationsPlayOn && game.npcs.some((x) => x.id === pid) && <div className="mt-2"><NpcBridge pid={pid} name={nm} /></div>}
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
                            <div className="space-y-2"><p className="text-center text-[12px] text-coral">状态「{view.buff}」生效中</p><Wedding pid={pid} name={nm} /></div>
                          ) : view.datingReady ? (
                            <p className="rounded-xl border border-dashed border-coral bg-coral/10 px-3 py-3 text-center text-[13px] text-coral">{DATING_HINT}</p>
                          ) : (
                            <p className="px-3 py-3 text-center text-[13px] text-ink-soft">剧情已推进完，但你们之间还差一点火候——再沉淀些名声与代表作，缘分自会成熟。</p>
                          )}
                        </div>
                      )}
                      {!arc && romanceOn && isDating && relationsPlayOn && (
                        <div className="mt-3 border-t border-dashed border-line pt-3">
                          <Wedding pid={pid} name={nm} />
                        </div>
                      )}
                    </>
                  ) : null}
                </div>
              ),
            },
          ]}
        />
      </section>

      {children}

      {editOpen && (
        <Modal panelClassName="ui-dialog-game" title={`编辑 · ${nm}`} titleIcon={false} onClose={() => setEditOpen(false)}>
          <NpcEditSheet key={pid} pid={pid} />
        </Modal>
      )}
    </div>
  );
}
