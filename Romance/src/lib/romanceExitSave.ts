/**
 * 功能注释：返回作品详情前的存档退出——按当前通道保存 / 不保存（点 X 取消）。
 */
import type { GameState } from "./types";
import {
  AUTO_SLOT_ID,
  cancelAutosave,
  flushAutosave,
  getStorageGameFileId,
  hasPendingAutosave,
  saveToSlot,
  writeAutosave,
} from "./storage";
import { flushCloudPushes, putCloudSave } from "./cloudSaves";
import {
  getRomanceActiveSave,
  markRomanceSavePersisted,
  romanceHasUnsavedProgress,
} from "./romanceActiveSave";

export type RomanceExitChoice = "save" | "discard" | "cancel";

/** 功能注释：按当前本地/云端通道写档；成功后刷新指纹并冲刷云队列 */
export async function saveRomanceProgressForExit(game: GameState): Promise<boolean> {
  const active = getRomanceActiveSave();
  const gameId = getStorageGameFileId();
  let ok = true;
  if (!active || active.channel === "local") {
    const slotId = active?.slotId && active.slotId !== AUTO_SLOT_ID ? active.slotId : "";
    ok = slotId ? await saveToSlot(slotId, game) : await writeAutosave(game);
  } else {
    // 功能注释：云通道先落本机再强制 PUT 到原云槽，保证换设备可读
    ok = await writeAutosave(game);
    const slotId = active.slotId || AUTO_SLOT_ID;
    try {
      await putCloudSave(gameId, {
        id: slotId,
        name: `云存档 · ${game.player?.name ?? "未命名"}`,
        updatedAt: Date.now(),
        auto: slotId === AUTO_SLOT_ID,
        state: game,
      });
    } catch {
      ok = false;
    }
  }
  await flushCloudPushes();
  if (ok) markRomanceSavePersisted(game);
  return ok;
}

/** 功能注释：不保存退出——丢弃防抖自动存，不额外写档 */
export function discardRomanceProgressForExit(): void {
  cancelAutosave();
}

/**
 * 功能注释：退出前提示文案。
 * dirty → 问是否保存；clean → 说明没有新进度（仍可保存或直接离开）。
 */
export function romanceExitPromptCopy(game: GameState | null | undefined): {
  dirty: boolean;
  title: string;
  message: string;
} {
  const dirty = romanceHasUnsavedProgress(game, hasPendingAutosave());
  if (dirty) {
    return {
      dirty: true,
      title: "保存进度？",
      message: "是否要保存当前进度？",
    };
  }
  return {
    dirty: false,
    title: "返回作品详情",
    message: "当前没有新的进度。仍可保存后退出，或不保存直接离开。",
  };
}

/** 功能注释：先刷盘再判断是否仍算 dirty（供旧调用兼容） */
export async function prepareRomanceExit(game: GameState | null | undefined): Promise<{
  dirty: boolean;
  title: string;
  message: string;
}> {
  // 功能注释：退出前先尝试把防抖自动存刷掉，再比指纹，避免「其实已自动存」仍强提示
  await flushAutosave();
  return romanceExitPromptCopy(game);
}
