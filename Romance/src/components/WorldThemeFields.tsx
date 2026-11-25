/**
 * 功能注释：基本信息 · 世界题材——从平台题材列表多选，最多 2 个；写入 themeTagIds，并同步主题材 themeTagId / themeLabel / themeCode。
 * 题材驱动玩法 / 应用的适用提示，以及通讯换皮（绿信 / 传讯）。变更经 onPatch → patchWorldTheme。
 * 功能注释：题材列表默认收起，点触发器才下拉展开，避免一排标签占满首屏。
 */
import { useEffect, useRef, useState } from "react";
import {
  COMMS_SKIN_OPTIONS,
  WORLD_THEME_TAG_MAX,
  type WorldThemeFieldsPatch,
  type WorldThemeHint,
} from "../lib/worldTheme";
import type { PlatformThemeTag } from "../lib/platformThemeTags";
import { IconChevronDown } from "../lib/icons";

const inp = "w-full min-w-0 rounded-lg border border-line bg-paper-2 px-2.5 py-1.5 text-[12.5px] text-ink placeholder:text-ink-soft/70 focus:border-jade focus:outline-none";
const lbl = "mb-0.5 block text-[10.5px] font-bold tracking-[0.12em] text-ink-soft";

const preferredThemeNames = [
  "恋爱言情", "现代都市", "校园青春", "古风历史", "宫廷侯门", "民国谍战",
  "武侠江湖", "仙侠修真", "奇幻架空", "科幻赛博", "末世废土", "悬疑推理",
  "恐怖怪谈", "同人衍生", "权谋争霸", "战争史诗", "经营创业", "体育竞技", "治愈日常",
];

const themeLabels: Record<string, string> = {
  古风历史: "古代历史",
  恋爱言情: "言情",
  同人衍生: "同人",
  经营创业: "商业创业",
};

const themeOrder = new Map(preferredThemeNames.map((name, index) => [name, index]));

function displayName(tag: { name: string }) {
  return themeLabels[tag.name] || tag.name || "";
}

