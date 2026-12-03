/**
 * 手机应用（原「创作应用」收编进「创作游戏」二级）：
 * 对话只改当前 kkapp 草稿（工具调用，检查通过才写入）→ 现有手机运行器预览 → 保存草稿 → 上架。
 * 保存时把应用草稿打成 phone_app 包上传组件商店（应用运行在平台 SDK 上）。
 */
import React, { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate, useSearchParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import AppPageShell from '../components/Layout/AppPageShell';
import { useAuthStore } from '../store/useAuthStore';
import { getImageUrl } from '../utils/constants';
import { HOST_ADDRESS } from '../config';
import {
  PLATFORM_APP_TYPE_OPTIONS,
  platformAppsApi,
  type PlatformApp,
  type PlatformAppType,
} from '../api/platform/platformAppsApi';
import { uploadPhoneAppDraft } from '../lib/uploadPhoneAppDraft';
import { getAppBasePath } from '../lib/appBasePath';
import {
  buildPhoneAppRepairUser,
  buildPhoneAppSystemPrompt,
  judgePhoneAppTurn,
  parsePhoneAppToolCalls,
  phoneAppContentIssues,
  phoneAppEditTools,
  phoneAppSpecFromText,
  stringifyPhoneAppSpec,
  type PhoneAppAiTurn,
  type PhoneAppFormDraft,
  type PhoneAppFormType,
  type PhoneAppToolCall,
} from '../lib/phoneAppAiChat';
import getGameDataApi from '../api/home/getGameData';
import gameTagsApi from '../api/gameTags/gameTagsApi';
import { flattenThemeTags, useLocalizedThemeTags, type FlatThemeTag } from '../utils/themeTags';
import {
  normalizeThemeTagIds,
  readAppThemeTagIds,
  toggleThemeTagId,
} from '../lib/platformAppThemes';
import {
  isCreatorIdentityActivated,
} from '../lib/creatorIdentity';
import creatorDraftApi from '../api/creator/creatorDraftApi';
import {
  buildGameFieldsPromptLine,
  extractWorldGameFields,
  normalizeGameFieldId,
  parsePhoneAppCodeUpload,
  type WorldGameField,
} from '../lib/phoneAppCodeUpload';
import { collectKkAppMetrics } from '../../Romance/src/mods/kkmod/phoneApp.ts';
import i18n from '../i18n';
import styles from './CreatePlatformApp.module.css';

type WorldOpt = { fileId: string; title: string };

type FormState = Omit<PhoneAppFormDraft, 'type'> & {
  icon: string;
  previews: string[];
  type: PlatformAppType;
  /** 功能注释：C0.2 适用题材，上架前至少 1 个；随 content JSON 入库 */
  applicableThemeTagIds: number[];
};

const emptyForm = (): FormState => ({
  name: '',
  icon: '',
  previews: [],
  summary: '',
  category: '',
  type: 'browse',
  contentText: '',
  pages: undefined,
  applicableThemeTagIds: [],
});

async function completePhoneAppChat(
  token: string,
  messages: { role: 'system' | 'user' | 'assistant'; content: string }[],
): Promise<{ text: string; toolCalls: PhoneAppToolCall[] }> {
  const res = await fetch(`${HOST_ADDRESS}/api/romance/play/complete`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      Accept: 'application/json',
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      messages,
      max_tokens: 6000,
      tools: phoneAppEditTools(),
      tool_choice: 'auto',
    }),
  });
  const json = (await res.json().catch(() => null)) as {
    success?: boolean;
    message?: string;
    data?: { text?: string; tool_calls?: unknown };
  } | null;
  if (!res.ok || !json?.success) {
    throw new Error(json?.message || i18n.t('pagesCreatePlatform.toast.chatErrorWithStatus', { status: res.status }));
  }
  const text = String(json?.data?.text || '').trim();
  const toolCalls = parsePhoneAppToolCalls(json?.data?.tool_calls);
  if (!text && toolCalls.length === 0) throw new Error(i18n.t('pagesCreatePlatform.toast.emptyModelResponse'));
  return { text, toolCalls };
}

