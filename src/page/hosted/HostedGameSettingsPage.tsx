import { useEffect, useRef, useState } from 'react';
import { Alert, Button, Modal, Spin, message } from 'antd';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import Navbar from '../../components/Layout/Navbar';
import DeveloperThemeProvider from '../../components/Layout/DeveloperThemeProvider';
import MobileBottomNav from '../../components/Layout/MobileBottomNav';
import DeveloperPageHeader from '../../components/Layout/DeveloperPageHeader';
import { useAuthStore } from '../../store/useAuthStore';
import hostedGameApi, { type HostedGameSettings, type HostedSettingsDraft } from '../../api/hostedGameApi';
import GameAction from '../../api/rpgGame/gameAction';
import PublishSettingsModal, { type PublishSubmitPayload } from '../../components/CommonModal/PublishSettingsModal';
import HostedMetadataFields from './HostedMetadataFields';
import HostedCapabilitiesForm from './HostedCapabilitiesForm';
import HostedCopyButton from './HostedCopyButton';
import { buildHostedCopyText } from '../../utils/copyConfigPayload';
import HostedGameActions from './HostedGameActions';
import CustomUiUploadPanel from '../../components/CustomUiUploadPanel';
import uploadStyles from '../CustomIFCreate.module.css';
import { hostedError, isHostedConflict, settingsDraft, unwrapHosted, validateHostedDraft } from './hostedSettings';
import { useHostedLeaveGuard } from './useHostedLeaveGuard';
import { isPublishPendingReview } from '../../lib/publishReview';
import { Check } from 'lucide-react';
import styles from '../HostedGames.module.css';
import workspace from '../DeveloperWorkspace.module.css';
import { canAdvanceHostedStep, canJumpToHostedWorkflowStep, hostedWorkflowCompletion, hostedWorkflowNavigation, hostedWorkflowSteps, initialHostedWorkflowStep, isHostedTestCompleted, type HostedWorkflowStep } from './hostedWorkflow';

const AUTO_SAVE_DELAY_MS = 500;

