import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import { useTranslation } from 'react-i18next';
import { Modal } from 'antd';
import Navbar from '../components/Layout/Navbar';
import MobileBottomNav from '../components/Layout/MobileBottomNav';
import AnnouncementModal from '../components/AnnouncementModal';
import FavoriteGameUpdateModal from '../components/FavoriteGameUpdateModal';
import messageApi from '../api/message/messageApi';
import { getApiErrorMessage } from '../utils/error';
import type {
    MessageAnnouncement,
    MessageCenterData,
    MessageCreatorEarningWithdrawalNotification,
    MessageFavoriteGameUpdateNotification,
    MessageGameModerationNotification,
    MessageGamePublishAppeal,
    MessageModerationNotification,
    MessagePromotion,
    MessagePromotionSubmissionNotification,
    MessageFeedbackReplyNotification,
    MessageOperatorDirectNotification,
    MessageReportReceivedNotification,
    MessageReportResolvedNotification,
    MessageWorkSubmissionNotification,
    MessageType,
    WorkSubmissionMessageStatus,
} from '../api/message/message.type';
import type { PromotionReviewStatus } from '../api/promotion/promotion.type';
import { useMessageStore } from '../store/useMessageStore';
import { toAnnouncementPlainText } from '../utils/announcementLinks';
import { openConfiguredLink, resolvePromotionAdLink } from '../utils/promotionNavigation';
import { useExternalLinkCopyModal } from '../hooks/useExternalLinkCopyModal';
import { GAME_CARD_DEFAULT_AVATAR_PATH } from '../lib/gameCardAuthor';
import {
    buildCreatorEarningWithdrawalMessageView,
    formatMessageDateTime,
    formatMessageDateYmd,
    formatMessageListTime,
    resolveMessageListSection,
    truncateMessagePreview,
    type MessageListSectionKey,
} from '../lib/messageCenterView';
import {
    isModerationRevokeNotice,
    isPublishReviewModeration,
} from '../lib/moderationNotice';
import ConfirmModal from '../components/CommonModal/ConfirmModal';
import styles from './Messages.module.css';

/** ????????????????????? */
const ICON_MARK_ALL_READ = `${import.meta.env.BASE_URL}data/assetsv2/home/icon_mark_all_read.webp`;
const MESSAGE_AVATAR = `${import.meta.env.BASE_URL}${GAME_CARD_DEFAULT_AVATAR_PATH}`;

type MessageFeedItem =
    | (MessageAnnouncement & { itemType: 'announcement'; sortTime: string | null })
    | (MessagePromotion & { itemType: 'promotion'; sortTime: string | null })
    | (MessagePromotionSubmissionNotification & { itemType: 'promotion_submission_status'; sortTime: string | null })
    | (MessageWorkSubmissionNotification & { itemType: 'work_submission_status'; sortTime: string | null })
    | (MessageFavoriteGameUpdateNotification & { itemType: 'favorite_game_updated'; sortTime: string | null })
    | (MessageGameModerationNotification & { itemType: 'game_moderation'; sortTime: string | null })
    | (MessageGamePublishAppeal & { itemType: 'game_publish_appeal'; sortTime: string | null })
    | (MessageCreatorEarningWithdrawalNotification & { itemType: 'creator_earning_withdrawal'; sortTime: string | null })
    | (MessageReportReceivedNotification & { itemType: 'report_received'; sortTime: string | null })
    | (MessageReportResolvedNotification & { itemType: 'report_resolved'; sortTime: string | null })
    | (MessageModerationNotification & { itemType: 'moderation'; sortTime: string | null })
    | (MessageFeedbackReplyNotification & { itemType: 'feedback_reply'; sortTime: string | null })
    | (MessageOperatorDirectNotification & { itemType: 'operator_direct'; sortTime: string | null });

type SafetyDetail = {
    title: string;
    body: string;
    relatedGameId?: string | null;
    /** ??????????????/???? */
    relatedModerationId?: string | null;
};

const getAnnouncementSortTime = (item: Pick<MessageAnnouncement, 'publishedAt' | 'updatedAt' | 'createdAt'>) =>
    item.publishedAt || item.updatedAt || item.createdAt || null;

const markCollectionAsRead = <T extends { isRead: boolean }>(items: T[]) =>
    items.map((item) => (item.isRead ? item : { ...item, isRead: true }));

const getSubmissionStatusLabel = (status: PromotionReviewStatus, t: (key: string, options?: Record<string, unknown>) => string) => {
    switch (status) {
        case 'approved':
            return t('messages.statusApproved');
        case 'rejected':
            return t('messages.statusRejected');
        case 'reward_pending':
            return t('messages.statusRewardPending');
        case 'reward_issued':
            return t('messages.statusRewardIssued');
        default:
            return t('messages.statusPending');
    }
};

const getSubmissionMessageTitle = (notification: MessagePromotionSubmissionNotification, t: (key: string, options?: Record<string, unknown>) => string) => {
    const activityName = notification.activityTitle?.trim() || `#${notification.activityId}`;
    return t('messages.activitySubmissionMessage', { activityName });
};

const getFavoriteGameUpdateListPreview = (notification: MessageFavoriteGameUpdateNotification, t: (key: string, options?: Record<string, unknown>) => string) => {
    const versionNotes = notification.versionNotes?.trim();
    if (versionNotes) {
        return versionNotes;
    }
    return t('messages.clickToViewFavoriteGameUpdate');
};

const getSubmissionMessageText = (notification: MessagePromotionSubmissionNotification, t: (key: string, options?: Record<string, unknown>) => string) => {
    switch (notification.reviewStatus) {
        case 'approved':
            return t('messages.submissionApproved');
        case 'rejected':
            return notification.reviewRemark
                ? t('messages.submissionRejectedWithRemark', { remark: notification.reviewRemark })
                : t('messages.submissionRejected');
        case 'reward_pending':
            return t('messages.submissionRewardPending');
        case 'reward_issued':
            return t('messages.submissionRewardIssued');
        default:
            return t('messages.submissionStatusUpdated');
    }
};

