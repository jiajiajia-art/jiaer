import { useMemo } from 'react';
import type { ThemeConfig } from 'antd';
import { readThemeColor, resolveMode, useThemeSettings } from '../../lib/theme';
import { createDeveloperTheme } from './developerThemeTokens';

export function useDeveloperTheme(): ThemeConfig {
  const { theme: themeId, mode } = useThemeSettings();
  return useMemo(() => {
    const color = (name: string) => readThemeColor(`var(--color-${name})`);
    return createDeveloperTheme({
      primary: color('primary'),
      primaryFg: color('primary-fg'),
      primaryLighter: color('primary-lighter'),
      bg: color('bg'),
      surface: color('surface'),
      surface2: color('surface-2'),
      text: color('text'),
      textSecondary: color('text-secondary'),
      border: color('border'),
      info: color('info'),
      success: color('success'),
      highlight: color('highlight'),
      danger: color('danger'),
    }, resolveMode(mode));
    // 主题色变化时需要重新读取 CSS 变量，即使 hook 体内没有直接使用 themeId。
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [themeId, mode]);
}
