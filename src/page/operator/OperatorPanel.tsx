import React, { useCallback, useEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import AdminShell from '../../components/admin-shell/AdminShell';
import AdminSectionTabs from '../../components/admin-shell/AdminSectionTabs';
import PromotionAdminManager from '../../components/PromotionAdminManager';
import CreatorIncentiveAdminManager from '../../components/CreatorIncentiveAdminManager';
import CreatorBenefitsAdminManager from '../../components/CreatorBenefitsAdminManager';
import ActivityAdminManager from '../../components/Admin/activity';
import DailyTasksAdminManager from '../../components/DailyTasksAdminManager';
import MetricTitleTip from '../../components/stats/MetricTitleTip';
import metricStyles from '../../components/Admin/MetricSummary.module.css';
import ListPaginationBar, { buildListPagination, type ListPaginationState } from '../../components/ListPaginationBar';
import operatorStatsApi, {
  type RecruitmentOverview,
  type RecruitmentUserItem,
} from '../../api/stats/operatorStatsApi';
import promotionApi from '../../api/promotion/promotionApi';
import OperatorReports from './OperatorReports';
import OperatorSiteStats from './OperatorSiteStats';
import WithdrawAdminManager from '../../components/WithdrawAdminManager';
import { useAuthStore } from '../../store/useAuthStore';
import { isAdminRole } from '../../utils/userRoles';
import AdminPublicAvatarManager from '../../components/Admin/AdminPublicAvatarManager';
import AdminLocationLibraryManager from '../../components/Admin/AdminLocationLibraryManager';
import AdminLocationAssetLibraryManager from '../../components/Admin/AdminLocationAssetLibraryManager';
import AdminWritingStylePresets from '../../components/Admin/AdminWritingStylePresets';
import AdminArtStyleManager from '../../components/Admin/AdminArtStyleManager';
import AdminAudioLibraryManager from '../../components/Admin/AdminAudioLibraryManager';
import AdminPlayModManager from '../../components/Admin/AdminPlayModManager';
import ContentReportAdminManager from '../../components/Admin/ContentReportAdminManager';
import ContentAppealAdminManager from '../../components/Admin/ContentAppealAdminManager';
import PublishReviewAdminManager from '../../components/Admin/PublishReviewAdminManager';
import CommentAdminManager from '../../components/Admin/CommentAdminManager';
import SiteFeedbackAdminManager from '../../components/Admin/SiteFeedbackAdminManager';
import OperatorDirectMessageAdminManager from '../../components/Admin/OperatorDirectMessageAdminManager';
import MessageAnnouncementsHubPanel from '../../components/Admin/MessageAnnouncementsHubPanel';
import BusinessCoopAdminManager from '../../components/Admin/BusinessCoopAdminManager';
import GameIssueAdminManager from '../../components/Admin/GameIssueAdminManager';
import adminStyles from '../AdminPanel.module.css';
import styles from './OperatorPanel.module.css';
import gamePublishAppealsApi from '../../api/gamePublishAppeals/gamePublishAppealsApi';
import AiModelCenter from '../../components/AiModelCenter';
import PlatformBenefitsManager from '../../components/PlatformBenefitsManager';

type OperatorTab =
  | 'stats'
  | 'reports'
  | 'promotions'
  | 'activities'
  | 'recruitment'
  | 'specialAuthors'
  | 'platformWorks'
  | 'promoters'
  | 'dailyTasks'
  | 'withdraw'
  | 'avatars'
  | 'locations'
  | 'locationAssets'
  | 'audioLibrary'
  | 'writingStylePresets'
  | 'artStyles'
  | 'components'
  | 'aiModelCenter'
  | 'platformBenefits'
  | 'contentReports'
  | 'appeals'
  | 'publishQueue'
  | 'comments'
  | 'messages'
  | 'businessCoop'
  | 'gameIssues';

const emptyPagination: ListPaginationState = {
  page: 1,
  pageSize: 20,
  total: 0,
  totalPages: 1,
};

const resolveOperatorTab = (pathname: string): OperatorTab => {
  if (pathname.startsWith('/operator/reports')) return 'reports';
  if (pathname.startsWith('/operator/promotion')) return 'promotions';
  if (pathname.startsWith('/operator/activities')) return 'activities';
  if (pathname.startsWith('/operator/recruitment')) return 'recruitment';
  if (pathname.startsWith('/operator/special-authors')) return 'specialAuthors';
  if (pathname.startsWith('/operator/platform-works')) return 'platformWorks';
  if (pathname.startsWith('/operator/promoters')) return 'promoters';
  if (pathname.startsWith('/operator/daily-tasks')) return 'dailyTasks';
  if (pathname.startsWith('/operator/withdraw')) return 'withdraw';
  if (pathname.startsWith('/operator/avatars')) return 'avatars';
  if (pathname.startsWith('/operator/location-assets')) return 'locationAssets';
  if (pathname.startsWith('/operator/audio-library')) return 'audioLibrary';
  if (pathname.startsWith('/operator/writing-style-presets')) return 'writingStylePresets';
  if (pathname.startsWith('/operator/art-styles')) return 'writingStylePresets';
  if (pathname.startsWith('/operator/locations')) return 'locations';
  if (pathname.startsWith('/operator/components') || pathname.startsWith('/operator/play-mods')) return 'components';
  if (pathname.startsWith('/operator/ai-model-center')) return 'aiModelCenter';
  if (pathname.startsWith('/operator/platform-benefits')) return 'platformBenefits';
  if (pathname.startsWith('/operator/content-reports')) return 'contentReports';
  if (pathname.startsWith('/operator/appeals')) return 'appeals';
  if (pathname.startsWith('/operator/publish-queue')) return 'publishQueue';
  if (pathname.startsWith('/operator/comments')) return 'comments';
  if (pathname.startsWith('/operator/messages') || pathname.startsWith('/operator/feedback')) return 'messages';
  if (pathname.startsWith('/operator/business-coop')) return 'businessCoop';
  if (pathname.startsWith('/operator/game-issues')) return 'gameIssues';
  return 'stats';
};

const resolveMessagesView = (pathname: string): 'announcements' | 'feedback' | 'direct' => {
  if (pathname.includes('/messages/announcements')) return 'announcements';
  if (pathname.includes('/messages/direct') || pathname.endsWith('/direct')) return 'direct';
  return 'feedback';
};

const OperatorPanel: React.FC = () => {
  const { t } = useTranslation();
  const location = useLocation();
  const activeTab = resolveOperatorTab(location.pathname);
  const messagesView = resolveMessagesView(location.pathname);
  const isAdmin = isAdminRole(useAuthStore((state) => state.user?.user?.role));

  const [recruitmentOverview, setRecruitmentOverview] = useState<RecruitmentOverview | null>(null);
  const [recruitmentUsers, setRecruitmentUsers] = useState<RecruitmentUserItem[]>([]);
  const [recruitmentPage, setRecruitmentPage] = useState(1);
  const [recruitmentPageSize, setRecruitmentPageSize] = useState(20);
  const [recruitmentPagination, setRecruitmentPagination] = useState<ListPaginationState>(emptyPagination);
  const [isLoading, setIsLoading] = useState(false);
  const [appealPendingCount, setAppealPendingCount] = useState(0);
  const [promotionPendingReviewCount, setPromotionPendingReviewCount] = useState(0);

  const loadRecruitmentUsers = useCallback(async () => {
    const offset = (recruitmentPage - 1) * recruitmentPageSize;
    const usersResp = await operatorStatsApi.getRecruitmentUsers({ limit: recruitmentPageSize, offset });
    if (usersResp.data.success && usersResp.data.data) {
      const payload = usersResp.data.data;
      setRecruitmentUsers(payload.users || []);
      setRecruitmentPagination(buildListPagination(recruitmentPage, recruitmentPageSize, payload.total ?? 0));
    }
  }, [recruitmentPage, recruitmentPageSize]);

  useEffect(() => {
    if (activeTab !== 'recruitment') return;
    const loadOverview = async () => {
      try {
        const overviewResp = await operatorStatsApi.getRecruitmentOverview();
        if (overviewResp.data.success) setRecruitmentOverview(overviewResp.data.data);
      } catch (error) {
        console.error('[OperatorPanel] recruitment overview load failed', error);
      }
    };
    void loadOverview();
  }, [activeTab]);

  useEffect(() => {
    if (activeTab !== 'recruitment') return;
    const load = async () => {
      setIsLoading(true);
      try {
        await loadRecruitmentUsers();
      } catch (error) {
        console.error('[OperatorPanel] recruitment users load failed', error);
      } finally {
        setIsLoading(false);
      }
    };
    void load();
  }, [activeTab, loadRecruitmentUsers]);

  useEffect(() => {
    if (!isAdmin) return;
    let cancelled = false;
    const loadAppealPendingCount = async () => {
      try {
        const response = await gamePublishAppealsApi.getPendingCount();
        if (!cancelled) setAppealPendingCount(Number(response.data.data?.pendingCount || 0));
      } catch {
        // 待处理角标失败不阻断运营中心其他功能。
      }
    };
    void loadAppealPendingCount();
    return () => {
      cancelled = true;
    };
  }, [activeTab, isAdmin]);

  const refreshPromotionPendingReviewCount = useCallback(async () => {
    try {
      const response = await promotionApi.adminSubmissions({ reviewStatus: 'pending_review', page: 1 });
      setPromotionPendingReviewCount(Number(response.data.data?.pagination?.total || 0));
    } catch {
      // 待处理角标失败不阻断运营中心其他功能。
    }
  }, []);

  useEffect(() => {
    void refreshPromotionPendingReviewCount();
  }, [refreshPromotionPendingReviewCount]);

  const handleRecruitmentPageSizeChange = (nextPageSize: number) => {
    setRecruitmentPageSize(nextPageSize);
    setRecruitmentPage(1);
  };

  const renderRecruitment = () => (
    <>
      <div className={`${metricStyles.grid} ${metricStyles.gridThree}`}>
        <div className={metricStyles.card}>
          <MetricTitleTip
            className={metricStyles.title}
            title={t('operator.recruitment.totalInvites')}
            tip={t('operator.recruitment.totalInvitesTip')}
          />
          <div className={metricStyles.value}>{recruitmentOverview?.totalInvites ?? 0}</div>
        </div>
        <div className={metricStyles.card}>
          <MetricTitleTip
            className={metricStyles.title}
            title={t('operator.recruitment.submissions')}
            tip={t('operator.recruitment.submissionsTip')}
          />
          <div className={metricStyles.value}>{recruitmentOverview?.promotionSubmissions ?? 0}</div>
        </div>
        <div className={metricStyles.card}>
          <MetricTitleTip
            className={metricStyles.title}
            title={t('operator.recruitment.activeEntryUsers')}
            tip={t('operator.recruitment.activeEntryUsersTip')}
          />
          <div className={metricStyles.value}>{recruitmentOverview?.activeEntryUsers ?? 0}</div>
        </div>
      </div>
      <section className={styles.panelSection}>
        <h2 className={metricStyles.sectionTitle}>{t('operator.recruitment.usersTitle')}</h2>
        <div className={styles.tableWrap}>
          <table className={styles.table}>
            <thead>
              <tr>
                <th>{t('operator.recruitment.nickname')}</th>
                <th>{t('operator.recruitment.phone')}</th>
                <th>{t('operator.recruitment.inviteCount')}</th>
              </tr>
            </thead>
            <tbody>
              {recruitmentUsers.map((item) => (
                <tr key={item.userId}>
                  <td>{item.nickname}</td>
                  <td>{item.maskedPhone}</td>
                  <td>{item.inviteCount}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {recruitmentUsers.length === 0 ? <div className={styles.emptyState}>{t('operator.recruitment.noUsers')}</div> : null}
        </div>
        <ListPaginationBar
          pagination={recruitmentPagination}
          onPageChange={setRecruitmentPage}
          onPageSizeChange={handleRecruitmentPageSizeChange}
          disabled={isLoading}
          i18nPrefix="operator.pagination"
        />
      </section>
    </>
  );

  const renderDailyTasks = () => <DailyTasksAdminManager />;

  return (
    <AdminShell mode="operator" activeKey={activeTab} badges={{ platformWorks: appealPendingCount, promotions: promotionPendingReviewCount }}>
    <div className={adminStyles.pageRoot}>
      <div className={adminStyles.pageBody}>
        <div className={adminStyles.workspace}>
          <section className={adminStyles.contentArea}>
            <AdminSectionTabs badges={{ promotions: promotionPendingReviewCount, platformWorks: appealPendingCount }} />
            {isLoading ? <div className={styles.emptyState}>{t('creatorStats.loading')}</div> : null}
            {activeTab === 'stats' ? <OperatorSiteStats /> : null}
            {!isLoading && activeTab === 'reports' ? <OperatorReports /> : null}
            {activeTab === 'withdraw' ? <WithdrawAdminManager /> : null}
            {activeTab === 'avatars' ? <AdminPublicAvatarManager /> : null}
            {activeTab === 'locations' ? (
              <>
                <AdminLocationLibraryManager />
                <AdminLocationAssetLibraryManager />
              </>
            ) : null}
            {activeTab === 'audioLibrary' ? <AdminAudioLibraryManager /> : null}
            {activeTab === 'writingStylePresets' ? (
              <>
                <AdminWritingStylePresets />
                <AdminArtStyleManager />
              </>
            ) : null}
            {activeTab === 'components' ? <AdminPlayModManager /> : null}
            {!isLoading && activeTab === 'promotions' ? (
              <PromotionAdminManager onRefreshCounts={refreshPromotionPendingReviewCount} />
            ) : null}
            {activeTab === 'activities' ? (
              <ActivityAdminManager basePath="/operator/activities" />
            ) : null}
            {!isLoading && activeTab === 'recruitment' ? renderRecruitment() : null}
            {activeTab === 'specialAuthors' ? <CreatorBenefitsAdminManager key="special-authors" view="benefits" /> : null}
            {activeTab === 'platformWorks' ? (
              <CreatorBenefitsAdminManager
                key="platform-works"
                view="games"
                onAppealPendingCountChange={setAppealPendingCount}
              />
            ) : null}
            {activeTab === 'promoters' ? <CreatorIncentiveAdminManager /> : null}
            {activeTab === 'dailyTasks' ? renderDailyTasks() : null}
            {activeTab === 'aiModelCenter' ? <AiModelCenter isAdmin={false} /> : null}
            {activeTab === 'platformBenefits' ? <PlatformBenefitsManager /> : null}
            {activeTab === 'contentReports' ? <ContentReportAdminManager /> : null}
            {activeTab === 'appeals' ? <ContentAppealAdminManager /> : null}
            {activeTab === 'publishQueue' ? <PublishReviewAdminManager /> : null}
            {activeTab === 'comments' ? <CommentAdminManager /> : null}
            {activeTab === 'messages' && messagesView === 'announcements' ? <MessageAnnouncementsHubPanel /> : null}
            {activeTab === 'messages' && messagesView === 'feedback' ? (
              <>
                <SiteFeedbackAdminManager />
                <GameIssueAdminManager />
              </>
            ) : null}
            {activeTab === 'messages' && messagesView === 'direct' ? <OperatorDirectMessageAdminManager /> : null}
            {activeTab === 'businessCoop' ? <BusinessCoopAdminManager /> : null}
            {activeTab === 'gameIssues' ? <GameIssueAdminManager /> : null}
          </section>
        </div>
      </div>
    </div>
    </AdminShell>
  );
};

export default OperatorPanel;
