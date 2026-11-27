import { useEffect, useRef, useState } from "react";
import { AUDIO_MAX_MB, EMBED_MB, playableSrc } from "../game/audioLib";
import { usePlatformAudio } from "../game/platformAudio";
import { addBgm, localTrackBlob, localTracks } from "./BgmPanel";
import { applyMusicRows, bgmSourceOf, musicRows, SOURCE_LABEL, type MusicRow, type MusicSlice } from "../lib/modMusic";
import { useGame } from "../store/gameCtx";
import { IconPause, IconPlay } from "../lib/icons";
import MusicUploadDialog from "./MusicUploadDialog";

/* 模组编辑器 · 音乐：一份列表，五种来源。存储仍写回 bgm / audioRefs / platformAudioRefs。
 * 功能注释：「＋ 上传音乐」进弹窗，顶部 tab 切换本地上传 / 平台素材库 / 作品音频库；平台曲子只走弹窗 tab，不另挂独立入口。 */
const sid = () => `t${Date.now().toString(36).slice(-4)}${Math.random().toString(36).slice(2, 4)}`;
const inp = "min-w-0 w-full rounded-lg border border-line bg-paper px-2 py-1 text-[12.5px] text-ink outline-none focus:border-jade";
const btn = "rounded-full border border-line bg-paper px-2.5 py-1 text-[11.5px] font-semibold text-ink transition hover:border-jade hover:text-jade disabled:opacity-40";
export default function ModBgmEditor({ bgm, audioRefs, platformAudioRefs, platformAutoplay, musicOrder, onChange }: MusicSlice & { onChange: (patch: ReturnType<typeof applyMusicRows>) => void }) {
  const PLATFORM_AUDIO = usePlatformAudio(); // 运营后台音频库（加载完成后自动刷新）
  const { game } = useGame();
  const author = (game?.audio ?? []).map((a) => ({ id: a.id, name: a.name, src: a.src }));
  const look = { author, platform: PLATFORM_AUDIO };
  const rows = musicRows({ bgm, audioRefs, platformAudioRefs, platformAutoplay, musicOrder }, look);
  const [lib, setLib] = useState<{ id: string; name: string; size: number }[]>([]);
  const [msg, setMsg] = useState("");
  const [trying, setTrying] = useState<string | null>(null);
  const [pickerOpen, setPickerOpen] = useState(false);
  const audio = useRef<HTMLAudioElement | null>(null);
  useEffect(() => { void localTracks().then(setLib); return () => audio.current?.pause(); }, []);

  const commit = (next: MusicRow[]) => onChange(applyMusicRows(next));
  const pushBgm = (name: string, src: string, into = rows) => {
    const id = sid();
    return [...into, { key: `b:${id}`, source: bgmSourceOf(src), id, name, src, autoplay: false, missing: false, nameLocked: false } satisfies MusicRow];
  };

  const upload = async (files: File[]) => {
    const notes: string[] = [];
    let next = rows;
    for (const f of files) {
      if (f.size > AUDIO_MAX_MB * 1048576) {
        notes.push(`「${f.name}」超过 ${AUDIO_MAX_MB} MB，上传失败`);
        continue;
      }
      const name = f.name.replace(/\.[^.]+$/, "");
      if (f.size <= EMBED_MB * 1048576) {
        const src = await new Promise<string>((r) => { const fr = new FileReader(); fr.onload = () => r(String(fr.result)); fr.readAsDataURL(f); });
        next = pushBgm(name, src, next);
        notes.push(`「${name}」已内嵌`);
      } else {
        const [nt] = await addBgm([f]);
        setLib(await localTracks());
        if (nt) { next = pushBgm(name, `local:${nt.id}`, next); notes.push(`「${name}」较大，已存入本机音乐库（导出分享不带着）`); }
      }
    }
    if (next !== rows) commit(next);
    setMsg(notes.join("；"));
    setPickerOpen(false);
  };

  const preview = async (row: MusicRow) => {
    if (trying === row.key) { audio.current?.pause(); setTrying(null); return; }
    audio.current?.pause();
    if (row.missing || !row.src) { setMsg(row.source === "ref" || row.source === "platform" ? "这首已失效，库里没有可播放的文件" : "这首没有音频地址"); return; }
    let src = row.src;
    if (src.startsWith("local:")) {
      const blob = await localTrackBlob(src.slice(6));
      if (!blob) { setMsg("本机音乐库里已经没有这首"); return; }
      src = URL.createObjectURL(blob);
    } else if (src.startsWith("idb:")) {
      const u = await playableSrc(src);
      if (!u) { setMsg("作品音频库里已经没有这首文件"); return; }
      src = u;
    }
    const a = new Audio(src);
    audio.current = a;
    a.onended = () => setTrying(null);
    a.play().then(() => setTrying(row.key)).catch(() => setMsg(`「${row.name}」无法播放，检查链接或格式`));
  };

  // 功能注释：已加入的曲子不再隐藏，列表里标「已上传」并置灰，作者回来看也知道传过哪些
  const refChoices = author.map((a) => ({ ...a, added: rows.some((r) => r.source === "ref" && r.id === a.id) }));
  const platChoices = PLATFORM_AUDIO.map((p) => ({ ...p, added: rows.some((r) => r.source === "platform" && r.id === p.id) }));
  const localChoices = lib.map((t) => ({ ...t, added: rows.some((r) => r.source === "local" && r.src === `local:${t.id}`) }));

  const addPlatform = (id: string) => {
    const p = PLATFORM_AUDIO.find((x) => x.id === id);
    if (!p || rows.some((r) => r.source === "platform" && r.id === id)) return;
    commit([...rows, { key: p.id, source: "platform", id: p.id, name: p.name, src: p.src, autoplay: false, missing: false, nameLocked: true }]);
    setPickerOpen(false);
  };
  const addWorkRef = (id: string) => {
    const a = author.find((x) => x.id === id);
    if (!a || rows.some((r) => r.source === "ref" && r.id === id)) return;
    commit([...rows, { key: `a:${id}`, source: "ref", id, name: a.name, src: a.src, autoplay: false, missing: false, nameLocked: true }]);
    setPickerOpen(false);
  };
  const addLocal = (id: string) => {
    const t = lib.find((x) => x.id === id);
    if (!t) return;
    commit(pushBgm(t.name, `local:${t.id}`));
    setPickerOpen(false);
  };

  return (
    <div className="space-y-2">
      {rows.map((row, i) => (
        <div key={row.key} className="space-y-1.5 rounded-xl border border-line bg-paper-2 p-2">
          <div className="flex items-center gap-1.5">
            <button type="button" className={`${btn} shrink-0`} onClick={() => void preview(row)} aria-label="试听">{trying === row.key ? <IconPause size={14} /> : <IconPlay size={14} />}</button>
            {row.nameLocked
              ? <span className="min-w-0 flex-1 truncate text-[12.5px] text-ink">{row.name}</span>
              : <input className={`${inp} ${row.name.trim() ? "" : "!border-danger"}`} value={row.name} placeholder="曲名" onChange={(e) => commit(rows.map((r, j) => (j === i ? { ...r, name: e.target.value } : r)))} />}
            <span className="shrink-0 rounded-full bg-line/60 px-1.5 text-[10px] text-ink-soft">{SOURCE_LABEL[row.source]}</span>
            {row.missing && <span className="shrink-0 rounded-full bg-danger/15 px-1.5 text-[10px] text-danger">失效</span>}
            <button type="button" className={`${btn} shrink-0`} disabled={i === 0} onClick={() => { const l = [...rows]; [l[i - 1], l[i]] = [l[i], l[i - 1]]; commit(l); }} aria-label="上移">↑</button>
            <button type="button" className={`${btn} shrink-0`} disabled={i === rows.length - 1} onClick={() => { const l = [...rows]; [l[i + 1], l[i]] = [l[i], l[i + 1]]; commit(l); }} aria-label="下移">↓</button>
            <button type="button" className={`${btn} shrink-0`} onClick={() => commit(rows.filter((_, j) => j !== i))} aria-label="删除">×</button>
          </div>
          {row.source === "link" && <input className={inp} value={row.src ?? ""} placeholder="https://…mp3" onChange={(e) => commit(rows.map((r, j) => (j === i ? { ...r, src: e.target.value.trim() } : r)))} />}
          {row.source !== "ref" && !row.missing && (
            <label className="flex items-center gap-1.5 text-[11.5px] text-ink-soft">
              <input type="checkbox" checked={row.autoplay} onChange={(e) => commit(rows.map((r) => ({ ...r, autoplay: r.key === row.key ? e.target.checked : false })))} className="accent-[var(--jade)]" />
              进入本世界时自动播放（只能选一首）
            </label>
          )}
        </div>
      ))}

      <div className="flex flex-wrap gap-1.5">
        {/* 功能注释：统一入口弹窗；平台曲 / 作品库 / 本机库都走 tab，禁止再挂平台曲独立下拉 */}
        <button type="button" className="rounded-full bg-jade px-3 py-1 text-[11.5px] font-semibold text-white" onClick={() => setPickerOpen(true)}>＋ 上传音乐</button>
      </div>
      {msg && <p className="text-[11px] text-jade">{msg}</p>}
      <p className="text-[11px] leading-relaxed text-ink-soft">单个音频文件最大 {AUDIO_MAX_MB} MB。</p>

      {pickerOpen && (
        <MusicUploadDialog
          localChoices={localChoices}
          platChoices={platChoices}
          refChoices={refChoices}
          maxMb={AUDIO_MAX_MB}
          onClose={() => setPickerOpen(false)}
          onUpload={upload}
          onLocal={addLocal}
          onPlatform={(track) => addPlatform(track.id)}
          onWork={(track) => addWorkRef(track.id)}
        />
      )}
    </div>
  );
}
