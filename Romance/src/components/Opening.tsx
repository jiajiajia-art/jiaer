/**
 * 开幕页：优先播自定义开场页（opening.page）；否则用内置排版播 opening 里的标题 / 段落等旧字段。
 * 旧模组字段仍由此处读取，作者可在「开场剧情」中编辑。
 * 禁止系统追加手记标题、时间、地点或 AI 开局剧情；点「开始」后再入局并由剧情区单独生成开局。
 */
import { useEffect, useRef, useState } from "react";
import { useGame } from "../store/gameCtx";
import { wallet } from "../game/wallet";
import { getWorldSlot } from "../mods/registry";
import type { OpeningCopy } from "../mods/types";
import { worldCoverImageUrl } from "./Cover";
import { isOpeningStartMessage, isUsableOpeningPage, openingSrcDoc, postOpening, type OpeningPageData } from "../lib/openingPage";
import { asModArray } from "../lib/asModArray";
import { isAuthorPreview } from "../lib/authorPreview";

const GENERIC_OPENING: OpeningCopy = {
  kicker: "Prologue · 开幕",
  title: "开幕",
  cta: "开始",
};

const fill = (t: string, v: Record<string, string>) => t.replace(/\{(\w+)\}/g, (m, k: string) => v[k] ?? m);

