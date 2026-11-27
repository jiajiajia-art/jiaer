import React, { useCallback, useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import commentsApi, { type PendingCommentItem, type CommentReviewStatus } from '../../api/admin/commentsApi';
import ConfirmModal from '../CommonModal/ConfirmModal';
import { getApiErrorMessage } from '../../utils/error';
import styles from './CommentAdminManager.module.css';

const PAGE_SIZE = 20;

const statusLabelMap: Record<CommentReviewStatus, string> = {
    pending: '待审核',
    approved: '已通过',
    rejected: '已拒绝',
};

const formatTime = (value: string | null | undefined): string => {
    if (!value) return '-';
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? value : date.toLocaleString('zh-CN', { hour12: false });
};

const truncate = (value: string | null | undefined, max = 56): string => {
    if (!value) return '';
    return value.length > max ? `${value.slice(0, max)}…` : value;
};

const machineHint = (raw: string | null | undefined): string => {
    if (!raw) return '这是以前留下的，当时只要打分也会进来';
    try {
        const data = JSON.parse(raw) as {
            isFallback?: boolean;
            suggest?: string;
            reason?: string;
            fallbackReason?: string;
        };
        // 功能注释：缺 WECHAT_MINI_* / 微信接口失败会走 machine_unavailable；文案保持运营可读。
        if (data.isFallback || data.reason === 'machine_unavailable') {
            const detail = typeof data.fallbackReason === 'string' ? data.fallbackReason.trim() : '';
            if (/WECHAT_MINI_/i.test(detail)) return '机器暂时没检成（环境未配微信机审密钥），请你看一眼';
            return '机器暂时没检成，请你看一眼';
        }
        if (data.suggest === 'review' || data.reason === 'machine_uncertain') return '机器没把握，请你看一眼';
    } catch {
        /* 旧数据格式对不上时，仍留给人工看 */
    }
    return '机器没把握，请你看一眼';
};

interface CommentAdminManagerProps {
    fileId?: string;
}

const CommentAdminManager: React.FC<CommentAdminManagerProps> = ({ fileId }) => {
    const [comments, setComments] = useState<PendingCommentItem[]>([]);
    const [total, setTotal] = useState(0);
    const [page, setPage] = useState(1);
    const [pageSize] = useState(PAGE_SIZE);
    const [isLoading, setIsLoading] = useState(true);
    const [isReviewing, setIsReviewing] = useState(false);

    const [commentToReview, setCommentToReview] = useState<PendingCommentItem | null>(null);
    const [reviewAction, setReviewAction] = useState<'approve' | 'reject'>('approve');
    const [isConfirmModalOpen, setIsConfirmModalOpen] = useState(false);

    const [detailComment, setDetailComment] = useState<PendingCommentItem | null>(null);
    const [isDetailModalOpen, setIsDetailModalOpen] = useState(false);

    const totalPages = Math.max(1, Math.ceil(total / pageSize));

    const loadComments = useCallback(async () => {
        try {
            setIsLoading(true);
            const response = await commentsApi.listPending(page, pageSize, 'pending', fileId);
            const data = response.data.data;
            if (data) {
                // 兼容旧接口或旧数据：评分记录没有正文时不属于评论审核队列。
                const list = (data.list || []).filter((item) => Boolean(item.comment_content?.trim()));
                setComments(list);
                setTotal(Math.max(0, Number(data.total || 0) - ((data.list || []).length - list.length)));
            }
        } catch (error) {
            toast.error(getApiErrorMessage(error, '评论列表加载失败'));
        } finally {
            setIsLoading(false);
        }
    }, [page, pageSize, fileId]);

    useEffect(() => {
        void loadComments();
    }, [loadComments]);

    const handleReviewClick = (comment: PendingCommentItem, action: 'approve' | 'reject') => {
        setCommentToReview(comment);
        setReviewAction(action);
        setIsConfirmModalOpen(true);
    };

    const handleConfirmReview = async () => {
        if (!commentToReview) return;

        try {
            setIsReviewing(true);
            const response = await commentsApi.review(commentToReview.rating_id, { action: reviewAction });
            toast.success(response.data.message || (reviewAction === 'approve' ? '审核通过' : '已拒绝'));
            setIsConfirmModalOpen(false);
            setCommentToReview(null);
            if (page === 1) {
                void loadComments();
            } else {
                setPage(1);
            }
        } catch (error) {
            toast.error(getApiErrorMessage(error, reviewAction === 'approve' ? '审核失败' : '拒绝失败'));
        } finally {
            setIsReviewing(false);
        }
    };

    const handleCancelReview = () => {
        if (isReviewing) return;
        setIsConfirmModalOpen(false);
        setCommentToReview(null);
    };

    const openDetail = (comment: PendingCommentItem) => {
        setDetailComment(comment);
        setIsDetailModalOpen(true);
    };

    const closeDetail = () => {
        if (isReviewing) return;
        setIsDetailModalOpen(false);
        setDetailComment(null);
    };

    const handleReviewFromDetail = (action: 'approve' | 'reject') => {
        if (!detailComment) return;
        setIsDetailModalOpen(false);
        setDetailComment(null);
        handleReviewClick(detailComment, action);
    };

    return (
        <div className={styles.panelStack}>
            <section className={styles.heroCard}>
                <div className={styles.heroCopy}>
                    <h2 className={styles.queueTitle}>需要你看的评论</h2>
                    <p className={styles.queueDesc}>
                        敏感词和明确违规的评论会被机器直接拦住，确认正常的会直接显示。这里只留下机器判不准的。
                    </p>
                </div>
                <div className={styles.heroMetric}>
                    <span className={styles.heroMetricLabel}>待人工</span>
                    <span className={styles.heroMetricValue}>{total}</span>
                    <span className={styles.heroMetricUnit}>条</span>
                </div>
            </section>

            <section className={styles.card}>
                {isLoading ? (
                    <div className={styles.emptyState}>正在加载评论列表...</div>
                ) : comments.length === 0 ? (
                    <div className={styles.emptyState}>当前没有待审核的评论。</div>
                ) : (
                    <>
                        <div className={styles.tableWrapper}>
                            <table className={styles.table}>
                                <thead>
                                    <tr>
                                        <th className={styles.colContent}>评论内容</th>
                                        <th className={styles.colStatus}>状态</th>
                                        <th className={styles.colAction}>操作</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {comments.map((comment) => (
                                        <tr key={comment.rating_id}>
                                            <td className={styles.colContent}>
                                                <div className={styles.commentContent}>
                                                    {comment.comment_content?.trim() ? (
                                                        <>
                                                            <span className={styles.commentQuote} aria-hidden="true">“</span>
                                                            <span className={styles.commentText}>
                                                                {truncate(comment.comment_content, 80)}
                                                            </span>
                                                        </>
                                                    ) : (
                                                        <span className={styles.commentEmpty}>机器检测记录</span>
                                                    )}
                                                    <span className={styles.commentMeta}>
                                                        {comment.nickname || '匿名用户'} · {comment.game_title || '未关联作品'}
                                                    </span>
                                                </div>
                                            </td>
                                            <td className={styles.colStatus}>
                                                <span className={`${styles.statusTag} ${styles.statusPending}`}>
                                                    {statusLabelMap[comment.review_status]}
                                                </span>
                                                <span className={styles.machineHint}>{machineHint(comment.wx_check_result)}</span>
                                            </td>
                                            <td className={styles.colAction}>
                                                <div className={styles.actionCluster}>
                                                    <div className={styles.actionRow}>
                                                        <button
                                                            type="button"
                                                            className={styles.approveButton}
                                                            onClick={() => handleReviewClick(comment, 'approve')}
                                                            disabled={isReviewing}
                                                        >
                                                            通过
                                                        </button>
                                                        <button
                                                            type="button"
                                                            className={styles.rejectButton}
                                                            onClick={() => handleReviewClick(comment, 'reject')}
                                                            disabled={isReviewing}
                                                        >
                                                            拒绝
                                                        </button>
                                                    </div>
                                                    <button
                                                        type="button"
                                                        className={styles.detailButton}
                                                        onClick={() => openDetail(comment)}
                                                        disabled={isReviewing}
                                                    >
                                                        详情
                                                    </button>
                                                </div>
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>

                        {totalPages > 1 && (
                            <div className={styles.pagination}>
                                <button
                                    type="button"
                                    className={styles.pageButton}
                                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                                    disabled={page === 1 || isLoading}
                                >
                                    上一页
                                </button>
                                <span className={styles.pageInfo}>
                                    第 {page} / {totalPages} 页，共 {total} 条
                                </span>
                                <button
                                    type="button"
                                    className={styles.pageButton}
                                    onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                                    disabled={page === totalPages || isLoading}
                                >
                                    下一页
                                </button>
                            </div>
                        )}
                    </>
                )}
            </section>

            <ConfirmModal
                isOpen={isConfirmModalOpen}
                onConfirm={handleConfirmReview}
                onCancel={handleCancelReview}
                title={reviewAction === 'approve' ? '通过评论' : '拒绝评论'}
                message={
                    commentToReview
                        ? reviewAction === 'approve'
                            ? `确定要通过用户 "${commentToReview.nickname || '未知用户'}" 的评论吗？`
                            : `确定要拒绝用户 "${commentToReview.nickname || '未知用户'}" 的评论吗？`
                        : ''
                }
                confirmButtonText={isReviewing ? '处理中...' : reviewAction === 'approve' ? '确认通过' : '确认拒绝'}
                cancelButtonText="取消"
            />

            {isDetailModalOpen && detailComment && (
                <div
                    className={styles.detailOverlay}
                    onClick={closeDetail}
                    role="presentation"
                >
                    <div
                        className={styles.detailModal}
                        onClick={(event) => event.stopPropagation()}
                        role="dialog"
                        aria-modal="true"
                    >
                        <div className={styles.detailHeader}>
                            <div className={styles.detailHeaderMeta}>
                                <span className={styles.detailKicker}>评论详情</span>
                                <span className={`${styles.statusTag} ${styles.statusPending}`}>
                                    {statusLabelMap[detailComment.review_status]}
                                </span>
                            </div>
                            <button
                                type="button"
                                className={styles.detailClose}
                                onClick={closeDetail}
                                aria-label="关闭"
                            >
                                ×
                            </button>
                        </div>

                        {detailComment.comment_content?.trim() ? (
                            <blockquote className={styles.detailQuote}>
                                <span className={styles.detailQuoteMark} aria-hidden="true">
                                    “
                                </span>
                                <p className={styles.detailQuoteText}>{detailComment.comment_content}</p>
                            </blockquote>
                        ) : (
                            <p className={styles.commentEmpty}>机器检测记录</p>
                        )}

                        <dl className={styles.detailMeta}>
                            <div className={styles.detailMetaRow}>
                                <dt>用户</dt>
                                <dd>{detailComment.nickname || '匿名用户'}</dd>
                            </div>
                            <div className={styles.detailMetaRow}>
                                <dt>作品</dt>
                                <dd>{detailComment.game_title || '未关联作品'}</dd>
                            </div>
                            <div className={styles.detailMetaRow}>
                                <dt>提交时间</dt>
                                <dd>{formatTime(detailComment.created_at)}</dd>
                            </div>
                            <div className={styles.detailMetaRow}>
                                <dt>评分 ID</dt>
                                <dd className={styles.detailMetaMono}>{detailComment.rating_id}</dd>
                            </div>
                        </dl>

                        <div className={styles.detailFooter}>
                            <button
                                type="button"
                                className={styles.detailCancel}
                                onClick={closeDetail}
                                disabled={isReviewing}
                            >
                                关闭
                            </button>
                            <div className={styles.detailActions}>
                                <button
                                    type="button"
                                    className={styles.rejectButton}
                                    onClick={() => handleReviewFromDetail('reject')}
                                    disabled={isReviewing}
                                >
                                    拒绝
                                </button>
                                <button
                                    type="button"
                                    className={styles.approveButton}
                                    onClick={() => handleReviewFromDetail('approve')}
                                    disabled={isReviewing}
                                >
                                    通过
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

export default CommentAdminManager;
