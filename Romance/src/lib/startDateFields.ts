/**
 * ① 基础 · 开局日期：固定 YYYY.MM.DD（年补零到 4 位），创作者输入/选择年/月/日。
 * 年份允许 1–9999，禁止 100–2200 固定下拉范围。
 */

export const START_DATE_RE = /^\d{4}\.\d{2}\.\d{2}$/;
export const START_DATE_YEAR_MIN = 1;
export const START_DATE_YEAR_MAX = 9999;

export type StartDateParts = { year: number; month: number; day: number };

/** 功能注释：按公历算当月天数；不用 Date.UTC(0–99)（会被当成 19xx） */
export function daysInMonth(year: number, month: number): number {
  const y = Math.floor(year);
  const m = Math.floor(month);
  if (!Number.isFinite(y) || !Number.isFinite(m) || m < 1 || m > 12) return 31;
  if (m === 2) {
    const leap = (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0;
    return leap ? 29 : 28;
  }
  return [31, 0, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][m - 1] ?? 31;
}

/** 功能注释：年份是否为 1–9999 的整数 */
export function isValidStartDateYear(year: number): boolean {
  return Number.isInteger(year) && year >= START_DATE_YEAR_MIN && year <= START_DATE_YEAR_MAX;
}

/**
 * 功能注释：校验手动输入的年份字符串；通过返回 null，否则返回可读中文提示。
 * 空、非数字、超出 1–9999、超过 4 位均禁止提交。
 */
export function startDateYearInputError(raw: string): string | null {
  const t = String(raw ?? "").trim();
  if (!t) return "请输入年份";
  if (!/^\d+$/.test(t)) return "年份须为数字";
  if (t.length > 4) return "年份最多 4 位";
  const n = Number(t);
  if (!Number.isInteger(n) || n < START_DATE_YEAR_MIN || n > START_DATE_YEAR_MAX) {
    return `年份须在 ${START_DATE_YEAR_MIN}–${START_DATE_YEAR_MAX} 之间`;
  }
  return null;
}

/** 功能注释：月日是否在该年合法；非法时返回提示文案 */
export function startDateDayInputError(year: number, month: number, day: number): string | null {
  if (!isValidStartDateYear(year)) return `年份须在 ${START_DATE_YEAR_MIN}–${START_DATE_YEAR_MAX} 之间`;
  if (!Number.isInteger(month) || month < 1 || month > 12) return "月份须在 1–12 之间";
  const dim = daysInMonth(year, month);
  if (!Number.isInteger(day) || day < 1 || day > dim) {
    return `${year} 年 ${month} 月没有 ${day} 日，请改选 1–${dim} 日`;
  }
  return null;
}

/** 功能注释：把草稿/旧稿里的 2005.01.03 / 2005-01-03 / 1.1.1 解析成数字三元组 */
export function parseStartDateParts(raw: string | null | undefined): StartDateParts | null {
  const s = String(raw ?? "").trim();
  if (!s) return null;
  const m = s.match(/^(\d{1,4})[-./](\d{1,2})[-./](\d{1,2})$/);
  if (!m) return null;
  const year = Number(m[1]);
  const month = Number(m[2]);
  const day = Number(m[3]);
  if (!Number.isFinite(year) || !Number.isFinite(month) || !Number.isFinite(day)) return null;
  if (!isValidStartDateYear(year)) return null;
  if (month < 1 || month > 12) return null;
  const dim = daysInMonth(year, month);
  if (day < 1 || day > dim) return null;
  return { year, month, day };
}

/** 功能注释：拼成引擎契约格式 YYYY.MM.DD（年补零到 4 位）；非法则返回空串 */
export function formatStartDate(parts: StartDateParts | null | undefined): string {
  if (!parts) return "";
  const year = Math.floor(parts.year);
  const month = Math.floor(parts.month);
  const day = Math.floor(parts.day);
  if (!Number.isFinite(year) || !Number.isFinite(month) || !Number.isFinite(day)) return "";
  if (!isValidStartDateYear(year)) return "";
  if (month < 1 || month > 12) return "";
  const dim = daysInMonth(year, month);
  if (day < 1 || day > dim) return "";
  return `${String(year).padStart(4, "0")}.${String(month).padStart(2, "0")}.${String(day).padStart(2, "0")}`;
}

/**
 * 功能注释：改年/月时把日夹到当月合法范围，避免选了 31 再改到 2 月仍残留非法串。
 */
export function clampStartDateParts(parts: Partial<StartDateParts> & { year: number; month: number }): StartDateParts {
  const yearRaw = Math.floor(parts.year);
  const year = isValidStartDateYear(yearRaw) ? yearRaw : START_DATE_YEAR_MIN;
  const month = Math.min(12, Math.max(1, Math.floor(parts.month) || 1));
  const dim = daysInMonth(year, month);
  const dayRaw = parts.day != null ? Math.floor(parts.day) : 1;
  const day = Math.min(dim, Math.max(1, Number.isFinite(dayRaw) ? dayRaw : 1));
  return { year, month, day };
}

/**
 * 功能注释：年份不再提供 100–2200 固定列表；保留 API 兼容，仅在需要时回显当前年。
 */
export function startDateYearOptions(current?: number): number[] {
  if (current != null && isValidStartDateYear(Math.floor(current))) return [Math.floor(current)];
  return [];
}
