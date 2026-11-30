/**
 * 功能注释：正式 play=1 顶栏——视觉跟作者预览 Studio Tally 条一致（深色控制条 + 指示灯），
 * 文案仍是「剧本游玩 / 重新开局 / 返回作品详情」，不挂 Rec / STUDIO PREVIEW / 测试档。
 * 返回详情：三选一（保存并退出 / 不保存退出 / 取消），按当前本地或云存档通道落盘。
 */
import type { CSSProperties } from "react";
import { useGame } from "../store/gameCtx";
import { getWorld } from "../mods/registry";
import {
  discardRomanceProgressForExit,
  prepareRomanceExit,
  saveRomanceProgressForExit,
} from "../lib/romanceExitSave";
import { useConfirm, useTripleConfirm } from "./EditorKit";

/** 功能注释：兼容旧事件名；现已改为通道直存，不再依赖打开存档面板 */
export const OPEN_SAVES_EVENT = "funloom:open-romance-saves";

export default function PlayerPlayChrome({ returnHref }: { returnHref: string }) {
  const { go, busy, game } = useGame();
  const [confirm, confirmEl] = useConfirm();
  const [askExit, exitEl] = useTripleConfirm();
  const worldTitle = (getWorld().chain[0]?.name || "").trim() || game?.player?.name || "剧本游玩";

  const leaveNow = () => {
    try {
      window.location.replace(returnHref);
    } catch {
      window.location.href = returnHref;
    }
  };

  const back = async () => {
    if (busy) return;
    const prompt = await prepareRomanceExit(game);
    const choice = await askExit(prompt.message, {
      title: prompt.title,
      save: "保存并退出",
      discard: "不保存退出",
      cancel: "取消",
    });
    if (choice === "cancel") return;
    if (choice === "save") {
      if (!game) {
        leaveNow();
        return;
      }
      const ok = await saveRomanceProgressForExit(game);
      if (!ok) {
        const stillLeave = await confirm("保存失败，是否仍要离开？未保存的进度可能丢失。", {
          ok: "仍要离开",
          cancel: "留下",
          danger: true,
        });
        if (!stillLeave) return;
      }
      leaveNow();
      return;
    }
    discardRomanceProgressForExit();
    leaveNow();
  };

  const restart = async () => {
    if (busy) return;
    if (!(await confirm("重新开局？将回到开局方式选择；当前局内界面会先退出（存档仍保留，可在读档里继续）。", { ok: "重新开局" }))) return;
    go("create");
  };

  return (
    <>
      {confirmEl}
      {exitEl}
      <style>{`
        @keyframes ppc-play-blink {
          0%, 100% { opacity: 1; box-shadow: 0 0 0 0 rgba(255, 59, 48, 0.55); }
          50% { opacity: 0.55; box-shadow: 0 0 0 6px rgba(255, 59, 48, 0); }
        }
        .ppc-root {
          --ppc-ink: #f4efe6;
          --ppc-mute: #9a9288;
          --ppc-line: rgba(244, 239, 230, 0.14);
          --ppc-rec: #ff3b30;
          --ppc-panel: #141210;
          --ppc-panel-2: #1c1916;
          font-family: "IBM Plex Mono", "SF Mono", "Cascadia Code", "Consolas", ui-monospace, monospace;
        }
      `}</style>
      <div
        className="ppc-root relative z-[80] w-full shrink-0"
        role="region"
        aria-label="剧本游玩控制条"
        data-player-play-chrome="1"
      >
        <div
          className="pointer-events-auto border-b"
          style={{
            background: "linear-gradient(180deg, var(--ppc-panel) 0%, var(--ppc-panel-2) 100%)",
            borderColor: "var(--ppc-line)",
            boxShadow: "0 12px 28px -18px rgba(0,0,0,0.65)",
          }}
        >
          {/* 功能注释：顶栏内容贴满左右，禁止 max-w 居中导致右侧留白 */}
          <div className="flex h-12 w-full items-center gap-3 px-3 sm:px-4">
            <div className="flex shrink-0 items-center gap-2" title="正式游玩">
              <span
                aria-hidden
                className="h-2.5 w-2.5 rounded-full"
                style={{
                  background: "var(--ppc-rec)",
                  animation: "ppc-play-blink 1.4s ease-in-out infinite",
                }}
              />
              <span
                className="text-[11px] font-bold uppercase tracking-[0.22em]"
                style={{ color: "var(--ppc-rec)" }}
              >
                Play
              </span>
              <span
                className="hidden rounded-sm px-1.5 py-0.5 text-[10.5px] font-bold tracking-[0.16em] sm:inline"
                style={{ background: "var(--ppc-rec)", color: "#fff" }}
              >
                剧本游玩
              </span>
            </div>

            <span aria-hidden className="h-4 w-px shrink-0" style={{ background: "var(--ppc-line)" }} />

            <div className="min-w-0 flex-1">
              <p className="truncate text-[12.5px] font-semibold tracking-wide" style={{ color: "var(--ppc-ink)" }}>
                {worldTitle}
              </p>
              <p className="truncate text-[10px] tracking-[0.08em]" style={{ color: "var(--ppc-mute)" }}>
                LIVE PLAY · 正式存档
              </p>
            </div>

            <div className="flex shrink-0 items-center gap-1.5">
              <ChromeBtn onClick={() => { void restart(); }} label="重新开局" disabled={busy} />
              <ChromeBtn onClick={() => { void back(); }} label="返回作品详情" tone="primary" />
            </div>
          </div>
        </div>
      </div>
    </>
  );
}

function ChromeBtn({
  label,
  onClick,
  tone = "ghost",
  disabled,
}: {
  label: string;
  onClick: () => void;
  tone?: "ghost" | "primary";
  disabled?: boolean;
}) {
  const style: CSSProperties = {
    border: "1px solid var(--ppc-line)",
    color: "var(--ppc-ink)",
    background: "transparent",
  };
  if (tone === "primary") {
    style.background = "var(--ppc-ink)";
    style.color = "#141210";
    style.border = "1px solid var(--ppc-ink)";
  }
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className="rounded-md px-2.5 py-1 text-[11px] font-bold tracking-wide transition hover:brightness-110 active:scale-[0.98] disabled:opacity-45"
      style={style}
    >
      {label}
    </button>
  );
}
