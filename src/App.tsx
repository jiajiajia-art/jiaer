import './App.css'
import { BrowserRouter, Routes, Route, Navigate, useParams } from 'react-router-dom';
import { Toaster } from 'react-hot-toast';
import './styles/funloomToast.css';
import { ProtectedRoute } from './components/ProtectedRoute';
import UploadProgressModal from './components/GameSettingEditor/DocumentUpload/UploadProgressModal';
import ScrollToTop from './components/ScrollToTop';
import ProfilePreferenceGate from './components/ProfilePreferenceGate';
import RouteReporter from './components/RouteReporter';
import { usePlatformDurationTracking } from './hooks/usePlatformDurationTracking';
import { AdminRoute } from './components/AdminRoute';
import { CreatorRoute } from './components/CreatorRoute';
import { OperatorRoute } from './components/OperatorRoute';
import RomanceRoute from './page/RomanceRoute';
import { useEffect, lazy, Suspense, type ReactNode } from 'react';
import { useAuthStore } from './store/useAuthStore';
import { useGeoRegionStore } from './store/useGeoRegionStore';
import { getAppBasePath } from './lib/appBasePath';

/**
 * 功能注释：路由页按需拆包，避免首页首屏拖入 Galgame/Admin/编辑器等重模块。
 * 仅壳层（路由守卫、Toast、全局弹层）与 Romance 薄入口保持同步导入。
 */
const Home = lazy(() => import('./page/Home'));
const Create = lazy(() => import('./page/Create'));
const CreateType = lazy(() => import('./page/CreateType'));
const CreatePlatformApp = lazy(() => import('./page/CreatePlatformApp'));
const MyPlayMods = lazy(() => import('./page/MyPlayMods'));
const CreateWorks = lazy(() => import('./page/CreateWorks'));
const WithdrawRecords = lazy(() => import('./page/WithdrawRecords'));
const CreatorIncentive = lazy(() => import('./page/CreatorIncentive'));
const CreatorBenefits = lazy(() => import('./page/CreatorBenefits'));
const GamePublishAppeal = lazy(() => import('./page/GamePublishAppeal'));
const WareHouse = lazy(() => import('./page/WareHouse'));
const WarehouseHub = lazy(() => import('./page/warehouse/WarehouseHub'));
const WarehousePersonaCards = lazy(() => import('./page/warehouse/WarehousePersonaCards'));
const WarehouseCharacterCards = lazy(() => import('./page/warehouse/WarehouseCharacterCards'));
const WarehousePublicCards = lazy(() => import('./page/warehouse/WarehousePublicCards'));
const WarehousePlayHistory = lazy(() => import('./page/warehouse/WarehousePlayHistory'));
const WarehouseResourceLibrary = lazy(() => import('./page/warehouse/WarehouseResourceLibrary'));
const WarehouseAvatarLibrary = lazy(() => import('./page/warehouse/WarehouseAvatarLibrary'));
const AccountHomepage = lazy(() => import('./page/account/AccountHomepage'));
const AccountSocialList = lazy(() => import('./page/account/AccountSocialList'));
const AccountSettings = lazy(() => import('./page/account/AccountSettings'));
const PrivacySettings = lazy(() => import('./page/account/PrivacySettings'));
const PrivacyFindMe = lazy(() => import('./page/account/PrivacyStubList').then((m) => ({ default: m.PrivacyFindMe })));
const PrivacyMuted = lazy(() => import('./page/account/PrivacyStubList').then((m) => ({ default: m.PrivacyMuted })));
const CreateGame = lazy(() => import('./page/CreateGame'));
const Library = lazy(() => import('./page/Library'));
const Galgame = lazy(() => import('./page/Galgame'));
const GameSettingsEditor = lazy(() => import('./page/GameSettingsEditor'));
const GalgameMap = lazy(() => import('./page/GalgameMap'));
const StGameCreate = lazy(() => import('./page/StGameCreate'));
const StGame = lazy(() => import('./page/StGame'));
const CustomIF = lazy(() => import('./page/CustomIF'));
const CustomIFCreate = lazy(() => import('./page/CustomIFCreate'));
const InteractiveVideo = lazy(() => import('./page/InteractiveVideo'));
const InteractiveVideoEdit = lazy(() => import('./page/InteractiveVideoEdit'));
const InteractiveVideoPurchased = lazy(() => import('./page/InteractiveVideoPurchased'));
const GameDetail = lazy(() => import('./page/GameDetail'));
const NovelReader = lazy(() => import('./page/NovelReader'));
const Favorites = lazy(() => import('./page/Favorites'));
const Analytics = lazy(() => import('./page/Analytics'));
const AdminPanel = lazy(() => import('./page/AdminPanel'));
const CommentAdminPage = lazy(() => import('./page/CommentAdminPage'));
const Appeals = lazy(() => import('./page/Appeals'));
const AppealResult = lazy(() => import('./page/AppealResult'));
const AppealSubmit = lazy(() => import('./page/AppealSubmit'));
const ModerationAudit = lazy(() => import('./page/ModerationAudit'));
const OperatorWorkStats = lazy(() => import('./page/operator/OperatorWorkStats'));
const CreatorWorkStats = lazy(() => import('./page/creator/CreatorWorkStats'));
const OperatorPanel = lazy(() => import('./page/operator/OperatorPanel'));
const Categories = lazy(() => import('./page/Categories'));
const Rankings = lazy(() => import('./page/Rankings'));
const SearchPage = lazy(() => import('./page/Search'));
const PromotionCenter = lazy(() => import('./page/PromotionCenter'));
const Activities = lazy(() => import('./page/Activities'));
const Messages = lazy(() => import('./page/Messages'));
const AssetDetails = lazy(() => import('./page/AssetDetails'));
const PointsDetails = lazy(() => import('./page/PointsDetails'));
const EarnPoints = lazy(() => import('./page/EarnPoints'));
const Document = lazy(() => import('./page/Document'));
const DeveloperExternalGames = lazy(() => import('./page/external/DeveloperExternalGames'));
const ExternalAppConfigPage = lazy(() => import('./page/external/ExternalAppConfigPage'));
const ExternalAppDataPage = lazy(() => import('./page/external/ExternalAppDataPage'));
const HostedGames = lazy(() => import('./page/HostedGames'));
const DeveloperOrdinaryGames = lazy(() => import('./page/DeveloperOrdinaryGames'));
const DeveloperHostedGames = lazy(() => import('./page/DeveloperHostedGames'));
const HostedGameSettingsPage = lazy(() => import('./page/hosted/HostedGameSettingsPage'));
const DeveloperCliAuthorize = lazy(() => import('./page/external/DeveloperCliAuthorize'));
const ExternalOAuthAuthorize = lazy(() => import('./page/external/ExternalOAuthAuthorize'));
const ExternalRecharge = lazy(() => import('./page/external/ExternalRecharge'));
const LegalDocument = lazy(() => import('./page/LegalDocument'));
const FunloomLotteryPage = lazy(() => import('./activities/funloom-lottery-20260731'));

