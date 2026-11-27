/**
 * 主线出场立绘：局内重新生成的头像优先于创作台文档 images。
 * 角色列表已吃 sessionNpcEdits.avatarUrl，对白层必须同一套选择器，否则会出现「列表新、场景旧」。
 */

import { resolvePlayPortraitScale } from './playerCharacterCard.ts';

export type SessionNpcPortraitLike = {
  id?: string | null;
  name?: string | null;
  originalName?: string | null;
  previousNames?: string[] | null;
  avatarUrl?: string | null;
};

/** 创作台 / preset NPC，供对白立绘按真实 id 解析 */
export type PlayNpcDocLike = {
  id?: string | null;
  name?: string | null;
  _originalName?: string | null;
  originalName?: string | null;
  previousNames?: string[] | null;
  images?: Record<string, string | undefined> | string | null;
  portraitScale?: number | null;
  portraitOffsetX?: number | null;
  portraitOffsetY?: number | null;
  [key: string]: unknown;
};

function trimStr(value: unknown): string {
  return String(value ?? '').trim();
}

function normalizeNpcName(name: unknown): string {
  return String(name || '')
    .trim()
    .replace(/\s+/g, ' ')
    .toLowerCase();
}

/** 功能注释：汇总现用名/曾用名，供 DIALOGUE 姓名对账（对齐后端 collectNpcKnownNames）。 */
function collectPlayNpcKnownNames(
  npc: PlayNpcDocLike | null | undefined,
  sessionEdits?: SessionNpcPortraitLike[] | null,
): string[] {
  if (!npc) return [];
  const id = trimStr(npc.id);
  const edit = id
    ? (Array.isArray(sessionEdits) ? sessionEdits : []).find((item) => trimStr(item?.id) === id)
    : undefined;
  return [
    npc.name,
    npc._originalName,
    npc.originalName,
    edit?.name,
    edit?.originalName,
    ...(Array.isArray(edit?.previousNames) ? edit.previousNames : []),
    ...(Array.isArray(npc.previousNames) ? npc.previousNames : []),
  ]
    .map((n) => normalizeNpcName(n))
    .filter(Boolean);
}

/**
 * 功能注释：旁路立绘说话人身份键。须用纠偏后的真实 id，否则错借 id 会粘住同一张立绘。
 * 可选 resolvedSpeakerId：id/姓名冲突纠偏后的正式 NPC id。
 */
export function buildPortraitSpeakerKey(
  dialogueStep: {
    isPlayer?: boolean;
    speakerId?: string | null;
    npcId?: string | null;
    speakerName?: string | null;
  } | null | undefined,
  resolvedSpeakerId?: string | null,
): string {
  if (!dialogueStep) return '';
  const speakerId = trimStr(resolvedSpeakerId || dialogueStep.speakerId || dialogueStep.npcId);
  const isPlayer = Boolean(dialogueStep.isPlayer) || speakerId === 'player';
  if (isPlayer) return 'player';
  if (speakerId) return `npc:${speakerId}`;
  const name = trimStr(dialogueStep.speakerName);
  return name ? `name:${name}` : '';
}

/**
 * 功能注释：按 npcId 优先、姓名/曾用名回落，取出局内档案立绘 URL。
 * 对白 step 有时只有 speakerName，列表改名后仍要对得上现用名。
 * 问题10：当 npcId 与「唯一命中」的 speakerName 指向不同档案时，以姓名为准，避免错立绘。
 */