const getWorkSubmissionMessageTitle = (
    notification: MessageWorkSubmissionNotification,
    t: (key: string, options?: Record<string, unknown>) => string,
) => {
    const activityName = notification.activityName?.trim() || '';
    if (activityName) {
        return t('messages.workActivitySubmissionMessage', { activityName });
    }
    return t('messages.workActivitySubmissionMessageFallback');
};

const getWorkSubmissionStatusLabel = (
    status: WorkSubmissionMessageStatus,
    t: (key: string, options?: Record<string, unknown>) => string,
) => {
    if (status === 'approved') return t('messages.statusApproved');
    if (status === 'rejected') return t('messages.statusRejected');
    return t('messages.statusPending');
};

const getWorkSubmissionMessageText = (
    notification: MessageWorkSubmissionNotification,
    t: (key: string, options?: Record<string, unknown>) => string,
) => {
    const gameTitle = notification.gameTitle?.trim() || notification.fileId;
    switch (notification.reviewStatus) {
        case 'approved':
            return t('messages.workSubmissionApproved', { gameTitle });
        case 'rejected':
            return notification.reviewRemark
                ? t('messages.workSubmissionRejectedWithRemark', { gameTitle, remark: notification.reviewRemark })
                : t('messages.workSubmissionRejected', { gameTitle });
        default:
            return t('messages.submissionStatusUpdated');
    }
};

type SafetyNoticeField = {
    label: string;
    value: string;
};

type RowView = {
    key: string;
    variant?: 'default' | 'safetyNotice';
    title: string;
    preview?: string;
    /** ???????????????????????? */
    detail?: string;
    time?: string;
    dateLabel?: string;
    fields?: SafetyNoticeField[];
    actionLabel?: string;
    isRead: boolean;
    onOpen: () => void;
};

const isAppealResultNotification = (notification: MessageModerationNotification): boolean =>
    String(notification.recordType || '').toLowerCase() === 'appeal';

/** ??????????????? approved / rejected?cancelled ??? inbox? */
const getAppealResultLabel = (
    status: string | undefined,
    t: (key: string, options?: Record<string, unknown>) => string,
): string => {
    const normalized = String(status || '').toLowerCase();
    if (normalized === 'approved') {
        return t('messages.appealResultApproved');
    }
    if (normalized === 'rejected') {
        return t('messages.appealResultRejected');
    }
    if (normalized === 'pending') {
        return t('messages.appealResultPending');
    }
    return status?.trim() || '?';
};