const routeFallbackStyle = {
  padding: '2rem',
  textAlign: 'center' as const,
  color: 'var(--color-text)',
};

/** 功能注释：统一懒路由落点，避免每个 Route 各写一份 Suspense */
function RouteSuspense({ children }: { children: ReactNode }) {
  return (
    <Suspense fallback={<div style={routeFallbackStyle}>加载中…</div>}>
      {children}
    </Suspense>
  );
}

const LegacyPromotionRedirect = () => {
  const { promotionView } = useParams<{ promotionView?: string }>();
  const allowedViews = ['create', 'list', 'ticker', 'reviews'];
  const targetView = allowedViews.includes(promotionView || '') ? promotionView : 'list';
  return <Navigate to={`/operator/promotion/${targetView}`} replace />;
};

function App() {
  usePlatformDurationTracking();
  const initializeAuth = useAuthStore((state) => state.initialize);
  const hydrateFromIp = useGeoRegionStore((state) => state.hydrateFromIp);
  // 功能注释：与 Vite base / VITE_BASE 对齐，避免 /funloom-test 下 Router 不渲染
  const routerBasename = getAppBasePath();

  useEffect(() => {
    void initializeAuth();
  }, [initializeAuth]);

  // 功能注释：进站按 IP 决定支付区域；语言只在用户还没亲手选过时跟随 IP
  useEffect(() => {
    void hydrateFromIp();
  }, [hydrateFromIp]);

  return (
    <BrowserRouter basename={routerBasename}>
      <RouteReporter />
      <Toaster
        position="top-center"
        gutter={12}
        containerStyle={{
          top: 24,
          // 功能注释：须高于上传进度遮罩（9999），成功提示才能盖在弹窗之上
          zIndex: 11000,
        }}
        toastOptions={{
          className: 'funloom-toast',
          duration: 3200,
          success: {
            duration: 2600,
            className: 'funloom-toast funloom-toast-success',
            iconTheme: {
              primary: 'var(--color-success)',
              secondary: 'var(--color-on-primary)',
            },
          },
          error: {
            duration: 6500,
            className: 'funloom-toast funloom-toast-error',
            iconTheme: {
              primary: 'var(--color-primary-light)',
              secondary: 'var(--color-on-primary)',
            },
          },
          blank: {
            className: 'funloom-toast funloom-toast-blank',
          },
          loading: {
            className: 'funloom-toast funloom-toast-loading',
            iconTheme: {
              primary: 'var(--color-highlight)',
              secondary: 'var(--color-on-primary)',
            },
          },
          style: {
            boxShadow: 'none',
            background: 'transparent',
            color: 'inherit',
            padding: 0,
          },
        }}
      />
      <RouteSuspense>
        <Routes>
          <Route path="/" element={<Navigate to="/home" replace />} />
          <Route path="/home" element={<Home />} />
          <Route path="/search" element={<SearchPage />} />
          <Route path="/categories" element={<Categories />} />
          <Route path="/rank" element={<Rankings />} />
          <Route path="/library" element={<Library />} />
          <Route path="/specials" element={<Library variant="special" />} />
          <Route path="/game/:fileId" element={<GameDetail />} />
          <Route path="/novel/:fileId/read" element={<NovelReader />} />
          <Route path="/replay/:replayId" element={<Galgame />} />
          <Route path="/document" element={<Document />} />
          <Route path="/developer/cli/authorize" element={<DeveloperCliAuthorize />} />
          <Route path="/external/oauth/authorize" element={<ExternalOAuthAuthorize />} />
          <Route path="/external/recharge" element={<ExternalRecharge />} />
          <Route path="/legal/user-agreement" element={<LegalDocument document="user-agreement" />} />
          <Route path="/legal/privacy-policy" element={<LegalDocument document="privacy-policy" />} />
          <Route path="/legal/creator-agreement" element={<LegalDocument document="creator-agreement" />} />
          <Route path="/legal/work-review-standards" element={<LegalDocument document="work-review-standards" />} />
          {/* Funloom 限定抽奖：独立活动链接；懒加载避免拖大主包 */}
          <Route path="/activity/funloom-lottery-20260731" element={<FunloomLotteryPage />} />
          {/* Romance 子应用：同构建同端口，访问 /funloom/romance/；薄入口同步，内部再异步拆包 */}
          <Route path="/romance/*" element={<RomanceRoute />} />
          <Route element={<ProtectedRoute />}>
            <Route path="/bookshelf" element={<CreateWorks />} />
            <Route path="/analytics" element={<Analytics />} />
            <Route path="/create" element={<Create />} />
            <Route path="/create/incentives" element={<CreatorIncentive />} />
            <Route path="/create/new" element={<CreateType />} />
            <Route path="/create/app" element={<CreatePlatformApp />} />
            <Route path="/create/play-mods" element={<MyPlayMods />} />
            <Route path="/create/works" element={<CreateWorks />} />
            <Route path="/create/withdraw-records" element={<WithdrawRecords />} />
            <Route path="/asset/details" element={<AssetDetails />} />
            <Route path="/developer/external-games" element={<DeveloperExternalGames />} />
            <Route path="/developer/external-games/:appId/config" element={<ExternalAppConfigPage />} />
            <Route path="/developer/external-games/:appId/data" element={<ExternalAppDataPage />} />
            <Route path="/developer/hosted-games" element={<HostedGames />} />
            <Route path="/developer/ordinary-games" element={<DeveloperOrdinaryGames />} />
            <Route path="/developer/hosted-games/manage" element={<DeveloperHostedGames />} />
            <Route path="/developer/hosted-games/:appId" element={<HostedGameSettingsPage />} />
            <Route path="/creator" element={<Navigate to="/create" replace />} />
            <Route path="/creator-benefits" element={<CreatorBenefits />} />
            <Route path="/game-publish-appeals/:fileId" element={<GamePublishAppeal />} />
            <Route path="/account/settings" element={<AccountSettings />} />
            <Route path="/account/privacy" element={<PrivacySettings />} />
            <Route path="/account/privacy/find-me" element={<PrivacyFindMe />} />
            <Route path="/account/privacy/muted" element={<PrivacyMuted />} />
            <Route path="/account/:userCode/social" element={<AccountSocialList />} />
            <Route path="/account/:userCode" element={<AccountHomepage />} />
            <Route path="/creator/works/:fileId/stats" element={<CreatorRoute><CreatorWorkStats /></CreatorRoute>} />
            <Route path="/operator" element={<OperatorRoute><OperatorPanel /></OperatorRoute>} />
            <Route path="/operator/reports" element={<OperatorRoute><OperatorPanel /></OperatorRoute>} />
            <Route path="/operator/promotion" element={<Navigate to="/operator/promotion/list" replace />} />
            <Route path="/operator/promotion/:promotionView" element={<OperatorRoute><OperatorPanel /></OperatorRoute>} />
            <Route path="/operator/activities" element={<OperatorRoute><OperatorPanel /></OperatorRoute>} />
            <Route path="/operator/recruitment" element={<OperatorRoute><OperatorPanel /></OperatorRoute>} />
            <Route path="/operator/special-authors" element={<AdminRoute><OperatorRoute><OperatorPanel /></OperatorRoute></AdminRoute>} />
            <Route path="/operator/platform-works" element={<Navigate to="/operator/platform-works/works" replace />} />
            <Route path="/operator/platform-works/works" element={<AdminRoute><OperatorRoute><OperatorPanel /></OperatorRoute></AdminRoute>} />
            <Route path="/operator/platform-works/appeals" element={<AdminRoute><OperatorRoute><OperatorPanel /></OperatorRoute></AdminRoute>} />
            <Route path="/operator/promoters" element={<AdminRoute><OperatorRoute><OperatorPanel /></OperatorRoute></AdminRoute>} />
            <Route path="/operator/daily-tasks" element={<OperatorRoute><OperatorPanel /></OperatorRoute>} />
            <Route path="/operator/withdraw" element={<Navigate to="/operator/withdraw/applications" replace />} />
            <Route path="/operator/withdraw/applications" element={<OperatorRoute><OperatorPanel /></OperatorRoute>} />
            <Route path="/operator/withdraw/verify" element={<OperatorRoute><OperatorPanel /></OperatorRoute>} />
            <Route path="/operator/withdraw/creator-earnings" element={<OperatorRoute><OperatorPanel /></OperatorRoute>} />
            <Route path="/operator/avatars" element={<OperatorRoute><OperatorPanel /></OperatorRoute>} />
            <Route path="/operator/locations" element={<OperatorRoute><OperatorPanel /></OperatorRoute>} />
            <Route path="/operator/location-assets" element={<OperatorRoute><OperatorPanel /></OperatorRoute>} />
            <Route path="/operator/audio-library" element={<OperatorRoute><OperatorPanel /></OperatorRoute>} />
            <Route path="/operator/writing-style-presets" element={<OperatorRoute><OperatorPanel /></OperatorRoute>} />
            <Route path="/operator/art-styles" element={<OperatorRoute><OperatorPanel /></OperatorRoute>} />
            <Route path="/operator/components" element={<OperatorRoute><OperatorPanel /></OperatorRoute>} />
            <Route path="/operator/components/app" element={<OperatorRoute><CreatePlatformApp operator /></OperatorRoute>} />
            <Route path="/operator/play-mods" element={<OperatorRoute><OperatorPanel /></OperatorRoute>} />
            <Route path="/operator/ai-model-center" element={<Navigate to="/operator/ai-model-center/usage" replace />} />
            <Route path="/operator/ai-model-center/models" element={<OperatorRoute><OperatorPanel /></OperatorRoute>} />
            <Route path="/operator/ai-model-center/usage" element={<OperatorRoute><OperatorPanel /></OperatorRoute>} />
            <Route path="/operator/platform-benefits" element={<OperatorRoute><OperatorPanel /></OperatorRoute>} />
            <Route path="/operator/content-reports" element={<Navigate to="/operator/content-reports/reports" replace />} />
            <Route path="/operator/content-reports/reports" element={<OperatorRoute><OperatorPanel /></OperatorRoute>} />
            <Route path="/operator/content-reports/penalties" element={<OperatorRoute><OperatorPanel /></OperatorRoute>} />
            <Route path="/operator/appeals" element={<OperatorRoute><OperatorPanel /></OperatorRoute>} />
            <Route path="/operator/publish-queue" element={<OperatorRoute><OperatorPanel /></OperatorRoute>} />
            <Route path="/operator/comments" element={<OperatorRoute><OperatorPanel /></OperatorRoute>} />
            <Route path="/operator/feedback" element={<Navigate to="/operator/messages/feedback" replace />} />
            <Route path="/operator/messages" element={<Navigate to="/operator/messages/feedback" replace />} />
            <Route path="/operator/messages/announcements" element={<OperatorRoute><OperatorPanel /></OperatorRoute>} />
            <Route path="/operator/messages/feedback" element={<OperatorRoute><OperatorPanel /></OperatorRoute>} />
            <Route path="/operator/messages/direct" element={<OperatorRoute><OperatorPanel /></OperatorRoute>} />
            <Route path="/operator/business-coop" element={<OperatorRoute><OperatorPanel /></OperatorRoute>} />
            <Route path="/operator/game-issues" element={<OperatorRoute><OperatorPanel /></OperatorRoute>} />
            <Route path="/operator/works/:fileId/stats" element={<OperatorRoute><OperatorWorkStats /></OperatorRoute>} />
            <Route path="/points/details" element={<PointsDetails />} />
            <Route path="/points/earn" element={<EarnPoints />} />
            <Route path="/createGame" element={<CreateGame />} />
            <Route path="/warehouse" element={<WarehouseHub />}>
              <Route index element={<Navigate to="persona" replace />} />
              <Route path="persona" element={<WarehousePersonaCards />} />
              <Route path="characters" element={<WarehouseCharacterCards />} />
              <Route path="avatars" element={<WarehouseAvatarLibrary />} />
              <Route path="worldbooks" element={<WarehouseResourceLibrary resourceType="worldbook" mode="mine" />} />
              <Route path="plugins" element={<WarehouseResourceLibrary resourceType="plugin" mode="mine" />} />
              <Route path="public/cards" element={<WarehousePublicCards />} />
              <Route path="public/worldbooks" element={<WarehouseResourceLibrary resourceType="worldbook" mode="public" />} />
              <Route path="public/plugins" element={<WarehouseResourceLibrary resourceType="plugin" mode="public" />} />
              <Route path="history" element={<WarehousePlayHistory />} />
            </Route>
            {/* 兼容旧链接：直进游玩历史 */}
            <Route path="/warehouse-legacy" element={<WareHouse />} />
            <Route path="/favorites" element={<Favorites />} />
            <Route path="/gameSettingsEditor" element={<GameSettingsEditor />} />
            <Route path="/profile" element={<Create />} />
            <Route path="/promotions" element={<PromotionCenter />} />
            <Route path="/activities" element={<Activities />} />
            <Route path="/messages" element={<Messages />} />
            <Route path="/appeals" element={<Appeals />} />
            {/* 功能注释：发起申诉勿挂在 /appeals/:id 下，否则 submit 会被当成 appealId */}
            <Route path="/appeal/submit" element={<AppealSubmit />} />
            <Route path="/appeals/:appealId" element={<AppealResult />} />
            <Route path="/moderation/:moderationId" element={<ModerationAudit />} />
            <Route path="/admin" element={<AdminRoute><AdminPanel /></AdminRoute>} />
            <Route path="/admin/banners" element={<AdminRoute><Navigate to="/admin/banners/home" replace /></AdminRoute>} />
            <Route path="/admin/themes" element={<AdminRoute><Navigate to="/admin/themes/all" replace /></AdminRoute>} />
            <Route path="/admin/promotions" element={<Navigate to="/operator/promotion/list" replace />} />
            <Route path="/admin/promotions/:promotionView" element={<LegacyPromotionRedirect />} />
            <Route path="/admin/points" element={<AdminRoute><Navigate to="/admin/points/activity" replace /></AdminRoute>} />
            <Route path="/admin/points/activity" element={<AdminRoute><AdminPanel /></AdminRoute>} />
            <Route path="/admin/points/special" element={<AdminRoute><AdminPanel /></AdminRoute>} />
            <Route path="/admin/diamonds" element={<AdminRoute><AdminPanel /></AdminRoute>} />
            <Route path="/admin/creator-incentives" element={<AdminRoute><Navigate to="/operator/promoters" replace /></AdminRoute>} />
            <Route path="/admin/creator-benefits" element={<AdminRoute><Navigate to="/operator/special-authors" replace /></AdminRoute>} />
            <Route path="/admin/subscriptions" element={<AdminRoute><Navigate to="/admin/subscriptions/records" replace /></AdminRoute>} />
            <Route path="/admin/subscriptions/records" element={<AdminRoute><AdminPanel /></AdminRoute>} />
            <Route path="/admin/subscriptions/key-generation" element={<AdminRoute><AdminPanel /></AdminRoute>} />
            <Route path="/admin/subscriptions/key-records" element={<AdminRoute><AdminPanel /></AdminRoute>} />
            <Route path="/admin/documents" element={<AdminRoute><AdminPanel /></AdminRoute>} />
            <Route path="/admin/share-ratio" element={<AdminRoute><AdminPanel /></AdminRoute>} />
            <Route path="/admin/daily-tasks" element={<AdminRoute><AdminPanel /></AdminRoute>} />
            <Route path="/admin/users" element={<AdminRoute><AdminPanel /></AdminRoute>} />
            <Route path="/admin/withdraw" element={<AdminRoute><Navigate to="/admin/withdraw/applications" replace /></AdminRoute>} />
            <Route path="/admin/withdraw/applications" element={<AdminRoute><AdminPanel /></AdminRoute>} />
            <Route path="/admin/withdraw/verify" element={<AdminRoute><AdminPanel /></AdminRoute>} />
            <Route path="/admin/withdraw/creator-earnings" element={<AdminRoute><AdminPanel /></AdminRoute>} />
            <Route path="/admin/image-gen" element={<AdminRoute><AdminPanel /></AdminRoute>} />
            <Route path="/admin/text-llm" element={<AdminRoute><AdminPanel /></AdminRoute>} />
            <Route path="/admin/ai-model-pricing" element={<AdminRoute><AdminPanel /></AdminRoute>} />
            <Route path="/admin/ai-model-center" element={<AdminRoute><Navigate to="/admin/ai-model-center/usage" replace /></AdminRoute>} />
            <Route path="/admin/ai-model-center/models" element={<AdminRoute><AdminPanel /></AdminRoute>} />
            <Route path="/admin/ai-model-center/usage" element={<AdminRoute><AdminPanel /></AdminRoute>} />
            <Route path="/admin/ai-model-center/runtime" element={<AdminRoute><AdminPanel /></AdminRoute>} />
            <Route path="/admin/banners/home" element={<AdminRoute><AdminPanel /></AdminRoute>} />
            <Route path="/admin/banners/activity" element={<AdminRoute><AdminPanel /></AdminRoute>} />
            <Route path="/admin/themes/all" element={<AdminRoute><AdminPanel /></AdminRoute>} />
            <Route path="/admin/themes/featured" element={<AdminRoute><AdminPanel /></AdminRoute>} />
            <Route path="/admin/lottery" element={<AdminRoute><AdminPanel /></AdminRoute>} />
            <Route path="/admin/avatars" element={<AdminRoute><AdminPanel /></AdminRoute>} />
            <Route path="/admin/art-styles" element={<AdminRoute><AdminPanel /></AdminRoute>} />
            <Route path="/admin/components" element={<AdminRoute><AdminPanel /></AdminRoute>} />
            <Route path="/admin/play-mods" element={<AdminRoute><AdminPanel /></AdminRoute>} />
            <Route path="/admin/comments" element={<AdminRoute><CommentAdminPage /></AdminRoute>} />
            {/* 功能注释：内容举报/申诉复核已迁到运营中心；旧路径兼容跳转 */}
            <Route path="/admin/content-reports" element={<Navigate to="/operator/content-reports" replace />} />
            <Route path="/admin/appeals" element={<Navigate to="/operator/appeals" replace />} />
            <Route path="/galgame" element={<Galgame />} />
            <Route path="/galgameMap" element={<GalgameMap />} />
            <Route path="/customif/create" element={<CustomIFCreate />} />
            <Route path="/customif/:appId" element={<CustomIF />} />
            <Route path="/interactive-video/edit/:fileId" element={<InteractiveVideoEdit />} />
            <Route path="/interactive-video/purchased" element={<InteractiveVideoPurchased />} />
            <Route path="/interactive-video/:fileId" element={<InteractiveVideo />} />
            <Route path="/st/create" element={<StGameCreate />} />
            <Route path="/st/:appId" element={<StGame />} />
          </Route>
          {/* 兼容误写路径，避免无匹配路由整页白屏 */}
          <Route path="/earn-points" element={<Navigate to="/points/earn" replace />} />
          <Route path="*" element={<Navigate to="/home" replace />} />
        </Routes>
      </RouteSuspense>
      <ScrollToTop />
      <UploadProgressModal />
      <ProfilePreferenceGate />
    </BrowserRouter>
  )
}

export default App