const CreatePlatformApp: React.FC<{ operator?: boolean }> = ({ operator = false }) => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const token = useAuthStore((s) => s.user?.token);
  const [saving, setSaving] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [searchParams] = useSearchParams();
  const target = searchParams.get('edit');
  const originalContent = useRef<{ raw: unknown; text: string } | null>(null);
  const [editLoadFailed, setEditLoadFailed] = useState(false);
  const [editRetry, setEditRetry] = useState(0);
  const editFormRef = useRef<HTMLElement>(null);
  const [form, setForm] = useState<FormState>(emptyForm);
  const [brief, setBrief] = useState('');
  const [chatInput, setChatInput] = useState('');
  const [turns, setTurns] = useState<PhoneAppAiTurn[]>(() => [
    {
      role: 'assistant',
      text: i18n.t('pagesCreatePlatform.chatWelcome'),
    },
  ]);
  const [chatBusy, setChatBusy] = useState(false);
  /** 功能注释：多选追问时暂存已点选项 */
  const [askPicked, setAskPicked] = useState<string[]>([]);
  const [gateChecked, setGateChecked] = useState(false);
  const [allowed, setAllowed] = useState(false);
  /** 功能注释：C0.2 题材标签树只拉一次，进页即用；失败时多选区提示重试而非阻塞创作 */
  const [themeTags, setThemeTags] = useState<FlatThemeTag[]>([]);
  const displayThemeTags = useLocalizedThemeTags(themeTags);
  const endRef = useRef<HTMLDivElement>(null);
  const previewRef = useRef<HTMLIFrameElement>(null);
  const [previewReady, setPreviewReady] = useState(0);
  /** 功能注释：对齐 UU 对话创作——主路径只有对话 / 预览；草稿资料进菜单面板 */
  const [studioView, setStudioView] = useState<'chat' | 'preview'>('chat');
  const [draftOpen, setDraftOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [titleEditing, setTitleEditing] = useState(false);
  const [refImage, setRefImage] = useState('');
  const [refBusy, setRefBusy] = useState(false);
  /** 功能注释：本应用要结算的指标，必须来自所选世界观已声明字段（workMetricKeys），禁止默认塞 money/stress */
  const [gameFields, setGameFields] = useState<string[]>([]);
  const [gameFieldInput, setGameFieldInput] = useState('');
  const [codeBusy, setCodeBusy] = useState(false);
  const [worldOpts, setWorldOpts] = useState<WorldOpt[]>([]);
  const [worldFileId, setWorldFileId] = useState('');
  const [worldFields, setWorldFields] = useState<WorldGameField[]>([]);
  const [worldBusy, setWorldBusy] = useState(false);

  const fieldsChipPrompt = (() => {
    const ids = gameFields.length ? gameFields : worldFields.map((f) => f.id);
    if (!ids.length) return t('pagesCreatePlatform.chipFieldsPromptEmpty');
    return t('pagesCreatePlatform.chipFieldsPromptWithFields', { fields: ids.join('/') });
  })();

  const fixChips = [
    { id: 'empty', label: t('pagesCreatePlatform.chipEmpty'), prompt: t('pagesCreatePlatform.chipEmptyPrompt') },
    { id: 'layout', label: t('pagesCreatePlatform.chipLayout'), prompt: t('pagesCreatePlatform.chipLayoutPrompt') },
    { id: 'tap', label: t('pagesCreatePlatform.chipTap'), prompt: t('pagesCreatePlatform.chipTapPrompt') },
    { id: 'rule', label: t('pagesCreatePlatform.chipRule'), prompt: t('pagesCreatePlatform.chipRulePrompt') },
    { id: 'fields', label: t('pagesCreatePlatform.chipFields'), prompt: fieldsChipPrompt },
    { id: 'ai', label: t('pagesCreatePlatform.chipAi'), prompt: t('pagesCreatePlatform.chipAiPrompt') },
  ] as const;

  useEffect(() => {
    if (target) return;
    if (operator) {
      setAllowed(true);
      setGateChecked(true);
      return;
    }
    let cancelled = false;
    void getGameDataApi
      .getUserData({ limit: 200 })
      .then((response) => {
        if (cancelled) return;
        const list = response.data.success && Array.isArray(response.data.data)
          ? response.data.data
          : [];
        const ok = isCreatorIdentityActivated(list);
        setAllowed(ok);
        setGateChecked(true);
        if (!ok) {
          toast.error(t('pagesCreatePlatform.creatorIdentityLocked'));
          navigate('/create', { replace: true });
        }
      })
      .catch(() => {
        if (cancelled) return;
        setAllowed(false);
        setGateChecked(true);
        toast.error(t('pagesCreatePlatform.creatorIdentityLocked'));
        navigate('/create', { replace: true });
      });
    return () => {
      cancelled = true;
    };
  }, [navigate, operator, target]);

  useEffect(() => {
    if (!allowed && !target) return;
    let cancelled = false;
    void gameTagsApi
      .getGameTagsTree()
      .then((resp) => {
        if (cancelled || !resp.data?.success) return;
        setThemeTags(flattenThemeTags(resp.data.data || []));
      })
      .catch(() => {
        if (!cancelled) toast.error(t('pagesCreatePlatform.toast.themeTagsLoadFailed'));
      });
    return () => {
      cancelled = true;
    };
  }, [allowed, target]);

  /** 功能注释：拉创作者自己的 Romance 作品，用于读取该世界已声明指标 */
  useEffect(() => {
    if (!allowed && !target) return;
    let cancelled = false;
    void getGameDataApi
      .getUserData({ limit: 200 })
      .then((response) => {
        if (cancelled) return;
        const list = response.data.success && Array.isArray(response.data.data)
          ? response.data.data
          : [];
        const opts = list
          .filter((g) => {
            const eng = String(g.engine || '').toUpperCase();
            return eng === 'AVG' || eng === 'TXT' || eng === 'RPG';
          })
          .map((g) => ({
            fileId: String(g.file_id || g.id || '').trim(),
            title: String(g.title || g.file_id || '').trim() || t('pagesCreatePlatform.worldUntitled'),
          }))
          .filter((g) => g.fileId);
        setWorldOpts(opts);
      })
      .catch(() => {
        if (!cancelled) setWorldOpts([]);
      });
    return () => {
      cancelled = true;
    };
  }, [allowed, target, t]);

  useEffect(() => {
    const id = worldFileId.trim();
    if (!id) {
      setWorldFields([]);
      return;
    }
    let cancelled = false;
    setWorldBusy(true);
    void creatorDraftApi
      .getRomanceContent(id)
      .then((resp) => {
        if (cancelled) return;
        const ok = resp.data?.success;
        const data = ok ? resp.data?.data : null;
        const fields = extractWorldGameFields(data);
        setWorldFields(fields);
        setGameFields(fields.map((f) => f.id));
        if (!fields.length) toast(t('pagesCreatePlatform.toast.worldNoFields'));
      })
      .catch(() => {
        if (cancelled) return;
        setWorldFields([]);
        setGameFields([]);
        toast.error(t('pagesCreatePlatform.toast.worldFieldsLoadFailed'));
      })
      .finally(() => {
        if (!cancelled) setWorldBusy(false);
      });
    return () => {
      cancelled = true;
    };
  }, [worldFileId, t]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ block: 'end' });
  }, [turns, chatBusy]);

  const uploadImage = async (file: File | undefined): Promise<string | null> => {
    if (!file || !token) return null;
    const res = await platformAppsApi.upload(token, file);
    if (!res.success || !res.data?.imageUrl) {
      toast.error(res.message || t('pagesCreatePlatform.toast.uploadFailed'));
      return null;
    }
    return String(res.data.imageUrl);
  };

  const onPickIcon = async (file: File | undefined) => {
    const url = await uploadImage(file);
    if (url) setForm((f) => ({ ...f, icon: url }));
  };

  const onPickPreview = async (file: File | undefined) => {
    const url = await uploadImage(file);
    if (url) setForm((f) => ({ ...f, previews: [...f.previews, url].slice(0, 12) }));
  };

  const onPickRefImage = async (file: File | undefined) => {
    if (!file) return;
    setRefBusy(true);
    try {
      const url = await uploadImage(file);
      if (url) {
        setRefImage(url);
        toast.success(t('pagesCreatePlatform.toast.refImageReady'));
      }
    } finally {
      setRefBusy(false);
    }
  };

  const addGameField = (raw?: string) => {
    const id = normalizeGameFieldId(raw ?? gameFieldInput);
    if (!id) {
      toast.error(t('pagesCreatePlatform.toast.gameFieldInvalid'));
      return;
    }
    setGameFields((list) => (list.includes(id) ? list : [...list, id]));
    setGameFieldInput('');
  };

  const toggleGameField = (id: string) => {
    setGameFields((list) => (list.includes(id) ? list.filter((x) => x !== id) : [...list, id]));
  };

  const allowedPromptFields = (): { id: string; label: string }[] => {
    const byId = new Map(worldFields.map((f) => [f.id, f.label]));
    return gameFields.map((id) => ({ id, label: byId.get(id) || id }));
  };

  const renderGameFieldsEditor = () => (
    <>
      <div className={styles.fieldAddRow}>
        <select
          value={worldFileId}
          onChange={(e) => setWorldFileId(e.target.value)}
          disabled={worldBusy || chatBusy || saving}
          aria-label={t('pagesCreatePlatform.worldPickLabel')}
        >
          <option value="">{t('pagesCreatePlatform.worldPickPlaceholder')}</option>
          {worldOpts.map((o) => (
            <option key={o.fileId} value={o.fileId}>{o.title}</option>
          ))}
        </select>
      </div>
      <p className={styles.refDesc}>
        {worldBusy
          ? t('pagesCreatePlatform.worldLoading')
          : worldFileId
            ? (worldFields.length
              ? t('pagesCreatePlatform.worldFieldsHint', { count: worldFields.length })
              : t('pagesCreatePlatform.worldNoFieldsHint'))
            : t('pagesCreatePlatform.worldPickHint')}
      </p>
      <div className={styles.fieldChipWrap}>
        {worldFields.map((f) => (
          <button
            key={f.id}
            type="button"
            className={gameFields.includes(f.id) ? styles.fieldChipOn : styles.fieldChipOff}
            onClick={() => toggleGameField(f.id)}
            title={t('pagesCreatePlatform.gameFieldToggle')}
          >
            {f.label || f.id.replace(/^c:/, '')}
          </button>
        ))}
        {gameFields
          .filter((id) => !worldFields.some((f) => f.id === id))
          .map((id) => (
            <button
              key={id}
              type="button"
              className={styles.fieldChipOn}
              onClick={() => setGameFields((list) => list.filter((x) => x !== id))}
              title={t('pagesCreatePlatform.gameFieldRemove')}
            >
              {id.replace(/^c:/, '')} ×
            </button>
          ))}
      </div>
      <div className={styles.fieldAddRow}>
        <input
          value={gameFieldInput}
          onChange={(e) => setGameFieldInput(e.target.value)}
          placeholder={t('pagesCreatePlatform.gameFieldPlaceholder')}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              addGameField();
            }
          }}
        />
        <button type="button" className={styles.btnGhost} onClick={() => addGameField()}>
          {t('pagesCreatePlatform.gameFieldAdd')}
        </button>
      </div>
    </>
  );

  const onUploadCode = async (file: File | undefined) => {
    if (!file) return;
    setCodeBusy(true);
    try {
      const text = await file.text();
      const parsed = parsePhoneAppCodeUpload(text, form.type as PhoneAppFormType, form.name || t('pagesCreatePlatform.defaultAppName'));
      if (!parsed.ok) {
        toast.error(parsed.error);
        return;
      }
      setForm((f) => ({
        ...f,
        contentText: parsed.text,
        type: (parsed.spec.type || f.type) as PlatformAppType,
        name: f.name.trim() || file.name.replace(/\.(json|kkapp|txt)$/i, '') || f.name,
      }));
      if (parsed.metrics.length) {
        setGameFields((list) => Array.from(new Set([...list, ...parsed.metrics])));
      }
      toast.success(t('pagesCreatePlatform.toast.codeUploaded', { count: parsed.metrics.length }));
      setStudioView('preview');
      setMenuOpen(false);
    } catch (e: unknown) {
      toast.error(e instanceof Error ? e.message : t('pagesCreatePlatform.toast.codeUploadFailed'));
    } finally {
      setCodeBusy(false);
    }
  };

  const draftFields = (): PhoneAppFormDraft => ({
    name: form.name,
    summary: form.summary,
    category: form.category,
    type: form.type as PhoneAppFormType,
    contentText: form.contentText,
  });

  const statusLabel = (() => {
    if (editingId) return t('pagesCreatePlatform.statusSavedDraft');
    const pages = phoneAppSpecFromText(form.contentText, form.type as PhoneAppFormType, form.name || 'app').pages;
    const blocks = pages.reduce((n, p) => n + (p.blocks?.length || 0), 0);
    if (blocks > 2 || pages.length > 1) return t('pagesCreatePlatform.statusBuilding');
    return t('pagesCreatePlatform.statusIdeating');
  })();

  const resetStudio = () => {
    if (!window.confirm(t('pagesCreatePlatform.resetConfirm'))) return;
    setForm(emptyForm());
    setBrief('');
    setRefImage('');
    setGameFields(worldFields.map((f) => f.id));
    setGameFieldInput('');
    setChatInput('');
    setEditingId(null);
    setTurns([{ role: 'assistant', text: t('pagesCreatePlatform.chatWelcome') }]);
    setStudioView('chat');
    setMenuOpen(false);
  };

  const sendChat = async (raw: string) => {
    const text = raw.trim();
    if (!text || chatBusy) return;
    if (!token) {
      toast.error(t('pagesCreatePlatform.toast.loginRequired'));
      navigate('/profile');
      return;
    }
    const hist: PhoneAppAiTurn[] = [...turns, { role: 'user', text }];
    setTurns(hist);
    setChatInput('');
    setChatBusy(true);
    try {
      const base = draftFields();
      const usedMetrics = (() => {
        try {
          return collectKkAppMetrics(phoneAppSpecFromText(form.contentText, form.type as PhoneAppFormType, form.name || 'app'));
        } catch {
          return [] as string[];
        }
      })();
      const promptFields = (() => {
        // 功能注释：已选世界观时只用勾选字段（可为空=禁止乱接 money）；未绑定时才回退草稿里已引用的 metric
        if (worldFileId || gameFields.length) return allowedPromptFields();
        return usedMetrics.map((id) => ({ id, label: id }));
      })();
      const userTurns = hist.filter((turn) => turn.role === 'user').length;
      const draftSparse = (() => {
        try {
          const pages = phoneAppSpecFromText(form.contentText, form.type as PhoneAppFormType, form.name || 'app').pages;
          const blocks = pages.flatMap((p) => p.blocks || []);
          return pages.length <= 1 && blocks.length <= 2;
        } catch {
          return !String(form.contentText || '').trim();
        }
      })();
      const firstAsk = userTurns <= 1 && draftSparse;
      const system = [
        buildPhoneAppSystemPrompt(base, promptFields),
        brief.trim() && `创作需求：${brief.trim()}`,
        buildGameFieldsPromptLine(promptFields.map((f) => f.id)),
        firstAsk
          ? '本轮是创作者第一次提需求且草稿几乎为空：必须先用 ask_creator 做结构化问答（风格/核心功能/是否接游戏字段等），正文只留一句问话；本轮禁止改草稿。'
          : '',
        // 功能注释：参考图先以 URL + 风格约束进提示词；后端 complete 暂以文本为主
        refImage && `视觉参考图：${getImageUrl(refImage)}\n请尽量贴近参考图的配色、布局密度、字号层级与留白，再落实成 kkapp 页面与积木。`,
      ].filter(Boolean).join('\n\n');
      const history = hist.slice(-8).map((turn) => ({ role: turn.role, content: turn.text }));
      const first = await completePhoneAppChat(token, [
        { role: 'system' as const, content: system },
        ...history,
      ]);
      let judged = judgePhoneAppTurn(base, first);
      if (judged.needsRepair) {
        const second = await completePhoneAppChat(token, [
          { role: 'system' as const, content: system },
          ...history,
          { role: 'assistant' as const, content: first.text.trim() || '（提交的修改未通过手机应用检查）' },
          { role: 'user' as const, content: buildPhoneAppRepairUser(judged.issues) },
        ]);
        const again = judgePhoneAppTurn(base, second);
        judged = again.applied || again.needsRepair ? again : {
          ...again,
          displayText: again.displayText || judged.displayText,
        };
      }
      if (judged.applied) setForm((f) => ({ ...f, ...judged.draft, pages: undefined }));
      setTurns([...hist, {
        role: 'assistant',
        text: judged.displayText || '这轮没有收到可应用的修改，草稿保持原样。',
        ...(judged.choices ? { choices: judged.choices } : {}),
      }]);
      setAskPicked([]);
    } catch (e: unknown) {
      toast.error(e instanceof Error ? e.message : t('pagesCreatePlatform.toast.chatFailed'));
      setTurns(turns);
      setChatInput(text);
    } finally {
      setChatBusy(false);
    }
  };

  useEffect(() => {
    if (!target) return;
    if (!token) {
      setEditLoadFailed(true);
      return;
    }
    let cancelled = false;
    setEditLoadFailed(false);

    const loadApp = async () => {
      try {
        const res = operator ? await platformAppsApi.get(token, target) : await platformAppsApi.listMine(token);
        if (cancelled) return;
        if (!res.success) throw new Error(res.message || i18n.t('pagesCreatePlatform.toast.loadMineFailed'));
        const app: PlatformApp | undefined = operator
          ? res.data
          : Array.isArray(res.data) ? res.data.find((item: PlatformApp) => item.appId === target) : undefined;
        if (!app || app.appId !== target) throw new Error(i18n.t('pagesCreatePlatform.toast.appNotFound'));

        const type = PLATFORM_APP_TYPE_OPTIONS.find((option) => option.value === app.type)?.value ?? 'browse';
        const content = app.content;
        const source = typeof content === 'string'
          ? content
          : content && typeof content === 'object' && 'text' in content && !('pages' in content)
            ? String(content.text ?? '')
            : content ? JSON.stringify(content) : '';
        const contentText = stringifyPhoneAppSpec(phoneAppSpecFromText(source, type, app.name || i18n.t('pagesCreatePlatform.defaultAppName')));
        originalContent.current = { raw: content, text: contentText };
        setForm({
          name: app.name || '',
          icon: app.icon || '',
          previews: Array.isArray(app.previews) ? app.previews : [],
          summary: app.summary || '',
          category: app.category || '',
          type,
          contentText,
          applicableThemeTagIds: readAppThemeTagIds(app),
        });
        setEditingId(app.appId);
      } catch (error: unknown) {
        if (cancelled) return;
        setEditLoadFailed(true);
        toast.error(error instanceof Error ? error.message : i18n.t('pagesCreatePlatform.toast.loadMineFailed'));
      }
    };

    void loadApp();
    return () => { cancelled = true; };
  }, [editRetry, operator, target, token]);

  useEffect(() => {
    if (target && editingId === target) {
      editFormRef.current?.scrollIntoView({ block: 'start' });
    }
  }, [editingId, target]);

  // 功能注释：新建回创作类型选择；编辑回书架/运营组件库；顶栏与底部取消共用
  const leaveEditor = () => {
    if (operator) {
      navigate('/operator/components');
      return;
    }
    navigate(target ? '/bookshelf' : '/create/new');
  };

  const save = async () => {
    if (!token) {
      toast.error(t('pagesCreatePlatform.toast.loginRequired'));
      navigate('/profile');
      return;
    }
    if (!form.name.trim()) {
      toast.error(t('pagesCreatePlatform.toast.nameRequired'));
      return;
    }
    setSaving(true);
    try {
      const issues = phoneAppContentIssues(form.contentText);
      if (issues.length) throw new Error(t('pagesCreatePlatform.toast.configInvalid', { issues: issues.slice(0, 3).join('；') }));
      const body = {
        name: form.name.trim(),
        icon: form.icon,
        previews: form.previews,
        summary: form.summary.trim(),
        category: form.category.trim(),
        type: form.type,
        content: originalContent.current?.text === form.contentText
          ? originalContent.current.raw
          : phoneAppSpecFromText(form.contentText, form.type as PhoneAppFormType, form.name.trim()),
        applicableThemeTagIds: normalizeThemeTagIds(form.applicableThemeTagIds),
      };
      const res = editingId
        ? await platformAppsApi.update(token, editingId, body)
        : await platformAppsApi.create(token, body);
      if (!res.success) throw new Error(res.message || t('pagesCreatePlatform.toast.saveFailed'));
      const appId = res.data?.appId || editingId;
      if (!appId) throw new Error(t('pagesCreatePlatform.toast.saveFailed'));
      setEditingId(appId);
      if (!operator) {
        await uploadPhoneAppDraft(token, {
          ...body,
          appId,
          content: res.data?.content ?? body.content,
        }).catch((error: unknown) => {
          throw new Error((error instanceof Error && error.message) || t('pagesCreatePlatform.toast.uploadDraftFailed'));
        });
      }
      toast.success(target ? t('pagesCreatePlatform.toast.saved') : t('pagesCreatePlatform.toast.savedDraft'));
      if (target) leaveEditor();
      else {
        setEditingId(null);
        setForm(emptyForm());
      }
    } catch (e: unknown) {
      toast.error((e instanceof Error && e.message) || t('pagesCreatePlatform.toast.saveFailed'));
    } finally {
      setSaving(false);
    }
  };

  // 功能注释：实时预览——表单（对话生成 / 手改）一变就把最新配置推给 Romance 预览页，用游戏内同一套渲染器
  useEffect(() => {
    const onMsg = (e: MessageEvent) => {
      if (e.source === previewRef.current?.contentWindow && e.origin === window.location.origin && (e.data as { type?: string } | null)?.type === 'kkapp-preview-ready') setPreviewReady((n) => n + 1);
    };
    window.addEventListener('message', onMsg);
    return () => window.removeEventListener('message', onMsg);
  }, []);
  useEffect(() => {
    if (!previewReady) return;
    if (phoneAppContentIssues(form.contentText).length) return;
    const spec = phoneAppSpecFromText(form.contentText, form.type as PhoneAppFormType, form.name || t('pagesCreatePlatform.defaultAppName'));
    const timer = window.setTimeout(() => {
      previewRef.current?.contentWindow?.postMessage({
        type: 'kkapp-preview',
        spec,
        name: form.name || t('pagesCreatePlatform.previewAppName'),
      }, window.location.origin);
    }, 200);
    return () => window.clearTimeout(timer);
  }, [previewReady, form.contentText, form.type, form.name, t]);

  const saveLabel = operator
    ? t(saving ? 'pagesCreatePlatform.saveUploadBusy' : 'common.save')
    : saving
      ? t('pagesCreatePlatform.saveUploadBusy')
      : editingId
        ? t('pagesCreatePlatform.saveUploadEdit')
        : t('pagesCreatePlatform.saveUploadNew');

  const pagesHint = (() => {
    const issues = phoneAppContentIssues(form.contentText);
    if (issues.length) return <p className={styles.fieldError}>{issues.slice(0, 3).join('；')}</p>;
    const spec = phoneAppSpecFromText(form.contentText, form.type as PhoneAppFormType, form.name || t('pagesCreatePlatform.defaultAppName'));
    const detail = spec.pages.map((p) => t('pagesCreatePlatform.pageBlockSummary', { title: p.title, blocks: p.blocks.length })).join('、');
    return (
      <p className={styles.fieldHint}>
        {t('pagesCreatePlatform.pagesSummary', { count: spec.pages.length, detail })}
      </p>
    );
  })();

  if (target ? editingId !== target : !gateChecked || !allowed) {
    return (
      <div className={styles.gateShell}>
        <header className={styles.head}>
          <button type="button" className={styles.backBtn} onClick={leaveEditor}>
            ← {t('common.back')}
          </button>
          <h1 className={styles.title}>{t('pagesCreatePlatform.studioTitle')}</h1>
        </header>
        <p className={styles.hint}>
          {t(target
            ? editLoadFailed ? 'pagesCreatePlatform.toast.loadMineFailed' : 'pagesCreatePlatform.loading'
            : gateChecked ? 'pagesCreatePlatform.creatorIdentityLocked' : 'pagesCreatePlatform.checkingCreatorIdentity')}
        </p>
        {target && (
          <div className={styles.row}>
            {editLoadFailed && token && (
              <button type="button" className={styles.btnGhost} onClick={() => setEditRetry((attempt) => attempt + 1)}>
                {t('bookshelfUi.myMods.retry')}
              </button>
            )}
            <button type="button" className={styles.btnGhost} onClick={leaveEditor}>
              {t('pagesCreatePlatform.cancelEdit')}
            </button>
          </div>
        )}
      </div>
    );
  }

  return (
    <AppPageShell hideBottomNav>
    <div className={styles.shell} data-phone-app-studio="1">
      <header className={styles.headBar}>
        <button type="button" className={styles.iconBack} onClick={leaveEditor} aria-label={t('common.back')}>
          ←
        </button>
        <div className={styles.titleWrap}>
          {titleEditing ? (
            <input
              className={styles.titleInput}
              value={form.name}
              autoFocus
              maxLength={80}
              placeholder={t('pagesCreatePlatform.untitledWork')}
              onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
              onBlur={() => setTitleEditing(false)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') setTitleEditing(false);
              }}
            />
          ) : (
            <button type="button" className={styles.titleBtn} onClick={() => setTitleEditing(true)}>
              <span className={styles.titleText}>{form.name.trim() || t('pagesCreatePlatform.untitledWork')}</span>
              <span className={styles.titleEdit} aria-hidden>✎</span>
            </button>
          )}
        </div>
        <span className={styles.statusChip}>{statusLabel}</span>
        <div className={styles.menuWrap}>
          <button
            type="button"
            className={styles.iconMore}
            aria-label={t('pagesCreatePlatform.moreMenu')}
            aria-expanded={menuOpen}
            onClick={() => setMenuOpen((v) => !v)}
          >
            ⋯
          </button>
          {menuOpen ? (
            <div className={styles.menuPop} role="menu">
              <button type="button" role="menuitem" onClick={() => { setDraftOpen(true); setMenuOpen(false); }}>
                {t('pagesCreatePlatform.tabDraft')}
              </button>
              <label className={styles.menuUpload} role="menuitem">
                {codeBusy ? t('pagesCreatePlatform.codeUploading') : t('pagesCreatePlatform.codeUpload')}
                <input
                  type="file"
                  accept="application/json,.json,.kkapp,.txt"
                  hidden
                  disabled={codeBusy || chatBusy || saving}
                  onChange={(e) => {
                    void onUploadCode(e.target.files?.[0]);
                    e.target.value = '';
                  }}
                />
              </label>
              <button type="button" role="menuitem" disabled={saving || chatBusy} onClick={() => { setMenuOpen(false); void save(); }}>
                {saveLabel}
              </button>
              <label className={styles.menuType}>
                <span>{t('pagesCreatePlatform.typeLabel')}</span>
                <select
                  value={form.type}
                  onChange={(e) => setForm((f) => ({ ...f, type: e.target.value as PlatformAppType }))}
                >
                  {PLATFORM_APP_TYPE_OPTIONS.map((o) => (
                    <option key={o.value} value={o.value}>{o.label}</option>
                  ))}
                </select>
              </label>
            </div>
          ) : null}
        </div>
      </header>

      <div className={`${styles.underlineTabs} ${styles.splitHideTabs}`} role="tablist" aria-label={t('pagesCreatePlatform.viewSwitchAria')}>
        {([
          ['chat', t('pagesCreatePlatform.tabChatShort')],
          ['preview', t('pagesCreatePlatform.tabPreviewShort')],
        ] as const).map(([key, label]) => (
          <button
            key={key}
            type="button"
            role="tab"
            aria-selected={studioView === key}
            className={studioView === key ? styles.underlineTabOn : styles.underlineTab}
            onClick={() => setStudioView(key)}
          >
            {label}
          </button>
        ))}
      </div>

      <div className={styles.body}>
        {/* 功能注释：桌面宽屏对话与实时预览左右并排；窄屏仍按页签切换 */}
        {(
          <div className={`${styles.chatPane}${studioView === 'chat' ? '' : ` ${styles.narrowHidden}`}`} data-phone-app-ai="1">
            <div className={styles.chatLog} role="log" aria-live="polite">
              {turns.map((turn, i) => {
                const isLast = i === turns.length - 1;
                const ask = turn.role === 'assistant' && isLast && !chatBusy ? turn.choices : undefined;
                return (
                  <div key={`${turn.role}-${i}`} className={turn.role === 'user' ? styles.chatUser : styles.chatBot}>
                    {turn.role === 'assistant' ? (
                      <p className={styles.botName}>{t('pagesCreatePlatform.assistTitle')}</p>
                    ) : null}
                    {turn.text}
                    {ask?.options?.length ? (
                      <div className={styles.askUnderMsg} data-ask-choices="1">
                        {ask.options.map((opt) => {
                          const on = askPicked.includes(opt);
                          return (
                            <button
                              key={opt}
                              type="button"
                              className={on ? styles.fixChipOn : styles.fixChip}
                              disabled={saving}
                              onClick={() => {
                                if (ask.multiSelect) {
                                  setAskPicked((prev) => (on ? prev.filter((x) => x !== opt) : [...prev, opt]));
                                  return;
                                }
                                void sendChat(opt);
                              }}
                            >
                              {opt}
                            </button>
                          );
                        })}
                      </div>
                    ) : null}
                  </div>
                );
              })}

              {turns.length <= 1 && !chatBusy ? (
                <>
                  <p className={styles.planTip}>{t('pagesCreatePlatform.planTip')}</p>
                  <div className={styles.setupCard}>
                    <div className={styles.setupBlock}>
                      <div className={styles.refHead}>
                        <span className={styles.refIcon} aria-hidden>🖼</span>
                        <div>
                          <p className={styles.refTitle}>{t('pagesCreatePlatform.refTitle')}</p>
                          <p className={styles.refDesc}>{t('pagesCreatePlatform.refDesc')}</p>
                        </div>
                      </div>
                      {refImage ? (
                        <div className={styles.refPreviewRow}>
                          <img className={styles.refPreview} src={getImageUrl(refImage)} alt="" />
                          <button type="button" className={styles.btnGhost} onClick={() => setRefImage('')}>
                            {t('pagesCreatePlatform.refClear')}
                          </button>
                        </div>
                      ) : (
                        <label className={styles.refUpload}>
                          {refBusy ? t('pagesCreatePlatform.refUploading') : t('pagesCreatePlatform.refUpload')}
                          <input
                            type="file"
                            accept="image/*"
                            hidden
                            disabled={refBusy || chatBusy}
                            onChange={(e) => {
                              void onPickRefImage(e.target.files?.[0]);
                              e.target.value = '';
                            }}
                          />
                        </label>
                      )}
                      <p className={styles.refFoot}>{t('pagesCreatePlatform.refOptional')}</p>
                    </div>

                    <div className={styles.setupDivider} aria-hidden />

                    <div className={styles.setupBlock}>
                      <p className={styles.refTitle}>{t('pagesCreatePlatform.gameFieldsTitle')}</p>
                      <p className={styles.refDesc}>{t('pagesCreatePlatform.gameFieldsDesc')}</p>
                      {renderGameFieldsEditor()}
                      <label className={styles.codeUpload}>
                        {codeBusy ? t('pagesCreatePlatform.codeUploading') : t('pagesCreatePlatform.codeUpload')}
                        <input
                          type="file"
                          accept="application/json,.json,.kkapp,.txt"
                          hidden
                          disabled={codeBusy || chatBusy || saving}
                          onChange={(e) => {
                            void onUploadCode(e.target.files?.[0]);
                            e.target.value = '';
                          }}
                        />
                      </label>
                      <p className={styles.refFoot}>{t('pagesCreatePlatform.codeUploadHint')}</p>
                    </div>
                  </div>
                </>
              ) : null}

              {chatBusy ? <div className={styles.chatBot}>{t('pagesCreatePlatform.chatGenerating')}</div> : null}
              <div ref={endRef} />
            </div>

            <div className={styles.dock}>
              <div className={styles.chipRow}>
                {fixChips.map((chip) => (
                  <button
                    key={chip.id}
                    type="button"
                    className={styles.fixChip}
                    disabled={chatBusy || saving}
                    onClick={() => void sendChat(chip.prompt)}
                  >
                    {chip.label}
                  </button>
                ))}
                <button type="button" className={styles.fixChipDanger} disabled={chatBusy || saving} onClick={resetStudio}>
                  ↻ {t('pagesCreatePlatform.chipReset')}
                </button>
              </div>
              {(() => {
                const last = turns[turns.length - 1];
                const activeAsk = !chatBusy && last?.role === 'assistant' ? last.choices : undefined;
                const canSendPicked = !!(activeAsk?.multiSelect && askPicked.length);
                if (!canSendPicked) return null;
                return (
                  <div className={styles.askSendBar}>
                    <p className={styles.askSendSummary}>
                      {t('pagesCreatePlatform.askPickedSummary', {
                        count: askPicked.length,
                        items: askPicked.join('、'),
                      })}
                    </p>
                    <button
                      type="button"
                      className={styles.askSendBtn}
                      disabled={saving || chatBusy}
                      onClick={() => void sendChat(askPicked.join('、'))}
                    >
                      {t('pagesCreatePlatform.askSendPicked')}
                    </button>
                  </div>
                );
              })()}
              <div className={styles.composer}>
                <label className={styles.composerPlus} title={t('pagesCreatePlatform.refUpload')}>
                  +
                  <input
                    type="file"
                    accept="image/*"
                    hidden
                    disabled={refBusy || chatBusy}
                    onChange={(e) => {
                      void onPickRefImage(e.target.files?.[0]);
                      e.target.value = '';
                    }}
                  />
                </label>
                <textarea
                  value={chatInput}
                  onChange={(e) => setChatInput(e.target.value)}
                  placeholder={t('pagesCreatePlatform.chatPlaceholderSoft')}
                  disabled={chatBusy || saving}
                  rows={1}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) {
                      e.preventDefault();
                      const last = turns[turns.length - 1];
                      const canSendPicked = !chatBusy && last?.role === 'assistant' && last.choices?.multiSelect && askPicked.length;
                      void sendChat(chatInput.trim() ? chatInput : (canSendPicked ? askPicked.join('、') : chatInput));
                    }
                  }}
                />
                <button
                  type="button"
                  className={styles.sendIcon}
                  disabled={chatBusy || saving || (!chatInput.trim() && !(turns[turns.length - 1]?.role === 'assistant' && turns[turns.length - 1]?.choices?.multiSelect && askPicked.length))}
                  aria-label={t('pagesCreatePlatform.send')}
                  onClick={() => {
                    const last = turns[turns.length - 1];
                    const canSendPicked = last?.role === 'assistant' && last.choices?.multiSelect && askPicked.length;
                    void sendChat(chatInput.trim() ? chatInput : (canSendPicked ? askPicked.join('、') : chatInput));
                  }}
                >
                  ✈
                </button>
              </div>
              <p className={styles.dockHint}>
                <span>{t('pagesCreatePlatform.dockCmdEnter')}</span>
                <span>{t('pagesCreatePlatform.dockWriteDraft')}</span>
              </p>
            </div>
          </div>
        )}

        <div
          className={`${styles.previewPane}${studioView === 'preview' ? '' : ` ${styles.narrowHidden}`}`}
          aria-label={t('pagesCreatePlatform.livePreviewAria')}
        >
          <p className={styles.previewMeta}>{t('pagesCreatePlatform.livePreviewHint')}</p>
          {pagesHint}
          <iframe
            ref={previewRef}
            title={t('pagesCreatePlatform.previewFrameTitle')}
            className={styles.previewFrame}
            src={`${getAppBasePath()}/romance/?kkappPreview=1`}
          />
          {phoneAppContentIssues(form.contentText).length ? (
            <p className={styles.fieldError}>{t('pagesCreatePlatform.configErrorPreviewPaused')}</p>
          ) : null}
        </div>
      </div>

      {draftOpen ? (
        <div className={styles.draftOverlay} role="dialog" aria-modal="true" aria-label={t('pagesCreatePlatform.tabDraft')}>
          <div className={styles.draftSheet}>
            <div className={styles.draftSheetHead}>
              <h2 className={styles.cardTitle}>
                {editingId
                  ? t('pagesCreatePlatform.draftFieldsTitleEdit', { id: editingId })
                  : t('pagesCreatePlatform.draftFieldsTitle')}
              </h2>
              <button type="button" className={styles.btnGhost} onClick={() => setDraftOpen(false)}>
                {t('common.close')}
              </button>
            </div>
            <div className={styles.draftPane}>
              <section ref={editFormRef} className={styles.card}>
                <div className={styles.field}>
                  <label>{t('pagesCreatePlatform.codeUpload')}</label>
                  <p className={styles.fieldHint}>{t('pagesCreatePlatform.codeUploadHint')}</p>
                  <label className={styles.btnGhost}>
                    {codeBusy ? t('pagesCreatePlatform.codeUploading') : t('pagesCreatePlatform.codeUploadBtn')}
                    <input
                      type="file"
                      accept="application/json,.json,.kkapp,.txt"
                      hidden
                      disabled={codeBusy || saving}
                      onChange={(e) => {
                        void onUploadCode(e.target.files?.[0]);
                        e.target.value = '';
                      }}
                    />
                  </label>
                </div>
                <div className={styles.field}>
                  <label>{t('pagesCreatePlatform.gameFieldsTitle')}</label>
                  <p className={styles.fieldHint}>{t('pagesCreatePlatform.gameFieldsDesc')}</p>
                  {renderGameFieldsEditor()}
                </div>
                <div className={styles.field}>
                  <label htmlFor="app-brief">{t('pagesCreatePlatform.briefLabel')}</label>
                  <textarea
                    id="app-brief"
                    value={brief}
                    onChange={(e) => setBrief(e.target.value)}
                    placeholder={t('pagesCreatePlatform.briefPlaceholder')}
                  />
                </div>
                <div className={styles.field}>
                  <label>{t('pagesCreatePlatform.iconLabel')}</label>
                  <div className={styles.row}>
                    {form.icon ? (
                      <img className={styles.iconPreview} src={getImageUrl(form.icon)} alt="" />
                    ) : (
                      <span className={styles.iconPreview} />
                    )}
                    <label className={styles.btnGhost}>
                      {t('pagesCreatePlatform.uploadIcon')}
                      <input type="file" accept="image/*" hidden onChange={(e) => void onPickIcon(e.target.files?.[0])} />
                    </label>
                  </div>
                </div>
                <div className={styles.field}>
                  <label>{t('pagesCreatePlatform.previewImagesLabel')}</label>
                  <div className={styles.previewRow}>
                    {form.previews.map((p) => (
                      <img key={p} className={styles.previewThumb} src={getImageUrl(p)} alt="" />
                    ))}
                  </div>
                  <label className={styles.btnGhost}>
                    {t('pagesCreatePlatform.addPreview')}
                    <input type="file" accept="image/*" hidden onChange={(e) => void onPickPreview(e.target.files?.[0])} />
                  </label>
                </div>
                <div className={styles.field}>
                  <label htmlFor="app-summary">{t('pagesCreatePlatform.summaryLabel')}</label>
                  <input
                    id="app-summary"
                    value={form.summary}
                    onChange={(e) => setForm((f) => ({ ...f, summary: e.target.value }))}
                    placeholder={t('pagesCreatePlatform.summaryPlaceholder')}
                    maxLength={200}
                  />
                </div>
                <div className={styles.field}>
                  <label htmlFor="app-category">{t('pagesCreatePlatform.categoryLabel')}</label>
                  <input
                    id="app-category"
                    value={form.category}
                    onChange={(e) => setForm((f) => ({ ...f, category: e.target.value }))}
                    placeholder={t('pagesCreatePlatform.categoryPlaceholder')}
                    maxLength={40}
                  />
                </div>
                <div className={styles.field} data-applicable-themes="1">
                  <label>
                    {t('pagesCreatePlatform.applicableThemesLabel')}
                    <span className={styles.requiredMark}>*</span>
                    <span className={styles.fieldHint}>
                      {t('pagesCreatePlatform.applicableThemesHint', { count: form.applicableThemeTagIds.length })}
                    </span>
                  </label>
                  <div className={styles.themeWrap}>
                    {displayThemeTags.length === 0 ? (
                      <span className={styles.fieldHint}>{t('pagesCreatePlatform.themesLoading')}</span>
                    ) : (
                      displayThemeTags.map((tag) => {
                        const on = form.applicableThemeTagIds.includes(tag.id);
                        return (
                          <button
                            key={tag.id}
                            type="button"
                            aria-pressed={on}
                            className={on ? styles.themeChipOn : styles.themeChip}
                            onClick={() =>
                              setForm((f) => ({
                                ...f,
                                applicableThemeTagIds: toggleThemeTagId(f.applicableThemeTagIds, tag.id),
                              }))
                            }
                          >
                            {tag.name}
                          </button>
                        );
                      })
                    )}
                  </div>
                </div>
                <div className={styles.field}>
                  <label htmlFor="app-content">{t('pagesCreatePlatform.contentLabel')}</label>
                  <textarea
                    id="app-content"
                    value={form.contentText}
                    onChange={(e) => setForm((f) => ({ ...f, contentText: e.target.value }))}
                    placeholder={t('pagesCreatePlatform.contentPlaceholder')}
                    spellCheck={false}
                  />
                  {pagesHint}
                </div>
                <div className={styles.row}>
                  <button type="button" className={styles.btnPrimary} disabled={saving || chatBusy} onClick={() => void save()}>
                    {saveLabel}
                  </button>
                  <button type="button" className={styles.btnGhost} onClick={() => setDraftOpen(false)}>
                    {t('common.close')}
                  </button>
                </div>
              </section>
            </div>
          </div>
        </div>
      ) : null}
    </div>
    </AppPageShell>
  );
};

export default CreatePlatformApp;
