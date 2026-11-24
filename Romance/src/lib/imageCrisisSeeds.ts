/**
 * 功能注释：声誉舆情包通用种子——装上即可玩，不依赖娱乐圈原版表。
 * 按世界题材（现代 / 古代·宫廷）给不同人设与公开内容；参数沿用引擎默认可结算结构。
 */
import type { ImageCrisisContent, PersonaContent, PublicActContent } from "../worlds/star2005/content";
import { classifyThemeTagLabel } from "./officialThemeApplicability";

export type ImageSeedBucket = "modern" | "ancient";

/** 功能注释：从题材 code / 名推断种子桶；未知按现代（公共舆论语境更通用） */
export function imageSeedBucket(themeCode?: string | null, themeLabel?: string | null): ImageSeedBucket {
  const bucket =
    classifyThemeTagLabel(themeCode || "") ||
    classifyThemeTagLabel(themeLabel || "");
  return bucket === "ancient" ? "ancient" : "modern";
}

const MODERN_PERSONAS: PersonaContent[] = [
  { id: "linjia", label: "邻家", icon: "", audience: "大众 / 家庭向", desc: "亲切、真实、有烟火气。适合长线口碑，忌塌房。" },
  { id: "lenggan", label: "冷感", icon: "", audience: "时尚 / 品牌向", desc: "疏离、高级、话题性强。溢价高，亲和力低。" },
  { id: "shili", label: "实力", icon: "", audience: "业内 / 作品粉", desc: "靠作品说话，抗风险强。起量慢，需要代表作。" },
  { id: "tianku", label: "甜酷", icon: "", audience: "年轻粉丝", desc: "反差、有梗、黏性高。数据猛，也易内耗。" },
];

const ANCIENT_PERSONAS: PersonaContent[] = [
  { id: "liwei", label: "立威", icon: "", audience: "府中上下 / 外客", desc: "规矩分明、气场压人。便于震慑，也易树敌。" },
  { id: "shihao", label: "示好", icon: "", audience: "姻亲 / 同僚眷属", desc: "软语周旋、礼数周全。好感涨得快，易被看轻。" },
  { id: "shenwen", label: "慎言", icon: "", audience: "长辈 / 主母眼线", desc: "少说多听、滴水不漏。稳妥，却难攒声望。" },
  { id: "mingyi", label: "明义", icon: "", audience: "清流 / 旁观看客", desc: "讲道理、站得住。口碑稳，容易卷进是非。" },
];

const MODERN_ACTS: PublicActContent[] = [
  { id: "interview", label: "深度专访", icon: "", energy: 14, fameGain: 4, fits: ["shili", "linjia"], desc: "谈经历与立场，立住人设。" },
  { id: "livestream", label: "直播互动", icon: "", energy: 10, fameGain: 6, fits: ["tianku", "linjia"], desc: "和观众唠嗑、玩梗、抽奖。" },
  { id: "charity", label: "公益行动", icon: "", energy: 12, fameGain: 3, fits: ["linjia", "shili"], desc: "义卖或公益短片，攒好感。" },
  { id: "fashion", label: "时尚大片", icon: "", energy: 12, fameGain: 5, fits: ["lenggan", "tianku"], desc: "视觉冲击强，易涨话题。" },
  { id: "variety", label: "综艺亮相", icon: "", energy: 16, fameGain: 7, fits: ["tianku", "linjia"], desc: "节目里露脸，破圈快也易翻车。" },
  { id: "essay", label: "长文回应", icon: "", energy: 8, fameGain: 2, fits: ["shili", "lenggan"], desc: "书面表态，适合控争议。" },
];

