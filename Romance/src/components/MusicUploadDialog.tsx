import { useRef, useState } from "react";
import { loadPlatformAudioFromApi, type PlatformAudio } from "../game/platformAudio";
import type { AudioKind } from "../lib/types";
import { Modal } from "./ui";

const inp = "min-w-0 w-full rounded-lg border border-line bg-paper px-2 py-1 text-[12.5px] text-ink outline-none focus:border-jade";
const TAB_IDS = ["local", "platform", "work"] as const;
type UploadTab = (typeof TAB_IDS)[number];
const AUDIO_KIND_LABEL: Record<AudioKind, string> = {
  bgm: "背景音乐",
  sfx: "音效",
  amb: "环境氛围音",
};
const TAB_LABEL: Record<UploadTab, string> = {
  local: "本地上传",
  platform: "平台音乐素材库",
  work: "作品音频库",
};

type Choice = { id: string; name: string; added: boolean };
type WorkChoice = Choice & { src: string };

export default function MusicUploadDialog({
  localChoices, platChoices, refChoices, maxMb, localAction = "加入", busy, onClose, onUpload, onLocal, onPlatform, onWork,
}: {
  localChoices: Choice[];
  platChoices: (PlatformAudio & Choice)[];
  refChoices: WorkChoice[];
  maxMb: number;
  localAction?: string;
  busy?: boolean;
  onClose: () => void;
  onUpload: (files: File[]) => Promise<void>;
  onLocal: (id: string) => void;
  onPlatform: (track: PlatformAudio) => void;
  onWork: (track: WorkChoice) => void;
}) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [uploadTab, setUploadTab] = useState<UploadTab>("local");
  const [platformKind, setPlatformKind] = useState<AudioKind | "">("");
  const [platformTag, setPlatformTag] = useState("");
  const platformTags = [...new Set(platChoices.flatMap((track) => track.tags ?? []))].sort((a, b) => a.localeCompare(b, "zh-CN"));
  const selectedPlatformTag = platformTags.includes(platformTag) ? platformTag : "";
  const filteredPlatformChoices = platChoices.filter((track) =>
    (!platformKind || track.kind === platformKind) && (!selectedPlatformTag || track.tags?.includes(selectedPlatformTag)),
  );

  return (
    <Modal title="添加音乐" onClose={onClose}>
      <div className="space-y-3">
        <div role="tablist" aria-label="添加音乐来源" className="flex flex-wrap gap-1.5 border-b border-line pb-2">
          {TAB_IDS.map((id) => (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={uploadTab === id}
              className={`rounded-full px-3 py-1 text-[12px] font-semibold transition ${uploadTab === id ? "bg-jade text-white" : "border border-line bg-paper text-ink hover:border-jade hover:text-jade"}`}
              onClick={() => {
                setUploadTab(id);
                if (id === "platform") void loadPlatformAudioFromApi(true);
              }}
            >
              {TAB_LABEL[id]}
            </button>
          ))}
        </div>

        {uploadTab === "local" && (
          <div role="tabpanel" aria-label="本地上传" className="space-y-2.5">
            <input ref={fileRef} type="file" multiple accept="audio/*,.mp3,.m4a,.aac,.wav,.ogg,.flac,.opus" className="hidden" disabled={busy}
              onChange={async (e) => { const files = Array.from(e.currentTarget.files ?? []); e.currentTarget.value = ""; if (files.length) await onUpload(files); }} />
            <button type="button" className="w-full rounded-xl border border-dashed border-line bg-paper-2 px-3 py-6 text-[13px] font-semibold text-ink transition hover:border-jade hover:text-jade" disabled={busy} onClick={() => fileRef.current?.click()}>
              点击选择本机音频文件（可多选）
            </button>
            <p className="text-[11px] leading-relaxed text-ink-soft">单个音频文件最大 {maxMb} MB。</p>
            {localChoices.length > 0 && (
              <div className="space-y-1.5">
                <p className="text-[11.5px] font-bold text-ink">本机音乐库</p>
                <ul className="max-h-48 space-y-1 overflow-y-auto">
                  {localChoices.map((t) => (
                    <li key={t.id}>
                      <button type="button" disabled={t.added} className="flex w-full items-center justify-between rounded-lg border border-line bg-paper px-2.5 py-1.5 text-left text-[12.5px] text-ink transition hover:border-jade disabled:cursor-default disabled:opacity-60 disabled:hover:border-line" onClick={() => onLocal(t.id)}>
                        <span className="min-w-0 truncate">{t.name}</span>
                        {t.added ? <span className="shrink-0 text-[11px] text-ink-soft">已上传</span> : <span className="shrink-0 text-[11px] text-jade">{localAction}</span>}
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        )}

        {uploadTab === "platform" && (
          <div role="tabpanel" aria-label="平台音乐素材库" className="space-y-2">
            {platChoices.length === 0 ? (
              <p className="text-[12px] text-ink-soft">平台曲库暂无可用曲子</p>
            ) : (
              <>
              <div className="grid grid-cols-2 gap-2">
                <label className="min-w-0 space-y-1 text-[12px] text-ink-soft">
                  <span>音频类型</span>
                  <select className={inp} value={platformKind} onChange={(e) => setPlatformKind(e.target.value as AudioKind | "")}>
                    <option value="">全部类型</option>
                    {Object.entries(AUDIO_KIND_LABEL).map(([kind, label]) => <option key={kind} value={kind}>{label}</option>)}
                  </select>
                </label>
                <label className="min-w-0 space-y-1 text-[12px] text-ink-soft">
                  <span>平台分类</span>
                  <select className={inp} value={selectedPlatformTag} onChange={(e) => setPlatformTag(e.target.value)}>
                    <option value="">全部分类</option>
                    {platformTags.map((tag) => <option key={tag} value={tag}>{tag}</option>)}
                  </select>
                </label>
              </div>
              {filteredPlatformChoices.length === 0 ? <p className="text-[12px] text-ink-soft">没有符合当前分类的音频</p> : (
              <ul className="max-h-64 space-y-1 overflow-y-auto">
                {filteredPlatformChoices.map((p) => (
                  <li key={p.id}>
                    <button type="button" disabled={p.added} className="flex w-full items-center justify-between rounded-lg border border-line bg-paper px-2.5 py-1.5 text-left text-[12.5px] text-ink transition hover:border-jade disabled:cursor-default disabled:opacity-60 disabled:hover:border-line" onClick={() => onPlatform(p)}>
                      <span className="min-w-0">
                        <span className="block truncate">{p.name}</span>
                        <span className="block break-words text-[11px] text-ink-soft">{[AUDIO_KIND_LABEL[p.kind], ...(p.tags ?? [])].join(" · ")}</span>
                      </span>
                      {p.added ? <span className="shrink-0 text-[11px] text-ink-soft">已上传</span> : <span className="shrink-0 text-[11px] text-jade">加入</span>}
                    </button>
                  </li>
                ))}
              </ul>
              )}
              </>
            )}
          </div>
        )}

        {uploadTab === "work" && (
          <div role="tabpanel" aria-label="作品音频库" className="space-y-2">
            {refChoices.length === 0 ? (
              <p className="text-[12px] text-ink-soft">作品音频库还是空的，先在音频库上传后再来引用</p>
            ) : (
              <ul className="max-h-64 space-y-1 overflow-y-auto">
                {refChoices.map((a) => (
                  <li key={a.id}>
                    <button type="button" disabled={a.added} className="flex w-full items-center justify-between rounded-lg border border-line bg-paper px-2.5 py-1.5 text-left text-[12.5px] text-ink transition hover:border-jade disabled:cursor-default disabled:opacity-60 disabled:hover:border-line" onClick={() => onWork(a)}>
                      <span className="min-w-0 truncate">{a.name}</span>
                      {a.added ? <span className="shrink-0 text-[11px] text-ink-soft">已上传</span> : <span className="shrink-0 text-[11px] text-jade">引用</span>}
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}
      </div>
    </Modal>
  );
}
