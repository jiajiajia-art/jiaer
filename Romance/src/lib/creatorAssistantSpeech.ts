/**
 * 创作者对话：只保留玩家可见说明，剥掉思考链 / 工具规划 / JSON 能力卡原文。
 * 手机应用、kkapp 玩家工坊、玩法 Mod 对话共用。
 */

export type CreatorAskChoices = {
  question: string;
  options: string[];
  multiSelect?: boolean;
};

export const ASK_CREATOR_TOOL_NAME = "ask_creator";

/** 功能注释：结构化追问工具——选项进提问卡 UI，正文只留短问句。 */
export function askCreatorToolDef(): {
  type: "function";
  function: { name: string; description: string; parameters: Record<string, unknown> };
} {
  return {
    type: "function",
    function: {
      name: ASK_CREATOR_TOOL_NAME,
      description:
        "先把需求问清楚再用。选项显示为提问卡。草稿几乎为空或需求笼统时必须先调用：优先 multiSelect，一次问清风格/核心功能/是否接本局字段；本轮禁止改草稿。玩家已答完要落地时不要再调用。",
      parameters: {
        type: "object",
        properties: {
          question: { type: "string", description: "一句中文追问；可注明「可多选」" },
          options: {
            type: "array",
            items: { type: "string" },
            minItems: 2,
            maxItems: 6,
            description:
              "2~6 个选项。优先写成「标题：补充说明」或「标题 — 补充说明」，标题短、说明解释代价/效果；纯标题也可。",
          },
          multiSelect: { type: "boolean", description: "是否可多选；默认 false" },
        },
        required: ["question", "options"],
      },
    },
  };
}

/** 兼容 OpenAI tools 形态与 Romance completeWithTools 的 {name,parameters} 形态 */
export function askCreatorToolForRomance(): {
  name: string;
  description: string;
  parameters: Record<string, unknown>;
} {
  const t = askCreatorToolDef().function;
  return { name: t.name, description: t.description, parameters: t.parameters };
}

export function parseAskCreatorChoices(
  calls: Array<{ name: string; args?: unknown; arguments?: unknown }> | undefined,
): CreatorAskChoices | null {
  if (!calls?.length) return null;
  for (const c of calls) {
    if (c.name !== ASK_CREATOR_TOOL_NAME) continue;
    const raw = c.args ?? c.arguments;
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) continue;
    const rec = raw as Record<string, unknown>;
    const question = String(rec.question || "").trim();
    const options = (Array.isArray(rec.options) ? rec.options : [])
      .map((x) => String(x ?? "").trim())
      .filter(Boolean)
      .slice(0, 6);
    if (!question || options.length < 2) continue;
    return {
      question,
      options,
      ...(rec.multiSelect === true ? { multiSelect: true } : {}),
    };
  }
  return null;
}

/** 功能注释：像剧情开场/古风旁白/角色对白的段落——创作者助手正文绝不能留 */
export function looksLikeCreatorFictionLeak(text: string): boolean {
  const t = String(text || "").trim();
  if (!t) return false;
  const dialogue = (t.match(/「[^」]{1,}」/g) || []).length;
  // 功能注释：第二人称情景、角色动作旁白（「…」她抬眼看你）
  const youScene = /你[翻摊看握拿坐站走听问帮]/.test(t)
    || /[她他][从用把将说道笑抬望看瞅瞄点头摇]/.test(t)
    || /[看望对朝冲向跟]着?你/.test(t)
    || /抬眼|侧目|低声道?|轻声|嘴角|眉梢|袖手|踱步|声线/.test(t);
  const atmosphere = /膝上|袖里|袖口|门槛|纸角|旧墨|蘸墨|磨秃|书脊|笔尖|烛火|青砖|账房|抖出一卷|一张压着|空白处还有|笔尖干着|摊在膝|最上头这张/;
  // 功能注释：短改动摘要 / 追问不算泄漏；带对白或氛围词的仍算
  if (/^(已|名称|更新|新增|改写|删除|首页|草稿|这轮|请|还缺|可以|要不要|当前|应用|页面|写入|没有|正在|好的|收到|布局|补一|加一)/.test(t)
    && t.length <= 120
    && dialogue === 0
    && !atmosphere.test(t)
    && !youScene) {
    return false;
  }
  if (atmosphere.test(t)) return true;
  // 功能注释：对白后接她/他/你 = 小说旁白，哪怕很短也要剥
  if (dialogue >= 1 && (/」\s*[她他你]/.test(t) || youScene)) return true;
  // 功能注释：整段几乎只剩「」引语（角色台词），不是「名称改为「一笔账」」这种摘要
  const withoutQuotes = t.replace(/「[^」]*」/g, "").replace(/[。！？…，、\s]/g, "");
  if (dialogue >= 1 && withoutQuotes.length <= 2) return true;
  if (dialogue >= 1 && /^「[^」]+」[。！？…]*$/.test(t)) return true;
  if (youScene && t.length > 16) return true;
  return false;
}

