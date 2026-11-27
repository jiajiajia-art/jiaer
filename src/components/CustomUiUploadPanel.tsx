import React, { useEffect, useRef, useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import {
  HiOutlineArchive,
  HiOutlineCheck,
  HiOutlineCloudUpload,
  HiOutlineDocumentText,
  HiOutlineFlag,
  HiOutlineFolder,
  HiOutlinePlay,
  HiOutlineRefresh,
  HiOutlineX,
} from 'react-icons/hi';
import { useNavigate } from 'react-router-dom';
import { HOST_ADDRESS } from '../config';
import { authFetch } from '../api/base';
import UploadProgress from './CreateGame/UploadProgress';
import toast from 'react-hot-toast';
import styles from '../page/CustomIFCreate.module.css';
import { checkCustomUiUploadSize } from '../lib/customUiUploadSize';
import CustomUiArchiveDownload from './CustomUiArchiveDownload';

export type CloudUiFile = {
  path: string;
  size: number;
  uploadedAt: string | null;
};

type CloudUiFilesResponse = {
  version: string | null;
  files: CloudUiFile[];
};

type SourceType = 'single' | 'zip' | 'dir';
type MultiItem = { path: string; file: File; selected: boolean };

export type CustomUiUploadPanelProps = {
  appId: string;
  title: string;
  description: string;
  isEditMode?: boolean;
  allowMetadataOnly?: boolean;
  includeMetadata?: boolean;
  disabled?: boolean;
  showSectionHeader?: boolean;
  showTestButton?: boolean;
  showProgressNavigation?: boolean;
  submitText?: ReactNode;
  ensureAppId?: () => Promise<string>;
  onAppIdChange?: (appId: string) => void;
  onSaveMetadata?: (appId: string) => Promise<void>;
  onUploadSuccess?: (appId: string) => void | Promise<void>;
  onBusyChange?: (busy: boolean) => void;
  onPendingChange?: (pending: boolean) => void;
  onBeforeUpload?: () => void;
  onUploadStart?: () => void;
  onUploadDismiss?: (appId: string) => void;
  onTest?: (appId: string) => void;
  className?: string;
};

const fetchCloudUiFiles = async (appId: string): Promise<CloudUiFilesResponse> => {
  const response = await authFetch(`${HOST_ADDRESS}/api/custom/apps/${encodeURIComponent(appId)}/ui/files`);
  if (!response.ok) throw new Error(await response.text());
  const payload = await response.json() as { version?: unknown; files?: unknown };
  const files = Array.isArray(payload.files)
    ? payload.files.filter((file): file is CloudUiFile => (
      typeof file === 'object'
      && file !== null
      && typeof (file as { path?: unknown }).path === 'string'
    ))
    : [];
  return {
    version: typeof payload.version === 'string' ? payload.version : null,
    files: files.map((file) => ({
      path: file.path,
      size: Number.isFinite(Number(file.size)) ? Number(file.size) : 0,
      uploadedAt: typeof file.uploadedAt === 'string' ? file.uploadedAt : null,
    })),
  };
};

const formatBytes = (bytes: number) => {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
};

const normalizePath = (value: string) => {
  const parts: string[] = [];
  for (const segment of value.replace(/\\+/g, '/').replace(/^\/+/, '').split('/')) {
    if (!segment || segment === '.') continue;
    if (segment === '..') parts.pop();
    else parts.push(segment);
  }
  return parts.join('/');
};

const guessMime = (name: string) => {
  const extension = name.toLowerCase().split('.').pop() || '';
  return ({
    html: 'text/html',
    js: 'application/javascript',
    css: 'text/css',
    json: 'application/json',
    png: 'image/png',
    jpg: 'image/jpeg',
    jpeg: 'image/jpeg',
    gif: 'image/gif',
    svg: 'image/svg+xml',
    webp: 'image/webp',
    mp3: 'audio/mpeg',
    wav: 'audio/wav',
    ogg: 'audio/ogg',
    ttf: 'font/ttf',
    woff: 'font/woff',
    woff2: 'font/woff2',
  } as Record<string, string>)[extension] || 'application/octet-stream';
};

function FileList({ items, entryPath, onToggle, onSetEntry, disabled = false, readOnly = false }: {
  items: MultiItem[];
  entryPath: string;
  onToggle: (index: number, checked: boolean) => void;
  onSetEntry: (path: string) => void;
  disabled?: boolean;
  readOnly?: boolean;
}) {
  const { t } = useTranslation();
  return (
    <div className={styles.fileList}>
      {items.map((item, index) => (
        <div className={styles.fileRowLine} key={item.path}>
          {!readOnly && <input
            className={styles.fileCheckbox}
            type="checkbox"
            checked={item.selected}
            disabled={disabled}
            onChange={(event) => onToggle(index, event.target.checked)}
          />}
          <span className={styles.filePath}>{item.path}</span>
          <span className={styles.fileSize}>{formatBytes(item.file.size || 0)}</span>
          {!readOnly && /index\.html$/i.test(item.path) && (
            <button
              type="button"
              className={styles.smallBtn}
              disabled={disabled}
              onClick={() => onSetEntry(item.path)}
              aria-pressed={entryPath === item.path}
              title={t('customIFCreate.setAsEntry')}
            >
              <span className={styles.btnLabel}>
                <HiOutlineFlag className={styles.btnIcon} aria-hidden="true" />
                <span>{t('customIFCreate.setAsEntry')}</span>
              </span>
            </button>
          )}
        </div>
      ))}
    </div>
  );
}

export default function CustomUiUploadPanel({
  appId,
  title,
  description,
  isEditMode = false,
  allowMetadataOnly = true,
  includeMetadata = true,
  disabled = false,
  showSectionHeader = true,
  showTestButton = true,
  showProgressNavigation = true,
  submitText,
  ensureAppId,
  onAppIdChange,
  onSaveMetadata,
  onUploadSuccess,
  onBusyChange,
  onPendingChange,
  onBeforeUpload,
  onUploadStart,
  onUploadDismiss,
  onTest,
  className,
}: CustomUiUploadPanelProps) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [sourceType, setSourceType] = useState<SourceType>('single');
  const [multiFiles, setMultiFiles] = useState<MultiItem[]>([]);
  const [singleFile, setSingleFile] = useState<File | null>(null);
  const [entryPath, setEntryPath] = useState('');
  const [multiStats, setMultiStats] = useState({ count: 0, bytes: 0, selCount: 0, selBytes: 0 });
  const [error, setError] = useState('');
  const [cloudUiFiles, setCloudUiFiles] = useState<CloudUiFile[]>([]);
  const [cloudUiVersion, setCloudUiVersion] = useState<string | null>(null);
  const [cloudUiLoading, setCloudUiLoading] = useState(false);
  const [cloudUiError, setCloudUiError] = useState('');
  const [creating, setCreating] = useState(false);
  const [selecting, setSelecting] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [progressText, setProgressText] = useState('');
  const [lastUploadOk, setLastUploadOk] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [dragOver, setDragOver] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const dirRef = useRef<HTMLInputElement>(null);
  const abortRef = useRef<AbortController | null>(null);
  const progressTimerRef = useRef<number | null>(null);
  const startAtRef = useRef<number | null>(null);
  const uploadLock = useRef(false);
  const selectionLock = useRef(false);
  const mounted = useRef(true);
  const cloudRequest = useRef(0);
  const hasPendingFiles = !!(singleFile || multiFiles.length > 0);
  const controlsDisabled = disabled || creating || selecting;
  const isMetaSave = isEditMode && allowMetadataOnly && !hasPendingFiles;

  useEffect(() => {
    onBusyChange?.(creating || selecting);
  }, [creating, selecting, onBusyChange]);

  useEffect(() => {
    onPendingChange?.(hasPendingFiles);
  }, [hasPendingFiles, onPendingChange]);

  useEffect(() => {
    if (!appId) {
      setCloudUiFiles([]);
      setCloudUiVersion(null);
      setCloudUiError('');
      return;
    }
    const request = ++cloudRequest.current;
    setCloudUiLoading(true);
    void fetchCloudUiFiles(appId)
      .then((result) => {
        if (request !== cloudRequest.current) return;
        setCloudUiVersion(result.version);
        setCloudUiFiles(result.files);
        setCloudUiError('');
      })
      .catch((loadError) => {
        if (request !== cloudRequest.current) return;
        console.error('Failed to load cloud game files:', loadError);
        setCloudUiFiles([]);
        setCloudUiVersion(null);
        setCloudUiError(t('customIFCreate.cloudFilesLoadFailed'));
      })
      .finally(() => {
        if (request === cloudRequest.current) setCloudUiLoading(false);
      });
    return () => {
      cloudRequest.current++;
    };
  }, [appId, t]);

  useEffect(() => {
    const needWarn = creating || selecting || hasPendingFiles;
    const onBeforeUnload = (event: BeforeUnloadEvent) => {
      if (needWarn) {
        event.preventDefault();
        event.returnValue = '';
      }
    };
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => window.removeEventListener('beforeunload', onBeforeUnload);
  }, [hasPendingFiles, creating, selecting]);

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      if (progressTimerRef.current) window.clearInterval(progressTimerRef.current);
      abortRef.current?.abort();
    };
  }, []);

  const updateMultiStats = (items: MultiItem[]) => {
    const bytes = items.reduce((sum, item) => sum + (item.file.size || 0), 0);
    const selected = items.filter((item) => item.selected);
    setMultiStats({
      count: items.length,
      bytes,
      selCount: selected.length,
      selBytes: selected.reduce((sum, item) => sum + (item.file.size || 0), 0),
    });
    const candidates = items.filter((item) => /(^|\/)index\.html$/i.test(item.path)).map((item) => item.path);
    setEntryPath(previous => candidates.includes(previous) ? previous : candidates.length === 1 ? candidates[0] : '');
  };

  const changeSourceType = (nextType: SourceType) => {
    if (controlsDisabled || selectionLock.current || uploadLock.current) return;
    setError('');
    setSourceType(nextType);
    setSingleFile(null);
    setMultiFiles([]);
    setEntryPath('');
    setMultiStats({ count: 0, bytes: 0, selCount: 0, selBytes: 0 });
  };

  const startFakeProgress = () => {
    if (progressTimerRef.current) window.clearInterval(progressTimerRef.current);
    startAtRef.current = Date.now();
    setProgress(5);
    setProgressText(t('customIFCreate.uploading'));
    progressTimerRef.current = window.setInterval(() => {
      if (!startAtRef.current) return;
      const elapsed = Date.now() - startAtRef.current;
      setProgress(Math.min(5 + (elapsed / 20_000) * 85, 90));
    }, 120);
  };

  const stopFakeProgress = () => {
    if (progressTimerRef.current) {
      window.clearInterval(progressTimerRef.current);
      progressTimerRef.current = null;
    }
    startAtRef.current = null;
  };

  const ensureAppIdReady = async () => {
    if (appId) return appId;
    if (!ensureAppId) throw new Error(t('customIFCreate.createAppNoId'));
    const id = await ensureAppId();
    if (!id) throw new Error(t('customIFCreate.createAppNoId'));
    onAppIdChange?.(id);
    return id;
  };

  const updateCloudFiles = async (id: string) => {
    const request = ++cloudRequest.current;
    setCloudUiLoading(true);
    try {
      const result = await fetchCloudUiFiles(id);
      if (!mounted.current || request !== cloudRequest.current) return;
      setCloudUiVersion(result.version);
      setCloudUiFiles(result.files);
      setCloudUiError('');
    } catch {
      if (mounted.current && request === cloudRequest.current) setCloudUiError(t('customIFCreate.cloudFilesLoadFailed'));
    } finally {
      if (mounted.current && request === cloudRequest.current) setCloudUiLoading(false);
    }
  };

  const handleZipFile = async (file: File) => {
    if (controlsDisabled || selectionLock.current || uploadLock.current) return;
    selectionLock.current = true;
    setSelecting(true);
    setError('');
    try {
      const { unzipCustomZipBytes } = await import('../lib/unzipCustomZip');
      const output = await unzipCustomZipBytes(new Uint8Array(await file.arrayBuffer()));
      const items: MultiItem[] = Object.keys(output || {}).flatMap((key) => {
        const path = normalizePath(key);
        if (!path) return [];
        const bytes = new Uint8Array(output[key]);
        return [{ path, file: new File([bytes], path.split('/').pop() || 'file', { type: guessMime(path) }), selected: true }];
      });
      if (!mounted.current) return;
      setSourceType('zip');
      setSingleFile(null);
      setMultiFiles(items);
      updateMultiStats(items);
    } catch (uploadError) {
      if (mounted.current) setError(t('customIFCreate.unzipFailed', { message: String((uploadError as Error)?.message || uploadError) }));
    } finally {
      selectionLock.current = false;
      if (mounted.current) setSelecting(false);
    }
  };

  const readDroppedDirectory = async (entry: any, prefix: string): Promise<MultiItem[]> => {
    const results: MultiItem[] = [];
    if (entry.isFile) {
      await new Promise<void>((resolve, reject) => entry.file((file: File) => {
        results.push({ path: normalizePath(prefix + file.name), file, selected: true });
        resolve();
      }, reject));
      return results;
    }
    if (entry.isDirectory) {
      const reader = entry.createReader();
      while (true) {
        const entries = await new Promise<any[]>((resolve, reject) => reader.readEntries(resolve, reject));
        if (!entries.length) break;
        for (const child of entries) results.push(...await readDroppedDirectory(child, `${prefix}${entry.name}/`));
      }
    }
    return results;
  };

  const handleDroppedFiles = async (event: React.DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    setDragOver(false);
    if (controlsDisabled || selectionLock.current || uploadLock.current) return;
    const item = event.dataTransfer.items?.[0];
    const entry = item?.webkitGetAsEntry?.();
    if (entry?.isDirectory) {
      selectionLock.current = true;
      setSelecting(true);
      setError('');
      try {
        const items = await readDroppedDirectory(entry, '');
        if (!mounted.current) return;
        setSourceType('dir');
        setSingleFile(null);
        setMultiFiles(items);
        updateMultiStats(items);
      } catch (readError) {
        if (mounted.current) setError(String((readError as Error)?.message || readError));
      } finally {
        selectionLock.current = false;
        if (mounted.current) setSelecting(false);
      }
      return;
    }
    const file = event.dataTransfer.files?.[0];
    if (!file) return;
    const name = (file.name || '').toLowerCase();
    if (name.endsWith('.zip')) {
      await handleZipFile(file);
    } else if (name.endsWith('.html')) {
      changeSourceType('single');
      setSingleFile(file);
    } else {
      setError(t('customIFCreate.unsupportedDrop'));
    }
  };

  const handleSingleInput = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const input = event.currentTarget;
    if (controlsDisabled || selectionLock.current || uploadLock.current) { input.value = ''; return; }
    const file = input.files?.[0];
    if (!file) {
      input.value = '';
      return;
    }
    const name = (file.name || '').toLowerCase();
    if (name.endsWith('.zip')) {
      await handleZipFile(file);
    } else if (name.endsWith('.html')) {
      changeSourceType('single');
      setSingleFile(file);
    } else {
      setError(t('customIFCreate.unsupportedFileType'));
    }
    input.value = '';
  };

  const handleDirectoryInput = (event: React.ChangeEvent<HTMLInputElement>) => {
    if (controlsDisabled || selectionLock.current || uploadLock.current) { event.currentTarget.value = ''; return; }
    const items = Array.from(event.target.files || []).map((file) => ({
      path: normalizePath((file as File & { webkitRelativePath?: string }).webkitRelativePath || file.name),
      file,
      selected: true,
    }));
    if (!items.length) return;
    setSourceType('dir');
    setError('');
    setSingleFile(null);
    setMultiFiles(items);
    updateMultiStats(items);
    event.currentTarget.value = '';
  };

  const toggleSelect = (index: number, selected: boolean) => {
    setMultiFiles((previous) => {
      const next = previous.map((item, itemIndex) => itemIndex === index ? { ...item, selected } : item);
      updateMultiStats(next);
      return next;
    });
  };

  const selectAll = (selected: boolean) => {
    setMultiFiles((previous) => {
      const next = previous.map((item) => ({ ...item, selected }));
      updateMultiStats(next);
      return next;
    });
  };

  const doUpload = async (metaOnly = false) => {
    setError('');
    if (controlsDisabled || uploadLock.current || selectionLock.current) return;
    try {
      onBeforeUpload?.();
    } catch (validationError) {
      setError(String((validationError as Error)?.message || validationError));
      return;
    }
    if (!metaOnly) {
      if (sourceType === 'single' && !singleFile) {
        setError(t('customIFCreate.uploadIndexHtml'));
        return;
      }
      if (sourceType !== 'single') {
        if (!multiFiles.length) {
          setError(t('customIFCreate.noFilesSelected'));
          return;
        }
        const selected = multiFiles.filter((item) => item.selected);
        if (!selected.length) {
          setError(t('customIFCreate.selectAtLeastOneFile'));
          return;
        }
        if (entryPath && !selected.some((item) => item.path === entryPath)) {
          setError(t('customIFCreate.entryNotSelected', { path: entryPath }));
          return;
        }
      }
    }

    uploadLock.current = true;
    const controller = new AbortController();
    abortRef.current = controller;
    setCreating(true);
    setIsUploading(true);
    setLastUploadOk(false);
    startFakeProgress();
    try {
      const id = await ensureAppIdReady();
      controller.signal.throwIfAborted();
      if (metaOnly) {
        const response = await authFetch(`${HOST_ADDRESS}/api/custom/apps/${id}/meta/update`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ title: title.trim() || t('customIFCreate.defaultGameTitle'), description }),
          signal: controller.signal,
        });
        if (!response.ok) throw new Error(await response.text());
      } else {
        const form = new FormData();
        if (includeMetadata) {
          if (title.trim()) form.append('title', title.trim());
          form.append('description', description);
        }
        if (sourceType === 'single') {
          const file = singleFile!;
          if ((file.size || 0) <= 0) throw new Error(t('customIFCreate.indexHtmlEmpty'));
          const sizeCheck = checkCustomUiUploadSize({ totalBytes: file.size, largestFileBytes: file.size });
          if (!sizeCheck.ok) throw new Error(sizeCheck.message);
          form.append('index', file, file.name || 'index.html');
        } else {
          const selected = multiFiles.filter((item) => item.selected);
          const totalBytes = selected.reduce((sum, item) => sum + (item.file.size || 0), 0);
          const largestFileBytes = selected.reduce((max, item) => Math.max(max, item.file.size || 0), 0);
          const sizeCheck = checkCustomUiUploadSize({ totalBytes, largestFileBytes });
          if (!sizeCheck.ok) throw new Error(sizeCheck.message);
          form.append('mode', 'multi');
          if (entryPath) form.append('entryPath', entryPath);
          selected.forEach((item) => {
            form.append('files[]', item.file, item.path.split('/').pop() || 'file');
            form.append('paths[]', item.path);
          });
        }
        onUploadStart?.();
        let response: Response;
        try {
          response = await authFetch(`${HOST_ADDRESS}/api/custom/apps/${id}/ui/upload`, {
            method: 'POST',
            body: form,
            signal: controller.signal,
          });
        } catch (networkError) {
          if (/failed to fetch|networkerror|load failed/i.test(String((networkError as Error)?.message || networkError))) {
            throw new Error(t('customIFCreate.uploadNetworkFailed'));
          }
          throw networkError;
        }
        if (!response.ok) throw new Error(await response.text());
        await response.json();
        controller.signal.throwIfAborted();
        await updateCloudFiles(id);
      }
      controller.signal.throwIfAborted();
      await onSaveMetadata?.(id);
      await onUploadSuccess?.(id);
      controller.signal.throwIfAborted();
      if (!mounted.current) return;
      setSingleFile(null);
      setMultiFiles([]);
      setEntryPath('');
      setMultiStats({ count: 0, bytes: 0, selCount: 0, selBytes: 0 });
      setLastUploadOk(true);
      setProgressText('');
      setProgress(100);
      stopFakeProgress();
      toast.success(metaOnly ? t('customIFCreate.saveSuccess') : t('customIFCreate.uploadSuccess'));
    } catch (uploadError) {
      if (!mounted.current || controller.signal.aborted) return;
      let message = String((uploadError as Error)?.message || uploadError);
      try {
        const parsed = JSON.parse(message) as { message?: string };
        if (parsed.message) message = parsed.message;
      } catch {}
      setError(message);
      setLastUploadOk(false);
      stopFakeProgress();
      setIsUploading(false);
      toast.error(message || t('customIFCreate.uploadFailed'), { duration: 8000 });
    } finally {
      uploadLock.current = false;
      abortRef.current = null;
      if (mounted.current) {
        stopFakeProgress();
        setCreating(false);
        setConfirmOpen(false);
      }
    }
  };

  const handleCreate = () => {
    if (controlsDisabled || uploadLock.current || selectionLock.current) return;
    if (isMetaSave) {
      void doUpload(true);
      return;
    }
    if (sourceType === 'single') {
      void doUpload();
      return;
    }
    if (!multiFiles.length) {
      setError(t('customIFCreate.selectZipOrDirFirst'));
      return;
    }
    setConfirmOpen(true);
  };

  const handleCancelUpload = () => {
    abortRef.current?.abort();
    abortRef.current = null;
    stopFakeProgress();
    setIsUploading(false);
    setProgress(0);
    setProgressText('');
    toast(t('customIFCreate.uploadCancelled'), { duration: 4000 });
  };

  const dismissUpload = () => {
    setIsUploading(false);
    const id = appId;
    if (id) onUploadDismiss?.(id);
  };

  const testUploadedGame = () => {
    setIsUploading(false);
    const id = appId;
    if (id) {
      if (onTest) onTest(id);
      else navigate(`/customif/${id}?testMode=creator`);
    }
  };

  const renderMultiFiles = (label: string, hint: string) => (
    <div className={styles.fieldBlock}>
      <label className={styles.fieldLabel}>{label}</label>
      <div className={styles.fileRow}>
        <div className={styles.hint}>{hint}</div>
        {multiFiles.length > 0 && (
          <>
            <div className={styles.listActions}>
              <button type="button" className={styles.smallBtn} onClick={() => selectAll(true)} disabled={controlsDisabled}>
                <span className={styles.btnLabel}><HiOutlineCheck className={styles.btnIcon} aria-hidden="true" /><span>{t('customIFCreate.selectAll')}</span></span>
              </button>
              <button type="button" className={styles.smallBtn} onClick={() => selectAll(false)} disabled={controlsDisabled}>
                <span className={styles.btnLabel}><HiOutlineX className={styles.btnIcon} aria-hidden="true" /><span>{t('customIFCreate.selectNone')}</span></span>
              </button>
            </div>
            <div className={styles.fileStats}>
              {entryPath ? t('customIFCreate.fileStatsWithEntry', {
                count: multiStats.count,
                size: formatBytes(multiStats.bytes),
                selectedCount: multiStats.selCount,
                selectedSize: formatBytes(multiStats.selBytes),
                entry: entryPath,
              }) : t('customIFCreate.fileStats', {
                count: multiStats.count,
                size: formatBytes(multiStats.bytes),
                selectedCount: multiStats.selCount,
                selectedSize: formatBytes(multiStats.selBytes),
              })}
            </div>
            {multiFiles.filter((item) => /(^|\/)index\.html$/i.test(item.path)).length > 1 && <div className={styles.hint}>{t('customIFCreate.multipleIndexHtml')}</div>}
            <FileList items={multiFiles} entryPath={entryPath} onToggle={toggleSelect} onSetEntry={setEntryPath} disabled={controlsDisabled} />
          </>
        )}
      </div>
    </div>
  );

  return (
    <>
      <section className={`${styles.formCard} ${className || ''}`}>
        {showSectionHeader && (
          <div className={styles.formCardHead}>
            <h2 className={styles.formCardTitle}>{t('customIFCreate.uploadSectionTitle')}</h2>
            <p className={styles.formCardDesc}>{t('customIFCreate.uploadSectionDesc')}</p>
          </div>
        )}
        <div className={styles.fieldBlock}>
          <div className={styles.uploaderColumn}>
            <div className={styles.seg}>
              {([
                ['single', HiOutlineDocumentText, t('customIFCreate.sourceSingle')],
                ['zip', HiOutlineArchive, t('customIFCreate.sourceZip')],
                ['dir', HiOutlineFolder, t('customIFCreate.sourceDir')],
              ] as const).map(([type, Icon, label]) => (
                <button key={type} type="button" className={`${styles.segBtn} ${sourceType === type ? styles.segBtnActive : ''}`} onClick={() => changeSourceType(type)} disabled={controlsDisabled}>
                  <span className={styles.btnLabel}><Icon className={styles.btnIcon} aria-hidden="true" /><span>{label}</span></span>
                </button>
              ))}
            </div>
            <div
              className={`${styles.dropZoneLarge} ${dragOver ? styles.drag : ''}`}
              aria-busy={selecting}
              onDragOver={(event) => { event.preventDefault(); if (!controlsDisabled) setDragOver(true); }}
              onDragLeave={(event) => { event.preventDefault(); setDragOver(false); }}
              onDrop={(event) => void handleDroppedFiles(event)}
              onClick={(event) => {
                if (controlsDisabled || (event.target as HTMLElement).closest(`.${styles.cardFooter}`)) return;
                if (sourceType === 'dir') dirRef.current?.click();
                else if (fileRef.current) {
                  fileRef.current.accept = sourceType === 'single' ? 'text/html,.html' : '.zip,application/zip';
                  fileRef.current.click();
                }
              }}
            >
              <div className={styles.dropZoneInner}>
                <div className={styles.dropContent}>
                  <div className={styles.dropIconWrapper}>
                    <svg className={styles.dropIcon} fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12" />
                    </svg>
                  </div>
                  <div className={styles.dropHeading}>{t(selecting ? 'common.loading' : 'customIFCreate.dropHeading')}</div>
                  <div className={styles.dropHint}>{t('customIFCreate.dropHint')}</div>
                </div>
              </div>
              <div className={styles.dropListWrapper}>
                <ul className={styles.dropList}>
                  <li>{t('customIFCreate.requirement1')}</li>
                  <li>{t('customIFCreate.requirement2')}</li>
                  <li>{t('customIFCreate.requirement3')}</li>
                  <li>{t('customIFCreate.requirement4')}</li>
                </ul>
              </div>
            </div>
          </div>
        </div>
        <input ref={fileRef} type="file" disabled={controlsDisabled} accept="text/html,.html,.zip,application/zip" className={styles.fileInput} style={{ display: 'none' }} onChange={(event) => void handleSingleInput(event)} />
        {/* @ts-ignore webkitdirectory is supported by Chromium-based browsers. */}
        <input ref={dirRef} type="file" disabled={controlsDisabled} multiple webkitdirectory="true" style={{ display: 'none' }} onChange={handleDirectoryInput} />
        {sourceType === 'zip' && renderMultiFiles(t('customIFCreate.zipFileList'), t('customIFCreate.zipHint'))}
        {sourceType === 'dir' && renderMultiFiles(t('customIFCreate.dirFileList'), t('customIFCreate.dirHint'))}
        {sourceType === 'single' && singleFile && (
          <div className={styles.fieldBlock}>
            <label className={styles.fieldLabel}>{t('customIFCreate.singleFileList')}</label>
            <div className={styles.fileRow}>
              <div className={styles.fileStats}>{t('customIFCreate.singleFileSelected', { name: singleFile.name, size: formatBytes(singleFile.size || 0) })}</div>
              <div className={styles.fileList}>
                <div className={styles.fileRowLine}>
                  <span className={styles.filePath}>index.html</span>
                  <span className={styles.fileSize}>{formatBytes(singleFile.size || 0)}</span>
                  <button type="button" className={styles.smallBtn} disabled={controlsDisabled} onClick={() => { if (fileRef.current) { fileRef.current.accept = 'text/html,.html'; fileRef.current.click(); } }}>
                    <span className={styles.btnLabel}><HiOutlineRefresh className={styles.btnIcon} aria-hidden="true" /><span>{t('customIFCreate.reselect')}</span></span>
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}
        {appId && (
          <div className={styles.cloudUiFilesCard}>
            <div className={styles.cloudUiFilesHeader}>
              <div>
                <h3 className={styles.cloudUiFilesTitle}>{t('customIFCreate.cloudFilesTitle')}</h3>
                <p className={styles.cloudUiFilesMeta}>
                  {cloudUiVersion ? t('customIFCreate.cloudFilesSummary', { version: cloudUiVersion, count: cloudUiFiles.length }) : t('customIFCreate.cloudFilesVersionUnknown')}
                </p>
              </div>
              {cloudUiError
                ? <button type="button" className={styles.smallBtn} disabled={cloudUiLoading || creating} onClick={() => void updateCloudFiles(appId)}>{t('common.retry')}</button>
                : cloudUiVersion && cloudUiFiles.length > 0 && <CustomUiArchiveDownload appId={appId} version={cloudUiVersion} disabled={controlsDisabled || cloudUiLoading} onVersionConflict={() => updateCloudFiles(appId)} />}
            </div>
            {cloudUiLoading ? <div className={styles.cloudUiFilesState}>{t('customIFCreate.cloudFilesLoading')}</div>
              : cloudUiError ? <div className={styles.cloudUiFilesError}>{cloudUiError}</div>
                : cloudUiFiles.length > 0 ? <div className={styles.cloudUiFilesList}>{cloudUiFiles.map((file) => <div className={styles.cloudUiFileRow} key={file.path}><span className={styles.cloudUiFilePath}>{file.path}</span><span className={styles.cloudUiFileSize}>{formatBytes(file.size)}</span></div>)}</div>
                  : <div className={styles.cloudUiFilesState}>{t('customIFCreate.cloudFilesEmpty')}</div>}
          </div>
        )}
      </section>
      {error && <div className={styles.formErrorBanner} role="alert">{error}</div>}
      <div className={styles.formFooter}>
        <div className={styles.actions}>
          <button type="button" onClick={handleCreate} disabled={controlsDisabled || (!allowMetadataOnly && !hasPendingFiles)} className={`${styles.primaryBtn}${isMetaSave ? ` ${styles.primaryBtnMeta}` : ''}`}>
            <span className={styles.btnLabel}>
              {isMetaSave && !creating ? <HiOutlineCheck className={styles.btnIcon} aria-hidden="true" /> : <HiOutlineCloudUpload className={styles.btnIcon} aria-hidden="true" />}
              <span>{creating ? t(isEditMode ? 'customIFCreate.uploadingEdit' : 'customIFCreate.creating') : submitText || (isMetaSave ? t('customIFCreate.saveMeta') : t(isEditMode ? 'customIFCreate.uploadNewVersion' : 'customIFCreate.createAndUpload'))}</span>
            </span>
          </button>
          {showTestButton && appId && lastUploadOk && (
            <button type="button" onClick={testUploadedGame} className={styles.secondaryBtn}>
              <span className={styles.btnLabel}><HiOutlinePlay className={styles.btnIcon} aria-hidden="true" /><span>{t('customIFCreate.startTest')}</span></span>
            </button>
          )}
        </div>
      </div>
      <UploadProgress
        isOpen={isUploading}
        progress={progress}
        progressText={progressText}
        onCancel={handleCancelUpload}
        completed={lastUploadOk && progress >= 100}
        autoCloseOnComplete={false}
        primaryText={t('customIFCreate.uploadComplete')}
        secondaryText={t('customIFCreate.goTestNow')}
        primaryIcon={<HiOutlineCheck />}
        secondaryIcon={<HiOutlinePlay />}
        cancelIcon={<HiOutlineX />}
        onPrimary={dismissUpload}
        onSecondary={showProgressNavigation ? testUploadedGame : undefined}
        cancelText={t('createGame.cancelUpload')}
      />
      {confirmOpen && (
        <div className={styles.confirmOverlay}>
          <div className={styles.confirmCard}>
            <div className={styles.confirmHeader}>{t('customIFCreate.confirmUploadTitle')}</div>
            <div className={styles.confirmBody}>
              <div style={{ marginBottom: 8 }}>
                {entryPath ? t('customIFCreate.confirmUploadBodyWithEntry', { count: multiStats.selCount, size: formatBytes(multiStats.selBytes), entry: entryPath }) : t('customIFCreate.confirmUploadBody', { count: multiStats.selCount, size: formatBytes(multiStats.selBytes) })}
              </div>
              <FileList items={multiFiles.filter((item) => item.selected)} entryPath={entryPath} onToggle={() => undefined} onSetEntry={() => undefined} readOnly />
            </div>
            <div className={styles.confirmFooter}>
              <button type="button" className={styles.btnGhost} onClick={() => setConfirmOpen(false)}><span className={styles.btnLabel}><HiOutlineX className={styles.btnIcon} aria-hidden="true" /><span>{t('common.cancel')}</span></span></button>
              <button type="button" className={styles.btnPrimary} onClick={() => void doUpload()} disabled={creating || multiStats.selCount === 0}><span className={styles.btnLabel}><HiOutlineCloudUpload className={styles.btnIcon} aria-hidden="true" /><span>{t('customIFCreate.confirmUpload')}</span></span></button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
