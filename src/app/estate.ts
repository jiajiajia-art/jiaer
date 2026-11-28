import { SAVE_KEY } from './gameStore';
import { coreText } from '../legacy/runtime';

/* ===== 嫁妆与产业 =====
 * 数据：存档 s.dowry（本系统）。原版 s.estate 仍保存家债与月例；其中「田庄 tian / 铺面 pu」两个计数
 *       改由本系统换算（个人嫁妆 + 夫妻共有中的田庄、店铺），原版的置产、籍没、和离逻辑照旧读写这两个数，
 *       每次结算前由 reconcile() 双向对齐。
 * 结算：舆图月终 estateMonth() 调用 window.__wuyiDowry.month(S)，由本系统结算产业进项（替代原版按计数掷骰）；
 *       俸禄、管家中饱、月例、家债仍由原版处理。产业页只在漏结时补账。
 * 公式：本期收入 = 基础收益 × 经营能力 × 当前环境 − 月钱维护。店铺/桑园/宅院每月结算，田庄每季（三、六、九、十二月）。
 * 剧情：每月结算后至多触发一桩「产业宅事」，限期两月处置，逾期按「置之不理」结局。 */

export type Kind = 'tian' | 'pu' | 'sang' | 'zhai';
export type Own = 'si' | 'gong' | 'fu';
export type Asset = {
  id: string; kind: Kind; name: string; loc: string; value: number; base: number; own: Own;
  mgr: { name: string; skill: number; loyal: number };
  servants: number; cond: number; level: number; env: number;
  dispute?: boolean; disaster?: boolean; hidden?: boolean; heir?: string; heirId?: string;
  last: number; silk?: number; from?: string;
};
export type Choice = { key: string; label: string; hint: string; need?: string };
export type Pending = { id: string; title: string; who: string; text: string; due: number; lapse: string; asset?: string; pid?: string; kid?: string; amount?: number; choices: Choice[] };
export type Dowry = {
  v: 2; tier: string; tierNote: string; last: number;
  assets: Asset[];
  chest: { gold: number; silk: number; jewel: number; cloth: number; maids: number };
  ledger: { m: number; text: string; amt: number }[];
  pending: Pending | null;
  story: { m: number; title: string; text: string }[];
  flags: Record<string, number>;
  yaoPid?: string;
};
type Me = { wei: number; xian: number; chong: number; jia: number; zi: number; age?: number };
type Person = { id: string; name: string; call?: string; rank: number; status?: string; yuan?: number };
export type Kid = { id: string; name?: string; title?: string; sex: string; di?: boolean; alive?: boolean; father?: unknown; mother?: string; age?: number; away?: boolean };
export type Save = {
  year: number; month: number; route?: string; natal?: string; ended?: boolean;
  me: Me;
  lord?: { name?: string; office?: string; alive?: boolean; car?: { rank?: number; tan?: number; out?: number } };
  jia?: { name?: string; alive?: boolean };
  people?: Person[];
  kids?: Kid[];
  clans?: Record<string, { rel: number }>;
  origin?: { fortune?: string };
  flags?: Record<string, unknown>;
  estate?: { tian?: number; pu?: number; debt?: number; liyue?: string };
  chron?: { t: string; age?: number; x: string; tag: string }[];
  dowry?: Dowry;
};

export const KIND: Record<Kind, { n: string; icon: string; cycle: string; d: string }> = {
  tian: { n: '田庄', icon: 'mdi:sprout', cycle: '每季', d: '每季收粮纳租；受水旱、佃户影响' },
  pu: { n: '店铺', icon: 'mdi:storefront-outline', cycle: '每月', d: '每月进项；受地段、货物、掌柜影响' },
  sang: { n: '桑园织坊', icon: 'mdi:spool', cycle: '每月', d: '出绢帛，可售可作礼' },
  zhai: { n: '宅院铺面', icon: 'mdi:home-city-outline', cycle: '每月', d: '收赁钱、壮门面，维护费高' },
};
export const OWN: Record<Own, { n: string; d: string; tone: string }> = {
  si: { n: '个人嫁妆', d: '女君自管，进项全归私库；夫家不得擅动，和离时可携走', tone: 'text-zhu border-zhu/40' },
  gong: { n: '夫妻共有', d: '进项与郎君各半；换人、扩建、修缮、传承须郎君点头', tone: 'text-dai border-dai/40' },
  fu: { n: '夫家产业', d: '阿家与族中统管，女君只能过目；盈亏牵动「夫家账」', tone: 'text-ink-400 border-ink/25' },
};

const R = () => Math.random();
const pick = <T,>(a: T[]) => a[Math.floor(R() * a.length)];
const rint = (lo: number, hi: number) => lo + Math.floor(R() * (hi - lo + 1));
const cl = (v: number) => Math.max(0, Math.min(100, Math.round(v)));
const odds = (v: number, need: number) => Math.max(0.1, Math.min(0.9, 0.5 + (v - need) / 25));
export const mIdx = (s: Save) => s.year * 12 + (s.month - 1);
export const monthOf = (m: number) => (m % 12) + 1;
const lordOn = (s: Save) => !!s.lord && s.lord.alive !== false;
const jiaOn = (s: Save) => !!s.jia && s.jia.alive !== false;
const jiaN = (s: Save) => (jiaOn(s) ? '阿家' : '族中长辈');
const lordN = (s: Save) => s.lord?.name || '郎君';
const concs = (s: Save) => (s.people || []).filter((p) => p.status !== 'gone' && p.rank >= 1);
const callOf = (p: Person) => p.call || p.name;
const flags = (s: Save) => (s.flags || (s.flags = {})) as Record<string, unknown>;

const MGR = ['陈管事', '周掌柜', '吴老丈', '钱账房', '沈掌柜', '许管事', '顾老', '孙掌柜', '褚管事', '刘账房', '葛掌柜', '陆管事'];
const LOC: Record<Kind, string[]> = {
  tian: ['会稽山阴', '吴郡嘉兴', '丹阳句容', '晋陵曲阿', '吴兴乌程'],
  pu: ['建康大市', '秦淮南岸', '长干里', '朱雀航', '东市'],
  sang: ['吴兴', '会稽剡县', '义兴', '吴郡海盐'],
  zhai: ['乌衣巷口', '青溪', '秣陵', '御道东'],
};
const NAMES: Record<Kind, string[]> = {
  tian: ['东皋庄', '湖田别业', '南塘田庄', '柘溪庄', '梅岭庄'],
  pu: ['香药铺', '纸笔铺', '绸缎铺', '米肆', '漆器铺', '药肆'],
  sang: ['桑园', '织坊', '蚕室'],
  zhai: ['临街铺面', '别院', '赁宅'],
};
const BASE: Record<Kind, [number, number]> = { tian: [70, 110], pu: [18, 30], sang: [12, 20], zhai: [10, 16] };

let seq = 0;
function mk(kind: Kind, own: Own, scale = 1, from = ''): Asset {
  const base = Math.round(rint(...BASE[kind]) * scale);
  return {
    id: kind + Date.now().toString(36) + seq++, kind, name: pick(NAMES[kind]), loc: pick(LOC[kind]),
    base, value: Math.round(base * (kind === 'tian' ? 4 : 12) * 2.2), own,
    mgr: { name: pick(MGR), skill: +(0.8 + R() * 0.4).toFixed(2), loyal: rint(50, 75) },
    servants: kind === 'tian' ? rint(6, 10) : rint(2, 4), cond: rint(60, 90), level: 1, env: 1, last: 0, from,
  };
}

