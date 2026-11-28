import type { ComponentType } from 'react';
import type { PageId } from './router';
import HomePage from '../pages/HomePage';
import SchedulePage from '../pages/SchedulePage';
import EventPage from '../pages/EventPage';
import RosterPage from '../pages/RosterPage';
import KidPage from '../pages/KidPage';
import MatchPage from '../pages/MatchPage';
import ClansPage from '../pages/ClansPage';
import ClanPage from '../pages/ClanPage';
import PromotePage from '../pages/PromotePage';
import ChroniclePage from '../pages/ChroniclePage';
import SkillsPage from '../pages/SkillsPage';
import EstatePage from '../pages/EstatePage';

/** cover：封面（无顶栏、无时辰栏、无局内菜单）；game：局内页面（共用 GameHeader + ClockBar） */
export const PAGES: Record<PageId, { title: string; kind: 'cover' | 'game'; Component: ComponentType }> = {
  home: { title: '乌衣深院 · 开局说亲', kind: 'cover', Component: HomePage },
  schedule: { title: '乌衣深院 · 府中舆图', kind: 'game', Component: SchedulePage },
  event: { title: '乌衣深院 · 宅事', kind: 'game', Component: EventPage },
  roster: { title: '乌衣深院 · 位份册', kind: 'game', Component: RosterPage },
  kid: { title: '乌衣深院 · 子嗣', kind: 'game', Component: KidPage },
  match: { title: '乌衣深院 · 婚配', kind: 'game', Component: MatchPage },
  clans: { title: '乌衣深院 · 世家', kind: 'game', Component: ClansPage },
  clan: { title: '乌衣深院 · 世家谱牒', kind: 'game', Component: ClanPage },
  promote: { title: '乌衣深院 · 位份晋升', kind: 'game', Component: PromotePage },
  skills: { title: '乌衣深院 · 技艺', kind: 'game', Component: SkillsPage },
  chronicle: { title: '乌衣深院 · 家族纪事', kind: 'game', Component: ChroniclePage },
  estate: { title: '乌衣深院 · 嫁妆产业', kind: 'game', Component: EstatePage },
};

/** 「☰」菜单（局内） */
export const MENU: { id: PageId; label: string; hint: string; icon: string; sub?: boolean }[] = [
  { id: 'roster', label: '位份册', hint: '人物 · 心结', icon: 'mdi:book-open-page-variant-outline' },
  { id: 'kid', label: '子嗣', hint: '教养 · 婚宦 · 生平', icon: 'mdi:baby-face-outline' },
  { id: 'match', label: '婚配', hint: '议婚 · 遣媒 · 六礼', icon: 'mdi:ring' },
  { id: 'clans', label: '世家', hint: '诸姓人物 · 交游', icon: 'mdi:bank-outline' },
  { id: 'clan', label: '世家谱牒', hint: '一姓详情 · 姻亲', icon: 'mdi:family-tree', sub: true },
  { id: 'promote', label: '晋升', hint: '月终议位', icon: 'mdi:stairs-up' },
  { id: 'skills', label: '技艺', hint: '修习 · 心得 · 流派', icon: 'mdi:sprout-outline' },
  { id: 'estate', label: '产业', hint: '嫁妆 · 田庄 · 店铺', icon: 'mdi:treasure-chest-outline' },
  { id: 'chronicle', label: '纪事', hint: '生平 · 子孙谱', icon: 'mdi:script-text-outline' },
];