export function stripCreatorAssistantSpeech(text: string): string {
  let s = String(text || "");

  s = s.replace(/<(think(?:ing)?|reasoning)(?:\s[^>]*)?>[\s\S]*?<\/\1>/gi, "");
  s = s.replace(/<\/?(?:think(?:ing)?|reasoning)(?:\s[^>]*)?>/gi, "");
  s = s.replace(/```[\s\S]*?```/g, "");
  s = s.replace(/\[capability_profile_confirmed\][\s\S]*?(?=\n{2,}|$)/gi, "");
  s = s.replace(/^\s*\{[\s\S]*?"(?:scriptCompatibility|usesAi|aiFrequency)"[\s\S]*?\}\s*$/gm, "");

  const dropLine = (line: string): boolean => {
    const t = line.trim();
    if (!t) return false;
    if (/^深度思考/.test(t)) return true;
    if (/^问题选择/.test(t)) return true;
    if (/multiSelect\s*=/.test(t)) return true;
    if (/\b(needsStats|needsAssets|capability_profile)\b/i.test(t)) return true;
    if (/\b(apply_phone_app_edit|apply_kkapp_edit|apply_mod_patch|ask_creator|wb_[a-z0-9_]+)\b/i.test(t)
      && /(调|调用|工具|终止|本轮|参数|接下来|先|再|然后|执行)/.test(t)) return true;
    if (/^(调|调用|使用)\s*(工具|函数)?\s*[`"]?(apply_|ask_|wb_)/i.test(t)) return true;
    if (/^[-*•]\s*(name|description|icon|template|version|scriptCompatibility|usesAi|rationale|withRefreshSettings|aiFrequency|storyBridgeButton)\s*[:：]/i.test(t)) return true;
    if (/^name\s*[:：]\s*/i.test(t) && /description\s*[:：]/i.test(s)) return true;
    // 功能注释：古风/小说旁白整行丢掉，不截断留半截戏文
    if (looksLikeCreatorFictionLeak(t)) return true;
    return false;
  };

  s = s
    .split(/\n/)
    .map((line) => line.trim())
    .filter((line) => line && !dropLine(line))
    .join("\n")
    .trim();

  // 功能注释：无换行整段戏文再清一次；按句切开，避免「对白+她抬眼」粘在一行漏网
  if (s && looksLikeCreatorFictionLeak(s)) {
    const kept = s
      .split(/\n|(?<=[。！？])/)
      .map((line) => line.trim())
      .filter((line) => line && !looksLikeCreatorFictionLeak(line));
    s = kept.join("\n").trim();
  }
  // 功能注释：残留仍像戏文就整段丢掉，交给上层用「已写入草稿」等摘要兜底
  if (s && looksLikeCreatorFictionLeak(s)) s = "";

  if (s.length > 160) s = `${s.slice(0, 160).trim()}…`;
  return s;
}

/** 拼进系统提示：约束模型不要把思考/工具规划写进可见正文 */
export const CREATOR_SPEECH_RULE = `【对玩家可见正文】
- 只写简短中文（建议不超过 80 字）：本轮改了什么、还缺什么，或一句必要追问。例如：已改名并加上记账首页。
- 禁止输出：思考过程、工具名、工具参数、规划步骤、「接下来调 xxx」、能力清单原文、JSON、伪代码。
- 严禁任何小说/角色扮演：不要写古风叙事、剧情旁白、角色对白、意境描写，也不要用「」给角色说话。
  反例（禁止原样或变体出现）：「就按这个来。」「先从最上头这张起。」她抬眼看你。／账本摊在膝上…她从袖里抖出…
  正例：已按你的选择整理好记账首页与往来页，可去预览点一点。
- 玩家确认「就按这个来 / 好的 / 按这个」时：直接调工具改草稿，正文只回报改动摘要；禁止把确认语演成角色台词，禁止编造人物动作。
- 这里是做软件助手，不是写故事；氛围文案、NPC 眼神/抬眼/低声一律不要。
- 一切改动只通过工具（或约定的补丁）提交；正文不是给执行器用的，也不是给玩家看的剧情。
- 流程：先捋清再落地。首轮/笼统需求 → 只调用 ${ASK_CREATOR_TOOL_NAME}（优先 multiSelect）一次问清风格/核心功能/是否接本局字段，正文只留一句问话，禁止本轮改草稿。答完 → 下一轮必须按选项落地，禁止连续空问、禁止再跳过确认直接乱生成。
- 应用若需按剧情现写内容：在 list/feed/text 积木上写 ai.prompt（平台 AI 调用），并可用按钮 action.storyBridge 融入剧情；玩家已确认用量 / 融入剧情后不要再追问同一项。`;
