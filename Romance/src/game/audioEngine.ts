/* ═══════════════ 音频播放器（运行时单例）═══════════════
 * 多声道：同一时间最多一首 BGM（切换时停止旧曲，再淡入新曲）；音效 / 氛围音可叠加。
 * 音量分层相乘、互不覆盖：平台全局音量 × 作品音量 × 单条音频音量 × 本次指令音量。
 * 发出信号：播放结束 / 淡入完成 / 淡出完成 —— 供原生触发器（trigger.kind = "audio"）消费。 */
import { useSyncExternalStore } from "react";
import type { AudioCmd, AudioSignal } from "../lib/types";
import { loadGlobal, saveGlobal } from "../lib/saveScope";
import { loopOf, playableSrc, resolveAudio } from "./audioLib";

type Ch = { id: string; a: HTMLAudioElement; mult: number; k: number; timer: number; vt: number; bgm: boolean; stopping: boolean };
const K_VOL = "star:audio:global";
const st = { global: loadGlobal<number>(K_VOL, 1), work: 1, bgm: null as string | null, playing: [] as string[] };
const chans = new Map<string, Ch>();
const ls = new Set<() => void>();
let ver = 0;
const emitUi = () => { ver++; st.playing = [...chans.keys()]; ls.forEach((f) => f()); };
export const useAudioEngine = () => { useSyncExternalStore((f) => { ls.add(f); return () => { ls.delete(f); }; }, () => ver); return st; };

/* —— 信号 —— */
let signals: { on: AudioSignal; id: string }[] = [];
const sigL = new Set<() => void>();
function signal(on: AudioSignal, id: string) { signals = [...signals, { on, id }].slice(-20); sigL.forEach((f) => f()); }
export const takeAudioSignals = () => { const s = signals; signals = []; return s; };
export const onAudioSignal = (f: () => void) => { sigL.add(f); return () => { sigL.delete(f); }; };

/* —— 与「游戏设置 · 背景音乐」个人播放器互斥：作品 BGM 开播时暂停它 —— */
const externalPlayers = new Map<string, () => void>();
export const setExternalPause = (owner: string, pause: () => void) => { externalPlayers.set(owner, pause); };
function pauseOtherMusic(owner?: string) {
  for (const [id, pause] of externalPlayers) if (id !== owner) pause();
}
/** 功能注释：场景/事件 BGM 是否占着声道（含切歌等待中），供歌单开局播放避让，避免两套播放器叠歌 */
export function bgmOccupied(): boolean {
  if (pendingBgm) return true;
  if (st.bgm && chans.get(st.bgm) && !chans.get(st.bgm)!.a.paused && !chans.get(st.bgm)!.stopping) return true;
  for (const c of chans.values()) if (c.bgm && !c.a.paused && !c.stopping) return true;
  return false;
}
function killAllBgm() {
  for (const c of [...chans.values()]) if (c.bgm) kill(c);
}

const vol = (c: Ch) => Math.max(0, Math.min(1, st.global * st.work * (resolveAudio(c.id)?.volume ?? 1) * c.mult * c.k));
const apply = (c: Ch) => { c.a.volume = vol(c); };
export const globalVolume = () => st.global;
export function setGlobalVolume(v: number) { st.global = v; saveGlobal(K_VOL, v); chans.forEach(apply); emitUi(); }
export function setWorkVolume(v: number) { if (st.work === v) return; st.work = v; chans.forEach(apply); emitUi(); }

function ramp(c: Ch, to: number, ms: number, done?: () => void) {
  window.clearInterval(c.timer);
  c.timer = 0;
  if (!(ms > 0)) { c.k = to; apply(c); done?.(); return; }
  const from = c.k, t0 = Date.now();
  c.timer = window.setInterval(() => {
    const p = Math.min(1, (Date.now() - t0) / ms);
    c.k = from + (to - from) * p; apply(c);
    if (p >= 1) { window.clearInterval(c.timer); c.timer = 0; done?.(); }
  }, 40);
}
function kill(c: Ch) {
  window.clearInterval(c.timer);
  window.clearInterval(c.vt);
  c.a.onended = null;
  c.a.pause();
  c.a.removeAttribute("src");
  if (chans.get(c.id) !== c) return;
  chans.delete(c.id);
  if (st.bgm === c.id) st.bgm = null;
  emitUi();
}

