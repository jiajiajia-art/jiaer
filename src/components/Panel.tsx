import type { ElementType, HTMLAttributes } from 'react';

/** 宣纸卡片：各页侧栏、详情区、信息栏共用的底色与描边。 */
export function Panel({ as: Tag = 'div', className = '', ...rest }: HTMLAttributes<HTMLElement> & { as?: ElementType }) {
  return <Tag className={'rounded-[4px] bg-paper-light/85 border border-ink/10 ' + className} {...rest} />;
}
