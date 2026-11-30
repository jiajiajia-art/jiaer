/**
 * 功能注释：用户输入 XSS 消毒（前端提交前 + 渲染危险 HTML 前）。
 * 规则与后端 Interactive-fiction-backend/services/security/xssSanitize.js 对齐；改一端必须同步另一端与 check。
 */

/** 成对危险块；void（meta/link/base）另表，避免未闭合规则吞掉整篇 HTML */
const DANGEROUS_BLOCK_TAGS =
  'script|style|iframe|frame|frameset|object|embed|applet|noscript|template|svg|math|textarea|title|xmp|plaintext|form';
const DANGEROUS_VOID_TAGS = 'base|link|meta';

const EVENT_HANDLER_NAMES =
  'abort|afterprint|animation\\w*|auxclick|beforeprint|beforeunload|blur|canplay\\w*|change|click|close|contextmenu|copy|cut|dblclick|drag\\w*|drop|durationchange|emptied|ended|error|focus\\w*|formdata|hashchange|input|invalid|keydown|keypress|keyup|load\\w*|message\\w*|mouse\\w*|offline|online|pagehide|pageshow|paste|pause|play\\w*|pointer\\w*|popstate|progress|ratechange|reset|resize|scroll\\w*|search|seek\\w*|select\\w*|show|stalled|storage|submit|suspend|timeupdate|toggle|touch\\w*|transition\\w*|unload|volumechange|waiting|wheel';

const EVENT_HANDLER_ATTR_RE = new RegExp(`\\bon(?:${EVENT_HANDLER_NAMES})\\s*=`, 'gi');
const EVENT_HANDLER_ATTR_TEST_RE = new RegExp(`\\bon(?:${EVENT_HANDLER_NAMES})\\s*=`, 'i');

// eslint-disable-next-line no-control-regex
const CONTROL_CHARS_RE = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F\u202A-\u202E\u2066-\u2069]/g;

const SCHEME_RE =
  /(?:j\s*a\s*v\s*a|v\s*b)\s*s\s*c\s*r\s*i\s*p\s*t\s*:|d\s*a\s*t\s*a\s*:\s*t\s*e\s*x\s*t\s*\/\s*h\s*t\s*m\s*l/gi;