export default function Opening() {
  const { game, go } = useGame();
  const [shown, setShown] = useState(0);

  const p = game?.player;
  const backgroundId = game?.sim.char.backgroundId ?? "";
  const father = p?.extra?.find((e) => e.label === "父亲职业")?.value ?? "";
  const mother = p?.extra?.find((e) => e.label === "母亲职业")?.value ?? "";
  const school = p?.extra?.find((e) => e.label === "母校")?.value ?? "";
  const name = p?.name ?? "她";

  const copy = getWorldSlot("opening") ?? GENERIC_OPENING;
  const openingTitle = copy.title ?? "开幕";
  const background = copy.image || worldCoverImageUrl();
  const money = game ? wallet.balance(game).toLocaleString("zh-CN") : "";
  const vars: Record<string, string> = { name, school, father, mother, money };
  const parents = copy.parents ? fill(copy.parents[backgroundId] ?? copy.parents.default ?? "", vars) : "";
  vars.parents = parents;

  // 功能注释：开幕正文仅用编辑器固定文案 / HTML；AI 开局剧情在点「开始」后于剧情区生成
  // paragraphs 常被 AI 写成对象；asModArray 后再 map，禁止 .map/.filter 崩开幕
  const paragraphs = asModArray<unknown>(copy.paragraphs)
    .map((t) => fill(typeof t === "string" ? t : String(t ?? ""), vars))
    .filter((t) => typeof t === "string" && t.trim());
  const where = game?.world.location || "住处";
  const when = game?.world.time || "第 1 周";
  const html = copy.html
    ? fill(copy.html, { ...vars, location: where, time: when })
        .replace(/<script[\s\S]*?<\/script>/gi, "")
        .replace(/\son\w+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, "")
    : "";

  // 功能注释：残缺 page 当没有自定义开场，走段落/html 或直接入局
  const usablePage = isUsableOpeningPage(copy.page) ? copy.page.trim() : "";
  const empty = !paragraphs.length && !html && !usablePage && !copy.video && !copy.image;
  useEffect(() => {
    if (empty) go("game");
  }, [empty, go]);

  useEffect(() => {
    if (shown >= paragraphs.length) return;
    const t = setTimeout(() => setShown((n) => n + 1), shown === 0 ? 600 : 1600);
    return () => clearTimeout(t);
  }, [shown, paragraphs.length]);

  const pageRef = useRef<HTMLIFrameElement>(null);
  const pageData: OpeningPageData | null = usablePage
    ? {
        kicker: copy.kicker ?? "Prologue · 开幕",
        title: openingTitle,
        subtitle: copy.subtitle ?? "",
        name,
        location: where,
        time: when,
        paragraphs,
        html,
        writing: false,
        ready: true,
        failed: false,
        stage: "",
        waiting: copy.waiting ?? "",
        cta: copy.cta ?? "开始",
        image: copy.image ?? "",
        video: copy.video ?? "",
      }
    : null;
  const pageKey = pageData ? JSON.stringify(pageData) : "";
  useEffect(() => {
    if (pageData) postOpening(pageRef.current?.contentWindow, pageData);
  }, [pageKey]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!usablePage) return;
    // 功能注释：进局信号兼容字符串/对象；优先校验来自本 iframe，部分 WebView 上 source 对不上时仍放行 start，避免预览卡死
    const h = (e: MessageEvent) => {
      if (!isOpeningStartMessage(e.data)) return;
      const frameWin = pageRef.current?.contentWindow;
      if (frameWin && e.source && e.source !== frameWin) return;
      go("game");
    };
    window.addEventListener("message", h);
    return () => window.removeEventListener("message", h);
  }, [usablePage, go]);

  const [film, setFilm] = useState(copy.videoMode === "full" && !!copy.video);
  const endFilm = () => (paragraphs.length || html || usablePage ? setFilm(false) : go("game"));
  if (film) {
    return (
      <main className="relative flex h-dvh items-center justify-center bg-black" aria-label="开场视频">
        <video
          src={copy.video || undefined}
          autoPlay
          playsInline
          controls={false}
          onEnded={endFilm}
          className="h-full w-full object-contain"
        />
        <button
          type="button"
          onClick={endFilm}
          className="absolute right-4 top-[max(16px,env(safe-area-inset-top))] rounded-full border border-white/30 bg-black/40 px-4 py-1.5 text-[12.5px] text-white/85 backdrop-blur transition hover:bg-black/60"
        >
          跳过 ›
        </button>
      </main>
    );
  }

  if (empty) return null;

  if (pageData && usablePage) {
    const previewing = isAuthorPreview();
    const enterLabel = (copy.cta ?? "进入游戏").trim() || "进入游戏";
    // 功能注释：外层吃满舞台高度；iframe 用绝对定位铺满「顶到底栏之上」，避免 flex-1 在审核预览里高度塌成黑屏；
    // 底部宿主 CTA 始终在 DOM 流里可点（预览/正式、鼠标/触屏），不依赖 iframe 内按钮。
    return (
      <main
        className={`relative flex flex-col bg-black ${previewing ? "h-full min-h-[16rem]" : "h-dvh"}`}
        aria-label="开场剧情"
        data-opening-custom="1"
      >
        <div className="relative min-h-0 flex-1 bg-black">
          <iframe
            ref={pageRef}
            title="开场页"
            sandbox="allow-scripts allow-popups"
            srcDoc={openingSrcDoc(usablePage)}
            onLoad={() => postOpening(pageRef.current?.contentWindow, pageData)}
            className="absolute inset-0 h-full w-full border-0 touch-manipulation [color-scheme:normal]"
          />
        </div>
        <div
          className="relative z-10 shrink-0 border-t border-white/15 bg-black/95 px-4 pt-3 backdrop-blur"
          style={{ paddingBottom: "max(12px, env(safe-area-inset-bottom))" }}
          data-opening-enter-bar="1"
        >
          <button
            type="button"
            onClick={() => go("game")}
            className="inline-flex min-h-11 w-full touch-manipulation items-center justify-center rounded-full bg-jade-deep px-7 py-2.5 text-sm font-semibold text-white transition hover:brightness-110 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-jade active:scale-[0.99]"
          >
            {enterLabel}
          </button>
        </div>
      </main>
    );
  }

  // 功能注释：审核/作者预览须传 preview，吃满预览舞台并水平居中，避免宽屏卡片贴左、底栏被裁
  return (
    <BuiltInOpening
      copy={copy}
      paragraphs={paragraphs}
      html={html}
      shown={shown}
      preview={isAuthorPreview()}
      onReveal={() => setShown(paragraphs.length)}
      onStart={() => go("game")}
    />
  );
}

