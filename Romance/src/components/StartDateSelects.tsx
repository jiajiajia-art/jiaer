/**
 * 功能注释：开局日期用网站风格的 div 下拉（酒红选中态），禁止原生 <select>/<input type=date>。
 * 年：直接输入 1–9999（最多 4 位），无固定年份列表；月/日仍为滚动选项，并按公历校验。
 */
import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import {
  clampStartDateParts,
  daysInMonth,
  formatStartDate,
  parseStartDateParts,
  startDateDayInputError,
  startDateYearInputError,
  START_DATE_YEAR_MIN,
  START_DATE_YEAR_MAX,
  type StartDateParts,
} from "../lib/startDateFields";

type Props = {
  value?: string;
  prefix?: ReactNode;
  onChange: (next: string | undefined) => void;
  /** 透传给根节点，供作者必填定位 */
  "data-author-field"?: string;
};

type OpenPart = "year" | "month" | "day" | null;

/** 功能注释：月/日触发器 + 滚动选项；年另走 YearInputPanel */
function DatePartPicker({
  part,
  label,
  display,
  open,
  disabled,
  options,
  selected,
  onToggle,
  onPick,
  panelId,
}: {
  part: "month" | "day";
  label: string;
  display: string;
  open: boolean;
  disabled?: boolean;
  options: { value: number; text: string }[];
  selected?: number;
  onToggle: () => void;
  onPick: (v: number) => void;
  panelId: string;
}) {
  const listRef = useRef<HTMLDivElement>(null);
  const [typed, setTyped] = useState("");
  const [hint, setHint] = useState<string | null>(null);
  const min = 1;
  const max = options.length;
  const typedNumber = Number(typed);
  const canApply = typed !== "" && Number.isInteger(typedNumber) && typedNumber >= min && typedNumber <= max;
  const applyTyped = () => {
    if (!canApply) {
      setHint(typed === "" ? `请输入${label}` : `${label}须在 ${min}–${max} 之间`);
      return;
    }
    setHint(null);
    setTyped("");
    onPick(typedNumber);
  };

  useEffect(() => {
    if (!open || selected == null || !listRef.current) return;
    const el = listRef.current.querySelector<HTMLElement>(`[data-opt="${selected}"]`);
    el?.scrollIntoView({ block: "center" });
  }, [open, selected]);

  return (
    <div className={`start-date-part${open ? " is-open" : ""}${disabled ? " is-disabled" : ""}`}>
      <button
        type="button"
        className={`start-date-trigger${open ? " is-open" : ""}${selected != null ? " has-value" : ""}`}
        aria-label={`开局${label}`}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={panelId}
        disabled={disabled}
        onClick={() => {
          if (!disabled) {
            setTyped("");
            setHint(null);
            onToggle();
          }
        }}
      >
        <span className="start-date-trigger-num">{display}</span>
        <span className="start-date-trigger-unit">{label}</span>
      </button>
      {open ? (
        <div id={panelId} className={`start-date-panel-shell start-date-panel--${part}`}>
          <div className="start-date-entry">
            <input
              type="text"
              inputMode="numeric"
              maxLength={2}
              aria-label={`手动输入${label}（${min}–${max}）`}
              aria-invalid={hint != null || (typed !== "" && !canApply)}
              placeholder={`${min}–${max}`}
              value={typed}
              onChange={(e) => {
                setTyped(e.target.value.replace(/\D/g, "").slice(0, 2));
                setHint(null);
              }}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  applyTyped();
                }
              }}
            />
            <button type="button" disabled={!canApply} onClick={applyTyped}>确定</button>
          </div>
          {hint ? <p className="start-date-entry-hint" role="alert">{hint}</p> : null}
          <div ref={listRef} className="start-date-panel" role="listbox" aria-label={`选择${label}`}>
            {options.map((opt) => {
              const on = selected === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  role="option"
                  data-opt={opt.value}
                  aria-selected={on}
                  className={`start-date-opt${on ? " is-on" : ""}`}
                  onClick={() => {
                    setTyped("");
                    setHint(null);
                    onPick(opt.value);
                  }}
                >
                  {opt.text}
                </button>
              );
            })}
          </div>
        </div>
      ) : null}
    </div>
  );
}

