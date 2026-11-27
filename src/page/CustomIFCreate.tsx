import React, { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { HiOutlinePlay } from 'react-icons/hi';
import Navbar from '../components/Layout/Navbar';
import DeveloperThemeProvider from '../components/Layout/DeveloperThemeProvider';
import { HOST_ADDRESS } from '../config';
import { authFetch } from '../api/base';
import { useNavigate, useSearchParams } from 'react-router-dom';
import DeveloperBackButton from '../components/Layout/DeveloperBackButton';
import CustomUiUploadPanel from '../components/CustomUiUploadPanel';
import styles from './CustomIFCreate.module.css';
import toast from 'react-hot-toast';
import getGameDataApi from '../api/home/getGameData';
import gameTagsApi from '../api/gameTags/gameTagsApi';
import { flattenThemeTags, useLocalizedThemeTags, type FlatThemeTag } from '../utils/themeTags';
import ContentAudienceField from '../components/ContentAudienceField';
import { isValidContentAudience, type ContentAudience } from '../utils/contentAudience';
import SimpleRichTextEditor from '../components/Common/SimpleRichTextEditor';
import EditorApi from '../api/galgame/EditorData';
import {
  NOVEL_DESCRIPTION_MAX_LENGTH,
  normalizeDescriptionForSave,
  toEditorHtml,
} from '../utils/gameDescriptionHtml';
import OrdinaryCustomSettingsPage from './hosted/OrdinaryCustomSettingsPage';

const DRAFT_KEY = 'customif_draft_appId';

const LegacyCustomIFCreate: React.FC = () => {
  const { t } = useTranslation();
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [uploadBusy, setUploadBusy] = useState(false);
  const [lastUploadOk, setLastUploadOk] = useState(false);
  const [appId, setAppId] = useState('');
  const [availableThemeTags, setAvailableThemeTags] = useState<FlatThemeTag[]>([]);
  const [selectedThemeTagIds, setSelectedThemeTagIds] = useState<number[]>([]);
  const [themeTagError, setThemeTagError] = useState('');
  const [selectedAudienceType, setSelectedAudienceType] = useState<ContentAudience | null>(null);
  const displayThemeTags = useLocalizedThemeTags(availableThemeTags);
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const appIdFromQuery = searchParams.get('appId') || '';
  const isHostedMode = searchParams.get('mode') === 'hosted';
  const isDeveloperMode = isHostedMode || searchParams.get('developer') === '1';
  const isEditMode = !!appIdFromQuery;
  const currentAppId = appIdFromQuery || appId;

  useEffect(() => {
    if (isEditMode) setAppId(appIdFromQuery);
  }, [isEditMode, appIdFromQuery]);

  useEffect(() => {
    let cancelled = false;
    void gameTagsApi.getGameTagsTree().then(response => {
      if (response.data?.success && !cancelled) {
        setAvailableThemeTags(flattenThemeTags(response.data.data || []));
      }
    }).catch(error => console.error('Failed to load game tags:', error));
    return () => { cancelled = true; };
  }, []);

  useEffect(() => {
    if (!isEditMode || !appIdFromQuery) return;
    let cancelled = false;
    void getGameDataApi.getGameDetail({ fileId: appIdFromQuery }).then(response => {
      if (cancelled) return;
      const data = response.data?.data;
      if (typeof data?.title === 'string') setTitle(data.title);
      if (typeof data?.description === 'string') setDescription(toEditorHtml(data.description));
      const tagIds = Array.isArray(data?.theme_tag_ids)
        ? data.theme_tag_ids.map(Number).filter(id => Number.isInteger(id) && id > 0)
        : [];
      setSelectedThemeTagIds(tagIds.slice(0, 1));
      setSelectedAudienceType(isValidContentAudience(data?.audience_type) ? data.audience_type : null);
    }).catch(error => {
      if (cancelled) return;
      console.error('Failed to load game information:', error);
      toast.error(t('customIFCreate.loadTitleFailed'));
    });
    return () => { cancelled = true; };
  }, [isEditMode, appIdFromQuery, t]);

  useEffect(() => {
    if (!isEditMode && !appId) {
      try {
        const saved = localStorage.getItem(DRAFT_KEY);
        if (saved) setAppId(saved);
      } catch {}
    }
  }, [isEditMode, appId]);

  const ensureAppIdReady = async (): Promise<string> => {
    if (currentAppId) return currentAppId;
    const response = await authFetch(`${HOST_ADDRESS}/api/custom/apps/create-empty`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ title: title || t('customIFCreate.defaultGameTitle') }),
    });
    if (!response.ok) throw new Error(await response.text());
    const metadata = await response.json();
    const id = metadata?.appId || metadata?.data?.appId || '';
    if (!id) throw new Error(t('customIFCreate.createAppNoId'));
    setAppId(id);
    try { localStorage.setItem(DRAFT_KEY, id); } catch {}
    return id;
  };

  const handleUploadDescImage = async (file: File): Promise<string> => {
    const id = await ensureAppIdReady();
    try {
      const response = await EditorApi.uploadDescImage(id, file);
      const url = response.data?.data?.url;
      if (!response.data?.success || !url) {
        throw new Error(response.data?.message || t('customIFCreate.descImageUploadFailed'));
      }
      return url.startsWith('/') ? url : `/${url}`;
    } catch (error: unknown) {
      const details = error as { response?: { data?: { message?: string }; status?: number } };
      if (details.response?.data?.message) throw new Error(details.response.data.message);
      if (details.response?.status === 404) {
        throw new Error(t('customIFCreate.descImageApiMissing', {
          defaultValue: '简介图片上传接口不可用（404），请确认后端已部署 upload-desc-image',
        }));
      }
      throw error instanceof Error ? error : new Error(String(error || t('customIFCreate.descImageUploadFailed')));
    }
  };

  const persistDescriptionAfterImage = async (html: string) => {
    try {
      const id = await ensureAppIdReady();
      const descriptionToSave = normalizeDescriptionForSave(html, HOST_ADDRESS);
      const response = await authFetch(`${HOST_ADDRESS}/api/custom/apps/${id}/meta/update`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: title.trim() || t('customIFCreate.defaultGameTitle'),
          description: descriptionToSave,
        }),
      });
      if (!response.ok) throw new Error(await response.text() || t('customIFCreate.descPersistFailed'));
      setDescription(descriptionToSave);
      toast.success(t('customIFCreate.descPersistSuccess'), { duration: 2500 });
    } catch (error: unknown) {
      console.error('Failed to persist description after image:', error);
      toast.error((error instanceof Error ? error.message : '') || t('customIFCreate.descPersistFailed'), { duration: 5000 });
    }
  };

  const validateMetadata = () => {
    if (selectedThemeTagIds.length > 1) {
      setThemeTagError(t('customIFCreate.singleTagOnly'));
      throw new Error(t('customIFCreate.singleTagOnly'));
    }
    setThemeTagError('');
  };

  const saveMetadata = async (id: string) => {
    const response = await gameTagsApi.setGameTagsForGame({
      fileId: id,
      tagIds: selectedThemeTagIds,
      audienceType: selectedAudienceType ?? undefined,
    });
    if (!response.data.success) throw new Error(response.data.message || t('customIFCreate.metadataSaveFailed'));
  };

  const page = (
    <div className={`${styles.pageRoot} ${isDeveloperMode ? styles.developerPageRoot : ''}`}>
      <Navbar />
      <div className={`${styles.mainContent} ${isDeveloperMode ? styles.developerMainContent : ''}`}>
        <div className={styles.main}>
          <div className={styles.formSection}>
            <header className={styles.pageHeader}>
              <div className={styles.pageBack}>
                <DeveloperBackButton
                  label={t('customIFCreate.backAria')}
                  disabled={uploadBusy}
                  onClick={() => navigate(isHostedMode ? '/developer/hosted-games/manage' : '/developer/ordinary-games')}
                />
              </div>
              <h1 className={styles.pageTitle}>
                {isEditMode ? t('customIFCreate.editTitle') : t('customIFCreate.createTitle')}
              </h1>
              <div className={styles.pageHeaderSlot}>
                {isHostedMode && currentAppId && <button type="button" className={styles.pageTest} disabled={uploadBusy} onClick={() => navigate(`/developer/hosted-games/${encodeURIComponent(currentAppId)}`)}>{t('customIFCreate.capabilitySettings')}</button>}
                {(isEditMode || lastUploadOk) && currentAppId && (
                  <button type="button" className={styles.pageTest} disabled={uploadBusy} onClick={() => navigate(`/customif/${currentAppId}?testMode=creator`)}>
                    <span className={styles.btnLabel}>
                      <HiOutlinePlay className={styles.btnIcon} aria-hidden="true" />
                      <span>{t('customIFCreate.headerTest')}</span>
                    </span>
                  </button>
                )}
              </div>
            </header>

            <section className={styles.formCard}>
              <div className={styles.formCardHead}>
                <h2 className={styles.formCardTitle}>{t('customIFCreate.basicInfoTitle')}</h2>
                <p className={styles.formCardDesc}>{t('customIFCreate.basicInfoDesc')}</p>
              </div>
              <div className={styles.fieldBlock}>
                <label htmlFor="title" className={styles.fieldLabel}>{t('customIFCreate.titleLabel')}</label>
                <input id="title" className={styles.textInput} value={title} disabled={uploadBusy} onChange={event => setTitle(event.target.value)} placeholder={t('customIFCreate.titlePlaceholder')} autoComplete="off" />
              </div>
              <div className={styles.fieldBlock}>
                <label className={styles.fieldLabel}>{t('customIFCreate.descriptionLabel')}</label>
                <div className={styles.descriptionEditor}>
                  <SimpleRichTextEditor
                    className={styles.richEditorDark}
                    value={description}
                    onChange={setDescription}
                    maxPlainLength={NOVEL_DESCRIPTION_MAX_LENGTH}
                    placeholder={t('customIFCreate.descriptionPlaceholder', { max: NOVEL_DESCRIPTION_MAX_LENGTH })}
                    onUploadImage={handleUploadDescImage}
                    onAfterImageInsert={html => { void persistDescriptionAfterImage(html); }}
                    disabled={uploadBusy}
                  />
                </div>
              </div>
              <div className={styles.fieldBlock}>
                <ContentAudienceField value={selectedAudienceType} onChange={setSelectedAudienceType} required={false} disabled={uploadBusy} />
                <p className={styles.themeTagHint}>{t('customIFCreate.optionalMetadataHint')}</p>
                <div className={styles.themeTagsHead}>
                  <label className={styles.fieldLabel}>{t('createGame.gameTags')}</label>
                  <span className={styles.themeTagHint}>{t('customIFCreate.optionalSingleTagHint')}</span>
                </div>
                <div className={styles.themeTagsPanel}>
                  <div className={styles.themeTagsWrap}>
                    {displayThemeTags.map(tag => (
                      <button key={tag.id} type="button" className={`${styles.themeTagChip} ${selectedThemeTagIds.includes(tag.id) ? styles.themeTagChipActive : ''}`} disabled={uploadBusy} onClick={() => {
                        setSelectedThemeTagIds(previous => previous.includes(tag.id) ? [] : [tag.id]);
                        setThemeTagError('');
                      }}>{tag.name}</button>
                    ))}
                  </div>
                  {themeTagError && <div className={styles.themeTagError}>{themeTagError}</div>}
                </div>
              </div>
            </section>

            <CustomUiUploadPanel
              key={appIdFromQuery}
              appId={currentAppId}
              title={title}
              description={normalizeDescriptionForSave(description, HOST_ADDRESS)}
              isEditMode={isEditMode}
              ensureAppId={ensureAppIdReady}
              onAppIdChange={setAppId}
              onBeforeUpload={validateMetadata}
              onSaveMetadata={saveMetadata}
              onBusyChange={setUploadBusy}
              onUploadSuccess={() => {
                setLastUploadOk(true);
                try { localStorage.removeItem(DRAFT_KEY); } catch {}
              }}
              onUploadDismiss={id => navigate(isDeveloperMode
                ? isHostedMode ? `/developer/hosted-games/${encodeURIComponent(id)}?step=test` : '/developer/ordinary-games'
                : '/developer/hosted-games')}
            />
          </div>
        </div>
      </div>
    </div>
  );
  return isDeveloperMode ? <DeveloperThemeProvider>{page}</DeveloperThemeProvider> : page;
};

const CustomIFCreate: React.FC = () => {
  const [searchParams] = useSearchParams();
  if (searchParams.get('mode') !== 'hosted' && (
    searchParams.get('developer') === '1'
    || !!searchParams.get('appId')
    || !!searchParams.get('step')
  )) {
    return <OrdinaryCustomSettingsPage />;
  }
  return <LegacyCustomIFCreate />;
};

export default CustomIFCreate;
