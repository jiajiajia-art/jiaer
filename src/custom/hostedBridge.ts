import { HostedError, hostedError, isRecord, readHostedRuntime } from './hostedTypes';
import type { HostedMessage, HostedRuntime } from './hostedTypes';

export const HOSTED_LIMITS = {
  maxMessageBytes: 1024 * 1024 + 64 * 1024,
  maxPending: 16,
  maxResults: 16,
  requestsPerMinute: 60,
  requestTimeoutMs: 15_000,
  handshakeTimeoutMs: 20_000,
} as const;

interface BridgeOptions {
  entryUrl: string;
  runtime: HostedRuntime;
  authorize: (signal: AbortSignal, method?: string) => Promise<HostedRuntime>;
  call?: (method: string, payload: unknown, requestId: string, signal: AbortSignal) => Promise<unknown>;
  isCurrent: () => boolean;
  onReady: () => void;
  onError: (error: HostedError) => void;
  onLoading?: () => void;
  host?: Window;
}

interface RequestRecord {
  fingerprint: string;
  response?: HostedMessage;
  controller?: AbortController;
}

// Canonical JSON detects conflicting reuses without depending on object key order.
function canonical(value: unknown, depth = 0): string {
  if (depth > 32) throw new Error('Message too deeply nested');
  if (value === null || typeof value === 'string' || typeof value === 'boolean') return JSON.stringify(value);
  if (typeof value === 'number' && Number.isFinite(value)) return String(value);
  if (Array.isArray(value)) return `[${value.map(item => canonical(item, depth + 1)).join(',')}]`;
  if (isRecord(value) && Object.getPrototypeOf(value) === Object.prototype) {
    return `{${Object.keys(value).sort().map(key => `${JSON.stringify(key)}:${canonical(value[key], depth + 1)}`).join(',')}}`;
  }
  throw new Error('Message must be JSON');
}

export class HostedBridge {
  private readonly iframe: HTMLIFrameElement;
  private readonly options: BridgeOptions;
  private readonly host: Window;
  private attached = false;
  private disposed = false;
  private ready = false;
  private epoch = 0;
  private eventId = 0;
  private port?: MessagePort;
  private probeTimer?: ReturnType<typeof setTimeout>;
  private probeId?: string;
  private readonly pending = new Map<string, RequestRecord>();
  private readonly results = new Map<string, RequestRecord>();
  private requests: number[] = [];
  private handshakeTimer?: ReturnType<typeof setTimeout>;
  private expiryTimer?: ReturnType<typeof setTimeout>;

  constructor(iframe: HTMLIFrameElement, options: BridgeOptions) {
    this.iframe = iframe;
    this.options = options;
    this.host = options.host ?? window;
  }

  attach(): void {
    if (this.attached || this.disposed) return;
    this.attached = true;
    this.host.addEventListener('message', this.onMessage);
    this.iframe.addEventListener('load', this.onLoad);
    this.scheduleExpiry(this.options.runtime);
  }

  dispose(): void {
    if (this.disposed) return;
    this.post({ namespace: 'funloom.sdk', protocolVersion: 2, type: 'event',
      messageId: `host-ended-${++this.eventId}`, method: 'SESSION_ENDED' });
    this.disposed = true;
    this.epoch++;
    this.host.removeEventListener('message', this.onMessage);
    this.iframe.removeEventListener('load', this.onLoad);
    clearTimeout(this.handshakeTimer);
    clearTimeout(this.expiryTimer);
    this.abortPending();
    this.results.clear();
    clearTimeout(this.probeTimer);
    this.port?.close();
    this.port = undefined;
    clearTimeout(this.probeTimer);
    this.probeId = undefined;
  }

  private active(): boolean { return !this.disposed && this.options.isCurrent(); }

  private post(message: HostedMessage): void {
    if (this.disposed) return;
    try { this.port?.postMessage(message); } catch { /* Detached frame. */ }
  }

