import { useEffect, useRef, useState } from 'react';
import { Alert, Button, Modal } from 'antd';
import { useTranslation } from 'react-i18next';
import hostedGameApi from '../../api/hostedGameApi';
import HostedMetadataFields, { type HostedMetadata } from './HostedMetadataFields';
import { hostedError, unwrapHosted } from './hostedSettings';
import { useAuthStore } from '../../store/useAuthStore';
import { useHostedLeaveGuard } from './useHostedLeaveGuard';
import { HostedCreationIssue, HostedCreationSession } from './hostedCreation';
import styles from '../HostedGames.module.css';

export default function HostedCreateDialog({ accountId, onCancel, onCreated }: {
  accountId: number; onCancel: () => void; onCreated: (appId: string) => void;
}) {
  const { t } = useTranslation();
  const [session] = useState(() => new HostedCreationSession(accountId));
  const [value, setValue] = useState<HostedMetadata>(session.form);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const lock = useRef(false);
  const alive = useRef(true);
  const beforeLeave = useHostedLeaveGuard(!!value.title || !!value.audienceType || value.tagIds.length > 0, busy);
  useEffect(() => { alive.current = true; return () => { alive.current = false; }; }, []);
  const enterSettings = (appId: string) => beforeLeave(() => { session.clear(); onCreated(appId); }, true);
  const create = async () => {
    if (lock.current) return;
    const title = value.title.trim();
    if (!title || title.length > 80) { setError(t('hostedCreate.titleRequired')); return; }
    lock.current = true; setBusy(true); setError('');
    const current = () => alive.current && useAuthStore.getState().user?.user.id === accountId;
    const requireCurrentAccount = () => { if (!current()) throw new Error('Creation account changed'); };
    try {
      session.updateForm(value);
      const appId = await session.submit({
        create: async payload => { requireCurrentAccount(); return unwrapHosted((await hostedGameApi.create(payload)).data); },
        settings: async appId => { requireCurrentAccount(); return unwrapHosted((await hostedGameApi.settings(appId)).data); },
        save: async (appId, payload) => { requireCurrentAccount(); return unwrapHosted((await hostedGameApi.saveSettings(appId, payload)).data); },
      });
      if (current()) enterSettings(appId);
    } catch (error) {
      if (!current()) return;
      setError(error instanceof HostedCreationIssue ? t(error.translationKey) : hostedError(error));
      lock.current = false;
    } finally { if (current()) setBusy(false); }
  };
  const cancel = () => {
    if (lock.current) return;
    beforeLeave(() => {
      if (!session.pending && !session.appId) session.clear();
      onCancel();
    });
  };
  return <Modal className={styles.createDialog} title={t('hostedCreate.title')} open onCancel={cancel} onOk={() => void create()} okText={t(session.appId ? 'hostedCreate.saveAndContinue' : session.pending || error ? 'hostedCreate.retry' : 'hostedCreate.submit')} cancelText={t('hostedCreate.cancel')} confirmLoading={busy} closable={!busy} maskClosable={!busy} keyboard={!busy} cancelButtonProps={{ disabled: busy }}>
    <HostedMetadataFields value={value} onChange={next => { session.updateForm(next); setValue(next); setError(''); }} disabled={busy} />
    {session.pending && !busy && <Alert type="warning" showIcon title={t('hostedCreate.pendingTitle')} description={t('hostedCreate.pendingHint')} />}
    {session.appId && <Alert type="info" showIcon title={t('hostedCreate.createdTitle')} description={t('hostedCreate.createdHint', { appId: session.appId })} action={<Button disabled={busy} onClick={() => session.appId && enterSettings(session.appId)}>{t('hostedCreate.enterSettings')}</Button>} />}
    {error && <Alert type="error" showIcon title={error} />}
  </Modal>;
}
