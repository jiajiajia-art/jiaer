import { createRoot } from 'react-dom/client';
import './styles.css';
import App from './app/App';
import { gameBridge, installSaveWatcher } from './app/gameStore';
import { installLinkInterceptor } from './app/router';

declare global {
  interface Window {
    __wuyi: typeof gameBridge;
  }
}

// 原版页面控制器通过 window.__wuyi 把内存中的存档/时辰交给 React 顶栏与时辰栏
window.__wuyi = gameBridge;
installSaveWatcher();
installLinkInterceptor();

createRoot(document.getElementById('root')!).render(<App />);
