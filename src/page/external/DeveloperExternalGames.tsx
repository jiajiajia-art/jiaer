import { useEffect, useState } from 'react';
import { Pagination as AntPagination } from 'antd';
import { MdAdd, MdBarChart, MdDelete, MdEdit, MdRefresh, MdSwapHoriz } from 'react-icons/md';
import toast from 'react-hot-toast';
import { useNavigate } from 'react-router-dom';
import Navbar from '../../components/Layout/Navbar';
import MobileBottomNav from '../../components/Layout/MobileBottomNav';
import DeveloperPageHeader from '../../components/Layout/DeveloperPageHeader';
import DeveloperThemeProvider from '../../components/Layout/DeveloperThemeProvider';
import { useAuthStore } from '../../store/useAuthStore';
import { isAdminRole } from '../../utils/userRoles';
import { getApiErrorMessage } from '../../utils/error';
import {
  externalSdkApi,
  type CreateDeveloperAppResponse,
  type ExternalDeveloperApp,
} from '../../api/externalSdkApi';
import styles from './DeveloperExternalGames.module.css';
import workspace from '../DeveloperWorkspace.module.css';

function formatDate(value?: string) {
  if (!value) return '-';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

function statusLabel(status?: string) {
  return status === 'inactive' ? '停用' : '启用';
}

const EXTERNAL_APPS_PAGE_SIZE = 10;

export default function DeveloperExternalGames() {
  const navigate = useNavigate();
  const currentUser = useAuthStore((state) => state.user?.user);
  const [apps, setApps] = useState<ExternalDeveloperApp[]>([]);
  const [name, setName] = useState('');
  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);
  const [createOpen, setCreateOpen] = useState(false);
  const [created, setCreated] = useState<CreateDeveloperAppResponse | null>(null);
  const [error, setError] = useState('');
  const [deletingAppId, setDeletingAppId] = useState<string | null>(null);
  const [transferAppId, setTransferAppId] = useState<string | null>(null);
  const [targetUserCode, setTargetUserCode] = useState('');
  const [transferringAppId, setTransferringAppId] = useState<string | null>(null);
  const [page, setPage] = useState(1);
  const canTransferOwner = isAdminRole(currentUser?.role);
  const totalPages = Math.max(1, Math.ceil(apps.length / EXTERNAL_APPS_PAGE_SIZE));
  const visibleApps = apps.slice((page - 1) * EXTERNAL_APPS_PAGE_SIZE, page * EXTERNAL_APPS_PAGE_SIZE);

  useEffect(() => {
    setPage(current => Math.min(current, totalPages));
  }, [totalPages]);

  const loadApps = async () => {
    setLoading(true);
    setError('');
    try {
      const response = await externalSdkApi.listDeveloperApps();
      setApps(response.data.data?.apps ?? []);
      setPage(1);
    } catch (requestError) {
      setError(getApiErrorMessage(requestError, '外部游戏加载失败，请稍后重试。'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadApps();
  }, []);

  const openCreateDialog = () => {
    setName('');
    setCreated(null);
    setError('');
    setCreateOpen(true);
  };

  const closeCreateDialog = () => {
    if (creating) return;
    setCreateOpen(false);
    setName('');
    setCreated(null);
    setError('');
  };

  const handleCreate = async () => {
    const appName = name.trim();
    if (!appName) {
      toast.error('请填写游戏名称');
      return;
    }

    setCreating(true);
    setError('');
    try {
      const response = await externalSdkApi.createDeveloperApp({ name: appName });
      const result = response.data.data;
      setCreated(result);
      setApps((prev) => [result.app, ...prev.filter((item) => item.appId !== result.app.appId)]);
      setPage(1);
      setName('');
      toast.success('外部游戏已创建');
    } catch (requestError) {
      setError(getApiErrorMessage(requestError, '创建外部游戏失败，请稍后重试。'));
    } finally {
      setCreating(false);
    }
  };

  const handleDelete = async (app: ExternalDeveloperApp) => {
    const confirmed = window.confirm(
      `确认删除「${app.name}」？删除后外部游戏会立即停止工作，并从当前列表移除，且无法在本页面恢复。历史绑定、订单和数据记录会保留。`,
    );
    if (!confirmed) return;

    setDeletingAppId(app.appId);
    try {
      await externalSdkApi.deleteDeveloperApp(app.appId);
      setApps((prev) => prev.filter((item) => item.appId !== app.appId));
      setTransferAppId((current) => (current === app.appId ? null : current));
      toast.success('外部游戏已删除');
    } catch (requestError) {
      toast.error(getApiErrorMessage(requestError, '删除外部游戏失败，请稍后重试。'));
    } finally {
      setDeletingAppId(null);
    }
  };

  const handleTransfer = async (app: ExternalDeveloperApp) => {
    const nextUserCode = targetUserCode.trim();
    if (!nextUserCode) {
      toast.error('请填写目标 Kuran号');
      return;
    }
    if (!window.confirm(`确认将「${app.name}」转移给 ${nextUserCode}？转移后这个外部游戏会从当前账号列表移除。`)) return;

    setTransferringAppId(app.appId);
    try {
      const response = await externalSdkApi.transferDeveloperAppOwner(app.appId, { targetUserCode: nextUserCode });
      const result = response.data.data;
      setApps((prev) => result.app.ownerUserId === currentUser?.userId
        ? prev.map((item) => (item.appId === app.appId ? result.app : item))
        : prev.filter((item) => item.appId !== app.appId));
      setTransferAppId(null);
      setTargetUserCode('');
      toast.success(`已转移给 ${result.nextOwner.userCode || nextUserCode}`);
    } catch (requestError) {
      toast.error(getApiErrorMessage(requestError, '转移归属失败，请确认 Kuran号是否正确。'));
    } finally {
      setTransferringAppId(null);
    }
  };

  return (
    <DeveloperThemeProvider>
      <div className={`${styles.pageRoot} ${workspace.page}`}>
        <Navbar />
        <main className={`${styles.main} ${workspace.main}`}>
          <DeveloperPageHeader
            title="我的外部自定义游戏"
            description="管理接入 Funloom 的外部游戏、玩家绑定、充值、扣钻和 AI 调用数据。"
            onBack={() => navigate('/developer/hosted-games')}
            actions={(
              <button type="button" className={styles.primaryButton} onClick={openCreateDialog} disabled={loading || !!error}>
                <MdAdd />创建外部游戏
              </button>
            )}
          />

          <section className={`${styles.panel} ${styles.listPanel}`}>
            <div className={`${styles.panelHeader} ${styles.listPanelHeader}`}>
              <div>
                <h2>{apps.length} 个外部自定义游戏</h2>
                <p>外部游戏的功能配置和业务数据分别在独立页面管理。</p>
              </div>
              <button type="button" className={styles.refreshButton} onClick={() => void loadApps()} disabled={loading}>
                <MdRefresh />刷新列表
              </button>
            </div>

            {loading ? <p className={styles.notice}>正在加载外部游戏...</p> : null}
            {!loading && error ? (
              <div className={styles.listMessage}>
                <p className={styles.error}>{error}</p>
                <button type="button" className={styles.miniButton} onClick={() => void loadApps()}>重试</button>
              </div>
            ) : null}
            {!loading && !error && apps.length === 0 ? (
              <div className={styles.emptyState}>
                <strong>还没有外部游戏</strong>
                <span>创建后可以在这里管理接入配置和业务数据。</span>
                <button type="button" className={styles.primaryButton} onClick={openCreateDialog}><MdAdd />创建第一款外部游戏</button>
              </div>
            ) : null}
            {!loading && !error && apps.length > 0 ? (
              <div className={styles.gameTable}>
                <div className={styles.gameTableHeader}>
                  <span>外部游戏</span><span>当前状态</span><span>App ID</span><span>创建时间</span><span>操作</span>
                </div>
                {visibleApps.map((app) => (
                  <div key={app.appId} className={styles.gameRow}>
                    <div className={styles.gameCell}><strong>{app.name}</strong><span>外部游戏 App</span></div>
                    <span className={styles.statusPill} data-status={app.status || 'active'}>{statusLabel(app.status)}</span>
                    <span className={styles.monoCell}>{app.appId}</span>
                    <span>{formatDate(app.createdAt)}</span>
                    <div className={styles.rowActions}>
                      <button type="button" className={styles.actionButton} onClick={() => navigate(`/developer/external-games/${encodeURIComponent(app.appId)}/config`)}><MdEdit />功能配置</button>
                      <button type="button" className={styles.actionButton} onClick={() => navigate(`/developer/external-games/${encodeURIComponent(app.appId)}/data`)}><MdBarChart />数据面板</button>
                      {canTransferOwner ? (
                        <button type="button" className={styles.actionButton} onClick={() => { setTransferAppId((current) => current === app.appId ? null : app.appId); setTargetUserCode(''); }}><MdSwapHoriz />转移归属</button>
                      ) : null}
                      <button type="button" className={`${styles.actionButton} ${styles.dangerButton}`} onClick={() => void handleDelete(app)} disabled={deletingAppId === app.appId}><MdDelete />{deletingAppId === app.appId ? '删除中...' : '删除'}</button>
                    </div>
                    {canTransferOwner && transferAppId === app.appId ? (
                      <div className={styles.transferInline}>
                        <input value={targetUserCode} onChange={(event) => setTargetUserCode(event.target.value)} placeholder="目标 Kuran号" />
                        <button type="button" className={styles.transferConfirmButton} onClick={() => void handleTransfer(app)} disabled={transferringAppId === app.appId}>{transferringAppId === app.appId ? '转移中...' : '确认转移'}</button>
                        <button type="button" className={styles.transferCancelButton} onClick={() => setTransferAppId(null)} disabled={transferringAppId === app.appId}>取消</button>
                      </div>
                    ) : null}
                  </div>
                ))}
              </div>
            ) : null}
            {!loading && !error && apps.length > 0 ? (
              <div className={styles.listPagination}>
                <AntPagination
                  current={page}
                  pageSize={EXTERNAL_APPS_PAGE_SIZE}
                  total={apps.length}
                  showSizeChanger={false}
                  onChange={setPage}
                />
              </div>
            ) : null}
          </section>
        </main>
        <MobileBottomNav />

        {createOpen ? (
          <div className={styles.modalBackdrop} role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) closeCreateDialog(); }}>
            <section className={styles.modal} role="dialog" aria-modal="true" aria-labelledby="create-external-game-title">
              <div className={styles.modalHeader}>
                <div><h2 id="create-external-game-title">创建外部游戏</h2><p>先创建应用并保存接入凭据，再进入功能配置。</p></div>
                <button type="button" className={styles.miniButton} onClick={closeCreateDialog} disabled={creating}>关闭</button>
              </div>
              <div className={styles.createForm}>
                <label className={styles.field}><span>游戏名称</span><input autoFocus value={name} onChange={(event) => setName(event.target.value)} placeholder="例如：xx模拟器,消消乐" /></label>
                <button type="button" className={styles.primaryButton} onClick={() => void handleCreate()} disabled={creating}><MdAdd />{creating ? '创建中...' : '创建外部游戏'}</button>
                {created ? (
                  <div className={styles.createdSecret}>
                    <p><strong>请立即保存接入凭据</strong>：App Secret 只应放在外部游戏后端环境变量或 Secret 管理器中。</p>
                    <div className={styles.secretLine}><span>FUNLOOM_APP_ID</span><code>{created.app.appId}</code></div>
                    <div className={styles.secretLine}><span>FUNLOOM_APP_SECRET</span><code>{created.appSecret}</code></div>
                    <div className={styles.modalActions}><button type="button" className={styles.primaryButton} onClick={() => navigate(`/developer/external-games/${encodeURIComponent(created.app.appId)}/config`)}>进入功能配置</button><button type="button" className={styles.miniButton} onClick={closeCreateDialog}>完成</button></div>
                  </div>
                ) : <p className={styles.notice}>创建成功后会在这里显示 App ID 和 App Secret。</p>}
                {error ? <p className={styles.error}>{error}</p> : null}
              </div>
            </section>
          </div>
        ) : null}
      </div>
    </DeveloperThemeProvider>
  );
}
