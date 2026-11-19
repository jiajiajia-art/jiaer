import { theme, type ThemeConfig } from 'antd';

export type DeveloperThemeColors = {
  primary: string;
  primaryFg: string;
  primaryLighter: string;
  bg: string;
  surface: string;
  surface2: string;
  text: string;
  textSecondary: string;
  border: string;
  info: string;
  success: string;
  highlight: string;
  danger: string;
};

export function createDeveloperTheme(colors: DeveloperThemeColors, mode: 'light' | 'dark'): ThemeConfig {
  return {
    algorithm: mode === 'dark' ? theme.darkAlgorithm : theme.defaultAlgorithm,
    token: {
      colorPrimary: colors.primary,
      colorInfo: colors.info,
      colorSuccess: colors.success,
      colorWarning: colors.highlight,
      colorError: colors.danger,
      colorBgLayout: colors.bg,
      colorBgContainer: colors.surface,
      colorBgElevated: colors.surface,
      colorText: colors.text,
      colorTextSecondary: colors.textSecondary,
      colorBorder: colors.border,
      colorBorderSecondary: colors.border,
      borderRadius: 8,
      borderRadiusLG: 12,
      controlHeight: 36,
      controlHeightLG: 40,
    },
    components: {
      Button: { borderRadius: 8, controlHeight: 36 },
      Card: { borderRadiusLG: 12 },
      Menu: {
        activeBarBorderWidth: 0,
        itemBg: 'transparent',
        subMenuItemBg: 'transparent',
        itemSelectedBg: colors.primaryLighter,
        itemSelectedColor: colors.primaryFg,
        itemHoverColor: colors.primaryFg,
        itemHeight: 42,
        itemBorderRadius: 8,
        groupTitleColor: colors.textSecondary,
        groupTitleFontSize: 12,
      },
      Table: {
        headerBg: colors.surface2,
        borderColor: colors.border,
        rowHoverBg: colors.primaryLighter,
      },
      Select: { optionSelectedBg: colors.primaryLighter },
    },
  };
}
