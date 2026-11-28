/* ===== 技艺树 =====
 * 所行即所学：在府中做事会积累对应一脉的「修习」，每满 SK_STEP 点得一点「心得」，
 * 心得用来点亮技艺。每脉五层，第三层二择一（流派），终层需前置任一流派。
 * 另有不分脉络的「悟性」，开局赠两点，每年元月再得一点。 */
const SK_STEP = 5;
const SK_BR = [
  { k: 'qin', n: '琴心', sub: '郎君之情', icon: 'mdi:music-clef-treble', tone: 'zhu', d: '研墨、请郎君、与郎君叙话、游宴可修习。' },
  { k: 'zhong', n: '中馈', sub: '治家之术', icon: 'mdi:abacus', tone: 'jin', d: '理中馈、巡行、受晨省、置办绢帛可修习。' },
  { k: 'yi', n: '岐黄', sub: '养生子嗣', icon: 'mdi:leaf', tone: 'dai', d: '读书、礼佛、施粥、教养儿女可修习。' },
  { k: 'mou', n: '机变', sub: '人心权谋', icon: 'mdi:chess-knight', tone: 'ink', d: '暗查、听风闻、拜访世家、朝见可修习。' }
];
const SK_NODES = [
  { id: 'q1', br: 'qin', t: 1, n: '红袖添香', c: 1, icon: 'mdi:fountain-pen-tip', d: '研墨时郎君之宠额外+2。', q: '灯下添香，墨色亦带三分暖。' },
  { id: 'q2', br: 'qin', t: 2, n: '羹汤知味', c: 2, req: ['q1'], icon: 'mdi:pot-mix-outline', d: '遣婢请郎君时，郎君来正寝的权重额外+15。', q: '一盏莼羹，记得他少时口味。' },
  { id: 'q3a', br: 'qin', t: 3, n: '解语花', c: 3, req: ['q2'], ex: 'q3b', icon: 'mdi:flower-tulip-outline', d: '与郎君叙话，心意每有增进，宠再+2。', q: '他话未出口，你已懂了一半。' },
  { id: 'q3b', br: 'qin', t: 3, n: '抚琴邀月', c: 3, req: ['q2'], ex: 'q3a', icon: 'mdi:music-note-outline', d: '解锁正寝「抚琴邀月」：宠+4，并使今旬郎君来正寝权重+10。', q: '一曲《广陵》未终，帘外已有人立。' },
  { id: 'q4', br: 'qin', t: 4, n: '琴瑟和鸣', c: 4, reqAny: ['q3a', 'q3b'], icon: 'mdi:heart-multiple-outline', d: '不受年过三十五之色衰惩罚；郎君宿正寝时宠再+2；独宿书斋之意减半。', q: '礼法许他三妻四妾，他心里却只一人。' },

  { id: 'z1', br: 'zhong', t: 1, n: '精于算筹', c: 1, icon: 'mdi:calculator-variant-outline', d: '理中馈时私库额外+25。', q: '一笔一笔，账目清如秋水。' },
  { id: 'z2', br: 'zhong', t: 2, n: '恩威并济', c: 2, req: ['z1'], icon: 'mdi:scale-balance', d: '受妾媵晨省时，诸妾怨气只+1（原+3）。', q: '赏罚分明，人便无话可说。' },
  { id: 'z3a', br: 'zhong', t: 3, n: '治家严整', c: 3, req: ['z2'], ex: 'z3b', icon: 'mdi:gavel', d: '每旬终威望+1；巡行诸院威望再+2。', q: '门槛无尘，仆婢不敢懈怠。' },
  { id: 'z3b', br: 'zhong', t: 3, n: '广置田产', c: 3, req: ['z2'], ex: 'z3a', icon: 'mdi:barley', d: '每旬终私库+15。', q: '会稽有田，私库便有底气。' },
  { id: 'z4', br: 'zhong', t: 4, n: '执掌中枢', c: 4, reqAny: ['z3a', 'z3b'], icon: 'mdi:key-variant', d: '威望不再跌破25（库钥不失）；理中馈只需两个时辰。', q: '钥匙在你腰间，便是这座宅子的心。' },

  { id: 'y1', br: 'yi', t: 1, n: '调养气血', c: 1, icon: 'mdi:tea-outline', d: '女君受孕之机+4%。', q: '当归黄芪，四时不辍。' },
  { id: 'y2', br: 'yi', t: 2, n: '安胎之术', c: 2, req: ['y1'], icon: 'mdi:stethoscope', d: '解锁正寝「延医诊脉」：下次同宿受孕之机+10%；女君分娩威望再+4。', q: '三日一诊，寸关尺下皆是心事。' },
  { id: 'y3a', br: 'yi', t: 3, n: '求子秘方', c: 3, req: ['y2'], ex: 'y3b', icon: 'mdi:flask-outline', d: '女君受孕之机再+6%。', q: '本家阿母临行塞来的一纸方子。' },
  { id: 'y3b', br: 'yi', t: 3, n: '妙手仁心', c: 3, req: ['y2'], ex: 'y3a', icon: 'mdi:hand-heart-outline', d: '施粥、进香贤名再+2；亲教儿女成效×1.5。', q: '医人亦医心，满府儿女都愿近你。' },
  { id: 'y4', br: 'yi', t: 4, n: '驻颜有术', c: 4, reqAny: ['y3a', 'y3b'], icon: 'mdi:mirror-variant', d: '可孕之年由四十四延至五十；女君受孕之机再+4%。', q: '镜中人，似比去岁还年轻些。' },

  { id: 'j1', br: 'mou', t: 1, n: '耳目通达', c: 1, icon: 'mdi:ear-hearing', d: '暗查用度多得一条线索；听风闻威望再+1。', q: '婢舍里的一句闲话，抵得过十卷账簿。' },
  { id: 'j2', br: 'mou', t: 2, n: '长袖善舞', c: 2, req: ['j1'], icon: 'mdi:account-tie-woman', d: '投帖拜访世家，往来再+3。', q: '诸家主母，皆道你会说话。' },
  { id: 'j3a', br: 'mou', t: 3, n: '借力打力', c: 3, req: ['j2'], ex: 'j3b', icon: 'mdi:swap-horizontal-bold', d: '劝郎君往某妾处，权重由+22增至+45，且其人怨再-3。', q: '郎君去谁房里，不妨由你来定。' },
  { id: 'j3b', br: 'mou', t: 3, n: '笑里藏刀', c: 3, req: ['j2'], ex: 'j3a', icon: 'mdi:drama-masks', d: '每旬终诸妾怨气-1。', q: '笑语温存，谁也看不透你。' },
  { id: 'j4', br: 'mou', t: 4, n: '运筹帷幄', c: 4, reqAny: ['j3a', 'j3b'], icon: 'mdi:strategy', d: '此后一切修习所得加倍。', q: '一子落下，满盘皆活。' }
];
/* 行动 → 所修之脉 */
const SK_ACT = { mo: 'qin', 'n:me': 'qin', qin: 'qin', you: 'qin', ye: 'qin', zhong: 'zhong', xun: 'zhong', li: 'zhong', mai: 'zhong', shu: 'yi', xiang: 'yi', sz: 'yi', zhen: 'yi', 'n:kid': 'yi', jiao: 'yi', xing: 'yi', gy: 'qin', xs: 'qin', guan: 'zhong', ding: 'zhong', zuyi: 'mou', xin: 'mou', shou: 'yi', cha: 'mou', feng: 'mou', bai: 'mou', yan: 'mou', qx: 'mou', xt: 'mou', chao: 'mou' };
function skState(s) {
  if (!s.sk) s.sk = { xp: { qin: 0, zhong: 0, yi: 0, mou: 0 }, used: { qin: 0, zhong: 0, yi: 0, mou: 0 }, wu: 2, has: {} };
  return s.sk;
}
function hasSk(s, id) { return !!(s.sk && s.sk.has[id]); }
function skNode(id) { return SK_NODES.find(function (n) { return n.id === id; }); }
function skBr(k) { return SK_BR.find(function (b) { return b.k === k; }); }
function skPts(s, br) { const st = skState(s); return Math.floor(st.xp[br] / SK_STEP) - st.used[br]; }
function skWhy(s, id) {
  const n = skNode(id), st = skState(s);
  if (st.has[id]) return '已习得';
  if (n.ex && st.has[n.ex]) return '已择「' + skNode(n.ex).n + '」一派';
  if (n.req && !n.req.every(function (r) { return st.has[r]; })) return '须先习「' + n.req.map(function (r) { return skNode(r).n; }).join('」「') + '」';
  if (n.reqAny && !n.reqAny.some(function (r) { return st.has[r]; })) return '须先习第三层任一流派';
  if (skPts(s, n.br) + st.wu < n.c) return '心得不足（需' + n.c + '）';
  return '';
}
function learnSk(s, id) {
  if (skWhy(s, id)) return false;
  const n = skNode(id), st = skState(s);
  const own = Math.min(skPts(s, n.br), n.c);
  st.used[n.br] += own;
  st.wu -= n.c - own;
  st.has[id] = true;
  return true;
}
/* 修习：返回需提示的文字（得心得时） */
function skGain(s, actId, amt) {
  const br = SK_ACT[actId] || SK_ACT[String(actId).split(':')[0]];
  if (!br || !amt) return '';
  const st = skState(s);
  const before = skPts(s, br);
  st.xp[br] += amt * (st.has.j4 ? 2 : 1);
  const got = skPts(s, br) - before;
  return got > 0 ? '「' + skBr(br).n + '」有所悟，得心得' + cn(got) + '点，可往技艺页修习。' : '';
}