/* ---------- 开局嫁妆：身份 × 娘家 × 夫家家道 ---------- */
export function genDowry(s: Save): Dowry {
  const route = s.route || 'didi';
  const A: Asset[] = [];
  let chest = { gold: 0, silk: 0, jewel: 0, cloth: 0, maids: 0 };
  let tier = '', note = '';
  if (route === 'didi') {
    tier = '高门嫡女';
    note = '嫡母亲点的妆奁：田庄、店铺、桑园、临街铺面四处，另有本家陪嫁管事一名，金银绢帛俱全。';
    A.push(mk('tian', 'si', 1.2, '嫁妆'), mk('pu', 'si', 1, '嫁妆'), mk('sang', 'si', 1, '嫁妆'), mk('zhai', 'si', 1, '嫁妆'));
    A[0].mgr = { name: '陪嫁管事' + pick(['崔福', '王顺', '傅忠']), skill: 1.2, loyal: 92 };
    chest = { gold: 300, silk: 60, jewel: 3, cloth: 20, maids: 4 };
  } else if (route === 'wuxing') {
    tier = '吴姓富女';
    note = '江东庄园之女，嫁妆以田庄、织坊为主，金银绢帛最多；本家庄头随嫁打理。钱多而根浅，最易招人眼红。';
    A.push(mk('tian', 'si', 1.4, '嫁妆'), mk('tian', 'si', 1, '嫁妆'), mk('sang', 'si', 1.3, '嫁妆'), mk('pu', 'si', 1, '嫁妆'));
    A[0].mgr = { name: '本家庄头' + pick(['钱四', '沈大', '朱老']), skill: 1.25, loyal: 88 };
    chest = { gold: 420, silk: 120, jewel: 2, cloth: 30, maids: 3 };
  } else if (route === 'shuchu') {
    tier = '庶出之女';
    note = '嫡母做主，妆奁单薄：一处薄田、少许金银首饰衣料，一两名陪嫁丫鬟。生母偷偷塞了一只银镯。';
    A.push(mk('tian', 'si', 0.5, '嫁妆'));
    chest = { gold: 80, silk: 6, jewel: 2, cloth: 12, maids: rint(1, 2) };
  } else {
    tier = '将门次女';
    note = '军功次门，家资不丰：一处田庄、一间小铺，余者多是兵器甲胄一类压箱之物。须靠经营与娘家接济慢慢积攒。';
    A.push(mk('tian', 'si', 0.7, '嫁妆'), mk('pu', 'si', 0.6, '嫁妆'));
    chest = { gold: 120, silk: 10, jewel: 1, cloth: 8, maids: 2 };
  }
  // 夫妻共有：成婚时夫家拨给小两口的一间铺子
  A.push(mk('pu', 'gong', 1.1, '成婚时夫家所拨'));
  // 夫家产业：随家道而定
  const fort = s.origin?.fortune || '平稳';
  const fs = fort === '鼎盛' ? 1.6 : fort === '中落' ? 0.8 : 1.2;
  const fa = mk('tian', 'fu', fs, '夫家祖产'), fb = mk('zhai', 'fu', fs, '夫家祖产');
  fa.mgr = { name: jiaN(s) + '亲信' + pick(['赵管事', '孙管事']), skill: fort === '中落' ? 0.75 : 0.95, loyal: 40 };
  if (fort === '中落') { fa.cond = 40; fb.cond = 35; }
  A.push(fa, fb);
  const m = mIdx(s);
  const d: Dowry = { v: 2, tier, tierNote: note, last: m, assets: A, chest, ledger: [], pending: null, story: [], flags: { fam: fort === '中落' ? -40 : 0 } };
  log(d, m, `${tier}出阁，嫁妆入府：产业 ${A.filter((a) => a.own === 'si').length} 处`, 0);
  return d;
}

/* ---------- 估算 ---------- */
export function envOf(a: Asset) {
  const condF = 0.6 + a.cond / 250;
  const need = a.kind === 'tian' ? 8 : 3;
  const staffF = Math.min(1.1, 0.7 + (a.servants / need) * 0.3);
  return +(a.env * condF * staffF * (a.dispute ? 0.7 : 1) * (a.disaster ? 0.45 : 1)).toFixed(2);
}
export const baseOf = (a: Asset) => Math.round(a.base * (1 + (a.level - 1) * 0.3));
export const grossOf = (a: Asset) => Math.round(baseOf(a) * a.mgr.skill * envOf(a));
export function costOf(a: Asset) {
  const wage = a.kind === 'tian' ? a.servants * 3 : Math.round((a.servants * 2) / 3);
  return wage + (a.kind === 'zhai' ? 4 + a.level * 2 : 1);
}
export function riskOf(a: Asset, s: Save): { lv: 0 | 1 | 2; why: string[] } {
  const w: string[] = [];
  if (a.disaster) w.push('水旱灾荒');
  if (a.dispute) w.push('佃户纠纷');
  if (a.cond < 45) w.push('年久失修');
  if (a.mgr.loyal < 45) w.push('管事心思活络');
  if (a.own !== 'fu' && !a.hidden && a.value > 600 && lordOn(s) && (s.lord?.car?.tan || 0) > 0) w.push('郎君有贪墨之记，恐遭籍没');
  else if (a.own === 'si' && !a.hidden && a.value > 700) w.push('树大招风');
  const lv = w.length;
  return { lv: lv >= 2 ? 2 : lv === 1 ? 1 : 0, why: w };
}
export function dowryWorth(d: Dowry) {
  return d.assets.filter((a) => a.own === 'si').reduce((t, a) => t + a.value, 0) + d.chest.gold + d.chest.silk * 3 + d.chest.jewel * 40 + d.chest.cloth;
}
export function standing(d: Dowry) {
  const w = dowryWorth(d);
  return w > 2400 ? { n: '底气十足', d: '妆奁丰厚，后宅无人敢轻视。每岁威望+2', k: 2 } : w > 1200 ? { n: '尚有依仗', d: '妆奁体面，说话有分量', k: 1 } : { n: '根基单薄', d: '嫁妆微薄，须靠经营立身', k: 0 };
}
/** 和离时可携走之物 */
export function heliPack(d: Dowry) {
  const si = d.assets.filter((a) => a.own === 'si');
  return { n: si.length, hidden: si.filter((a) => a.hidden).length, value: si.reduce((t, a) => t + a.value, 0) + d.chest.gold };
}

/* ---------- 存档 ---------- */
export function load(): Save | null {
  try { return JSON.parse(localStorage.getItem(SAVE_KEY) || 'null'); } catch { return null; }
}
export function store(s: Save) { localStorage.setItem(SAVE_KEY, JSON.stringify(s)); }
function log(d: Dowry, m: number, text: string, amt = 0) {
  d.ledger.unshift({ m, text, amt });
  d.ledger = d.ledger.slice(0, 80);
}
function tell(s: Save, title: string, text: string, chron = false) {
  const d = s.dowry!;
  d.story.unshift({ m: mIdx(s), title, text });
  d.story = d.story.slice(0, 40);
  if (chron) {
    if (!s.chron) s.chron = [];
    let t = '';
    try { t = coreText.yearStr(s.year); } catch { t = ''; }
    s.chron.unshift({ t, age: s.me.age, x: text, tag: '家' });
  }
}

