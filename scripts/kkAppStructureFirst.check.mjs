/**
 * Workshop apps: clarify structure and usage before landing — static acceptance.
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import test from 'node:test';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');

test('KkStudio_usage_not_defaulted_on_preference_card', () => {
  const src = readFileSync(join(root, 'Romance/src/components/phone/studio/KkStudio.tsx'), 'utf8');
  assert.match(src, /usageMode/);
  assert.match(src, /firstAskCoversUsage/);
  assert.match(src, /inferUsageModeFromCreatorAnswer/);
  assert.match(src, /用量（纯本地 \/ 平台积分 \/ 游戏代价）会在对话里问你/);
  assert.match(src, /用量四选一/);
  assert.doesNotMatch(src, /checked=\{cap\.usesAi\}/);
});

test('kkPlayer_CapProfile_has_usageMode', () => {
  const src = readFileSync(join(root, 'Romance/src/components/phone/studio/kkPlayer.ts'), 'utf8');
  assert.match(src, /usageMode: PlayerKkUsageMode/);
  assert.match(src, /"unset" \| "local" \| "platform_ai" \| "game_cost" \| "both"/);
});

test('phoneApp_action_has_timeMin_apCost', () => {
  const src = readFileSync(join(root, 'Romance/src/mods/kkmod/phoneApp.ts'), 'utf8');
  assert.match(src, /timeMin\?: number/);
  assert.match(src, /apCost\?: number/);
  assert.match(src, /a\.timeMin/);
  assert.match(src, /a\.apCost/);
  assert.match(src, /ap: number/);
});

test('KkAppRenderer_settles_apCost_timeMin', () => {
  const src = readFileSync(join(root, 'Romance/src/components/phone/KkAppRenderer.tsx'), 'utf8');
  assert.match(src, /tripPoints/);
  assert.match(src, /a\.apCost/);
  assert.match(src, /a\.timeMin/);
  assert.match(src, /行动点不足/);
  assert.match(src, /apLeft/);
});

test('phoneAppAiChat_usage_and_primary_loop', async () => {
  const mod = await import(pathToFileURL(join(root, 'src/lib/phoneAppAiChat.ts')).href);

  assert.equal(mod.inferUsageModeFromCreatorAnswer(mod.PHONE_APP_USAGE_OPTIONS[0]), 'local');
  assert.equal(mod.inferUsageModeFromCreatorAnswer(mod.PHONE_APP_USAGE_OPTIONS[1]), 'platform_ai');
  assert.equal(mod.inferUsageModeFromCreatorAnswer(mod.PHONE_APP_USAGE_OPTIONS[2]), 'game_cost');
  assert.equal(mod.inferUsageModeFromCreatorAnswer(mod.PHONE_APP_USAGE_OPTIONS[3]), 'both');
  assert.equal(mod.inferUsageModeFromCreatorAnswer('书院课堂，古风一点'), null);

  assert.equal(
    mod.firstAskCoversUsage({
      question: '先确认这几项？',
      multiSelect: true,
      options: [...mod.PHONE_APP_USAGE_OPTIONS],
    }),
    true,
  );
  assert.equal(
    mod.firstAskCoversUsage({
      question: '喜欢什么风格？',
      multiSelect: true,
      options: ['古风：纸感', '现代：干净'],
    }),
    false,
  );

  const poster = {
    schema: 'kkapp@1',
    type: 'browse',
    home: 'home',
    pages: [
      {
        id: 'home',
        title: '墨课·书院课堂',
        tab: '课程',
        tabIcon: 'calendar',
        blocks: [
          {
            kind: 'list',
            title: '今日课业',
            items: [
              { id: 'c1', title: '晨讲·经义', subtitle: '卯时三刻 · 东斋 · 曲先生' },
              { id: 'c2', title: '算学推演', subtitle: '巳时初 · 北堂 · 卢先生' },
            ],
          },
          { kind: 'text', text: '卯时三刻，杏坛讲半章礼运。诸生携昨日疑难来问。' },
        ],
      },
      {
        id: 'teachers',
        title: '讲师',
        tab: '讲师',
        tabIcon: 'book',
        blocks: [{ kind: 'list', items: [{ id: 't1', title: '曲先生', subtitle: '经义' }] }],
      },
    ],
  };

  const posterIssues = [
    ...mod.issuesOfCapability(poster, { scope: 'script', usesAi: false, storyBridge: false, usageMode: 'local' }),
    ...mod.issuesOfProductLogic(poster, [], { scope: 'script', usesAi: false, storyBridge: false, usageMode: 'local' }),
  ];
  assert.ok(
    posterIssues.some((x) => /可结算主操作|静态课表|缺少可结算/.test(x)),
    'static poster should fail: ' + posterIssues.join('; '),
  );

  const unsetIssues = mod.issuesOfCapability(poster, {
    scope: 'script',
    usesAi: false,
    storyBridge: false,
    usageMode: 'unset',
  });
  assert.ok(unsetIssues.some((x) => /用量/.test(x)), 'unset usageMode must block');

  const usable = {
    schema: 'kkapp@1',
    type: 'browse',
    home: 'home',
    theme: { accent: '#8b5a2b', mood: 'paper' },
    pages: [
      {
        id: 'home',
        title: '墨课·书院课堂',
        tab: '课程',
        tabIcon: 'calendar',
        blocks: [
          { kind: 'text', text: '本旬已记 2 笔课业' },
          {
            kind: 'list',
            title: '今日课业',
            items: [
              {
                id: 'c1',
                title: '晨讲·经义',
                subtitle: '卯时三刻 · 东斋',
                action: {
                  toast: '已签到听讲',
                  log: '在墨课签到听了晨讲·经义',
                  cooldownDays: 1,
                  timeMin: 45,
                  effects: [{ flag: 'moke_class_morning', delta: 1, set: true }],
                },
              },
              {
                id: 'c2',
                title: '算学推演',
                subtitle: '巳时初 · 北堂',
                action: {
                  toast: '已听算学',
                  log: '在墨课听了算学推演',
                  cooldownDays: 1,
                  timeMin: 40,
                },
              },
            ],
          },
          {
            kind: 'buttons',
            items: [
              {
                id: 'attend',
                label: '去上课',
                style: 'primary',
                action: {
                  toast: '本节课已计入',
                  log: '在墨课完成一节课业',
                  storyBridge: true,
                  cooldownDays: 1,
                  timeMin: 30,
                  apCost: 1,
                },
              },
            ],
          },
        ],
      },
      {
        id: 'teachers',
        title: '讲师',
        tab: '讲师',
        tabIcon: 'book',
        blocks: [
          {
            kind: 'list',
            items: [
              { id: 't1', title: '曲先生', subtitle: '经义' },
              { id: 't2', title: '卢先生', subtitle: '算学' },
              { id: 't3', title: '沈先生', subtitle: '帖学' },
            ],
          },
          { kind: 'text', text: '讲师日程随书院课业更新，点课程页可签到上课。' },
        ],
      },
    ],
  };

  const okLocal = [
    ...mod.issuesOfCapability(usable, { scope: 'script', usesAi: false, storyBridge: true, usageMode: 'game_cost' }),
    ...mod.issuesOfProductLogic(usable, [], { scope: 'script', usesAi: false, storyBridge: true, usageMode: 'game_cost' }),
  ];
  assert.deepEqual(okLocal, [], 'usable academy should pass: ' + okLocal.join('; '));

  const needAi = mod.issuesOfCapability(usable, {
    scope: 'script',
    usesAi: true,
    storyBridge: true,
    usageMode: 'platform_ai',
  });
  assert.ok(needAi.some((x) => /ai\.prompt|平台积分/.test(x)), 'platform_ai without ai.prompt must fail');
});
