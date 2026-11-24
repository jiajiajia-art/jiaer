import { compressImage, rememberImageAsset } from "./freeStyle";
import { upsertRomanceCloudAsset, uploadLocationImageFile } from "./platformCreatorAssets";
import { fileToScenePortraitDataUrl } from "./scenePortrait";

/** 上传图片文件并返回作品字段可引用的云端地址。 */
export async function saveWorkImage(source: File | string, scenePortrait = false, max?: number, onLibraryError?: (error: unknown) => void): Promise<string> {
  let file: File;
  if (typeof source === "string") {
    const response = await fetch(source);
    if (!response.ok) throw new Error("无法读取图片");
    const image = await response.blob();
    file = new File([image], "work-image", { type: image.type });
  } else {
    file = source;
  }
  if (scenePortrait || max !== undefined) {
    const dataUrl = scenePortrait
      ? await fileToScenePortraitDataUrl(file)
      : await compressImage(file, max);
    const image = await (await fetch(dataUrl)).blob();
    file = new File([image], "work-image", { type: image.type });
  }
  const url = await uploadLocationImageFile(file);
  if (onLibraryError) {
    void upsertRomanceCloudAsset({ url, name: "AI 生图", at: Date.now(), temp: false }).catch((error) => {
      if (!rememberImageAsset(url, "AI 生图", undefined, false)) onLibraryError(error);
    });
  }
  return url;
}
