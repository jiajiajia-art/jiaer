/** 建角页不可删除、不可改类型、不可取消必填的四个系统字段。 */
export const SYSTEM_CREATION_FIELDS = [
  { key: "name", label: "姓名", type: "text" },
  { key: "gender", label: "性别", type: "radio" },
  { key: "age", label: "年龄", type: "number" },
  { key: "birthday", label: "生日", type: "date" },
] as const;

export type SystemCreationFieldKey = (typeof SYSTEM_CREATION_FIELDS)[number]["key"];

export const SYSTEM_CREATION_FIELD_KEYS: readonly SystemCreationFieldKey[] = SYSTEM_CREATION_FIELDS.map((f) => f.key);

/** 功能注释：旧版「内置」娱乐圈字段名；编辑器不再预置，仅用于清洗旧稿 builtin 槽 */
export const LEGACY_CREATION_FIELD_LABELS = [
  "出道身份",
  "人物描述",
  "气质设定",
  "出身阶层",
  "家世叙述",
  "父亲职业",
  "母亲职业",
  "玩家自填字段",
  "外形风格",
  "家庭背景",
  "职业方向",
  "星座",
] as const;

export function isSystemCreationFieldKey(key: string): key is SystemCreationFieldKey {
  return (SYSTEM_CREATION_FIELD_KEYS as readonly string[]).includes(key);
}

/** 性别始终保留男/女；创作者的自定义项清洗、去重后追加。 */
export function normalizeGenderOptions(options?: readonly string[] | unknown): string[] {
  // 功能注释：AI 常把 options 写成对象；非数组按空，禁止 .map / 展开炸 is not iterable
  const list = Array.isArray(options) ? options : [];
  const custom = list.map((item) => String(item ?? "").trim()).filter((item) => item && item !== "男" && item !== "女");
  return ["男", "女", ...new Set(custom)];
}

export function parseBirthdayPreset(value?: string): { birthMonth: number; birthDay: number } | undefined {
  const match = /^(\d{1,2})-(\d{1,2})$/.exec(String(value ?? "").trim());
  if (!match) return undefined;
  const birthMonth = Number(match[1]);
  const birthDay = Number(match[2]);
  const days = [31, 29, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
  if (birthDay >= 1 && birthDay <= (days[birthMonth - 1] ?? 0)) return { birthMonth, birthDay };
}

type BuiltinCfg = { label?: string; hidden?: boolean; locked?: boolean; value?: string; options?: string[] };

/**
 * 功能注释：建角 builtin 保留系统四项预设与锁定。
 * 年龄和生日名称固定，不存显示名。丢掉旧稿里的 identity/description/… 以及 hidden。
 */
/** 功能注释：旧清洗曾把 builtin.name/gender 收成纯字符串；读档时还原成 { value } */
function coerceBuiltinEntry(raw: unknown): BuiltinCfg | undefined {
  if (typeof raw === "string" || typeof raw === "number" || typeof raw === "boolean") {
    const value = String(raw).trim();
    return value ? { value } : undefined;
  }
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return undefined;
  return raw as BuiltinCfg;
}

export function sanitizeCreationBuiltin(
  builtin?: Partial<Record<string, BuiltinCfg | string>> | null,
): Partial<Record<SystemCreationFieldKey, BuiltinCfg>> | undefined {
  if (!builtin || typeof builtin !== "object") return undefined;
  const out: Partial<Record<SystemCreationFieldKey, BuiltinCfg>> = {};
  for (const field of SYSTEM_CREATION_FIELDS) {
    const raw = coerceBuiltinEntry(builtin[field.key]);
    if (!raw) continue;
    const next: BuiltinCfg = {};
    // 功能注释：年龄、生日不再改显示名，标题就用系统名
    if (field.key === "name" || field.key === "gender") {
      const label = String(raw.label ?? "").trim();
      if (label) next.label = label;
    }
    // 功能注释：系统四项均可预设 + 锁定（有有效预设值时才能锁，玩家开局不可改）
    if (field.key === "name" || field.key === "gender") {
      const value = String(raw.value ?? "").trim();
      if (value) next.value = value;
      if (value && raw.locked) next.locked = true;
    }
    if (field.key === "age" && /^\d+$/.test(String(raw.value ?? "").trim())) {
      const age = Number(raw.value);
      if (Number.isSafeInteger(age) && age >= 1) {
        next.value = String(age);
        if (raw.locked) next.locked = true;
      }
    }
    if (field.key === "birthday") {
      const birthday = parseBirthdayPreset(raw.value);
      if (birthday) {
        next.value = `${birthday.birthMonth}-${birthday.birthDay}`;
        if (raw.locked) next.locked = true;
      }
    }
    if (field.key === "gender") {
      const options = normalizeGenderOptions(raw.options);
      if (next.value && !options.includes(next.value)) {
        delete next.value;
        delete next.locked;
      }
      // 功能注释：只有额外自定义性别时才写入 options，避免每个作品都冗余存 ["男","女"]
      if (options.length > 2) next.options = options;
    }
    if (Object.keys(next).length) out[field.key] = next;
  }
  return Object.keys(out).length ? out : undefined;
}