  private fail(error: HostedError): void {
    if (!this.active()) return;
    this.dispose();
    this.options.onError(error);
  }

  private abortPending(): void {
    for (const record of this.pending.values()) record.controller?.abort();
    this.pending.clear();
  }

  private startHandshakeTimer(): void {
    clearTimeout(this.handshakeTimer);
    this.handshakeTimer = setTimeout(() => this.fail(new HostedError('HANDSHAKE_TIMEOUT', 'The game did not connect. Please retry.', true)), HOSTED_LIMITS.handshakeTimeoutMs);
  }

  private scheduleExpiry(runtime: HostedRuntime): void {
    clearTimeout(this.expiryTimer);
    const remaining = Date.parse(runtime.expiresAt) - Date.now();
    if (remaining <= 0) { this.fail(new HostedError('SESSION_EXPIRED', 'This game session has expired. Please retry.')); return; }
    this.expiryTimer = setTimeout(() => this.scheduleExpiry(runtime), Math.min(remaining, 2_147_483_647));
  }

  private resetDocument(): void {
    this.epoch++;
    this.ready = false;
    this.abortPending();
    this.results.clear();
    this.port?.close();
    this.port = undefined;
    clearTimeout(this.handshakeTimer);
    this.options.onLoading?.();
  }

  private onLoad = (): void => {
    if (!this.active()) return;
    // A HELLO may precede load. Probe its port instead of closing the new document's channel.
    if (!this.port) return;
    const port = this.port;
    clearTimeout(this.probeTimer);
    this.probeId = `probe-${++this.eventId}`;
    this.post({ namespace: 'funloom.sdk', protocolVersion: 2, type: 'event', messageId: this.probeId, method: 'HOST_PROBE' });
    this.probeTimer = setTimeout(() => { if (this.port === port && this.probeId) this.resetDocument(); }, 5000);
  };

  private onMessage = (event: MessageEvent): void => {
    if (!this.active() || event.origin !== 'null' || !this.iframe.contentWindow
      || event.source !== this.iframe.contentWindow || event.ports.length !== 1) return;
    const data: unknown = event.data;
    if (!isRecord(data) || data.namespace !== 'funloom.sdk' || data.type !== 'request'
      || data.method !== 'HELLO'
      || typeof data.messageId !== 'string' || !/^[\x21-\x7e]{1,128}$/.test(data.messageId)
      || typeof data.method !== 'string' || !/^[\w.:-]{1,64}$/.test(data.method)) return;
    try {
      if (new TextEncoder().encode(canonical(data)).byteLength > HOSTED_LIMITS.maxMessageBytes) return;
    } catch { return; }
    const request = data as unknown as HostedMessage;
    const port = event.ports[0];
    const now = Date.now();
    this.requests = this.requests.filter(time => time > now - 60000);
    if (this.requests.length >= HOSTED_LIMITS.requestsPerMinute) { port.close(); return; }
    this.requests.push(now);
    this.resetDocument();
    this.port = port;
    this.startHandshakeTimer();
    this.bindPort();
    this.accept(request);
  };

  private bindPort(): void {
    if (!this.port) return;
    const port = this.port;
    this.port.onmessage = event => { if (this.port === port) this.onPortMessage(event); };
    this.port.onmessageerror = () => { if (this.port === port) this.fail(new HostedError('HOST_TRANSPORT_ERROR', 'Game message channel failed.')); };
    this.port.start();
  }

