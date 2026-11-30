import test from "node:test";
import assert from "node:assert/strict";
import {
  buildTheaterDirective,
  healTheaterBubbleEmoji,
  parseTheaterOutput,
  sanitizeTheaterHtml,
  theaterSrcDoc,
  THEATER_SANDBOX_CSS,
} from "../Romance/src/lib/theaterFormats.ts";

test("directive mentions format, topic, cast and asks for html", () => {
  const d = buildTheaterDirective("groupchat", "一起过年", ["林若雪", "沈渔"]);
  assert.ok(d.includes("形式：群聊") && d.includes("一起过年") && d.includes("林若雪、沈渔") && d.includes("```html"));
  assert.ok(d.includes("同一个气泡元素"));
  assert.ok(!buildTheaterDirective("text", "", []).includes("```html"));
});

test("parse title, summary, html", () => {
  const p = parseTheaterOutput("【标题】年夜饭群聊\n```html\n<div style=\"color:red\">嗨</div>\n```\n【梗概】大家在群里抢红包");
  assert.equal(p.title, "年夜饭群聊");
  assert.equal(p.summary, "大家在群里抢红包");
  assert.ok(p.html.includes("<div"));
  assert.equal(p.prose, "");
});

test("parse plain text format", () => {
  const p = parseTheaterOutput("【标题】雨夜\n「沈渔」：伞给你。\n【梗概】借伞");
  assert.equal(p.html, "");
  assert.ok(p.prose.includes("伞给你"));
  assert.ok(!p.prose.includes("梗概"));
});

test("sanitize strips scripts, handlers, js urls, remote resources", () => {
  const s = sanitizeTheaterHtml(
    '<div onclick="x()">a</div><script>alert(1)</script><a href="javascript:evil()">b</a><img src="https://t.co/x.png"><div style="background:url(https://x/y.png)"></div><iframe src="x"></iframe>',
  );
  assert.ok(!/script|onclick|javascript:|https:|iframe/i.test(s), s);
  assert.ok(s.includes("<div>a</div>"));
});

test("healTheaterBubbleEmoji_把气泡外emoji收回结束标签内", () => {
  assert.equal(
    healTheaterBubbleEmoji('<div class="bubble">父亲，还有钱买整只鸭吗？</div>🦆'),
    '<div class="bubble">父亲，还有钱买整只鸭吗？🦆</div>',
  );
  assert.equal(
    healTheaterBubbleEmoji('<div class="me">长句文字</div><div>🦆</div>'),
    '<div class="me">长句文字🦆</div>',
  );
  assert.equal(
    healTheaterBubbleEmoji('<span class="b">单独</span><br/>🔥'),
    '<span class="b">单独🔥</span>',
  );
  // 已在气泡内的不误伤
  assert.equal(
    healTheaterBubbleEmoji('<div class="bubble">你好🦆世界</div>'),
    '<div class="bubble">你好🦆世界</div>',
  );
});

test("sanitizeTheaterHtml_顺带收回孤儿emoji", () => {
  const s = sanitizeTheaterHtml('<div class="bubble">文字末尾</div>\n🦆');
  assert.equal(s, '<div class="bubble">文字末尾🦆</div>');
});

test("srcdoc_注入气泡emoji防溢出样式并再次heal", () => {
  const doc = theaterSrcDoc('<div class="bubble">x</div>🦆');
  assert.ok(doc.includes("<!doctype html>") || doc.includes("<html"));
  assert.ok(doc.includes("<style>"));
  assert.match(doc, /box-decoration-break:clone/);
  assert.match(doc, /height:auto!important/);
  assert.ok(doc.includes(">x🦆</div>"), doc);
  assert.ok(THEATER_SANDBOX_CSS.includes("overflow-wrap:anywhere"));
});

test("单独一条emoji_也收进气泡", () => {
  assert.equal(healTheaterBubbleEmoji('<div class="me"></div>🦆'), '<div class="me">🦆</div>');
  const solo = sanitizeTheaterHtml('<div class="bubble me">🦆</div>');
  assert.equal(solo, '<div class="bubble me">🦆</div>');
});