/** 确保存档已有嫁妆（新局或旧存档首次进入），并与原版计数对齐 */
export function ensure(s: Save): Dowry {
  if (!s.dowry || s.dowry.v !== 2) s.dowry = genDowry(s);
  reconcile(s);
  return s.dowry;
}
const counted = (d: Dowry, k: 'tian' | 'pu') => d.assets.filter((a) => a.kind === k && a.own !== 'fu');

/** 原版置产/籍没改了计数 → 增删产业；籍没先没收未藏之产，藏在名下者保全 */
export function reconcile(s: Save): string[] {
  const d = s.dowry!, out: string[] = [];
  if (!s.estate) s.estate = { tian: 0, pu: 0, debt: 0, liyue: 'chang' };
  const first = d.flags.synced !== 1;
  for (const k of ['tian', 'pu'] as const) {
    const want = s.estate[k] ?? 0;
    let have = counted(d, k);
    if (first) { s.estate[k] = have.length; continue; } // 首次：以嫁妆为准
    if (want > have.length) {
      for (let i = have.length; i < want; i++) { const a = mk(k, 'si', 1, '婚后新置'); d.assets.push(a); out.push(`新置${KIND[k].n}「${a.name}」入册`); }
    } else if (want < have.length) {
      let lose = have.length - want;
      const order = [...have].sort((a, b) => Number(!!a.hidden) - Number(!!b.hidden) || (a.own === 'gong' ? -1 : 1));
      for (const a of order) {
        if (!lose) break;
        if (a.hidden) { out.push(`「${a.name}」契书挂在旁人名下，得以保全`); continue; }
        d.assets = d.assets.filter((x) => x !== a); lose--; out.push(`「${a.name}」被籍没`);
      }
    }
    have = counted(d, k);
    s.estate[k] = have.length;
  }
  d.flags.synced = 1;
  if (out.length) tell(s, '产业变动', out.join('；') + '。', out.some((x) => x.includes('籍没')));
  return out;
}

/* ---------- 月结 ---------- */
function settleOne(s: Save, m: number) {
  const d = s.dowry!, mon = monthOf(m);
  let net = 0, fam = 0;
  const lines: string[] = [];
  for (const a of d.assets) {
    a.cond = cl(a.cond - (a.kind === 'zhai' ? 2 : 1));
    a.env = +Math.max(0.7, Math.min(1.25, a.env + (R() - 0.5) * 0.08)).toFixed(2);
    if (a.kind === 'tian' && !a.disaster && (mon >= 5 && mon <= 8) && R() < 0.08) { a.disaster = true; lines.push(`${a.loc}${pick(['大水', '亢旱', '蝗起'])}，${a.name}受灾`); }
    if (a.kind === 'tian' && !a.dispute && R() < 0.07) { a.dispute = true; lines.push(`${a.name}佃户与庄头起了争执`); }
    if (a.mgr.loyal < 30 && R() < 0.15 && a.own !== 'fu') { lines.push(`${a.name}的${a.mgr.name}卷了账上银钱跑了`); a.mgr = { name: '（空缺）', skill: 0.5, loyal: 50 }; }
    if (a.kind === 'tian' && mon % 3 !== 0) continue;
    let inc = grossOf(a) - costOf(a);
    if (a.mgr.loyal < 40 && inc > 0) inc = Math.round(inc * 0.8);
    a.last = inc;
    if (a.kind === 'sang') { a.silk = Math.max(1, Math.round((baseOf(a) / 3) * a.mgr.skill * envOf(a))); if (a.own === 'si') d.chest.silk += a.silk; }
    if (a.kind === 'tian' && a.disaster && R() < 0.6) a.disaster = false;
    if (a.own === 'si') net += inc;
    else if (a.own === 'gong') { const h = Math.round(inc / 2); net += h; fam += inc - h; }
    else fam += inc;
  }
  d.flags.fam = Math.max(-300, Math.min(300, (d.flags.fam || 0) + fam));
  log(d, m, `${mon}月产业进项${mon % 3 === 0 ? '（含田庄季收）' : ''}`, net);
  // 夫家亏空蔓延：连月亏则阿家脸色越来越难看
  if (fam < 0 && jiaOn(s)) s.me.jia = cl(s.me.jia - 1);
  return { net, fam, lines };
}

function lapse(s: Save) {
  const d = s.dowry!, p = d.pending;
  if (!p || mIdx(s) < p.due) return '';
  const t = resolve(s, '__lapse');
  return `【逾期】${p.title}：${t}`;
}

/** 舆图月终调用：结算本月，返回给原版的进项与文字 */
export function monthTick(s: Save): { inc: number; text: string } {
  ensure(s);
  const d = s.dowry!, now = mIdx(s);
  if (d.last >= now) return { inc: 0, text: '' };
  let inc = 0;
  const parts: string[] = [];
  for (let m = Math.max(d.last + 1, now - 11); m <= now; m++) {
    const r = settleOne(s, m);
    inc += r.net;
    parts.push(...r.lines);
    if (r.fam) parts.push(`夫家账${r.fam > 0 ? '盈' : '亏'}${Math.abs(r.fam)}缗`);
  }
  d.last = now;
  // 每岁正月：嫁妆底气
  if (monthOf(now) === 1) { const st = standing(d); if (st.k === 2) s.me.wei = cl(s.me.wei + 2); if (st.k === 0 && s.route !== 'shuchu') s.me.wei = cl(s.me.wei - 1); }
  const lp = lapse(s);
  if (lp) parts.push(lp);
  if (!d.pending) d.pending = rollEvent(s);
  if (d.pending) parts.push(`产业宅事「${d.pending.title}」待女君处置（菜单 · 产业）`);
  return { inc, text: parts.join('；') };
}

/** 产业页打开时：补漏结的月份（直接入私库） */
export function catchUp(s: Save): string[] {
  ensure(s);
  const d = s.dowry!;
  if (d.last >= mIdx(s)) { const lp = lapse(s); return lp ? [lp] : []; }
  const r = monthTick(s);
  s.me.zi = Math.max(0, s.me.zi + r.inc);
  return [`补结产业账：私库${r.inc >= 0 ? '+' : ''}${r.inc}缗`, ...(r.text ? r.text.split('；') : [])];
}

/* ===== 产业宅事（支线） =====
 * 每桩均写明触发条件、选项与后果、逾期结局；cd_* 为冷却月份。 */
type Gen = { id: string; ok: (s: Save) => boolean; w: number; make: (s: Save) => Omit<Pending, 'id' | 'due'> };
const cd = (s: Save, id: string, n: number) => mIdx(s) - (s.dowry!.flags['cd_' + id] ?? -99) >= n;
const topSi = (s: Save) => [...s.dowry!.assets.filter((a) => a.own === 'si')].sort((a, b) => b.last - a.last)[0];
const shuSon = (s: Save) => (s.kids || []).find((k) => k.sex === '男' && !k.di && k.alive !== false && !k.father && (k.age || 0) >= 8 && !s.dowry!.assets.some((a) => a.heirId === k.id) && concs(s).some((p) => p.id === k.mother));

