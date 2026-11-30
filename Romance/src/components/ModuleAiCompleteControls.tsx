/**
 * 功能注释：模块「AI 补全 / 从现有设定提取」共用控件。
 * 调平台 world-gen complete；空字段直接写入；覆盖与疑似重复经确认弹窗后才落盘。
 */
import { useRef, useState, type ReactNode } from "react";
import toast from "react-hot-toast";
import { Modal } from "./ui";
import { useConfirm } from "./EditorKit";
import { IconSpark } from "../lib/icons";
import { friendlyAIError } from "../lib/aiError";
import { hasPlatformPlayAuth } from "../lib/platformPlayAi";
import { completeViaPlatform } from "../lib/platformWorldGenAi";
import {
  applyEndingAiMerge,
  applyFactionAiMerge,
  applyNpcAiMerge,
  applyRoomAiMerge,
  buildExtractFromSettingsSystemPrompt,
  buildModuleAiCompleteSystemPrompt,
  defaultModuleAiDecisions,
  extractModuleAiList,
  fieldDecisionKey,
  planEndingAiMerge,
  planExtractFromSettings,
  planFactionAiMerge,
  planNpcAiMerge,
  planRoomAiMerge,
  type ModuleAiKind,
  type ModuleAiMergeDecisions,
  type ModuleAiMergePlan,
  type ModuleAiWorldContext,
} from "../lib/moduleAiComplete";
import type { StartFaction } from "../game/data";
import type { CustomEnding } from "../lib/types";
import type { PersonContent, RoomContent } from "../worlds/star2005/content";

const btn =
  "inline-flex items-center gap-1 rounded-full border border-jade/40 bg-jade/10 px-2.5 py-1 text-[11.5px] font-semibold text-jade transition hover:border-jade hover:bg-jade/15 disabled:opacity-40";

export type ModuleAiContentSnapshot = {
  factions: StartFaction[];
  npcs: PersonContent[];
  rooms: Record<string, RoomContent>;
  endings: CustomEnding[];
  startRoom?: string;
};

type Props = {
  ctx: ModuleAiWorldContext;
  content: ModuleAiContentSnapshot;
  /** 功能注释：单模块补全；与 extractModules 二选一主按钮文案 */
  module?: ModuleAiKind;
  focusId?: string;
  focusName?: string;
  /** 功能注释：提取入口要拉的模块列表 */
  extractModules?: ModuleAiKind[];
  label?: string;
  onApply: (patch: Partial<ModuleAiContentSnapshot>) => void;
  className?: string;
  children?: ReactNode;
};

async function askOverwriteFields(
  plan: ModuleAiMergePlan,
  confirm: (message: string, opts?: { title?: string; ok?: string; cancel?: string; danger?: boolean }) => Promise<boolean>,
): Promise<ModuleAiMergeDecisions> {
  const decisions = defaultModuleAiDecisions(plan);
  for (const d of plan.duplicates) {
    if (d.entityKind === "rooms") {
      // 功能注释：地点同名强制复用，不弹「新建」
      decisions.duplicates[d.proposedId] = "reuse";
      continue;
    }
    const create = await confirm(
      `「${d.proposedName}」与已有${d.entityKind === "factions" ? "势力" : d.entityKind === "npcs" ? "人物" : "结局"}「${d.existingName}」疑似重复。\n\n选「复用已有」：把补全内容合到已有条目。\n选「仍要新建」：保留新条目。`,
      { title: "疑似重复", ok: "仍要新建", cancel: "复用已有", danger: false },
    );
    decisions.duplicates[d.proposedId] = create ? "create" : "reuse";
  }
  const overs = plan.fills.filter((f) => f.kind === "overwrite");
  if (overs.length) {
    const preview = overs
      .slice(0, 6)
      .map((f) => `· ${f.label}：「${(f.from || "（空）").slice(0, 24)}」→「${f.to.slice(0, 24)}」`)
      .join("\n");
    const ok = await confirm(
      `以下 ${overs.length} 处已有内容，是否覆盖？\n\n${preview}${overs.length > 6 ? "\n…" : ""}\n\n选「只补空字段」则保留你已填写的内容。`,
      { title: "覆盖已有字段？", ok: "覆盖这些字段", cancel: "只补空字段", danger: false },
    );
    for (const f of overs) {
      decisions.overwrite[fieldDecisionKey(f.entityId, f.field)] = ok;
    }
  }
  return decisions;
}