export function pickSessionNpcAvatarUrl(
  edits: SessionNpcPortraitLike[] | null | undefined,
  opts: { npcId?: string | null; speakerName?: string | null } = {},
): string {
  const list = Array.isArray(edits) ? edits : [];
  const npcId = trimStr(opts.npcId);
  const speakerName = trimStr(opts.speakerName);

  const byId = npcId ? list.find((item) => trimStr(item?.id) === npcId) : undefined;
  const nameMatches = speakerName
    ? list.filter((item) => (
      trimStr(item?.name) === speakerName
      || trimStr(item?.originalName) === speakerName
      || (Array.isArray(item?.previousNames) && item.previousNames.some((n) => trimStr(n) === speakerName))
    ))
    : [];
  const byNameUnique = nameMatches.length === 1 ? nameMatches[0] : undefined;

  // 唯一姓名命中另一 id → 跟姓名（LLM 错借 id）
  if (
    byId
    && byNameUnique
    && trimStr(byId.id) !== trimStr(byNameUnique.id)
  ) {
    const nameUrl = trimStr(byNameUnique.avatarUrl);
    if (nameUrl) return nameUrl;
  }

  if (byId) {
    const url = trimStr(byId.avatarUrl);
    if (url) return url;
  }
  if (byNameUnique) {
    const url = trimStr(byNameUnique.avatarUrl);
    if (url) return url;
  }
  // 多名重名时回落到第一个姓名命中（无 id 场景）
  if (!npcId && nameMatches.length > 0) {
    const url = trimStr(nameMatches[0]?.avatarUrl);
    if (url) return url;
  }
  return '';
}

/**
 * 功能注释：对齐后端 resolveDialogueSpeakerNpc——DIALOGUE 的 id 与姓名冲突时以唯一姓名为准。
 * 前端旁路立绘/消息层若只按错 id 取文档图，会多人共用一张立绘且 speakerKey 粘住不换图。
 */
export function resolvePlayNpcDoc(
  npcs: PlayNpcDocLike[] | null | undefined,
  opts: {
    npcId?: string | null;
    speakerName?: string | null;
    sessionEdits?: SessionNpcPortraitLike[] | null;
  } = {},
): { npc: PlayNpcDocLike | null; speakerId: string; conflictResolved: boolean } {
  const list = Array.isArray(npcs) ? npcs : [];
  const rawId = trimStr(opts.npcId);
  const rawName = trimStr(opts.speakerName);
  const edits = opts.sessionEdits;

  const byId = rawId
    ? (list.find((n) => trimStr(n?.id) === rawId) || null)
    : null;

  const nameMatches = rawName
    ? list.filter((n) => collectPlayNpcKnownNames(n, edits).includes(normalizeNpcName(rawName)))
    : [];
  const byName = nameMatches.length === 1 ? nameMatches[0] : null;

  // id 与姓名指向不同预设角色 → 以姓名为准（LLM 常错借场景里另一个人的 id）
  if (byId && byName && trimStr(byId.id) !== trimStr(byName.id)) {
    return {
      npc: byName,
      speakerId: trimStr(byName.id),
      conflictResolved: true,
    };
  }

  const byIdOwnsName = Boolean(
    byId && rawName && collectPlayNpcKnownNames(byId, edits).includes(normalizeNpcName(rawName)),
  );

  // id 命中但姓名不属于该角色，且姓名能唯一解析到另一人
  if (
    byId
    && rawName
    && !byIdOwnsName
    && byName
    && trimStr(byName.id) !== trimStr(byId.id)
  ) {
    return {
      npc: byName,
      speakerId: trimStr(byName.id),
      conflictResolved: true,
    };
  }

  // 功能注释：错借 id + 名单外姓名（如「日向美羽」）时禁止沿用错 id 立绘；
  // 若该 id 档案本身无任何姓名（旧数据），仍按 id 出图，避免误清空。
  if (byId && rawName && !byIdOwnsName && !byName) {
    const knownNames = collectPlayNpcKnownNames(byId, edits);
    if (knownNames.length > 0) {
      return {
        npc: null,
        speakerId: rawId,
        conflictResolved: true,
      };
    }
  }

  if (byId) {
    return {
      npc: byId,
      speakerId: trimStr(byId.id),
      conflictResolved: false,
    };
  }

  if (byName) {
    return {
      npc: byName,
      speakerId: trimStr(byName.id),
      conflictResolved: false,
    };
  }

  return { npc: null, speakerId: rawId, conflictResolved: false };
}

/**
 * 功能注释：判断路径是否明确属于其它 NPC 目录（/npcs/{otherId}/），避免错 id 的 activeImage 污染当前角色。
 */
export function isForeignNpcImagePath(
  imagePath: string | null | undefined,
  npcId: string | null | undefined,
): boolean {
  const path = trimStr(imagePath);
  const id = trimStr(npcId);
  if (!path || !id) return false;
  // 变体键（base/happy）不是路径
  if (!/[\\/]/.test(path) && !/^https?:/i.test(path)) return false;
  const owned = path.includes(`/npcs/${id}/`);
  if (owned) return false;
  return /\/npcs\/[^/]+\//.test(path);
}