const EVENTS: Gen[] = [
  { // 一、夫家亏空，借嫁妆填补
    id: 'kui', w: 3,
    ok: (s) => jiaOn(s) && cd(s, 'kui', 4) && ((s.dowry!.flags.fam || 0) < 0 || (s.estate?.debt || 0) > 0) && s.me.zi >= 80,
    make: (s) => {
      const give = s.dowry!.flags.kuiGive || 0;
      const amt = Math.max(60, Math.round(Math.min(s.me.zi * (0.35 + give * 0.1), 500) / 10) * 10);
      return { who: '阿家', amount: amt, title: '北堂借妆', lapse: `阿家径自从共有铺子的账上划走 ${Math.round(amt / 2)} 缗，阿家-3`,
        text: (give ? `阿家又遣人来了。上回你爽快应下，这回开口便是 ${amt} 缗——“横竖新妇是有的。”` : `夫家${(s.estate?.debt || 0) > 0 ? '旧债生息、' : ''}公账连月亏空，族中年节开销还等着钱。阿家遣房里的老嬷嬷来正寝，笑着说：“新妇妆奁丰厚，可否暂挪 ${amt} 缗，先把这个窟窿填上？”`) +
          '\n嫁妆是你的私产，依礼夫家不得强取；可北堂的脸色，也是你日后在这个家里的日子。',
        choices: [
          { key: 'all', label: `如数奉上（-${amt}缗）`, hint: `阿家+6 贤名+2 · 夫家账清零${give ? ' · 此后开口只会更大' : ''}` },
          { key: 'half', label: `只拿一半（-${Math.round(amt / 2)}缗）`, hint: '阿家+1 · 夫家账减半 · 两相体面' },
          { key: 'loan', label: '立契借出，言明归还', hint: '阿家-2 威望+2 · 半年后依阿家之意或可收回本息' },
          { key: 'no', label: '婉拒：嫁妆乃娘家所赐', hint: '阿家-8 威望+2 · 妾室得知后或借题发挥' },
        ] };
    },
  },
  { // 一·续、借契到期
    id: 'loanback', w: 9,
    ok: (s) => !!s.dowry!.flags.loanAmt && mIdx(s) >= (s.dowry!.flags.loanDue || 0),
    make: (s) => ({ who: jiaN(s), title: '借契到期', lapse: '借契作废，钱不了了之', amount: s.dowry!.flags.loanAmt,
      text: `半年前借给公中的 ${s.dowry!.flags.loanAmt} 缗到期了。账房捧着契书来问：要不要去北堂讨？`,
      choices: [
        { key: 'ask', label: '持契去讨', hint: '依阿家之意定成败；成则连本带息收回，败则阿家-6' },
        { key: 'waive', label: '当众焚契，不必还了', hint: '贤名+4 阿家+5，钱就此舍了' },
      ] }),
  },
  { // 二、妾室拉拢掌柜
    id: 'la', w: 3,
    ok: (s) => cd(s, 'la', 5) && !!topSi(s) && topSi(s).last > 12 && concs(s).some((p) => (p.yuan || 0) >= 30),
    make: (s) => {
      const a = topSi(s), p = [...concs(s)].sort((x, y) => (y.yuan || 0) - (x.yuan || 0))[0];
      return { who: callOf(p), pid: p.id, asset: a.id, title: '掌柜生了二心', lapse: `${a.mgr.name}被拉拢过去，账目开始做手脚（忠心降至 25）`,
        text: `${a.name}近来进项最丰。陪嫁婢悄悄来报：${callOf(p)}院里的人几番出入铺子，给${a.mgr.name}送了酒肉，还打听每月的账。\n铺子若落到旁人眼线手里，你的进项、你的底细，都要摊在人前。`,
        choices: [
          { key: 'pay', label: '加赏留人（-30缗）', hint: '掌柜忠心+25 · 不动声色' },
          { key: 'face', label: '当众揭破', hint: `威望+4 · ${callOf(p)}怨+12，或会造谣报复` },
          { key: 'swap', label: '撤换掌柜', hint: '换新人，经营能力重掷 · 旧掌柜或投向对方' },
          { key: 'bait', label: '假账诱之', hint: '依威望判：成则对方告状反被识破、威望+3；败则反被说成「做两本账」' },
        ] };
    },
  },
  { // 二·续、妾室造谣
    id: 'yao', w: 6,
    ok: (s) => !!s.dowry!.flags.yaoFrom && concs(s).some((p) => p.id === s.dowry!.yaoPid),
    make: (s) => {
      const p = concs(s).find((x) => x.id === s.dowry!.yaoPid)!;
      return { who: callOf(p), pid: p.id, title: '流言四起', lapse: '流言坐实，贤名-5',
        text: `府里传开了：“女君的铺子卖的是以次充好的货，专赚穷人的钱。”源头不难猜——${callOf(p)}那日被你当众揭破，一直记着。\n这话已传到北堂，也传到了几家官眷的耳朵里。`,
        choices: [
          { key: 'clear', label: '开铺请人验货（-20缗）', hint: '依贤名判：成则贤名+4，败则贤名-3' },
          { key: 'trace', label: '追查谣言源头', hint: `依威望判：成则${callOf(p)}受罚、怨+8、威望+4；败则威望-3` },
          { key: 'bear', label: '清者自清，不予理会', hint: '贤名-2，流言渐息' },
        ] };
    },
  },
  { // 三、亏空问责，夺管家权
    id: 'key', w: 4,
    ok: (s) => jiaOn(s) && cd(s, 'key', 8) && (s.dowry!.flags.fam || 0) <= -60 && !flags(s).lostKey,
    make: (s) => ({ who: '阿家', title: '库钥之争', lapse: '阿家径自收回库钥，交由他人掌管（库钥旁落）',
      text: `夫家产业连月亏损，账上已欠了 ${-(s.dowry!.flags.fam || 0)} 缗。族中议事时，阿家当众叹道：“中馈之事，或许该换个稳当的人来管。”\n众人的目光都落在你腰间那串钥匙上。`,
      choices: [
        { key: 'fill', label: '以私产贴补（-120缗）', hint: '夫家账清零 · 阿家+4 · 保住库钥' },
        { key: 'plan', label: '呈上整顿夫家产业之策', hint: '依威望判：成则威望+4、夫家田庄换上得力管事；败则威望-5 阿家-4' },
        { key: 'give', label: '交出库钥', hint: '威望-8 阿家+3 · 库钥旁落（影响阶段目标与结局）' },
      ] }),
  },
  { // 四、郎君仕途：御史查产
    id: 'cha', w: 4,
    ok: (s) => lordOn(s) && !s.lord!.car?.out && cd(s, 'cha', 10) && ((s.lord!.car?.tan || 0) > 0 || (s.lord!.car?.rank || 0) >= 4) && s.dowry!.assets.some((a) => a.own !== 'fu' && !a.hidden && a.value > 500),
    make: (s) => ({ who: '政敌', title: '御史风闻', lapse: '御史上书，一处未藏的产业被查封籍没',
      text: `郎君任${s.lord!.office || '朝官'}，树大招风。政敌风闻其家“田连阡陌、铺面连街”，有御史欲上书请查。${(s.lord!.car?.tan || 0) > 0 ? '偏偏郎君前些日子收过请托，经不起细查。' : ''}\n藏在你名下的产业，查不到郎君头上。`,
      choices: [
        { key: 'gift', label: '以绢帛结交御史家眷（-20匹绢）', hint: '依贤名判：成则此事作罢，世家往来+3' },
        { key: 'hide', label: '连夜改契，显眼产业藏于己名', hint: '所有未藏的个人嫁妆转为暗藏，价值折一成' },
        { key: 'bear', label: '坦然以对', hint: '郎君有贪墨之记则必失一处产业；否则郎君宠-3' },
      ] }),
  },
  { // 五、官眷雅集：用产业结交
    id: 'ya', w: 2,
    ok: (s) => lordOn(s) && (s.lord!.car?.rank || 0) >= 3 && cd(s, 'ya', 6) && s.dowry!.chest.silk >= 10,
    make: (s) => ({ who: '诸家官眷', title: '官眷雅集', lapse: '你未赴约，几家官眷觉得被怠慢',
      text: `郎君升迁之后，${pick(['王', '庾', '郗', '桓'])}家夫人设雅集，请了建康城里有头有脸的官眷。席间少不得互赠礼物——绢帛是最体面的。`,
      choices: [
        { key: 'silk', label: '携自家织坊上等绢帛赴会（-10匹）', hint: '贤名+3 · 诸世家往来+3 · 郎君宠+2' },
        { key: 'rich', label: '盛装赴会，赠以首饰（-1件）', hint: '威望+4 · 但妾室与夫家族人眼红' },
        { key: 'skip', label: '称病不去', hint: '无所得失' },
      ] }),
  },
  { // 六、灾民塞道
    id: 'zai', w: 4,
    ok: (s) => cd(s, 'zai', 4) && s.dowry!.assets.some((a) => a.disaster && a.own !== 'fu'),
    make: (s) => {
      const a = s.dowry!.assets.find((x) => x.disaster && x.own !== 'fu')!;
      return { who: '庄头', asset: a.id, title: '灾民塞道', lapse: '灾民散去，有人饿死在庄外。贤名-4，佃户怨愤（生纠纷）',
        text: `${a.loc}受灾，${a.name}外聚了数百流民。庄头连夜派人进城：开仓，今年的租子便泡汤；不开，怕是要出人命，也怕他们抢仓。`,
        choices: [
          { key: 'open', label: '开仓赈济（-40缗）', hint: '贤名+6 · 灾情速平 · 佃户感恩（掌柜忠心+10）' },
          { key: 'loan', label: '借粮于民，来年秋收归还', hint: '贤名+2 · 来年此庄收成+20%' },
          { key: 'shut', label: '紧闭仓门', hint: '保住存粮；但依威望判是否被抢' },
        ] };
    },
  },
  { // 七、子嗣：庶子之母为子求产
    id: 'shu', w: 3,
    ok: (s) => cd(s, 'shu', 12) && !!shuSon(s) && s.dowry!.assets.some((a) => a.own === 'si' && a.kind === 'pu' && !a.heir),
    make: (s) => {
      const k = shuSon(s)!, p = concs(s).find((x) => x.id === k.mother)!;
      return { who: callOf(p), pid: p.id, kid: k.id, title: '为子求产', lapse: `${callOf(p)}转而去求郎君，郎君当着你的面许了她（郎君宠-2，${callOf(p)}得意）`,
        text: `${callOf(p)}领着${k.title || '庶子'}${k.name || ''}来正寝请安，跪下便不起：“孩子大了，日后总要有个营生。女君妆奁里铺子多，可否分一间给他？”\n依礼，嫡母的嫁妆可以不传庶子；可这孩子也唤你一声母亲。`,
        choices: [
          { key: 'give', label: '许他一间铺子', hint: `${callOf(p)}怨-15 · 贤名+3 · 阿家-3（嫡庶有别）` },
          { key: 'no', label: '以“嫁妆当传嫡出”婉拒', hint: `${callOf(p)}怨+10 · 阿家+2` },
          { key: 'lord', label: '请郎君定夺', hint: '郎君之宠越高越向着你' },
        ] };
    },
  },
  { // 八、娘家接济（寒门、庶女、次门）
    id: 'natal', w: 3,
    ok: (s) => cd(s, 'natal', 12) && ['shuchu', 'cimen'].includes(s.route || '') && (s.clans?.[s.natal || '']?.rel ?? 50) >= 45,
    make: (s) => {
      const shu = s.route === 'shuchu';
      return { who: shu ? '生母' : '本家阿兄', title: shu ? '生母托人送物' : '本家接济', lapse: '来人久候不见，悻悻而归',
        text: shu ? '本家后门的老仆悄悄捎来一个包袱：是你生母这些年攒下的体己，还有一张薄薄的地契。信里只有一句：“莫叫嫡母知道。”'
          : '本家阿兄从军中回来，听说你在夫家日子紧，带了些钱帛来：“咱家虽不如他们世家，也不能叫妹子在婆家抬不起头。”',
        choices: shu ? [
          { key: 'take', label: '收下，地契藏于己名', hint: '得一处暗藏的小田庄 · 金银+30' },
          { key: 'back', label: '原样退回，回赠衣料（-5匹）', hint: '生母在本家好过些 · 贤名+2 · 本家往来+4' },
        ] : [
          { key: 'take', label: '收下，盘一间铺子', hint: '新得一间个人店铺 · 本家往来+2' },
          { key: 'back', label: '婉谢，只收书信', hint: '威望+2（夫家看你不靠娘家）' },
        ] };
    },
  },
];

