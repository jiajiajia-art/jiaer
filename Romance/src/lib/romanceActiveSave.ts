/**
 * 功能注释：本局「当前存档通道」——读档时记下本地/云端与槽位，退出「保存并退出」按此通道落盘。
 * 新开局可先选本地/云存档位；未选时默认本机自动档。
 */
import type { GameState } from "./types";

export type RomanceSaveChannel = "local" | "cloud";

export type RomanceActiveSave = {
  channel: RomanceSaveChannel;
  slotId: string;
  /** 功能注释：最近一次成功落盘时的进度指纹，用于判断是否有新进度 */
  fingerprint?: string;
};

let active: RomanceActiveSave | null = null;
/** 功能注释：建角前选定的开局写入目标；startNew 时消费并清空 */
let pendingNewGameTarget: Pick<RomanceActiveSave, "channel" | "slotId"> | null = null;

/** 与 storage.AUTO_SLOT_ID 对齐，避免循环 import */
const AUTO_ID = "autosave";

/** 功能注释：用回合/时间/地点/日记长度压成指纹，够判断局内是否推进 */
export function romanceProgressFingerprint(game: GameState | null | undefined): string {
  if (!game) return "";
  const journalLen = Array.isArray(game.journal) ? game.journal.length : 0;
  return [
    game.turnCount ?? 0,
    game.world?.time ?? "",
    game.world?.location ?? "",
    game.player?.name ?? "",
    journalLen,
  ].join("|");
}

export function getRomanceActiveSave(): RomanceActiveSave | null {
  return active ? { ...active } : null;
}

export function setRomanceActiveSave(next: RomanceActiveSave | null): void {
  active = next ? { ...next } : null;
}

/** 功能注释：读本地档后绑定通道 */
export function markRomanceLocalSaveLoaded(slotId: string, game: GameState): void {
  pendingNewGameTarget = null;
  active = {
    channel: "local",
    slotId: String(slotId || AUTO_ID),
    fingerprint: romanceProgressFingerprint(game),
  };
}

/** 功能注释：读云档后绑定通道 */
export function markRomanceCloudSaveLoaded(slotId: string, game: GameState): void {
  pendingNewGameTarget = null;
  active = {
    channel: "cloud",
    slotId: String(slotId || AUTO_ID),
    fingerprint: romanceProgressFingerprint(game),
  };
}

/** 功能注释：建角前记下开局要写入的本地/云存档位 */
export function markRomanceNewGameTarget(channel: RomanceSaveChannel, slotId: string): void {
  pendingNewGameTarget = {
    channel,
    slotId: String(slotId || AUTO_ID),
  };
}

/** 功能注释：取消开局选位（关掉面板 / 回开局方式） */
export function clearRomanceNewGameTarget(): void {
  pendingNewGameTarget = null;
}

export function getRomanceNewGameTarget(): Pick<RomanceActiveSave, "channel" | "slotId"> | null {
  return pendingNewGameTarget ? { ...pendingNewGameTarget } : null;
}

/** 功能注释：新开一局——采用预选存档位，否则默认本机自动档 */
export function markRomanceNewGameStarted(game: GameState): void {
  const target = pendingNewGameTarget;
  pendingNewGameTarget = null;
  active = {
    channel: target?.channel ?? "local",
    slotId: target?.slotId ?? AUTO_ID,
    fingerprint: romanceProgressFingerprint(game),
  };
}

/** 功能注释：落盘成功后刷新指纹，避免误判「有新进度」 */
export function markRomanceSavePersisted(game: GameState): void {
  if (!active) {
    active = { channel: "local", slotId: AUTO_ID, fingerprint: romanceProgressFingerprint(game) };
    return;
  }
  active = { ...active, fingerprint: romanceProgressFingerprint(game) };
}

/** 功能注释：相对上次落盘是否有新进度（含未刷盘自动存） */
export function romanceHasUnsavedProgress(
  game: GameState | null | undefined,
  hasPendingAutosave: boolean,
): boolean {
  if (!game) return false;
  if (hasPendingAutosave) return true;
  const fp = romanceProgressFingerprint(game);
  if (!active?.fingerprint) return true;
  return fp !== active.fingerprint;
}
