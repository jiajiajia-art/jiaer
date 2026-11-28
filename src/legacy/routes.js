/* ===== 主角线路 =====
 * 开局线路、属性规则、人物/事件生成规则、阶段目标与结局判定。
 * 由 runtime 注入到每个页面控制器（含启卷页）与「线路之幕」层；所有随机都走带种子的 routeRng，
 * 每局生成结果写入存档 s.origin / s.camp，读档只读取、不重掷。 */
const ROUTE_VER = 1;
const ROUTE_ATTRS = [
  { k: 'wei', n: '威望', step: 3, d: '主中馈、正位次的底气；影响「严」类处置成败' },
  { k: 'xian', n: '贤名', step: 3, d: '族中与士林口碑；影响以礼服人的处置' },
  { k: 'chong', n: '宠爱', step: 3, d: '郎君之宠；影响郎君是否替你出头' },
  { k: 'jia', n: '阿家', step: 3, d: '阿家之意；影响北堂裁断' },
  { k: 'zi', n: '资源', step: 40, d: '私库缗钱；打点、赈济、通姻皆需钱' },
  { k: 'ren', n: '人际', step: 3, d: '人缘手腕；降低诸人初怨、提高世家往来，并解锁「谋」类说合' }
];
const ROUTE_PT_MAX = 5, ROUTE_PT_MIN = -3;