export default function WorldThemeFields({
  value,
  tags,
  onPatch,
  compact,
}: {
  value: WorldThemeHint;
  /** 平台公共题材；只能点选这些，不可手填 */
  tags: PlatformThemeTag[];
  onPatch: (patch: Partial<WorldThemeFieldsPatch>) => void;
  /** 创作向导：只留题材；完整编辑器可再调通讯皮肤 */
  compact?: boolean;
}) {
  const selectedIds = value.themeTagIds;
  const orphans = selectedIds
    .filter((id) => !tags.some((t) => t.id === id))
    .map((id) => ({
      id,
      name: id === value.themeTagId && value.themeLabel
        ? value.themeLabel
        : `题材 #${id}`,
      code: id === value.themeTagId ? value.themeCode || "" : "",
    }));
  const orderedTags = [...tags].sort((a, b) =>
    (themeOrder.get(a.name) ?? preferredThemeNames.length) -
    (themeOrder.get(b.name) ?? preferredThemeNames.length),
  );
  const selectable = [
    ...orphans,
    ...orderedTags,
  ];
  const selectedTags = selectedIds
    .map((id) => selectable.find((t) => t.id === id))
    .filter((t): t is NonNullable<typeof t> => !!t);

  const [open, setOpen] = useState(false);
  const boxRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDoc = (e: MouseEvent) => {
      if (!boxRef.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onDoc);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDoc);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const commitIds = (ids: number[]) => {
    if (!ids.length) {
      onPatch({ themeTagIds: [], themeTagId: null, themeLabel: "", themeCode: "" });
      return;
    }
    const primary =
      orphans.find((t) => t.id === ids[0]) ||
      orderedTags.find((t) => t.id === ids[0]);
    onPatch({
      themeTagIds: ids,
      themeTagId: ids[0],
      themeLabel: primary?.name || value.themeLabel || "",
      themeCode: primary?.code || (ids[0] === value.themeTagId ? value.themeCode : "") || "",
    });
  };

  const toggle = (id: number) => {
    if (selectedIds.includes(id)) {
      commitIds(selectedIds.filter((x) => x !== id));
      return;
    }
    if (selectedIds.length >= WORLD_THEME_TAG_MAX) return;
    commitIds([...selectedIds, id]);
  };

  const summary = selectedTags.length
    ? selectedTags.map((t) => displayName(t) || t.name || `#${t.id}`).join(" · ")
    : "选择题材";

  return (
    // 功能注释：data-author-field 供发布门禁定位滚动；题材从平台列表多选，最多 2 个
    <div
      data-author-field="author-field-theme"
      data-world-theme-fields
      tabIndex={-1}
      className={compact ? "space-y-1.5" : "mt-2 space-y-2 rounded-xl border border-line/70 bg-paper-2/40 p-2.5"}
    >
      {!compact ? <p className="text-[12px] font-bold text-ink">世界题材</p> : null}
      <div className={`grid grid-cols-1 gap-2 ${compact ? "" : "sm:grid-cols-2"}`}>
        <div className={compact ? undefined : "sm:col-span-2"} data-world-theme-tag ref={boxRef}>
          <div className="mb-0.5 flex items-baseline justify-between gap-2">
            <span className={lbl}>题材 *</span>
            <span className="text-[10px] text-ink-soft">最多可选 {WORLD_THEME_TAG_MAX} 个</span>
          </div>
          {selectable.length > 0 ? (
            <div className="relative">
              <button
                type="button"
                aria-expanded={open}
                aria-haspopup="listbox"
                aria-label="平台题材"
                onClick={() => setOpen((v) => !v)}
                className={[
                  "flex w-full items-center gap-2 rounded-xl border bg-paper px-3 py-2 text-left transition",
                  open ? "border-jade ring-2 ring-jade/15" : "border-line hover:border-jade/40",
                  selectedTags.length ? "text-ink" : "text-ink-soft",
                ].join(" ")}
              >
                <span className="min-w-0 flex-1 truncate text-[12.5px] font-medium">{summary}</span>
                <IconChevronDown
                  size={14}
                  className={`shrink-0 text-ink-soft transition ${open ? "rotate-180 text-jade" : ""}`}
                />
              </button>
              {open ? (
                <div
                  role="listbox"
                  aria-label="平台题材（最多 2 个）"
                  aria-required="true"
                  aria-multiselectable="true"
                  className="absolute left-0 right-0 z-30 mt-1.5 max-h-[min(42vh,18rem)] overflow-y-auto rounded-xl border border-line bg-paper p-2 shadow-[0_12px_28px_-12px_rgba(0,0,0,0.28)]"
                >
                  <div className="flex flex-wrap gap-1.5">
                    {selectable.map((tag) => {
                      const selected = selectedIds.includes(tag.id);
                      const orphan = orphans.some((o) => o.id === tag.id);
                      const atMax = !selected && selectedIds.length >= WORLD_THEME_TAG_MAX;
                      return (
                        <button
                          key={tag.id}
                          type="button"
                          role="option"
                          aria-selected={selected}
                          disabled={atMax}
                          onClick={() => toggle(tag.id)}
                          className={[
                            "rounded-lg border px-2.5 py-1 text-[12px] transition-colors",
                            selected
                              ? "border-jade/50 bg-jade/10 font-semibold text-jade-deep"
                              : atMax
                                ? "cursor-not-allowed border-line/60 bg-paper text-ink-soft/50"
                                : "border-line bg-paper text-ink hover:border-jade/40 hover:bg-jade/5",
                          ].join(" ")}
                          title={orphan ? `${displayName(tag) || tag.name}（已失效）` : displayName(tag) || tag.name}
                        >
                          {displayName(tag) || tag.name || `#${tag.id}`}
                          {orphan ? "（已失效）" : ""}
                        </button>
                      );
                    })}
                  </div>
                  <div className="mt-2 flex items-center justify-between gap-2 border-t border-line/70 pt-2">
                    <span className="text-[10.5px] text-ink-soft">
                      {selectedTags.length ? `已选 ${selectedTags.length}/${WORLD_THEME_TAG_MAX}` : "点选题材，可再选一个"}
                    </span>
                    <button
                      type="button"
                      className="rounded-full px-2.5 py-1 text-[11.5px] font-semibold text-jade hover:bg-jade/10"
                      onClick={() => setOpen(false)}
                    >
                      完成
                    </button>
                  </div>
                </div>
              ) : null}
            </div>
          ) : (
            <p className="rounded-lg border border-dashed border-line bg-paper px-2.5 py-2 text-[12px] text-ink-soft">
              平台题材加载中或暂不可用，稍后再试。
            </p>
          )}
        </div>
        {!compact && (
          <label>
            <span className={lbl}>通讯 App 皮肤</span>
            <select
              data-world-theme-comms-skin
              className={inp}
              value={value.commsSkin === "modern" || value.commsSkin === "letter" ? value.commsSkin : ""}
              onChange={(e) => onPatch({ commsSkin: e.target.value })}
            >
              {COMMS_SKIN_OPTIONS.map((o) => (
                <option key={o.value} value={o.value}>{o.label}</option>
              ))}
            </select>
          </label>
        )}
      </div>
    </div>
  );
}
