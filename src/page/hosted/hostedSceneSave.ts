import type { HostedConfig, HostedItem, HostedScene } from '../../api/hostedGameApi';

export function mergeHostedSceneSave(config: HostedConfig, scene: HostedScene, targetIndex: number | null) {
  const scenes = [...config.ai.scenes];
  const savedIndex = targetIndex === null ? scenes.length : targetIndex;
  if (targetIndex === null) scenes.push(scene);
  else scenes[targetIndex] = scene;
  return { config: { ...config, ai: { ...config.ai, scenes } }, savedIndex };
}

export function mergeHostedItemSave(config: HostedConfig, item: HostedItem, targetIndex: number | null) {
  const definitions = [...config.items.definitions];
  const savedIndex = targetIndex ?? definitions.length;
  if (targetIndex === null) definitions.push(item);
  else definitions[targetIndex] = item;
  return { config: { ...config, items: { ...config.items, definitions } }, savedIndex };
}
