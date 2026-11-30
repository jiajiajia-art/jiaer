import { useEffect, useRef, useState } from 'react';
import { Alert, Button, Spin, message } from 'antd';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useAuthStore } from '../../store/useAuthStore';
import { HOST_ADDRESS } from '../../config';
import { authFetch } from '../../api/base';
import gameTagsApi from '../../api/gameTags/gameTagsApi';
import hostedGameApi, { type OrdinaryWorkflowState, type HostedSettingsDraft } from '../../api/hostedGameApi';
import GameAction from '../../api/rpgGame/gameAction';
import PublishSettingsModal, { type PublishSubmitPayload } from '../../components/CommonModal/PublishSettingsModal';
import HostedMetadataFields from './HostedMetadataFields';
import HostedCopyButton from './HostedCopyButton';
import CustomUiUploadPanel from '../../components/CustomUiUploadPanel';
import uploadStyles from '../CustomIFCreate.module.css';
import styles from '../HostedGames.module.css';
import workspace from '../DeveloperWorkspace.module.css';
import DeveloperThemeProvider from '../../components/Layout/DeveloperThemeProvider';
import Navbar from '../../components/Layout/Navbar';
import DeveloperPageHeader from '../../components/Layout/DeveloperPageHeader';
import { useHostedLeaveGuard } from './useHostedLeaveGuard';
import { isPublishPendingReview } from '../../lib/publishReview';
import { hostedError } from './hostedSettings';
import { Check } from 'lucide-react';
import {
  canAdvanceOrdinaryStep,
  canJumpToOrdinaryWorkflowStep,
  initialOrdinaryWorkflowStep,
  isOrdinaryTestCompleted,
  ordinaryWorkflowCompletion,
  ordinaryWorkflowNavigation,
  ordinaryWorkflowSteps,
  isOrdinaryDraftDirty,
  shouldAdoptOrdinaryQueryAppId,
  ordinaryWorkflowStepAfterUpload,
  type OrdinaryWorkflowStep,
} from './ordinaryWorkflow';
import { normalizeDescriptionForSave } from '../../utils/gameDescriptionHtml';

const DRAFT_KEY = 'customif_draft_appId';
const AUTO_SAVE_DELAY_MS = 500;

type OrdinaryDraft = Pick<HostedSettingsDraft, 'title' | 'description' | 'audienceType' | 'tagIds'>;

function draftFromState(state: OrdinaryWorkflowState): OrdinaryDraft {
  return {
    title: state.title,
    description: state.description,
    audienceType: state.audienceType,
    tagIds: state.tagIds,
  };
}

