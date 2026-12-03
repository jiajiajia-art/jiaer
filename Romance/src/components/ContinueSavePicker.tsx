/**
 * 功能注释：存档面板。
 * - load：继续游戏 · 本地/云分栏读取已有进度
 * - new：开新局前选择写入的本地/云存档位；已有进度右侧为「读取」，空位为「在此开新」
 */
import { useCallback, useEffect, useMemo, useState } from "react";
import { Modal } from "./ui";
import {
  CLOUD_FREE_LIMIT,
  canCreateManualCloudSave,
  cloudGet,
  cloudListWithQuota,
  cloudOffReason,
  defaultCloudQuota,
  openCloudLogin,
  type CloudQuota,
  type CloudSlotSummary,
} from "../lib/cloudSaves";
import {
  AUTO_SLOT_ID,
  getStorageGameFileId,
  listSaves,
  setStorageGameFileId,
  type SaveSlot,
} from "../lib/storage";
import type { GameState } from "../lib/types";
import {
  markRomanceCloudSaveLoaded,
  markRomanceLocalSaveLoaded,
  type RomanceSaveChannel,
} from "../lib/romanceActiveSave";

type Tab = "local" | "cloud";
export type ContinueSavePickerMode = "load" | "new";
export type NewGameSaveTarget = { channel: RomanceSaveChannel; slotId: string };

type Props = {
  open: boolean;
  fileId?: string;
  mode?: ContinueSavePickerMode;
  onClose: () => void;
  onLoad: (state: GameState) => void;
  /** 功能注释：开新局选中空存档位后回调；已有进度走读取，不在这里清空 */
  onSelectNew?: (target: NewGameSaveTarget) => void;
};

type SlotRow = {
  id: string;
  name: string;
  updatedAt?: number;
  auto?: boolean;
  occupied: boolean;
  summary?: string;
  hint?: string;
  state?: GameState;
};

function slotHint(s: { updatedAt: number; auto?: boolean; state?: GameState }) {
  const time = s.state?.world?.time;
  const loc = s.state?.world?.location;
  const turn = s.state?.turnCount;
  const when = new Date(s.updatedAt).toLocaleString("zh-CN");
  const bits = [
    time,
    loc,
    turn != null ? `第 ${turn} 回合` : null,
    s.auto ? "自动存档" : null,
    when,
  ].filter(Boolean);
  return bits.join(" · ");
}

function buildSlotIds(limit: number): string[] {
  const n = Math.max(1, Math.min(20, Math.floor(limit) || CLOUD_FREE_LIMIT));
  return [AUTO_SLOT_ID, ...Array.from({ length: n }, (_, i) => `slot-${i + 1}`)];
}

