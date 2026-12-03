/**
 * 建角人设向导：姓名风格条上移；双骰子；属性整组重掷；卡片间距收紧；居中弹窗 85vw×85dvh
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const create = readFileSync(join(root, 'Romance/src/components/CharacterCreate.tsx'), 'utf8');
const css = readFileSync(join(root, 'Romance/src/index.css'), 'utf8');
const ui = readFileSync(join(root, 'Romance/src/components/ui.tsx'), 'utf8');
const icons = readFileSync(join(root, 'Romance/src/lib/icons.tsx'), 'utf8');
const items = readFileSync(join(root, 'Romance/src/lib/creationItems.ts'), 'utf8');

function rule(selector) {
  const esc = selector.replace(/[.*+?^${}()|[\]\\>]/g, '\\$&');
  const m = css.match(new RegExp(`(?:^|\\n)\\s*${esc}\\s*\\{([^}]*)\\}`));
  assert.ok(m, `找不到 CSS 规则 ${selector}`);
  return m[1];
}

test('CharacterCreate_人设页不渲染formIntro与作品简介', () => {
  const who = create.slice(create.indexOf('const stepWho'), create.indexOf('const stepAttrs'));
  assert.doesNotMatch(who, /formIntro/);
  assert.doesNotMatch(who, /一页定型/);
  assert.doesNotMatch(who, /selWorld\.description|selWorld\?\.description/);
  assert.match(who, /基本信息/);
});

test('CharacterCreate_姓名随机无独立风格条', () => {
  const who = create.slice(create.indexOf('const stepWho'), create.indexOf('const stepAttrs'));
  assert.doesNotMatch(create, /nameStyleBar|名字风格/);
  assert.match(create, /genName|randomName/);
  assert.match(who, /姓名/);
  assert.doesNotMatch(who, /名字风格|字库|不限/);
});

test('CharacterCreate_重掷用IconDiceDuo且属性标题可整组重掷', () => {
  assert.match(icons, /export function IconDiceDuo/);
  assert.match(create, /IconDiceDuo/);
  assert.match(create, /rerollAttrs/);
  assert.match(create, /titleAction/);
  assert.match(create, /整组重掷属性/);
  assert.match(create, /cattrStarts/);
  assert.match(items, /rollCreatorAttrStarts/);
  // 功能注释：建角人设页不再用单颗 Lucide Dice5
  assert.doesNotMatch(create, /IconDice[^D]/);
});

test('CharacterCreate_基本信息与属性间距收紧', () => {
  // 功能注释：人设页字段多，间距收成 space-y-1，禁止再回到宽松的 space-y-3
  assert.match(create, /who: <div className="space-y-1"/);
  assert.doesNotMatch(create, /who: <div className="space-y-3"/);
});

test('CharacterCreate_底栏走Modal.footer禁止sticky盖住属性', () => {
  assert.match(create, /panelClassName=\{showCoverHero \? "ui-dialog-create ui-dialog-create--cover" : "ui-dialog-create"\}|panelClassName="ui-dialog-create"/);
  assert.match(create, /footer=\{wizardFoot\}/);
  assert.match(create, /ui-sheet-foot/);
  assert.doesNotMatch(create, /sticky bottom-0/);
  assert.match(ui, /footer\?: ReactNode/);
  assert.match(ui, /panelClassName\?: string/);
});

test('CharacterCreate_有封面时顶栏出血渐隐到纸色', () => {
  // 功能注释：封面顶图贴上缘、高度克制不抢表单，仅底部溶入正文；禁止早段粉洗成空；无封面仍走实底 head-bar
  assert.match(create, /worldCoverImageUrl/);
  assert.match(create, /data-create-hero="1"/);
  assert.match(create, /hideHead=\{showCoverHero\}/);
  assert.match(create, /create-hero-shade/);
  assert.match(css, /\.ui-dialog\.ui-dialog-create\.ui-dialog-create--cover/);
  assert.match(css, /\.ui-dialog\.ui-dialog-create \.create-hero-shade/);
  assert.match(css, /linear-gradient\(\s*180deg/);
  const hero = rule('.ui-dialog.ui-dialog-create .create-hero');
  assert.match(hero, /min-height:\s*clamp\(96px,\s*24vw,\s*128px\)/);
  assert.doesNotMatch(hero, /260px/);
  const shade = rule('.ui-dialog.ui-dialog-create .create-hero-shade');
  assert.match(shade, /transparent\s+36%/);
  assert.doesNotMatch(shade, /transparent\s+26%/);
});

test('CharacterCreate_世界规则在开局第二页且标题去掉自设', () => {
  // 功能注释：世界规则放开局第二页，不再单独挂「世界规则」大标题；禁止「自设」与独立步骤条
  assert.match(create, /WorldRuleCards/);
  assert.match(create, /setWorldRules/);
  assert.doesNotMatch(create, /title="世界规则"/);
  assert.match(create, /stepRules/);
  assert.match(create, /\{ k: "setup", label: "开局" \}/);
  assert.match(create, /setup: <div className="space-y-2\.5">\{needSigning && stepSign\}\{stepFactions\}\{stepEndless\}\{stepRules\}<\/div>/);
  assert.match(create, /who: <div className="space-y-1">\{stepWho\}<\/div>/);
  assert.match(create, /\$\{formTitle\} · \$\{step\.label\}/);
  assert.match(create, /replace\(\/\\s\*·\\s\*自设\\s\*\$\/u/);
  assert.doesNotMatch(create, /aria-current=\{on \? "step"/);
  assert.doesNotMatch(create, /建角不再让玩家选/);
});

test('uiDialogCreate_宽85vw高度随内容最高85dvh', () => {
  const box = rule('.ui-dialog.ui-dialog-create');
  assert.match(box, /width:\s*85vw/);
  assert.match(box, /max-width:\s*85vw/);
  assert.match(box, /(?<![\w-])height:\s*auto/);
  assert.match(box, /max-height:\s*85vh/);
  assert.match(box, /max-height:\s*85dvh/);
  assert.doesNotMatch(css, /\.ui-overlay:has\(> \.ui-dialog-create\)/);
  const body = rule('.ui-dialog.ui-dialog-create > .ui-dialog-body');
  assert.match(body, /flex:\s*0 1 auto/);
  assert.match(css, /--create-pad-x:/);
});
