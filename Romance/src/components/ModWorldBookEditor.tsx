import { IconClose } from "../lib/icons";
import { useRef, useState } from "react";
import type { WorldBookEntry } from "../lib/types";
import { modeOf } from "../game/worldbookPick";
import { asTrimmedString } from "../lib/asTrimmedString";
import { keywordTexts } from "../lib/worldBookKeywords";
import { blankWorldBookEntry, withWorldBookDeps } from "../lib/worldBookDeps";
import WorldBookRules, { wbBadges } from "./WorldBookRules";
import { AuditBadge, AuditBar, AuditList, auditDomId } from "./EditorKit";
import { auditStory, issuesAt } from "../game/refAudit";

/* 模组编辑器 · 世界书（唯一设定入口）：名称 · 正文 · 关键词；地点/人物可选。
 * 详细设定 / 节日已并入此处；开新局写入本局世界书。 */
const inp = "min-w-0 w-full rounded-lg border border-line bg-paper px-2 py-1 text-[12.5px] text-ink outline-none focus:border-jade";
const btn = "rounded-full border border-line bg-paper px-2.5 py-1 text-[11.5px] font-semibold text-ink transition hover:border-jade hover:text-jade disabled:opacity-40";

function normalize(raw: unknown): WorldBookEntry[] {
  // 兼容数组 / {entries: [...]} / SillyTavern 的 {entries: {0: {...}}}
  const obj = raw as Record<string, unknown>;
  const list = Array.isArray(raw) ? raw : obj && typeof obj === "object" && obj.entries ? Object.values(obj.entries as object) : [];
  return list.flatMap((r) => {
    const e = r as Record<string, unknown>;
    const content = String(e.content ?? "").trim();
    if (!content) return [];
    const kw = (e.keywords ?? e.key ?? e.keys ?? []) as unknown;
    const keywords = (Array.isArray(kw) ? kw : String(kw).split(/[,，、\s]+/)).map(String).map((s) => s.trim()).filter(Boolean);
    const rooms = Array.isArray(e.bindRooms) ? e.bindRooms.map(String) : e.scope === "room" && e.scopeId ? [String(e.scopeId)] : [];
    const npcs = Array.isArray(e.bindNpcs) ? e.bindNpcs.map(String) : e.scope === "npc" && e.scopeId ? [String(e.scopeId)] : [];
    const base: WorldBookEntry = {
      id: String(e.id ?? blankWorldBookEntry().id).startsWith("wb_") ? String(e.id ?? blankWorldBookEntry().id) : blankWorldBookEntry().id,
      title: String(e.title ?? e.comment ?? e.name ?? keywords[0] ?? "导入条目"),
      keywords,
      content,
      enabled: e.enabled !== false && e.disable !== true,
      // 功能注释：导入未写 showInGame 时默认隐藏，避免旧条目突然对玩家可见
      showInGame: e.showInGame === true,
      constant: Boolean(e.constant),
      order: Number(e.order ?? 100) || 100,
      probability: Math.min(100, Math.max(0, Number(e.probability ?? 100))),
      ...(["keyword", "constant", "once"].includes(String(e.mode)) ? { mode: e.mode as WorldBookEntry["mode"] } : {}),
      ...(Number(e.duration) > 1 ? { duration: Math.trunc(Number(e.duration)) } : {}),
      ...(e.group ? { group: String(e.group) } : {}),
      ...(Number(e.weight) > 0 ? { weight: Number(e.weight) } : {}),
    };
    return [withWorldBookDeps(base, rooms, npcs)];
  });
}

