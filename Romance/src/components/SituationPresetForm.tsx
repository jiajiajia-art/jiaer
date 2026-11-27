import { useState, type FormEvent } from "react";

type Preset = { name: string; fields: string[] };

const fieldClass = "w-full rounded-lg border border-line bg-paper px-2.5 py-1.5 text-ink";

export default function SituationPresetForm({ label, presets, event = false, onAdd }: {
  label: string;
  presets: Preset[];
  event?: boolean;
  onAdd: (entry: { title: string; content: string; keywords: string[]; day: number }) => void;
}) {
  const [preset, setPreset] = useState<Preset>();
  const [open, setOpen] = useState(false);
  const [error, setError] = useState("");

  const submit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!preset) return;
    const form = new FormData(e.currentTarget);
    const title = String(form.get("title") ?? "").trim();
    const parts = preset.fields.map((_, i) => String(form.get("part-" + i) ?? "").trim());
    const keywords = String(form.get("keywords") ?? "").split(/[,，、\n]/).map((word) => word.trim()).filter(Boolean);
    const day = Number(form.get("day"));
    if (!title || parts.some((part) => !part) || (event ? !Number.isSafeInteger(day) || day < 1 : !keywords.length)) {
      setError("请填好正文和标题，并填写有效的触发天数或检索关键词。");
      return;
    }
    onAdd({ title, content: parts.join("\n\n"), keywords: [...new Set(keywords)], day });
    setPreset(undefined);
    setOpen(false);
  };

  return (
    <div className="rounded-xl border border-line bg-paper-2/40 px-3 py-2 text-[12px]">
      <button type="button" aria-expanded={open} onClick={() => setOpen(!open)} className="font-semibold text-ink">{label}</button>
      {open && (
        <div className="mt-2 space-y-2">
          <div className="flex flex-wrap gap-1.5">
            {presets.map((option) => (
              <button key={option.name} type="button" aria-pressed={preset === option} onClick={() => {
                setError("");
                setPreset(option);
              }}
                className="rounded-full border border-line bg-paper px-2.5 py-1 text-ink aria-pressed:border-jade">
                {option.name}
              </button>
            ))}
          </div>
          {preset && (
            <form key={preset.name} onSubmit={submit} className="space-y-2">
              <label className="block">标题<input name="title" required pattern=".*\S.*" className={fieldClass} /></label>
              {preset.fields.map((question, i) => (
                <label key={question} className="block">
                  {question}
                  <textarea name={"part-" + i} required rows={2} className={fieldClass} />
                </label>
              ))}
              {event
                ? <label className="block">开局后第几天触发<input name="day" type="number" min={1} step={1} required className={fieldClass} /></label>
                : <label className="block">检索关键词<input name="keywords" required placeholder="多个关键词用逗号隔开" className={fieldClass} /></label>}
              {error && <p role="alert" className="text-danger">{error}</p>}
              <button type="submit" className="rounded-full border border-jade bg-paper px-3 py-1 font-semibold text-ink">添加到草稿</button>
            </form>
          )}
        </div>
      )}
    </div>
  );
}