function rollEvent(s: Save): Pending | null {
  const ok = EVENTS.filter((e) => { try { return e.ok(s); } catch { return false; } });
  if (!ok.length || R() < 0.35) return null;
  let t = R() * ok.reduce((a, e) => a + e.w, 0);
  const g = ok.find((e) => (t -= e.w) < 0) || ok[0];
  s.dowry!.flags['cd_' + g.id] = mIdx(s);
  return { id: g.id, due: mIdx(s) + 2, ...g.make(s) };
}

export function resolve(s: Save, key: string): string {
  const d = s.dowry!, p = d.pending!, me = s.me, m = mIdx(s);
  const a = d.assets.find((x) => x.id === p.asset);
  const c = (s.people || []).find((x) => x.id === p.pid);
  const lapse = key === '__lapse';
  const pay = (n: number, why: string) => { const v = Math.min(n, me.zi); me.zi -= v; if (v) log(d, m, why, -v); return v; };
  let r = '';
  let chron = false;
  switch (p.id) {
    case 'kui': {
      const amt = p.amount || 100;
      if (lapse) { pay(Math.round(amt / 2), '阿家划走共有铺账'); me.jia = cl(me.jia - 3); r = p.lapse; break; }
      if (key === 'all') { pay(amt, '填补夫家亏空'); me.jia = cl(me.jia + 6); me.xian = cl(me.xian + 2); d.flags.fam = 0; d.flags.kuiGive = (d.flags.kuiGive || 0) + 1; r = '阿家接过钱匣，难得露了笑意：“到底是懂事的。”只是府里人都看见了——女君的私房，是能借的。'; }
      else if (key === 'half') { pay(Math.round(amt / 2), '贴补夫家一半亏空'); me.jia = cl(me.jia + 1); d.flags.fam = Math.round((d.flags.fam || 0) / 2); r = '你只拿出一半，言辞恳切，说余下的实在周转不开。阿家沉吟片刻，也没再多说。'; }
      else if (key === 'loan') { const v = pay(amt, '立契借与公中'); me.jia = cl(me.jia - 2); me.wei = cl(me.wei + 2); d.flags.fam = 0; d.flags.loanAmt = v; d.flags.loanDue = m + 6; r = '你请账房当面写了借契，一式两份。阿家签押时手顿了顿：“一家人，倒算得清楚。”'; }
      else { me.jia = cl(me.jia - 8); me.wei = cl(me.wei + 2); d.flags.kuiGive = 0; const q = [...concs(s)].sort((x, y) => (y.yuan || 0) - (x.yuan || 0))[0]; if (q) { q.yuan = cl((q.yuan || 0) - 3); r = `你温声回绝。阿家面色一沉。当晚${callOf(q)}便去北堂侍奉汤药，陪着阿家说了半夜的话。`; } else r = '你温声回绝。阿家面色一沉，此后数日北堂请安都淡淡的。'; }
      break;
    }
    case 'loanback': {
      const amt = d.flags.loanAmt || 0;
      if (key === 'ask' && R() < odds(me.jia, 50)) { me.zi += Math.round(amt * 1.1); log(d, m, '收回借契本息', Math.round(amt * 1.1)); r = '阿家看了契书，叫人开了库房，一文不少，还添了一成利钱。'; }
      else if (key === 'ask') { me.jia = cl(me.jia - 6); r = '阿家把契书往案上一拍：“我还能赖你不成？过些日子再说。”钱终究没有回来。'; }
      else if (key === 'waive') { me.xian = cl(me.xian + 4); me.jia = cl(me.jia + 5); r = '你当着族中长辈的面把借契投进了火盆。阿家眼眶一红，拉着你的手说不出话。'; chron = true; }
      else r = p.lapse;
      delete d.flags.loanAmt; delete d.flags.loanDue;
      break;
    }
    case 'la': {
      if (!a) { r = '那处产业已不在你手中，此事作罢。'; break; }
      if (lapse) { a.mgr.loyal = 25; r = p.lapse; break; }
      if (key === 'pay') { pay(30, `加赏${a.mgr.name}`); a.mgr.loyal = cl(a.mgr.loyal + 25); r = `${a.mgr.name}叩首谢赏，回去便闭了后门，再不见外客。`; }
      else if (key === 'face') { me.wei = cl(me.wei + 4); if (c) { c.yuan = cl((c.yuan || 0) + 12); d.flags.yaoFrom = 1; d.yaoPid = c.id; } r = `你在晨省时当众点破。众人噤声，${c ? callOf(c) : '那人'}跪着请罪，退下时眼里满是怨毒。`; }
      else if (key === 'swap') { const old = a.mgr.name; a.mgr = newMgr(); r = `辞退${old}，新掌柜${a.mgr.name}到任（经营之能 ${a.mgr.skill}）。听说${old}出门便去了${c ? callOf(c) : '旁人'}那里。`; if (c) c.yuan = cl((c.yuan || 0) + 3); }
      else if (R() < odds(me.wei, 55)) { a.mgr.loyal = cl(a.mgr.loyal + 15); if (c) c.yuan = cl((c.yuan || 0) + 6); me.wei = cl(me.wei + 3); r = `你让${a.mgr.name}把一本假账“不小心”漏了出去。${c ? callOf(c) : '那人'}拿着假账去北堂告状，当场被对出破绽，灰头土脸。`; }
      else { me.wei = cl(me.wei - 3); me.xian = cl(me.xian - 2); r = '假账被人识破，反倒传成“女君做两本账”。'; }
      break;
    }
    case 'yao': {
      if (lapse) { me.xian = cl(me.xian - 5); r = p.lapse; }
      else if (key === 'clear') { pay(20, '开铺验货'); if (R() < odds(me.xian, 55)) { me.xian = cl(me.xian + 4); r = '你请了几位官眷与市令来铺中验货，货真价实。流言不攻自破，铺子的名声反倒更响了。'; } else { me.xian = cl(me.xian - 3); r = '验货那日偏偏翻出一匹受潮的绢，越描越黑。'; } }
      else if (key === 'trace') { if (R() < odds(me.wei, 55)) { me.wei = cl(me.wei + 4); if (c) c.yuan = cl((c.yuan || 0) + 8); r = `你顺藤摸瓜，查到传话的是${c ? callOf(c) : '那院'}的婢女。你罚了那婢女，又当众点了她主子几句。`; } else { me.wei = cl(me.wei - 3); r = '查来查去只抓到几个碎嘴的小丫头，正主滴水不漏。'; } }
      else { me.xian = cl(me.xian - 2); r = '你一言不发。过了月余，流言也就淡了。'; }
      delete d.flags.yaoFrom; delete d.yaoPid;
      break;
    }
    case 'key': {
      if (lapse || key === 'give') { flags(s).lostKey = true; me.wei = cl(me.wei - (lapse ? 6 : 8)); me.jia = cl(me.jia + 3); d.flags.fam = 0; r = lapse ? p.lapse : '你解下钥匙放在案上。阿家满意地点头，后宅诸人却开始掂量你的分量了。'; chron = true; }
      else if (key === 'fill') { pay(120, '私产贴补夫家'); me.jia = cl(me.jia + 4); d.flags.fam = 0; r = '你拿私产补了窟窿。阿家不再提换人的事，钥匙仍挂在你腰间。'; }
      else if (R() < odds(me.wei, 55)) { me.wei = cl(me.wei + 4); d.flags.fam = 0; const f = d.assets.find((x) => x.own === 'fu' && x.kind === 'tian'); if (f) { f.mgr = { name: pick(MGR), skill: 1.1, loyal: 65 }; f.cond = Math.max(f.cond, 70); } r = '你条分缕析，指出夫家田庄管事中饱私囊。族中长辈连连点头，当场换了人，阿家只得作罢。'; chron = true; }
      else { me.wei = cl(me.wei - 5); me.jia = cl(me.jia - 4); r = '你的整顿之策被挑出许多毛病，众人面面相觑，阿家冷笑了一声。'; }
      break;
    }
    case 'cha': {
      const tan = (s.lord?.car?.tan || 0) > 0;
      const seize = () => { const t = d.assets.filter((x) => x.own !== 'fu' && !x.hidden).sort((x, y) => y.value - x.value)[0]; if (t) { d.assets = d.assets.filter((x) => x !== t); return `「${t.name}」被查封籍没。`; } return ''; };
      if (lapse) { r = '御史上书。' + seize(); chron = true; }
      else if (key === 'gift') {
        if (d.chest.silk < 20) { me.chong = cl(me.chong - 4); r = '库中绢帛不足二十匹，礼送不出去。郎君为此奔走数日，憔悴了许多。'; }
        else { d.chest.silk -= 20; if (R() < odds(me.xian, 50)) { Object.values(s.clans || {}).forEach((x) => (x.rel = cl(x.rel + 3))); r = '几位官眷得了好绢，在各自夫君面前说了几句话，奏章终究没有递上去。'; } else { me.chong = cl(me.chong - 3); r = '礼送出去了，御史仍上了书。' + (tan ? seize() : '好在查无实据。'); } }
      } else if (key === 'hide') { const n = d.assets.filter((x) => x.own === 'si' && !x.hidden); n.forEach((x) => { x.hidden = true; x.value = Math.round(x.value * 0.9); }); r = `你连夜请人改了契书，${n.length} 处产业挂到可靠之人名下，由你暗中执掌。御史来查，只查到几亩薄田。`; }
      else { if (tan) { r = '御史揪住郎君收受请托之事不放，' + seize(); chron = true; } else { me.chong = cl(me.chong - 3); r = '查了一通，账目清白。郎君松了口气，却也埋怨你树大招风。'; } }
      break;
    }
    case 'ya': {
      if (lapse || key === 'skip') { if (lapse) Object.values(s.clans || {}).forEach((x) => (x.rel = cl(x.rel - 1))); r = lapse ? p.lapse : '你称病未去。'; break; }
      if (key === 'silk') { d.chest.silk -= 10; me.xian = cl(me.xian + 3); me.chong = cl(me.chong + 2); Object.values(s.clans || {}).forEach((x) => (x.rel = cl(x.rel + 3))); r = '你家织坊的绢细密匀净，几位夫人摸了又摸，当场问起是哪处桑园出的。回府后郎君听说了，难得夸了你一句。'; }
      else if (d.chest.jewel > 0) { d.chest.jewel--; me.wei = cl(me.wei + 4); concs(s).forEach((x) => (x.yuan = cl((x.yuan || 0) + 2))); r = '满座珠翠，没有人的首饰压得过你。回府的路上，你听见车外有仆妇在嚼舌根。'; }
      else r = '箱中已无首饰可赠，只得空手赴会。';
      break;
    }
    case 'zai': {
      if (!a) { r = '灾已过去。'; break; }
      if (lapse) { me.xian = cl(me.xian - 4); a.dispute = true; r = p.lapse; break; }
      if (key === 'open') { pay(40, `${a.name}开仓赈济`); a.disaster = false; a.mgr.loyal = cl(a.mgr.loyal + 10); me.xian = cl(me.xian + 6); r = '仓门一开，粥棚连搭了七日。流民扶老携幼来叩谢，士林间都说乌衣巷出了位活菩萨。'; chron = true; }
      else if (key === 'loan') { a.disaster = false; a.env = Math.min(1.25, a.env + 0.15); me.xian = cl(me.xian + 2); r = '你命庄头按户借粮，立了借据。流民们千恩万谢，来年开春便留下来做了佃户。'; }
      else if (R() < odds(me.wei, 50)) r = '庄丁守了三夜，流民终究散去了。';
      else { a.cond = cl(a.cond - 25); me.xian = cl(me.xian - 3); r = '一夜之间仓被抢空，还烧了半边谷仓。'; }
      break;
    }
    case 'shu': {
      const k = (s.kids || []).find((x) => x.id === p.kid);
      const shop = d.assets.find((x) => x.own === 'si' && x.kind === 'pu' && !x.heir);
      const giveIt = () => { if (shop && k) { shop.heir = (k.title || '') + (k.name || ''); shop.heirId = k.id; } };
      if (lapse) { giveIt(); me.chong = cl(me.chong - 2); r = p.lapse; break; }
      if (key === 'give') { giveIt(); if (c) c.yuan = cl((c.yuan || 0) - 15); me.xian = cl(me.xian + 3); me.jia = cl(me.jia - 3); r = `你把${shop?.name || '一间铺子'}写进了契书，日后归${k?.name || '这孩子'}。${c ? callOf(c) : '她'}磕了三个响头。阿家听说后皱眉：“嫡庶有别，新妇心太软。”`; }
      else if (key === 'no') { if (c) c.yuan = cl((c.yuan || 0) + 10); me.jia = cl(me.jia + 2); r = `你说得客气，意思却明白。${c ? callOf(c) : '她'}领着孩子退下，脚步很重。`; }
      else if (R() < odds(me.chong, 55)) { me.wei = cl(me.wei + 2); if (c) c.yuan = cl((c.yuan || 0) + 5); r = `${lordN(s)}听罢，只说：“女君的嫁妆，女君做主。”`; }
      else { giveIt(); me.chong = cl(me.chong - 2); r = `${lordN(s)}心疼孩子，当场许了一间铺子。你的嫁妆，由他做了人情。`; }
      break;
    }
    case 'natal': {
      if (lapse) { r = p.lapse; break; }
      const shu = s.route === 'shuchu';
      if (key === 'take') {
        if (shu) { const t = mk('tian', 'si', 0.4, '生母所赠'); t.hidden = true; t.name = '生母所赠薄田'; d.assets.push(t); d.chest.gold += 30; r = '你把地契缝进了贴身的夹袄里。那是一处只有几十亩的薄田，却是你在这世上真正的退路。'; }
        else { const t = mk('pu', 'si', 0.8, '本家接济'); d.assets.push(t); if (s.clans && s.natal && s.clans[s.natal]) s.clans[s.natal].rel = cl(s.clans[s.natal].rel + 2); r = `阿兄的钱，你盘下了${t.loc}一间${t.name}。`; }
      } else {
        if (shu) { d.chest.cloth = Math.max(0, d.chest.cloth - 5); me.xian = cl(me.xian + 2); if (s.clans && s.natal && s.clans[s.natal]) s.clans[s.natal].rel = cl(s.clans[s.natal].rel + 4); r = '你把包袱原样封好，又添了几匹好料子，托老仆带回去：“告诉阿娘，女儿过得好。”'; }
        else { me.wei = cl(me.wei + 2); r = '你只收了阿兄的信。阿家听说后，看你的眼神多了几分敬重。'; }
      }
      break;
    }
  }
  d.pending = null;
  reconcileCounts(s);
  tell(s, p.title, r, chron);
  return r;
}
const newMgr = () => ({ name: pick(MGR), skill: +(0.7 + R() * 0.65).toFixed(2), loyal: rint(50, 85) });