export default function ModWorldBookEditor({ value, onChange, open, setOpen, npcs = [], rooms = [] }: { value?: WorldBookEntry[]; onChange: (v?: WorldBookEntry[]) => void; open: string | null; setOpen: (id: string | null) => void; npcs?: { id: string; name: string }[]; rooms?: { id: string; name: string }[] }) {
  const list = value ?? [];
  const [err, setErr] = useState("");
  const file = useRef<HTMLInputElement>(null);
  // 功能注释：草稿审计——绑定的人物/地点只认本作品传入的列表；列表为空时任何绑定都报「已不存在」，不借内置世界放行
  const audit = auditStory({ draft: true, worldBook: list, npcIds: npcs.map((n) => n.id), roomIds: rooms.map((r) => r.id), itemIds: [] });
  const issues = audit.issues.filter((issue) => issue.at?.startsWith("wb:"));
  const groups = Array.from(new Set(list.map((e) => asTrimmedString(e.group)).filter(Boolean)));
  const commit = (next: WorldBookEntry[]) => onChange(next.length ? next : undefined);
  const set = (id: string, p: Partial<WorldBookEntry>) => commit(list.map((e) => (e.id === id ? { ...e, ...p } : e)));

  const importFile = async (f?: File) => {
    if (!f) return;
    try {
      const got = normalize(JSON.parse(await f.text()));
      if (!got.length) throw new Error("没有可用条目");
      commit([...list, ...got]);
      setErr(`已导入 ${got.length} 条`);
    } catch (e) { setErr(`导入失败：${(e as Error).message}`); }
    if (file.current) file.current.value = "";
  };

  return (
    <div className="space-y-2.5">
      {/* 功能注释：创作向导里由 CSS 隐藏说明；首屏只讲「写什么」，细则收进条目折叠 */}
      <p className="wg-field-help text-[11px] leading-relaxed text-ink-soft">
        写名称、关键词和正文即可。对话里出现关键词会发给 AI；地点/人物与概率等在条目里按需展开。
      </p>
      <details className="wg-json-io group">
        <summary className="cursor-pointer list-none text-[11px] font-semibold text-ink-soft hover:text-jade">
          导入 / 导出 JSON
        </summary>
        <div className="mt-1.5 flex flex-wrap gap-1.5">
          <button type="button" className={btn} onClick={() => file.current?.click()}>导入</button>
          <button type="button" className={btn} disabled={!list.length} onClick={() => {
            const url = URL.createObjectURL(new Blob([JSON.stringify(list, null, 2)], { type: "application/json" }));
            Object.assign(document.createElement("a"), { href: url, download: "worldbook.json" }).click();
            URL.revokeObjectURL(url);
          }}>导出</button>
        </div>
      </details>
      <input ref={file} type="file" accept="application/json,.json" hidden onChange={(e) => importFile(e.target.files?.[0])} />
      {err && <p className="text-[11px] text-coral">{err}</p>}
      {issues.length > 0 && <AuditBar issues={issues} onJump={(at) => setOpen(at.slice(3))} />}
      {!list.length && (
        <p className="wg-story-empty rounded-xl px-3 py-3 text-center text-[12px] text-ink-soft">
          还没有条目 · 可写地图规则、势力背景、节日习俗等
        </p>
      )}

      {list.map((e) => {
        const isOpen = open === e.id;
        const title = asTrimmedString(e.title);
        const keys = keywordTexts(e.keywords);
        const body = asTrimmedString(e.content);
        return (
          <div key={e.id} id={auditDomId(`wb:${e.id}`)} className={`scroll-mt-3 rounded-lg border ${e.enabled ? "border-line" : "border-line/50 opacity-60"} bg-paper`}>
            <div className="flex items-center gap-2 px-2.5 py-2">
              <input type="checkbox" checked={e.enabled} onChange={(x) => set(e.id, { enabled: x.target.checked })} className="accent-jade" aria-label="启用" />
              <button type="button" className="min-w-0 flex-1 text-left" onClick={() => setOpen(isOpen ? null : e.id)}>
                <p className="truncate text-[12.5px] font-bold">{title || "未命名"}</p>
                <p className="truncate text-[10.5px] text-ink-soft">
                  {modeOf(e) === "constant" ? "每轮注入" : keys.length ? keys.join(" · ") : modeOf(e) === "once" ? "下一轮注入一次" : "无关键词 · 可选手动挂地点/人物"}
                </p>
              </button>
              <AuditBadge issues={issuesAt(audit, `wb:${e.id}`)} />
              <span className="flex shrink-0 flex-wrap justify-end gap-1">{wbBadges(e).map((b) => <span key={b} className="rounded-full bg-jade/10 px-1.5 py-0.5 text-[10px] font-bold text-jade">{b}</span>)}</span>
              <button type="button" className="text-[12px] text-ink-soft hover:text-coral" onClick={() => commit(list.filter((x) => x.id !== e.id))} aria-label="删除"><IconClose size={14} /></button>
            </div>
            {isOpen && (
              <div className="space-y-1.5 border-t border-line px-2.5 py-2">
                <AuditList issues={issuesAt(audit, `wb:${e.id}`)} />
                <label className="block">
                  <span className="mb-0.5 block text-[10.5px] font-bold tracking-[0.12em] text-ink-soft">条目名称 · 给你自己看的标题</span>
                  <input className={inp} value={title} onChange={(x) => set(e.id, { title: x.target.value })} placeholder="如：侯夫人王氏 / 正院规矩" />
                </label>
                <label className="block">
                  <span className="mb-0.5 block text-[10.5px] font-bold tracking-[0.12em] text-ink-soft">
                    {modeOf(e) === "constant" ? "关键词 · 每轮全局模式不需要" : "触发关键词 · 剧情里出现这些词才注入"}
                  </span>
                  <input className={inp} value={keys.join("，")} disabled={modeOf(e) === "constant"}
                    onChange={(x) => set(e.id, { keywords: x.target.value.split(/[,，、]/).map((s) => s.trim()).filter(Boolean) })}
                    placeholder="如：侯夫人，王氏，夫人（逗号分隔）" />
                </label>
                <label className="block">
                  <span className="mb-0.5 block text-[10.5px] font-bold tracking-[0.12em] text-ink-soft">设定正文 · 真正发给 AI 的内容</span>
                  <textarea className={inp} rows={3} value={body} onChange={(x) => set(e.id, { content: x.target.value })} placeholder="写清身份、性格、关系与禁忌，建议 3～5 句能独立读懂" />
                </label>
                <p className="text-right text-[10.5px] text-ink-soft">{body.length} 字</p>
                {/* 功能注释：与 AI 注入开关独立；默认关，作者显式打开后玩家菜单才能看到 */}
                <label className="flex items-start gap-2.5 rounded-xl border border-line bg-paper-2/50 px-2.5 py-2">
                  <input
                    type="checkbox"
                    className="mt-0.5 accent-jade"
                    checked={e.showInGame === true}
                    onChange={(x) => set(e.id, { showInGame: x.target.checked })}
                    aria-label="在游戏内展示"
                  />
                  <span className="min-w-0">
                    <span className="block text-[12px] font-bold text-ink">在游戏内展示</span>
                    <span className="mt-0.5 block text-[10.5px] leading-snug text-ink-soft">
                      打开后，玩家可在菜单「设置 → 世界书」阅读本条标题与正文；涉及剧透请保持关闭。
                    </span>
                  </span>
                </label>
                <WorldBookRules e={e} onChange={(p) => set(e.id, p)} npcs={npcs} rooms={rooms} groups={groups} includeModeAndOrder />
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
