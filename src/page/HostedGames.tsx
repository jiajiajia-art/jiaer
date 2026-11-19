import { Alert } from 'antd';
import { ArrowRight, BookOpen, Gamepad2, Sparkles, Upload } from 'lucide-react';
import toast from 'react-hot-toast';
import { useNavigate } from 'react-router-dom';
import Navbar from '../components/Layout/Navbar';
import MobileBottomNav from '../components/Layout/MobileBottomNav';
import DeveloperBackButton from '../components/Layout/DeveloperBackButton';
import DeveloperThemeProvider from '../components/Layout/DeveloperThemeProvider';
import { useAuthStore } from '../store/useAuthStore';
import styles from './HostedGames.module.css';

export default function HostedGames() {
  const navigate = useNavigate();
  const accountId = useAuthStore(state => state.isAuthenticated ? state.user?.user.id : undefined);
  return <DeveloperThemeProvider>
    <div className={styles.page}>
      <Navbar />
      <main className={styles.main}>
        {accountId ? <>
          <header className={styles.hero}>
            <div className={styles.heroHeading}>
              <DeveloperBackButton label="返回创建类型" onClick={() => navigate('/create/new')} />
              <div className={styles.heroCopy}>
                <p className={styles.eyebrow}>CUSTOM MODE</p>
                <h1>自定义模式</h1>
                <p>根据游戏的运行方式选择接入类型。三种模式互相独立，上传位置、平台能力和运行地址也不同。</p>
              </div>
            </div>
            <button type="button" className={styles.developerDocsButton} onClick={() => toast('开发者文档即将开放')}>
              <BookOpen size={17} aria-hidden="true" />
              <span>开发者文档</span>
            </button>
          </header>
          <section className={styles.modeGrid} aria-label="游戏接入模式">
            <article className={`${styles.modeCard} ${styles.modeCardPlain}`}>
              <div className={styles.modeCardHeading}>
                <div className={styles.modeIcon}><Upload size={22} aria-hidden="true" /></div>
                <div className={styles.modeCardTitle}><h2>普通自定义模式</h2><span className={styles.modeBadge}>直接上传</span></div>
              </div>
              <div className={styles.modeCardBody}>
                <ul><li>适合轻量 H5 页面游戏</li><li>可上传前端文件并直接游玩</li><li>需要 HTML、CSS、JavaScript、JSON 或素材文件，无需 SDK</li></ul>
              </div>
              <button type="button" className={styles.modeAction} onClick={() => navigate('/developer/ordinary-games')}>管理普通自定义游戏 <ArrowRight size={16} aria-hidden="true" /></button>
            </article>

            <article className={`${styles.modeCard} ${styles.modeCardFeatured}`}>
              <div className={styles.modeCardHeading}>
                <div className={styles.modeIcon}><Sparkles size={22} aria-hidden="true" /></div>
                <div className={styles.modeCardTitle}><h2>高级自定义游戏</h2><span className={styles.modeBadge}>SDK 2.0</span></div>
              </div>
              <div className={styles.modeCardBody}>
                <ul><li>适合希望快速接入平台能力的前端游戏</li><li>可使用登录、云存档、AI、道具与充值</li><li>需要前端资源、SDK 2.0 和游戏 AppID</li></ul>
              </div>
              <button type="button" className={`${styles.modeAction} ${styles.modeActionPrimary}`} onClick={() => navigate('/developer/hosted-games/manage')}>管理高级自定义游戏 <ArrowRight size={16} aria-hidden="true" /></button>
            </article>

            <article className={`${styles.modeCard} ${styles.modeCardExternal}`}>
              <div className={styles.modeCardHeading}>
                <div className={styles.modeIcon}><Gamepad2 size={22} aria-hidden="true" /></div>
                <div className={styles.modeCardTitle}><h2>外部游戏</h2><span className={styles.modeBadge}>SDK 1.0</span></div>
              </div>
              <div className={styles.modeCardBody}>
                <ul><li>适合已有前后端与域名的独立游戏</li><li>可接入 Funloom 登录、AI、道具与充值</li><li>需要自有服务器、SDK 1.0 和服务端凭证</li></ul>
              </div>
              <button type="button" className={styles.modeAction} onClick={() => navigate('/developer/external-games')}>管理外部自定义游戏 <ArrowRight size={16} aria-hidden="true" /></button>
            </article>
          </section>
        </> : <Alert type="info" title="请先登录后进入自定义模式" />}
      </main>
      <MobileBottomNav />
    </div>
  </DeveloperThemeProvider>;
}
