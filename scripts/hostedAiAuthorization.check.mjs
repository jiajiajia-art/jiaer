import test from 'node:test';
import assert from 'node:assert/strict';
import { HostedError } from '../src/custom/hostedTypes.ts';
import { callWithHostedAiAuthorization } from '../src/custom/hostedAiAuthorization.ts';

test('authorizes AI once and retries the original call', async () => {
  const events = [];
  let attempts = 0;
  const result = await callWithHostedAiAuthorization({
    call: async () => {
      events.push('call');
      attempts += 1;
      if (attempts === 1) throw new HostedError('AI_AUTH_REQUIRED', 'Authorize AI usage before continuing');
      return { ok: true };
    },
    prompt: async () => {
      events.push('prompt');
      return true;
    },
    grant: async () => {
      events.push('grant');
    },
  });

  assert.deepEqual(result, { ok: true });
  assert.deepEqual(events, ['call', 'prompt', 'grant', 'call']);
});

test('declining authorization does not grant or retry', async () => {
  const events = [];
  await assert.rejects(
    callWithHostedAiAuthorization({
      call: async () => {
        events.push('call');
        throw new HostedError('AI_AUTH_REQUIRED', 'Authorize AI usage before continuing');
      },
      prompt: async () => {
        events.push('prompt');
        return false;
      },
      grant: async () => {
        events.push('grant');
      },
    }),
    error => error instanceof HostedError && error.code === 'AI_AUTH_DECLINED',
  );
  assert.deepEqual(events, ['call', 'prompt']);
});

test('a later call can prompt again after a declined authorization', async () => {
  let prompts = 0;
  const call = async () => {
    throw new HostedError('AI_AUTH_REQUIRED', 'Authorize AI usage before continuing');
  };
  const prompt = async () => {
    prompts += 1;
    return false;
  };
  const grant = async () => {};

  await assert.rejects(callWithHostedAiAuthorization({ call, prompt, grant }));
  await assert.rejects(callWithHostedAiAuthorization({ call, prompt, grant }));
  assert.equal(prompts, 2);
});

test('notifies request lifecycle for each real AI call', async () => {
  const events = [];
  let attempts = 0;
  const result = await callWithHostedAiAuthorization({
    call: async () => {
      attempts += 1;
      if (attempts === 1) throw new HostedError('AI_AUTH_REQUIRED', 'Authorize AI usage before continuing');
      return { ok: true };
    },
    prompt: async () => true,
    grant: async () => {},
    onRequestStart: () => events.push('start'),
    onRequestEnd: () => events.push('end'),
  });

  assert.deepEqual(result, { ok: true });
  assert.deepEqual(events, ['start', 'end', 'start', 'end']);
});

test('ends the request lifecycle when the AI call fails', async () => {
  const events = [];
  await assert.rejects(callWithHostedAiAuthorization({
    call: async () => {
      throw new HostedError('AI_FAILED', 'AI failed.');
    },
    prompt: async () => false,
    grant: async () => {},
    onRequestStart: () => events.push('start'),
    onRequestEnd: () => events.push('end'),
  }));

  assert.deepEqual(events, ['start', 'end']);
});