const Messages: React.FC = () => {
    const navigate = useNavigate();
    const { t } = useTranslation();
    const { requestCopy, modal: externalLinkCopyModal } = useExternalLinkCopyModal();
    const { setUnreadCount } = useMessageStore();
    const [messageCenter, setMessageCenter] = useState<MessageCenterData | null>(null);
    const [isLoading, setIsLoading] = useState(true);
    const [isMarkingAllRead, setIsMarkingAllRead] = useState(false);
    const [selectedAnnouncement, setSelectedAnnouncement] = useState<MessageAnnouncement | null>(null);
    const [selectedFavoriteGameUpdate, setSelectedFavoriteGameUpdate] = useState<MessageFavoriteGameUpdateNotification | null>(null);
    const [selectedCreatorEarningWithdrawal, setSelectedCreatorEarningWithdrawal] = useState<MessageCreatorEarningWithdrawalNotification | null>(null);
    const [safetyDetail, setSafetyDetail] = useState<SafetyDetail | null>(null);

    const loadMessages = useCallback(async () => {
        try {
            setIsLoading(true);
            const response = await messageApi.list();
            const nextData = response.data.data;

            setMessageCenter(nextData);
            setUnreadCount(nextData?.unreadCount || 0);
        } catch (error) {
            toast.error(getApiErrorMessage(error, t('messages.loadFailed')));
        } finally {
            setIsLoading(false);
        }
    }, [setUnreadCount, t]);

    useEffect(() => {
        void loadMessages();
    }, [loadMessages]);

    const unreadCount = messageCenter?.unreadCount || 0;

    const messageFeed = useMemo<MessageFeedItem[]>(() => {
        const announcements = (messageCenter?.announcements || []).map((item) => ({
            ...item,
            itemType: 'announcement' as const,
            sortTime: getAnnouncementSortTime(item),
        }));

        const promotions = (messageCenter?.promotions || []).map((item) => {
            const hasDetailLink = Boolean(item.detailLinkUrl?.trim());

            return {
                ...item,
                summary: item.summary || (hasDetailLink ? '' : 'Activity details are not available yet.'),
                itemType: 'promotion' as const,
                sortTime: item.publishedAt || item.updatedAt || item.createdAt || null,
            };
        });

        const promotionSubmissionNotifications = (messageCenter?.promotionSubmissionNotifications || []).map((item) => ({
            ...item,
            itemType: 'promotion_submission_status' as const,
            sortTime: item.createdAt || null,
        }));

        const workSubmissionNotifications = (messageCenter?.workSubmissionNotifications || []).map((item) => ({
            ...item,
            itemType: 'work_submission_status' as const,
            sortTime: item.createdAt || null,
        }));

        const favoriteGameUpdateNotifications = (messageCenter?.favoriteGameUpdateNotifications || []).map((item) => ({
            ...item,
            itemType: 'favorite_game_updated' as const,
            sortTime: item.createdAt || null,
        }));

        const gameModerationNotifications = (messageCenter?.gameModerationNotifications || []).map((item) => ({
            ...item,
            itemType: 'game_moderation' as const,
            sortTime: item.createdAt || null,
        }));

        const gamePublishAppeals = (messageCenter?.gamePublishAppeals || []).map((item) => ({
            ...item,
            itemType: 'game_publish_appeal' as const,
            sortTime: item.updatedAt || item.createdAt || null,
        }));

        const creatorEarningWithdrawalNotifications = (messageCenter?.creatorEarningWithdrawalNotifications || []).map((item) => ({
            ...item,
            itemType: 'creator_earning_withdrawal' as const,
            sortTime: item.createdAt || null,
        }));

        const reportReceivedNotifications = (messageCenter?.reportReceivedNotifications || []).map((item) => ({
            ...item,
            itemType: 'report_received' as const,
            sortTime: item.publishedAt || item.createdAt || null,
        }));

        const reportResolvedNotifications = (messageCenter?.reportResolvedNotifications || []).map((item) => ({
            ...item,
            itemType: 'report_resolved' as const,
            sortTime: item.reviewedAt || item.publishedAt || item.createdAt || null,
        }));

        const moderationNotifications = (messageCenter?.moderationNotifications || []).map((item) => ({
            ...item,
            itemType: 'moderation' as const,
            sortTime: item.publishedAt || item.createdAt || null,
        }));

        const feedbackReplyNotifications = (messageCenter?.feedbackReplyNotifications || []).map((item) => ({
            ...item,
            itemType: 'feedback_reply' as const,
            sortTime: item.publishedAt || item.createdAt || null,
        }));

        const operatorDirectNotifications = (messageCenter?.operatorDirectNotifications || []).map((item) => ({
            ...item,
            itemType: 'operator_direct' as const,
            sortTime: item.publishedAt || item.createdAt || null,
        }));

        return [
            ...announcements,
            ...promotions,
            ...promotionSubmissionNotifications,
            ...workSubmissionNotifications,
            ...favoriteGameUpdateNotifications,
            ...gameModerationNotifications,
            ...gamePublishAppeals,
            ...creatorEarningWithdrawalNotifications,
            ...reportReceivedNotifications,
            ...reportResolvedNotifications,
            ...moderationNotifications,
            ...feedbackReplyNotifications,
            ...operatorDirectNotifications,
        ].sort((left, right) => {
            const leftTime = new Date(left.sortTime || 0).getTime();
            const rightTime = new Date(right.sortTime || 0).getTime();
            return rightTime - leftTime;
        });
    }, [messageCenter]);

    const applyReadState = useCallback((messageType: MessageType, sourceId: number, nextUnreadCount: number) => {
        setMessageCenter((prev) => {
            if (!prev) return prev;

            const announcements = prev.announcements.map((item) => (
                messageType === 'announcement' && item.sourceId === sourceId
                    ? { ...item, isRead: true }
                    : item
            ));

            const promotions = prev.promotions.map((item) => (
                messageType === 'promotion' && item.sourceId === sourceId
                    ? { ...item, isRead: true }
                    : item
            ));

            const promotionSubmissionNotifications = prev.promotionSubmissionNotifications.map((item) => (
                messageType === 'promotion_submission_status' && item.sourceId === sourceId
                    ? { ...item, isRead: true }
                    : item
            ));

            const workSubmissionNotifications = (prev.workSubmissionNotifications || []).map((item) => (
                messageType === 'work_submission_status' && item.sourceId === sourceId
                    ? { ...item, isRead: true }
                    : item
            ));

            const favoriteGameUpdateNotifications = (prev.favoriteGameUpdateNotifications || []).map((item) => (
                messageType === 'favorite_game_updated' && item.sourceId === sourceId
                    ? { ...item, isRead: true }
                    : item
            ));

            const gameModerationNotifications = (prev.gameModerationNotifications || []).map((item) => (
                messageType === 'game_moderation' && item.sourceId === sourceId
                    ? { ...item, isRead: true }
                    : item
            ));

            const gamePublishAppeals = (prev.gamePublishAppeals || []).map((item) => (
                messageType === 'game_publish_appeal' && item.sourceId === sourceId
                    ? { ...item, isRead: true }
                    : item
            ));

            const creatorEarningWithdrawalNotifications = (prev.creatorEarningWithdrawalNotifications || []).map((item) => (
                messageType === 'creator_earning_withdrawal' && item.sourceId === sourceId
                    ? { ...item, isRead: true }
                    : item
            ));

            const reportReceivedNotifications = (prev.reportReceivedNotifications || []).map((item) => (
                messageType === 'report_received' && item.sourceId === sourceId
                    ? { ...item, isRead: true }
                    : item
            ));

            const reportResolvedNotifications = (prev.reportResolvedNotifications || []).map((item) => (
                messageType === 'report_resolved' && item.sourceId === sourceId
                    ? { ...item, isRead: true }
                    : item
            ));

            const moderationNotifications = (prev.moderationNotifications || []).map((item) => (
                messageType === 'moderation' && item.sourceId === sourceId
                    ? { ...item, isRead: true }
                    : item
            ));

            const feedbackReplyNotifications = (prev.feedbackReplyNotifications || []).map((item) => (
                messageType === 'feedback_reply' && item.sourceId === sourceId
                    ? { ...item, isRead: true }
                    : item
            ));

            const operatorDirectNotifications = (prev.operatorDirectNotifications || []).map((item) => (
                messageType === 'operator_direct' && item.sourceId === sourceId
                    ? { ...item, isRead: true }
                    : item
            ));

            return {
                ...prev,
                unreadCount: nextUnreadCount,
                announcements,
                promotions,
                promotionSubmissionNotifications,
                workSubmissionNotifications,
                favoriteGameUpdateNotifications,
                gameModerationNotifications,
                gamePublishAppeals,
                creatorEarningWithdrawalNotifications,
                reportReceivedNotifications,
                reportResolvedNotifications,
                moderationNotifications,
                feedbackReplyNotifications,
                operatorDirectNotifications,
            };
        });
    }, []);

    const applyAllReadState = useCallback((nextUnreadCount: number) => {
        setMessageCenter((prev) => {
            if (!prev) return prev;

            return {
                ...prev,
                unreadCount: nextUnreadCount,
                announcements: markCollectionAsRead(prev.announcements),
                promotions: markCollectionAsRead(prev.promotions),
                promotionSubmissionNotifications: markCollectionAsRead(prev.promotionSubmissionNotifications),
                workSubmissionNotifications: markCollectionAsRead(prev.workSubmissionNotifications || []),
                favoriteGameUpdateNotifications: markCollectionAsRead(prev.favoriteGameUpdateNotifications || []),
                gameModerationNotifications: markCollectionAsRead(prev.gameModerationNotifications || []),
                gamePublishAppeals: markCollectionAsRead(prev.gamePublishAppeals || []),
                creatorEarningWithdrawalNotifications: markCollectionAsRead(prev.creatorEarningWithdrawalNotifications || []),
                reportReceivedNotifications: markCollectionAsRead(prev.reportReceivedNotifications || []),
                reportResolvedNotifications: markCollectionAsRead(prev.reportResolvedNotifications || []),
                moderationNotifications: markCollectionAsRead(prev.moderationNotifications || []),
                feedbackReplyNotifications: markCollectionAsRead(prev.feedbackReplyNotifications || []),
                operatorDirectNotifications: markCollectionAsRead(prev.operatorDirectNotifications || []),
            };
        });
    }, []);

    const markMessageAsRead = useCallback(async (messageType: MessageType, sourceId: number, isRead: boolean) => {
        if (isRead) {
            return;
        }

        try {
            const response = await messageApi.markRead({ messageType, sourceId });
            const nextUnreadCount = response.data.data?.unreadCount ?? Math.max(0, unreadCount - 1);
            applyReadState(messageType, sourceId, nextUnreadCount);
            setUnreadCount(nextUnreadCount);
        } catch (error) {
            toast.error(getApiErrorMessage(error, t('messages.readStatusFailed')));
        }
    }, [applyReadState, setUnreadCount, unreadCount, t]);

    const handleMarkAllRead = useCallback(async () => {
        if (isMarkingAllRead || unreadCount <= 0) {
            return;
        }

        try {
            setIsMarkingAllRead(true);
            const response = await messageApi.markAllRead();
            const nextUnreadCount = response.data.data?.unreadCount ?? 0;
            applyAllReadState(nextUnreadCount);
            setUnreadCount(nextUnreadCount);
        } catch (error) {
            toast.error(getApiErrorMessage(error, t('messages.batchReadFailed')));
        } finally {
            setIsMarkingAllRead(false);
        }
    }, [applyAllReadState, isMarkingAllRead, setUnreadCount, unreadCount, t]);

    const handleOpenAnnouncement = useCallback(async (announcement: MessageAnnouncement) => {
        await markMessageAsRead('announcement', announcement.sourceId, announcement.isRead);
        setSelectedAnnouncement({ ...announcement, isRead: true });
    }, [markMessageAsRead]);

    const handleAnnouncementLinkNavigate = useCallback((path: string) => {
        setSelectedAnnouncement(null);
        navigate(path);
    }, [navigate]);

    const handleOpenPromotion = useCallback(async (promotion: MessagePromotion) => {
        await markMessageAsRead('promotion', promotion.sourceId, promotion.isRead);

        const targetLink = resolvePromotionAdLink(promotion);
        if (!targetLink) {
            navigate('/promotions');
            return;
        }

        openConfiguredLink(targetLink, {
            navigate,
            onExternalLinkCopy: requestCopy,
        });
    }, [markMessageAsRead, navigate, requestCopy]);

    const handleOpenPromotionSubmissionNotification = useCallback(async (notification: MessagePromotionSubmissionNotification) => {
        await markMessageAsRead('promotion_submission_status', notification.sourceId, notification.isRead);
        navigate(`/promotions?tab=submissions&submissionId=${notification.submissionId}`);
    }, [markMessageAsRead, navigate]);

    const handleOpenWorkSubmissionNotification = useCallback(async (notification: MessageWorkSubmissionNotification) => {
        await markMessageAsRead('work_submission_status', notification.sourceId, notification.isRead);
        if (notification.fileId) {
            navigate(`/game/${encodeURIComponent(notification.fileId)}`);
            return;
        }
        toast.error(t('messages.workSubmissionMissingGame'));
    }, [markMessageAsRead, navigate, t]);

    const handleOpenFavoriteGameUpdateNotification = useCallback(async (notification: MessageFavoriteGameUpdateNotification) => {
        await markMessageAsRead('favorite_game_updated', notification.sourceId, notification.isRead);
        setSelectedFavoriteGameUpdate({ ...notification, isRead: true });
    }, [markMessageAsRead]);

    const handleOpenGameModerationNotification = useCallback(async (notification: MessageGameModerationNotification) => {
        await markMessageAsRead('game_moderation', notification.sourceId, notification.isRead);
        navigate(notification.action === 'takedown' ? '/create/works?tab=all' : '/creator-benefits');
    }, [markMessageAsRead, navigate]);

    const handleOpenGamePublishAppeal = useCallback(async (appeal: MessageGamePublishAppeal) => {
        await markMessageAsRead('game_publish_appeal', appeal.sourceId, appeal.isRead);
        navigate(`/game-publish-appeals/${encodeURIComponent(appeal.fileId)}`);
    }, [markMessageAsRead, navigate]);

    const handleOpenCreatorEarningWithdrawal = useCallback(async (notification: MessageCreatorEarningWithdrawalNotification) => {
        await markMessageAsRead('creator_earning_withdrawal', notification.sourceId, notification.isRead);
        setSelectedCreatorEarningWithdrawal({ ...notification, isRead: true });
    }, [markMessageAsRead]);

    const resolveReportResolvedBody = useCallback((notification: MessageReportResolvedNotification) => {
        const fromApi = (notification.body || '').trim();
        if (fromApi) return fromApi;
        const status = String(notification.status || '').toLowerCase();
        if (status === 'upheld') return t('messages.reportResolvedUpheldBody');
        if (status === 'rejected') return t('messages.reportResolvedRejectedBody');
        return t('messages.reportResolvedUpheldBody');
    }, [t]);

    const handleOpenReportReceived = useCallback(async (notification: MessageReportReceivedNotification) => {
        await markMessageAsRead('report_received', notification.sourceId, notification.isRead);
        setSafetyDetail({
            title: notification.title?.trim() || t('messages.reportReceivedTitle'),
            body: notification.body || t('messages.reportReceivedBody'),
        });
    }, [markMessageAsRead, t]);

    const handleOpenReportResolved = useCallback(async (notification: MessageReportResolvedNotification) => {
        await markMessageAsRead('report_resolved', notification.sourceId, notification.isRead);
        setSafetyDetail({
            title: notification.title?.trim() || t('messages.reportResolvedTitle'),
            body: resolveReportResolvedBody(notification),
        });
    }, [markMessageAsRead, resolveReportResolvedBody, t]);

    const handleOpenFeedbackReply = useCallback(async (notification: MessageFeedbackReplyNotification) => {
        await markMessageAsRead('feedback_reply', notification.sourceId, notification.isRead);
        setSafetyDetail({
            title: notification.title?.trim() || t('messages.feedbackReplyTitle', { defaultValue: '意见反馈回复' }),
            body: notification.body
                || t('messages.feedbackReplyBody', { defaultValue: '您的反馈已收到回复。' }),
        });
    }, [markMessageAsRead, t]);

    const handleOpenOperatorDirect = useCallback(async (notification: MessageOperatorDirectNotification) => {
        await markMessageAsRead('operator_direct', notification.sourceId, notification.isRead);
        setSafetyDetail({
            title: notification.title?.trim() || t('messages.operatorDirectTitle', { defaultValue: '官方消息' }),
            body: notification.body || '',
        });
    }, [markMessageAsRead, t]);

    const handleOpenModeration = useCallback(async (notification: MessageModerationNotification) => {
        await markMessageAsRead('moderation', notification.sourceId, notification.isRead);
        // ?????????????????????????????????????
        if (isAppealResultNotification(notification)) {
            const appealId = String(notification.appealId || '').trim();
            if (appealId) {
                navigate(`/appeals/${appealId}`);
            }
            return;
        }
        if (isModerationRevokeNotice({ recordType: notification.recordType })) {
            const moderationId = String(notification.moderationId || '').trim();
            setSafetyDetail({
                title: notification.title?.trim() || t('messages.revokeNoticeTitle'),
                body: (notification.body || '').trim() || t('messages.revokeNoticeDefaultBody'),
                relatedModerationId: moderationId || null,
            });
            return;
        }
        const moderationId = String(notification.moderationId || '').trim();
        if (moderationId) {
            navigate(`/moderation/${encodeURIComponent(moderationId)}`);
        }
    }, [markMessageAsRead, navigate, t]);

    const sectionRows = useMemo(() => {
        const buckets: Record<MessageListSectionKey, RowView[]> = {
            system: [],
            activity: [],
            interaction: [],
            safety: [],
        };

        for (const item of messageFeed) {
            const section = resolveMessageListSection(item.itemType);
            const time = formatMessageListTime(item.sortTime);

            if (item.itemType === 'announcement') {
                buckets[section].push({
                    key: `announcement-${item.sourceId}`,
                    title: item.title || t('messages.announcement'),
                    preview: truncateMessagePreview(
                        toAnnouncementPlainText(item.sections[0]?.body || '') || t('messages.clickToViewAnnouncement'),
                    ),
                    time,
                    isRead: item.isRead,
                    onOpen: () => { void handleOpenAnnouncement(item); },
                });
                continue;
            }

            if (item.itemType === 'promotion') {
                buckets[section].push({
                    key: `promotion-${item.sourceId}`,
                    title: item.title || t('messages.activity'),
                    preview: truncateMessagePreview(item.summary || t('messages.clickToViewActivity')),
                    time,
                    isRead: item.isRead,
                    onOpen: () => { void handleOpenPromotion(item); },
                });
                continue;
            }

            if (item.itemType === 'favorite_game_updated') {
                buckets[section].push({
                    key: `favorite-game-updated-${item.sourceId}`,
                    title: t('messages.favoriteGameUpdatedTitle', {
                        gameTitle: item.gameTitle?.trim() || item.fileId,
                    }),
                    preview: truncateMessagePreview(getFavoriteGameUpdateListPreview(item, t)),
                    time,
                    isRead: item.isRead,
                    onOpen: () => { void handleOpenFavoriteGameUpdateNotification(item); },
                });
                continue;
            }

            if (item.itemType === 'game_moderation') {
                buckets[section].push({
                    key: `game-moderation-${item.sourceId}`,
                    title: item.action === 'restore'
                        ? t('messages.gameRestoredTitle', { gameTitle: item.gameTitle })
                        : t('messages.gameTakenDownTitle', { gameTitle: item.gameTitle }),
                    preview: truncateMessagePreview(item.reason || t('messages.gameModerationNoReason')),
                    time,
                    isRead: item.isRead,
                    onOpen: () => { void handleOpenGameModerationNotification(item); },
                });
                continue;
            }

            if (item.itemType === 'work_submission_status') {
                const gameTitle = item.gameTitle?.trim() || item.fileId;
                const remark = item.reviewRemark?.trim() || '';
                const rejectedWithRemark = item.reviewStatus === 'rejected' && Boolean(remark);
                buckets[section].push({
                    key: `work-submission-${item.sourceId}`,
                    title: getWorkSubmissionMessageTitle(item, t),
                    preview: rejectedWithRemark
                        ? t('messages.workSubmissionRejected', { gameTitle })
                        : getWorkSubmissionMessageText(item, t),
                    detail: rejectedWithRemark
                        ? `${t('messages.reviewRemark')}${remark}`
                        : undefined,
                    time: time || getWorkSubmissionStatusLabel(item.reviewStatus, t),
                    isRead: item.isRead,
                    onOpen: () => { void handleOpenWorkSubmissionNotification(item); },
                });
                continue;
            }

            if (item.itemType === 'report_received') {
                buckets[section].push({
                    key: `report-received-${item.sourceId}`,
                    title: item.title?.trim() || t('messages.reportReceivedTitle'),
                    preview: truncateMessagePreview(item.body || t('messages.reportReceivedBody')),
                    time,
                    isRead: item.isRead,
                    onOpen: () => { void handleOpenReportReceived(item); },
                });
                continue;
            }

            if (item.itemType === 'game_publish_appeal') {
                const titleKey = item.status === 'approved'
                    ? 'messages.gameAppealApprovedTitle'
                    : item.status === 'rejected'
                        ? 'messages.gameAppealRejectedTitle'
                        : 'messages.gameAppealPendingTitle';
                buckets[section].push({
                    key: `game-publish-appeal-${item.sourceId}`,
                    title: t(titleKey, { gameTitle: item.gameTitle || item.fileId }),
                    preview: truncateMessagePreview(
                        item.status === 'pending'
                            ? item.appealReason
                            : item.reviewRemark || t('messages.gameAppealViewDetails'),
                    ),
                    time,
                    isRead: item.isRead,
                    onOpen: () => { void handleOpenGamePublishAppeal(item); },
                });
                continue;
            }

            if (item.itemType === 'report_resolved') {
                const resolvedBody = (item.body || '').trim()
                    || (String(item.status || '').toLowerCase() === 'rejected'
                        ? t('messages.reportResolvedRejectedBody')
                        : t('messages.reportResolvedUpheldBody'));
                buckets[section].push({
                    key: `report-resolved-${item.sourceId}`,
                    title: item.title?.trim() || t('messages.reportResolvedTitle'),
                    preview: truncateMessagePreview(resolvedBody),
                    time,
                    isRead: item.isRead,
                    onOpen: () => { void handleOpenReportResolved(item); },
                });
                continue;
            }

            if (item.itemType === 'feedback_reply') {
                buckets[section].push({
                    key: `feedback-reply-${item.sourceId}`,
                    title: item.title?.trim()
                        || t('messages.feedbackReplyTitle', { defaultValue: '意见反馈回复' }),
                    preview: truncateMessagePreview(
                        item.body || t('messages.feedbackReplyBody', { defaultValue: '您的反馈已收到回复。' }),
                    ),
                    time,
                    isRead: item.isRead,
                    onOpen: () => { void handleOpenFeedbackReply(item); },
                });
                continue;
            }

            if (item.itemType === 'operator_direct') {
                buckets[section].push({
                    key: `operator-direct-${item.sourceId}`,
                    title: item.title?.trim()
                        || t('messages.operatorDirectTitle', { defaultValue: '官方消息' }),
                    preview: truncateMessagePreview(item.body || ''),
                    time,
                    isRead: item.isRead,
                    onOpen: () => { void handleOpenOperatorDirect(item); },
                });
                continue;
            }

            if (item.itemType === 'creator_earning_withdrawal') {
                const view = buildCreatorEarningWithdrawalMessageView(item);
                buckets[section].push({
                    key: `creator-earning-withdrawal-${item.sourceId}`,
                    title: view.title,
                    preview: truncateMessagePreview(view.preview),
                    time,
                    isRead: item.isRead,
                    onOpen: () => { void handleOpenCreatorEarningWithdrawal(item); },
                });
                continue;
            }

            if (item.itemType === 'moderation') {
                if (isAppealResultNotification(item)) {
                    const appealTime = formatMessageDateTime(item.appealedAt || item.createdAt);
                    // ??????????? body?notify_body?????????????
                    const bodyRaw = (item.body || '').trim();
                    const fields: SafetyNoticeField[] = [
                        {
                            label: t('messages.appealResultLabel'),
                            value: getAppealResultLabel(item.status, t),
                        },
                    ];
                    if (bodyRaw) {
                        fields.push({
                            label: t('messages.appealResultBodyLabel'),
                            value: truncateMessagePreview(bodyRaw),
                        });
                    }
                    fields.push({
                        label: t('messages.appealTimeLabel'),
                        value: appealTime || '?',
                    });
                    buckets[section].push({
                        key: `moderation-${item.sourceId}`,
                        variant: 'safetyNotice',
                        title: item.title?.trim() || t('messages.appealResultNoticeTitle'),
                        dateLabel: formatMessageDateYmd(item.createdAt || item.publishedAt),
                        fields,
                        actionLabel: t('messages.viewDetails'),
                        isRead: item.isRead,
                        onOpen: () => { void handleOpenModeration(item); },
                    });
                } else if (isModerationRevokeNotice({ recordType: item.recordType })) {
                    const noticeTime = formatMessageDateTime(item.createdAt || item.publishedAt);
                    const bodyRaw = (item.body || '').trim() || t('messages.revokeNoticeDefaultBody');
                    buckets[section].push({
                        key: `moderation-${item.sourceId}`,
                        variant: 'safetyNotice',
                        title: item.title?.trim() || t('messages.revokeNoticeTitle'),
                        dateLabel: formatMessageDateYmd(item.createdAt || item.publishedAt),
                        fields: [
                            {
                                label: t('messages.revokeSummaryLabel'),
                                value: truncateMessagePreview(bodyRaw) || '?',
                            },
                            {
                                label: t('messages.noticeTimeLabel'),
                                value: noticeTime || '?',
                            },
                        ],
                        actionLabel: t('messages.viewDetails'),
                        isRead: item.isRead,
                        onOpen: () => { void handleOpenModeration(item); },
                    });
                } else {
                    const publishReview = isPublishReviewModeration({
                        recordType: item.recordType,
                    });
                    const actionTime = formatMessageDateTime(
                        publishReview
                            ? (item.createdAt || item.startsAt)
                            : (item.startsAt || item.createdAt),
                    );
                    const endTime = publishReview ? '' : formatMessageDateTime(item.endsAt);
                    const reasonRaw = (item.reason || '').trim();
                    const bodyRaw = (item.body || '').trim();
                    const reasonText = reasonRaw
                        || (publishReview ? truncateMessagePreview(bodyRaw) : '')
                        || '?';
                    const fields: SafetyNoticeField[] = [
                        {
                            label: publishReview
                                ? t('messages.publishReviewSummaryLabel')
                                : t('messages.violationReasonLabel'),
                            value: reasonText,
                        },
                        {
                            label: publishReview
                                ? t('messages.noticeTimeLabel')
                                : t('messages.actionTimeLabel'),
                            value: actionTime || '?',
                        },
                    ];
                    if (endTime) {
                        fields.push({
                            label: t('messages.endTimeLabel'),
                            value: endTime,
                        });
                    }
                    buckets[section].push({
                        key: `moderation-${item.sourceId}`,
                        variant: 'safetyNotice',
                        title: publishReview
                            ? t('messages.publishReviewNoticeTitle')
                            : t('messages.violationNoticeTitle'),
                        dateLabel: formatMessageDateYmd(item.createdAt || item.publishedAt || item.startsAt),
                        fields,
                        actionLabel: t('messages.viewDetails'),
                        isRead: item.isRead,
                        onOpen: () => { void handleOpenModeration(item); },
                    });
                }
                continue;
            }

            {
                const remark = item.reviewRemark?.trim() || '';
                const rejectedWithRemark = item.reviewStatus === 'rejected' && Boolean(remark);
                buckets[section].push({
                    key: `promotion-submission-${item.sourceId}`,
                    title: getSubmissionMessageTitle(item, t),
                    preview: rejectedWithRemark
                        ? t('messages.submissionRejected')
                        : getSubmissionMessageText(item, t),
                    detail: rejectedWithRemark
                        ? `${t('messages.reviewRemark')}${remark}`
                        : undefined,
                    time: time || getSubmissionStatusLabel(item.reviewStatus, t),
                    isRead: item.isRead,
                    onOpen: () => { void handleOpenPromotionSubmissionNotification(item); },
                });
            }
        }

        return buckets;
    }, [
        handleOpenAnnouncement,
        handleOpenFavoriteGameUpdateNotification,
        handleOpenGameModerationNotification,
        handleOpenGamePublishAppeal,
        handleOpenCreatorEarningWithdrawal,
        handleOpenModeration,
        handleOpenPromotion,
        handleOpenPromotionSubmissionNotification,
        handleOpenWorkSubmissionNotification,
        handleOpenReportReceived,
        handleOpenReportResolved,
        handleOpenFeedbackReply,
        handleOpenOperatorDirect,
        messageFeed,
        t,
    ]);

    const sections: Array<{ key: MessageListSectionKey; title: string; rows: RowView[] }> = [
        { key: 'system', title: t('messages.sectionSystem'), rows: sectionRows.system },
        { key: 'activity', title: t('messages.sectionActivity'), rows: sectionRows.activity },
        { key: 'interaction', title: t('messages.sectionInteraction'), rows: sectionRows.interaction },
        { key: 'safety', title: t('messages.sectionSafety'), rows: sectionRows.safety },
    ];

    const hasAnyRow = sections.some((section) => section.rows.length > 0);

    const renderDefaultRow = (row: RowView) => (
        <button
            type="button"
            className={styles.messageRow}
            onClick={row.onOpen}
        >
            <div className={styles.avatarWrap}>
                <div className={styles.avatarFrame}>
                    <img className={styles.avatarImage} src={MESSAGE_AVATAR} alt="" />
                </div>
                {!row.isRead ? <span className={styles.unreadDot} aria-hidden="true" /> : null}
            </div>
            <div className={styles.rowBody}>
                <div className={styles.rowTop}>
                    <h3 className={styles.rowTitle}>{row.title}</h3>
                    {row.time ? <span className={styles.rowTime}>{row.time}</span> : null}
                </div>
                {row.preview ? <p className={styles.rowPreview}>{row.preview}</p> : null}
                {row.detail ? <p className={styles.rowDetail}>{row.detail}</p> : null}
            </div>
        </button>
    );

    const renderSafetyNotice = (row: RowView) => (
        <button
            key={row.key}
            type="button"
            className={styles.safetyNoticeCard}
            onClick={row.onOpen}
        >
            {!row.isRead ? <span className={styles.safetyUnreadDot} aria-hidden="true" /> : null}
            <div className={styles.safetyNoticeHead}>
                <h3 className={styles.safetyNoticeTitle}>{row.title}</h3>
                {row.dateLabel ? <p className={styles.safetyNoticeDate}>{row.dateLabel}</p> : null}
            </div>
            {row.fields?.length ? (
                <dl className={styles.safetyNoticeFields}>
                    {row.fields.map((field) => (
                        <div key={`${row.key}-${field.label}`} className={styles.safetyNoticeField}>
                            <dt className={styles.safetyNoticeLabel}>{field.label}</dt>
                            <dd className={styles.safetyNoticeValue}>{field.value}</dd>
                        </div>
                    ))}
                </dl>
            ) : null}
            <div className={styles.safetyNoticeFoot}>
                <span className={styles.safetyNoticeAction}>{row.actionLabel || t('messages.viewDetails')}</span>
                <span className={styles.safetyNoticeChevron} aria-hidden="true">
                    <svg viewBox="0 0 24 24">
                        <path d="M9 6L15 12L9 18" />
                    </svg>
                </span>
            </div>
        </button>
    );

    const renderRow = (row: RowView) => (
        row.variant === 'safetyNotice'
            ? renderSafetyNotice(row)
            : (
                <React.Fragment key={row.key}>
                    {renderDefaultRow(row)}
                </React.Fragment>
            )
    );

    return (
        <div className={styles.pageRoot}>
                <div className={styles.desktopChrome}><Navbar /></div>

            <div className={styles.pageBody}>
                <header className={styles.pageHeader}>
                    <button
                        type="button"
                        className={styles.backButton}
                        onClick={() => navigate('/home')}
                        aria-label={t('messages.backToHome')}
                        title={t('messages.backToHome')}
                    >
                        <svg viewBox="0 0 24 24" aria-hidden="true">
                            <path d="M15 6L9 12L15 18" />
                        </svg>
                    </button>
                    <h1 className={styles.pageTitle}>{t('messages.listTitle')}</h1>
                    <button
                        type="button"
                        className={styles.markAllButton}
                        onClick={() => void handleMarkAllRead()}
                        disabled={isMarkingAllRead || unreadCount <= 0}
                        aria-label={t('messages.markAllRead')}
                    >
                        <img src={ICON_MARK_ALL_READ} alt="" className={styles.markAllIcon} />
                        {isMarkingAllRead ? t('messages.processing') : t('messages.markAllRead')}
                    </button>
                </header>

                {isLoading ? <div className={styles.emptyState}>{t('messages.loadingMessages')}</div> : null}
                {!isLoading && !hasAnyRow ? <div className={styles.emptyState}>{t('messages.noMessages')}</div> : null}

                {!isLoading && sections.map((section) => (
                    section.rows.length === 0 ? null : (
                        <section key={section.key} className={styles.sectionBlock}>
                            <h2 className={styles.sectionTitle}>{section.title}</h2>
                            {section.key === 'safety' ? (
                                <div className={styles.sectionList}>
                                    {section.rows.map((row) => (
                                        row.variant === 'safetyNotice'
                                            ? renderSafetyNotice(row)
                                            : (
                                                <div key={row.key} className={styles.messageRowCard}>
                                                    {renderDefaultRow(row)}
                                                </div>
                                            )
                                    ))}
                                </div>
                            ) : (
                                <div className={styles.sectionCard}>
                                    {section.rows.map(renderRow)}
                                </div>
                            )}
                        </section>
                    )
                ))}
            </div>

            <AnnouncementModal
                announcement={selectedAnnouncement}
                isOpen={Boolean(selectedAnnouncement)}
                onClose={() => setSelectedAnnouncement(null)}
                onNavigateLink={handleAnnouncementLinkNavigate}
                badgeText={t('messages.announcement')}
            />
            <FavoriteGameUpdateModal
                notification={selectedFavoriteGameUpdate}
                isOpen={Boolean(selectedFavoriteGameUpdate)}
                onClose={() => setSelectedFavoriteGameUpdate(null)}
                badgeText={t('messages.favoriteGameUpdate')}
            />
            <Modal
                open={Boolean(selectedCreatorEarningWithdrawal)}
                title={selectedCreatorEarningWithdrawal
                    ? buildCreatorEarningWithdrawalMessageView(selectedCreatorEarningWithdrawal).title
                    : ''}
                okText="我知道了"
                cancelButtonProps={{ style: { display: 'none' } }}
                onOk={() => setSelectedCreatorEarningWithdrawal(null)}
                onCancel={() => setSelectedCreatorEarningWithdrawal(null)}
            >
                <p>
                    {selectedCreatorEarningWithdrawal
                        ? buildCreatorEarningWithdrawalMessageView(selectedCreatorEarningWithdrawal).detail
                        : ''}
                </p>
            </Modal>
            <ConfirmModal
                isOpen={Boolean(safetyDetail)}
                variant="alert"
                tone="glass"
                title={safetyDetail?.title || t('messages.sectionSafety')}
                message={(
                    <span>
                        {safetyDetail?.body}
                        {safetyDetail?.relatedGameId ? (
                            <>
                                <br />
                                <br />
                                <button
                                    type="button"
                                    className={styles.safetyAction}
                                    onClick={() => {
                                        const gameId = safetyDetail.relatedGameId;
                                        setSafetyDetail(null);
                                        // ???????????????????????????
                                        if (gameId) {
                                            navigate(`/createGame?mode=stats&gameId=${encodeURIComponent(gameId)}`);
                                        }
                                    }}
                                >
                                    {t('messages.viewReportedGame')}
                                </button>
                            </>
                        ) : null}
                        {safetyDetail?.relatedModerationId ? (
                            <>
                                <br />
                                <br />
                                <button
                                    type="button"
                                    className={styles.safetyAction}
                                    onClick={() => {
                                        const moderationId = safetyDetail.relatedModerationId;
                                        setSafetyDetail(null);
                                        if (moderationId) {
                                            navigate(`/moderation/${encodeURIComponent(moderationId)}`);
                                        }
                                    }}
                                >
                                    {t('messages.viewRevokedModeration')}
                                </button>
                            </>
                        ) : null}
                    </span>
                )}
                confirmButtonText={t('common.confirm')}
                onConfirm={() => setSafetyDetail(null)}
                onCancel={() => setSafetyDetail(null)}
            />
            <div className={styles.desktopChrome}><MobileBottomNav /></div>
            {externalLinkCopyModal}
        </div>
    );
};

export default Messages;
