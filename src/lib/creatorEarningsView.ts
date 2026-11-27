export type CreatorWithdrawAction = 'profile' | 'status' | 'withdraw' | 'exchange';
export type CreatorTrendSeries = 'editor' | 'custom' | 'sdk';
export const CREATOR_WORK_PAGE_SIZE = 5;

export function resolveCreatorWithdrawAction(input: {
    profileComplete: boolean;
    activeStatus?: string | null;
    availableCents: number;
    /** 功能注释：仅签约/特邀可人民币提现；普通未签约只能提取 KK 币 */
    cashWithdrawEnabled?: boolean;
}): CreatorWithdrawAction {
    if (input.activeStatus === 'pending' || input.activeStatus === 'approved') return 'status';
    // 未传 cashWithdrawEnabled 时保持原提现门禁；显式 false 才只能提取 KK 币
    const cashEnabled = input.cashWithdrawEnabled !== false;
    if (cashEnabled) {
        if (!input.profileComplete) return 'profile';
        return input.availableCents >= 10_000 ? 'withdraw' : 'exchange';
    }
    // 未签约：不走银行卡提现，直接 KK 币提取（无需收款资料）
    return 'exchange';
}

export function formatYuan(value: string | number | null | undefined): string {
    const amount = Number(value);
    return `¥${Number.isFinite(amount) ? amount.toFixed(2) : '0.00'}`;
}

export function formatCreatorShareRatio(value: number | null | undefined): string {
    const percent = Number(value) * 100;
    if (!Number.isFinite(percent)) return '—';
    return `${Number(percent.toFixed(2))}%`;
}

export function maskBankAccount(value: string | null | undefined, bankName = '中国银行卡'): string {
    const digits = String(value || '').replace(/\D/g, '');
    const suffix = digits.slice(-4).padStart(4, '*');
    return `${bankName || '银行卡'}（尾号 ${suffix}）`;
}

export function mergeCreatorWorkEarnings<
    TAccount extends { fileId: string; workType?: string | null },
    TWork extends { file_id?: string | null; title?: string | null; is_public?: number | string | null },
    TExternalApp extends { appId: string; name?: string | null },
>(
    accounts: TAccount[],
    works: TWork[],
    externalApps: TExternalApp[] = [],
): Array<TAccount & { title: string; isPublished: boolean }> {
    const titleById = new Map(
        works
            .filter((work) => work.file_id)
            .map((work) => [String(work.file_id), String(work.title || '').trim()]),
    );
    const publishedById = new Map(
        works
            .filter((work) => work.file_id)
            .map((work) => [String(work.file_id), work.is_public === undefined ? true : Number(work.is_public) === 1]),
    );
    const externalNameById = new Map(
        externalApps
            .filter((app) => app.appId)
            .map((app) => [String(app.appId), String(app.name || '').trim()]),
    );
    return accounts.map((account) => ({
        ...account,
        title: (
            String(account.workType || '').toUpperCase() === 'SDK'
                ? externalNameById.get(account.fileId)
                : titleById.get(account.fileId)
        ) || titleById.get(account.fileId) || '未命名作品',
        isPublished: publishedById.get(account.fileId) ?? true,
    }));
}

export function getCreatorWorkPage<T>(
    items: T[],
    requestedPage: number,
    pageSize = CREATOR_WORK_PAGE_SIZE,
): { page: number; totalPages: number; items: T[] } {
    const safePageSize = Math.max(1, Math.floor(pageSize));
    const totalPages = Math.max(1, Math.ceil(items.length / safePageSize));
    const page = Math.min(Math.max(1, Math.floor(requestedPage) || 1), totalPages);
    const start = (page - 1) * safePageSize;
    return { page, totalPages, items: items.slice(start, start + safePageSize) };
}

export function getCreatorWorkAvailableYuan(work: {
    availableYuan: string;
    isPublished: boolean;
}): string {
    return work.isPublished ? work.availableYuan : '0.00';
}

export function visibleTrendSeries(rows: Array<{
    editorGrossYuan: string;
    customGrossYuan: string;
    sdkGrossYuan: string;
}>): CreatorTrendSeries[] {
    return (['editor', 'custom', 'sdk'] as const).filter((key) => (
        rows.some((row) => Number(row[`${key}GrossYuan`]) !== 0)
    ));
}

export function buildCreatorTrendTicks(
    buckets: string[],
    period: '7d' | '30d' | '1y' | 'all',
): string[] {
    if (buckets.length <= 1 || period === '7d') return buckets;
    if (period === '30d') {
        const targetCount = Math.min(7, buckets.length);
        return Array.from(new Set(Array.from({ length: targetCount }, (_, index) => (
            buckets[Math.round((index * (buckets.length - 1)) / (targetCount - 1))]
        ))));
    }
    const firstByMonth = new Map<string, string>();
    buckets.forEach((bucket) => {
        const month = bucket.slice(0, 7);
        if (!firstByMonth.has(month)) firstByMonth.set(month, bucket);
    });
    const ticks = [...firstByMonth.values()];
    const last = buckets.at(-1);
    if (last && !ticks.includes(last)) ticks.push(last);
    return ticks;
}

export function formatCreatorTrendAxisDate(
    bucket: string,
    period: '7d' | '30d' | '1y' | 'all',
): string {
    if (period === '7d' || period === '30d') return bucket.slice(5).replace('-', '/');
    return bucket.slice(0, 7).replace('-', '/');
}

export function formatCreatorTrendTooltipDate(bucket: string): string {
    const [year, month, day] = bucket.split('-');
    return year && month && day ? `${year}年${month}月${day}日` : bucket;
}

export function buildCreatorEarningsQuery(params: Record<string, unknown>): string {
    const query = new URLSearchParams();
    Object.entries(params).forEach(([key, value]) => {
        if (value === undefined || value === null || value === '') return;
        query.set(key, String(value));
    });
    return query.toString();
}

export function ensureCreatorEarningIdempotencyKey(
    current: string | null | undefined,
    factory: () => string = () => crypto.randomUUID(),
): string {
    return current || factory();
}
