/**
 * 功能注释：小手机「今天」工坊在手机内打开；对话复用 phoneAppAiChat；禁止跳 /create/app 路由。
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const studio = readFileSync(join(root, 'Romance/src/components/phone/studio/KkStudio.tsx'), 'utf8');
const player = readFileSync(join(root, 'Romance/src/components/phone/studio/kkPlayer.ts'), 'utf8');
const util = readFileSync(join(root, 'Romance/src/components/phone/UtilApps.tsx'), 'utf8');

test('今天工坊_在小手机内打开_禁止跳路由', () => {
  assert.match(util, /setStudioInit\(\{ create: true \}\)/);
  assert.match(util, /startFresh=\{!!studioInit\?\.create && !studioInit\?\.id\}/);
  assert.match(util, /在手机里对话生成，可切预览/);
  assert.doesNotMatch(util, /openPlatformPhoneAppCreate|location\.assign/);
  assert.doesNotMatch(player, /location\.assign|\/create\/app/);
  assert.doesNotMatch(player, /openPlatformPhoneAppCreate/);
});

test('requestKkStudio_派发站内事件不改路由', () => {
  assert.match(player, /kkstudio:open/);
  assert.match(player, /phone:open-app/);
  assert.match(player, /create\?: boolean/);
});

test('KkStudio_startFresh直达新建且复用phoneAppAiChat', () => {
  assert.match(studio, /startFresh/);
  assert.match(studio, /newPlayerKkApp\(developer(?:,\s*capturePlayerKkOrigin\(developer\))?\)/);
  assert.match(studio, /judgePhoneAppTurn/);
  assert.match(studio, /buildPhoneAppSystemPrompt/);
  assert.match(studio, /phoneAppEditTools/);
  assert.match(studio, /useState<"chat" \| "preview">\("chat"\)/);
  assert.doesNotMatch(studio, /judgeKkPlayerTurn|kkPlayerEditTools|buildKkPlayerSystemPrompt/);
  assert.doesNotMatch(studio, /openPlatformPhoneAppCreate|location\.assign/);
});

test('KkStudio_右上角成交_复用上架逻辑', () => {
  assert.match(studio, /label: "成交上架"/);
  assert.match(studio, /status: "listed"/);
  assert.match(studio, /phone:user-app-listed/);
  assert.doesNotMatch(studio, />收起</);
});

test('KkStudio_编辑顶栏无我的应用返回', () => {
  assert.doesNotMatch(studio, /‹ 我的应用|我的应用<\/button>/);
});

test('KkStudio_预览空态提示暂无应用', () => {
  assert.match(studio, /暂无应用/);
  assert.match(studio, /isKkPreviewEmpty|data-kk-preview-empty/);
  assert.match(studio, /介绍文字/);
});

test('KkStudio_B流程_先问清再落地_开场不探测字段', () => {
  assert.match(studio, /梳理你的需求/);
  assert.match(studio, /禁止再调用 \$\{ASK_CREATOR_TOOL_NAME\}/);
  assert.match(studio, /答完选项后我会直接搭出来/);
  assert.doesNotMatch(studio, /游戏字段 · 探测/);
});

test('KkStudio_接游戏字段可勾选本局字段再接入', () => {
  assert.match(studio, /data-kk-field-link-panel/);
  assert.match(studio, /联通本局字段/);
  assert.match(studio, /按已选接入/);
  assert.match(studio, /setFieldsPanelOpen/);
  assert.match(studio, /applySelectedFields/);
});

test('KkStudio_生成中输入舱有状态文案', () => {
  assert.match(studio, /function busyComposerCopy/);
  assert.match(studio, /正在生成页面…/);
  assert.match(studio, /正在梳理需求…/);
  assert.match(studio, /data-kk-composer=\{busy \? "busy" : "idle"\}/);
  assert.match(studio, /data-kk-busy-chipbar/);
  assert.match(studio, /停止生成本轮/);
});