export async function play(id: string, o: { volume?: number; fade?: number } = {}) {
  const asset = resolveAudio(id);
  if (!asset) return false;
  // 功能注释：缺 kind 的曲目按 BGM 处理，避免被当成可叠加音效导致多首循环叠在一起
  if (asset.kind === "bgm" || asset.kind == null) return switchBgm(id, o);
  const old = chans.get(id);
  if (old) kill(old);
  return start(id, o, false);
}
async function start(id: string, o: { volume?: number; fade?: number }, bgm: boolean, request?: number) {
  const asset = resolveAudio(id);
  if (!asset) return false;
  const src = await playableSrc(asset.src);
  if (!src || (bgm && request !== bgmRequest)) return false;
  if (bgm) {
    pauseOtherMusic();
    killAllBgm();
  }
  if (bgm && request !== bgmRequest) return false;
  const previous = chans.get(id);
  if (previous) kill(previous);
  const a = new Audio(src);
  a.loop = loopOf(asset);
  const c: Ch = { id, a, mult: o.volume ?? 1, k: 0, timer: 0, vt: 0, bgm, stopping: false };
  chans.set(id, c);
  if (bgm) st.bgm = id;
  a.onended = () => { signal("ended", id); if (chans.get(id) === c) kill(c); };
  apply(c);
  // 功能注释：await play 前后都核对照切歌代数，过期请求必须杀掉自己，否则会与后来者叠播
  if (bgm && request !== bgmRequest) { kill(c); return false; }
  try { await a.play(); } catch { kill(c); return false; }
  if (bgm && request !== bgmRequest) { kill(c); return false; }
  if (chans.get(id) !== c || c.stopping) { if (chans.get(id) !== c) { try { a.pause(); } catch { /* ignore */ } } return false; }
  ramp(c, 1, o.fade ?? asset.fadeIn ?? 0, () => signal("fadeIn", id));
  emitUi();
  return true;
}
export function stop(id: string, fade?: number) {
  if (pendingBgm === id) { bgmRequest++; pendingBgm = null; }
  const c = chans.get(id);
  if (!c) return;
  c.stopping = true;
  ramp(c, 0, fade ?? resolveAudio(id)?.fadeOut ?? 0, () => { kill(c); signal("fadeOut", id); });
}
export function stopAll(fade?: number) { bgmRequest++; pendingBgm = null; for (const c of [...chans.values()]) stop(c.id, fade); }
let bgmRequest = 0;
let pendingBgm: string | null = null;

/** 最新的切歌请求胜出。音源就绪后先停旧曲，再播放新曲。 */
export async function switchBgm(id: string, o: { volume?: number; fade?: number } = {}) {
  if (!resolveAudio(id)) return false;
  const request = ++bgmRequest;
  pendingBgm = id;
  // 功能注释：一占坑就先停歌单/试听，避免 await 音源期间开局曲抢先 a.play() 造成两首歌叠着唱
  stopPreview();
  pauseOtherMusic();
  try {
    const current = chans.get(id);
    if (st.bgm === id && current && !current.a.paused && !current.stopping) {
      if (o.volume != null) setVolume(id, o.volume);
      return true;
    }
    return await start(id, o, true, request);
  } finally {
    if (request === bgmRequest) pendingBgm = null;
  }
}
export function setVolume(id: string | undefined, v: number, fade = 0) {
  const c = chans.get(id || st.bgm || "");
  if (!c) return;
  window.clearInterval(c.vt);
  const from = c.mult, t0 = Date.now();
  if (!(fade > 0)) { c.mult = v; apply(c); return; }
  c.vt = window.setInterval(() => { const p = Math.min(1, (Date.now() - t0) / fade); c.mult = from + (v - from) * p; apply(c); if (p >= 1) window.clearInterval(c.vt); }, 40);
}
/** 外部（个人播放器）开播时让出 BGM 声道 */
export function yieldBgm(owner: string) {
  stopPreview();
  pauseOtherMusic(owner);
  bgmRequest++;
  pendingBgm = null;
  killAllBgm();
}

/* —— 场景 BGM：地点 / RP 房间 / 皮肤。进入自动播放；离开到没有 BGM 的场景时停止由场景开的那首 —— */
let sceneBgm: string | null = null;
export function enterScene(id: string | undefined) {
  if (id && resolveAudio(id)) { sceneBgm = id; void switchBgm(id); return; }
  if (sceneBgm && (st.bgm === sceneBgm || pendingBgm === sceneBgm)) stop(sceneBgm);
  sceneBgm = null;
}

/* —— 执行触发器排进 sim.audioQ 的指令（按存档 + 序号去重，读档 / 重复落盘不会重放）—— */
const done = new Set<string>();
export function runAudioCmds(saveId: string, q: AudioCmd[] | undefined) {
  for (const c of q ?? []) {
    const k = `${saveId}:${c.n}`;
    if (done.has(k)) continue;
    done.add(k); if (done.size > 500) done.delete(done.values().next().value!);
    if (c.op === "play" && c.id) void play(c.id, c);
    else if (c.op === "switchBgm" && c.id) void switchBgm(c.id, c);
    else if (c.op === "stop" && c.id) stop(c.id, c.fade);
    else if (c.op === "stopAll") stopAll(c.fade);
    else if (c.op === "volume") setVolume(c.id, c.volume ?? 1, c.fade);
  }
}

/* —— 编辑器试听（不进声道、不发信号）—— */
let preview: HTMLAudioElement | null = null;
let previewId: string | null = null;
function stopPreview() {
  if (!preview && !previewId) return;
  try { preview?.pause(); } catch { /* ignore */ }
  preview = null;
  previewId = null;
}
export async function previewAudio(id: string | null, src?: string, volume = 1) {
  // 功能注释：点同一条再点一次 = 停止试听；开播前先清掉旧试听，避免与正式 BGM 叠歌
  const same = !!id && previewId === id;
  stopPreview();
  if (!id || !src || same) { emitUi(); return true; }
  const u = await playableSrc(src);
  if (!u) return false;
  if (bgmOccupied()) { emitUi(); return false; }
  preview = new Audio(u); preview.volume = Math.min(1, st.global * st.work * volume);
  preview.onended = () => { previewId = null; emitUi(); };
  previewId = id;
  try { await preview.play(); emitUi(); return true; } catch { previewId = null; emitUi(); return false; }
}
export const previewing = () => previewId;
