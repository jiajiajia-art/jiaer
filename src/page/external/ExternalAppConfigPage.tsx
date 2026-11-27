import { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { useNavigate, useParams } from 'react-router-dom';
import Navbar from '../../components/Layout/Navbar';
import MobileBottomNav from '../../components/Layout/MobileBottomNav';
import DeveloperPageHeader from '../../components/Layout/DeveloperPageHeader';
import DeveloperThemeProvider from '../../components/Layout/DeveloperThemeProvider';
import { getApiErrorMessage } from '../../utils/error';
import {
  externalSdkApi,
  type ExternalDeveloperAiModel,
  type ExternalDeveloperApp,
} from '../../api/externalSdkApi';
import styles from './DeveloperExternalGames.module.css';
import workspace from '../DeveloperWorkspace.module.css';
import ExternalAppConfigEditor from './ExternalAppConfigEditor';

export default function ExternalAppConfigPage() {
  const navigate = useNavigate();
  const { appId = '' } = useParams<{ appId: string }>();
  const [app, setApp] = useState<ExternalDeveloperApp | null>(null);
  const [textModels, setTextModels] = useState<ExternalDeveloperAiModel[]>([]);
  const [imageModels, setImageModels] = useState<ExternalDeveloperAiModel[]>([]);
  const [loading, setLoading] = useState(true);
  const [modelsLoading, setModelsLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');
    externalSdkApi.listDeveloperApps().then((response) => {
      if (!active) return;
      const nextApp = response.data.data?.apps?.find((item) => item.appId === appId) ?? null;
      if (!nextApp) {
        setError('外部游戏不存在、已删除或当前账号无权访问。');
      }
      setApp(nextApp);
    }).catch((requestError) => {
      if (active) setError(getApiErrorMessage(requestError, '外部游戏加载失败，请稍后重试。'));
    }).finally(() => {
      if (active) setLoading(false);
    });
    return () => {
      active = false;
    };
  }, [appId]);

  useEffect(() => {
    let active = true;
    setModelsLoading(true);
    Promise.all([
      externalSdkApi.listDeveloperAiModels('text'),
      externalSdkApi.listDeveloperAiModels('image'),
    ]).then(([textResponse, imageResponse]) => {
      if (!active) return;
      setTextModels(textResponse.data.data?.models ?? []);
      setImageModels(imageResponse.data.data?.models ?? []);
    }).catch(() => {
      if (active) toast.error('AI 模型列表加载失败，稍后可刷新页面重试');
    }).finally(() => {
      if (active) setModelsLoading(false);
    });
    return () => {
      active = false;
    };
  }, []);

  const handleSave = async (
    config: {
      capabilities: string[];
      aiScenes: NonNullable<ExternalDeveloperApp['aiScenes']>;
      items: NonNullable<ExternalDeveloperApp['items']>;
    },
  ) => {
    if (!app) return;
    const response = await externalSdkApi.updateDeveloperApp(app.appId, config);
    setApp(response.data.data.app);
    toast.success('当前外部游戏的平台配置已保存');
  };

  return (
    <DeveloperThemeProvider>
      <div className={`${styles.pageRoot} ${workspace.page}`}>
        <Navbar />
        <main className={`${styles.main} ${workspace.main}`}>
          <DeveloperPageHeader
            title={app ? `功能配置：${app.name}` : '外部游戏功能配置'}
            description="配置当前外部游戏的平台能力、AI 场景和道具规则。"
            onBack={() => navigate('/developer/external-games')}
          />

          {loading ? <div className={`${styles.panel} ${styles.pageState}`}><p className={styles.notice}>正在加载外部游戏...</p></div> : null}
          {!loading && error ? (
            <div className={`${styles.panel} ${styles.pageState}`}>
              <p className={styles.error}>{error}</p>
              <button type="button" className={styles.miniButton} onClick={() => navigate('/developer/external-games')}>
                返回外部游戏列表
              </button>
            </div>
          ) : null}
          {!loading && app ? (
            <section className={`${styles.panel} ${styles.detailPanel}`}>
              <div className={styles.panelHeader}>
                <h2>{app.name}</h2>
                <p>App ID：{app.appId}，创建时间：{app.createdAt ? new Date(app.createdAt).toLocaleDateString() : '-'}</p>
              </div>
              <ExternalAppConfigEditor
                app={app}
                textModels={textModels}
                imageModels={imageModels}
                modelsLoading={modelsLoading}
                onSave={handleSave}
                onCancel={() => navigate('/developer/external-games')}
              />
            </section>
          ) : null}
        </main>
        <MobileBottomNav />
      </div>
    </DeveloperThemeProvider>
  );
}