const ANCIENT_ACTS: PublicActContent[] = [
  { id: "morning", label: "晨昏定省", icon: "", energy: 10, fameGain: 3, fits: ["shihao", "shenwen"], desc: "到长辈处请安，立住规矩与孝名。" },
  { id: "banquet", label: "席间周旋", icon: "", energy: 12, fameGain: 5, fits: ["shihao", "liwei"], desc: "宴上敬酒寒暄，拉拢或试探。" },
  { id: "charity_grain", label: "施粥济困", icon: "", energy: 14, fameGain: 4, fits: ["mingyi", "shihao"], desc: "对外示仁，攒口碑也耗银钱。" },
  { id: "poetry", label: "诗会露面", icon: "", energy: 11, fameGain: 4, fits: ["mingyi", "shenwen"], desc: "文名与风姿，适合清流场。" },
  { id: "discipline", label: "惩戒下人", icon: "", energy: 9, fameGain: 2, fits: ["liwei"], desc: "当众立威。镇得住府，也易招怨。" },
  { id: "petition", label: "上禀陈情", icon: "", energy: 13, fameGain: 3, fits: ["mingyi", "liwei"], desc: "把事摊到主母/侯爷面前，风险与收益都高。" },
];

const MODERN_UNLOCK = {
  fame: 25,
  note: "有人开始留意你的公开形象。选个方向立住人设，再安排公开内容。",
};
const ANCIENT_UNLOCK = {
  fame: 25,
  note: "府里外头开始传你的名声。立住人设，再安排公开亮相与周旋。",
};

const MODERN_LABELS = { core: "核心粉", casual: "路人盘", anti: "对家黑粉" };
const ANCIENT_LABELS = { core: "心腹拥趸", casual: "看客闲话", anti: "对头流言" };

/** 功能注释：引擎结算用的共用参数骨架（与娱乐圈原表同形，不含娱乐门槛数值） */
function baseParams(bucket: ImageSeedBucket): Omit<ImageCrisisContent, "personas" | "publicActs" | "unlock" | "fanTiers"> & {
  unlock: ImageCrisisContent["unlock"];
  fanTiers: ImageCrisisContent["fanTiers"];
} {
  return {
    unlock: bucket === "ancient" ? { ...ANCIENT_UNLOCK } : { ...MODERN_UNLOCK },
    fanTiers: {
      perFame: 46,
      coreFromMatch: 0.55,
      antiPerBlack: 60,
      labels: bucket === "ancient" ? { ...ANCIENT_LABELS } : { ...MODERN_LABELS },
    },
    actOutcome: {
      consistent: { brandMatch: 4, audience: 3, controversy: -1, streakBonusEvery: 3, streakBonusMatch: 2 },
      neutral: { brandMatch: 1, audience: 1, controversy: 0 },
      reversal: { brandMatch: -3, audience: -1, controversy: 5, blackFans: 1 },
      crisisAtControversy: 55,
    },
    crises: [],
    responses: [
      {
        id: "clarify",
        label: "澄清说明",
        icon: "",
        desc: "把来龙去脉说清楚，赌对方听得进。",
        base: 55,
        evidenceSens: 12,
        timingSens: 8,
        integritySens: 10,
        tiers: {
          good: { rep: 2, fame: 1, controversy: -8, blackFans: -1, trust: 2, brandMatch: 2, audience: 2 },
          mixed: { rep: 0, fame: 0, controversy: -2, blackFans: 0, trust: 0, brandMatch: 0, audience: 0 },
          bad: { rep: -2, fame: -1, controversy: 4, blackFans: 1, trust: -2, brandMatch: -2, audience: -1 },
        },
      },
      {
        id: "soft",
        label: "软化示弱",
        icon: "",
        desc: "示弱求情，换喘息空间。",
        base: 50,
        evidenceSens: 6,
        timingSens: 10,
        integritySens: 6,
        tiers: {
          good: { rep: 1, fame: 0, controversy: -6, blackFans: 0, trust: 1, brandMatch: 1, audience: 2 },
          mixed: { rep: 0, fame: 0, controversy: -1, blackFans: 0, trust: 0, brandMatch: 0, audience: 0 },
          bad: { rep: -1, fame: 0, controversy: 3, blackFans: 1, trust: -1, brandMatch: -1, audience: -2 },
        },
      },
      {
        id: "hard",
        label: "强硬回击",
        icon: "",
        desc: "针锋相对。赢了立威，输了更糟。",
        base: 48,
        evidenceSens: 14,
        timingSens: 6,
        integritySens: 8,
        tiers: {
          good: { rep: 3, fame: 2, controversy: -4, blackFans: -1, trust: 1, brandMatch: 2, audience: 1 },
          mixed: { rep: 0, fame: 1, controversy: 2, blackFans: 0, trust: -1, brandMatch: 0, audience: 0 },
          bad: { rep: -3, fame: -1, controversy: 8, blackFans: 2, trust: -3, brandMatch: -3, audience: -2 },
        },
      },
    ],
    resolve: {
      weights: { evidence: 0.28, timing: 0.18, integrity: 0.22, severity: 0.12, controversy: 0.12, trust: 0.08 },
      timingFastDays: 2,
      goodAt: 62,
      badBelow: 38,
    },
  };
}