/* ===== 女君可执行的操作 ===== */
export type Act = { key: string; label: string; icon: string; cost?: number; hint: string; off?: string };
export function heirs(s: Save, a: Asset) {
  return (s.kids || []).filter((k) => k.alive !== false && !k.father).filter((k) => (k.sex === '女' ? a.kind === 'pu' || a.kind === 'sang' : k.di ? true : a.kind === 'pu'));
}
const needLord = (s: Save, a: Asset) => a.own === 'gong' && lordOn(s);
export function actsFor(a: Asset, s: Save): Act[] {
  const lock = a.own === 'fu' ? `由${jiaN(s)}统管` : '';
  const ask = needLord(s, a) ? '（须郎君点头）' : '';
  const repair = Math.round((a.value * (100 - a.cond)) / 400);
  const list: Act[] = [
    { key: 'mgr', label: '更换掌柜', icon: 'mdi:account-switch-outline', cost: 20, hint: '重新聘人，能力与忠心重掷' + ask, off: lock },
    { key: 'srv+', label: '增派仆役', icon: 'mdi:account-plus-outline', cost: 10, hint: '人手足则经营稳，月钱随增', off: lock },
    { key: 'srv-', label: '裁减仆役', icon: 'mdi:account-minus-outline', hint: '省月钱；人手不足则减产，管事不满' + ask, off: lock || (a.servants <= 1 ? '已无可裁' : '') },
    { key: 'fix', label: '修缮', icon: 'mdi:hammer-wrench', cost: repair, hint: '复原如新，价值+3%' + ask, off: lock || (a.cond >= 95 ? '完好无需修缮' : '') },
  ];
  if (a.kind === 'pu' || a.kind === 'zhai') list.push({ key: 'grow', label: '扩建', icon: 'mdi:office-building-plus-outline', cost: Math.round(a.value * 0.4), hint: '基础收益+30%，价值+35%' + ask, off: lock || (a.level >= 3 ? '已扩至极' : '') });
  if (a.kind === 'tian') {
    list.push({ key: 'tenant', label: '处理佃户纠纷', icon: 'mdi:scale-balance', hint: '减租安抚或强收立威', off: a.dispute ? '' : '眼下无纠纷' });
    list.push({ key: 'relief', label: '赈济灾民', icon: 'mdi:rice', cost: 40, hint: '贤名+5，灾情速平', off: a.disaster ? '' : '眼下无灾' });
  }
  list.push({ key: 'sell', label: '变卖', icon: 'mdi:cash-multiple', hint: `折价得 ${Math.round(a.value * 0.8)} 缗；威望-2`, off: a.own === 'si' ? '' : '非个人嫁妆不可变卖' });
  list.push({ key: 'heir', label: '交给子女', icon: 'mdi:human-male-girl', hint: '嫡子承田宅，女儿作陪嫁，庶子只承铺面' + ask, off: a.own === 'fu' ? lock : a.heir ? `已定归${a.heir}` : heirs(s, a).length ? '' : '膝下无合格子女' });
  list.push({ key: 'hide', label: '藏在自己名下', icon: 'mdi:file-lock-outline', cost: 15, hint: '避籍没与夫家索取；和离时可作退路', off: a.own !== 'si' ? '只有个人嫁妆可藏' : a.hidden ? '已藏' : '' });
  return list;
}

