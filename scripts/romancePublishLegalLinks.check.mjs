/**
 * 发布审核弹窗协议链接：带 basename、新开页，避免关掉弹窗丢面向人群。
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');

test('legalDocumentHref_按BASE_URL拼协议路径', async () => {
  const { legalDocumentHref } = await import(
    join(root, 'Romance/src/lib/legalDocumentHref.ts')
  );
  assert.equal(
    legalDocumentHref('creator-agreement', '/funloom/'),
    '/funloom/legal/creator-agreement',
  );
  assert.equal(
    legalDocumentHref('work-review-standards', '/funloom/'),
    '/funloom/legal/work-review-standards',
  );
  assert.equal(
    legalDocumentHref('creator-agreement', '/funloom-test/'),
    '/funloom-test/legal/creator-agreement',
  );
  assert.equal(
    legalDocumentHref('work-review-standards', '/funloom-test'),
    '/funloom-test/legal/work-review-standards',
  );
  // 功能注释：禁止重复叠 /funloom 前缀
  assert.notEqual(
    legalDocumentHref('creator-agreement', '/funloom/'),
    '/funloom/funloom/legal/creator-agreement',
  );
});

test('PublishReviewModal_协议链接新开页且用legalDocumentHref', () => {
  const src = readFileSync(
    join(root, 'Romance/src/components/PublishReviewModal.tsx'),
    'utf8',
  );
  assert.match(src, /legalDocumentHref\(["']creator-agreement["']\)/);
  assert.match(src, /legalDocumentHref\(["']work-review-standards["']\)/);
  assert.match(src, /target="_blank"/);
  assert.match(src, /openLegalWithoutToggle/);
  assert.match(src, /onMouseDown=\{\(e\) => e\.preventDefault\(\)\}/);
  // 功能注释：禁止写死缺 basename 的 /legal/...，正式/测试环境都会打不开
  assert.doesNotMatch(src, /href=["']\/legal\/creator-agreement["']/);
  assert.doesNotMatch(src, /href=["']\/legal\/work-review-standards["']/);
  assert.doesNotMatch(src, /href=["']\/funloom\/legal\//);
});

test('LegalDocument路由与正本存在', () => {
  const app = readFileSync(join(root, 'src/App.tsx'), 'utf8');
  const legal = readFileSync(join(root, 'src/page/LegalDocument.tsx'), 'utf8');
  assert.match(app, /path="\/legal\/creator-agreement"/);
  assert.match(app, /path="\/legal\/work-review-standards"/);
  assert.match(legal, /creator-agreement-zh\.md/);
  assert.match(legal, /work-review-standards-zh\.md/);
  const agreement = readFileSync(
    join(root, 'src/content/legal/creator-agreement-zh.md'),
    'utf8',
  );
  const standards = readFileSync(
    join(root, 'src/content/legal/work-review-standards-zh.md'),
    'utf8',
  );
  assert.match(agreement, /FunLoom 创作者协议/);
  assert.match(standards, /FunLoom 作品审核标准/);
  assert.ok(agreement.length > 200);
  assert.ok(standards.length > 200);
});
