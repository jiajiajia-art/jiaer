import type { HostedAudience, HostedGameSettings, HostedSettingsDraft } from '../../api/hostedGameApi';

export interface HostedCreateMetadata { title: string; audienceType: HostedAudience | null; tagIds: number[] }
interface CreateAttempt { requestId: string; metadata: HostedCreateMetadata }
interface CreationState {
  form: HostedCreateMetadata;
  candidate: CreateAttempt;
  pending: CreateAttempt | null;
  created: { appId: string; metadata: HostedCreateMetadata } | null;
}
type CreationStorage = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;
export interface HostedCreationApi {
  create: (payload: { requestId: string; title: string; audienceType?: HostedAudience; tagIds: number[] }) => Promise<{ appId: string }>;
  settings: (appId: string) => Promise<HostedGameSettings>;
  save: (appId: string, payload: HostedSettingsDraft & { revision: string }) => Promise<HostedGameSettings>;
}

export class HostedCreationIssue extends Error {
  readonly translationKey: string;
  constructor(translationKey: string) { super(translationKey); this.translationKey = translationKey; }
}

const metadata = (value: HostedCreateMetadata): HostedCreateMetadata => ({ title: value.title.trim(), audienceType: value.audienceType, tagIds: [...value.tagIds] });
const fingerprint = (value: HostedCreateMetadata) => JSON.stringify(metadata(value));
function newRequestId(): string {
  if (typeof globalThis.crypto?.randomUUID === 'function') return globalThis.crypto.randomUUID();
  if (typeof globalThis.crypto?.getRandomValues === 'function') {
    const bytes = globalThis.crypto.getRandomValues(new Uint8Array(16));
    return `hosted-${Array.from(bytes, byte => byte.toString(16).padStart(2, '0')).join('')}`;
  }
  return `hosted-${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}-${Math.random().toString(36).slice(2)}`;
}
function browserStorage(): CreationStorage | undefined {
  try { return window.sessionStorage; } catch { return undefined; }
}
function validMetadata(value: HostedCreateMetadata | undefined): boolean {
  return !!value && typeof value.title === 'string' && [null, 'male', 'female', 'all'].includes(value.audienceType)
    && Array.isArray(value.tagIds) && value.tagIds.length <= 1 && value.tagIds.every(id => Number.isSafeInteger(id) && id > 0);
}
function validAttempt(value: CreateAttempt | null): boolean {
  return !!value && /^[A-Za-z0-9_-]{1,128}$/.test(value.requestId) && validMetadata(value.metadata);
}
function definitivelyRejected(error: unknown): boolean {
  const failure = error as { code?: string; retryable?: boolean; response?: { status?: number; data?: { error?: { code?: string } } } };
  const code = failure?.response?.data?.error?.code || failure?.code || '';
  if (code.startsWith('IDEMPOTENCY_')) return false;
  const status = failure?.response?.status;
  return status !== undefined ? status >= 400 && status < 500 && status !== 408 : failure?.retryable === false;
}

// 按账户保留未确认的创建请求；恢复时先重放原请求，已知 AppID 后只更新原作品。
export class HostedCreationSession {
  private state: CreationState;
  private readonly key: string;
  private readonly storage: CreationStorage | undefined;
  private readonly makeId: () => string;
  private inFlight: Promise<string> | null = null;
  constructor(accountId: number, storage: CreationStorage | undefined = browserStorage(), makeId = newRequestId) {
    this.storage = storage; this.makeId = makeId;
    this.key = `hosted-create-v1:${accountId}`;
    const form: HostedCreateMetadata = { title: '', audienceType: null, tagIds: [] };
    this.state = { form, candidate: { requestId: makeId(), metadata: form }, pending: null, created: null };
    try {
      const saved = JSON.parse(storage?.getItem(this.key) || 'null') as CreationState | null;
      if (saved && validMetadata(saved.form) && validAttempt(saved.candidate)
        && (!saved.pending || validAttempt(saved.pending))
        && (!saved.created || (typeof saved.created.appId === 'string' && !!saved.created.appId && validMetadata(saved.created.metadata)))) this.state = saved;
    } catch { /* 不使用损坏的本地草稿。 */ }
  }
  get form() { return structuredClone(this.state.form); }
  get appId() { return this.state.created?.appId; }
  get pending() { return !!this.state.pending; }
  get requestId() { return this.state.candidate.requestId; }
  updateForm(value: HostedCreateMetadata) {
    this.state.form = structuredClone(value);
    if (fingerprint(value) !== fingerprint(this.state.candidate.metadata)) this.state.candidate = { requestId: this.makeId(), metadata: metadata(value) };
    this.persist();
  }
  private persist() { try { this.storage?.setItem(this.key, JSON.stringify(this.state)); } catch { /* 同页重试仍复用内存中的请求。 */ } }
  clear() { try { this.storage?.removeItem(this.key); } catch { /* 存储不可用时不影响跳转。 */ } }
  submit(api: HostedCreationApi): Promise<string> {
    if (this.inFlight) return this.inFlight;
    const desired = metadata(this.state.form);
    this.inFlight = this.perform(api, desired).finally(() => { this.inFlight = null; });
    return this.inFlight;
  }
  private async perform(api: HostedCreationApi, desired: HostedCreateMetadata): Promise<string> {
    if (!this.state.created) {
      const attempt = this.state.pending || this.state.candidate;
      this.state.pending = attempt; this.persist();
      try {
        const result = await api.create({ requestId: attempt.requestId, ...attempt.metadata, audienceType: attempt.metadata.audienceType ?? undefined });
        if (!result.appId || typeof result.appId !== 'string') throw new HostedCreationIssue('hostedCreate.missingAppId');
        this.state.created = { appId: result.appId, metadata: attempt.metadata };
        this.state.pending = null; this.persist();
      } catch (error) {
        if (definitivelyRejected(error)) { this.state.pending = null; this.persist(); }
        throw error;
      }
    }
    const created = this.state.created;
    if (fingerprint(desired) !== fingerprint(created.metadata)) {
      const latest = await api.settings(created.appId);
      if (latest.appId !== created.appId) throw new HostedCreationIssue('hostedCreate.metadataConflict');
      if (fingerprint(latest) !== fingerprint(desired)) {
        if (fingerprint(latest) !== fingerprint(created.metadata)) throw new HostedCreationIssue('hostedCreate.metadataConflict');
        const saved = await api.save(created.appId, { ...desired, config: latest.config, revision: latest.revision });
        if (saved.appId !== created.appId) throw new HostedCreationIssue('hostedCreate.metadataConflict');
      }
      this.state.created = { appId: created.appId, metadata: desired }; this.persist();
    }
    return created.appId;
  }
}
