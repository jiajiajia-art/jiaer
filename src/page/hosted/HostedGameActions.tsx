import { Button } from 'antd';
import { useNavigate } from 'react-router-dom';
import type { HostedGameSettings } from '../../api/hostedGameApi';
import { hostedTestPath, hostedUploadPath } from './hostedSettings';

export default function HostedGameActions({ settings, step, disabled = false, beforeLeave = action => action(), onPublish }: {
  settings: HostedGameSettings;
  step: 'package' | 'test' | 'publish';
  disabled?: boolean;
  beforeLeave?: (action: () => void) => void;
  onPublish?: () => void;
}) {
  const navigate = useNavigate();
  const go = (path: string) => beforeLeave(() => navigate(path));
  if (step === 'package') {
    return <Button type="primary" disabled={disabled} onClick={() => go(hostedUploadPath(settings.appId))}>上传或更新游戏包</Button>;
  }
  if (step === 'test') {
    return <Button type="primary" disabled={disabled || !settings.packageUploaded} onClick={() => go(hostedTestPath(settings.appId))}>开始测试</Button>;
  }
  return <Button type="primary" disabled={disabled || !settings.packageUploaded} onClick={onPublish}>填写发布资料</Button>;
}
