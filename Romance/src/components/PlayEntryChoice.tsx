/**
 * 功能注释：正式进局后的开局方式选择——先选「新开一局 / 读取存档」，再进人设或读档列表。
 * 无可用存档时「读取存档」置灰并提示「暂无可用存档」。
 */
import { useEffect, useState } from "react";
import { cloudList, cloudOffReason } from "../lib/cloudSaves";
import { getStorageGameFileId, listSaves, setStorageGameFileId } from "../lib/storage";

type Props = {
  fileId?: string;
  onNewGame: () => void;
  onLoadSave: () => void;
};

export default function PlayEntryChoice({ fileId, onNewGame, onLoadSave }: Props) {
  const [probing, setProbing] = useState(true);
  const [hasSaves, setHasSaves] = useState(false);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      setProbing(true);
      const id = String(fileId || getStorageGameFileId() || "").trim();
      if (id) setStorageGameFileId(id);
      let found = false;
      try {
        const locals = await listSaves();
        found = locals.length > 0;
        if (!found && id && !cloudOffReason(id, false)) {
          try {
            const cloud = await cloudList(id);
            found = cloud.length > 0;
          } catch {
            /* 云端失败不挡本机判断 */
          }
        }
      } catch {
        found = false;
      }
      if (!cancelled) {
        setHasSaves(found);
        setProbing(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [fileId]);

  return (
    <div
      className="mx-auto w-full max-w-md rounded-2xl border border-line bg-paper p-5 shadow-sm"
      data-play-entry-choice="1"
      role="dialog"
      aria-label="选择开局方式"
    >
      <h2 className="font-serif text-lg font-bold text-ink">选择开局方式</h2>
      <p className="mt-1 text-[12.5px] leading-relaxed text-ink-soft">
        新开一局将填写玩家人设；读取存档可直接回到已有进度，无需再填人设。
      </p>

      <div className="mt-5 space-y-2.5">
        <button
          type="button"
          onClick={onNewGame}
          className="flex w-full items-center justify-between rounded-xl border border-jade/40 bg-jade/10 px-4 py-3 text-left transition hover:border-jade hover:bg-jade/15"
        >
          <span>
            <span className="block text-[14px] font-bold text-ink">新开一局</span>
            <span className="mt-0.5 block text-[11.5px] text-ink-soft">填写人设，创建新存档并开始</span>
          </span>
          <span className="text-jade" aria-hidden>
            ›
          </span>
        </button>

        <button
          type="button"
          disabled={probing || !hasSaves}
          onClick={onLoadSave}
          className="flex w-full items-center justify-between rounded-xl border border-line bg-paper-2 px-4 py-3 text-left transition hover:border-jade/40 disabled:cursor-not-allowed disabled:opacity-45"
          aria-disabled={probing || !hasSaves}
        >
          <span>
            <span className="block text-[14px] font-bold text-ink">读取存档</span>
            <span className="mt-0.5 block text-[11.5px] text-ink-soft">
              {probing ? "正在检查存档…" : hasSaves ? "从本地或云端存档继续" : "暂无可用存档"}
            </span>
          </span>
          <span className="text-ink-soft" aria-hidden>
            ›
          </span>
        </button>
      </div>
    </div>
  );
}