  private onPortMessage = (event: MessageEvent): void => {
    if (!this.active() || !this.port) return;
    const data: unknown = event.data;
    if (isRecord(data) && data.namespace === 'funloom.sdk' && data.protocolVersion === 2
        && data.method === 'channel.pong' && data.messageId === this.probeId) {
      clearTimeout(this.probeTimer); this.probeId = undefined; return;
    }
    if (!isRecord(data) || data.namespace !== 'funloom.sdk' || data.type !== 'request'
      || typeof data.messageId !== 'string' || !/^[\x21-\x7e]{1,128}$/.test(data.messageId)
      || typeof data.method !== 'string' || !/^[\w.:-]{1,64}$/.test(data.method)) return;
    try {
      if (new TextEncoder().encode(canonical(data)).byteLength > HOSTED_LIMITS.maxMessageBytes) return;
    } catch { return; }
    const request = data as unknown as HostedMessage;
    if (request.method === 'request.cancel' && request.protocolVersion === 2 && isRecord(request.payload)
        && typeof request.payload.messageId === 'string') {
      this.pending.get(request.payload.messageId)?.controller?.abort();
      return;
    }
    const now = Date.now();
    this.requests = this.requests.filter(time => time > now - 60_000);
    if (this.requests.length >= HOSTED_LIMITS.requestsPerMinute) {
      this.reject(request, 'RATE_LIMITED', 'Too many SDK requests.'); return;
    }
    this.requests.push(now);
    if (request.protocolVersion !== 2) { this.reject(request, 'PROTOCOL_UNSUPPORTED', 'Protocol version 2 is required.'); return; }
    this.accept(request);
  };

  private fingerprint(request: HostedMessage): string {
    return canonical({ method: request.method, payload: request.payload ?? null });
  }

  private accept(request: HostedMessage): void {
    if (request.protocolVersion !== 2) { this.reject(request, 'PROTOCOL_UNSUPPORTED', 'Protocol version 2 is required.'); return; }
    const fingerprint = this.fingerprint(request);
    const previous = this.pending.get(request.messageId) ?? this.results.get(request.messageId);
    if (previous) {
      if (previous.fingerprint !== fingerprint) this.reject(request, 'MESSAGE_ID_CONFLICT', 'This message ID already has a different request.');
      else if (previous.response) this.post(previous.response);
      return;
    }
    if (request.method === 'HELLO') {
      if (!isRecord(request.payload) || !Array.isArray(request.payload.protocolVersions)
        || !request.payload.protocolVersions.includes(2) || typeof request.payload.sdkVersion !== 'string') {
        this.reject(request, 'PROTOCOL_UNSUPPORTED', 'SDK protocol version 2 is required.'); return;
      }
    } else if (!this.ready) {
      this.reject(request, 'HANDSHAKE_REQUIRED', 'Complete HELLO/READY before using capabilities.'); return;
    } else if (!['runtime.get', 'user.get', 'configuration.get', 'save.load', 'save.write', 'save.flush', 'save.resolveConflict',
      'items.list', 'items.exchange', 'items.grant', 'items.consume', 'ai.chat', 'wallet.balance', 'recharge.open'].includes(request.method)) {
      this.reject(request, 'CAPABILITY_DISABLED', 'This capability is not enabled.'); return;
    }
    if (this.pending.size >= HOSTED_LIMITS.maxPending) {
      this.reject(request, 'TOO_MANY_REQUESTS', 'Too many pending SDK requests.'); return;
    }
    const record: RequestRecord = { fingerprint, controller: new AbortController() };
    this.pending.set(request.messageId, record);
    void this.execute(request, record, this.epoch);
  }

  private response(request: HostedMessage, payload?: unknown, error?: HostedError): HostedMessage {
    return { namespace: 'funloom.sdk', protocolVersion: 2, messageId: request.messageId,
      type: 'response', method: request.method === 'HELLO' && !error ? 'READY' : request.method,
      ...(error ? { error: { code: error.code, message: error.message, retryable: error.retryable, ...(error.details === undefined ? {} : { details: error.details }) } } : { payload }) };
  }

  private reject(request: HostedMessage, code: string, message: string): void {
    this.post(this.response(request, undefined, new HostedError(code, message)));
  }