function applyPlan(
  module: ModuleAiKind,
  content: ModuleAiContentSnapshot,
  plan: ModuleAiMergePlan,
  decisions: ModuleAiMergeDecisions,
): Partial<ModuleAiContentSnapshot> {
  if (module === "factions") {
    return { factions: applyFactionAiMerge(content.factions, plan, decisions) };
  }
  if (module === "npcs") {
    return { npcs: applyNpcAiMerge(content.npcs, plan, decisions, content.startRoom || Object.keys(content.rooms)[0] || "") };
  }
  if (module === "rooms") {
    return { rooms: applyRoomAiMerge(content.rooms, plan, decisions) };
  }
  return { endings: applyEndingAiMerge(content.endings, plan, decisions) };
}

function planOne(
  module: ModuleAiKind,
  content: ModuleAiContentSnapshot,
  raw: string,
  focusId?: string,
): ModuleAiMergePlan {
  const list = extractModuleAiList(raw, module);
  const roomRefs = Object.entries(content.rooms).map(([id, r]) => ({ id, name: r.name || id }));
  const facRefs = content.factions.map((f) => ({ id: f.id, name: f.name }));
  if (module === "factions") return planFactionAiMerge(content.factions, list, roomRefs, { focusId });
  if (module === "npcs") return planNpcAiMerge(content.npcs, list, roomRefs, facRefs, { focusId });
  if (module === "rooms") return planRoomAiMerge(content.rooms, list, { focusId });
  return planEndingAiMerge(content.endings, list, { focusId });
}

