/**
 * 功能注释：作品详情页剧本存档选择（本地/云）。
 * - load：继续游戏，只列已有档
 * - new：开新局选写入位；已有进度右侧为「读取」，空位为「在此开新」
 */
import React, { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { authModalStore } from '../../store/useAuthStore';
import {
  buildRomanceNewGameSlots,
  defaultRomanceCloudQuota,
  listRomanceCloudSaves,
  listRomanceLocalSaves,
  romanceCloudCanCreate,
  type RomanceDetailCloudQuota,
  type RomanceDetailSaveRow,
} from '../../utils/romanceDetailSaves';
import styles from './RomanceDetailSavePicker.module.css';

export type RomanceDetailSavePickerMode = 'load' | 'new';
export type RomanceDetailSaveTarget = {
  channel: 'local' | 'cloud';
  slotId: string;
  /** 功能注释：load 读取已有进度；new 在空位开新局 */
  intent: 'load' | 'new';
};

type Tab = 'local' | 'cloud';

type Props = {
  open: boolean;
  fileId: string;
  mode: RomanceDetailSavePickerMode;
  authToken?: string | null;
  onClose: () => void;
  onSelect: (target: RomanceDetailSaveTarget) => void;
};

const RomanceDetailSavePicker: React.FC<Props> = ({
  open,
  fileId,
  mode,
  authToken,
  onClose,
  onSelect,
}) => {
  const [tab, setTab] = useState<Tab>('local');
  const [local, setLocal] = useState<RomanceDetailSaveRow[]>([]);
  const [cloud, setCloud] = useState<RomanceDetailSaveRow[]>([]);
  const [quota, setQuota] = useState<RomanceDetailCloudQuota | null>(null);
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const isNew = mode === 'new';
  const loggedIn = !!String(authToken || '').trim();

  useEffect(() => {
    if (!open) return;
    setTab('local');
    setErr(null);
    let cancelled = false;
    void (async () => {
      setLoading(true);
      try {
        const locals = await listRomanceLocalSaves(fileId);
        if (cancelled) return;
        setLocal(locals);
        if (loggedIn) {
          const { items, quota: q } = await listRomanceCloudSaves(fileId, String(authToken));
          if (cancelled) return;
          setCloud(items);
          setQuota(q);
        } else {
          setCloud([]);
          setQuota(null);
        }
      } catch (e) {
        if (!cancelled) {
          setErr(e instanceof Error ? e.message : '存档列表加载失败');
          setLocal([]);
          setCloud([]);
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [open, fileId, authToken, loggedIn, mode]);

  const quotaView = quota ?? defaultRomanceCloudQuota();
  const localRows = useMemo(
    () => (isNew ? buildRomanceNewGameSlots(local, quotaView.limit) : local.filter((r) => r.occupied)),
    [isNew, local, quotaView.limit],
  );
  const cloudRows = useMemo(
    () => (isNew ? buildRomanceNewGameSlots(cloud, quotaView.limit) : cloud.filter((r) => r.occupied)),
    [isNew, cloud, quotaView.limit],
  );

  if (!open) return null;

  const pick = (channel: 'local' | 'cloud', row: RomanceDetailSaveRow, intent: 'load' | 'new') => {
    if (busyId) return;
    if (
      intent === 'new' &&
      channel === 'cloud' &&
      !row.auto &&
      !romanceCloudCanCreate(quotaView, false)
    ) {
      setErr(`云存档已满（${quotaView.used}/${quotaView.limit}），请删除腾位后再开新局。`);
      return;
    }
    setBusyId(row.id);
    onSelect({ channel, slotId: row.id, intent });
    setBusyId(null);
  };

  const title = isNew ? '选择开局存档' : '读取存档';
  const rows = tab === 'local' ? localRows : cloudRows;

  return createPortal(
    <>
      <div className={styles.overlay} onClick={onClose}>
        <div
          className={styles.modal}
          role="dialog"
          aria-modal="true"
          aria-label={title}
          onClick={(e) => e.stopPropagation()}
        >
          <div className={styles.header}>
            <div className={styles.title}>{title}</div>
            <button type="button" className={styles.closeBtn} onClick={onClose} aria-label="关闭">
              ×
            </button>
          </div>

          {isNew ? (
            <p className={styles.hint}>
              请选择本局进度写入的本地或云存档位。已有存档可在右侧读取；空位可直接开新局。
            </p>
          ) : (
            <p className={styles.hint}>从本地或云端存档继续；开始新游戏不会删除未选中的存档。</p>
          )}

          <div className={styles.tabs} role="tablist" aria-label="存档来源">
            <button
              type="button"
              role="tab"
              aria-selected={tab === 'local'}
              className={`${styles.tab} ${tab === 'local' ? styles.tabActive : ''}`}
              onClick={() => setTab('local')}
            >
              本地存档
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={tab === 'cloud'}
              className={`${styles.tab} ${tab === 'cloud' ? styles.tabActive : ''}`}
              onClick={() => setTab('cloud')}
            >
              云存档
            </button>
          </div>

          {err ? <p className={styles.error}>{err}</p> : null}

          <div className={styles.body}>
            {loading ? <div className={styles.empty}>正在加载游玩进度…</div> : null}

            {!loading && tab === 'cloud' && !loggedIn ? (
              <div className={styles.empty}>
                <div>{isNew ? '登录后可用云存档开新局' : '登录后可读取云存档'}</div>
                <button
                  type="button"
                  className={styles.loginLink}
                  onClick={() => authModalStore.getState().setIsAuthModalOpen(true)}
                >
                  去登录
                </button>
              </div>
            ) : null}

            {!loading && !(tab === 'cloud' && !loggedIn) ? (
              <>
                {isNew && tab === 'cloud' ? (
                  <p className={styles.quota}>
                    手动云存档已用 {quotaView.used} / {quotaView.limit}
                    {quotaView.isMember ? ' · 会员' : ' · 普通'}
                  </p>
                ) : null}
                {rows.length === 0 ? (
                  <div className={styles.empty}>{tab === 'local' ? '本机暂无存档。' : '云端暂无存档。'}</div>
                ) : (
                  <div className={styles.list}>
                    {rows.map((row) => (
                      <div key={`${tab}-${row.id}`} className={styles.item}>
                        <div>
                          <div className={styles.name}>
                            {row.occupied
                              ? row.name
                              : row.auto
                                ? tab === 'cloud'
                                  ? '云端自动存档'
                                  : '自动存档'
                                : '空存档位'}
                          </div>
                          {row.occupied ? (
                            <>
                              {row.summary ? <div className={styles.summary}>{row.summary}</div> : null}
                              {row.hint ? <div className={styles.meta}>{row.hint}</div> : null}
                            </>
                          ) : (
                            <div className={styles.emptyMeta}>空位 · 可直接在此开新局</div>
                          )}
                        </div>
                        <div className={styles.actions}>
                          {isNew && row.occupied ? (
                            <button
                              type="button"
                              disabled={busyId === row.id}
                              className={`${styles.btn} ${styles.btnPrimary}`}
                              onClick={() => pick(tab, row, 'load')}
                            >
                              读取
                            </button>
                          ) : (
                            <button
                              type="button"
                              disabled={busyId === row.id}
                              className={`${styles.btn} ${styles.btnPrimary}`}
                              onClick={() => pick(tab, row, isNew ? 'new' : 'load')}
                            >
                              {isNew ? '在此开新' : '读取'}
                            </button>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </>
            ) : null}
          </div>

          <p className={styles.footer}>
            {isNew
              ? '已有存档点「读取」继续；空位可直接开新局。'
              : '选择后进入游戏；未选中的存档仍会保留。'}
          </p>
        </div>
      </div>
    </>,
    document.body,
  );
};

export default RomanceDetailSavePicker;
