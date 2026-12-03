/**
 * 功能注释：作品详情页选好存档后，经 sessionStorage 交给 /romance/ 进局消费。
 * 主站与 Romance 分包，不能靠内存里的 markRomanceNewGameTarget 跨页传递。
 */
export type RomanceHandoffChannel = "local" | "cloud";

export type RomancePlayHandoff =
  | {
      v: 1;
      fileId: string;
      kind: "load";
      channel: RomanceHandoffChannel;
      slotId: string;
    }
  | {
      v: 1;
      fileId: string;
      kind: "new";
      channel: RomanceHandoffChannel;
      slotId: string;
    };

const KEY = "funloom:romance-play-handoff";

function canUseStorage(): boolean {
  return typeof sessionStorage !== "undefined";
}

/** 功能注释：详情页选档确认后写入；进局后 take 一次即清 */
export function writeRomancePlayHandoff(handoff: RomancePlayHandoff): void {
  if (!canUseStorage()) return;
  const fileId = String(handoff.fileId || "").trim();
  const slotId = String(handoff.slotId || "").trim();
  if (!fileId || !slotId) return;
  if (handoff.channel !== "local" && handoff.channel !== "cloud") return;
  if (handoff.kind !== "load" && handoff.kind !== "new") return;
  try {
    sessionStorage.setItem(
      KEY,
      JSON.stringify({
        v: 1,
        fileId,
        kind: handoff.kind,
        channel: handoff.channel,
        slotId,
      } satisfies RomancePlayHandoff),
    );
  } catch {
    /* 配额满时忽略，进局走 URL intent 兜底 */
  }
}

/** 功能注释：读出并清除；fileId 不匹配则丢弃，避免串作品 */
export function takeRomancePlayHandoff(fileId?: string): RomancePlayHandoff | null {
  if (!canUseStorage()) return null;
  let raw: string | null = null;
  try {
    raw = sessionStorage.getItem(KEY);
    sessionStorage.removeItem(KEY);
  } catch {
    return null;
  }
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as Partial<RomancePlayHandoff>;
    if (parsed?.v !== 1) return null;
    if (parsed.kind !== "load" && parsed.kind !== "new") return null;
    if (parsed.channel !== "local" && parsed.channel !== "cloud") return null;
    const id = String(parsed.fileId || "").trim();
    const slotId = String(parsed.slotId || "").trim();
    if (!id || !slotId) return null;
    const expect = String(fileId || "").trim();
    if (expect && expect !== id) return null;
    return { v: 1, fileId: id, kind: parsed.kind, channel: parsed.channel, slotId };
  } catch {
    return null;
  }
}

export function clearRomancePlayHandoff(): void {
  if (!canUseStorage()) return;
  try {
    sessionStorage.removeItem(KEY);
  } catch {
    /* ignore */
  }
}
