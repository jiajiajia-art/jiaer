/**
 * 开场方案：创作者可配置多套开场白/开场剧情；默认方案镜像 world.preamble / initialPlot，兼容旧档。
 */

export type OpeningScheme = {
  id: string;
  /** 方案名称，如「侍女线」「公主线」 */
  name: string;
  /** 开场白（玩家可见旁白） */
  preamble: string;
  /** 开场剧情（给 AI 的首轮骨架） */
  initialPlot: string;
  /** 可选身份 / 路线标签 */
  tags?: string[];
  /** 默认方案：至少一条；旧档同步到 preamble/initialPlot 的那条 */
  isDefault?: boolean;
  order?: number;
};

export const OPENING_SCHEME_LIMITS = Object.freeze({
  name: { min: 1, max: 40 },
  preamble: { max: 400 },
  initialPlot: { max: 500 },
  tagsMax: 8,
  tagMaxLen: 20,
  schemesMax: 12,
});

function trimStr(value: unknown): string {
  return String(value ?? '').trim();
}

function newSchemeId(): string {
  return `opening-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

/**
 * 功能注释：从旧档 preamble/initialPlot 生成唯一默认方案，保证游玩与保存始终至少有一条。
 */
export function createDefaultOpeningScheme(opts?: {
  preamble?: string | null;
  initialPlot?: string | null;
  name?: string | null;
}): OpeningScheme {
  return {
    id: 'opening-default',
    name: trimStr(opts?.name) || '默认开场',
    preamble: trimStr(opts?.preamble),
    initialPlot: trimStr(opts?.initialPlot),
    tags: [],
    isDefault: true,
    order: 0,
  };
}

/**
 * 功能注释：规范化开场方案列表；空/非法时用 preamble+initialPlot 兜底一条默认方案。
 */
export function normalizeOpeningSchemes(
  raw: unknown,
  fallback?: { preamble?: string | null; initialPlot?: string | null },
): OpeningScheme[] {
  const list = Array.isArray(raw) ? raw : [];
  const mapped: OpeningScheme[] = [];
  for (let i = 0; i < list.length && mapped.length < OPENING_SCHEME_LIMITS.schemesMax; i += 1) {
    const item = list[i];
    if (!item || typeof item !== 'object') continue;
    const row = item as Record<string, unknown>;
    const id = trimStr(row.id) || newSchemeId();
    const name = trimStr(row.name) || `开场方案 ${mapped.length + 1}`;
    const preamble = trimStr(row.preamble);
    const initialPlot = trimStr(row.initialPlot);
    const tags = Array.isArray(row.tags)
      ? row.tags
        .map((t) => trimStr(t).slice(0, OPENING_SCHEME_LIMITS.tagMaxLen))
        .filter(Boolean)
        .slice(0, OPENING_SCHEME_LIMITS.tagsMax)
      : [];
    mapped.push({
      id,
      name: name.slice(0, OPENING_SCHEME_LIMITS.name.max),
      preamble: preamble.slice(0, OPENING_SCHEME_LIMITS.preamble.max),
      initialPlot: initialPlot.slice(0, OPENING_SCHEME_LIMITS.initialPlot.max),
      tags,
      isDefault: Boolean(row.isDefault),
      order: Number.isFinite(Number(row.order)) ? Number(row.order) : i,
    });
  }

  if (mapped.length === 0) {
    return [createDefaultOpeningScheme(fallback)];
  }

  mapped.sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
  // 功能注释：保证恰好一条默认；若无标记则第一条为默认
  const defaultCount = mapped.filter((s) => s.isDefault).length;
  if (defaultCount === 0) {
    mapped[0] = { ...mapped[0], isDefault: true };
  } else if (defaultCount > 1) {
    let seen = false;
    for (let i = 0; i < mapped.length; i += 1) {
      if (!mapped[i].isDefault) continue;
      if (!seen) {
        seen = true;
        continue;
      }
      mapped[i] = { ...mapped[i], isDefault: false };
    }
  }
  return mapped.map((s, idx) => ({ ...s, order: idx }));
}

/** 功能注释：取默认方案；normalize 后必有一条。 */
export function getDefaultOpeningScheme(schemes: OpeningScheme[]): OpeningScheme {
  return schemes.find((s) => s.isDefault) || schemes[0];
}

/**
 * 功能注释：编辑器保存时把默认方案镜像回 preamble/initialPlot，旧读取路径不受影响。
 */
export function syncWorldOpeningFromSchemes(schemes: OpeningScheme[]): {
  openingSchemes: OpeningScheme[];
  preamble: string;
  initialPlot: string;
} {
  const normalized = normalizeOpeningSchemes(schemes);
  const def = getDefaultOpeningScheme(normalized);
  return {
    openingSchemes: normalized,
    preamble: def.preamble,
    initialPlot: def.initialPlot,
  };
}

/**
 * 功能注释：校验开场方案；至少一条，每条须有名称与开场白/开场剧情。
 */
export function validateOpeningSchemes(schemes: OpeningScheme[]):
  | { ok: true }
  | { ok: false; message: string } {
  const list = normalizeOpeningSchemes(schemes);
  if (list.length === 0) return { ok: false, message: '至少保留一个开场方案' };
  for (const scheme of list) {
    if (!trimStr(scheme.name)) {
      return { ok: false, message: '开场方案名称不能为空' };
    }
    if (!trimStr(scheme.preamble)) {
      return { ok: false, message: `「${scheme.name}」请填写开场白` };
    }
    if (!trimStr(scheme.initialPlot)) {
      return { ok: false, message: `「${scheme.name}」请填写开场剧情` };
    }
  }
  return { ok: true };
}

/**
 * 功能注释：是否需要在进游戏前展示开场方案选择页（多于一套才弹）。
 */
export function shouldShowOpeningSchemePicker(schemes: OpeningScheme[] | null | undefined): boolean {
  const list = normalizeOpeningSchemes(schemes);
  return list.length > 1;
}

/**
 * 功能注释：新建空白方案（不设默认，除非当前列表为空）。
 */
export function createBlankOpeningScheme(opts?: {
  asDefault?: boolean;
  order?: number;
  name?: string;
}): OpeningScheme {
  return {
    id: newSchemeId(),
    name: trimStr(opts?.name) || '新开场方案',
    preamble: '',
    initialPlot: '',
    tags: [],
    isDefault: Boolean(opts?.asDefault),
    order: opts?.order ?? 0,
  };
}

/**
 * 功能注释：删除方案；禁止删光；若删的是默认则把第一条标为默认。
 */
export function removeOpeningScheme(
  schemes: OpeningScheme[],
  schemeId: string,
): { ok: true; schemes: OpeningScheme[] } | { ok: false; message: string } {
  const list = normalizeOpeningSchemes(schemes);
  if (list.length <= 1) {
    return { ok: false, message: '至少保留一个开场方案' };
  }
  const next = list.filter((s) => s.id !== schemeId);
  if (next.length === list.length) {
    return { ok: false, message: '开场方案不存在' };
  }
  return { ok: true, schemes: normalizeOpeningSchemes(next) };
}

/**
 * 功能注释：指定默认方案；同步 isDefault 标记。
 */
export function setDefaultOpeningScheme(
  schemes: OpeningScheme[],
  schemeId: string,
): OpeningScheme[] {
  const list = normalizeOpeningSchemes(schemes);
  return list.map((s) => ({
    ...s,
    isDefault: s.id === schemeId,
  }));
}
