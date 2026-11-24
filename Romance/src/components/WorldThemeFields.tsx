/**
 * 功能注释：基本信息 · 世界题材——只能从平台题材列表下拉单选，写入 themeTagId / themeLabel / themeCode。
 * 题材驱动玩法 / 应用的适用提示，以及通讯换皮（绿信 / 传讯）。变更经 onPatch → patchWorldTheme。
 */
import { COMMS_SKIN_OPTIONS, type WorldThemeFieldsPatch, type WorldThemeHint } from "../lib/worldTheme";
import type { PlatformThemeTag } from "../lib/platformThemeTags";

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

export default function WorldThemeFields({
  value,
  tags,
  onPatch,
  compact,
}: {
  value: WorldThemeHint;
  /** 平台公共题材；只能下拉单选这些，不可手填 */
  tags: PlatformThemeTag[];
  onPatch: (patch: Partial<WorldThemeFieldsPatch>) => void;
  /** 创作向导：只留题材；完整编辑器可再调通讯皮肤 */
  compact?: boolean;
}) {
  const orphan =
    value.themeTagId != null && !tags.some((t) => t.id === value.themeTagId)
      ? { id: value.themeTagId, name: value.themeLabel || `题材 #${value.themeTagId}`, code: value.themeCode || "" }
      : null;
  const orderedTags = [...tags].sort((a, b) =>
    (themeOrder.get(a.name) ?? preferredThemeNames.length) -
    (themeOrder.get(b.name) ?? preferredThemeNames.length),
  );

  const pickById = (raw: string) => {
    if (!raw) {
      onPatch({ themeTagId: null, themeLabel: "", themeCode: "" });
      return;
    }
    const id = Number(raw);
    if (orphan && orphan.id === id) {
      onPatch({ themeTagId: orphan.id, themeLabel: orphan.name, themeCode: orphan.code });
      return;
    }
    const tag = orderedTags.find((t) => t.id === id);
    if (!tag) return;
    onPatch({
      themeTagId: tag.id,
      themeLabel: tag.name || "",
      themeCode: tag.code || "",
    });
  };

  return (
    // 功能注释：data-author-field 供发布门禁定位滚动；题材只能从平台列表下拉单选
    <div
      data-author-field="author-field-theme"
      data-world-theme-fields
      tabIndex={-1}
      className={compact ? "space-y-1.5" : "mt-2 space-y-2 rounded-xl border border-line/70 bg-paper-2/40 p-2.5"}
    >
      {!compact ? <p className="text-[12px] font-bold text-ink">世界题材</p> : null}
      <div className={`grid grid-cols-1 gap-2 ${compact ? "" : "sm:grid-cols-2"}`}>
        <div className={compact ? undefined : "sm:col-span-2"} data-world-theme-tag>
          <label className="block">
            <span className={lbl}>题材 *</span>
            {tags.length > 0 || orphan ? (
              <select
                className={inp}
                aria-label="平台题材（单选）"
                aria-required="true"
                value={value.themeTagId != null ? String(value.themeTagId) : ""}
                onChange={(e) => pickById(e.target.value)}
              >
                <option value="">请选择题材</option>
                {orphan ? (
                  <option value={String(orphan.id)}>{orphan.name}（已失效）</option>
                ) : null}
                {orderedTags.map((tag) => (
                  <option key={tag.id} value={String(tag.id)}>
                    {themeLabels[tag.name] || tag.name || `#${tag.id}`}
                  </option>
                ))}
              </select>
            ) : null}
          </label>
          {!tags.length && !orphan && (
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
