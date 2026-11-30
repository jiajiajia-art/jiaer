import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  buildWeekDiaryMessages,
  extractJsonObject,
  formatStructuredWeekDiary,
  looksLikeRawModelDump,
  parseWeekDiary,
  parseWeekDiaryStructured,
  sanitizeWeekDiaryNumber,
} from "../Romance/src/lib/weekReview.ts";

const report = { week: 3, act: "打工", gains: ["收入 +300"], events: [{ tag: "剧情", text: "遇见赵春莲" }], settle: [], warnings: ["压力过高"] };

const structuredSample = {
  week: 1,
  date: "1889.10.14",
  stress: 17,
  income: 0,
  expense: 0,
  balance: 0,
  mainQuest: "满月信 (0/4)",
  nextStep: "第一个满月：瓦伦汀立在卧房门外，你第一次决定用怎样的姿态见他。",
};

test("周记_提示词只含本局真实数据_要求约800字第一人称并禁止代码围栏", () => {
  const [sys, user] = buildWeekDiaryMessages({ worldName: "伪人旅馆", playerName: "林", report, changes: ["压力 +12"], money: (n) => `${n}元`, goal: { lineName: "旧登记本", stepName: "找到前台钥匙", done: 1, total: 4 }, daysLeft: 20, memory: "上周在大堂见过老周" });
  assert.match(String(sys.content), /约 800 字/);
  assert.match(String(sys.content), /第一行只写日记标题/, "纯文本格式才能边写边显示");
  assert.match(String(sys.content), /第一人称/);
  assert.match(String(sys.content), /不得编造/);
  assert.match(String(sys.content), /禁止输出 JSON/);
  assert.match(String(sys.content), /代码围栏/);
  for (const k of ["伪人旅馆", "遇见赵春莲", "压力过高", "找到前台钥匙", "还剩 20 天", "上周在大堂见过老周"]) assert.match(String(user.content), new RegExp(k));
});

test("周记_1_正常JSON_title与text", () => {
  const long = "今天".repeat(150);
  const r = parseWeekDiary(JSON.stringify({ title: "雨夜的登记本", text: long }));
  assert.equal(r?.title, "雨夜的登记本");
  assert.equal(r?.text, long);
  assert.equal(looksLikeRawModelDump(r?.text ?? ""), false);
});

test("周记_2_代码围栏JSON_不露出围栏", () => {
  const long = "今天".repeat(150);
  const r = parseWeekDiary("```json\n" + JSON.stringify({ title: "雨夜的登记本", text: long }) + "\n```");
  assert.equal(r?.title, "雨夜的登记本");
  assert.equal(r?.text, long);
  assert.doesNotMatch(r?.text ?? "", /```/);
  assert.doesNotMatch(r?.title ?? "", /```/);
});

test("周记_3_前后带说明文字的JSON", () => {
  const long = "窗外".repeat(150);
  const raw = `以下是本周日记：\n\`\`\`json\n${JSON.stringify({ title: "雾中来信", text: long })}\n\`\`\`\n请查收。`;
  const r = parseWeekDiary(raw);
  assert.equal(r?.title, "雾中来信");
  assert.equal(r?.text, long);
});

test("周记_4_字段缺失用默认并格式化为可读日记", () => {
  const obj = extractJsonObject(JSON.stringify({ week: 2, mainQuest: "满月信" }));
  assert.ok(obj);
  const s = parseWeekDiaryStructured(obj);
  assert.equal(s.week, 2);
  assert.equal(s.date, "");
  assert.equal(s.stress, 0);
  assert.equal(s.mainQuest, "满月信");
  const formatted = formatStructuredWeekDiary(s);
  assert.match(formatted.title, /第 2 周/);
  assert.match(formatted.text, /满月信/);
  assert.doesNotMatch(formatted.text, /[{}`]|mainQuest|"week"/);
});

test("周记_5_非法JSON与过短_返回null不直出原文", () => {
  assert.equal(parseWeekDiary('{"title":"短","text":"太短了"}'), null);
  assert.equal(parseWeekDiary("这不是json{{{"), null);
  assert.equal(parseWeekDiary("```json\n{not json}\n```"), null);
  const dump = "```json\n" + JSON.stringify(structuredSample) + "\n```";
  const r = parseWeekDiary(dump);
  assert.ok(r, "周摘要 JSON 应转成可读日记而非 null");
  assert.doesNotMatch(r.text, /```/);
  assert.doesNotMatch(r.text, /"week"|[{}]/);
  assert.match(r.text, /满月信/);
  assert.match(r.text, /瓦伦汀/);
});

test("周记_纯文本长文仍可用", () => {
  const long = "今天".repeat(150);
  assert.equal(parseWeekDiary(long)?.text, long, "未按 JSON 输出时整段当正文");
});

test("周记_数值校验过滤非法值", () => {
  assert.equal(sanitizeWeekDiaryNumber("17"), 17);
  assert.equal(sanitizeWeekDiaryNumber("abc", 3), 3);
  assert.equal(sanitizeWeekDiaryNumber(Number.NaN, 1), 1);
  assert.equal(sanitizeWeekDiaryNumber(undefined, 9), 9);
});

test("looksLikeRawModelDump_识别围栏与字段JSON", () => {
  assert.equal(looksLikeRawModelDump("```json\n{}\n```"), true);
  assert.equal(looksLikeRawModelDump(JSON.stringify(structuredSample)), true);
  assert.equal(looksLikeRawModelDump("窗边的月光很淡。"), false);
});

test("DiaryBook_禁止直出原始模型响应", () => {
  const book = readFileSync(new URL("../Romance/src/components/DiaryBook.tsx", import.meta.url), "utf8");
  assert.match(book, /looksLikeRawModelDump/);
  assert.match(book, /本次日记生成失败，请稍后重试/);
  assert.doesNotMatch(book, /paras\.map.*e\.text/);
});

test("GameContext_解析失败写日志且流式屏蔽原文", () => {
  const ctx = readFileSync(new URL("../Romance/src/store/GameContext.tsx", import.meta.url), "utf8");
  assert.match(ctx, /\[weekDiary\] parse failed/);
  assert.match(ctx, /looksLikeRawModelDump\(all\)/);
  assert.match(ctx, /rawPreview/);
});

test("周报纯代码驱动_周记进日记本_日记读作品自定义属性", () => {
  const card = readFileSync(new URL("../Romance/src/components/WeekReportCard.tsx", import.meta.url), "utf8");
  assert.doesNotMatch(card, /complete\(/, "周属性总结不调 AI");
  assert.match(card, /onOpenDiary/);
  const ctx = readFileSync(new URL("../Romance/src/store/GameContext.tsx", import.meta.url), "utf8");
  assert.match(ctx, /weekDiaryRef\.current\?\.\(weekReport/);
  assert.match(ctx, /const full = await streamChat\(cfg, req,/);
  assert.match(ctx, /setWeekDiaryLive/);
  assert.match(ctx, /weekDiaryRef\.current\?\.\(spanReport/);
  assert.match(ctx, /for \(const d of g\?\.attrDefs \?\? \[\]\)/);
  assert.doesNotMatch(ctx, /有人开始记住你了|练习见效/);
  const shell = readFileSync(new URL("../Romance/src/components/GameShell.tsx", import.meta.url), "utf8");
  assert.match(shell, /label="日记本"/);
});