export default function OrdinaryCustomSettingsPage() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const accountId = useAuthStore(state => state.isAuthenticated ? state.user?.user.id : undefined);
  const queryAppId = searchParams.get('appId') || '';
  const [appId, setAppId] = useState(queryAppId);
  const [settings, setSettings] = useState<OrdinaryWorkflowState | null>(null);
  const [draft, setDraft] = useState<OrdinaryDraft>({ title: '', description: '', audienceType: null, tagIds: [] });
  const [savedDraft, setSavedDraft] = useState<OrdinaryDraft | null>(null);
  const [step, setStep] = useState<OrdinaryWorkflowStep>(() => initialOrdinaryWorkflowStep(searchParams.get('step')));
  const [loading, setLoading] = useState(Boolean(queryAppId));
  const [loadError, setLoadError] = useState('');
  const [saveError, setSaveError] = useState('');
  const [autoSaving, setAutoSaving] = useState(false);
  const [uploadBusy, setUploadBusy] = useState(false);
  const [pendingUpload, setPendingUpload] = useState(false);
  const [packageStateUncertain, setPackageStateUncertain] = useState(false);
  const [confirmingTest, setConfirmingTest] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [publishFormBusy, setPublishFormBusy] = useState(false);
  const [retry, setRetry] = useState(0);
  const alive = useRef(true);
  const testLock = useRef(false);
  const publishLock = useRef(false);
  const draftRef = useRef(draft);
  draftRef.current = draft;

  const dirty = isOrdinaryDraftDirty(draft, savedDraft);
  const testCompleted = !!settings && !packageStateUncertain && isOrdinaryTestCompleted(settings);
  const operationInProgress = autoSaving || uploadBusy || confirmingTest || publishing || publishFormBusy;
  const editorDisabled = uploadBusy || confirmingTest || publishing || publishFormBusy;
  const beforeLeave = useHostedLeaveGuard(dirty || pendingUpload, operationInProgress);
  const actionsDisabled = operationInProgress || dirty || packageStateUncertain;

  useEffect(() => {
    if (shouldAdoptOrdinaryQueryAppId(queryAppId, appId)) setAppId(queryAppId);
  }, [queryAppId, appId]);

  const refresh = async (targetAppId = appId, signal?: AbortSignal) => {
    if (!targetAppId) {
      setSettings(null);
      setSavedDraft(null);
      setLoading(false);
      return;
    }
    const data = (await hostedGameApi.ordinaryWorkflow(targetAppId, signal)).data.data;
    if (!data || data.appId !== targetAppId) throw new Error('作品标识不匹配，请刷新');
    const nextDraft = draftFromState(data);
    if (!alive.current) return;
    setSettings(data);
    setDraft(nextDraft);
    setSavedDraft(nextDraft);
    setPackageStateUncertain(false);
    if (!data.packageUploaded && (step === 'test' || step === 'publish')) {
      setStep('package');
      setSearchParams({ developer: '1', appId: targetAppId, step: 'package' }, { replace: true });
    }
  };

  useEffect(() => {
    if (!accountId) return;
    const controller = new AbortController();
    alive.current = true;
    setLoading(Boolean(appId));
    setLoadError('');
    void refresh(appId, controller.signal)
      .catch(error => { if (!controller.signal.aborted) setLoadError(hostedError(error)); })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => {
      alive.current = false;
      controller.abort();
    };
  }, [accountId, appId, retry]);

  const ensureAppId = async () => {
    if (appId) return appId;
    const response = await authFetch(`${HOST_ADDRESS}/api/custom/apps/create-empty`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        title: draft.title.trim() || 'Custom App',
        audienceType: draft.audienceType || undefined,
        tagIds: draft.tagIds,
      }),
    });
    if (!response.ok) throw new Error(await response.text());
    const data = await response.json();
    const id = String(data?.appId || data?.data?.appId || '');
    if (!id) throw new Error('创建游戏失败，未返回作品标识');
    setAppId(id);
    setSearchParams({ developer: '1', appId: id, step }, { replace: true });
    try { localStorage.setItem(DRAFT_KEY, id); } catch {}
    return id;
  };

  const saveMetadata = async (id: string, value = draft) => {
    const title = value.title.trim();
    if (!title) throw new Error('请输入游戏名称');
    const response = await authFetch(`${HOST_ADDRESS}/api/custom/apps/${encodeURIComponent(id)}/meta/update`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        title,
        description: normalizeDescriptionForSave(value.description || '', HOST_ADDRESS),
      }),
    });
    if (!response.ok) throw new Error(await response.text());
    const tags = await gameTagsApi.setGameTagsForGame({
      fileId: id,
      tagIds: value.tagIds,
      ...(value.audienceType ? { audienceType: value.audienceType } : {}),
    });
    if (!tags.data.success) throw new Error(tags.data.message || '作品分类保存失败');
  };

  useEffect(() => {
    if (!draft.title.trim() || !dirty || operationInProgress) return;
    const snapshot = structuredClone(draft);
    const timer = window.setTimeout(async () => {
      if (uploadBusy || confirmingTest || publishing || publishFormBusy) return;
      setAutoSaving(true);
      setSaveError('');
      try {
        const id = await ensureAppId();
        await saveMetadata(id, snapshot);
        if (JSON.stringify(draftRef.current) === JSON.stringify(snapshot)) await refresh(id);
      } catch (error) {
        setSaveError(hostedError(error));
        message.error(hostedError(error));
      } finally {
        setAutoSaving(false);
      }
    }, AUTO_SAVE_DELAY_MS);
    return () => window.clearTimeout(timer);
  }, [draft, dirty, operationInProgress, uploadBusy, confirmingTest, publishing, publishFormBusy]);

  const refreshAfterUpload = async (uploadedAppId = appId) => {
    try {
      await refresh(uploadedAppId);
      setPackageStateUncertain(false);
      setSaveError('');
      const nextStep = ordinaryWorkflowStepAfterUpload(step, true);
      if (nextStep !== step) {
        setStep(nextStep);
        setSearchParams({ developer: '1', appId: uploadedAppId, step: nextStep }, { replace: true });
      }
    } catch (error) {
      setSaveError(hostedError(error));
    }
  };

  const completeTest = async () => {
    if (!settings?.draftVersion || actionsDisabled || testCompleted || testLock.current) return;
    testLock.current = true;
    setConfirmingTest(true);
    setSaveError('');
    const version = settings.draftVersion;
    try {
      const response = await hostedGameApi.completeOrdinaryTest(appId, version);
      const completion = response.data.data;
      if (!completion || completion.version !== version) throw new Error('游戏包版本不匹配，请重新加载后重试');
      setSettings(previous => previous ? { ...previous, testCompletion: completion } : previous);
      message.success('当前版本已确认测试完成，可以进入发布上线');
    } catch (error) {
      setSaveError(hostedError(error));
      message.error(hostedError(error));
      await refreshAfterUpload();
    } finally {
      testLock.current = false;
      setConfirmingTest(false);
    }
  };

  const publish = async (payload: PublishSubmitPayload) => {
    if (!settings?.packageUploaded || !testCompleted || publishLock.current || publishing) {
      message.error(!settings?.packageUploaded ? '请先上传游戏包' : '请先确认当前游戏包测试完成');
      return;
    }
    publishLock.current = true;
    setPublishing(true);
    try {
      const id = await ensureAppId();
      await saveMetadata(id, {
        ...draft,
        description: payload.description,
        tagIds: payload.tagIds,
        audienceType: payload.audienceType ?? draft.audienceType,
      });
      const response = await GameAction.publishGame({
        fileId: id,
        priceAmount: 0,
        description: payload.description || '',
        versionNotes: payload.versionNotes,
        notifyFavoritedUsers: payload.notifyFavoritedUsers,
        audienceType: payload.audienceType,
      });
      if (!response.data.success) throw new Error(response.data.message || '提交发布审核失败');
      message.success(response.data.message?.trim() || (isPublishPendingReview(response.data)
        ? '已提交审核，通过后才会公开'
        : '发布成功'));
      beforeLeave(() => navigate('/developer/ordinary-games'), true);
    } catch (error) {
      message.error(hostedError(error));
    } finally {
      publishLock.current = false;
      setPublishing(false);
    }
  };

  const stepIndex = ordinaryWorkflowSteps.findIndex(item => item.key === step);
  const navigation = ordinaryWorkflowNavigation(step);
  const basicInfoSaved = !!savedDraft && !dirty && !!draft.title.trim();
  const completedSteps = ordinaryWorkflowCompletion({
    basicInfoSaved,
    packageUploaded: !!settings?.packageUploaded,
    testCompleted,
    reviewStatus: settings?.reviewStatus || '',
    published: !!settings?.isPublished,
  });

  const changeStep = (next: OrdinaryWorkflowStep) => {
    setStep(next);
    setSearchParams({ developer: '1', ...(appId ? { appId } : {}), step: next }, { replace: true });
  };

  const advance = () => {
    if (operationInProgress) return;
    if (!canAdvanceOrdinaryStep(step, {
      dirty,
      basicInfoSaved,
      packageUploaded: !!settings?.packageUploaded,
      testCompleted,
    })) {
      message.warning(dirty ? '请先保存当前修改，再继续下一步' : step === 'test' ? '请先确认当前版本测试完成，再继续下一步' : '请先完成游戏包上传，再继续下一步');
      return;
    }
    const next = ordinaryWorkflowSteps[stepIndex + 1];
    if (next) beforeLeave(() => changeStep(next.key));
  };

  const goBack = () => {
    const previous = ordinaryWorkflowSteps[stepIndex - 1];
    if (previous) beforeLeave(() => changeStep(previous.key));
  };

  if (!accountId) {
    return <DeveloperThemeProvider><div className={`${styles.page} ${workspace.page}`}><Navbar /><main className={`${styles.main} ${workspace.main}`}><Alert type="info" title="请先登录后管理游戏" /></main></div></DeveloperThemeProvider>;
  }

  return <DeveloperThemeProvider>
    <div className={`${styles.page} ${workspace.page} ${styles.settingsPage}`}>
      <Navbar beforeLeaveAction={beforeLeave} />
      <main className={`${styles.main} ${workspace.main}`}>
        <DeveloperPageHeader
          title={settings?.title || (appId ? '编辑普通自定义游戏' : '创建普通自定义游戏')}
          description="配置基本信息、上传游戏包、完成测试后，再提交发布审核。"
          onBack={() => beforeLeave(() => navigate('/developer/ordinary-games'))}
          actions={<>{appId && <HostedCopyButton text={appId} />}<Button disabled={operationInProgress || loading} onClick={() => setRetry(value => value + 1)}>重新加载</Button></>}
        />
        {loading ? <div className={styles.loading}><Spin /></div> : loadError ? <Alert type="error" showIcon title="普通自定义游戏加载失败" description={loadError} action={<Button onClick={() => setRetry(value => value + 1)}>重试</Button>} /> : <div className={styles.sections}>
          {saveError && <Alert type="error" showIcon title="操作未完成" description={saveError} />}
          {packageStateUncertain && <Alert type="warning" showIcon title="请确认云端游戏包状态" description="上传已取消或未完成，云端版本可能已变化。请重新加载后再测试或发布。" />}
          <nav className={`${styles.workflowProgress} ${styles.ordinaryWorkflowProgress}`} aria-label="作品配置进度">
            {ordinaryWorkflowSteps.map((item, index) => {
              const complete = completedSteps[item.key];
              const current = item.key === step;
              const canJump = canJumpToOrdinaryWorkflowStep(step, item.key, completedSteps);
              return <button key={item.key} type="button" className={`${styles.workflowStep} ${current ? styles.workflowCurrent : complete ? styles.workflowComplete : styles.workflowPending}`} aria-current={current ? 'step' : undefined} disabled={!canJump || operationInProgress} onClick={() => beforeLeave(() => changeStep(item.key))}>
                <span>{String(index + 1).padStart(2, '0')}</span><strong>{item.label}</strong>{complete && <Check className={styles.workflowCheck} size={15} aria-hidden="true" />}
              </button>;
            })}
          </nav>

          {step === 'basic' && <section className={styles.card}>
            <div className={styles.workflowHeading}><span>01</span><h2>基本信息</h2></div>
            <HostedMetadataFields
              value={draft}
              description={draft.description || ''}
              disabled={editorDisabled}
              onDescriptionChange={description => setDraft(previous => ({ ...previous, description }))}
              onChange={metadata => setDraft(previous => ({ ...previous, ...metadata }))}
            />
          </section>}

          {step === 'package' && <section className={styles.card}>
            <div className={styles.workflowHeading}><span>02</span><h2>游戏包管理</h2></div>
            <p className={styles.workflowStatus}>{settings?.packageUploaded ? `已上传游戏包，草稿版本 ${settings.draftVersion || '待识别'}` : '尚未上传游戏包'}</p>
            <p className={styles.help}>先保存基本信息，再上传或更新用于测试与发布的游戏包。</p>
            <div className={`${uploadStyles.pageRoot} ${uploadStyles.developerPageRoot} ${uploadStyles.embeddedUpload}`}>
              <CustomUiUploadPanel
                appId={appId}
                title={draft.title}
                description={normalizeDescriptionForSave(draft.description || '', HOST_ADDRESS)}
                isEditMode={Boolean(appId)}
                allowMetadataOnly={false}
                includeMetadata={false}
                disabled={dirty || packageStateUncertain || publishing}
                showTestButton={false}
                showProgressNavigation={false}
                ensureAppId={ensureAppId}
                onAppIdChange={setAppId}
                onBeforeUpload={() => { if (!draft.title.trim()) throw new Error('请先填写游戏名称'); }}
                onSaveMetadata={id => saveMetadata(id)}
                onBusyChange={setUploadBusy}
                onPendingChange={setPendingUpload}
                onUploadStart={() => setPackageStateUncertain(true)}
                onUploadSuccess={id => void refreshAfterUpload(id)}
                onUploadDismiss={() => navigate('/developer/ordinary-games')}
              />
            </div>
          </section>}

          {step === 'test' && <section className={`${styles.card} ${styles.workflowTestCard}`}>
            <div>
              <div className={styles.workflowHeading}><span>03</span><h2>开始测试</h2></div>
              <p className={styles.workflowStatus}>{settings?.packageUploaded ? '游戏包已就绪，可以启动创作者测试。' : '请先完成游戏包上传。'}</p>
              <p className={styles.help} role="status">{testCompleted ? `当前版本 ${settings?.draftVersion} 已确认测试完成。` : '完成当前版本测试后，请点击“测试完成”；上传新版本后需重新确认。'}</p>
            </div>
            <div className={styles.workflowTestActions}>
              <Button type="primary" disabled={actionsDisabled || !settings?.packageUploaded} onClick={() => beforeLeave(() => navigate(`/customif/${encodeURIComponent(appId)}?testMode=creator`))}>开始测试</Button>
              <Button type="primary" loading={confirmingTest} disabled={actionsDisabled || !settings?.packageUploaded || !settings.draftVersion || testCompleted} onClick={() => void completeTest()}>{testCompleted ? '已完成测试' : '测试完成'}</Button>
            </div>
          </section>}

          {step === 'publish' && testCompleted && <section className={styles.card}>
            <div className={styles.workflowHeading}><span>04</span><h2>发布上线</h2></div>
            <PublishSettingsModal
              isOpen
              inline
              onClose={() => undefined}
              onPublish={publish}
              hideDraftSave
              fileId={appId}
              publishing={publishing}
              reviewPending={['pending_review', 'update_pending_review'].includes(settings?.reviewStatus || '')}
              onBusyChange={setPublishFormBusy}
              onCoverUploaded={() => void refreshAfterUpload()}
            />
          </section>}

          <div className={styles.workflowNavigation}>
            {navigation.showPrevious && <Button type="primary" disabled={operationInProgress} onClick={goBack}>上一步</Button>}
            <span>{stepIndex + 1} / {ordinaryWorkflowSteps.length}</span>
            {navigation.showNext && <Button type="primary" disabled={operationInProgress || !canAdvanceOrdinaryStep(step, { dirty, basicInfoSaved, packageUploaded: !!settings?.packageUploaded, testCompleted })} onClick={advance}>下一步</Button>}
          </div>
        </div>}
      </main>
    </div>
  </DeveloperThemeProvider>;
}
