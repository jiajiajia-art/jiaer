/**
 * 功能注释：生活开销包叠到非娱乐圈世界时的伙食底稿。
 * 只有名称 / 花费 / 默认档，不含体能·压力·造型·名气等娱乐圈字段。
 * 独立文件，避免测试拉起 star2005 / yaml。
 */
import type { MealPlan } from "../game/data";

export const PACK_MEALS_STARTER: MealPlan[] = [
  { id: "simple", name: "简单凑合", desc: "能省则省", cost: 300 },
  { id: "home", name: "家常饭菜", desc: "踏实养人", cost: 1000, default: true },
  { id: "treat", name: "吃顿好的", desc: "犒劳自己", cost: 3000 },
];

export function mealsPackStarter(): MealPlan[] {
  return structuredClone(PACK_MEALS_STARTER);
}