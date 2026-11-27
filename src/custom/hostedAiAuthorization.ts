import { HostedError } from './hostedTypes.ts';

interface AuthorizationFlowOptions<T> {
  call: () => Promise<T>;
  prompt: () => Promise<boolean>;
  grant: () => Promise<void>;
  onRequestStart?: () => void;
  onRequestEnd?: () => void;
}

export async function callWithHostedAiAuthorization<T>({
  call,
  prompt,
  grant,
  onRequestStart,
  onRequestEnd,
}: AuthorizationFlowOptions<T>): Promise<T> {
  const request = async () => {
    onRequestStart?.();
    try {
      return await call();
    } finally {
      onRequestEnd?.();
    }
  };

  try {
    return await request();
  } catch (error) {
    if (!(error instanceof HostedError) || error.code !== 'AI_AUTH_REQUIRED') throw error;
    if (!await prompt()) throw new HostedError('AI_AUTH_DECLINED', 'AI authorization was declined.');
    await grant();
    return request();
  }
}
