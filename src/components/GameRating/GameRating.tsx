import React, { useEffect, useMemo, useRef, useState, useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import toast from 'react-hot-toast';
import { AiFillStar, AiOutlineStar } from 'react-icons/ai';
import { FaRegThumbsUp, FaThumbsUp, FaRegCommentDots, FaEllipsisH } from 'react-icons/fa';
import { FaChevronUp, FaChevronDown } from 'react-icons/fa6';
import gameRatingApi, { type RatingSort } from '../../api/gameRating';
import i18n from '../../i18n';

type RatingItem = NonNullable<
  Awaited<ReturnType<typeof gameRatingApi.getRatings>>['data']['data']
>['ratingsComments']['list'][number];

type UserRating = NonNullable<
  Awaited<ReturnType<typeof gameRatingApi.getRatings>>['data']['data']
>['userRating'];

type RatingSummary = NonNullable<
  Awaited<ReturnType<typeof gameRatingApi.getRatings>>['data']['data']
>['ratingsComments']['summary'];
import { useAuthStore, authModalStore } from '../../store/useAuthStore';
import { getImageUrl } from '../../utils/constants';
import ReportSheet from '../Report/ReportSheet';
import { getApiErrorCode } from '../../utils/error';
import { resolveRatingDisplay } from '../../utils/ratingDisplay';
import { sanitizePlainText } from '../../lib/xssSanitize';
import styles from './GameRating.module.css';

interface Props {
  fileId: string;
  /** comments：详情页评论区（无内联写评分）；full：完整评分+评论 */
  mode?: 'full' | 'comments';
  onRatingChange?: (summary: RatingSummary) => void;
  /** 功能注释：把 userRating 回传给详情页评分入口，避免详情页再打一遍 ratings */
  onUserRatingChange?: (userRating: UserRating) => void;
  /** 详情页用外层标签切换时，标题由标签承担，这里只留排序 */
  hideSectionTitle?: boolean;
}

const DEFAULT_AVATAR_PATH = 'data/assets/defaultAvatar.png';
const PAGE_SIZE = 20;
const DEBOUNCE_DELAY = 300;
const REPLY_DEFAULT_VISIBLE = 3;
const REPLY_EXPANDED_VISIBLE = 5;
const COMMENT_MAX_LEN = 500;

const isChineseLanguage = (language: string): boolean => language.toLowerCase().startsWith('zh');

const getAnonymousUserLabel = (language: string): string =>
  isChineseLanguage(language) ? '匿名用户' : 'Anonymous User';

const getRepliesSummaryLabel = (count: number, language: string): string =>
  isChineseLanguage(language) ? `${count}条回复 >` : `${count} replies >`;

const getExpandMoreRepliesLabel = (language: string): string =>
  isChineseLanguage(language) ? '展开更多' : 'Show more';

const getCollapseRepliesLabel = (language: string): string =>
  isChineseLanguage(language) ? '收起' : 'Collapse';

const formatDate = (dateString: string, language: string): string => {
  const date = new Date(dateString);
  const now = new Date();
  const diff = now.getTime() - date.getTime();
  const minutes = Math.floor(diff / 60000);
  const hours = Math.floor(diff / 3600000);
  const days = Math.floor(diff / 86400000);
  const useChinese = isChineseLanguage(language);

  if (minutes < 1) return useChinese ? '刚刚' : 'just now';
  if (minutes < 60) return useChinese ? `${minutes}分钟前` : `${minutes} min ago`;
  if (hours < 24) return useChinese ? `${hours}小时前` : `${hours} hr ago`;
  if (days < 30) return useChinese ? `${days}天前` : `${days} days ago`;
  return date.toLocaleDateString(useChinese ? 'zh-CN' : 'en-US', { month: 'short', day: 'numeric' });
};

const getDisplayName = (nickname: string | null | undefined, fallbackName: string): string =>
  nickname?.trim() || fallbackName;

const isRiskyContentError = (error: unknown): { isRisky: boolean; message?: string } => {
  if (error && typeof error === 'object' && 'response' in error) {
    const response = (error as { response?: { data?: { code?: string; message?: string } } }).response;
    if (response?.data?.code === 'CONTENT_RISKY') {
      return { isRisky: true, message: response.data.message };
    }
  }
  return { isRisky: false };
};

const StarRating: React.FC<{
  value: number;
  onChange?: (value: number) => void;
  readonly?: boolean;
  size?: 'tiny' | 'small' | 'medium' | 'large';
}> = ({ value, onChange, readonly = false, size = 'medium' }) => {
  const [hoverValue, setHoverValue] = useState(0);
  const displayValue = hoverValue || value;

  return (
    <div className={`${styles.starRating} ${styles[`starRating_${size}`]} ${readonly ? styles.starRating_readonly : ''}`}>
      {[1, 2, 3, 4, 5].map((star) => (
        <button
          key={star}
          type="button"
          className={`${styles.starButton} ${star <= displayValue ? styles.filled : ''}`}
          onClick={() => !readonly && onChange?.(star)}
          onMouseEnter={() => !readonly && setHoverValue(star)}
          onMouseLeave={() => !readonly && setHoverValue(0)}
          disabled={readonly}
          aria-label={`${star} star`}
        >
          {star <= displayValue ? <AiFillStar /> : <AiOutlineStar />}
        </button>
      ))}
    </div>
  );
};

function CommentPlayDuration({ seconds }: { seconds: RatingItem['play_duration_seconds'] }) {
  const { t, i18n } = useTranslation();
  const duration = Number(seconds);
  if (!Number.isFinite(duration) || duration <= 0) return <span className={styles.playDuration}>{t('gameRating.notPlayed')}</span>;

  const minutes = Math.floor(duration / 60);
  const hours = Math.floor(minutes / 60);
  const remainingMinutes = minutes % 60;
  const formatUnit = (value: number, unit: 'hour' | 'minute') =>
    new Intl.NumberFormat(i18n.resolvedLanguage, { style: 'unit', unit }).format(value);
  const formatted = hours > 0
    ? [formatUnit(hours, 'hour'), remainingMinutes > 0 ? formatUnit(remainingMinutes, 'minute') : ''].filter(Boolean).join(' ')
    : formatUnit(minutes, 'minute');

  return (
    <span className={styles.playDuration}>
      {duration > 0 && minutes === 0
        ? t('gameRating.playDurationUnderMinute')
        : t('gameRating.playDuration', { duration: formatted })}
    </span>
  );
}

const CommentCard: React.FC<{
  comment: RatingItem;
  onReply: (comment: RatingItem) => void;
  onLike: (comment: RatingItem) => void;
  onDelete: (comment: RatingItem) => void;
  onReport: (comment: RatingItem) => void;
  isLiking: boolean;
  canDelete: boolean;
}> = ({ comment, onReply, onLike, onDelete, onReport, isLiking, canDelete }) => {
  const { t } = useTranslation();
  const currentLanguage = i18n.language;
  const displayName = getDisplayName(comment.nickname, getAnonymousUserLabel(currentLanguage));
  const replyCount = comment.replies?.length ?? 0;
  const [visibleReplyCount, setVisibleReplyCount] = useState(0);
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement | null>(null);
  const visibleReplies = comment.replies?.slice(0, visibleReplyCount) ?? [];
  const isRepliesExpanded = visibleReplyCount > 0;
  const shouldShowExpandMore = isRepliesExpanded && visibleReplyCount < replyCount;

  useEffect(() => {
    setVisibleReplyCount(0);
  }, [comment.rating_id, replyCount]);

  useEffect(() => {
    if (!menuOpen) {
      return;
    }

    const handleClickOutside = (event: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setMenuOpen(false);
      }
    };

    const handleEsc = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setMenuOpen(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleEsc);

    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleEsc);
    };
  }, [menuOpen]);

  const handleExpandReplies = () => {
    if (replyCount <= 0) return;

    // 功能注释：默认 3 → 展开到 5；再多进「查看更多」独立展开（扁平列表）
    if (visibleReplyCount === 0) {
      setVisibleReplyCount(Math.min(REPLY_DEFAULT_VISIBLE, replyCount));
      return;
    }

    if (visibleReplyCount < REPLY_EXPANDED_VISIBLE) {
      setVisibleReplyCount(Math.min(REPLY_EXPANDED_VISIBLE, replyCount));
      return;
    }

    setVisibleReplyCount(replyCount);
  };

  const handleCollapseReplies = () => {
    setVisibleReplyCount(0);
  };

  return (
    <div className={styles.commentCard}>
      <div className={styles.commentMain}>
        <img
          src={getImageUrl(comment.avatarUrl) || `${import.meta.env.BASE_URL}${DEFAULT_AVATAR_PATH}`}
          alt={displayName}
          className={styles.commentAvatar}
        />
        <div className={styles.commentBody}>
          <div className={styles.commentHeader}>
            <div className={styles.commentMeta}>
              <div className={styles.commentUserInfo}>
                {/* 功能注释：作者评论顺序为 昵称 → 作者标签 → 游玩时长；普通用户有时长时紧跟昵称 */}
                <span className={styles.commentNickname}>{displayName}</span>
                {comment.is_owner === 1 && <span className={styles.ownerBadge}>{t('gameRating.owner')}</span>}
                <CommentPlayDuration seconds={comment.play_duration_seconds} />
                {comment.review_status === 'pending' && (
                  <span className={styles.pendingBadge}>{t('gameRating.pendingReview')}</span>
                )}
              </div>
              {comment.rating_value !== null && (
                <div className={styles.commentRatingBadge}>
                  <StarRating value={comment.rating_value} readonly size="small" />
                </div>
              )}
            </div>
            {/* 功能注释：点赞与更多菜单同行并排，点赞在 ··· 左侧，垂直居中 */}
            <div className={styles.headerActions}>
              <button
                type="button"
                className={`${styles.actionBtn} ${styles.headerActionBtn} ${comment.user_liked ? styles.liked : ''}`}
                onClick={() => onLike(comment)}
                disabled={isLiking}
              >
                {comment.user_liked ? <FaThumbsUp /> : <FaRegThumbsUp />}
                <span>{comment.like_count_real > 0 ? comment.like_count_real : ''}</span>
              </button>
              <div className={styles.menuWrapper} ref={menuRef}>
                <button
                  type="button"
                  className={`${styles.actionBtn} ${styles.menuBtn}`}
                  onClick={() => setMenuOpen((prev) => !prev)}
                  aria-label={t('gameRating.reportComment')}
                  aria-expanded={menuOpen}
                  aria-haspopup="menu"
                >
                  <FaEllipsisH />
                </button>
                {menuOpen && (
                  <div className={styles.menuDropdown} role="menu">
                    <button
                      type="button"
                      className={styles.menuItem}
                      onClick={() => {
                        onReport(comment);
                        setMenuOpen(false);
                      }}
                    >
                      {t('gameRating.reportComment')}
                    </button>
                    {canDelete && (
                      <button
                        type="button"
                        className={`${styles.menuItem} ${styles.menuItemDanger}`}
                        onClick={() => {
                          onDelete(comment);
                          setMenuOpen(false);
                        }}
                      >
                        {t('gameRating.deleteComment')}
                      </button>
                    )}
                  </div>
                )}
              </div>
            </div>
          </div>
          {comment.comment_content?.trim() && (
            <div className={styles.commentContent}>{comment.comment_content}</div>
          )}
          <div className={styles.commentFooter}>
            <div className={styles.commentFooterMeta}>
              <div className={styles.commentTime}>{formatDate(comment.created_at, currentLanguage)}</div>
              <button type="button" className={styles.replyTextBtn} onClick={() => onReply(comment)}>
                {t('gameRating.reply')}
              </button>
            </div>
          </div>
        </div>
      </div>
      {replyCount > 0 && (
        <div className={styles.repliesSection}>
          {visibleReplies.map((reply) => {
            const replyDisplayName = getDisplayName(reply.nickname, getAnonymousUserLabel(currentLanguage));

            return (
              <div key={reply.rating_id} className={styles.replyCard}>
                <div className={styles.replyMain}>
                  <img
                    src={getImageUrl(reply.avatarUrl) || `${import.meta.env.BASE_URL}${DEFAULT_AVATAR_PATH}`}
                    alt={replyDisplayName}
                    className={styles.replyAvatar}
                  />
                  <div className={styles.replyBody}>
                    <div className={styles.replyUserInfo}>
                      <span className={`${styles.replyNickname} ${reply.parent_nickname && !reply.parent_rating_id?.startsWith('rating') ? styles.replyNicknameLimited : ''}`} title={displayName}>{replyDisplayName}</span>
                      <CommentPlayDuration seconds={reply.play_duration_seconds} />
                      {reply.parent_nickname && !reply.parent_rating_id?.startsWith('rating') && (
                        <>
                          <svg className={styles.replyArrowIcon} viewBox="0 0 1024 1024" width="16" height="16">
                            <path d="M384 768l256-256-256-256v512z" fill="color-mix(in srgb, var(--color-text) 42%, transparent)" />
                          </svg>
                          <span className={styles.replyToInfo} title={reply.parent_nickname}>
                            {reply.parent_nickname}
                          </span>
                        </>
                      )}
                      {reply.is_owner === 1 && <span className={styles.ownerBadge}>{t('gameRating.owner')}</span>}
                    </div>
                    {reply.rating_value !== null && comment.user_id !== reply.user_id && (
                      <div className={styles.replyRatingBadge}>
                        <StarRating value={reply.rating_value} readonly size="tiny" />
                      </div>
                    )}
                    <div className={styles.replyContent}>{reply.comment_content}</div>
                    <div className={styles.replyFooter}>
                      <span className={styles.replyTime}>{formatDate(reply.created_at, currentLanguage)}</span>
                      <button type="button" className={styles.replyTextBtn} onClick={() => onReply(reply)}>
                        {t('gameRating.reply')}
                      </button>
                      <button type="button" className={styles.replyTextBtn} onClick={() => onReport(reply)}>
                        {t('gameRating.reportComment')}
                      </button>
                      {canDelete && (
                        <button type="button" className={styles.replyTextBtn} onClick={() => onDelete(reply)}>
                          {t('gameRating.deleteComment')}
                        </button>
                      )}
                    </div>
                  </div>
                  <button
                    type="button"
                    className={`${styles.likeBtn} ${reply.user_liked ? styles.liked : ''}`}
                    onClick={() => onLike(reply as unknown as RatingItem)}
                  >
                    {reply.user_liked ? <FaThumbsUp /> : <FaRegThumbsUp />}
                    <span>{reply.like_count_real > 0 ? reply.like_count_real : ''}</span>
                  </button>
                </div>
              </div>
            );
          })}
          {!isRepliesExpanded ? (
            <button type="button" className={styles.replySummary} onClick={handleExpandReplies}>
              {getRepliesSummaryLabel(replyCount, currentLanguage)}
            </button>
          ) : (
            <div className={styles.replyActions}>
              {shouldShowExpandMore && (
                <button type="button" className={styles.replySummary} onClick={handleExpandReplies}>
                  <span>{getExpandMoreRepliesLabel(currentLanguage)}</span>
                  <FaChevronDown />
                </button>
              )}
              <button
                type="button"
                className={`${styles.replySummary} ${styles.replyCollapseBtn}`}
                onClick={handleCollapseReplies}
              >
                <span>{getCollapseRepliesLabel(currentLanguage)}</span>
                <FaChevronUp />
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

const GameRating: React.FC<Props> = ({ fileId, mode = 'full', onRatingChange, onUserRatingChange, hideSectionTitle = false }) => {
  const { t } = useTranslation();
  const { user } = useAuthStore();
  const { setIsAuthModalOpen } = authModalStore();
  const anonymousUserName = getAnonymousUserLabel(i18n.language);
  const isCommentsMode = mode === 'comments';

  const [loading, setLoading] = useState(true);
  const [userRating, setUserRating] = useState<UserRating>(null);
  const [comments, setComments] = useState<RatingItem[]>([]);
  const [reportTargetId, setReportTargetId] = useState('');
  const canDelete = user?.user?.role === 'admin';
  const [total, setTotal] = useState(0);
  const [summary, setSummary] = useState<RatingSummary>({ average: 0, total: 0 });
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(false);
  const [sortMode, setSortMode] = useState<RatingSort>('latest');
  const [sortMenuOpen, setSortMenuOpen] = useState(false);
  const sortMenuRef = useRef<HTMLDivElement | null>(null);

  const [showInput, setShowInput] = useState(isCommentsMode);
  const [ratingValue, setRatingValue] = useState(0);
  const [commentText, setCommentText] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [replyTo, setReplyTo] = useState<RatingItem | null>(null);
  const [replyText, setReplyText] = useState('');
  const [isSubmittingReply, setIsSubmittingReply] = useState(false);

  const [likingIds, setLikingIds] = useState<Set<string>>(new Set());
  const likeDebounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const checkAuth = useCallback(() => {
    if (!user?.user?.id) {
      setIsAuthModalOpen(true);
      return false;
    }
    return true;
  }, [user, setIsAuthModalOpen]);

  // 功能注释：父组件常传内联 onRatingChange；若放进 fetch 依赖会 setState→重渲染→再拉，形成死循环
  const onRatingChangeRef = useRef(onRatingChange);
  const onUserRatingChangeRef = useRef(onUserRatingChange);
  useEffect(() => {
    onRatingChangeRef.current = onRatingChange;
    onUserRatingChangeRef.current = onUserRatingChange;
  }, [onRatingChange, onUserRatingChange]);

  const fetchRatings = useCallback(async (pageNum: number, append: boolean = false) => {
    if (!fileId) return;

    try {
      const response = await gameRatingApi.getRatings(fileId, pageNum, PAGE_SIZE, sortMode);
      if (response.data.success && response.data.data) {
        const data = response.data.data;
        if (append) {
          setComments((prev) => [...prev, ...data.ratingsComments.list]);
        } else {
          setComments(data.ratingsComments.list);
        }
        setTotal(data.ratingsComments.total);
        setSummary(data.ratingsComments.summary);
        setHasMore(data.ratingsComments.list.length === PAGE_SIZE);
        setUserRating(data.userRating);
        onRatingChangeRef.current?.(data.ratingsComments.summary);
        onUserRatingChangeRef.current?.(data.userRating);
      }
    } catch (error) {
      console.error('Failed to fetch ratings:', error);
    } finally {
      setLoading(false);
    }
  }, [fileId, sortMode]);

  // 功能注释：仅 fileId / 排序变化时重拉；禁止因父回调引用变化重复请求
  useEffect(() => {
    setPage(1);
    fetchRatings(1, false);
  }, [fetchRatings]);

  // 功能注释：前端兜底排序——后端未按 sort 排时，已加载列表仍按所选方式展示
  const sortedComments = useMemo(() => {
    const list = [...comments];
    const ts = (c: RatingItem) => new Date(c.created_at).getTime() || 0;
    if (sortMode === 'hot') {
      list.sort((a, b) => (b.like_count || 0) - (a.like_count || 0) || ts(b) - ts(a));
    } else {
      list.sort((a, b) => ts(b) - ts(a));
    }
    return list;
  }, [comments, sortMode]);

  useEffect(() => {
    if (!sortMenuOpen) return;
    const close = (e: Event) => {
      if (sortMenuRef.current && !sortMenuRef.current.contains(e.target as Node)) setSortMenuOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setSortMenuOpen(false);
    };
    document.addEventListener('mousedown', close);
    document.addEventListener('touchstart', close, { passive: true });
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', close);
      document.removeEventListener('touchstart', close);
      document.removeEventListener('keydown', onKey);
    };
  }, [sortMenuOpen]);

  const handleLike = useCallback((comment: RatingItem) => {
    if (!checkAuth()) return;

    if (likeDebounceRef.current) {
      clearTimeout(likeDebounceRef.current);
    }

    likeDebounceRef.current = setTimeout(async () => {
      setLikingIds((prev) => new Set(prev).add(comment.rating_id));
      try {
        const response = await gameRatingApi.toggleLike(comment.rating_id);
        if (response.data.success && response.data.data) {
          const { isLiked, likeCount } = response.data.data;
          const updateComment = (list: RatingItem[]): RatingItem[] =>
            list.map((item) => {
              if (item.rating_id === comment.rating_id) {
                return { ...item, user_liked: isLiked, like_count_real: likeCount };
              }
              if (item.replies) {
                return { ...item, replies: updateComment(item.replies) };
              }
              return item;
            });
          setComments((prev) => updateComment(prev));
        }
      } catch (error) {
        console.error('Failed to toggle like:', error);
      } finally {
        setLikingIds((prev) => {
          const next = new Set(prev);
          next.delete(comment.rating_id);
          return next;
        });
        likeDebounceRef.current = null;
      }
    }, DEBOUNCE_DELAY);
  }, [checkAuth]);

  const handleReply = useCallback((comment: RatingItem) => {
    if (!checkAuth()) return;
    setReplyTo(comment);
    setReplyText('');
  }, [checkAuth]);

  const handleDelete = useCallback(async (comment: RatingItem) => {
    if (!checkAuth()) return;
    try {
      const response = await gameRatingApi.deleteRating(comment.rating_id);
      if (response.data.success) {
        toast.success(response.data.message || t('gameRating.deleteSuccess'));
        fetchRatings(1, false);
      } else {
        toast.error(response.data.message || t('gameRating.deleteFailed'));
      }
    } catch (error) {
      console.error('Failed to delete comment:', error);
      toast.error(t('gameRating.deleteFailed'));
    }
  }, [checkAuth, fetchRatings, t]);

  const submitReply = async () => {
    if (!replyText.trim()) return;

    setIsSubmittingReply(true);
    try {
      const response = await gameRatingApi.submitRating({
        parentRatingId: replyTo?.rating_id,
        comment: replyText.trim(),
      });
      if (response.data.success) {
        const replyData = response.data.data && 'reply' in response.data.data 
          ? (response.data.data as { reply: { review_status?: string } }).reply
          : null;
        const isPending = replyData?.review_status === 'pending';
        toast.success(isPending ? t('gameRating.submitSuccessPending') : t('gameRating.replySuccess'));
        setReplyTo(null);
        setReplyText('');
        fetchRatings(1, false);
      }
    } catch (error) {
      console.error('Failed to submit reply:', error);
      const riskyResult = isRiskyContentError(error);
      if (riskyResult.isRisky) {
        toast.error(t('gameRating.submitFailedRisky'));
      } else {
        toast.error(t('gameRating.replyFailed'));
      }
    } finally {
      setIsSubmittingReply(false);
    }
  };

  const submitRating = async () => {
    // 功能注释：评论模式发纯文字根评论；完整模式仍要求星级
    if (!isCommentsMode && ratingValue === 0) {
      toast.error(t('gameRating.pleaseSelectRating'));
      return;
    }
    // 功能注释：提交前剥离 XSS；后端中间件仍会再消毒一次
    const safeComment = sanitizePlainText(commentText, { maxLength: COMMENT_MAX_LEN });
    if (!safeComment) {
      toast.error(t('gameRating.commentRequired', { defaultValue: '请输入评论内容' }));
      return;
    }

    setIsSubmitting(true);
    try {
      const response = await gameRatingApi.submitRating({
        fileId,
        ...(isCommentsMode ? {} : { ratingValue }),
        comment: safeComment,
      });
      if (response.data.success) {
        const ratingData = response.data.data && 'rating' in response.data.data 
          ? (response.data.data as { rating: { rating_id: string; rating_value: number; comment_content: string; created_at: string; review_status?: string } }).rating
          : null;
        
        const isPending = ratingData?.review_status === 'pending';
        toast.success(isPending ? t('gameRating.submitSuccessPending') : t('gameRating.submitSuccess'));
        if (!isCommentsMode) setShowInput(false);
        setRatingValue(0);
        setCommentText('');
        if (ratingData && !isCommentsMode) {
          setUserRating(ratingData);
        }
        fetchRatings(1, false);
      }
    } catch (error) {
      console.error('Failed to submit rating:', error);
      const riskyResult = isRiskyContentError(error);
      if (getApiErrorCode(error) === 'RATING_PLAY_TIME_REQUIRED') {
        toast.error(t('gameDetail.ratingPlayTimeRequired'));
      } else if (riskyResult.isRisky) {
        toast.error(t('gameRating.submitFailedRisky'));
      } else {
        toast.error(t('gameRating.submitFailed'));
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleLoadMore = () => {
    const nextPage = page + 1;
    setPage(nextPage);
    fetchRatings(nextPage, true);
  };

  useEffect(() => {
    return () => {
      if (likeDebounceRef.current) {
        clearTimeout(likeDebounceRef.current);
      }
    };
  }, []);

  if (loading) {
    return (
      <div className={styles.container}>
        <div className={styles.loadingState}>
          <div className={styles.loadingSpinner} />
          <span>{t('common.loading')}</span>
        </div>
      </div>
    );
  }

  const writeForm = showInput ? (
    <div className={styles.writeSection}>
      {!isCommentsMode ? (
        <button type="button" className={styles.closeBtn} onClick={() => setShowInput(false)}>x</button>
      ) : null}
      {!isCommentsMode ? (
        <div className={styles.writeHeader}>
          <span>{t('gameRating.rateThisGame')}</span>
        </div>
      ) : null}
      {!isCommentsMode ? (
        <StarRating value={ratingValue} onChange={setRatingValue} size="large" />
      ) : null}
      <textarea
        className={styles.commentInput}
        placeholder={t('gameRating.commentPlaceholder')}
        value={commentText}
        maxLength={COMMENT_MAX_LEN}
        onChange={(e) => setCommentText(e.target.value)}
        onFocus={() => {
          if (!checkAuth()) {
            /* 登录弹窗已由 checkAuth 打开 */
          }
        }}
        rows={3}
      />
      <button
        type="button"
        className={styles.submitBtn}
        onClick={() => {
          if (!checkAuth()) return;
          void submitRating();
        }}
        disabled={isSubmitting || (!isCommentsMode && ratingValue === 0) || !commentText.trim()}
      >
        {isSubmitting ? t('gameRating.submitting') : t('gameRating.submit')}
      </button>
    </div>
  ) : null;

  const commentsListBody = (
    <>
      {comments.length === 0 ? (
        <div className={styles.emptyState}>
          <div className={styles.emptyIcon}><FaRegCommentDots /></div>
          <p>{t('gameRating.noReviews')}</p>
        </div>
      ) : (
        <div className={styles.commentsList}>
          {sortedComments.map((comment) => (
            <CommentCard
              key={comment.rating_id}
              comment={comment}
              onReply={handleReply}
              onLike={handleLike}
              onDelete={handleDelete}
              onReport={(target) => { if (checkAuth()) setReportTargetId(target.rating_id); }}
              isLiking={likingIds.has(comment.rating_id)}
              canDelete={canDelete}
            />
          ))}
          {hasMore && (
            <button type="button" className={styles.loadMoreBtn} onClick={handleLoadMore}>
              {t('gameRating.loadMore')}
            </button>
          )}
        </div>
      )}
    </>
  );

  const publicRating = resolveRatingDisplay(summary.average, summary.total);
  return (
    <div className={styles.container} data-mode={mode}>
      {!isCommentsMode ? (
        <div className={styles.summarySection}>
          <div className={styles.summaryLeft}>
            {publicRating.hasScore && <div className={styles.averageScore}>{publicRating.score}</div>}
            <div className={styles.totalCount}>{t('gameRating.totalReviews', { count: summary.total })}</div>
          </div>
          {!showInput && !userRating && (
            <button type="button" className={styles.writeReviewBtn} onClick={() => {
              if (checkAuth()) setShowInput(true);
            }}>
              {t('gameRating.writeReview')}
            </button>
          )}
        </div>
      ) : null}

      {/* 功能注释：效果图评论区顺序 = 标题 → 输入 → 列表；全量评分模式仍先写后列 */}
      {isCommentsMode ? (
        <div className={styles.commentsHeader}>
          {hideSectionTitle ? null : <h3>{t('gameRating.commentsSection')}</h3>}
          <div className={styles.sortMenuWrap} ref={sortMenuRef}>
            <button
              type="button"
              className={styles.sortPill}
              aria-haspopup="listbox"
              aria-expanded={sortMenuOpen}
              onClick={() => setSortMenuOpen((open) => !open)}
            >
              {sortMode === 'hot' ? t('gameRating.hotSort') : t('gameRating.latestSort')}
              <svg
                viewBox="0 0 12 12"
                width="10"
                height="10"
                aria-hidden="true"
                className={sortMenuOpen ? styles.sortChevronOpen : undefined}
              >
                <path d="M3 4.5L6 7.5L9 4.5" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
              </svg>
            </button>
            {sortMenuOpen ? (
              <div className={styles.sortMenu} role="listbox" aria-label={t('gameRating.sortLabel')}>
                {(['latest', 'hot'] as const).map((mode) => (
                  <button
                    key={mode}
                    type="button"
                    role="option"
                    aria-selected={sortMode === mode}
                    className={`${styles.sortOption} ${sortMode === mode ? styles.sortOptionActive : ''}`}
                    onClick={() => {
                      setSortMenuOpen(false);
                      if (mode !== sortMode) setSortMode(mode);
                    }}
                  >
                    {mode === 'hot' ? t('gameRating.hotSort') : t('gameRating.latestSort')}
                  </button>
                ))}
              </div>
            ) : null}
          </div>
        </div>
      ) : null}

      {writeForm}

      {/* 回复输入区域*/}
      {replyTo && (
        <div className={styles.replyInputSection}>
          <button type="button" className={styles.closeBtn} onClick={() => setReplyTo(null)}>x</button>
          <div className={styles.replyHeader}>
            <span>{t('gameRating.replyTo', { name: getDisplayName(replyTo.nickname, anonymousUserName) })}</span>
          </div>
          <textarea
            className={styles.replyInput}
            placeholder={t('gameRating.replyPlaceholder')}
            value={replyText}
            onChange={(e) => setReplyText(e.target.value)}
            rows={2}
            autoFocus
          />
          <button
            type="button"
            className={styles.submitBtn}
            onClick={submitReply}
            disabled={isSubmittingReply || !replyText.trim()}
          >
            {isSubmittingReply ? t('gameRating.submitting') : t('gameRating.reply')}
          </button>
        </div>
      )}

      <div className={styles.commentsSection}>
        {!isCommentsMode ? (
          <div className={styles.commentsHeader}>
            <h3>{t('gameRating.reviews')}</h3>
            <span className={styles.commentsCount}>{total} {t('gameRating.reviews')}</span>
          </div>
        ) : null}
        {commentsListBody}
      </div>
      <ReportSheet isOpen={Boolean(reportTargetId)} onClose={() => setReportTargetId('')} targetType="post" targetId={reportTargetId} />
    </div>
  );
};

export default GameRating;
