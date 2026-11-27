/**
 * 功能注释：保存手机应用草稿后，打成 phone_app .kkmod 上传组件商店（私有测试）。
 */
import { playModStoreApi } from '../api/playMod/playModApi';
import { buildPhoneAppKkmodPackage } from './platformAppKkmod';

export type UploadPhoneAppDraftInput = {
  appId: string;
  name: string;
  summary?: string;
  icon?: string;
  type?: string;
  category?: string;
  content?: unknown;
  version?: string;
};

/** 功能注释：把平台应用草稿打包装进组件商店；失败抛 Error 供调用方 toast。 */
export async function uploadPhoneAppDraft(
  token: string,
  app: UploadPhoneAppDraftInput,
): Promise<{ message?: string }> {
  const pkg = buildPhoneAppKkmodPackage({
    appId: app.appId,
    name: app.name,
    summary: app.summary,
    icon: app.icon,
    type: String(app.type || 'browse'),
    category: app.category,
    content: app.content,
    version: app.version,
  });
  const res = await playModStoreApi.uploadKkmod(token, {
    filename: `${pkg.manifest.slug}.kkmod`,
    package: pkg,
    engineVersion: '1.0.0',
  });
  if (!res.success && !res.ok) {
    throw new Error(res.message || res.data?.message || '上传草稿失败');
  }
  return { message: res.data?.message || res.message };
}
