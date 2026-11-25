import type { CreatorEarningOperatorWithdrawal } from '../api/creatorEarnings/operatorCreatorEarningsApi';

const statusLabel: Record<string, string> = {
  pending: '待审核',
  approved: '待打款',
  paid: '已打款',
  rejected: '已驳回',
  completed: '已到账',
};

const typeLabel = (row: CreatorEarningOperatorWithdrawal): string => (
  row.type === 'kk_exchange' ? 'KK币提取' : '人民币提现'
);

const escapeCsvCell = (value: string | number): string => {
  const text = String(value);
  const safeText = /^[=+\-@\t\r]/.test(text) ? `'${text}` : text;
  return `"${safeText.replaceAll('"', '""')}"`;
};

const arrivalAmount = (row: CreatorEarningOperatorWithdrawal): string => (
  row.type === 'kk_exchange'
    ? `${row.creditedKk ?? ((row.creditedKkMinor || 0) / 100)} KK币`
    : row.payoutYuan
);

export function buildCreatorEarningsCsv(rows: CreatorEarningOperatorWithdrawal[]): string {
  const records: Array<Array<string | number>> = [
    ['类型', '申请单号', '用户名（Kuran号）', '税前金额', '个税', '到账金额', '开户行', '银行卡号', '状态', '申请时间'],
    ...rows.map((row) => [
      typeLabel(row),
      row.requestNo,
      `${row.creatorNickname || '未设置昵称'}（${row.creatorUserCode || '—'}）`,
      row.grossYuan,
      row.type === 'kk_exchange' ? '—' : row.incomeTaxYuan,
      arrivalAmount(row),
      row.type === 'kk_exchange' ? '—' : row.bankBranch,
      row.type === 'kk_exchange' ? '—' : row.bankCardNumber,
      statusLabel[row.status] || row.status,
      row.createdAt,
    ]),
  ];
  return `\uFEFF${records.map((record) => record.map(escapeCsvCell).join(',')).join('\r\n')}`;
}
