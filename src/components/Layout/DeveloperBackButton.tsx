import { Button, Tooltip } from 'antd';
import { ArrowLeft } from 'lucide-react';
import styles from './DeveloperBackButton.module.css';

export default function DeveloperBackButton({ onClick, label = '返回开发者模式', disabled = false }: { onClick: () => void; label?: string; disabled?: boolean }) {
  return <Tooltip title={label}>
    <Button className={styles.backButton} type="text" aria-label={label} disabled={disabled} onClick={onClick} icon={<ArrowLeft size={20} aria-hidden="true" />} />
  </Tooltip>;
}
