// 与服务端 hosted/settings.js 的 ID 规则保持一致。
export const HOSTED_IDENTIFIER_PATTERN = /^[A-Za-z0-9][A-Za-z0-9._-]{0,63}$/;

export function hostedIdentifierIssue(value: string, all: string[]): 'format' | 'duplicate' | null {
  if (!HOSTED_IDENTIFIER_PATTERN.test(value)) return 'format';
  return all.filter(id => id === value).length > 1 ? 'duplicate' : null;
}
