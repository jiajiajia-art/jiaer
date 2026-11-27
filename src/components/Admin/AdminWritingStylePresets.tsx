import { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { writingStylePresetsApi, type ManagedWritingStylePreset } from '../../api/galgame/writingStylePresets';
import { WRITING_STYLE_GROUP_LABELS } from '../../lib/galgame/writingStylePresets';
import { useAuthStore } from '../../store/useAuthStore';
import styles from './AdminLocationLibraryManager.module.css';

export default function AdminWritingStylePresets() {
  const token = useAuthStore((state) => state.user?.token);
  const [items, setItems] = useState<ManagedWritingStylePreset[] | null>(null);
  const [loadError, setLoadError] = useState('');
  const [form, setForm] = useState<ManagedWritingStylePreset | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!token) return;
    let current = true;
    writingStylePresetsApi.manage(token).then((data) => {
      if (current) setItems(data);
    }).catch((error: Error) => {
      if (current) setLoadError(error.message);
    });
    return () => { current = false; };
  }, [token]);

  const save = async () => {
    if (!token || !form || saving) return;
    setSaving(true);
    try {
      const saved = await writingStylePresetsApi.save(token, form);
      setItems((current) => current?.some((item) => item.id === saved.id)
        ? current.map((item) => item.id === saved.id ? saved : item)
        : [...(current ?? []), saved]);
      setForm(null);
      toast.success('文风预设已保存');
    } catch (error) {
      toast.error(error instanceof Error ? error.message : '保存失败');
    } finally {
      setSaving(false);
    }
  };

  return (
    <section className={styles.root}>
      <header className={styles.header}>
        <h2 className={styles.title}>文风预设管理</h2>
        <button type="button" className={styles.stylePrimary} disabled={!items || saving} onClick={() => setForm({
          id: crypto.randomUUID(), label: '', group: 'style', hint: '', prompt: '', enabled: false,
        })}>新增预设</button>
      </header>
      {loadError ? <p role="alert">{loadError}</p> : items === null ? <p role="status">正在加载文风预设…</p> : null}
      {form && (
        <form className={styles.formPlain} onSubmit={(event) => { event.preventDefault(); void save(); }}>
          <fieldset disabled={saving}>
            <label className={styles.formRow}>名称
              <input className={styles.input} required maxLength={80} value={form.label} onChange={(event) => setForm({ ...form, label: event.target.value })} />
            </label>
            <label className={styles.formRow}>分类
              <select className={styles.input} value={form.group} onChange={(event) => setForm({ ...form, group: event.target.value as ManagedWritingStylePreset['group'] })}>
                {Object.entries(WRITING_STYLE_GROUP_LABELS).map(([id, label]) => <option key={id} value={id}>{label}</option>)}
              </select>
            </label>
            <label className={styles.formRow}>玩家可见简介
              <input className={styles.input} maxLength={200} value={form.hint ?? ''} onChange={(event) => setForm({ ...form, hint: event.target.value })} />
            </label>
            <label className={styles.formRow}>剧情生成提示词
              <textarea className={styles.textarea} required rows={5} maxLength={5000} value={form.prompt} onChange={(event) => setForm({ ...form, prompt: event.target.value })} />
            </label>
            <label className={styles.checkRow}>
              <input type="checkbox" checked={form.enabled} onChange={(event) => setForm({ ...form, enabled: event.target.checked })} />
              启用后供玩家勾选
            </label>
            <div className={styles.styleActions}>
              <button type="button" className={styles.styleGhost} onClick={() => setForm(null)}>取消</button>
              <button type="submit" className={styles.stylePrimary}>{saving ? '保存中…' : '保存'}</button>
            </div>
          </fieldset>
        </form>
      )}
      <div className={styles.styleGrid}>
        {items?.map((item) => (
          <article className={styles.styleCard} key={item.id}>
            <div className={styles.body}>
              <span className={item.enabled ? styles.badge : styles.badgeOff}>{item.enabled ? '已启用' : '已停用'}</span>
              <h3 className={styles.name}>{item.label}</h3>
              <p>{WRITING_STYLE_GROUP_LABELS[item.group]}{item.hint ? ` · ${item.hint}` : ''}</p>
              <button type="button" disabled={saving} className={styles.btn} onClick={() => setForm(item)}>编辑</button>
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}
