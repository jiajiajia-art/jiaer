/** 活动主页：主题简称-年月.html，如 furry-healing-202608.html */
export const ACTIVITY_PAGE_HTML_FILENAME_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*-[0-9]{6}\.html$/;

/** 结果公示：主题简称-年月-result.html，如 furry-healing-202608-result.html */
export const ACTIVITY_RESULT_HTML_FILENAME_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*-[0-9]{6}-result\.html$/;

export const ACTIVITY_PAGE_HTML_NAME_HINT = '命名：主题简称-年月.html，如 furry-healing-202608.html';
export const ACTIVITY_RESULT_HTML_NAME_HINT = '命名：主题简称-年月-result.html，如 furry-healing-202608-result.html';

export type ActivityHtmlFileKind = 'page' | 'result';

export function validateActivityHtmlFileName(
  fileName: string,
  kind: ActivityHtmlFileKind = 'page',
): string | null {
  const name = String(fileName || '').trim();
  if (!name) return '请选择 HTML 文件';
  if (kind === 'result') {
    if (!ACTIVITY_RESULT_HTML_FILENAME_RE.test(name)) {
      return `文件名不合规。${ACTIVITY_RESULT_HTML_NAME_HINT}`;
    }
    return null;
  }
  if (!ACTIVITY_PAGE_HTML_FILENAME_RE.test(name)) {
    return `文件名不合规。${ACTIVITY_PAGE_HTML_NAME_HINT}`;
  }
  return null;
}
