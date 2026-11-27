import type { ReactNode } from 'react';
import DeveloperBackButton from './DeveloperBackButton';
import styles from './DeveloperPageHeader.module.css';

export default function DeveloperPageHeader({ title, description, onBack, actions, backDisabled = false }: {
  title: string;
  description?: string;
  onBack: () => void;
  actions?: ReactNode;
  backDisabled?: boolean;
}) {
  return <header className={styles.header}>
    <div className={styles.heading}>
      <DeveloperBackButton onClick={onBack} disabled={backDisabled} />
      <div className={styles.copy}>
        <h1>{title}</h1>
        {description && <p>{description}</p>}
      </div>
    </div>
    {actions && <div className={styles.actions}>{actions}</div>}
  </header>;
}
