import { useEffect, useState } from 'react';
import { Alert, Button, Empty, Spin, Table, Tag } from 'antd';
import type { ColumnsType } from 'antd/es/table';
import { useNavigate } from 'react-router-dom';
import DeveloperPageHeader from '../../components/Layout/DeveloperPageHeader';
import { useAuthStore } from '../../store/useAuthStore';
import hostedGameApi, { type HostedGameSettings, type HostedGameSummary } from '../../api/hostedGameApi';
import HostedCreateDialog from './HostedCreateDialog';
import { hostedError, hostedSettingsPath, hostedTestPath, unwrapHosted } from './hostedSettings';
import { hostedListStatus } from './hostedListStatus';
import styles from '../HostedGames.module.css';
import workspace from '../DeveloperWorkspace.module.css';

function GameActions({ game, accountId }: { game: HostedGameSummary; accountId: number }) {
  const navigate = useNavigate();
  const [settings, setSettings] = useState<HostedGameSettings | null>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [retry, setRetry] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    setSettings(null); setError(''); setLoading(true);
    hostedGameApi.settings(game.appId, controller.signal).then(response => {
      const data = unwrapHosted(response.data);
      if (data.appId !== game.appId) throw new Error('作品标识不匹配，请刷新');
      if (!controller.signal.aborted && useAuthStore.getState().user?.user.id === accountId) setSettings(data);
    }).catch(error => { if (!controller.signal.aborted) setError(hostedError(error)); })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [game.appId, accountId, retry]);
  return <div className={styles.actions}>
    <Button onClick={() => navigate(hostedSettingsPath(game.appId))}>功能配置</Button>
    <Button disabled={loading || !settings?.packageUploaded} onClick={() => navigate(hostedTestPath(game.appId))}>开始测试</Button>
    {loading && <Spin size="small" />}
    {error && <div role="alert"><span>{error}</span><Button onClick={() => setRetry(value => value + 1)}>重试</Button></div>}
  </div>;
}

export default function HostedGamesList({ accountId }: { accountId: number }) {
  const navigate = useNavigate();
  const [games, setGames] = useState<HostedGameSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [retry, setRetry] = useState(0);
  const [createOpen, setCreateOpen] = useState(false);
  useEffect(() => {
    const controller = new AbortController();
    setLoading(true); setError(''); setGames([]);
    hostedGameApi.list(controller.signal).then(response => {
      const data = unwrapHosted(response.data);
      if (!Array.isArray(data)) throw new Error('作品列表响应格式异常');
      if (!controller.signal.aborted && useAuthStore.getState().user?.user.id === accountId) setGames(data);
    }).catch(error => { if (!controller.signal.aborted) setError(hostedError(error)); })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [retry, accountId]);
  const columns: ColumnsType<HostedGameSummary> = [
    { title: '高级自定义作品', key: 'game', render: (_, game) => <Button type="link" className={styles.titleButton} onClick={() => navigate(hostedSettingsPath(game.appId))}>{game.title || '未命名作品'}</Button> },
    { title: '当前状态', key: 'state', width: 140, render: (_, game) => {
      const status = hostedListStatus(game);
      return <Tag color={status === '已发布' ? 'green' : status === '待审核' ? 'processing' : 'default'}>{status}</Tag>;
    } },
    { title: '操作', key: 'actions', render: (_, game) => <GameActions key={`${retry}:${game.appId}`} game={game} accountId={accountId} /> },
  ];
  return <>
    <DeveloperPageHeader title="我的高级自定义游戏" description="管理 SDK 2.0 游戏的能力配置和发布状态。" onBack={() => navigate('/developer/hosted-games')} actions={<Button type="primary" disabled={loading || !!error} onClick={() => setCreateOpen(true)}>创建高级自定义游戏</Button>} />
    <div className={`${styles.tableArea} ${workspace.panel}`}>
      {loading ? <div className={styles.loading}><Spin tip="加载作品中" /></div> : error ? <Alert type="error" showIcon title="作品加载失败" description={error} action={<Button onClick={() => setRetry(value => value + 1)}>重试</Button>} /> : games.length ? <>
        <div className={styles.listToolbar}><span>{games.length} 个高级自定义游戏</span><Button onClick={() => setRetry(value => value + 1)}>刷新状态</Button></div>
        <Table rowKey="appId" columns={columns} dataSource={games} pagination={{ pageSize: 10, showSizeChanger: false }} scroll={{ x: 680 }} />
      </> : <Empty description="还没有高级自定义游戏"><Button type="primary" onClick={() => setCreateOpen(true)}>创建第一款高级自定义游戏</Button></Empty>}
    </div>
    {createOpen && <HostedCreateDialog accountId={accountId} onCancel={() => setCreateOpen(false)} onCreated={appId => navigate(hostedSettingsPath(appId))} />}
  </>;
}
