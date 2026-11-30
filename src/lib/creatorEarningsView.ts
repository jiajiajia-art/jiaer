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

/** 功能注释：提现记录按申请时间倒序，最新在上（移动端卡片与桌面表格共用） */
export function sortCreatorWithdrawalsNewestFirst<T extends { createdAt?: string | null }>(
    items: readonly T[],
): T[] {
    return [...items].sort((a, b) => {
        const tb = Date.parse(String(b.createdAt || '')) || 0;
        const ta = Date.parse(String(a.createdAt || '')) || 0;
        return tb - ta;
    });
}

export function formatCreatorKk(minor: number, locale = 'zh'): string {
    const amount = Number(minor);
    const safe = Number.isFinite(amount) ? amount : 0;
    return `${(safe / 100).toLocaleString(locale, { minimumFractionDigits: 2, maximumFractionDigits: 2 })} KK`;
}

export function formatCreatorWithdrawalTime(
    value: string | null | undefined,
    locale = 'zh',
): string {
    return value ? new Date(value).toLocaleString(locale, { hour12: false }) : '—';
}

export type CreatorWithdrawalCardLabels = {
    recordType: string;
    shareAmount: string;
    tax: string;
    arrivalAmount: string;
    statusTime: string;
    kkExchange: string;
    cnyWithdraw: string;
    statusMap: Record<string, string>;
};

export type CreatorWithdrawalCardField = { key: string; label: string; value: string };

export type CreatorWithdrawalCardModel = {
    recordId: string;
    amount: string;
    status: string;
    time: string;
    details: CreatorWithdrawalCardField[];
};

/**
 * 功能注释：移动端提现卡片——默认金额（带币种）/ 状态 / 时间；
 * 展开区放表格里其余字段，避免 390 宽下横滑。
 */
export function buildCreatorWithdrawalMobileCard(
    item: {
        type: string;
        recordId: string;
        status: string;
        createdAt: string;
        grossYuan: string;
        incomeTaxYuan?: string;
        payoutYuan?: string;
        creditedKkMinor?: number;
        rejectionReason?: string | null;
        paidAt?: string | null;
        approvedAt?: string | null;
        updatedAt?: string;
    },
    labels: CreatorWithdrawalCardLabels,
    locale = 'zh',
): CreatorWithdrawalCardModel {
    const isKk = item.type === 'kk_exchange';
    const time = formatCreatorWithdrawalTime(item.createdAt, locale);
    const status = labels.statusMap[item.status] || item.status;
    // 提现金额带币种：KK 提取显示到账 KK；人民币提现显示分成金额 ¥
    const amount = isKk
        ? formatCreatorKk(Number(item.creditedKkMinor) || 0, locale)
        : formatYuan(item.grossYuan);
    const typeLabel = isKk ? labels.kkExchange : labels.cnyWithdraw;
    const tax = isKk ? '—' : formatYuan(item.incomeTaxYuan);
    const arrival = isKk
        ? formatCreatorKk(Number(item.creditedKkMinor) || 0, locale)
        : formatYuan(item.payoutYuan);
    const statusTime = isKk
        ? time
        : (item.rejectionReason
            || formatCreatorWithdrawalTime(item.paidAt || item.approvedAt || item.updatedAt, locale));

    const details: CreatorWithdrawalCardField[] = [
        { key: 'recordType', label: labels.recordType, value: typeLabel },
    ];
    // KK 摘要已是币种金额，展开补充分成金额 ¥；人民币摘要已是分成 ¥，不再重复
    if (isKk) {
        details.push({ key: 'shareAmount', label: labels.shareAmount, value: formatYuan(item.grossYuan) });
    }
    details.push(
        { key: 'tax', label: labels.tax, value: tax },
        { key: 'arrivalAmount', label: labels.arrivalAmount, value: arrival },
        { key: 'statusTime', label: labels.statusTime, value: statusTime },
    );

    return { recordId: item.recordId, amount, status, time, details };
}