export function BuiltInOpening({ copy, paragraphs, html, shown, onReveal, onStart, preview = false }: {
  copy: OpeningCopy;
  paragraphs: string[];
  html: string;
  shown: number;
  onReveal?: () => void;
  onStart?: () => void;
  preview?: boolean;
}) {
  const openingTitle = copy.title ?? "开幕";
  const ready = !!html || shown >= paragraphs.length;
  const cover = copy.video && copy.videoMode !== "full" ? "video" : copy.image ? "image" : null;

  return (
    <main
      className={`flex flex-col items-center overflow-y-auto overscroll-y-contain bg-paper px-4 [-webkit-overflow-scrolling:touch] sm:px-8 ${preview ? "h-full min-h-0 py-6 sm:py-8" : "min-h-dvh pb-[max(32px,env(safe-area-inset-bottom))] pt-[max(32px,env(safe-area-inset-top))]"}`}
      aria-label="开场剧情"
      data-opening-editor-only="1"
      data-opening-layout={preview ? "preview" : "play"}
    >
      <article className="mx-auto w-full max-w-[600px] shrink-0 rounded-[var(--radius-ui-lg)] border border-line bg-paper-2 px-5 py-7 text-ink shadow-[var(--shadow-ui-lift)] sm:px-9 sm:py-9">
        <header className="pb-2 text-center">

        {copy.kicker ? (
          <p className="text-[11px] font-semibold uppercase tracking-[0.4em] text-coral">{copy.kicker}</p>
        ) : null}
        {openingTitle ? (
          <h1 className="mt-1 text-balance text-[clamp(1.5rem,5vw,2.25rem)] font-semibold leading-tight text-ink [font-family:var(--font-serif)]">{openingTitle}</h1>
        ) : null}
        {copy.subtitle ? <p className="mt-2 text-sm text-ink-soft">{copy.subtitle}</p> : null}
        </header>

        {cover ? (
          <figure className="relative mt-4 w-full overflow-hidden rounded-xl border border-line">
            {cover === "video" ? (
              <video
                src={copy.video || undefined}
                autoPlay
                muted
                loop
                playsInline
                poster={copy.image}
                className="block aspect-video w-full object-cover"
              />
            ) : (
              <img src={copy.image || undefined} alt="" className="block aspect-video w-full object-cover" />
            )}
          </figure>
        ) : null}

        {html ? (
          <div className="story-prose mt-5 w-full text-left leading-[1.95]" dangerouslySetInnerHTML={{ __html: html }} />
        ) : paragraphs.length ? (
          <div className="mt-5 w-full space-y-4 text-left">
            {paragraphs.map((text, i) => (
              <p
                key={i}
                className="story-prose text-[15px] leading-[1.95] text-ink transition-all duration-700 ease-out motion-reduce:transition-none"
                style={{ opacity: i < shown ? 1 : 0, transform: i < shown ? "translateY(0)" : "translateY(4px)" }}
              >
                {text}
              </p>
            ))}
          </div>
        ) : null}

        <footer className="mt-6 flex w-full flex-col items-center gap-3 pt-2">
          {!ready ? (
            <button
              type="button"
              onClick={onReveal}
              className="text-[12.5px] tracking-wide text-ink-soft transition hover:text-coral"
            >
              跳过 ›
            </button>
          ) : copy.waiting ? (
            <span className="text-[12px] tracking-wide text-ink-soft">{copy.waiting}</span>
          ) : null}
          <button
            type="button"
            onClick={onStart}
            disabled={!ready}
            className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-full bg-jade-deep px-7 py-2.5 text-sm font-semibold text-white transition hover:brightness-110 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-jade disabled:opacity-40 sm:w-auto"
          >
            {copy.cta ?? "开始"}

          </button>
        </footer>
      </article>
    </main>
  );
}