/** 功能注释：声誉包通用底稿（装上即有人设 / 公开内容可点） */
export function imageCrisisSeedContent(themeCode?: string | null, themeLabel?: string | null): ImageCrisisContent {
  const bucket = imageSeedBucket(themeCode, themeLabel);
  const base = baseParams(bucket);
  return {
    ...base,
    personas: bucket === "ancient" ? ANCIENT_PERSONAS.map((p) => ({ ...p })) : MODERN_PERSONAS.map((p) => ({ ...p })),
    publicActs: bucket === "ancient" ? ANCIENT_ACTS.map((a) => ({ ...a })) : MODERN_ACTS.map((a) => ({ ...a })),
  };
}

/** 功能注释：槽里人设/公开内容被清空时，按题材补种子，避免形象页半截空白 */
export function healImageCrisisContent(
  raw: ImageCrisisContent,
  themeCode?: string | null,
  themeLabel?: string | null,
): ImageCrisisContent {
  if (!raw || typeof raw !== "object") return imageCrisisSeedContent(themeCode, themeLabel);
  const seed = imageCrisisSeedContent(themeCode, themeLabel);
  const personas = Array.isArray(raw.personas) && raw.personas.length ? raw.personas : seed.personas;
  const publicActs = Array.isArray(raw.publicActs) && raw.publicActs.length ? raw.publicActs : seed.publicActs;
  const responses = Array.isArray(raw.responses) && raw.responses.length ? raw.responses : seed.responses;
  const unlock = raw.unlock?.fame != null ? raw.unlock : seed.unlock;
  const fanTiers = raw.fanTiers?.labels ? raw.fanTiers : seed.fanTiers;
  return {
    ...seed,
    ...raw,
    unlock,
    fanTiers,
    personas,
    publicActs,
    responses,
    crises: Array.isArray(raw.crises) ? raw.crises : [],
  };
}

/** 功能注释：形象页刊头 / 指标文案随题材 */
export function imageTabCopy(themeCode?: string | null, themeLabel?: string | null): {
  eyebrow: string;
  subtitle: string;
  metrics: [string, string, string];
  lockedTitle: string;
} {
  const ancient = imageSeedBucket(themeCode, themeLabel) === "ancient";
  if (ancient) {
    return {
      eyebrow: themeLabel?.trim() || "府邸清议",
      subtitle: "公开人设与清议",
      metrics: ["人设契合", "受众认可", "清议热度"],
      lockedTitle: "名声尚未立住",
    };
  }
  return {
    eyebrow: themeLabel?.trim() || "公众形象",
    subtitle: "公开人设与舆情",
    metrics: ["品牌匹配度", "目标受众认可", "舆情热度"],
    lockedTitle: "公众形象尚未破圈",
  };
}