  private async execute(request: HostedMessage, record: RequestRecord, epoch: number): Promise<void> {
    const controller = record.controller!;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let abortListener: (() => void) | undefined;
    let response: HostedMessage;
    let failure: HostedError | undefined;
    try {
      const interrupted = new Promise<never>((_, reject) => {
        abortListener = () => reject(new HostedError('REQUEST_ABORTED', 'The request was cancelled.'));
        controller.signal.addEventListener('abort', abortListener, { once: true });
        timer = setTimeout(() => {
          reject(new HostedError('REQUEST_TIMEOUT', 'Host authorization timed out. Please retry.', true));
          controller.abort();
        }, request.method === 'ai.chat' ? 180000 : ['recharge.open', 'items.exchange'].includes(request.method) ? 590000 : HOSTED_LIMITS.requestTimeoutMs);
      });
      const runtime = readHostedRuntime(await Promise.race([this.options.authorize(controller.signal, request.method), interrupted]));
      const expected = this.options.runtime;
      if (runtime.sessionId !== expected.sessionId || runtime.gameId !== expected.gameId
        || runtime.releaseId !== expected.releaseId || runtime.mode !== expected.mode
        || runtime.version !== expected.version || runtime.environment !== expected.environment
        || runtime.user.id !== expected.user.id) throw new HostedError('SESSION_MISMATCH', 'The hosted session identity changed.');
      if (Date.parse(runtime.expiresAt) <= Date.now()) throw new HostedError('SESSION_EXPIRED', 'This game session has expired.');
      const capability = ['save.flush', 'save.resolveConflict'].includes(request.method) ? 'save.write' : request.method;
      if (request.method !== 'HELLO' && !['ai.chat', 'items.exchange', 'items.grant', 'items.consume'].includes(request.method)
          && !runtime.capabilities.includes(capability as import('./hostedTypes').HostedCapability)) {
        throw new HostedError('CAPABILITY_DISABLED', 'This capability is not enabled.');
      }
      let payload: unknown;
      if (request.method === 'HELLO' || request.method === 'runtime.get') payload = runtime;
      else if (request.method === 'user.get') payload = runtime.user;
      else {
        if (!this.options.call) throw new HostedError('CAPABILITY_DISABLED', 'This host has not enabled game capabilities.');
        payload = await Promise.race([this.options.call(request.method, request.payload, request.messageId, controller.signal), interrupted]);
      }
      response = this.response(request, payload);
      if (new TextEncoder().encode(JSON.stringify(response)).byteLength > HOSTED_LIMITS.maxMessageBytes * 2) {
        throw new HostedError('RESPONSE_TOO_LARGE', 'The host response exceeds the SDK message limit.');
      }
      if (!this.active() || epoch !== this.epoch) return;
      this.scheduleExpiry(runtime);
    } catch (error) {
      failure = hostedError(error);
      response = this.response(request, undefined, failure);
    } finally {
      clearTimeout(timer);
      if (abortListener) controller.signal.removeEventListener('abort', abortListener);
      if (this.pending.get(request.messageId) === record) this.pending.delete(request.messageId);
    }
    if (!this.active() || epoch !== this.epoch) return;
    if (!response.error && !(isRecord(response.payload) && ['pending', 'conflict'].includes(String(response.payload.status)))) {
      this.results.set(request.messageId, { fingerprint: record.fingerprint, response });
    }
    if (this.results.size > HOSTED_LIMITS.maxResults) this.results.delete(this.results.keys().next().value!);
    this.post(response);
    if (failure && (request.method === 'HELLO' || ['SESSION_EXPIRED', 'NOT_AUTHENTICATED', 'AUTH_REQUIRED', 'GAME_UNAVAILABLE', 'SESSION_MISMATCH'].includes(failure.code))) { this.fail(failure); return; }
    if (request.method === 'HELLO' && !failure) {
      this.ready = true;
      clearTimeout(this.handshakeTimer);
      this.options.onReady();
    }
  }
}
