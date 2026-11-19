import { Button } from 'antd';
import { useNavigate } from 'react-router-dom';
import type { HostedGameSettings } from '../../api/hostedGameApi';
import { hostedTestPath } from './hostedSettings';

export default function HostedGameActions({ settings, disabled = false, beforeLeave = action => action() }: {
  settings: HostedGameSettings;
  disabled?: boolean;
  beforeLeave?: (action: () => void) => void;
}) {
  const navigate = useNavigate();
  const go = (path: string) => beforeLeave(() => navigate(path));
  return <Button type="primary" disabled={disabled || !settings.packageUploaded} onClick={() => go(hostedTestPath(settings.appId))}>开始测试</Button>;
}
