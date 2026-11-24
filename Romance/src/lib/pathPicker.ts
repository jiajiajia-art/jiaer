/**
 * 功能注释：开局是否展示人物线路弹窗——只看开放路径条数，不读旧稿 pathPicker。
 */
export type PathOpenish = { open?: boolean } | null | undefined;

export function shouldShowPathPicker(paths?: PathOpenish[] | null): boolean {
  const list = Array.isArray(paths) ? paths : [];
  return list.filter((p) => p?.open).length > 1;
}
/** 玩家建角的通用线路按用途合并，优先保留玩家当前能选的线路。 */
export function dedupeGenericPaths<T extends { name?: string; hero?: string; open?: boolean }>(paths: T[]): T[] {
  const result: T[] = [];
  const positions = new Map<string, number>();
  for (const path of paths) {
    const name = typeof path.name === "string" ? path.name.replace(/\s+/g, "") : "";
    const kind = path.hero ? "" : /^(?:随机|随即)(?:角色|身份|人设)$/.test(name) ? "random"
      : /^自定义(?:角色|身份|人设)$/.test(name) ? "custom" : "";
    const previous = positions.get(kind);
    if (!kind || previous === undefined) {
      if (kind) positions.set(kind, result.length);
      result.push(path);
    } else if (path.open && !result[previous].open) {
      result[previous] = path;
    }
  }
  return result;
}