/** 功能注释：年份面板——只允许直接输入 1–9999，无固定年份网格 */
function YearInputPanel({
  open,
  display,
  selected,
  panelId,
  onToggle,
  onPick,
}: {
  open: boolean;
  display: string;
  selected?: number;
  panelId: string;
  onToggle: () => void;
  onPick: (v: number) => void;
}) {
  const [typed, setTyped] = useState(selected != null ? String(selected) : "");
  const [hint, setHint] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setTyped(selected != null ? String(selected) : "");
      setHint(null);
    }
  }, [open, selected]);

  const applyTyped = () => {
    const err = startDateYearInputError(typed);
    if (err) {
      setHint(err);
      return;
    }
    setHint(null);
    onPick(Number(typed.trim()));
  };

  return (
    <div className={`start-date-part${open ? " is-open" : ""}`}>
      <button
        type="button"
        className={`start-date-trigger${open ? " is-open" : ""}${selected != null ? " has-value" : ""}`}
        aria-label="开局年"
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={onToggle}
      >
        <span className="start-date-trigger-num">{display}</span>
        <span className="start-date-trigger-unit">年</span>
      </button>
      {open ? (
        <div id={panelId} className="start-date-panel-shell start-date-panel--year" role="dialog" aria-label="输入开局年份">
          <div className="start-date-entry">
            <input
              type="text"
              inputMode="numeric"
              maxLength={4}
              autoFocus
              aria-label={`输入年份（${START_DATE_YEAR_MIN}–${START_DATE_YEAR_MAX}）`}
              aria-invalid={hint != null}
              placeholder={`${START_DATE_YEAR_MIN}–${START_DATE_YEAR_MAX}`}
              value={typed}
              onChange={(e) => {
                setTyped(e.target.value.replace(/\D/g, "").slice(0, 4));
                setHint(null);
              }}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  applyTyped();
                }
              }}
            />
            <button
              type="button"
              disabled={!!startDateYearInputError(typed)}
              onClick={applyTyped}
            >
              确定
            </button>
          </div>
          {hint ? <p className="start-date-entry-hint" role="alert">{hint}</p> : (
            <p className="start-date-entry-hint start-date-entry-hint--mute">直接输入年份，最多 4 位（{START_DATE_YEAR_MIN}–{START_DATE_YEAR_MAX}）</p>
          )}
        </div>
      ) : null}
    </div>
  );
}

export default function StartDateSelects({ value, prefix, onChange, "data-author-field": authorField }: Props) {
  const uid = useId();
  const rootRef = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState<OpenPart>(null);
  const [dayHint, setDayHint] = useState<string | null>(null);
  const parts = parseStartDateParts(value);
  const year = parts?.year;
  const month = parts?.month;
  const day = parts?.day;
  const dim = year != null && month != null ? daysInMonth(year, month) : 31;

  const commit = (next: Partial<StartDateParts> & { year?: number; month?: number; day?: number }) => {
    const y = next.year ?? year;
    const m = next.month ?? month;
    if (y == null || m == null) {
      onChange(undefined);
      setDayHint(null);
      return;
    }
    const wantDay = next.day ?? day ?? 1;
    const dayErr = startDateDayInputError(y, m, wantDay);
    if (dayErr && next.day != null) {
      // 功能注释：用户显式点了非法日——禁止提交并提示；改年/月时仍夹取
      setDayHint(dayErr);
      return;
    }
    const clamped = clampStartDateParts({
      year: y,
      month: m,
      day: wantDay,
    });
    if (clamped.day !== wantDay) {
      setDayHint(`${y} 年 ${m} 月没有 ${wantDay} 日，已改为 ${clamped.day} 日`);
    } else {
      setDayHint(null);
    }
    onChange(formatStartDate(clamped) || undefined);
  };

  useEffect(() => {
    if (!open) return;
    const onDoc = (e: MouseEvent) => {
      if (!rootRef.current?.contains(e.target as Node)) setOpen(null);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(null);
    };
    document.addEventListener("mousedown", onDoc);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDoc);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const monthOpts = Array.from({ length: 12 }, (_, i) => i + 1).map((m) => ({
    value: m,
    text: String(m),
  }));
  const dayOpts = Array.from({ length: dim }, (_, i) => i + 1).map((d) => ({
    value: d,
    text: String(d),
  }));

  return (
    <div
      ref={rootRef}
      className="start-date-selects"
      data-author-field={authorField}
    >
      {prefix}
      <YearInputPanel
        open={open === "year"}
        display={year != null ? String(year) : "—"}
        selected={year}
        panelId={`${uid}-year`}
        onToggle={() => setOpen((o) => (o === "year" ? null : "year"))}
        onPick={(v) => {
          commit({ year: v, month: month ?? 1, day: day ?? 1 });
          setOpen("month");
        }}
      />
      <DatePartPicker
        part="month"
        label="月"
        display={month != null ? String(month) : "—"}
        open={open === "month"}
        disabled={year == null}
        options={monthOpts}
        selected={month}
        panelId={`${uid}-month`}
        onToggle={() => setOpen((o) => (o === "month" ? null : "month"))}
        onPick={(v) => {
          commit({ year: year!, month: v, day: day ?? 1 });
          setOpen("day");
        }}
      />
      <DatePartPicker
        part="day"
        label="日"
        display={day != null ? String(day) : "—"}
        open={open === "day"}
        disabled={year == null || month == null}
        options={dayOpts}
        selected={day}
        panelId={`${uid}-day`}
        onToggle={() => setOpen((o) => (o === "day" ? null : "day"))}
        onPick={(v) => {
          commit({ year: year!, month: month!, day: v });
          setOpen(null);
        }}
      />
      {year != null ? (
        <button
          type="button"
          className="start-date-clear"
          onClick={() => {
            onChange(undefined);
            setOpen(null);
            setDayHint(null);
          }}
        >
          清除
        </button>
      ) : null}
      {dayHint ? <p className="start-date-entry-hint start-date-row-hint" role="status">{dayHint}</p> : null}
    </div>
  );
}