const VOID_DANGEROUS_RE = new RegExp(`<\\s*(?:${DANGEROUS_VOID_TAGS})\\b[^>]*>`, 'gi');
const BLOCK_PAIR_RE = new RegExp(`<\\s*(${DANGEROUS_BLOCK_TAGS})\\b[^>]*>[\\s\\S]*?<\\s*/\\s*\\1\\s*>`, 'gi');
const BLOCK_UNCLOSED_RE = new RegExp(`<\\s*(?:${DANGEROUS_BLOCK_TAGS})\\b[\\s\\S]*$`, 'gi');
const BLOCK_STRAY_CLOSE_RE = new RegExp(`<\\s*/\\s*(?:${DANGEROUS_BLOCK_TAGS}|${DANGEROUS_VOID_TAGS})\\s*>`, 'gi');
const COMMENT_RE = /<!--[\s\S]*?(?:-->|$)|<!\[CDATA\[[\s\S]*?(?:\]\]>|$)|<![a-zA-Z][^>]*>?|<\?[\s\S]*?(?:\?>|>|$)/g;
const TAG_RE = /<\/?[a-zA-Z][^\s/>]*(?:[^>"']|"[^"]*"|'[^']*')*>/g;
const TRAILING_OPEN_TAG_RE = /<\/?[a-zA-Z!?][^>]*$/;
const SUSPICIOUS_QUICK_RE =
  /[<&]|script\s*:|data\s*:\s*text|\bon[a-z]{3,}\s*=|[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F\u202A-\u202E\u2066-\u2069]/i;

const NAMED_ENTITY_MAP: Record<string, string> = {
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
  colon: ':',
  tab: '\t',
  newline: '\n',
};

function safeFromCodePoint(code: number, fallback: string): string {
  if (!Number.isFinite(code) || code < 0 || code > 0x10ffff) return fallback;
  if (code >= 0xd800 && code <= 0xdfff) return fallback;
  try {
    return String.fromCodePoint(code);
  } catch {
    return fallback;
  }
}

function decodeEvasionEntities(text: string): string {
  return text
    .replace(/&#x([0-9a-f]{1,6});?/gi, (m, hex) => safeFromCodePoint(parseInt(hex, 16), m))
    .replace(/&#(\d{1,7});?/g, (m, dec) => safeFromCodePoint(parseInt(dec, 10), m))
    .replace(/&(lt|gt|quot|apos|colon|tab|newline);/gi, (m, name) => NAMED_ENTITY_MAP[String(name).toLowerCase()] ?? m);
}

function toStr(input: unknown): string {
  if (input === null || input === undefined) return '';
  if (typeof input === 'string') return input;
  if (typeof input === 'number' || typeof input === 'boolean' || typeof input === 'bigint') return String(input);
  return '';
}

function truncate(text: string, maxLength: number): string {
  if (!Number.isFinite(maxLength) || maxLength <= 0) return text;
  const chars = Array.from(text);
  return chars.length > maxLength ? chars.slice(0, maxLength).join('') : text;
}

function stripDangerousBlocks(text: string): string {
  let out = text;
  for (let i = 0; i < 10; i += 1) {
    const next = out
      .replace(COMMENT_RE, '')
      // 功能注释：先剔 void 危险标签，再处理成对/未闭合，避免 meta 把正文吞到文末
      .replace(VOID_DANGEROUS_RE, '')
      .replace(BLOCK_PAIR_RE, '')
      .replace(BLOCK_UNCLOSED_RE, '')
      .replace(BLOCK_STRAY_CLOSE_RE, '');
    if (next === out) break;
    out = next;
  }
  return out;
}

function stripSchemes(text: string): string {
  return text.replace(SCHEME_RE, '');
}

export type SanitizePlainOptions = {
  maxLength?: number;
  singleLine?: boolean;
  trim?: boolean;
};

/** 纯文本消毒：昵称 / 标题 / 评论 / 搜索 */
export function sanitizePlainText(input: unknown, options: SanitizePlainOptions = {}): string {
  const { maxLength = 0, singleLine = false, trim = true } = options;
  let out = toStr(input);
  if (!out) return '';
  out = out.replace(CONTROL_CHARS_RE, '');
  if (SUSPICIOUS_QUICK_RE.test(out)) {
    for (let i = 0; i < 10; i += 1) {
      const before = out;
      out = decodeEvasionEntities(out);
      out = stripDangerousBlocks(out);
      out = out.replace(TAG_RE, '');
      out = out.replace(TRAILING_OPEN_TAG_RE, (m) => m.replace(/^</, ''));
      out = stripSchemes(out);
      out = out.replace(EVENT_HANDLER_ATTR_RE, '');
      out = out.replace(CONTROL_CHARS_RE, '');
      if (out === before) break;
    }
  }
  out = out.replace(/\r\n?/g, '\n');
  if (singleLine) out = out.replace(/\s+/g, ' ');
  if (trim) out = out.trim();
  return truncate(out, maxLength);
}

export type SanitizeFreeOptions = {
  maxLength?: number;
  trim?: boolean;
};

/** 长文本：故事设定 / 禁止生成 / 自定义输入 */
export function sanitizeFreeText(input: unknown, options: SanitizeFreeOptions = {}): string {
  const { maxLength = 0, trim = true } = options;
  let out = toStr(input);
  if (!out) return '';
  out = out.replace(CONTROL_CHARS_RE, '');
  if (SUSPICIOUS_QUICK_RE.test(out)) {
    for (let i = 0; i < 10; i += 1) {
      const before = out;
      out = decodeEvasionEntities(out);
      out = stripDangerousBlocks(out);
      out = out.replace(TAG_RE, (tag) => {
        if (EVENT_HANDLER_ATTR_TEST_RE.test(tag)) return '';
        SCHEME_RE.lastIndex = 0;
        if (SCHEME_RE.test(tag)) return '';
        return tag;
      });
      out = out.replace(TRAILING_OPEN_TAG_RE, (m) => {
        const hit = EVENT_HANDLER_ATTR_TEST_RE.test(m) || /[\s/"'`]on[a-z]+\s*=/i.test(m);
        return hit ? '' : m;
      });
      out = stripSchemes(out);
      out = out.replace(EVENT_HANDLER_ATTR_RE, '');
      if (out === before) break;
    }
  }
  out = out.replace(/\r\n?/g, '\n');
  if (trim) out = out.trim();
  return truncate(out, maxLength);
}

export function sanitizeNickname(input: unknown, maxLength = 40): string {
  return sanitizePlainText(input, { singleLine: true, maxLength });
}

export function sanitizeSearchQuery(input: unknown, maxLength = 100): string {
  return sanitizePlainText(input, { singleLine: true, maxLength });
}

export const INVITE_CODE_PATTERN = /^[A-Za-z0-9]{7}$/;

export function normalizeInviteCode(input: unknown): string {
  return toStr(input).replace(/[^A-Za-z0-9]/g, '').slice(0, 32);
}

export function isValidInviteCode(input: unknown): boolean {
  return INVITE_CODE_PATTERN.test(toStr(input));
}

export function escapeHtml(text: unknown): string {
  return toStr(text)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function isSafeUrl(url: unknown, options: { allowMailto?: boolean; allowRelativeRoot?: boolean } = {}): boolean {
  const { allowMailto = false, allowRelativeRoot = false } = options;
  const decoded = decodeEvasionEntities(toStr(url)).replace(/[\u0000-\u0020\u007F\u00A0\u200B-\u200F\u2028\u2029\uFEFF]/g, '');
  if (!decoded) return false;
  const lower = decoded.toLowerCase();
  if (lower.startsWith('/public/') || lower.startsWith('/uploads/')) return true;
  if (lower.startsWith('http://') || lower.startsWith('https://')) return true;
  if (allowMailto && lower.startsWith('mailto:')) return true;
  if (allowRelativeRoot && decoded.startsWith('/') && !decoded.startsWith('//') && !decoded.includes('\\')) return true;
  return false;
}

export function sanitizeUrl(url: unknown, options: { allowMailto?: boolean; allowRelativeRoot?: boolean } = {}): string {
  const raw = toStr(url).trim();
  return isSafeUrl(raw, options) ? raw : '';
}
