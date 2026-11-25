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