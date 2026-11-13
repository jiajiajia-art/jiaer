import { useEffect, useState } from 'react';
import { Button, Empty, Spin, Table, Tag } from 'antd';
import type { ColumnsType } from 'antd/es/table';
import { useNavigate } from 'react-router-dom';
import DeveloperPageHeader from '../../components/Layout/DeveloperPageHeader';
import hostedGameApi, { type HostedGameSummary } from '../../api/hostedGameApi';
import { useAuthStore } from '../../store/useAuthStore';
import { hostedTestPath, unwrapHosted } from './hostedSettings';
import styles from '../HostedGames.module.css';
import workspace from '../DeveloperWorkspace.module.css';

export default function OrdinaryCustomGames({ accountId }: { accountId: number }) {
  const navigate = useNavigate();
  const [games, setGames] = useState<HostedGameSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError('');
    hostedGameApi.list(controller.signal, 'ordinary').then(response => {
      const data = unwrapHosted(response.data);
      if (!Array.isArray(data)) throw new Error('普通自定义作品列表格式异常');
      if (controller.signal.aborted || useAuthStore.getState().user?.user.id !== accountId) return;
      setGames(data);
    }).catch(error => {
      if (!controller.signal.aborted) setError(error instanceof Error ? error.message : '作品加载失败，请重试');
    }).finally(() => {
      if (!controller.signal.aborted) setLoading(false);
    });
    return () => controller.abort();
  }, [accountId, retry]);

  const ordinaryGames = games;
  const goToCreate = (appId?: string) => navigate(`/customif/create?developer=1${appId ? `&appId=${encodeURIComponent(appId)}` : ''}`);

  const columns: ColumnsType<HostedGameSummary> = [
    { title: '普通自定义作品', dataIndex: 'title', key: 'title', render: (title: string) => <div className={styles.gameCell}><strong>{title || '未命名游戏'}</strong></div> },
    { title: '当前状态', key: 'status', render: (_, game) => <Tag color={game.isPublished ? 'green' : 'default'}>{game.isPublished ? '已发布' : '草稿'}</Tag> },
    { title: '操作', key: 'actions', render: (_, game) => <div className={styles.actions}>
      <Button onClick={() => goToCreate(game.appId)}>编辑</Button>
      <Button onClick={() => navigate(hostedTestPath(game.appId))}>开始测试</Button>
    </div> },
  ];

  return <section className={styles.ordinarySection}>
    <DeveloperPageHeader title="我的普通自定义游戏" description="这些作品按普通自定义模式上传和发布。" onBack={() => navigate('/developer/hosted-games')} actions={<Button type="primary" onClick={() => goToCreate()}>上传普通自定义游戏</Button>} />
    <div className={workspace.panel}>
      {loading ? <div className={styles.loading}><Spin tip="加载普通自定义作品" /></div>
        : error ? <div className={styles.ordinaryError} role="alert">{error}<Button onClick={() => setRetry(value => value + 1)}>重试</Button></div>
        : ordinaryGames.length ? <Table rowKey="file_id" columns={columns} dataSource={ordinaryGames} pagination={{ pageSize: 10, showSizeChanger: false }} scroll={{ x: 720 }} />
        : <Empty description="还没有普通自定义游戏"><Button type="primary" onClick={() => goToCreate()}>上传第一款游戏</Button></Empty>}
    </div>
  </section>;
}