export default function ModuleAiCompleteControls({
  ctx,
  content,
  module,
  focusId,
  focusName,
  extractModules,
  label,
  onApply,
  className,
  children,
}: Props) {
  const [busy, setBusy] = useState(false);
  const [confirm, confirmEl] = useConfirm();
  const [preview, setPreview] = useState<{ title: string; body: string; onOk: () => void } | null>(null);
  const contentRef = useRef(content);
  contentRef.current = content;
  const onApplyRef = useRef(onApply);
  onApplyRef.current = onApply;

  const runComplete = async () => {
    if (!module) return;
    if (!hasPlatformPlayAuth()) {
      toast.error("请先登录平台账号后再使用 AI 补全");
      return;
    }
    setBusy(true);
    try {
      const snap = contentRef.current;
      const system = buildModuleAiCompleteSystemPrompt(module, ctx, { focusId, focusName });
      const userBits = [
        focusId ? `当前条目 id=${focusId} 名=${focusName || ""}` : `请补全「${module}」空字段`,
        module === "factions" && snap.factions.length
          ? `当前势力：${JSON.stringify(snap.factions.map((f) => ({ id: f.id, name: f.name, desc: f.desc, tags: f.tags, rooms: f.rooms })))}`
          : "",
        module === "npcs" && focusId
          ? `当前人物：${JSON.stringify(snap.npcs.find((n) => n.id === focusId) || {})}`
          : "",
        module === "endings" && focusId
          ? `当前结局：${JSON.stringify(snap.endings.find((e) => e.id === focusId) || {})}`
          : "",
        module === "rooms" && focusId
          ? `当前地点：${JSON.stringify({ id: focusId, ...(snap.rooms[focusId] || {}) })}`
          : "",
      ]
        .filter(Boolean)
        .join("\n");
      const r = await completeViaPlatform(
        [
          { role: "system", content: system },
          { role: "user", content: userBits || "请按系统说明输出 JSON。" },
        ],
        { moduleId: `editor-complete-${module}`, feature: `editor:ai-complete:${module}`, max_tokens: 3500 },
      );
      const plan = planOne(module, snap, r.text, focusId);
      if (!plan.fills.length && !plan.proposed.length) {
        toast.error("没有可写入的补全结果，请重试或先手填名称");
        return;
      }
      const decisions = await askOverwriteFields(plan, confirm);
      const patch = applyPlan(module, snap, plan, decisions);
      // 功能注释：验收要点——势力补全不得增加地点条数
      if (module === "factions" && plan.blockedNewRooms.length) {
        toast(`已关联已有地点；未识别的「${plan.blockedNewRooms.slice(0, 3).join("、")}」已忽略，未新增地点`, { duration: 5000 });
      } else {
        toast.success(plan.summary || "已补全");
      }
      onApplyRef.current(patch);
    } catch (e) {
      toast.error(friendlyAIError(e).text);
    } finally {
      setBusy(false);
    }
  };

  const runExtract = async () => {
    const mods = extractModules?.length ? extractModules : (["factions", "npcs", "rooms", "endings"] as ModuleAiKind[]);
    if (!hasPlatformPlayAuth()) {
      toast.error("请先登录平台账号后再提取设定");
      return;
    }
    const ok = await confirm(
      `将从系统提示词 / 故事设定中提取：${mods.map((m) => ({ factions: "势力", npcs: "人物", rooms: "地点", endings: "结局" })[m]).join("、")}。\n\n提取结果会先预览；空字段写入表单，已有字段需你确认后才覆盖。同名地点会复用，不新增重复条目。`,
      { title: "从现有设定提取", ok: "开始提取", cancel: "取消", danger: false },
    );
    if (!ok) return;
    setBusy(true);
    try {
      const snap = contentRef.current;
      const r = await completeViaPlatform(
        [
          { role: "system", content: buildExtractFromSettingsSystemPrompt(mods, ctx) },
          { role: "user", content: "请提取并输出 JSON。" },
        ],
        { moduleId: "editor-extract-settings", feature: "editor:extract-from-settings", max_tokens: 4500 },
      );
      const plans = planExtractFromSettings(r.text, snap, mods);
      const lines = mods
        .map((m) => {
          const p = plans[m];
          return p ? `· ${({ factions: "势力", npcs: "人物", rooms: "地点", endings: "结局" })[m]}：${p.summary}` : "";
        })
        .filter(Boolean);
      if (!lines.length) {
        toast.error("未能从设定中提取到条目");
        return;
      }
      setPreview({
        title: "确认导入提取结果",
        body: `请确认以下提取摘要，确认后写入表单：\n\n${lines.join("\n")}`,
        onOk: async () => {
          setPreview(null);
          let next: ModuleAiContentSnapshot = { ...snap };
          for (const m of mods) {
            const plan = plans[m];
            if (!plan) continue;
            const decisions = await askOverwriteFields(plan, confirm);
            next = { ...next, ...applyPlan(m, next, plan, decisions) };
          }
          onApplyRef.current({
            factions: next.factions,
            npcs: next.npcs,
            rooms: next.rooms,
            endings: next.endings,
          });
          toast.success("已导入提取结果，请检查后保存");
        },
      });
    } catch (e) {
      toast.error(friendlyAIError(e).text);
    } finally {
      setBusy(false);
    }
  };

  const text =
    label ||
    (extractModules ? "从现有设定提取" : focusId ? "AI 补全" : module ? "AI 补全" : "AI");

  return (
    <span className={className || "inline-flex items-center gap-1"}>
      {confirmEl}
      <button
        type="button"
        className={btn}
        disabled={busy}
        onClick={(e) => {
          // 功能注释：挂在 Section summary 内时禁止冒泡，避免点 AI 把整块折叠起来
          e.preventDefault();
          e.stopPropagation();
          void (extractModules ? runExtract() : runComplete());
        }}
        aria-label={text}
      >
        <IconSpark size={12} />
        {busy ? "处理中…" : text}
      </button>
      {children}
      {preview && (
        <Modal title={preview.title} onClose={() => setPreview(null)} heavyBackdrop>
          <p className="whitespace-pre-line text-[13px] leading-relaxed text-ink">{preview.body}</p>
          <div className="mt-5 flex justify-end gap-2">
            <button type="button" className="ui-btn ui-btn-sm" onClick={() => setPreview(null)}>
              取消
            </button>
            <button type="button" className="ui-btn ui-btn-sm ui-btn-primary" onClick={() => void preview.onOk()}>
              确认导入
            </button>
          </div>
        </Modal>
      )}
    </span>
  );
}
