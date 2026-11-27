import { SAMPLING_FIELDS, type Sampling } from "../lib/sampling";

export default function SamplingFields({ value, fallback, onChange }: {
  value?: Sampling;
  fallback: Sampling;
  onChange: (value: Sampling | undefined) => void;
}) {
  return (
    <div className="space-y-2">
      <div className="grid gap-2 sm:grid-cols-2">
        {SAMPLING_FIELDS.map(({ key, label, min, max, step, hint }) => (
          <label key={key} className="block min-w-0 text-[12px] text-ink">
            <span className="font-semibold">{label}</span>
            <input type="number" min={min} max={max} step={step} value={value?.[key] ?? ""}
              placeholder={String(fallback[key] ?? "未设置")}
              className="mt-1 block w-full rounded-lg border border-line bg-paper px-2 py-1.5"
              onChange={(e) => {
                const next = { ...value };
                const number = e.currentTarget.valueAsNumber;
                if (!Number.isFinite(number)) delete next[key];
                else next[key] = Math.min(max, Math.max(min, step === 1 ? Math.round(number) : number));
                onChange(Object.keys(next).length ? next : undefined);
              }} />
            <span className="mt-1 block text-ink-soft">{hint}</span>
          </label>
        ))}
      </div>
      {value && <button type="button" className="text-[12px] font-semibold text-jade" onClick={() => onChange(undefined)}>恢复默认</button>}
    </div>
  );
}
