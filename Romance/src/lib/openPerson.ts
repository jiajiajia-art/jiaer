import { onClearPlayerMemory } from "./saveScope";

/** 从别处直接打开某人的人物详情：记下目标并切到「人脉」 */
let pendingPerson: string | null = null;
onClearPlayerMemory(() => { pendingPerson = null; });

export function takePendingPerson(): string | null {
  const p = pendingPerson;
  pendingPerson = null;
  return p;
}

export function openPerson(id: string) {
  pendingPerson = id;
  window.dispatchEvent(new CustomEvent("star:openperson", { detail: id }));
  window.dispatchEvent(new CustomEvent("star:navtab", { detail: "npc" }));
}

/** 功能注释：关掉各入口人物档案弹窗（人脉 / 文本链 / 新结识等共用） */
export function closePerson() {
  pendingPerson = null;
  window.dispatchEvent(new CustomEvent("star:closeperson"));
}

/**
 * 功能注释：表白/亲密等关系事件后回到主剧情——关档案并切到 home（横屏收起侧栏）。
 * 与 phone:interrupt 同语义，供人脉档案入口与弹窗「继续」共用。
 */
export function resumeMainStory() {
  closePerson();
  window.dispatchEvent(new CustomEvent("star:resumemain"));
}