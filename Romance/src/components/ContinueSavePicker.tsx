/**
 * 功能注释：继续游戏 · 读档面板。
 * 本地 / 云端分栏列出，互不同步合并展示，便于验收「两份不同进度」分别读取。
 */
import { useCallback, useEffect, useState } from "react";
import { Modal } from "./ui";
import {
  cloudGet,
  cloudList,
  cloudOffReason,
  openCloudLogin,
  type CloudSlotSummary,
} from "../lib/cloudSaves";
import {
  getStorageGameFileId,
  listSaves,
  setStorageGameFileId,
  type SaveSlot,
} from "../lib/storage";
import type { GameState } from "../lib/types";
import { markRomanceCloudSaveLoaded, markRomanceLocalSaveLoaded } from "../lib/romanceActiveSave";

type Tab = "local" | "cloud";

type Props = {
  open: boolean;
  fileId?: string;
  onClose: () => void;
  onLoad: (state: GameState) => void;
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

export default function ContinueSavePicker({ open, fileId, onClose, onLoad }: Props) {
  const [tab, setTab] = useState<Tab>("local");
  const [local, setLocal] = useState<SaveSlot[]>([]);
  const [cloud, setCloud] = useState<CloudSlotSummary[]>([]);
  const [loading, setLoading] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const gameId = String(fileId || getStorageGameFileId() || "").trim();
  const cloudOff = cloudOffReason(gameId, false);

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
          setCloud(await cloudList(gameId));
        } catch (e) {
          setCloud([]);
          setErr(e instanceof Error ? e.message : "云存档列表加载失败");
        }
      } else {
        setCloud([]);
      }
    } finally {
      setLoading(false);
    }
  }, [gameId]);

  useEffect(() => {
    if (!open) return;
    setTab("local");
    void refresh();
  }, [open, refresh]);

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

  if (!open) return null;

  return (
    <Modal panelClassName="ui-dialog-game" title="读取存档" onClose={onClose}>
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

      {err ? <p className="mb-2 text-[12px] text-danger">{err}</p> : null}
      {loading ? <p className="py-8 text-center text-sm text-ink-soft" role="status">正在加载游玩进度…</p> : null}

      {!loading && tab === "local" && (
        <div className="max-h-[50vh] space-y-2 overflow-y-auto">
          {local.length === 0 ? (
            <p className="py-8 text-center text-sm text-ink-soft">本机暂无存档。</p>
          ) : (
            local.map((s) => (
              <div key={s.id} className="flex items-center gap-3 rounded-xl border border-line bg-paper p-3">
                <div className="min-w-0 flex-1">
                  <p className="truncate font-serif font-bold text-ink">{s.name}</p>
                  {s.state?.saveSummary ? (
                    <p className="truncate text-[12px] text-ink">{s.state.saveSummary}</p>
                  ) : null}
                  <p className="text-[11px] text-ink-soft">{slotHint(s)}</p>
                </div>
                <button
                  type="button"
                  disabled={busyId === s.id}
                  onClick={() => void loadLocal(s)}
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
                  ? "登录后可读取云存档"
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
          ) : cloud.length === 0 ? (
            <p className="py-8 text-center text-sm text-ink-soft">云端暂无存档。</p>
          ) : (
            cloud.map((s) => (
              <div key={s.id} className="flex items-center gap-3 rounded-xl border border-line bg-paper p-3">
                <div className="min-w-0 flex-1">
                  <p className="truncate font-serif font-bold text-ink">{s.name}</p>
                  <p className="text-[11px] text-ink-soft">
                    {s.auto ? "自动存档 · " : ""}
                    {new Date(s.updatedAt).toLocaleString("zh-CN")}
                  </p>
                </div>
                <button
                  type="button"
                  disabled={busyId === s.id}
                  onClick={() => void loadCloud(s)}
                  className="rounded-lg bg-jade px-3 py-1.5 text-xs font-medium text-paper-2 transition hover:brightness-110 disabled:opacity-50"
                >
                  读取
                </button>
              </div>
            ))
          )}
        </div>
      )}

      <p className="mt-3 text-center text-[11px] text-ink-soft">开始新游戏不会删除这里的存档，可随时回来读取。</p>
    </Modal>
  );
}
