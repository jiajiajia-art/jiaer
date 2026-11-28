import { useEffect } from 'react';
import { ClockBar } from '../components/ClockBar';
import { GameHeader } from '../components/GameHeader';
import { SettingsModal } from '../components/SettingsModal';
import { PagePopup } from '../components/PagePopup';
import { EMBED } from './popup';
import { Stage } from '../components/Stage';
import { PAGES } from './pages';
import { useRoute } from './router';

export default function App() {
  const { route, nonce } = useRoute();
  const def = PAGES[route.page];
  const game = def.kind === 'game';

  useEffect(() => {
    document.documentElement.classList.toggle('embed', EMBED);
    document.title = def.title;
  }, [def]);

  // 弹窗框架空闲（无路由）时不渲染任何页面，等待外层切换路由
  if (EMBED && !location.hash.replace('#', '')) return null;

  return (
    <Stage column={game}>
      {game && !EMBED && <GameHeader current={route.page} />}
      {game && !EMBED && <ClockBar />}
      <def.Component key={route.key + '#' + nonce} />
      {!EMBED && <PagePopup />}
      <SettingsModal />
    </Stage>
  );
}
