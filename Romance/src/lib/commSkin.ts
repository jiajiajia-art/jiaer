/* 通讯 App 皮肤用语：古风作品（传讯）里不得出现「绿信 / 朋友圈 / 视频」等现代词，界面、日志与 AI 提示词统一从这里取词。 */
import { worldPhoneCommSkinSet } from "../mods/registry";

const MODERN = { app: "绿信", moments: "朋友圈", contacts: "通讯录", discover: "发现", account: "绿信号", voice: "语音", video: "视频", red: "红包", transfer: "转账" } as const;
const ANCIENT: Record<keyof typeof MODERN, string> = { app: "传讯", moments: "雅集", contacts: "知交录", discover: "见闻", account: "传讯符号", voice: "传音", video: "传影", red: "锦囊", transfer: "汇银" };

export type CommTermKey = keyof typeof MODERN;
export const isAncientComm = () => worldPhoneCommSkinSet();
export const commTerm = (k: CommTermKey): string => (isAncientComm() ? ANCIENT[k] : MODERN[k]);
/** 功能注释：婚礼入口用语——现代用「结婚」，古风用「成亲」，禁止现代世界写死成亲 */
export const weddingTerm = (): string => (isAncientComm() ? "成亲" : "结婚");
export const weddingPromptTag = (): string => (isAncientComm() ? "成亲" : "结婚");
/** 发给 AI 的用语约束：古风时禁止现代通讯词与现代口语 */
export const commPromptHint = () => (isAncientComm()
  ? `（本作为古风世界：通讯法器叫「传讯」，动态叫「雅集」，通话叫「传音 / 传影」。言谈须合时代：不得出现绿信、朋友圈、手机、视频、电脑、OK、洋话、行了行了、搞定、差不多得了、芭比Q 等现代词与现代顶撞口吻；可用「奴婢」「回主子话」「喏」等合身份的旧称。）`
  : "");
