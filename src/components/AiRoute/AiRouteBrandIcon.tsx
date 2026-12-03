/**
 * 功能注释：AI 线路分组 / 模型图标。
 * 全部分组统一同一枚抠好透明底的宝箱，风格统一；后端 groupIcon 仅作加载失败兜底不再优先。
 */
import React from 'react';

export type AiBrandKey =
  | 'deepseek'
  | 'doubao'
  | 'epone'
  | 'openai'
  | 'claude'
  | 'gemini'
  | 'qwen'
  | 'platform'
  | 'generic';

const CHEST_SRC = `${import.meta.env.BASE_URL}data/assets/ai-brand-chest.png`;

/** 功能注释：从分组名 / 线路名推断品牌（保留给筛选 / 文案等逻辑复用） */
export function resolveAiBrandKey(...parts: Array<string | undefined | null>): AiBrandKey {
  const s = parts.filter(Boolean).join(' ').toLowerCase();
  if (!s.trim()) return 'generic';
  if (/deepseek|深度求索/.test(s)) return 'deepseek';
  if (/doubao|豆包|\bark\b|volc|火山/.test(s)) return 'doubao';
  if (/epone|ggb|ggb\.today/.test(s)) return 'epone';
  if (/openai|gpt|chatgpt|\bo1\b|\bo3\b/.test(s)) return 'openai';
  if (/claude|anthropic/.test(s)) return 'claude';
  if (/gemini|google|bard/.test(s)) return 'gemini';
  if (/qwen|通义|dashscope|阿里/.test(s)) return 'qwen';
  if (/平台|默认|funloom|织梦/.test(s)) return 'platform';
  return 'generic';
}

type Props = {
  group?: string;
  name?: string;
  /** 功能注释：兼容旧调用；统一宝箱后不再优先使用 */
  src?: string;
  className?: string;
};

/** 功能注释：分组头 / 线路行共用同一宝箱图标 */
export default function AiRouteBrandIcon({ group, name, className }: Props) {
  const label = group || name || '线路';
  return (
    <span className={className} role="img" aria-label={label} title={label}>
      <img
        src={CHEST_SRC}
        alt=""
        draggable={false}
        style={{
          display: 'block',
          width: '100%',
          height: '100%',
          objectFit: 'contain',
          background: 'transparent',
        }}
      />
    </span>
  );
}