export function doAct(s: Save, id: string, key: string, arg?: string): string {
  const d = s.dowry!, me = s.me, m = mIdx(s);
  const a = d.assets.find((x) => x.id === id);
  if (!a) return '此产业已不在册。';
  const pay = (n: number, what: string) => { if (me.zi < n) throw new Error(`私库不足，需 ${n} 缗`); me.zi -= n; if (n) log(d, m, `${a.name} · ${what}`, -n); };
  if (needLord(s, a) && ['mgr', 'grow', 'srv-', 'fix', 'heir'].includes(key) && R() > odds(me.chong, 45)) {
    me.chong = cl(me.chong - 1);
    return `你与${lordN(s)}商议此事，他却道“再缓缓”，没有应下（宠-1）。`;
  }
  let r = '';
  switch (key) {
    case 'mgr': { pay(20, '更换掌柜'); const old = a.mgr.name; a.mgr = newMgr(); r = `辞退${old}，新聘${a.mgr.name}，经营之能 ${a.mgr.skill}，忠心 ${a.mgr.loyal}。`; break; }
    case 'srv+': pay(10, '增派仆役'); a.servants++; r = `${a.name}添了一名仆役，现有 ${a.servants} 人。`; break;
    case 'srv-': a.servants--; a.mgr.loyal = cl(a.mgr.loyal - 3); r = `裁去一人，现有 ${a.servants} 人。${a.mgr.name}颇有微词（忠心-3）。`; break;
    case 'fix': pay(Math.round((a.value * (100 - a.cond)) / 400), '修缮'); a.cond = 100; a.value = Math.round(a.value * 1.03); r = `${a.name}修缮一新。`; break;
    case 'grow': pay(Math.round(a.value * 0.4), '扩建'); a.level++; a.value = Math.round(a.value * 1.35); if (a.kind === 'zhai') me.wei = cl(me.wei + 2); r = `${a.name}扩建完工，门面气派了许多。`; break;
    case 'tenant':
      a.dispute = false;
      if (arg === 'soft') { a.env = Math.max(0.7, a.env - 0.1); me.xian = cl(me.xian + 3); r = '你下令减租一成。佃户们感激涕零，“女君仁厚”的名声传到了建康。'; }
      else if (R() < odds(100 - me.wei, 60)) { me.xian = cl(me.xian - 4); a.cond = cl(a.cond - 15); r = '强收之下佃户聚众闹事，烧了半座谷仓，消息传进了城里。'; }
      else { me.wei = cl(me.wei + 2); r = '庄头带人强收足租。佃户虽有怨言，到底不敢再闹。'; }
      break;
    case 'relief': pay(40, '赈济'); a.disaster = false; a.dispute = false; me.xian = cl(me.xian + 5); a.env = Math.min(1.25, a.env + 0.05); r = '你开仓施粥，灾民扶老携幼来谢，士林间传为美谈。'; break;
    case 'sell': { const got = Math.round(a.value * 0.8); me.zi += got; d.assets = d.assets.filter((x) => x !== a); me.wei = cl(me.wei - 2); log(d, m, `变卖${a.name}`, got); r = `${a.name}易主，得钱 ${got} 缗。妆奁少了一分，后宅有人暗暗称快。`; break; }
    case 'heir': {
      const k = (s.kids || []).find((x) => String(x.id) === arg);
      if (!k) return '未择子女。';
      a.heir = (k.title || '') + (k.name || ''); a.heirId = k.id;
      const shu = k.sex === '男' && !k.di;
      if (shu && jiaOn(s)) me.jia = cl(me.jia - 4);
      if (k.di && k.sex === '男') me.wei = cl(me.wei + 1);
      r = `${a.name}的契书写明，日后归${a.heir}${k.sex === '女' ? '，作她出阁时的陪嫁' : ''}。${shu ? '阿家对庶子承产颇有不满（阿家-4）。' : ''}`;
      break;
    }
    case 'hide': pay(15, '改立契书'); a.hidden = true; r = `${a.name}改立契书，挂在可靠之人名下，由你暗中执掌。籍没查不到它，夫家也动不了它；他日若和离，这是你的退路。`; break;
  }
  reconcileCounts(s);
  return r;
}
/** 页内操作后，把田庄/铺面计数写回原版 */
function reconcileCounts(s: Save) {
  if (!s.estate) return;
  s.estate.tian = counted(s.dowry!, 'tian').length;
  s.estate.pu = counted(s.dowry!, 'pu').length;
}

