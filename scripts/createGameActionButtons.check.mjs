/**
 * 创作页顶栏「测试体验 / 直接发布」与 AI「只生成文本 / 一键完整作品」
 * 须带前导 icon，并与 CustomIF 的 btnLabel/btnIcon 布局约定一致。
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const read = (rel) => readFileSync(join(root, rel), 'utf8');

test('GameSettingsEditor_测试体验与直接发布按钮文案前应带对应icon', () => {
  const src = read('src/page/GameSettingsEditor.tsx');
  const css = read('src/page/GameSettingsEditor.module.css');
  assert.match(src, /HiOutlinePlay/);
  assert.match(src, /HiOutlineFlag/);
  assert.match(
    src,
    /styles\.ghost[\s\S]*?HiOutlinePlay[\s\S]*?createGame\.testExperience/,
  );
  assert.match(
    src,
    /styles\.primary[\s\S]*?HiOutlineFlag[\s\S]*?createGame\.publishDirectly/,
  );
  assert.match(css, /\.btnLabel\s*\{/);
  assert.match(css, /\.btnIcon\s*\{/);
  assert.match(css, /\.primary\s*\{[\s\S]*?display:\s*inline-flex/);
  assert.match(css, /\.ghost\s*\{[\s\S]*?display:\s*inline-flex/);
  // 功能注释：主按钮文字须用 on-primary，避免粉底深色字对比失效
  assert.match(css, /\.primary\s*\{[\s\S]*?color:\s*var\(--color-on-primary\)/);
  assert.doesNotMatch(css, /\.primary\s*\{[^}]*color:\s*var\(--color-text\)/);
});

test('GameSettingsEditor_手机TXT页头须有预览入口并与桌面共用试玩', () => {
  const src = read('src/page/GameSettingsEditor.tsx');
  const css = read('src/page/GameSettingsEditor.module.css');
  // 功能注释：竖屏页头恢复「预览」；桌面 topBar 仍隐藏，避免双入口叠在一起
  assert.match(src, /txtCreateMobileHeader/);
  assert.match(src, /txtCreatePreview/);
  assert.match(src, /createGame\.previewDraft/);
  assert.match(src, /data-testid="txt-create-mobile-preview"/);
  assert.match(src, /handlePreviewPlay/);
  assert.match(src, /const handlePreviewPlay = useCallback/);
  // 功能注释：预览不另起一套发布门禁；发布仍走 openPublishFlow + checkActivePanelBeforeAction
  assert.match(src, /onPublish=\{async \(\) => \{[\s\S]*?checkActivePanelBeforeAction[\s\S]*?openPublishFlow/);
  assert.match(css, /\.txtCreatePreview\s*\{/);
  assert.match(css, /@media \(max-width:\s*768px\)[\s\S]*?\.txtCreateMobileHeader\s*\{[\s\S]*?display:\s*flex/);
});

test('DocumentsPanel_AI生成两枚CTA文案前应带对应icon', () => {
  const src = read('src/components/GameSettingEditor/DocumentUpload/DocumentsPanel.tsx');
  const css = read('src/components/GameSettingEditor/DocumentUpload/DocumentsPanel.module.css');
  assert.match(src, /HiOutlineDocumentText/);
  assert.match(src, /HiSparkles/);
  assert.match(
    src,
    /generateFromIdeaSecondary[\s\S]*?HiOutlineDocumentText[\s\S]*?generateTextOnlyWithCost/,
  );
  assert.match(
    src,
    /generateFromIdeaButton[\s\S]*?HiSparkles[\s\S]*?generateFullWorkCta/,
  );
  assert.match(css, /\.btnLabel\s*\{/);
  assert.match(css, /\.btnIcon\s*\{/);
  assert.match(css, /\.generateFromIdeaSecondary\s*\{[\s\S]*?display:\s*inline-flex/);
  assert.match(css, /\.generateFromIdeaButton\s*\{[\s\S]*?display:\s*inline-flex/);
  // 边界：禁止再退回无 icon 的纯文本按钮
  assert.doesNotMatch(
    src,
    /generateFromIdeaSecondary[\s\S]{0,120}\{[\s\S]{0,80}t\('createGame\.generateTextOnlyWithCost'/,
  );
});

test('GenerateFromIdeaModal_标题与按钮文案前应带对应icon', () => {
  const src = read('src/components/GameSettingEditor/DocumentUpload/GenerateFromIdeaModal.tsx');
  const css = read('src/components/GameSettingEditor/DocumentUpload/CreateEmptyGameModal.module.css');
  assert.match(src, /HiSparkles/);
  assert.match(src, /HiOutlinePencil/);
  assert.match(src, /HiOutlineCollection/);
  assert.match(src, /HiOutlineDocumentText/);
  assert.match(src, /HiOutlinePhotograph/);
  assert.match(src, /HiOutlineClipboardList/);
  assert.match(src, /HiOutlineUser/);
  assert.match(src, /HiOutlineLocationMarker/);
  assert.match(src, /HiOutlineBookOpen/);
  assert.match(src, /HiOutlineX/);
  assert.match(
    src,
    /styles\.title[\s\S]*?titleIcon[\s\S]*?HiSparkles[\s\S]*?generateFromIdeaTitle/,
  );
  assert.match(
    src,
    /styles\.label[\s\S]*?labelIcon[\s\S]*?HiOutlinePencil[\s\S]*?gameIdea/,
  );
  assert.match(
    src,
    /scopeLabel[\s\S]*?HiOutlineCollection[\s\S]*?generateScope/,
  );
  assert.match(
    src,
    /cancelButton[\s\S]*?HiOutlineX[\s\S]*?createGame\.cancel/,
  );
  assert.match(
    src,
    /submitButton[\s\S]*?HiSparkles[\s\S]*?submitLabel/,
  );
  assert.match(css, /\.titleIcon\s*,/);
  assert.match(css, /\.labelIcon\s*,/);
  assert.match(css, /\.btnIcon\s*,/);
  assert.match(css, /\.btnLabel\s*,/);
  assert.match(css, /\.title\s*\{[\s\S]*?display:\s*inline-flex/);
  assert.match(css, /\.cancelButton\s*,\s*\n?\s*\.submitButton\s*\{[\s\S]*?display:\s*inline-flex/);
  // 边界：禁止标题/主按钮再退回无 icon 纯文本
  assert.doesNotMatch(
    src,
    /<h2 className=\{styles\.title\}>\{t\('createGame\.generateFromIdeaTitle'\)\}<\/h2>/,
  );
  assert.doesNotMatch(
    src,
    /cancelButton[\s\S]{0,80}>\s*\{t\('createGame\.cancel'\)\}\s*</,
  );
});