export default function ContinueSavePicker({
  open,
  fileId,
  mode = "load",
  onClose,
  onLoad,
  onSelectNew,
}: Props) {
  const [tab, setTab] = useState<Tab>("local");
  const [local, setLocal] = useState<SaveSlot[]>([]);
  const [cloud, setCloud] = useState<CloudSlotSummary[]>([]);
  const [quota, setQuota] = useState<CloudQuota | null>(null);
  const [loading, setLoading] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const gameId = String(fileId || getStorageGameFileId() || "").trim();
  const cloudOff = cloudOffReason(gameId, false);
  const isNew = mode === "new";

  const refresh = useCallback(async () => {
    if (!gameId) return;
    setStorageGameFileId(gameId);
    setLoading(true);
    setErr(null);
    try {
      const locals = await listSaves();
      setLocal(locals);
      if (!cloudOffReason(gameId, false)) {
        try {
          const { items, quota: q } = await cloudListWithQuota(gameId);
          setCloud(items);
          setQuota(q);
        } catch (e) {
          setCloud([]);
          setQuota(null);
          setErr(e instanceof Error ? e.message : "云存档列表加载失败");
        }
      } else {
        setCloud([]);
        setQuota(null);
      }
    } finally {
      setLoading(false);
    }
  }, [gameId]);

  useEffect(() => {
    if (!open) return;
    setTab("local");
    void refresh();
  }, [open, refresh, mode]);

  const quotaView = quota ?? defaultCloudQuota({ limit: CLOUD_FREE_LIMIT });
  const newSlotIds = useMemo(() => buildSlotIds(quotaView.limit), [quotaView.limit]);

  const localRows: SlotRow[] = useMemo(() => {
    if (!isNew) {
      return local.map((s) => ({
        id: s.id,
        name: s.name,
        updatedAt: s.updatedAt,
        auto: s.auto,
        occupied: true,
        summary: s.state?.saveSummary,
        hint: slotHint(s),
        state: s.state,
      }));
    }
    const byId = new Map(local.map((s) => [s.id, s]));
    return newSlotIds.map((id, i) => {
      const s = byId.get(id);
      if (s) {
        return {
          id,
          name: s.name,
          updatedAt: s.updatedAt,
          auto: s.auto || id === AUTO_SLOT_ID,
          occupied: true,
          summary: s.state?.saveSummary,
          hint: slotHint(s),
          state: s.state,
        };
      }
      return {
        id,
        name: id === AUTO_SLOT_ID ? "自动存档" : `存档位 ${i}`,
        auto: id === AUTO_SLOT_ID,
        occupied: false,
      };
    });
  }, [isNew, local, newSlotIds]);

  const cloudRows: SlotRow[] = useMemo(() => {
    if (!isNew) {
      return cloud.map((s) => ({
        id: s.id,
        name: s.name,
        updatedAt: s.updatedAt,
        auto: s.auto,
        occupied: true,
      }));
    }
    const byId = new Map(cloud.map((s) => [s.id, s]));
    return newSlotIds.map((id, i) => {
      const s = byId.get(id);
      if (s) {
        return {
          id,
          name: s.name,
          updatedAt: s.updatedAt,
          auto: s.auto || id === AUTO_SLOT_ID,
          occupied: true,
        };
      }
      return {
        id,
        name: id === AUTO_SLOT_ID ? "云端自动存档" : `云存档位 ${i}`,
        auto: id === AUTO_SLOT_ID,
        occupied: false,
      };
    });
  }, [isNew, cloud, newSlotIds]);

  const loadLocal = async (slot: SaveSlot) => {
    if (!slot.state || busyId) return;
    setBusyId(slot.id);
    try {
      // 功能注释：先记下通道再 loadState，退出「保存并退出」才能写回原本地槽
      markRomanceLocalSaveLoaded(slot.id, slot.state);
      onLoad(slot.state);
      onClose();
    } finally {
      setBusyId(null);
    }
  };

  const loadCloud = async (row: CloudSlotSummary) => {
    if (busyId) return;
    setBusyId(row.id);
    setErr(null);
    try {
      const full = await cloudGet(gameId, row.id);
      const state = full?.state as GameState | undefined;
      if (!state || typeof state !== "object") {
        setErr("云存档内容不完整，无法读取");
        return;
      }
      markRomanceCloudSaveLoaded(row.id, state);
      onLoad(state);
      onClose();
    } catch (e) {
      setErr(e instanceof Error ? e.message : "读取云存档失败");
    } finally {
      setBusyId(null);
    }
  };

  const readExisting = async (channel: RomanceSaveChannel, row: SlotRow) => {
    if (busyId || !row.occupied) return;
    if (channel === "local") {
      const slot = local.find((s) => s.id === row.id);
      if (slot) await loadLocal(slot);
      return;
    }
    await loadCloud({
      id: row.id,
      name: row.name,
      updatedAt: row.updatedAt ?? 0,
      auto: row.auto,
    });
  };

  const pickNew = async (channel: RomanceSaveChannel, row: SlotRow) => {
    if (busyId || !onSelectNew || row.occupied) return;
    if (channel === "cloud" && row.id !== AUTO_SLOT_ID && !canCreateManualCloudSave(quotaView, false)) {
      setErr(`云存档已满（${quotaView.used}/${quotaView.limit}），请删除腾位后再开新局。`);
      return;
    }
    setBusyId(row.id);
    try {
      onSelectNew({ channel, slotId: row.id });
      onClose();
    } finally {
      setBusyId(null);
    }
  };

  if (!open) return null;

  const title = isNew ? "选择开局存档" : "读取存档";

  const renderNewRow = (channel: RomanceSaveChannel, row: SlotRow) => (
    <div key={`${channel}-${row.id}`} className="flex items-center gap-3 rounded-xl border border-line bg-paper p-3">
      <div className="min-w-0 flex-1">
        <p className="truncate font-serif font-bold text-ink">
          {row.occupied ? row.name : row.auto ? (channel === "cloud" ? "云端自动存档" : "自动存档") : "空存档位"}
        </p>
        {row.occupied ? (
          <>
            {row.summary ? <p className="truncate text-[12px] text-ink">{row.summary}</p> : null}
            <p className="text-[11px] text-ink-soft">
              {row.hint ||
                `${row.auto ? "自动存档 · " : ""}${row.updatedAt != null ? new Date(row.updatedAt).toLocaleString("zh-CN") : ""}`}
            </p>
          </>
        ) : (
          <p className="text-[11px] italic text-ink-soft">空位 · 可直接在此开新局</p>
        )}
      </div>
      {row.occupied ? (
        <button
          type="button"
          disabled={busyId === row.id}
          onClick={() => void readExisting(channel, row)}
          className="rounded-lg bg-jade px-3 py-1.5 text-xs font-medium text-paper-2 transition hover:brightness-110 disabled:opacity-50"
        >
          读取
        </button>
      ) : (
        <button
          type="button"
          disabled={busyId === row.id}
          onClick={() => void pickNew(channel, row)}
          className="rounded-lg bg-jade px-3 py-1.5 text-xs font-medium text-paper-2 transition hover:brightness-110 disabled:opacity-50"
        >
          在此开新
        </button>
      )}
    </div>
  );

  return (
    <Modal panelClassName="ui-dialog-game" title={title} onClose={onClose}>
      <div className="mb-3 flex gap-1 rounded-xl bg-paper-2 p-1" role="tablist" aria-label="存档来源">
        {(
          [
            ["local", "本地存档"],
            ["cloud", "云存档"],
          ] as const
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={tab === id}
            className={`flex-1 rounded-lg px-3 py-2 text-[13px] font-semibold transition ${
              tab === id ? "bg-jade text-paper-2 shadow-sm" : "text-ink-soft hover:text-ink"
            }`}
            onClick={() => setTab(id)}
          >
            {label}
          </button>
        ))}
      </div>

      {isNew ? (
        <p className="mb-2 text-[12px] leading-relaxed text-ink-soft">
          请选择本局进度写入的存档位。已有存档可在右侧读取；空位可直接开新局。
        </p>
      ) : null}

      {err ? <p className="mb-2 text-[12px] text-danger">{err}</p> : null}
      {loading ? <p className="py-8 text-center text-sm text-ink-soft" role="status">正在加载游玩进度…</p> : null}

      {!loading && tab === "local" && (
        <div className="max-h-[50vh] space-y-2 overflow-y-auto">
          {localRows.length === 0 ? (
            <p className="py-8 text-center text-sm text-ink-soft">本机暂无存档。</p>
          ) : isNew ? (
            localRows.map((row) => renderNewRow("local", row))
          ) : (
            localRows.map((s) => (
              <div key={s.id} className="flex items-center gap-3 rounded-xl border border-line bg-paper p-3">
                <div className="min-w-0 flex-1">
                  <p className="truncate font-serif font-bold text-ink">{s.name}</p>
                  {s.summary ? <p className="truncate text-[12px] text-ink">{s.summary}</p> : null}
                  <p className="text-[11px] text-ink-soft">{s.hint}</p>
                </div>
                <button
                  type="button"
                  disabled={busyId === s.id}
                  onClick={() => {
                    const slot = local.find((x) => x.id === s.id);
                    if (slot) void loadLocal(slot);
                  }}
                  className="rounded-lg bg-jade px-3 py-1.5 text-xs font-medium text-paper-2 transition hover:brightness-110 disabled:opacity-50"
                >
                  读取
                </button>
              </div>
            ))
          )}
        </div>
      )}

      {!loading && tab === "cloud" && (
        <div className="max-h-[50vh] space-y-2 overflow-y-auto">
          {cloudOff ? (
            <div className="rounded-xl border border-line bg-paper-2/60 p-4 text-center">
              <p className="text-sm text-ink-soft">
                {cloudOff.kind === "off" && cloudOff.reason === "not-logged-in"
                  ? isNew
                    ? "登录后可用云存档开新局"
                    : "登录后可读取云存档"
                  : "云存档暂不可用"}
              </p>
              {cloudOff.kind === "off" && cloudOff.reason === "not-logged-in" ? (
                <button
                  type="button"
                  className="mt-2 text-xs font-semibold text-jade"
                  onClick={() => openCloudLogin()}
                >
                  去登录
                </button>
              ) : null}
            </div>
          ) : !isNew && cloudRows.length === 0 ? (
            <p className="py-8 text-center text-sm text-ink-soft">云端暂无存档。</p>
          ) : isNew ? (
            <>
              <p className="mb-1 text-[11px] text-ink-soft">
                手动云存档已用 {quotaView.used} / {quotaView.limit}
                {quotaView.isMember ? " · 会员" : " · 普通"}
              </p>
              {cloudRows.map((row) => renderNewRow("cloud", row))}
            </>
          ) : (
            cloudRows.map((s) => (
              <div key={s.id} className="flex items-center gap-3 rounded-xl border border-line bg-paper p-3">
                <div className="min-w-0 flex-1">
                  <p className="truncate font-serif font-bold text-ink">{s.name}</p>
                  <p className="text-[11px] text-ink-soft">
                    {s.auto ? "自动存档 · " : ""}
                    {s.updatedAt != null ? new Date(s.updatedAt).toLocaleString("zh-CN") : ""}
                  </p>
                </div>
                <button
                  type="button"
                  disabled={busyId === s.id}
                  onClick={() => void loadCloud({ id: s.id, name: s.name, updatedAt: s.updatedAt ?? 0, auto: s.auto })}
                  className="rounded-lg bg-jade px-3 py-1.5 text-xs font-medium text-paper-2 transition hover:brightness-110 disabled:opacity-50"
                >
                  读取
                </button>
              </div>
            ))
          )}
        </div>
      )}

      <p className="mt-3 text-center text-[11px] text-ink-soft">
        {isNew
          ? "已有存档点「读取」继续；空位可直接开新局。"
          : "开始新游戏不会删除这里的存档，可随时回来读取。"}
      </p>
    </Modal>
  );
}
