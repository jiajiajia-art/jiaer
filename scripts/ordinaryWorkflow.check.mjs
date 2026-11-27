import test from 'node:test';
import assert from 'node:assert/strict';

import {
  ordinaryWorkflowSteps,
  ordinaryWorkflowCompletion,
  isOrdinaryTestCompleted,
  canAdvanceOrdinaryStep,
  isOrdinaryDraftDirty,
  shouldAdoptOrdinaryQueryAppId,
  ordinaryWorkflowStepAfterUpload,
} from '../src/page/hosted/ordinaryWorkflow.ts';

test('ordinary workflow exposes four steps without capabilities', () => {
  assert.deepEqual(
    ordinaryWorkflowSteps.map(step => step.key),
    ['basic', 'package', 'test', 'publish'],
  );
});

test('ordinary test completion belongs to the uploaded version', () => {
  assert.equal(isOrdinaryTestCompleted({ packageUploaded: true, draftVersion: '1.0.0-a', testCompletion: { version: '1.0.0-a' } }), true);
  assert.equal(isOrdinaryTestCompleted({ packageUploaded: true, draftVersion: '1.0.0-b', testCompletion: { version: '1.0.0-a' } }), false);
  assert.equal(isOrdinaryTestCompleted({ packageUploaded: false, draftVersion: '1.0.0-a', testCompletion: { version: '1.0.0-a' } }), false);
});

test('ordinary workflow only unlocks the next step after its prerequisite', () => {
  assert.equal(canAdvanceOrdinaryStep('basic', { dirty: false, basicInfoSaved: false, packageUploaded: false, testCompleted: false }), false);
  assert.equal(canAdvanceOrdinaryStep('basic', { dirty: false, basicInfoSaved: true, packageUploaded: false, testCompleted: false }), true);
  assert.equal(canAdvanceOrdinaryStep('basic', { dirty: true, basicInfoSaved: false, packageUploaded: false, testCompleted: false }), false);
  assert.equal(canAdvanceOrdinaryStep('package', { dirty: false, packageUploaded: false, testCompleted: false }), false);
  assert.equal(canAdvanceOrdinaryStep('package', { dirty: false, packageUploaded: true, testCompleted: false }), true);
  assert.equal(canAdvanceOrdinaryStep('test', { dirty: false, packageUploaded: true, testCompleted: false }), false);
  assert.equal(canAdvanceOrdinaryStep('test', { dirty: false, packageUploaded: true, testCompleted: true }), true);
});

test('ordinary completion marks publish complete only after testing and review state', () => {
  const completion = ordinaryWorkflowCompletion({
    basicInfoSaved: true,
    packageUploaded: true,
    testCompleted: true,
    reviewStatus: 'pending_review',
    published: false,
  });
  assert.deepEqual(completion, {
    basic: true,
    package: true,
    test: true,
    publish: true,
  });
});

test('blank ordinary create draft is not dirty before the first edit', () => {
  const blank = { title: '', description: '', audienceType: null, tagIds: [] };
  assert.equal(isOrdinaryDraftDirty(blank, null), false);
  assert.equal(isOrdinaryDraftDirty({ ...blank, title: '新游戏' }, null), true);
  assert.equal(isOrdinaryDraftDirty(blank, blank), false);
});

test('empty query app id cannot clear an app id created in the current page', () => {
  assert.equal(shouldAdoptOrdinaryQueryAppId('', 'created-app'), false);
  assert.equal(shouldAdoptOrdinaryQueryAppId('loaded-app', 'created-app'), true);
});

test('successful package upload advances the ordinary workflow to testing', () => {
  assert.equal(ordinaryWorkflowStepAfterUpload('package', true), 'test');
  assert.equal(ordinaryWorkflowStepAfterUpload('basic', true), 'basic');
  assert.equal(ordinaryWorkflowStepAfterUpload('package', false), 'package');
});