export function takeChest(s: Save, what: 'gold' | 'silk' | 'jewel' | 'cloth'): string {
  const d = s.dowry!;
  if (d.chest[what] < 1) throw new Error('箱中已空');
  const price = { gold: 1, silk: 3, jewel: 40, cloth: 1 }[what];
  const n = what === 'jewel' ? 1 : Math.min(d.chest[what], what === 'gold' ? 50 : 10);
  d.chest[what] -= n;
  s.me.zi += n * price;
  if (what === 'jewel') s.me.wei = cl(s.me.wei - 1);
  log(d, mIdx(s), what === 'gold' ? `取用陪嫁金银 ${n}缗` : `变卖${{ silk: '绢帛', jewel: '首饰', cloth: '衣料' }[what]} ${n}${what === 'jewel' ? '件' : '匹'}`, n * price);
  return `得钱 ${n * price} 缗。${what === 'jewel' ? '典卖陪嫁首饰的事传了出去（威望-1）。' : ''}`;
}

/* ===== 给原版控制器的桥 ===== */
const bridge = {
  /** 舆图月终：返回产业进项（并入原版家业进项）与文字 */
  month: (s: Save) => monthTick(s),
  /** 和离：携走的嫁妆说明 */
  heliText(s: Save) {
    if (!s.dowry) return '';
    const h = heliPack(s.dowry);
    return h.n ? `携个人嫁妆产业${h.n}处${h.hidden ? '（其中' + h.hidden + '处早已藏于己名，夫家无从追索）' : ''}，自此另立门户。` : '嫁妆早已散尽，只身归宗。';
  },
  /** 和离成算加成：藏好的产业越多，本家越肯出面 */
  heliBonus: (s: Save) => (s.dowry ? Math.min(0.15, heliPack(s.dowry).hidden * 0.05) : 0),
};
declare global { interface Window { __wuyiDowry: typeof bridge } }
window.__wuyiDowry = bridge;
