import { Alert } from 'antd';
import Navbar from '../components/Layout/Navbar';
import MobileBottomNav from '../components/Layout/MobileBottomNav';
import { useAuthStore } from '../store/useAuthStore';
import HostedGamesList from './hosted/HostedGamesList';
import styles from './HostedGames.module.css';
import workspace from './DeveloperWorkspace.module.css';

export default function DeveloperHostedGames() {
  const accountId = useAuthStore(state => state.isAuthenticated ? state.user?.user.id : undefined);

  return <div className={`${styles.page} ${workspace.page}`}>
    <Navbar />
    <main className={`${styles.main} ${workspace.main}`}>
      {accountId ? <HostedGamesList key={accountId} accountId={accountId} /> : <Alert type="info" title="请先登录后管理高级自定义游戏" />}
    </main>
    <MobileBottomNav />
  </div>;
}
