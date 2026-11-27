export type HostedMode = 'published' | 'creator_test';
export type HostedCapability = 'runtime.get' | 'user.get' | 'configuration.get'
  | 'save.load' | 'save.write' | 'items.list' | 'items.exchange' | 'items.grant' | 'items.consume'
  | 'ai.chat' | 'wallet.balance' | 'recharge.open';

export interface HostedRuntime {
  sessionId: string;
  gameId: string;
  releaseId: string;
  version: string;
  mode: HostedMode;
  environment: string;
  expiresAt: string;
  user: { id: string | number; nickname: string; avatarUrl: string | null };
  capabilities: HostedCapability[];
}

export interface HostedSession {
  entryUrl: string;
  runtime: HostedRuntime;
}

export interface HostedWireError {
  code: string;
  message: string;
  retryable: boolean;
  details?: unknown;
}

export interface HostedMessage {
  namespace: 'funloom.sdk';
  protocolVersion: number;
  messageId: string;
  type: 'request' | 'response' | 'event';
  method: string;
  payload?: unknown;
  error?: HostedWireError;
}

export class HostedError extends Error implements HostedWireError {
  readonly code: string;
  readonly retryable: boolean;
  readonly details?: unknown;

  constructor(code: string, message: string, retryable = false, details?: unknown) {
    super(message);
    this.name = 'HostedError';
    this.code = code;
    this.retryable = retryable;
    this.details = details;
  }
}

export function hostedError(error: unknown): HostedError {
  if (error instanceof HostedError) return error;
  // authFetch discards the response body on HTTP 401.
  if (error instanceof Error && error.message === 'Authentication failed: Token invalid') {
    return new HostedError('AUTH_REQUIRED', 'Please sign in with your platform account.');
  }
  return new HostedError('HOST_UNAVAILABLE', 'Unable to contact the host. Please retry.', true);
}

export function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

export async function readHostedResponse(response: Response): Promise<unknown> {
  const body: unknown = await response.json().catch(() => null);
  if (isRecord(body) && body.success === false && isRecord(body.error)
    && typeof body.error.code === 'string' && typeof body.error.message === 'string') {
    throw new HostedError(body.error.code, body.error.message, body.error.retryable === true, body.error.details);
  }
  if (!response.ok) throw new HostedError(`HTTP_${response.status}`, 'The host rejected this request.');
  if (!isRecord(body) || body.success !== true) throw new HostedError('INVALID_RESPONSE', 'Invalid host response.');
  return body.data;
}

export function readHostedRuntime(value: unknown): HostedRuntime {
  if (!isRecord(value) || !['sessionId', 'gameId', 'releaseId', 'version', 'environment', 'expiresAt']
    .every(key => typeof value[key] === 'string' && value[key].length > 0)
    || (value.mode !== 'published' && value.mode !== 'creator_test')
    || !isRecord(value.user)
    || !((typeof value.user.id === 'string' && value.user.id.length > 0)
      || (typeof value.user.id === 'number' && Number.isFinite(value.user.id)))
    || typeof value.user.nickname !== 'string'
    || !(value.user.avatarUrl === null || typeof value.user.avatarUrl === 'string')
    || !Array.isArray(value.capabilities)
    || !value.capabilities.every(c => typeof c === 'string')
    || !Number.isFinite(Date.parse(String(value.expiresAt)))) {
    throw new HostedError('INVALID_RUNTIME', 'Invalid hosted runtime.');
  }
  // Only forward the public contract, never incidental server fields.
  return {
    sessionId: value.sessionId as string, gameId: value.gameId as string,
    releaseId: value.releaseId as string, version: value.version as string,
    mode: value.mode, environment: value.environment as string, expiresAt: value.expiresAt as string,
    user: { id: value.user.id as string | number, nickname: value.user.nickname, avatarUrl: value.user.avatarUrl as string | null },
    capabilities: [...value.capabilities] as HostedCapability[],
  };
}

export function isolatedEntryUrl(raw: string, platformOrigin: string, gameId: string, apiBase = ''): string {
  let entry: URL;
  let platform: URL;
  try {
    platform = new URL(platformOrigin);
    entry = new URL(raw, platform.origin);
  } catch {
    throw new HostedError('UNSAFE_ENTRY_URL', 'The game URL is invalid.');
  }
  if (!['http:', 'https:'].includes(entry.protocol) || !['http:', 'https:'].includes(platform.protocol)
    || entry.username || entry.password || entry.origin !== platform.origin
    || !entry.pathname.startsWith(`/public/custom/apps/${encodeURIComponent(gameId)}/ui/`)) {
    throw new HostedError('UNSAFE_ENTRY_URL', 'The game must use its Funloom-hosted package URL.');
  }
  const api = new URL(apiBase || platformOrigin, platformOrigin);
  if (api.origin === platform.origin && api.pathname.replace(/\/$/, '')) {
    const packagePath = entry.pathname.slice(`/public/custom/apps/${encodeURIComponent(gameId)}/ui/`.length);
    entry.pathname = `${api.pathname.replace(/\/$/, '')}/api/hosted/games/${encodeURIComponent(gameId)}/packages/${packagePath}`;
  }
  entry.searchParams.set('__funloom_host_origin', platform.origin);
  return entry.href;
}