function routeRng(seed) {
  let a = seed >>> 0;
  return function () {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function rPick(r, a) { return a[Math.floor(r() * a.length)]; }
function rInt(r, lo, hi) { return lo + Math.floor(r() * (hi - lo + 1)); }
function rCl(v) { return Math.max(0, Math.min(100, Math.round(v))); }
function rAlive(G, id) { const p = (G.people || []).find(function (x) { return x.id === id; }); return !!p && p.status !== 'gone'; }
function rMaxYuan(G) { return Math.max.apply(null, [0].concat((G.people || []).filter(function (p) { return p.status !== 'gone'; }).map(function (p) { return p.yuan || 0; }))); }
function rRelAvg(G) { const c = G.clans || {}; const ks = Object.keys(c); return ks.length ? ks.reduce(function (s, k) { return s + (c[k].rel || 0); }, 0) / ks.length : 0; }

const ROUTES = [
  {
    id: 'didi', name: '高门嫡女', seal: '嫡', tag: '侨姓甲族 · 嫡出',
    blurb: '侨姓甲族嫡长女，自幼随母理家。名分最正，众目所视，一步失礼便是家声之辱。',
    natal: ['wang', 'xie', 'yu', 'xi'], house: 'any',
    base: { wei: 50, xian: 52, chong: 40, jia: 46, zi: 320, ren: 50 }, points: 10,
    goal: '掌家立威', goalDesc: '接稳库钥、正后宅位次，成一代宗妇。',
    contacts: '从妹阿蕖为媵随嫁；本家傅母或北堂女史随侍',
    roster: { ying: 1, man: 0.6 },
    extra: { role: '傅母 · 本家陪嫁，教养女君长大', origin: '本家世仆', names: ['崔媪', '傅媪', '乳媪李氏'], knot: '一心护着女君，见不得旁人轻慢', yuan: [8, 16], ye: [10, 20] },
    events: ['r_didi_open', 'r_didi_mid'],
    phases: [
      { name: '执掌库钥', by: 10, desc: '入门之初，先让北堂放心把钥匙交到你手里。', conds: [['威望≥55', function (G) { return G.me.wei >= 55; }], ['阿家之意≥50', function (G) { return G.me.jia >= 50; }], ['库钥在手', function (G) { return !(G.flags || {}).lostKey; }]], win: { wei: 3 }, lose: { jia: -3 } },
      { name: '正位后宅', by: 20, desc: '诸妾各守其位，无人积怨成仇。', conds: [['威望≥60', function (G) { return G.me.wei >= 60; }], ['后宅无人怨气≥70', function (G) { return rMaxYuan(G) < 70; }]], win: { xian: 3 }, lose: { wei: -4 } },
      { name: '宗妇之望', by: 32, desc: '名动乌衣巷，族中称一声宗妇。', conds: [['贤名≥60', function (G) { return G.me.xian >= 60; }], ['威望≥65', function (G) { return G.me.wei >= 65; }]], win: { xian: 4 }, lose: {} }
    ],
    endings: [
      { key: 'zongfu', title: '乌衣宗妇', text: '三关俱过。族中长辈提起她，只说一句“此吾家宗妇”。', test: function (G, ok) { return ok >= 3; } },
      { key: 'weihan', title: '威而寡恩', text: '库钥在手、位次分明，可后宅诸人见她便垂首噤声。', test: function (G, ok) { return ok >= 2 && rMaxYuan(G) >= 60; } },
      { key: 'shoucheng', title: '守成之妇', text: '不曾大胜，也未失分寸，一座深院在她手里平平稳稳。', test: function (G, ok) { return ok >= 1; } },
      { key: 'pangluo', title: '库钥旁落', text: '高门嫡女的名分还在，中馈却已落入旁人之手。', test: function () { return true; } }
    ],
    act: { id: 'r:jiali', at: 'zhengyuan', n: '申明家礼', d: '召诸院宣读本家家训，以嫡女之礼为后宅立规', fx: '威望+4；贤名≥55时诸妾服气，否则怨+4', cost: 2, ph: [0, 1], icon: 'mdi:book-cross',
      run: function (S, res) { S.me.wei = rCl(S.me.wei + 4); const good = S.me.xian >= 55; S.people.forEach(function (p) { if (p.status !== 'gone' && p.rank >= 1) p.yuan = rCl(p.yuan + (good ? 1 : 4)); }); res.push(good ? '你引经据典宣读家训，诸妾听得心服，无人敢有异言。' : '你宣读家训，诸妾面上恭顺，背后却议论“新妇好大的架子”。'); } }
  },
  {
    id: 'wuxing', name: '吴姓富女', seal: '吴', tag: '江东望族 · 庄园之女',
    blurb: '江东吴姓之女，家有庄园千顷、部曲数百。嫁入侨姓高门，钱多而根浅，吴音常被暗笑。',
    natal: ['gu', 'lu', 'yu2'], house: 'qiao',
    base: { wei: 44, xian: 46, chong: 44, jia: 34, zi: 640, ren: 44 }, points: 10,
    goal: '以财通姻', goalDesc: '用庄园之富打通侨吴隔阂，在夫家站稳。',
    contacts: '本家庄园管事妇随嫁；从妹为媵未必同来',
    roster: { ying: 0.5, man: 0.8 },
    extra: { role: '陪房 · 本家庄园管事妇', origin: '吴郡庄园佃户出身', names: ['钱媪', '沈媪', '朱媪'], knot: '惯管庄园钱谷，嫌侨门规矩虚文太多', yuan: [10, 20], ye: [25, 40] },
    events: ['r_wu_open', 'r_wu_mid'],
    phases: [
      { name: '入乡随俗', by: 10, desc: '学洛下音、守侨门礼，先让阿家不再冷眼。', conds: [['阿家之意≥42', function (G) { return G.me.jia >= 42; }], ['贤名≥50', function (G) { return G.me.xian >= 50; }]], win: { jia: 3 }, lose: { xian: -3 } },
      { name: '以财通姻', by: 20, desc: '以本家财力结交诸姓，又不至坐吃山空。', conds: [['世家往来平均≥50', function (G) { return rRelAvg(G) >= 50; }], ['私库≥350缗', function (G) { return G.me.zi >= 350; }]], win: { zi: 120 }, lose: { zi: -80 } },
      { name: '侨吴合璧', by: 32, desc: '夫家上下认你这位吴姓女君。', conds: [['阿家之意≥52', function (G) { return G.me.jia >= 52; }], ['威望≥52', function (G) { return G.me.wei >= 52; }]], win: { wei: 4 }, lose: {} }
    ],
    endings: [
      { key: 'hebi', title: '侨吴合璧', text: '昔日笑她吴音的女眷，如今争着向她讨庄园的新绢。', test: function (G, ok) { return ok >= 3; } },
      { key: 'fushu', title: '富而见疏', text: '库房堆满了本家送来的绢帛，北堂的门却始终对她半掩。', test: function (G, ok) { return G.me.zi >= 450 && G.me.jia < 50; } },
      { key: 'xiangan', title: '相安一隅', text: '侨吴之隔未曾打破，她也学会了在隔阂里过日子。', test: function (G, ok) { return ok >= 1; } },
      { key: 'tuishou', title: '退守庄园', text: '终于有一日，她带着陪房回了吴郡庄园“养病”，再未久住建康。', test: function () { return true; } }
    ],
    act: { id: 'r:zhuang', at: 'dongshi', n: '调庄园绢帛', d: '遣陪房往本家庄园调绢入市，周转私库', fx: '私库+80；人际≥50时诸家往来+2，否则威望-1', cost: 2, ph: [1], icon: 'mdi:barn',
      run: function (S, res) { S.me.zi += 80; if ((S.me.ren || 0) >= 50) { Object.keys(S.clans || {}).forEach(function (c) { S.clans[c].rel = rCl(S.clans[c].rel + 2); }); res.push('庄园新绢入市，你顺手分赠诸家女眷，人人称谢。私库+80。'); } else { S.me.wei = rCl(S.me.wei - 1); res.push('庄园新绢入市卖得好价，府中却有人议论“女君与商贾为伍”。私库+80。'); } } }
  },
  {
    id: 'cimen', name: '将门之女', seal: '将', tag: '军功次门 · 桓氏之女',
    blurb: '桓氏军功新贵之女，随父兄在荆州长大，通骑射、性刚直。高门嫁娶，士林讥为“兵家女”。',
    natal: ['huan'], house: 'jia',
    base: { wei: 54, xian: 40, chong: 38, jia: 38, zi: 380, ren: 46 }, points: 10,
    goal: '将门立礼', goalDesc: '以礼正名，刚柔相济，洗去“兵家女”之讥。',
    contacts: '本家部曲之女随嫁为侍；北府旧部往来',
    roster: { ying: 0.4, man: 0.6 },
    extra: { role: '陪嫁女侍 · 本家部曲之女，通骑射', origin: '荆州桓氏部曲', names: ['阿戎', '阿英', '小环'], knot: '只认女君一人为主，看不惯建康人的软语', yuan: [6, 14], ye: [15, 30] },
    events: ['r_ci_open', 'r_ci_mid'],
    phases: [
      { name: '以礼正名', by: 10, desc: '让北堂知道，兵家女也懂礼。', conds: [['贤名≥48', function (G) { return G.me.xian >= 48; }], ['阿家之意≥42', function (G) { return G.me.jia >= 42; }]], win: { xian: 3 }, lose: { jia: -3 } },
      { name: '刚柔相济', by: 20, desc: '威令可行，却不逼得后宅生怨。', conds: [['威望≥58', function (G) { return G.me.wei >= 58; }], ['后宅无人怨气≥70', function (G) { return rMaxYuan(G) < 70; }], ['阿家之意≥48', function (G) { return G.me.jia >= 48; }]], win: { jia: 3 }, lose: { wei: -3 } },
      { name: '将门立礼', by: 32, desc: '士林不再称你“兵家女”。', conds: [['贤名≥56', function (G) { return G.me.xian >= 56; }], ['威望≥62', function (G) { return G.me.wei >= 62; }]], win: { xian: 4 }, lose: {} }
    ],
    endings: [
      { key: 'lili', title: '将门立礼', text: '当年讥她“兵家女”的人，后来都请她为自家女儿讲礼。', test: function (G, ok) { return ok >= 3; } },
      { key: 'gangji', title: '刚而见忌', text: '府中令行禁止，可她的名声，始终是“桓家那位厉害的女君”。', test: function (G, ok) { return G.me.wei >= 62 && G.me.xian < 52; } },
      { key: 'xiangan', title: '相安一隅', text: '她收起了荆州的马鞭，也守住了建康的深院。', test: function (G, ok) { return ok >= 1; } },
      { key: 'jiji', title: '兵家女之讥', text: '她终究没能让乌衣巷忘记，她是兵家的女儿。', test: function () { return true; } }
    ],
    act: { id: 'r:bu', at: 'zhongting', n: '以军法整仆婢', d: '仿本家部曲之法，点卯、分班、赏罚立决', fx: '威望+5 贤名-1；人际≥50时诸妾怨+1，否则+3', cost: 2, ph: [0, 1], icon: 'mdi:sword',
      run: function (S, res) { S.me.wei = rCl(S.me.wei + 5); S.me.xian = rCl(S.me.xian - 1); const soft = (S.me.ren || 0) >= 50; S.people.forEach(function (p) { if (p.status !== 'gone' && p.rank >= 1) p.yuan = rCl(p.yuan + (soft ? 1 : 3)); }); res.push(soft ? '你点卯分班，赏罚分明，又不忘给几位老人留些体面。仆婢敬服。' : '你一日之内连罚三人，中庭鸦雀无声——只是背后多了“兵家女”三个字。'); } }
  },
  {
    id: 'shuchu', name: '庶出之女', seal: '庶', tag: '世家庶女 · 生母卑微',
    blurb: '世家庶女，生母是父亲的婢妾。嫡母做主将你远嫁为正妻，名分虽在，底气全无，处处要靠人缘与郎君之心。',
    natal: null, house: 'any',
    base: { wei: 36, xian: 50, chong: 50, jia: 42, zi: 160, ren: 56 }, points: 14,
    goal: '名分自持', goalDesc: '靠人缘与郎君之心站稳，再一点点攒下女君的底气。',
    contacts: '无媵随嫁；生母旧婢陪房，郎君身边人更易亲近',
    roster: { ying: 0, man: 0.9 },
    extra: { role: '陪房 · 生母旧婢', origin: '本家婢籍', names: ['赵妪', '孙妪', '周妪'], knot: '受女君生母所托，惟恐女君在夫家受辱', yuan: [4, 10], ye: [5, 15] },
    events: ['r_shu_open', 'r_shu_mid'],
    phases: [
      { name: '站稳脚跟', by: 10, desc: '让郎君站在你这一边，让下人不敢轻慢。', conds: [['宠爱≥55', function (G) { return G.me.chong >= 55; }], ['威望≥42', function (G) { return G.me.wei >= 42; }]], win: { wei: 3 }, lose: { chong: -3 } },
      { name: '积攒底气', by: 20, desc: '私库有钱、说话有人听。', conds: [['私库≥240缗', function (G) { return G.me.zi >= 240; }], ['威望≥50', function (G) { return G.me.wei >= 50; }]], win: { zi: 80 }, lose: { wei: -3 } },
      { name: '名分自持', by: 32, desc: '北堂与后宅，都认你是名正言顺的女君。', conds: [['威望≥56', function (G) { return G.me.wei >= 56; }], ['阿家之意≥50', function (G) { return G.me.jia >= 50; }]], win: { jia: 4 }, lose: {} }
    ],
    endings: [
      { key: 'zhengwei', title: '庶女正位', text: '再没有人在背后说她“婢生女”。她是这座府邸名正言顺的女君。', test: function (G, ok) { return ok >= 3; } },
      { key: 'yichong', title: '以宠立身', text: '郎君待她始终如初，可北堂与诸院，只当她是郎君心尖上的人。', test: function (G, ok) { return G.me.chong >= 62; } },
      { key: 'xiangan', title: '相安一隅', text: '她没能挣到十足的名分，却也没让任何人把她踩下去。', test: function (G, ok) { return ok >= 1; } },
      { key: 'mingfen', title: '名分难全', text: '女君的名分写在婚书上，后宅的人心却从未写在她这边。', test: function () { return true; } }
    ],
    act: { id: 'r:zhen', at: 'qinge', n: '夜做针黹', d: '如在本家时一般，亲手做些针线贴补私库', fx: '私库+30；宠爱≥55时郎君怜惜，宠+2', cost: 2, ph: [2], icon: 'mdi:needle',
      run: function (S, res) { S.me.zi += 30; if (S.me.chong >= 55) { S.me.chong = rCl(S.me.chong + 2); res.push('你灯下做针线，郎君恰来，见你指上针痕，默默握了半晌。私库+30，宠+2。'); } else res.push('一夜针黹换得三十缗，你把钱收进匣子，没告诉任何人。'); } }
  }
];
function routeOf(id) { return ROUTES.find(function (r) { return r.id === id; }) || null; }

/* 结余属性 → 初始数值（每点 step，自 base 起，±点数受上下限约束） */
function routeStats(route, alloc) {
  const o = {};
  ROUTE_ATTRS.forEach(function (a) {
    const v = route.base[a.k] + (alloc[a.k] || 0) * a.step;
    o[a.k] = a.k === 'zi' ? Math.max(0, v) : rCl(v);
  });
  return o;
}
function routeSpent(alloc) { return ROUTE_ATTRS.reduce(function (s, a) { return s + (alloc[a.k] || 0); }, 0); }

/* 生成本局人物：固定四个府中旧人位（宋氏、桃叶必在；阿蕖、阿蛮按线路概率），其出身、心结与数值按规则掷定；外加线路专属随嫁之人 */
const ROUTE_SONG = [
  { origin: '丹阳宋氏，寒门良家', knot: '先于女君侍奉郎君，惟恐新妇入门、嫡子降生后己身无所依', chong: [52, 62], yuan: [34, 44], ye: [48, 60] },
  { origin: '阿家远房侄女，寒素旁支', knot: '自恃阿家亲眷，私心以为女君之位本该是她的', chong: [46, 56], yuan: [44, 54], ye: [58, 70] },
  { origin: '郎君乳母之女，自幼相伴', knot: '与郎君青梅之情，只怕新妇将她与郎君隔开', chong: [60, 70], yuan: [28, 38], ye: [36, 48] }
];
const ROUTE_TAO = [
  { origin: '秦淮渡口歌伎，无宗族可依', knot: '出身伎家，惧色衰爱弛、无所依托', chong: [60, 70], yuan: [16, 26], ye: [30, 42] },
  { origin: '广陵乐户之女，郎君宴上所得', knot: '心中另有旧情，入府非其所愿', chong: [54, 64], yuan: [24, 34], ye: [14, 26] },
  { origin: '同僚所赠舞姬，色艺双绝', knot: '自恃新宠，未将旧人与新妇放在眼里', chong: [66, 76], yuan: [26, 36], ye: [50, 62] }
];
/* 宋氏位（郎君房中旧人）：三种来历，各有其名 */
const SONG_SUR = ['宋', '葛', '孔', '纪', '丁'], SONG_GIVEN = ['碧玉', '令娴', '婉华', '素娥', '静姝'];
const RUNIANG = ['阿绣', '阿檀', '阿缃', '阿绮'];
/* 桃叶位（郎君所纳）：名与来历随夫家门风而异 */
const TAO_NAMES = ['桃叶', '团扇', '绿腰'];
const TAO_HOUSE = {
  huan: { name: '阿那', origin: '荆州军中所得胡姬，善胡旋', knot: '远离故土，言语不通，只认郎君一人', chong: [62, 72], yuan: [20, 30], ye: [24, 36] },
  wu: { name: '子夜', origin: '吴中采莲女，善唱《子夜歌》', knot: '乡野出身，处处被人笑话土气', chong: [56, 66], yuan: [18, 28], ye: [20, 32] },
  xi: { name: '玄英', origin: '天师道坛前的女冠，郎君延入府中', knot: '名为侍妾，实则一心修道，不肯争宠', chong: [48, 58], yuan: [10, 20], ye: [6, 16] }
};
const MAN_NAMES = ['阿蛮', '春草', '小雀', '阿奴'];
const HOUSE_HOBBY = {
  wang: '临池学书，日临右军旧帖', xie: '与名士清谈《庄子·逍遥游》', yu: '研读律令，门风峻整', huan: '骑射习兵，常往征西府议事',
  xi: '奉天师道，晨起焚香诵《黄庭》', gu: '治《礼》，闲时听吴歌', lu: '校书著述，案上堆满旧籍', yu2: '讲《易》，兼营会稽庄园'
};
/* ===== 通用性格表（隐藏，不在界面显示，只在后台左右人物行事） =====
 * 所有人（郎君、阿家、妾室、本家亲人、世家人物、子女）都从这一张表取性格；身份只决定性格在哪里起作用。
 * t  叙话时心意的分量        y  对女君积怨的快慢     sl 背后进言/记仇
 * st 为郎君时独宿书斋之意     cc 为郎君时往妾处之意   me 为郎君时来女君处之意   nq 为郎君时纳妾之意
 * need 为长辈/主母时看重什么（wei 威望 / xian 贤名 / zi 礼之厚薄），达到 60（礼≥200）则格外给面子
 * tone 说话的口吻：warm 亲厚 / cold 冷硬 / mid 平常；d 供 AI 揣摩的描述 */
const XING = [
  { n: '温厚', t: 1.4, y: 0.7, sl: 0.4, st: 0, cc: 0.9, me: 10, nq: -1, tone: 'warm', d: '待人宽厚，念旧情，不轻易动怒' },
  { n: '宽和', t: 1.3, y: 0.6, sl: 0.3, st: 0, cc: 1, me: 6, nq: 0, tone: 'warm', d: '心胸开阔，凡事不计较' },
  { n: '慈和', t: 1.5, y: 0.6, sl: 0.3, st: 0, cc: 1, me: 8, nq: -1, tone: 'warm', d: '慈眉善目，最疼晚辈' },
  { n: '痴情', t: 1.3, y: 1.2, sl: 0.8, st: -3, cc: 0.85, me: 8, nq: -1, tone: 'warm', d: '一往情深，爱憎都放在心上' },
  { n: '豪爽', t: 1.3, y: 0.9, sl: 0.5, st: -5, cc: 1.1, me: 4, nq: 1, tone: 'warm', d: '爽朗仗义，说话直来直去，护短' },
  { n: '怯弱', t: 1.3, y: 0.8, sl: 0.3, st: 0, cc: 1, me: 4, nq: 0, tone: 'warm', d: '胆小怕事，低眉顺眼，凡事不敢做主' },
  { n: '风流', t: 1.2, y: 1, sl: 1, st: -5, cc: 1.35, me: 0, nq: 3, need: 'xian', tone: 'mid', d: '好声色宴游与才情，喜新厌旧' },
  { n: '机巧', t: 1.1, y: 1, sl: 2, st: 0, cc: 1.1, me: 0, nq: 1, tone: 'mid', d: '心眼活络，惯会察言观色、搬弄口舌' },
  { n: '清旷', t: 1.1, y: 0.7, sl: 0.4, st: 12, cc: 0.9, me: 0, nq: 0, tone: 'mid', d: '超然物外，好山水玄言' },
  { n: '精明', t: 1, y: 1, sl: 1.2, st: 0, cc: 1, me: 3, nq: 0, need: 'zi', tone: 'mid', d: '算盘打得精，凡事先看实利' },
  { n: '端方', t: 1, y: 0.9, sl: 0.4, st: 5, cc: 0.9, me: 5, nq: -1, need: 'xian', tone: 'mid', d: '端庄守礼，一丝不苟' },
  { n: '疏淡', t: 0.9, y: 0.8, sl: 0.5, st: 15, cc: 1, me: 0, nq: 0, tone: 'mid', d: '性情冷淡，于人事不甚上心' },
  { n: '淡泊', t: 0.9, y: 0.5, sl: 0.2, st: 10, cc: 0.9, me: 0, nq: -1, tone: 'mid', d: '无欲无求，只求安稳度日' },
  { n: '深沉', t: 0.9, y: 1.1, sl: 1.4, st: 8, cc: 1, me: 0, nq: 0, tone: 'cold', d: '城府极深，喜怒不形于色' },
  { n: '刚烈', t: 0.9, y: 1.4, sl: 1, st: 5, cc: 1, me: 0, nq: 0, need: 'wei', tone: 'cold', d: '性如烈火，眼里揉不得沙子' },
  { n: '多疑', t: 0.8, y: 1.2, sl: 1.6, st: 5, cc: 1.15, me: 0, nq: 1, tone: 'cold', d: '疑心重，易听信枕边之言' },
  { n: '严正', t: 0.8, y: 1, sl: 0.6, st: 5, cc: 0.8, me: 6, nq: -2, need: 'xian', tone: 'cold', d: '守礼重名教，不苟言笑' },
  { n: '矜傲', t: 0.7, y: 1.2, sl: 1, st: 8, cc: 1, me: -3, nq: 1, need: 'wei', tone: 'cold', d: '自视甚高，看人先看门第' },
  { n: '狷介', t: 0.7, y: 1.3, sl: 0.8, st: 10, cc: 0.9, me: 0, nq: 0, need: 'xian', tone: 'cold', d: '孤高耿介，最厌趋炎附势' },
  { n: '刚愎', t: 0.75, y: 1.3, sl: 1.1, st: 6, cc: 1.05, me: 0, nq: 1, need: 'wei', tone: 'cold', d: '固执己见，听不得逆耳之言' }
];
const XING_N = XING.map(function (x) { return x.n; });
function xingOf(n) { return XING.find(function (x) { return x.n === n; }) || XING[0]; }
function xingPick(seed) { return XING[seed % XING.length].n; }
/* ===== 怀胎：以旬计，二十八旬（二百八十日）足月，即「十月怀胎」 =====
 * 初孕（1–9 旬，约前三月）胎气未稳；胎稳（10–18 旬）；临盆将近（19–28 旬）不宜远行。 */
const PREG_FULL = 28;
function pregMonth(n) { return Math.min(10, Math.ceil(n * 10 / PREG_FULL)); }
function pregStage(n) { return n <= 9 ? '初孕，胎气未稳' : (n <= 18 ? '胎象已稳' : '临盆将近'); }
function pregText(n) { return '有娠' + ['', '一', '二', '三', '四', '五', '六', '七', '八', '九', '十'][pregMonth(n)] + '月（' + pregStage(n) + '）'; }

/* ===== 识人：性格隐藏，相处（叙话）日久，渐渐看出端倪 =====
 * 每次叙话 +1（说满四句再 +1）。识人 3 → 看出口吻；8 → 看出脾性与所重；15 → 看透为人（仍不点明性格名）。 */
const KNOW_LV = [3, 8, 15];
function knowLv(s, key) { const n = (s.know && s.know[key]) || 0; return n >= KNOW_LV[2] ? 3 : (n >= KNOW_LV[1] ? 2 : (n >= KNOW_LV[0] ? 1 : 0)); }
function knowGain(s, key, amt) {
  if (!s.know) s.know = {};
  const before = knowLv(s, key);
  s.know[key] = (s.know[key] || 0) + amt;
  const after = knowLv(s, key);
  return after > before ? after : 0;
}
/* role: lord 郎君 / conc 妾室 / elder 长辈与主母 / kid 子女 */
function impression(s, key, x, role) {
  const lv = knowLv(s, key);
  if (!lv) return '相处尚浅，看不透';
  const out = [{ warm: '外表亲厚，好话听得进去', mid: '言行寻常，喜怒不大形于色', cold: '待人冷硬，说话须加倍小心' }[x.tone]];
  if (lv >= 2) {
    if (role === 'lord') out.push(x.st >= 10 ? '常独坐书斋，不好亲近' : (x.cc >= 1.15 ? '常往妾室处走动' : (x.me >= 6 ? '心里念着结发之情' : '待后宅不偏不倚')));
    if (role === 'conc' || role === 'kid') out.push(x.y >= 1.2 ? '记性好，一点委屈都放在心上' : (x.y <= 0.7 ? '不大记仇' : '心思平常'));
    if (role === 'conc' && x.sl >= 1.4) out.push('背地里爱说话');
    if (role === 'elder' || role === 'lord') out.push({ wei: '似乎只看重你的威望', xian: '最看重贤名礼法', zi: '在意礼数厚薄' }[x.need] || '不太在意虚名');
  }
  if (lv >= 3) out.push('细细看来：' + x.d);
  return out.join('；');
}
/* 供界面显示的人物介绍：去掉性格名与描述 */
function hideXing(t) { return String(t).replace(new RegExp('[，。]?性(' + XING_N.join('|') + ')（[^）]*）', 'g'), ''); }
/* 各身份的取用（保持旧接口，内部皆走通用表） */
function lordTrait(s) { return xingOf(s.lord && s.lord.xing); }
function jiaTrait(s) { return xingOf(s.jia && s.jia.xing); }
function concTrait(p) { return xingOf(p && p.xing); }
function rHash(str) { let h = 7; for (let i = 0; i < str.length; i++) h = (h * 31 + str.charCodeAt(i)) >>> 0; return h; }
/* 补性情（新局开档与旧档读入都走这里）：按名字定出，不再变动；旧档里的旧性情名若不在通用表中则重定 */
function ensureTraits(s) {
  const fix = function (o, key, seed) { if (!o) return; if (XING_N.indexOf(o.xing) < 0) o.xing = XING_N.indexOf(o[key]) >= 0 ? o[key] : xingPick(rHash(seed)); };
  fix(s.lord, 'trait', s.lord.name);
  if (!s.lord.hobby) s.lord.hobby = HOUSE_HOBBY[s.house] || HOUSE_HOBBY.xie;
  fix(s.jia, 'trait', s.jia.name + s.house);
  (s.people || []).forEach(function (p) { if (!p.extra) fix(p, 'trait', p.name + p.id); });
  (s.kids || []).forEach(function (k) { if (XING_N.indexOf(k.xing) < 0) k.xing = xingPick(rHash(k.name + k.id)); });
  if (!s.fam || XING_N.indexOf(s.fam.fu) < 0) {
    const h = rHash(s.lord.name + s.natal);
    s.fam = { fu: xingPick(h), mu: xingPick(h >> 5), xiong: xingPick(h >> 10), sheng: xingPick(h >> 15), xn: ['玄', '恬', '邈', '逸', '粹'][(h >> 9) % 5] };
  }
}
function routeRoster(r, route, natal, house, ren, mom) {
  const relief = Math.round((ren - 50) / 2);
  const out = [], log = [];
  function roll(v) { return rInt(r, v[0], v[1]); }
  const si = rInt(r, 0, ROUTE_SONG.length - 1), sv = ROUTE_SONG[si];
  let sName, sCall, sOrigin = sv.origin;
  if (si === 1 && mom) { const g = rPick(r, SONG_GIVEN); sName = mom.sur + g; sCall = g; sOrigin = '阿家远房侄女，' + mom.jun + mom.sur + '氏寒素旁支'; }
  else if (si === 2) { sName = rPick(r, RUNIANG); sCall = sName; }
  else { const su = rPick(r, SONG_SUR); sName = su + rPick(r, SONG_GIVEN); sCall = su + '氏'; sOrigin = '丹阳' + su + '氏，寒门良家'; }
  const hk = house.id === 'huan' ? 'huan' : (house.id === 'xi' ? 'xi' : (house.type === '吴姓' ? 'wu' : ''));
  let tv, tName;
  if (hk && r() < 0.6) { tv = TAO_HOUSE[hk]; tName = tv.name; }
  else { const ti = rInt(r, 0, ROUTE_TAO.length - 1); tv = ROUTE_TAO[ti]; tName = TAO_NAMES[ti]; }
  out.push({ id: 'song', name: sName, call: sCall, rank: 3, age: rInt(r, 19, 23), role: '良妾 · 郎君房中旧人', origin: sOrigin, chong: roll(sv.chong), yuan: rCl(roll(sv.yuan) - relief), ye: roll(sv.ye), knot: sv.knot, home: 'xiyuan', status: 'ok' });
  out.push({ id: 'tao', name: tName, call: tName, rank: 2, age: rInt(r, 16, 19), role: '侍妾 · 郎君所纳', origin: tv.origin, chong: roll(tv.chong), yuan: rCl(roll(tv.yuan) - relief), ye: roll(tv.ye), knot: tv.knot, home: 'shuige', status: 'ok' });
  log.push(sCall + '：' + sOrigin, tName + '：' + tv.origin);
  const hasYing = r() < route.roster.ying;
  if (hasYing) {
    out.push({ id: 'ying', name: natal.sur + '蕖', call: '阿蕖', rank: 4, age: 15, role: '媵 · 女君从妹，随嫁而来', origin: natal.jun + natal.sur + '氏旁支', chong: rInt(r, 22, 32), yuan: rCl(rInt(r, 14, 24) - relief), ye: rInt(r, 18, 30), knot: '同为本家之女，阿姊为女君，自己却只得为媵，心有不甘', home: 'dongxiang', status: 'ok' });
    log.push('阿蕖随嫁为媵');
  } else log.push('无媵随嫁');
  const hasMan = r() < route.roster.man;
  if (hasMan) {
    const mName = rPick(r, MAN_NAMES);
    out.push({ id: 'man', name: mName, call: mName, rank: 0, age: 16, role: '婢 · 西院使女', origin: '家生婢，籍属' + house.sur + '氏', chong: rInt(r, 4, 12), yuan: rCl(rInt(r, 24, 36) - relief), ye: rInt(r, 32, 48), knot: '受' + sCall + '役使多年，暗慕郎君', home: 'bishe', status: 'ok' });
    log.push('西院有婢' + mName);
  } else log.push('西院无得幸之婢');
  const ex = route.extra, nm = rPick(r, ex.names);
  out.push({ id: 'x1', name: nm, call: nm, rank: 0, age: rInt(r, 38, 52), role: ex.role, origin: ex.origin, chong: 0, yuan: roll(ex.yuan), ye: roll(ex.ye), knot: ex.knot, home: hasYing ? 'bishe' : 'dongxiang', status: 'ok', extra: true });
  log.push('随侍：' + nm);
  return { people: out, log: log };
}
/* 本局事件次序：线路开局事件必居首；其余（共通 + 本线路）以种子洗牌 */
const ROUTE_COMMON_EVENTS = ['hu_seat', 'tao_preg', 'man_favor', 'zhongkui', 'ying_knot'];
const ROUTE_OPEN_NAMES = { r_didi_open: '家庙告祖', r_wu_open: '吴音见讥', r_ci_open: '兵家女之讥', r_shu_open: '嫡庶之问' };
function routeEventOrder(r, routeId) {
  const route = routeOf(routeId);
  const pool = ROUTE_COMMON_EVENTS.concat([route.events[1]]);
  for (let i = pool.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); const t = pool[i]; pool[i] = pool[j]; pool[j] = t; }
  return [route.events[0]].concat(pool);
}
/* 本局事件起旬：共通与中段事件各延后 0–4 旬（开局事件恒在第一旬） */
function routeEventMins(r, order) {
  const base = { hu_seat: 1, tao_preg: 2, man_favor: 3, zhongkui: 4, ying_knot: 5 };
  const o = {};
  order.forEach(function (id, i) { o[id] = i === 0 ? 1 : (base[id] || 6) + rInt(r, 0, 4); });
  return o;
}
/* 阶段与结局判定（camp 层与纪事共用）；返回本阶段逐条结果 */
function routePhaseCheck(G, ph) {
  return ph.conds.map(function (c) { let ok = false; try { ok = !!c[1](G); } catch (e) {} return { text: c[0], ok: ok }; });
}
function routeApply(G, fx) {
  Object.keys(fx || {}).forEach(function (k) { G.me[k] = k === 'zi' ? Math.max(0, G.me[k] + fx[k]) : rCl(G.me[k] + fx[k]); });
}
function routeFxText(fx) {
  const N = { wei: '威望', xian: '贤名', chong: '宠爱', jia: '阿家', zi: '私库', ren: '人际' };
  const ks = Object.keys(fx || {});
  return ks.length ? ks.map(function (k) { return N[k] + (fx[k] > 0 ? '+' : '') + fx[k]; }).join(' ') : '无';
}
function routeJudge(G) {
  const route = routeOf(G.route);
  const ok = (G.camp.results || []).filter(function (x) { return x.ok; }).length;
  const e = route.endings.find(function (x) { try { return x.test(G, ok); } catch (er) { return false; } });
  return { key: e.key, title: e.title, text: e.text, ok: ok, turn: G.turn,
    stats: { wei: G.me.wei, xian: G.me.xian, chong: G.me.chong, jia: G.me.jia, zi: G.me.zi, ren: G.me.ren || 0, maxYuan: rMaxYuan(G), relAvg: Math.round(rRelAvg(G)) },
    rule: route.endings.map(function (x) { return x.title; }).join(' → ') };
}
