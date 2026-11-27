/**
 * 出场立绘：局内重新生成须盖住创作台旧图（列表新、游戏旧 的回归锁）
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  buildPortraitSpeakerKey,
  isForeignNpcImagePath,
  pickSessionNpcAvatarUrl,
  resolvePlayNpcDoc,
  resolveNpcPlayImagePath,
  resolveRawBridgeDialogueImagePath,
} from '../src/lib/galgame/npcPlayPortrait.ts';
import { stepToDisplayMessage } from '../src/lib/galgame/stepToDisplayMessage.ts';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const oldDoc = '/api/visual/images/file1/npcs/npc_jin/base_1.png';
const newSession = '/public/visual/sessions/sid1/avatars/npc_jin_1710000000000.webp';

test('buildPortraitSpeakerKey_玩家与npc稳定键', () => {
  assert.equal(buildPortraitSpeakerKey({ isPlayer: true }), 'player');
  assert.equal(buildPortraitSpeakerKey({ speakerId: 'player' }), 'player');
  assert.equal(buildPortraitSpeakerKey({ speakerId: 'npc_a', speakerName: '甲' }), 'npc:npc_a');
  assert.equal(buildPortraitSpeakerKey({ speakerName: '甲' }), 'name:甲');
  assert.equal(buildPortraitSpeakerKey(null), '');
});

test('buildPortraitSpeakerKey_纠偏后id优先于step错id', () => {
  assert.equal(
    buildPortraitSpeakerKey({ speakerId: 'shen_jiashu', speakerName: '顾闻璟' }, 'gu_wenjing'),
    'npc:gu_wenjing',
    '旁路立绘粘住键必须用真实角色 id',
  );
});

test('resolvePlayNpcDoc_id与姓名冲突时以姓名为准', () => {
  const npcs = [
    { id: 'shen_jiashu', name: '沈嘉树', images: { base: '/shen.png' } },
    { id: 'gu_wenjing', name: '顾闻璟', images: { base: '/gu.png' } },
  ];
  const resolved = resolvePlayNpcDoc(npcs, {
    npcId: 'shen_jiashu',
    speakerName: '顾闻璟',
  });
  assert.equal(resolved.conflictResolved, true);
  assert.equal(resolved.speakerId, 'gu_wenjing');
  assert.equal(resolved.npc?.images?.base, '/gu.png');
});

test('resolvePlayNpcDoc_id姓名一致时不误改', () => {
  const resolved = resolvePlayNpcDoc(
    [{ id: 'miu', name: '日向美羽', images: { base: '/miu.png' } }],
    { npcId: 'miu', speakerName: '日向美羽' },
  );
  assert.equal(resolved.conflictResolved, false);
  assert.equal(resolved.speakerId, 'miu');
});

test('resolvePlayNpcDoc_错id配名单外姓名不得沿用错立绘', () => {
  const resolved = resolvePlayNpcDoc(
    [
      { id: 'xu_linchuan', name: '许临川', images: { base: '/xu.png' } },
      { id: 'he_xizhou', name: '贺西洲', images: { base: '/he.png' } },
    ],
    { npcId: 'xu_linchuan', speakerName: '日向美羽' },
  );
  assert.equal(resolved.conflictResolved, true);
  assert.equal(resolved.npc, null, '禁止把许临川立绘挂到日向美羽名牌上');
  assert.equal(resolved.speakerId, 'xu_linchuan');
});

test('isForeignNpcImagePath_其它npc目录判定', () => {
  assert.equal(
    isForeignNpcImagePath('/api/visual/images/f1/npcs/shen_jiashu/base.png', 'gu_wenjing'),
    true,
  );
  assert.equal(
    isForeignNpcImagePath('/api/visual/images/f1/npcs/gu_wenjing/base.png', 'gu_wenjing'),
    false,
  );
  assert.equal(isForeignNpcImagePath('base', 'gu_wenjing'), false);
});

test('pickSessionNpcAvatarUrl_按id优先于同名', () => {
  const url = pickSessionNpcAvatarUrl(
    [
      { id: 'other', name: '金泰梨', avatarUrl: '/old.webp' },
      { id: 'npc_jin', name: '金泰梨', avatarUrl: newSession },
    ],
    { npcId: 'npc_jin', speakerName: '金泰梨' },
  );
  assert.equal(url, newSession);
});

test('pickSessionNpcAvatarUrl_问题10_id与姓名冲突时跟姓名立绘', () => {
  const url = pickSessionNpcAvatarUrl(
    [
      { id: 'shen_jiashu', name: '沈嘉树', avatarUrl: '/shen.webp' },
      { id: 'gu_wenjing', name: '顾闻璟', avatarUrl: '/gu.webp' },
    ],
    { npcId: 'shen_jiashu', speakerName: '顾闻璟' },
  );
  assert.equal(url, '/gu.webp');
});

test('pickSessionNpcAvatarUrl_无id时按现用名或曾用名', () => {
  assert.equal(
    pickSessionNpcAvatarUrl(
      [{ id: 'n1', name: '泰梨', originalName: '金泰梨', avatarUrl: newSession }],
      { speakerName: '金泰梨' },
    ),
    newSession,
  );
  assert.equal(
    pickSessionNpcAvatarUrl(
      [{ id: 'n1', name: '金泰梨', avatarUrl: newSession }],
      { speakerName: '金泰梨' },
    ),
    newSession,
  );
  assert.equal(
    pickSessionNpcAvatarUrl(
      [{ id: 'n1', name: '别人', avatarUrl: newSession }],
      { speakerName: '金泰梨' },
    ),
    '',
  );
});

test('resolveNpcPlayImagePath_局内新图盖住文档base与activeImage', () => {
  assert.equal(
    resolveNpcPlayImagePath({
      npcId: 'npc_jin',
      speakerName: '金泰梨',
      activeImage: 'base',
      documentImages: { base: oldDoc, happy: '/api/visual/images/file1/npcs/npc_jin/happy.png' },
      sessionAvatarUrl: newSession,
    }),
    newSession,
    '禁止仍走创作台旧全身图',
  );
  assert.equal(
    resolveNpcPlayImagePath({
      documentImages: { base: oldDoc },
      activeImage: 'happy',
      sessionAvatarUrl: '',
    }),
    oldDoc,
  );
  assert.equal(
    resolveNpcPlayImagePath({
      documentImages: { happy: '/doc-happy.png', base: oldDoc },
      activeImage: 'happy',
      sessionAvatarUrl: '',
    }),
    '/doc-happy.png',
  );
});

test('stepToDisplayMessage_对白须用局内avatarUrl而不是文档旧立绘', () => {
  const msg = stepToDisplayMessage(
    {
      type: 'dialogue',
      content: '再练一遍 Pick Me',
      speakerName: '金泰梨',
      npcId: 'npc_jin',
      activeImage: 'base',
    },
    {
      npcs: [{ id: 'npc_jin', images: { base: oldDoc }, portraitScale: 1.1 }],
    },
    {
      messageId: 9,
      resolveImageUrl: (p) => (p ? `url:${p}` : undefined),
      sessionNpcEdits: [{ id: 'npc_jin', name: '金泰梨', avatarUrl: newSession }],
    },
  );
  assert.equal(msg?.characterImage, `url:${newSession}`);
  assert.equal(msg?.portraitScale, 1, '局内重新生成立绘缩放须为 1');
});

test('stepToDisplayMessage_错id配正确姓名须显示姓名角色立绘', () => {
  const msg = stepToDisplayMessage(
    {
      type: 'dialogue',
      content: '礼仪周要认真对待。',
      speakerName: '日向美羽',
      speakerId: 'npc_other',
      npcId: 'npc_other',
      activeImage: '/api/visual/images/f1/npcs/npc_other/base.png',
    },
    {
      npcs: [
        { id: 'npc_other', name: '别人', images: { base: '/api/visual/images/f1/npcs/npc_other/base.png' } },
        { id: 'hinata_miu', name: '日向美羽', images: { base: '/api/visual/images/f1/npcs/hinata_miu/base.png' } },
      ],
    },
    { messageId: 11, resolveImageUrl: (p) => (p ? `url:${p}` : undefined) },
  );
  assert.equal(msg?.characterImage, 'url:/api/visual/images/f1/npcs/hinata_miu/base.png');
  assert.equal(msg?.characterName, '日向美羽');
});

test('stepToDisplayMessage_错id配名单外姓名不得显示错立绘', () => {
  const msg = stepToDisplayMessage(
    {
      type: 'dialogue',
      content: '仪容规范要记住。',
      speakerName: '日向美羽',
      speakerId: 'xu_linchuan',
      npcId: 'xu_linchuan',
      activeImage: '/api/visual/images/f1/npcs/xu_linchuan/base.png',
    },
    {
      npcs: [
        { id: 'xu_linchuan', name: '许临川', images: { base: '/api/visual/images/f1/npcs/xu_linchuan/base.png' } },
      ],
    },
    { messageId: 12, resolveImageUrl: (p) => (p ? `url:${p}` : undefined) },
  );
  assert.equal(msg?.characterName, '日向美羽');
  assert.equal(msg?.characterImage, undefined, '禁止名牌日向美羽却挂许临川立绘');
});

test('resolveNpcPlayImagePath_拒绝其它npc目录的activeImage兜底', () => {
  assert.equal(
    resolveNpcPlayImagePath({
      npcId: 'hinata_miu',
      activeImage: '/api/visual/images/f1/npcs/npc_other/base.png',
      documentImages: null,
      sessionAvatarUrl: '',
    }),
    undefined,
  );
});

test('stepToDisplayMessage_无局内头像仍回落文档', () => {
  const msg = stepToDisplayMessage(
    { type: 'dialogue', content: '你好', speakerName: '赵墨', npcId: 'n1' },
    { npcs: [{ id: 'n1', images: { base: 'npc.png' }, portraitScale: 1.1 }] },
    { messageId: 2, resolveImageUrl: (p) => (p ? `url:${p}` : undefined) },
  );
  assert.equal(msg?.characterImage, 'url:npc.png');
  assert.equal(msg?.portraitScale, 1.1);
});

test('Galgame与消息层须接入局内NPC立绘', () => {
  const galgame = readFileSync(join(root, 'src/page/Galgame.tsx'), 'utf8');
  assert.match(galgame, /sessionNpcEdits,/);
  assert.match(galgame, /pickSessionNpcAvatarUrl/);
  assert.match(galgame, /resolvePlayNpcDoc/);
  assert.match(galgame, /sessionNpcPortraitUrl \|\| msg\.characterImage/);
  assert.doesNotMatch(
    galgame,
    /characterImage: isPlayerBubble\s*\?[\s\S]*sessionPortraitUrl \|\| msg\.characterImage[\s\S]*: msg\.characterImage/,
    '禁止 NPC 对白仍直接用文档 msg.characterImage',
  );

  const messageHook = readFileSync(join(root, 'src/hooks/galgame/useGalgameMessage.ts'), 'utf8');
  assert.match(messageHook, /pickSessionNpcAvatarUrl/);
  assert.match(messageHook, /resolveNpcPlayImagePath/);
  assert.match(messageHook, /resolvePlayNpcDoc/);
  assert.match(messageHook, /sessionNpcEdits/);

  const controller = readFileSync(join(root, 'src/hooks/galgame/useGalgameController.ts'), 'utf8');
  assert.match(controller, /sessionNpcEdits,/);
  assert.match(controller, /resolveNpcPlayImagePath/);
  assert.match(controller, /resolvePlayNpcDoc/);
  assert.match(controller, /resolveRawBridgeDialogueImagePath/);
  assert.match(controller, /buildPortraitSpeakerKey\(dialogueStep,\s*resolvedNpcId\)/);
  assert.match(controller, /return null/, '换说话人无立绘时须清空旁路层');
  assert.match(controller, /prev\.speakerKey === nextSpeakerKey/);
});

test('Galgame_旁路与消息说话人冲突时须跟消息立绘', () => {
  const galgame = readFileSync(join(root, 'src/page/Galgame.tsx'), 'utf8');
  assert.match(galgame, /bridgeMismatch/);
  assert.match(galgame, /msgSpeakerKey/);
});

test('resolveRawBridgeDialogueImagePath_主角须吃activeImage兜底', () => {
  assert.equal(
    resolveRawBridgeDialogueImagePath({
      isPlayer: true,
      sessionPlayerAvatarUrl: '',
      playerDocumentImagePath: '',
      activeImage: '/public/players/base.png',
    }),
    '/public/players/base.png',
  );
  assert.equal(
    resolveRawBridgeDialogueImagePath({
      isPlayer: true,
      sessionPlayerAvatarUrl: '/session-player.webp',
      playerDocumentImagePath: '/doc-player.png',
      activeImage: '/public/players/base.png',
    }),
    '/session-player.webp',
  );
  assert.equal(
    resolveRawBridgeDialogueImagePath({
      isPlayer: false,
      activeImage: 'base',
      documentImages: { base: oldDoc },
      sessionNpcAvatarUrl: '',
    }),
    oldDoc,
  );
});
