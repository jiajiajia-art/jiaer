import { Alert } from 'antd';
import Navbar from '../components/Layout/Navbar';
import MobileBottomNav from '../components/Layout/MobileBottomNav';
import DeveloperThemeProvider from '../components/Layout/DeveloperThemeProvider';
import { useAuthStore } from '../store/useAuthStore';
import OrdinaryCustomGames from './hosted/OrdinaryCustomGames';
import styles from './HostedGames.module.css';
import workspace from './DeveloperWorkspace.module.css';

export default function DeveloperOrdinaryGames() {
  const accountId = useAuthStore(state => state.isAuthenticated ? state.user?.user.id : undefined);

  return <DeveloperThemeProvider>
    <div className={`${styles.page} ${workspace.page}`}>
      <Navbar />
      <main className={`${styles.main} ${workspace.main}`}>
        {accountId ? <OrdinaryCustomGames key={accountId} accountId={accountId} /> : <Alert type="info" title="请先登录后管理普通自定义游戏" />}
      </main>
      <MobileBottomNav />
    </div>
  </DeveloperThemeProvider>;
}
