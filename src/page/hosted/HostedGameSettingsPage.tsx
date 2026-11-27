import { useEffect, useRef, useState } from 'react';
import { Alert, Button, Modal, Spin, Tag, message } from 'antd';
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
import { hostedConfigChanges } from './hostedConfigChanges';
import { mergeHostedItemSave, mergeHostedSceneSave } from './hostedSceneSave';
import { canAdvanceHostedStep, canJumpToHostedWorkflowStep, hostedWorkflowCompletion, hostedWorkflowNavigation, hostedWorkflowSteps, initialHostedWorkflowStep, isHostedTestCompleted, type HostedWorkflowStep } from './hostedWorkflow';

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
  const [savingSceneIndex, setSavingSceneIndex] = useState<number | null>(null);
  const [savingItemIndex, setSavingItemIndex] = useState<number | null>(null);
  const [itemOrigins, setItemOrigins] = useState<Array<number | null>>([]);
  const [savedConfig, setSavedConfig] = useState<HostedSettingsDraft['config'] | null>(null);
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
  const dirty = !!settings && !!draft && JSON.stringify(draft) !== JSON.stringify(settingsDraft(settings));
  const operationInProgress = saving || savingSceneIndex !== null || savingItemIndex !== null || publishing || uploadBusy || confirmingTest || publishFormBusy;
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
      if (current()) { setSettings(data); setDraft(settingsDraft(data)); setSavedConfig(settingsDraft(data).config); setItemOrigins(data.config.items.definitions.map((_, index) => index)); setConflict(false); setSaveError(''); setValidation([]); setPackageStateUncertain(false); }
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
      setSavedConfig(nextDraft.config);
      setItemOrigins(data.config.items.definitions.map((_, index) => index));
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

  const saveScene = async (index: number) => {
    if (!settings || !draft || !savedConfig || saveLock.current || savingSceneIndex !== null || savingItemIndex !== null || conflict) return;
    const scene = draft.config.ai.scenes[index];
    if (!scene) return;
    const candidateConfig = mergeHostedSceneSave(savedConfig, scene, index).config;
    const candidate = { ...settingsDraft(settings), config: candidateConfig };
    const errors = validateHostedDraft(candidate);
    setValidation(errors); setSaveError('');
    if (errors.length) { message.error(errors[0]); return; }
    const changes = hostedConfigChanges(savedConfig, candidateConfig);
    const current = () => alive.current && useAuthStore.getState().user?.user.id === accountId;
    saveLock.current = true; setSavingSceneIndex(index);
    try {
      if (changes.length) {
        const confirmed = await modal.confirm({
          className: styles.createDialog,
          title: '确认保存影响游戏接入的修改？',
          content: <div><ul>{changes.map(change => <li key={change}>{change}</li>)}</ul><p>游戏代码中的场景编号、道具编号或相关调用可能需要同步修改，否则对应功能可能无法使用。保存草稿不会直接更新线上版本，请同步代码并测试后再发布。</p></div>,
          okText: '已了解，继续保存', cancelText: '返回检查',
        });
        if (!confirmed || !current()) return;
      }
      const data = unwrapHosted((await hostedGameApi.saveSettings(appId, { ...candidate, title: settings.title.trim(), audienceType: settings.audienceType, tagIds: settings.tagIds, revision: settings.revision })).data);
      if (data.appId !== appId) throw new Error('保存响应的作品标识不匹配，请重新加载确认');
      if (current()) {
        setSettings(data); setSavedConfig(settingsDraft(data).config);
        setDraft(previous => previous ? { ...previous, config: mergeHostedSceneSave(previous.config, scene, index).config } : previous);
        setConflict(false); message.success('场景已保存');
      }
    } catch (error) {
      if (!current()) return;
      if (isHostedConflict(error)) setConflict(true);
      setSaveError(hostedError(error));
      message.error(isHostedConflict(error) ? '草稿版本冲突，请重新加载后再保存' : hostedError(error));
    } finally {
      saveLock.current = false;
      if (current()) setSavingSceneIndex(null);
    }
  };

  const saveItem = async (index: number) => {
    if (!settings || !draft || !savedConfig || saveLock.current || savingSceneIndex !== null || savingItemIndex !== null || conflict) return;
    const item = draft.config.items.definitions[index];
    if (!item) return;
    const originIndex = itemOrigins[index];
    const merged = mergeHostedItemSave(savedConfig, item, originIndex);
    const candidateConfig = merged.config;
    const candidate = { ...settingsDraft(settings), config: candidateConfig };
    const errors = validateHostedDraft(candidate);
    setValidation(errors); setSaveError('');
    if (errors.length) { message.error(errors[0]); return; }
    const changes = hostedConfigChanges(savedConfig, candidateConfig);
    const current = () => alive.current && useAuthStore.getState().user?.user.id === accountId;
    saveLock.current = true; setSavingItemIndex(index);
    try {
      if (changes.length) {
        const confirmed = await modal.confirm({
          className: styles.createDialog,
          title: '确认保存影响游戏接入的修改？',
          content: <div><ul>{changes.map(change => <li key={change}>{change}</li>)}</ul><p>游戏代码中的场景编号、道具编号或相关调用可能需要同步修改，否则对应功能可能无法使用。保存草稿不会直接更新线上版本，请同步代码并测试后再发布。</p></div>,
          okText: '已了解，继续保存', cancelText: '返回检查',
        });
        if (!confirmed || !current()) return;
      }
      const data = unwrapHosted((await hostedGameApi.saveSettings(appId, { ...candidate, title: settings.title.trim(), audienceType: settings.audienceType, tagIds: settings.tagIds, revision: settings.revision })).data);
      if (data.appId !== appId) throw new Error('保存响应的作品标识不匹配，请重新加载确认');
      if (current()) {
        setSettings(data); setSavedConfig(settingsDraft(data).config);
        setDraft(previous => previous ? { ...previous, config: mergeHostedItemSave(previous.config, item, index).config } : previous);
        if (originIndex === null) setItemOrigins(previous => previous.map((origin, itemIndex) => itemIndex === index ? merged.savedIndex : origin));
        setConflict(false); message.success('道具已保存');
      }
    } catch (error) {
      if (!current()) return;
      if (isHostedConflict(error)) setConflict(true);
      setSaveError(hostedError(error));
      message.error(isHostedConflict(error) ? '草稿版本冲突，请重新加载后再保存' : hostedError(error));
    } finally {
      saveLock.current = false;
      if (current()) setSavingItemIndex(null);
    }
  };

  const save = async () => {
    if (!settings || !draft || saveLock.current || operationInProgress || conflict) return;
    const errors = validateHostedDraft(draft);
    setValidation(errors); setSaveError('');
    if (errors.length) { message.error(errors[0]); return; }
    saveLock.current = true; setSaving(true);
    const current = () => alive.current && useAuthStore.getState().user?.user.id === accountId;
    try {
      const changes = hostedConfigChanges(settings.config, draft.config);
      if (changes.length) {
        const confirmed = await modal.confirm({
          className: styles.createDialog,
          title: '确认保存影响游戏接入的修改？',
          content: <div><ul>{changes.map(change => <li key={change}>{change}</li>)}</ul><p>游戏代码中的场景编号、道具编号或相关调用可能需要同步修改，否则对应功能可能无法使用。保存草稿不会直接更新线上版本，请同步代码并测试后再发布。</p></div>,
          okText: '已了解，继续保存', cancelText: '返回检查',
        });
        if (!confirmed || !current()) return;
      }
      const data = unwrapHosted((await hostedGameApi.saveSettings(appId, { ...draft, title: draft.title.trim(), revision: settings.revision })).data);
      if (data.appId !== appId) throw new Error('保存响应的作品标识不匹配，请重新加载确认');
      if (current()) {
        setSettings(data); setDraft(settingsDraft(data)); setSavedConfig(settingsDraft(data).config); setItemOrigins(data.config.items.definitions.map((_, index) => index)); setConflict(false);
        message.success('能力草稿已保存，可继续上传或测试；正式上线仍需发布审核');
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
  const savePublishDraft = async (payload: PublishSubmitPayload) => {
    if (!settings || !draft || saving || conflict || saveLock.current) throw new Error('当前无法保存，请重新加载后重试');
    const candidate = {
      ...settingsDraft(settings),
      title: settings.title.trim(),
      description: payload.description,
      audienceType: payload.audienceType ?? settings.audienceType,
      tagIds: payload.tagIds,
      revision: settings.revision,
    };
    const errors = validateHostedDraft(candidate);
    setValidation(errors);
    setSaveError('');
    if (errors.length) throw new Error(errors[0]);

    const current = () => alive.current && useAuthStore.getState().user?.user.id === accountId;
    saveLock.current = true;
    setSaving(true);
    try {
      const data = unwrapHosted((await hostedGameApi.saveSettings(appId, candidate)).data);
      if (data.appId !== appId) throw new Error('保存响应的作品标识不匹配，请重新加载确认');
      if (current()) {
        setSettings(data);
        setDraft(settingsDraft(data));
        setSavedConfig(settingsDraft(data).config);
        setItemOrigins(data.config.items.definitions.map((_, index) => index));
        setConflict(false);
        setValidation([]);
      }
    } catch (error) {
      if (!current()) return;
      if (isHostedConflict(error)) setConflict(true);
      setSaveError(hostedError(error));
      throw error;
    } finally {
      saveLock.current = false;
      if (current()) setSaving(false);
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
    setItemOrigins(previous => [...previous, null]);
  };
  const deleteItem = (index: number) => {
    setDraft(previous => previous ? { ...previous, config: { ...previous.config, items: { ...previous.config.items, definitions: previous.config.items.definitions.filter((_, itemIndex) => itemIndex !== index) } } } : previous);
    setItemOrigins(previous => previous.filter((_, itemIndex) => itemIndex !== index));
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
      <DeveloperPageHeader title={settings?.title || '游戏功能设置'} description="配置游戏信息与接入能力。保存草稿后，可上传游戏包并测试；正式上线需完成发布审核。" onBack={() => beforeLeave(() => navigate('/developer/hosted-games/manage'))} actions={<><HostedCopyButton text={settings ? buildHostedCopyText(settings) : appId} label="复制完整配置" /><Button disabled={operationInProgress || loading} onClick={reload}>重新加载</Button></>} />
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
          <HostedMetadataFields value={draft} disabled={operationInProgress} description={draft.description || ''} onDescriptionChange={description => setDraft({ ...draft, description })} onChange={metadata => setDraft({ ...draft, ...metadata })} />
        </section>}

        {step === 'capabilities' && <section className={`${styles.card} ${styles.workflowSection}`} aria-labelledby="hosted-capabilities-title">
          <div className={styles.workflowHeading}><span>02</span><h2 id="hosted-capabilities-title">功能配置</h2></div>
          <HostedCapabilitiesForm value={draft.config} savedConfig={savedConfig || draft.config} savingSceneIndex={savingSceneIndex} savingItemIndex={savingItemIndex} itemOrigins={itemOrigins} disabled={saving || savingSceneIndex !== null || savingItemIndex !== null} onSaveScene={saveScene} onSaveItem={saveItem} onAddItem={addItem} onDeleteItem={deleteItem} onChange={config => setDraft({ ...draft, config })} />
          <div className={styles.activeConfig}><span>线上生效能力：</span>{settings.activeConfig ? <>{Object.entries({ 云存档: true, AI: settings.activeConfig.ai.enabled, 道具: settings.activeConfig.items.enabled, 充值: true }).map(([name, enabled]) => <Tag key={name} color={enabled ? 'green' : 'default'}>{name}：{enabled ? '开启' : '关闭'}</Tag>)}<span className={styles.help}>下方编辑的是草稿，尚未发布的修改不会替代线上配置。</span></> : <span>暂无线上生效配置</span>}</div>
        </section>}

        {(step === 'basic' || step === 'capabilities') && <div className={styles.saveBar}>
          <span role="status">{operationInProgress ? '正在保存，请等待结果' : dirty ? '有未保存修改' : '所有修改已保存为草稿'}</span>
          <Button type="primary" loading={saving} disabled={!dirty || operationInProgress || conflict} onClick={() => void save()}>保存草稿</Button>
        </div>}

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
            onSaveDraft={savePublishDraft}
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
