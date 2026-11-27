import type { HostedConfig } from '../../api/hostedGameApi';

// 只提醒已有调用入口的变动，新建场景和展示名称不需要同步代码。
export function hostedConfigChanges(previous: HostedConfig, next: HostedConfig): string[] {
  const changes: string[] = [];
  for (const scene of previous.ai.scenes) {
    const current = next.ai.scenes.find(row => row.sceneCode === scene.sceneCode);
    if (!current) changes.push(`AI 场景 sceneCode「${scene.sceneCode}」已修改或删除`);
    else if (scene.enabled && !current.enabled) changes.push(`AI 场景「${scene.sceneCode}」已停用`);
  }
  for (const item of previous.items.definitions) {
    const current = next.items.definitions.find(row => row.itemId === item.itemId);
    if (!current) changes.push(`道具 itemId「${item.itemId}」已修改或删除`);
    else if (item.enabled && !current.enabled) changes.push(`道具「${item.itemId}」已停用`);
  }
  if (previous.ai.enabled && !next.ai.enabled) changes.push('AI 能力已关闭');
  if (previous.items.enabled && !next.items.enabled) changes.push('道具能力已关闭');
  return changes;
}