function SettingsEditor({ appId, accountId }: { appId: string; accountId: number }) {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const [settings, setSettings] = useState<HostedGameSettings | null>(null);
  const [draft, setDraft] = useState<HostedSettingsDraft | null>(null);
  const [step, setStep] = useState<HostedWorkflowStep>(() => initialHostedWorkflowStep(searchParams.get('step')));
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [saveError, setSaveError] = useState('');
  const [validation, setValidation] = useState<string[]>([]);
  const [conflict, setConflict] = useState(false);
  const [saving, setSaving] = useState(false);
  const [retry, setRetry] = useState(0);
  const [published, setPublished] = useState(false);
  const [publicationError, setPublicationError] = useState('');
  const [publishing, setPublishing] = useState(false);
  const [publishFormBusy, setPublishFormBusy] = useState(false);
  const [uploadBusy, setUploadBusy] = useState(false);
  const [pendingUpload, setPendingUpload] = useState(false);
  const [uploadRefreshError, setUploadRefreshError] = useState('');
  const [confirmingTest, setConfirmingTest] = useState(false);
  const [packageStateUncertain, setPackageStateUncertain] = useState(false);
  const [modal, contextHolder] = Modal.useModal();
  const alive = useRef(true);
  const saveLock = useRef(false);
  const testLock = useRef(false);
  const publishLock = useRef(false);
  const allowMobileClick = useRef(false);
  const draftRef = useRef<HostedSettingsDraft | null>(null);
  draftRef.current = draft;
  const dirty = !!settings && !!draft && JSON.stringify(draft) !== JSON.stringify(settingsDraft(settings));
  const operationInProgress = saving || publishing || uploadBusy || confirmingTest || publishFormBusy;
  const editorDisabled = publishing || uploadBusy || confirmingTest || publishFormBusy;
  const reviewPending = !!settings && ['pending_review', 'update_pending_review'].includes(settings.reviewStatus);
  const testCompleted = !!settings && !packageStateUncertain && !uploadRefreshError && isHostedTestCompleted(settings);
  const beforeLeave = useHostedLeaveGuard(dirty || pendingUpload, operationInProgress);
  const actionsDisabled = operationInProgress || dirty || conflict || !!uploadRefreshError || packageStateUncertain;

  useEffect(() => {
    if (settings && step === 'publish' && !testCompleted) {
      setStep('test');
      setSearchParams({ step: 'test' }, { replace: true });
    }
  }, [settings, step, testCompleted, setSearchParams]);

  useEffect(() => {
    const controller = new AbortController();
    alive.current = true;
    setLoading(true); setLoadError(''); setPublished(false); setPublicationError(''); setUploadRefreshError('');
    const current = () => !controller.signal.aborted && useAuthStore.getState().user?.user.id === accountId;
    hostedGameApi.settings(appId, controller.signal).then(response => {
      const data = unwrapHosted(response.data);
      if (data.appId !== appId) throw new Error('作品标识不匹配，请刷新');
      if (current()) { setSettings(data); setDraft(settingsDraft(data)); setConflict(false); setSaveError(''); setValidation([]); setPackageStateUncertain(false); }
    }).catch(error => { if (current()) setLoadError(hostedError(error)); }).finally(() => { if (current()) setLoading(false); });
    hostedGameApi.list(controller.signal).then(response => {
      const games = unwrapHosted(response.data);
      if (current()) setPublished(games.some(game => game.appId === appId && game.isPublished));
    }).catch(error => { if (current()) setPublicationError(hostedError(error)); });
    return () => { alive.current = false; controller.abort(); };
  }, [appId, accountId, retry]);

  const refreshUploadedSettings = async () => {
    const current = () => alive.current && useAuthStore.getState().user?.user.id === accountId;
    try {
      const data = unwrapHosted((await hostedGameApi.settings(appId)).data);
      if (data.appId !== appId) throw new Error('作品标识不匹配，请刷新');
      if (!current()) return;
      const nextDraft = settingsDraft(data);
      setSettings(data);
      setDraft(nextDraft);
      setConflict(false);
      setUploadRefreshError('');
      setPackageStateUncertain(false);
      setSaveError('');
      setValidation([]);
    } catch (error) {
      if (!current()) return;
      setUploadRefreshError(hostedError(error));
    }
  };

  const save = async () => {
    if (!settings || !draft || saveLock.current || operationInProgress || conflict) return;
    const snapshot = structuredClone(draft);
    const errors = validateHostedDraft(snapshot);
    setValidation(errors); setSaveError('');
    if (errors.length) { message.error(errors[0]); return; }
    saveLock.current = true; setSaving(true);
    const current = () => alive.current && useAuthStore.getState().user?.user.id === accountId;
    try {
      const data = unwrapHosted((await hostedGameApi.saveSettings(appId, { ...snapshot, title: snapshot.title.trim(), revision: settings.revision })).data);
      if (data.appId !== appId) throw new Error('保存响应的作品标识不匹配，请重新加载确认');
      if (current()) {
        setSettings(data);
        if (JSON.stringify(draftRef.current) === JSON.stringify(snapshot)) setDraft(settingsDraft(data));
        setConflict(false);
      }
    } catch (error) {
      if (!current()) return;
      if (isHostedConflict(error)) setConflict(true);
      setSaveError(hostedError(error));
      message.error(isHostedConflict(error) ? '草稿版本冲突，本页编辑已保留，请查看页面提示' : hostedError(error));
    } finally {
      saveLock.current = false;
      if (current()) setSaving(false);
    }
  };
  useEffect(() => {
    if (!settings || !draft || loading || conflict || !dirty) return;
    const timer = window.setTimeout(() => { void save(); }, AUTO_SAVE_DELAY_MS);
    return () => window.clearTimeout(timer);
  }, [draft, settings, loading, conflict, dirty]);
  const completeTest = async () => {
    if (!settings?.draftVersion || actionsDisabled || testCompleted || testLock.current) return;
    const version = settings.draftVersion;
    const current = () => alive.current && useAuthStore.getState().user?.user.id === accountId;
    testLock.current = true;
    setConfirmingTest(true);
    setSaveError('');
    try {
      const completion = unwrapHosted((await hostedGameApi.completeTest(appId, version)).data);
      if (completion.version !== version) throw new Error('游戏包版本不匹配，请重新加载后重试');
      if (!current()) return;
      setSettings(previous => previous?.draftVersion === version ? { ...previous, testCompletion: completion } : previous);
      message.success('当前版本已确认测试完成，可以进入发布上线');
    } catch (error) {
      if (!current()) return;
      setSaveError(hostedError(error));
      message.error(hostedError(error));
      if (isHostedConflict(error)) await refreshUploadedSettings();
    } finally {
      testLock.current = false;
      if (current()) setConfirmingTest(false);
    }
  };
  const publish = async (payload: PublishSubmitPayload) => {
    if (!settings || !settings.packageUploaded || publishing || reviewPending || publishLock.current) {
      if (!settings?.packageUploaded) message.error('请先上传游戏包，再提交发布审核');
      return;
    }
    if (!testCompleted) {
      message.error('请先确认当前游戏包测试完成，再提交发布审核');
      return;
    }
    publishLock.current = true;
    let submitted = false;
    setPublishing(true);
    const current = () => alive.current && useAuthStore.getState().user?.user.id === accountId;
    try {
      const response = await GameAction.publishGame({
        fileId: appId,
        priceAmount: 0,
        description: payload.description ?? '',
        versionNotes: payload.versionNotes,
        notifyFavoritedUsers: payload.notifyFavoritedUsers,
        audienceType: payload.audienceType,
      });
      if (!current()) return;
      if (!response.data.success) {
        message.error(response.data.message || '提交发布审核失败');
        return;
      }
      submitted = true;
      message.success(response.data.message?.trim() || (isPublishPendingReview(response.data)
        ? '已提交审核，通过后才会公开'
        : '发布成功'));
      if (isPublishPendingReview(response.data)) {
        setSettings(previous => previous ? { ...previous, reviewStatus: previous.activeVersion ? 'update_pending_review' : 'pending_review' } : previous);
      }
      beforeLeave(() => navigate('/developer/hosted-games/manage'), true);
    } catch (error) {
      if (current()) message.error(hostedError(error));
    } finally {
      if (!submitted) publishLock.current = false;
      if (current()) setPublishing(false);
    }
  };
  const addItem = () => {
    setDraft(previous => previous ? { ...previous, config: { ...previous.config, items: { ...previous.config.items, definitions: [...previous.config.items.definitions, { itemId: '', name: '', enabled: true, price: 0, quantity: 1 }] } } } : previous);
  };
  const deleteItem = (index: number) => {
    setDraft(previous => previous ? { ...previous, config: { ...previous.config, items: { ...previous.config.items, definitions: previous.config.items.definitions.filter((_, itemIndex) => itemIndex !== index) } } } : previous);
  };
  const handleConfigChange = (config: HostedSettingsDraft['config']) => {
    if (!draft) return;
    const nextDraft = { ...draft, config };
    setDraft(nextDraft);
    setValidation(validateHostedDraft(nextDraft));
  };

  const reload = () => {
    if (operationInProgress) return;
    if (!dirty && !pendingUpload) { setRetry(value => value + 1); return; }
    modal.confirm({ title: '放弃本页修改并重新加载？', content: '服务器最新草稿将替换本页编辑。请先记下需要保留的内容；不会覆盖服务器上的修改。', okText: '放弃修改并加载', cancelText: '保留本页编辑', onOk: () => setRetry(value => value + 1) });
  };
  const stepIndex = hostedWorkflowSteps.findIndex(item => item.key === step);
  const navigation = hostedWorkflowNavigation(step);
  const online = published && !!settings?.activeVersion && !!settings.activeConfig;
  const basicInfoSaved = !!settings && !!draft
    && !!draft.title.trim()
    && draft.title === settings.title
    && (draft.description || '') === settings.description
    && draft.audienceType === settings.audienceType
    && JSON.stringify(draft.tagIds) === JSON.stringify(settings.tagIds);
  const savedDraft = settings ? settingsDraft(settings) : null;
  const capabilitiesSaved = !!settings && !!draft && !!savedDraft
    && JSON.stringify(draft.config) === JSON.stringify(savedDraft.config)
    && validateHostedDraft({ ...draft, title: settings.title }).length === 0;
  const completedSteps = hostedWorkflowCompletion({
    basicInfoSaved,
    capabilitiesSaved,
    packageUploaded: !!settings?.packageUploaded,
    testCompleted,
    reviewStatus: settings?.reviewStatus || '',
    published: online,
  });
  const changeStep = (next: HostedWorkflowStep) => {
    if (next === 'publish' && (!testCompleted || actionsDisabled)) return;
    setPendingUpload(false);
    setStep(next);
    setSearchParams({ step: next }, { replace: true });
  };
  const advance = () => {
    if (operationInProgress || packageStateUncertain || uploadRefreshError) return;
    if (!settings || !canAdvanceHostedStep(step, { dirty, packageUploaded: settings.packageUploaded, testCompleted })) {
      message.warning(dirty ? '请先保存当前修改，再继续下一步' : step === 'test' && settings?.packageUploaded ? '请先确认当前版本测试完成，再继续下一步' : '请先上传游戏包，再继续下一步');
      return;
    }
    const next = hostedWorkflowSteps[stepIndex + 1];
    if (next) beforeLeave(() => changeStep(next.key));
  };
  const goBack = () => {
    if (operationInProgress) return;
    const previous = hostedWorkflowSteps[stepIndex - 1];
    if (previous) beforeLeave(() => changeStep(previous.key));
  };
  return <div className={`${styles.page} ${workspace.page} ${styles.settingsPage}`}>
    {contextHolder}
    <Navbar beforeLeaveAction={beforeLeave} />
    <main className={`${styles.main} ${workspace.main}`}>
      <DeveloperPageHeader title={settings?.title || '游戏功能设置'} description="配置游戏信息与接入能力。正式上线需完成发布审核。" onBack={() => beforeLeave(() => navigate('/developer/hosted-games/manage'))} actions={<><HostedCopyButton text={settings ? buildHostedCopyText(settings) : appId} label="复制完整配置" /><Button disabled={operationInProgress || loading} onClick={reload}>重新加载</Button></>} />
      {loading ? <div className={styles.loading}><Spin /></div> : loadError ? <Alert type="error" showIcon title="功能设置加载失败" description={loadError} action={<Button onClick={reload}>重试</Button>} /> : settings && draft && <div className={styles.sections}>
        {uploadRefreshError && <Alert type="warning" showIcon title="游戏包已上传，草稿状态刷新失败" description={uploadRefreshError} action={<Button onClick={reload}>重新加载</Button>} />}
        {packageStateUncertain && !uploadBusy && !uploadRefreshError && <Alert type="warning" showIcon title="请确认云端游戏包状态" description="上传已取消或未完成，云端版本可能已变化。请重新加载后再测试或发布，也可以重试上传。" action={<Button onClick={reload}>重新加载</Button>} />}
        {conflict && <Alert type="warning" showIcon title="草稿已在其他页面更新，本页编辑已保留" description="为避免覆盖他人的修改，已停止保存。可以继续查看并记录本页内容，再明确放弃本页修改并加载服务器最新版本。" action={<Button onClick={reload}>加载最新版本</Button>} />}
        {saveError && <Alert type="error" showIcon title="保存未完成" description={saveError} />}
        {validation.length > 0 && <Alert type="error" showIcon title="请修正以下内容" description={<ul>{validation.map(error => <li key={error}>{error}</li>)}</ul>} />}

        <nav className={styles.workflowProgress} aria-label="作品配置进度">
          {hostedWorkflowSteps.map((item, index) => {
            const complete = completedSteps[item.key];
            const current = index === stepIndex;
            const canJump = canJumpToHostedWorkflowStep(step, item.key, completedSteps);
            return <button
              key={item.key}
              type="button"
              className={`${styles.workflowStep} ${current ? styles.workflowCurrent : complete ? styles.workflowComplete : styles.workflowPending}`}
              aria-current={current ? 'step' : undefined}
              aria-label={`${item.label}${complete ? '，已完成' : ''}`}
              disabled={!canJump || operationInProgress}
              onClick={() => beforeLeave(() => changeStep(item.key))}
            >
              <span>{String(index + 1).padStart(2, '0')}</span><strong>{item.label}</strong>
              {complete && <Check className={styles.workflowCheck} size={15} aria-hidden="true" />}
            </button>;
          })}
        </nav>

        {step === 'basic' && <section className={styles.card}>
          <div className={styles.workflowHeading}><span>01</span><h2>基本信息</h2></div>
          <HostedMetadataFields value={draft} disabled={editorDisabled} description={draft.description || ''} onDescriptionChange={description => setDraft({ ...draft, description })} onChange={metadata => setDraft({ ...draft, ...metadata })} />
        </section>}

        {step === 'capabilities' && <section className={`${styles.card} ${styles.workflowSection}`} aria-labelledby="hosted-capabilities-title">
          <div className={styles.workflowHeading}><span>02</span><h2 id="hosted-capabilities-title">功能配置</h2></div>
          <HostedCapabilitiesForm value={draft.config} disabled={editorDisabled} onAddItem={addItem} onDeleteItem={deleteItem} onChange={handleConfigChange} />
        </section>}

        {step === 'package' && <section className={styles.card}>
          <div className={styles.workflowHeading}><span>03</span><h2>游戏包管理</h2></div>
          <p className={styles.workflowStatus}>{settings.packageUploaded ? `已上传游戏包，草稿版本 ${settings.draftVersion || '待识别'}` : '尚未上传游戏包'}</p>
          <p className={styles.help}>先保存基本信息和功能配置，再上传或更新用于测试与发布的游戏包。</p>
          <div className={`${uploadStyles.pageRoot} ${uploadStyles.developerPageRoot} ${uploadStyles.embeddedUpload}`}>
            <CustomUiUploadPanel
              appId={appId}
              title={settings.title}
              description={settings.description}
              isEditMode
              allowMetadataOnly={false}
              includeMetadata={false}
              disabled={dirty || conflict || !!uploadRefreshError || saving || publishing}
              showTestButton={false}
              showProgressNavigation={false}
              onBusyChange={setUploadBusy}
              onPendingChange={setPendingUpload}
              onUploadStart={() => setPackageStateUncertain(true)}
              onUploadSuccess={refreshUploadedSettings}
            />
          </div>
        </section>}

        {step === 'test' && <section className={`${styles.card} ${styles.workflowTestCard}`}>
          <div>
            <div className={styles.workflowHeading}><span>04</span><h2>开始测试</h2></div>
            <p className={styles.workflowStatus}>{settings.packageUploaded ? '游戏包已就绪，可以启动创作者测试。' : '请先完成游戏包上传。'}</p>
            <p className={styles.help}>创作者测试使用草稿配置，不会自动发布上线。</p>
            {settings.packageUploaded && <p className={styles.help} role="status">{testCompleted ? `当前版本 ${settings.draftVersion} 已确认测试完成。` : '完成当前版本测试后，请点击“测试完成”；上传新版本后需重新确认。'}</p>}
          </div>
          <div className={styles.workflowTestActions}>
            <HostedGameActions settings={settings} disabled={actionsDisabled} beforeLeave={beforeLeave} />
            <Button type="primary" loading={confirmingTest} disabled={actionsDisabled || !settings.packageUploaded || !settings.draftVersion || testCompleted} onClick={() => void completeTest()}>{testCompleted ? '已完成测试' : '测试完成'}</Button>
          </div>
        </section>}

        {step === 'publish' && testCompleted && <section className={styles.card}>
          <div className={styles.workflowHeading}><span>05</span><h2>发布上线</h2></div>
          {['rejected', 'update_rejected'].includes(settings.reviewStatus) && <Alert type="warning" showIcon title="审核未通过" description={settings.reviewNotice || '审核反馈暂不可用，请查看站内消息中的审核通知。'} />}
          {publicationError && <Alert type="warning" showIcon title="线上状态读取失败" description={publicationError} />}
          <PublishSettingsModal
            isOpen
            inline
            onClose={() => undefined}
            onPublish={publish}
            hideDraftSave
            fileId={appId}
            publishing={publishing}
            reviewPending={reviewPending}
            onBusyChange={setPublishFormBusy}
            onCoverUploaded={() => void refreshUploadedSettings()}
          />
        </section>}

        <div className={styles.workflowNavigation}>
          {navigation.showPrevious && <Button type="primary" disabled={operationInProgress} onClick={goBack}>上一步</Button>}
          <span>{stepIndex + 1} / {hostedWorkflowSteps.length}</span>
          {navigation.showNext && <Button type="primary" disabled={operationInProgress || conflict || !!uploadRefreshError || packageStateUncertain || !canAdvanceHostedStep(step, { dirty, packageUploaded: settings.packageUploaded, testCompleted })} onClick={advance}>下一步</Button>}
        </div>
      </div>}
    </main>
    <div onClickCapture={event => {
      if (allowMobileClick.current || (!dirty && !pendingUpload && !operationInProgress)) return;
      const target = (event.target as HTMLElement).closest<HTMLElement>('button, a');
      if (!target) return;
      event.preventDefault(); event.stopPropagation();
      beforeLeave(() => { allowMobileClick.current = true; target.click(); allowMobileClick.current = false; });
    }}><MobileBottomNav /></div>
  </div>;
}

export default function HostedGameSettingsPage() {
  const { appId = '' } = useParams();
  const accountId = useAuthStore(state => state.isAuthenticated ? state.user?.user.id : undefined);
  if (!accountId) return <DeveloperThemeProvider><div className={`${styles.page} ${workspace.page}`}><Navbar /><main className={`${styles.main} ${workspace.main}`}><Alert type="info" title="请先登录后管理游戏" /></main></div></DeveloperThemeProvider>;
  return <DeveloperThemeProvider><SettingsEditor key={`${accountId}:${appId}`} accountId={accountId} appId={appId} /></DeveloperThemeProvider>;
}
