import styles from './HostedAiLoading.module.css';

export function HostedAiLoading() {
  return (
    <div className={styles.loadingLayer} role="status" aria-live="polite" aria-label="AI-Loading">
      <div className={styles.loadingCard}>
        <div className={styles.loadingOrb} aria-hidden="true">
          <span />
          <span />
          <span />
        </div>
        <div className={styles.loadingText}>AI-Loading</div>
        <div className={styles.loadingHint}>Please wait</div>
      </div>
    </div>
  );
}
