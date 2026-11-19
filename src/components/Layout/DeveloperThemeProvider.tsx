import type { ReactNode } from 'react';
import { ConfigProvider } from 'antd';
import { useDeveloperTheme } from './developerTheme';

export default function DeveloperThemeProvider({ children }: { children: ReactNode }) {
  const developerTheme = useDeveloperTheme();
  return <ConfigProvider theme={developerTheme}>{children}</ConfigProvider>;
}
