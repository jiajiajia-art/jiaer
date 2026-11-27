import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { HiOutlineDownload } from 'react-icons/hi';
import toast from 'react-hot-toast';
import { authFetch } from '../api/base';
import { HOST_ADDRESS } from '../config';
import styles from '../page/CustomIFCreate.module.css';

export default function CustomUiArchiveDownload({ appId, version, disabled = false, onVersionConflict }: {
  appId: string;
  version: string;
  disabled?: boolean;
  onVersionConflict?: () => Promise<void>;
}) {
  const { t } = useTranslation();
  const [downloading, setDownloading] = useState(false);
  const [error, setError] = useState('');
  const request = useRef<AbortController | null>(null);
  const downloadUrl = useRef<string | null>(null);
  const revokeTimer = useRef<number | null>(null);

  useEffect(() => {
    setDownloading(false);
    setError('');
    return () => {
      request.current?.abort();
      request.current = null;
      if (revokeTimer.current !== null) window.clearTimeout(revokeTimer.current);
      if (downloadUrl.current) URL.revokeObjectURL(downloadUrl.current);
      downloadUrl.current = null;
    };
  }, [appId, version, disabled]);

  const download = async () => {
    if (disabled || request.current) return;
    const controller = new AbortController();
    request.current = controller;
    setDownloading(true);
    setError('');
    try {
      const response = await authFetch(`${HOST_ADDRESS}/api/custom/apps/${encodeURIComponent(appId)}/ui/archive?version=${encodeURIComponent(version)}`, {
        signal: controller.signal,
      });
      if (response.status === 409 && onVersionConflict) {
        toast(t('customIFCreate.cloudFilesVersionChanged'));
        await onVersionConflict();
        return;
      }
      if (!response.ok) {
        const body = await response.json().catch(() => null) as { message?: string } | null;
        throw new Error(body?.message || t('customIFCreate.cloudFilesDownloadFailed'));
      }
      const blob = await response.blob();
      controller.signal.throwIfAborted();
      if (request.current !== controller) return;
      if (downloadUrl.current) URL.revokeObjectURL(downloadUrl.current);
      if (revokeTimer.current !== null) window.clearTimeout(revokeTimer.current);
      const url = URL.createObjectURL(blob);
      downloadUrl.current = url;
      const link = document.createElement('a');
      link.href = url;
      link.download = `${appId}-${version}.zip`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      revokeTimer.current = window.setTimeout(() => {
        URL.revokeObjectURL(url);
        if (downloadUrl.current === url) downloadUrl.current = null;
        revokeTimer.current = null;
      }, 1000);
    } catch (downloadError) {
      if (controller.signal.aborted || request.current !== controller) return;
      const detail = downloadError instanceof Error ? downloadError.message : '';
      setError(detail || t('customIFCreate.cloudFilesDownloadFailed'));
    } finally {
      if (request.current === controller) {
        request.current = null;
        setDownloading(false);
      }
    }
  };

  return <div className={styles.cloudUiDownload}>
    <div className={styles.cloudUiDownloadActions}>
      <button type="button" className={styles.smallBtn} disabled={disabled || downloading} onClick={() => void download()}>
        <span className={styles.btnLabel}><HiOutlineDownload aria-hidden="true" /><span>{t(downloading ? 'customIFCreate.cloudFilesDownloading' : 'customIFCreate.cloudFilesDownload')}</span></span>
      </button>
      {downloading && <button type="button" className={styles.smallBtn} onClick={() => request.current?.abort()}>{t('common.cancel')}</button>}
    </div>
    {downloading && <span className={styles.cloudUiDownloadHint} role="status">{t('customIFCreate.cloudFilesDownloadHint')}</span>}
    {error && <span className={styles.cloudUiFilesError} role="alert">{error}</span>}
  </div>;
}
