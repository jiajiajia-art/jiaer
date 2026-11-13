export type HostedListStatus = '草稿' | '待审核' | '已发布';

export function hostedListStatus(game: { isPublished: boolean; reviewStatus: string }): HostedListStatus {
  if (game.isPublished) return '已发布';
  if (['pending_review', 'update_pending_review'].includes(game.reviewStatus)) return '待审核';
  return '草稿';
}
