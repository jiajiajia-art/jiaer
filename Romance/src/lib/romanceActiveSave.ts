/**
 * 功能注释：本局「当前存档通道」——读档时记下本地/云端与槽位，退出「保存并退出」按此通道落盘。
 * 新开局默认走本机自动档（并仍会排队云同步）。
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
  active = {
    channel: "local",
    slotId: String(slotId || AUTO_ID),
    fingerprint: romanceProgressFingerprint(game),
  };
}

/** 功能注释：读云档后绑定通道 */
export function markRomanceCloudSaveLoaded(slotId: string, game: GameState): void {
  active = {
    channel: "cloud",
    slotId: String(slotId || AUTO_ID),
    fingerprint: romanceProgressFingerprint(game),
  };
}

/** 功能注释：新开一局后默认本机自动档 */
export function markRomanceNewGameStarted(game: GameState): void {
  active = {
    channel: "local",
    slotId: AUTO_ID,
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