/**
 * 功能注释：文档 NPC images（对象或历史字符串）解析。
 * activeImage 可能是变体键，也可能是后端已展开的完整 URL；完整 URL 若属于本角色 images 则直接用。
 */
export function resolveDocumentNpcImagePath(
  documentImages: Record<string, string | undefined> | string | null | undefined,
  activeImage?: string | null,
): string | undefined {
  if (typeof documentImages === 'string') {
    const raw = documentImages.trim();
    return raw || undefined;
  }
  if (documentImages && typeof documentImages === 'object') {
    const active = trimStr(activeImage);
    const activeUrl = active ? documentImages[active] : undefined;
    if (typeof activeUrl === 'string' && activeUrl.trim()) return activeUrl.trim();

    // 后端 parse 后 activeImage 常为完整 URL：若落在本角色 images 值中，保留表情差分
    if (active) {
      const ownedValue = Object.values(documentImages).find(
        (value) => typeof value === 'string' && value.trim() === active,
      );
      if (typeof ownedValue === 'string' && ownedValue.trim()) return ownedValue.trim();
    }

    if (typeof documentImages.base === 'string' && documentImages.base.trim()) {
      return documentImages.base.trim();
    }
    const first = Object.values(documentImages).find(
      (value): value is string => typeof value === 'string' && value.trim() !== '',
    );
    return first?.trim() || undefined;
  }
  return undefined;
}

/**
 * 功能注释：出场立绘路径。局内 avatarUrl 一旦存在就盖住文档图与 step.activeImage
 *（activeImage 仍指向创作台旧表情/全身图，正是「列表已新、游戏仍旧」的来源）。
 * 禁止把其它 NPC 目录下的 activeImage 当作当前角色兜底图。
 */
export function resolveNpcPlayImagePath(opts: {
  npcId?: string | null;
  speakerName?: string | null;
  activeImage?: string | null;
  documentImages?: Record<string, string | undefined> | string | null;
  sessionAvatarUrl?: string | null;
}): string | undefined {
  const sessionUrl = trimStr(opts.sessionAvatarUrl);
  if (sessionUrl) return sessionUrl;
  const fromDocument = resolveDocumentNpcImagePath(opts.documentImages, opts.activeImage);
  if (fromDocument) return fromDocument;
  const fallback = trimStr(opts.activeImage);
  if (!fallback) return undefined;
  if (isForeignNpcImagePath(fallback, opts.npcId)) return undefined;
  return fallback;
}

export function resolveNpcPlayPortraitScale(opts: {
  sessionAvatarUrl?: string | null;
  documentPortraitScale?: number | null;
}): number | undefined {
  return resolvePlayPortraitScale({
    sessionAvatarUrl: opts.sessionAvatarUrl,
    documentPortraitScale: opts.documentPortraitScale,
  });
}

/**
 * 功能注释：Aliyun raw 旁路立绘路径（player / NPC 统一）。
 * 主角也必须吃 activeImage，避免 preset 未就绪时旁路立绘整段空窗。
 */
export function resolveRawBridgeDialogueImagePath(opts: {
  isPlayer: boolean;
  activeImage?: string | null;
  sessionPlayerAvatarUrl?: string | null;
  playerDocumentImagePath?: string | null;
  npcId?: string | null;
  speakerName?: string | null;
  documentImages?: Record<string, string | undefined> | string | null;
  sessionNpcAvatarUrl?: string | null;
}): string | undefined {
  if (opts.isPlayer) {
    const sessionUrl = trimStr(opts.sessionPlayerAvatarUrl);
    if (sessionUrl) return sessionUrl;
    const doc = trimStr(opts.playerDocumentImagePath);
    if (doc) return doc;
    const active = trimStr(opts.activeImage);
    return active || undefined;
  }
  return resolveNpcPlayImagePath({
    npcId: opts.npcId,
    speakerName: opts.speakerName,
    activeImage: opts.activeImage,
    documentImages: opts.documentImages,
    sessionAvatarUrl: opts.sessionNpcAvatarUrl,
  });
}
