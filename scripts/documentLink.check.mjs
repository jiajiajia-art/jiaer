import test from 'node:test';
import assert from 'node:assert/strict';

import {
  resolveDocumentLink,
  isExternalDocumentLink,
} from '../src/utils/documentLink.ts';

const documents = [
  { slug: 'chan-pin-jie-shao', title: '产品介绍' },
  { slug: 'jie-ru-zhi-nan', title: '接入指南' },
];

test('resolves a Markdown filename to the matching document slug', () => {
  assert.deepEqual(
    resolveDocumentLink('./产品介绍.md', documents, 'create'),
    { type: 'document', slug: 'chan-pin-jie-shao', scene: 'create', hash: '' },
  );
});

test('preserves the current scene for bare slugs and keeps heading anchors', () => {
  assert.deepEqual(
    resolveDocumentLink('jie-ru-zhi-nan#oauth', documents, 'hosted-games'),
    { type: 'document', slug: 'jie-ru-zhi-nan', scene: 'hosted-games', hash: '#oauth' },
  );
});

test('parses document-center URLs without losing scene or slug', () => {
  assert.deepEqual(
    resolveDocumentLink('/document?scene=hosted-games&slug=jie-ru-zhi-nan#oauth', documents, 'create'),
    { type: 'document', slug: 'jie-ru-zhi-nan', scene: 'hosted-games', hash: '#oauth' },
  );
});

test('does not intercept external links', () => {
  assert.equal(isExternalDocumentLink('https://example.com/docs'), true);
  assert.equal(isExternalDocumentLink('mailto:docs@example.com'), true);
  assert.equal(isExternalDocumentLink('jie-ru-zhi-nan'), false);
});
