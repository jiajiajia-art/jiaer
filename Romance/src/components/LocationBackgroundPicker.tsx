import { useEffect, useRef, useState } from "react";
import { compressImage } from "../lib/freeStyle";
import { fileToScenePortraitDataUrl, isScenePortraitRatio, readFileImageSize, readImageNaturalSize } from "../lib/scenePortrait";
import CreatorAssetLibrary from "./CreatorAssetLibrary";

export default function LocationBackgroundPicker({ value, fallback, onChange }: {
  value?: string;
  fallback?: string;
  onChange: (url?: string) => void;
}) {
  const [libraryOpen, setLibraryOpen] = useState(false);
  const [link, setLink] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const request = useRef(0);
  const changeRef = useRef(onChange);
  changeRef.current = onChange;
  useEffect(() => () => { request.current += 1; }, []);

  const apply = async (source: File | string) => {
    const id = ++request.current;
    setBusy(true);
    setError("");
    try {
      const { width, height } = await (typeof source === "string"
        ? readImageNaturalSize(source)
        : readFileImageSize(source));
      let image: string;
      if (isScenePortraitRatio(width, height)) {
        image = typeof source === "string" ? source : await compressImage(source, 1920);
      } else {
        let file: File;
        if (typeof source === "string") {
          const response = await fetch(source);
          if (!response.ok) throw new Error("无法读取图片");
          const blob = await response.blob();
          file = new File([blob], "location-image", { type: blob.type });
        } else {
          file = source;
        }
        image = await fileToScenePortraitDataUrl(file);
      }
      if (id !== request.current) return;
      changeRef.current(image);
      setLink("");
    } catch {
      if (id === request.current) setError("无法读取或裁剪这张图片。请重新选择，或先下载再上传。");
    } finally {
      if (id === request.current) setBusy(false);
    }
  };

  const preview = value || fallback;
  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-[10.5px] font-bold tracking-[0.16em] text-ink-soft">地点图片</span>
        <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
          <label className="cursor-pointer rounded-md border border-line bg-paper-2 px-2 py-0.5 text-ink hover:border-jade">
            上传图片
            <input type="file" accept="image/*" className="hidden" disabled={busy} onChange={(event) => {
              const file = event.currentTarget.files?.[0];
              event.currentTarget.value = "";
              if (file) void apply(file);
            }} />
          </label>
          <button type="button" disabled={busy} onClick={() => setLibraryOpen(true)} className="rounded-md border border-line px-2 py-0.5 text-ink hover:border-jade">从素材库选择</button>
          {value && <button type="button" disabled={busy} onClick={() => { setError(""); onChange(undefined); }} className="rounded-md border border-line px-2 py-0.5 text-ink-soft hover:text-danger">恢复默认</button>}
        </div>
      </div>
      <div className="flex gap-2">
        <input value={link} onChange={(event) => setLink(event.target.value)} placeholder="输入图片链接" aria-label="地点图片链接"
          className="min-w-0 flex-1 rounded-lg border border-line bg-paper-2 px-2.5 py-1.5 text-[11.5px] text-ink focus:border-jade focus:outline-none" />
        <button type="button" disabled={busy || !/^https?:\/\//i.test(link.trim())} onClick={() => void apply(link.trim())}
          className="rounded-md border border-line px-2 text-[11px] text-ink disabled:opacity-50">使用链接</button>
      </div>
      <p className="text-[11px] text-ink-soft">{busy ? "正在处理图片…" : "9:16 竖图直接使用，其他比例自动居中裁剪。"}</p>
      {error && <p role="alert" className="text-[11px] text-danger">{error}</p>}
      {preview && <img src={preview} alt="地点图片预览" className="h-32 w-[72px] rounded-lg border border-line object-cover" loading="lazy" />}
      {libraryOpen && (
        <CreatorAssetLibrary initialTab="locationImage" initialScope="mine" locationImagePurpose="location_scene" pickMode="image"
          onClose={() => setLibraryOpen(false)} onPickImage={(url) => { setLibraryOpen(false); void apply(url); }} />
      )}
    </div>
  );
}
