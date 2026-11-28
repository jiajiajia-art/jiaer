/* ===== 共用核心 =====
 * 原先每个 HTML 页面各复制一份（且互有缺漏），现统一为这一份，
 * 由 runtime 注入到每个局内页面控制器的作用域中；React 顶栏/时辰栏也调用这里的 dateStr、meName。 */
const KEY = 'wuyi_jin_save_v1';
const CLAN_MIN = { wang: ['王', '琅琊'], xie: ['谢', '陈郡'], yu: ['庾', '颍川'], huan: ['桓', '谯国'], xi: ['郗', '高平'], gu: ['顾', '吴郡'], lu: ['陆', '吴郡'], yu2: ['虞', '会稽'] };
const RANKS = ['婢', '御婢', '侍妾', '良妾', '媵'];
const XUN = ['上旬', '中旬', '下旬'];
const EVENT_META = [
  { id: 'hu_seat', name: '家宴争席', loc: 'zhengyuan', who: '宋氏 · 阿虎', min: 1, need: ['nu', 'hu'], needP: ['song'] },
  { id: 'tao_preg', name: '桃叶有娠', loc: 'shuige', who: '桃叶', min: 2, needP: ['tao', 'song'] },
  { id: 'man_favor', name: '婢女得幸', loc: 'bishe', who: '阿蛮 · 宋氏', min: 3, needP: ['man', 'song'] },
  { id: 'zhongkui', name: '中馈亏空', loc: 'kufang', who: '宋氏 · 阿家', min: 4, needP: ['song'] },
  { id: 'ying_knot', name: '媵妹心结', loc: 'dongxiang', who: '阿蕖', min: 5, needP: ['ying'] },
  { id: 'r_didi_open', name: '家庙告祖', loc: 'beitang', who: '阿家 · 族中长辈', min: 1, route: 'didi' },
  { id: 'r_didi_mid', name: '媵妹求位', loc: 'dongxiang', who: '阿蕖', min: 6, route: 'didi', needP: ['ying'] },
  { id: 'r_wu_open', name: '吴音见讥', loc: 'beitang', who: '阿家 · 诸家女眷', min: 1, route: 'wuxing' },
  { id: 'r_wu_mid', name: '族人借贷', loc: 'kufang', who: '夫家族人', min: 6, route: 'wuxing' },
  { id: 'r_ci_open', name: '兵家女之讥', loc: 'zhengyuan', who: '宋氏 · 诸家女眷', min: 1, route: 'cimen' },
  { id: 'r_ci_mid', name: '北府来书', loc: 'shuzhai', who: '郎君', min: 6, route: 'cimen' },
  { id: 'r_shu_open', name: '嫡庶之问', loc: 'zhengyuan', who: '宋氏', min: 1, route: 'shuchu', needP: ['song'] },
  { id: 'r_shu_mid', name: '生母病讯', loc: 'zhengyuan', who: '陪房', min: 6, route: 'shuchu' },
  { id: 'chen_xing', name: '晨省之争', loc: 'zhengyuan', who: '桃叶 · 宋氏', min: 1, repeat: true, needP: ['tao', 'song'] },
  { id: 'jia_wen', name: '北堂垂问', loc: 'beitang', who: '阿家', min: 1, repeat: true },
  { id: 'na_qie', name: '郎君欲纳新人', loc: 'shuzhai', who: '郎君', min: 3, repeat: true },
  { id: 'clan_yan', name: '世家宴请', loc: 'zhengyuan', who: '世家来使', min: 2, repeat: true },
  { id: 'clan_xi', name: '世家生隙', loc: 'yishi', who: '世家来使', min: 2, repeat: true },
  { id: 'lord_zui', name: '郎君醉归', loc: 'langyuan', who: '郎君', min: 2, repeat: true },
  { id: 'zhai_an', name: '宅中暗算', loc: 'zhengyuan', who: '有娠之人 · 嫌疑', min: 1, repeat: true, forced: true },
  { id: 'qie_zheng', name: '诸妾争宠', loc: 'zhongting', who: '两院妾室', min: 2, repeat: true },
  { id: 'qie_yun', name: '妾室有孕', loc: 'zhengyuan', who: '妾室', min: 3, repeat: true },
  { id: 'di_bing', name: '嫡子重病', loc: 'qinge', who: '嫡子', min: 3, repeat: true },
  { id: 'jia_bing', name: '阿家病重', loc: 'beitang', who: '阿家', min: 4, repeat: true },
  { id: 'nu_dao', name: '下人偷盗', loc: 'kufang', who: '仆婢', min: 2, repeat: true },
  { id: 'guan_tan', name: '管事贪墨', loc: 'yishi', who: '管家', min: 2, repeat: true },
  { id: 'fen_jia', name: '族人议分家', loc: 'yishi', who: '夫家族人', min: 6, repeat: true },
  { id: 'qin_zui', name: '亲族获罪', loc: 'zhengyuan', who: '本家来人', min: 6, repeat: true }
];
function cn(n) {
  const d = '〇一二三四五六七八九十';
  if (n <= 10) return d[n];
  if (n < 20) return '十' + d[n - 10];
  return d[Math.floor(n / 10)] + '十' + (n % 10 ? d[n % 10] : '');
}
/* ===== 掷骰：属性只定成算，不定成败 =====
 * 达到门槛恰好五成；每高出 2.5 点多一成，最多九成；低于门槛也有一成机会翻盘。 */
function odds(v, need) { return Math.max(0.1, Math.min(0.9, 0.5 + (v - need) / 25)); }
function rollOk(v, need) { return Math.random() < odds(v, need); }
function oddsCn(p) { return ['一', '一', '二', '三', '四', '五', '六', '七', '八', '九', '九'][Math.round(p * 10)] + '成'; }
function clamp(v) { return Math.max(0, Math.min(100, Math.round(v))); }
function defaultSave() {
  return {
    natal: 'wang', house: 'xie', year: 2, month: 10, xun: 0, turn: 1,
    me: { xiao: '令则', age: 15, wei: 48, xian: 50, chong: 42, zi: 320, jia: 45 },
    lord: { name: '谢朗', zi: '玄度', office: '尚书吏部郎', age: 20 },
    jia: { name: '庾氏', clan: 'yu', age: 45 },
    people: [
      { id: 'ying', name: '王蕖', call: '阿蕖', rank: 4, age: 15, role: '媵 · 女君从妹，随嫁而来', origin: '琅琊王氏旁支', chong: 28, yuan: 18, ye: 22, knot: '同为本家之女，阿姊为女君，自己却只得为媵，心有不甘', home: 'dongxiang', status: 'ok' },
      { id: 'song', name: '宋碧玉', call: '宋氏', rank: 3, age: 20, role: '良妾 · 郎君房中旧人', origin: '丹阳宋氏，寒门良家', chong: 58, yuan: 40, ye: 55, knot: '先于女君侍奉郎君，惟恐新妇入门、嫡子降生后己身无所依', home: 'xiyuan', status: 'ok' },
      { id: 'tao', name: '桃叶', call: '桃叶', rank: 2, age: 17, role: '侍妾 · 秦淮歌者', origin: '秦淮渡口歌伎，无宗族可依', chong: 66, yuan: 20, ye: 35, knot: '出身伎家，惧色衰爱弛、无所依托', home: 'shuige', status: 'ok' },
      { id: 'man', name: '阿蛮', call: '阿蛮', rank: 0, age: 16, role: '婢 · 西院使女', origin: '家生婢，籍属谢氏', chong: 8, yuan: 30, ye: 40, knot: '受宋氏役使多年，暗慕郎君', home: 'bishe', status: 'ok' }
    ],
    kids: [],
    flags: {}, done: {}, pending: null, settle: null,
    log: [{ t: '永和二年十月上旬', x: '新妇入府，女君始主中馈。' }]
  };
}
function saveGame(s) { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch (e) {} }
function loadSave() {
  try {
    const r = localStorage.getItem(KEY);
    if (r) {
      const o = JSON.parse(r);
      if (!o.v || o.v < 2) { upgradeSave(o); saveGame(o); }
      else if (!o.route || !o.camp) { routeUpgrade(o); saveGame(o); }
      if (o.lord && o.jia) { ensureTraits(o); ensureWorld(o); ensureCareer(o); }
      return o;
    }
  } catch (e) {}
  const s = upgradeSave(defaultSave());
  saveGame(s);
  return s;
}
/* ===== 一世传家扩展（各页一致，兼容旧存档） ===== */
const ERAS = [[345, '永和'], [357, '升平'], [362, '隆和'], [363, '兴宁'], [366, '太和'], [371, '咸安'], [373, '宁康'], [376, '太元'], [397, '隆安'], [402, '元兴'], [405, '义熙'], [419, '元熙'], [420, '永初'], [423, '景平'], [424, '元嘉'], [454, '孝建'], [457, '大明'], [465, '泰始'], [472, '泰豫'], [473, '元徽'], [477, '昇明'], [479, '建元'], [483, '永明']];
const TRAITS = ['敏慧', '憨直', '温婉', '倔强', '多情', '疏放', '沉静', '好武', '善谋', '孤高'];
const WAYS = {
  yan: { n: '严教', d: '督课极严，才学进益快，亲近渐疏' },
  kuan: { n: '慈养', d: '温言抚育，亲近日深，进益平平' },
  fang: { n: '任其天性', d: '不加拘束，所长随性情而显' },
  li: { n: '礼法立身', d: '重仪容德行，日后宜婚宜仕' }
};
function pickOne(a) { return a[Math.floor(Math.random() * a.length)]; }
function eraOf(y) {
  const ad = 344 + y;
  let e = ERAS[0];
  ERAS.forEach(function (x) { if (ad >= x[0]) e = x; });
  return [e[1], ad - e[0] + 1];
}
function yearStr(y) {
  const e = eraOf(y);
  return e[0] + (e[1] === 1 ? '元' : (e[1] < 100 ? cn(e[1]) : String(e[1]))) + '年';
}
function relName(v) { return v >= 80 ? '世交' : (v >= 60 ? '通好' : (v >= 40 ? '泛泛' : (v >= 20 ? '嫌隙' : '世仇'))); }
function fillKid(s, k) {
  if (!k.trait) k.trait = pickOne(TRAITS);
  if (!k.way) k.way = k.raise === 'me' ? 'li' : pickOne(['yan', 'kuan', 'fang', 'li']);
  if (k.bond === undefined) k.bond = k.raise === 'me' ? 55 : 30;
  if (!k.life) k.life = [];
  if (!k.gen) k.gen = s.gen || 1;
  if (k.father === undefined) k.father = null;
  if (k.alive === undefined) k.alive = true;
  if (k.pa == null) k.pa = 40 + Math.floor(Math.random() * 11);
  return k;
}
/* ===== 世情：下人、妾室所求与秘密、产业（新局开档与旧档读入都会补齐） ===== */
const DESIRE = {
  chong: { n: '争宠', d: '想要郎君的宠爱；得宠则安，失宠则怨' },
  kid: { n: '护子', d: '只想护住自己的孩子；孩子被夺或受冷落，便会与你拼命' },
  jia: { n: '为娘家谋利', d: '想替娘家多谋些好处；你肯接济，她便念你的好' },
  an: { n: '只求安稳', d: '只想安安稳稳过日子，轻易不与人为敌' },
  wei: { n: '图谋权位', d: '想要更高位份与管家之权；给她体面，她便替你出力' }
};
const SECRETS = {
  qie: ['入府前曾与表兄私定终身，信物至今藏在妆奁夹层', '暗中把月例贴补给娘家赌债缠身的兄长', '曾在旧主家打碎御赐之物，嫁祸给了一个小婢', '常托尼姑往外递信，信中所写无人知晓', '偷偷服着避子汤，不愿此时有孕', '与宋氏院里的管事婆子结了干亲，互通消息'],
  guan: ['在城外私置了一处宅子，钱从何来说不清', '把库里一批旧绢以次充好，差价落入自己囊中', '嗜赌，欠了秦淮赌坊一大笔钱'],
  pei: ['与府里马夫两情相悦，想求女君成全', '本家临行前叮嘱她，凡事要给本家递信'],
  ru: ['自己的孩子寄养在乡下，常偷拿府里的东西接济', '曾受某院妾室的银钱，答应替她留意正寝动静'],
  mei: ['同时收着两家的谢媒钱', '与某世家主母交好，说亲时总偏着那家']
};
const STAFF_ROLE = { guan: '管家', pei: '陪嫁婢', ru: '乳母', mei: '冰人' };
function rndI(a, b) { return a + Math.floor(Math.random() * (b - a + 1)); }
function staffOf(s, id) { return (s.staff || []).find(function (x) { return x.id === id; }); }
function deriveDesire(p) {
  const t = (p.knot || '') + (p.origin || '');
  if (/孩子|嫡子|降生|无所依/.test(t)) return 'kid';
  if (/娘家|阿家远房|本家|旁支|亲眷/.test(t)) return 'jia';
  if (/修道|非其所愿|另有|战兢|淡/.test(t)) return 'an';
  if (/女君之位|自恃|放在眼里/.test(t)) return 'wei';
  return pickOne(['chong', 'chong', 'kid', 'jia', 'an', 'wei']);
}
function ensureWorld(s) {
  if (!s.staff) {
    s.staff = [
      { id: 'guan', name: pickOne(['周福', '钱禄', '孙安', '吴忠', '郑寿']), zhong: rndI(40, 65), hao: rndI(40, 60) },
      { id: 'pei', name: pickOne(['青萝', '碧桃', '秋实', '素云', '采蘩']), zhong: rndI(72, 92), hao: rndI(75, 90) },
      { id: 'ru', name: pickOne(['秦媪', '刘媪', '许媪', '阿陈']), zhong: rndI(45, 70), hao: rndI(45, 65) },
      { id: 'mei', name: pickOne(['张媪', '王冰人', '柳三娘', '何婆']), zhong: rndI(35, 55), hao: rndI(40, 55) }
    ];
    s.staff.forEach(function (x) { x.xing = pickOne(XING_N); x.sec = pickOne(SECRETS[x.id]); });
  }
  (s.people || []).forEach(function (p) { if (!p.yu) p.yu = deriveDesire(p); if (!p.sec) p.sec = pickOne(SECRETS.qie); });
  if (!s.estate) s.estate = { tian: 1, pu: 1, debt: 0, liyue: 'chang' };
  (s.kids || []).forEach(function (k) { if (k.hp == null) k.hp = rndI(60, 90); });
  if (!s.me.xing) s.me.xing = pickOne(XING_N);
  if (s.gong === undefined) s.gong = null;
  return s;
}
function estateText(s) {
  const e = s.estate || {};
  return '田庄' + (e.tian || 0) + '处 · 铺面' + (e.pu || 0) + '间' + (e.debt ? ' · 欠债' + e.debt + '缗' : '') + ' · 月例' + ({ ke: '克扣', chang: '常例', hou: '优厚' }[e.liyue] || '常例');
}
function knowSecret(s, id) { return !!(s.flags && s.flags['sec_' + id]); }

/* ===== 郎君仕途：历史官名 + 简化九品（一品最高、九品最低；超品为帝后，不入仕途）=====
 * 三途各九阶，rank 0 = 九品 … rank 8 = 一品。每岁一判：先验「官职条件」，再算「升迁分」。 */
const PIN_TABLE = {
  1: ['丞相', '太尉', '司徒', '司空', '录尚书事', '大将军'], 2: ['尚书令', '尚书仆射', '中书令', '都督诸军事', '骠骑将军', '车骑将军'],
  3: ['侍中', '尚书', '刺史', '镇军将军', '征虏将军'], 4: ['黄门侍郎', '中书侍郎', '太守', '州长史', '偏将军'],
  5: ['尚书郎', '太子舍人', '郡丞', '县令', '参军'], 6: ['著作郎', '秘书郎', '县丞', '郡主簿', '司马'],
  7: ['县尉', '县主簿', '行参军', '录事参军'], 8: ['书佐', '从事', '府吏', '军府属官'], 9: ['掾', '史', '令史', '普通吏员']
};
const CAR_PATH = {
  wen: { n: '清贵文官', cai: '文才', gong: '政绩', qing: '名士评价', steps: [['令史', '掾'], ['府吏', '从事'], ['行参军', '录事参军'], ['著作郎', '秘书郎'], ['太子舍人', '尚书郎'], ['中书侍郎', '黄门侍郎'], ['侍中', '尚书'], ['尚书仆射', '中书令'], ['录尚书事', '司徒', '司空']] },
  di: { n: '地方行政', cai: '行政', gong: '政绩', qing: '民望', steps: [['县吏', '令史'], ['县主簿', '县尉'], ['县丞'], ['县令'], ['郡主簿', '郡丞'], ['太守'], ['刺史'], ['都督某州诸军事'], ['都督诸军事', '司徒']] },
  wu: { n: '军功武官', cai: '将略', gong: '军功', qing: '军中声望', steps: [['军府小吏'], ['行参军'], ['司马', '参军'], ['偏将军'], ['建武将军', '宁远将军'], ['征虏将军', '镇东将军', '镇西将军'], ['镇军将军', '镇北将军'], ['都督某州诸军事', '卫将军'], ['大将军', '骠骑将军', '车骑将军']] }
};
const CAR_WAI = ['会稽', '吴郡', '宣城', '豫章', '江夏', '寻阳', '广陵', '襄阳'];
const CLAN_MEN = { wang: 90, xie: 84, yu: 80, huan: 55, xi: 64, gu: 70, lu: 70, yu2: 62 };
function carPinOf(rank) { return 9 - rank; }
/** 兼容旧接口：返回 [[官名, 品], …] */
function carLadder(c) { return CAR_PATH[c.path].steps.map(function (st, i) { return [st[0], carPinOf(i)]; }); }
function fHash2(str) { let h = 7; for (let i = 0; i < str.length; i++) h = (h * 31 + str.charCodeAt(i)) >>> 0; return h; }
function ensureCareer(s) {
  if (!s.lord) return;
  const c0 = s.lord.car;
  if (c0 && c0.v === 2) return;
  const h = fHash2(s.lord.name + s.house), men = CLAN_MEN[s.house] || 60;
  let path, rank;
  if (c0) { // 旧档：按旧品折算
    path = c0.path === 'wu' ? 'wu' : (men < 65 ? 'di' : 'wen');
    const oldPin = c0.path === 'wu' ? [7, 6, 5, 4, 4, 3, 2][c0.rank] : [6, 6, 5, 5, 3, 3, 3, 3][c0.rank];
    rank = Math.max(0, 9 - (oldPin || 6));
  } else {
    const off = s.lord.office || '';
    path = /参军|将|军|督/.test(off) || s.house === 'huan' ? 'wu' : (men < 72 ? 'di' : 'wen');
    rank = path === 'wen' ? 3 : 2;
  }
  s.lord.car = Object.assign({ men: men, cai: 40 + h % 35, qing: 45 + (h >> 4) % 20, gong: 10, juan: 40 + (h >> 8) % 15, tan: 0, post: 'jing', wai: '', suiren: null, hurt: 0, cap: 0, out: 0, susp: 0, best: 0, zj: 0, zhan: 0, bing: 55, dang: 0, jian: 0, fail: 0, nm: 0 }, c0 || {}, { v: 2, path: path, rank: rank });
  carSetOffice(s);
}
function carOfficeName(c) { const st = CAR_PATH[c.path].steps[c.rank]; return st[(c.nm || 0) % st.length]; }
/** 外任：地方路线县令以上、武官偏将军至都督，在外；文官遇外放亦在外 */
function carIsWai(c) { return c.path === 'di' ? c.rank >= 3 : (c.path === 'wu' ? (c.rank >= 3 && c.rank <= 7) : c.post === 'wai'); }
function carSetOffice(s) {
  const c = s.lord.car;
  if (c.out > 0) { s.lord.office = '免官家居'; return; }
  const nm = carOfficeName(c);
  if (carIsWai(c)) { if (c.post !== 'wai') { c.post = 'wai'; c.wai = c.wai || pickOne(CAR_WAI); c.suiren = null; } }
  else if (c.post === 'wai' && c.path !== 'wen') { c.post = 'jing'; c.suiren = null; c.wai = ''; }
  s.lord.office = c.post === 'wai' ? (c.path === 'wu' ? nm + '·镇' + c.wai : c.wai + nm) : nm;
}
/** 姻亲之助：本家门第与往来、阿父官职、子女所结之亲；本家为外戚之族另加 */
function carKin(s) {
  const nr = s.clans && s.clans[s.natal] ? s.clans[s.natal].rel : 50;
  const f = (s.origin && s.origin.father) || '';
  const pow = (CLAN_MEN[s.natal] || 60) * 0.5 + (/尚书|常侍|太守|将军/.test(f) ? 20 : 5) + (s.natal === 'yu' ? 15 : 0);
  let v = pow * nr / 100;
  (s.kids || []).forEach(function (k) { if (k.spouse && k.marr !== '怨偶') Object.keys(CLAN_MEN).forEach(function (c) { if (k.spouse.indexOf(CLAN_MIN[c][0] + '氏') >= 0 && s.clans[c]) v += s.clans[c].rel / 25; }); });
  return Math.round(Math.min(100, v));
}
function carLian(c) { return Math.max(0, 80 - c.tan * 15); }
/** 后宅对仕途的影响：返回 [分值, 说明[]] */
function carHome(s) {
  const out = []; let v = 0;
  const live = (s.people || []).filter(function (p) { return p.status !== 'gone'; });
  if (s.me.xian >= 70) { v += 5; out.push('主母贤名高，官眷举荐 +5'); }
  if (live.some(function (p) { return p.yuan >= 80 || p.status === 'yuan'; })) { v -= 5; out.push('后宅争斗外传，清望受损 −5'); }
  if (live.some(function (p) { return /旁支|远房|本家/.test(p.origin || '') && p.rank >= 2; })) { v += 3; out.push('妾室娘家有些门路 +3'); }
  if (s.estate && s.estate.liyue === 'ke' && (s.staff || []).some(function (x) { return x.zhong < 30; })) { v -= 6; out.push('克扣虐仆之名外传，恐遭弹劾 −6'); }
  if (s.clans && s.clans[s.natal] && s.clans[s.natal].rel < 30) { v -= 8; out.push('主母娘家失和，夫君受牵连 −8'); }
  if ((s.kids || []).some(function (k) { return k.di && k.sex === '男' && k.alive !== false && k.father == null; })) { v += 3; out.push('已有嫡子，家门安稳 +3'); }
  return [v, out];
}
/** 官职条件：升至下一阶前须满足 */
function carReq(s) {
  const c = s.lord.car, np = carPinOf(c.rank + 1), kin = carKin(s) + c.jian * 8, R = [];
  R.push(['无重大罪过', c.out === 0 && c.tan < 3]);
  if (c.path === 'wen') {
    if (np <= 4) R.push(['圣眷≥50', c.juan >= 50], ['文才≥60', c.cai >= 60], ['无严重党争', c.dang < 2]);
    if (np <= 2) R.push(['名士评价≥65', c.qing >= 65], ['举荐与姻亲≥40', kin >= 40]);
  } else if (c.path === 'di') {
    if (np <= 4) R.push(['政绩两项以上', c.zj >= 2], ['清廉≥60', carLian(c) >= 60], ['有上官或家族举荐', kin >= 35 || s.flags.jianju === s.year || c.jian > 0]);
    if (np <= 3) R.push(['民望≥55', c.qing >= 55]);
  } else {
    if (np <= 4) R.push(['有军功之役', c.zhan >= 1], ['军功≥60', c.gong >= 60], ['士兵忠诚≥50', c.bing >= 50], ['圣眷≥40', c.juan >= 40]);
    if (np <= 2) R.push(['军功≥80', c.gong >= 80]);
  }
  return R;
}
/** 升迁分 = 门第25% + 才干20% + 政绩/军功25% + 圣眷15% + 举荐姻亲15% − 政治风险 − 贪腐 − 重大失败 ± 后宅 */
function carScore(s) {
  const c = s.lord.car, kin = Math.min(100, carKin(s) + c.jian * 8), home = carHome(s);
  const risk = c.dang * 4 + c.susp;
  return { v: Math.round(c.men * 0.25 + c.cai * 0.2 + Math.min(100, c.gong) * 0.25 + c.juan * 0.15 + kin * 0.15 - risk - c.tan * 8 - c.fail * 10 + home[0] + 12), kin: kin, home: home, risk: risk };
}
function carRankName(s) { const c = s.lord.car; return c.out > 0 ? '免官' : (cn(carPinOf(c.rank)) + '品 · ' + s.lord.office); }
function carPin(s) { const c = s.lord.car; return { all: cn(carPinOf(c.rank)) + '品' }; }

/** 嫡长子：女君所出、年最长的在世男嗣。 */
function diEldest(s) { return s.kids.filter(function (k) { return k.di && k.father == null && k.sex === '男' && k.alive !== false; }).sort(function (a, b) { return b.age - a.age; })[0] || null; }

/* ===== 郎君之爱：郎君分给每个子女的资源与心意，不分嫡庶 ===== */
function paOf(k) { return k.pa == null ? 40 : k.pa; }
function paName(v) { return v >= 80 ? '掌上明珠' : (v >= 60 ? '甚得父心' : (v >= 40 ? '寻常父子' : (v >= 20 ? '父意淡薄' : '形同陌路'))); }

/* ===== 寿数：六十至一百，由天年底数与纪事、女君属性、儿孙状况综合而定 ===== */
function lifeSpan(s) {
  // 天年底数：每局随机定下一次（64–85）并存档，再由一生所为综合增减
  if (s.me.spanBase == null) s.me.spanBase = 64 + Math.floor(Math.random() * 22);
  const base = s.me.spanBase;
  const m = s.me, ks = s.kids.filter(function (k) { return k.alive !== false && k.father == null; });
  const bond = ks.length ? ks.reduce(function (a, k) { return a + (k.bond || 0); }, 0) / ks.length : 40;
  const grand = s.kids.filter(function (k) { return k.alive !== false && k.father != null; }).length;
  const yuan = s.people.reduce(function (a, p) { return p.status === 'gone' ? a : Math.max(a, p.yuan || 0); }, 0);
  const tags = (s.chron || []).reduce(function (a, c) { a[c.tag] = (a[c.tag] || 0) + 1; return a; }, {});
  let v = base + (m.xian - 50) / 8 + (m.wei - 50) / 12 + (bond - 50) / 8 + Math.min(grand, 12) / 2 + (m.zi >= 500 ? 3 : (m.zi < 50 ? -3 : 0));
  v -= Math.max(0, yuan - 60) / 4 + Math.min(tags['丧'] || 0, 8) / 2;
  return Math.max(60, Math.min(100, Math.round(v)));
}
function upgradeSave(s) {
  if (!s || s.v >= 2) return s;
  s.v = 2;
  s.gen = s.gen || 1;
  if (!s.me.age) s.me.age = 23;
  if (s.lord.alive === undefined) s.lord.alive = true;
  if (!s.jia.age) s.jia.age = 52;
  if (s.jia.alive === undefined) s.jia.alive = true;
  const ages = { ying: 20, song: 27, tao: 21, man: 19 };
  s.people.forEach(function (p) { if (!p.age) p.age = ages[p.id] || 22; });
  s.kids.forEach(function (k) { fillKid(s, k); });
  s.clans = s.clans || {};
  Object.keys(CLAN_MIN).forEach(function (c) {
    if (c !== s.house && !s.clans[c]) s.clans[c] = { rel: c === s.natal ? 72 : (c === s.jia.clan ? 60 : 40 + Math.floor(Math.random() * 15)) };
  });
  if (!s.chron) s.chron = [{ t: yearStr(s.year), age: s.me.age, x: (s.year > 2 ? '嫁入' + CLAN_MIN[s.house][1] + CLAN_MIN[s.house][0] + '氏已' + cn(s.year - 2) + '载，主中馈。' : '新妇入' + CLAN_MIN[s.house][1] + CLAN_MIN[s.house][0] + '氏，始主中馈。') + '家族纪事自此落笔。', tag: '入府' }];
  if (!s.asks) s.asks = [];
  if (!s.favor) s.favor = {};
  routeUpgrade(s);
  return s;
}
function chronAdd(s, x, tag) {
  if (!s.chron) s.chron = [];
  s.chron.unshift({ t: yearStr(s.year), age: s.me.age, x: x, tag: tag || '' });
  if (s.chron.length > 400) s.chron.length = 400;
}
function dateStr(s) { return yearStr(s.year) + cn(s.month) + '月' + XUN[s.xun]; }
function meName(s) { return s.meName || (CLAN_MIN[s.natal][0] + '氏'); }
function P(s, id) { return s.people.find(function (p) { return p.id === id; }); }
function K(s, id) { return s.kids.find(function (k) { return k.id === id; }); }
function metaOf(id) { return EVENT_META.find(function (e) { return e.id === id; }); }
function evOk(s, e) {
  if (e.route && e.route !== (s.route || 'didi')) return false;
  if (e.needP && !e.needP.every(function (id) { const p = P(s, id); return p && p.status !== 'gone'; })) return false;
  if (e.need && !e.need.every(function (id) { return K(s, id); })) return false;
  return true;
}
function eventQueue(s) {
  const ord = s.origin && s.origin.order;
  if (!ord) return EVENT_META.filter(function (e) { return !e.repeat; });
  return ord.map(metaOf).filter(Boolean).concat(EVENT_META.filter(function (e) { return !e.repeat && ord.indexOf(e.id) < 0; }));
}
function hasPendingEvent(s) { return eventQueue(s).some(function (e) { return !s.done[e.id] && evOk(s, e); }); }
function pickEvent(s) {
  if (s.pending) return s.pending;
  const q = eventQueue(s);
  for (let i = 0; i < q.length; i++) {
    const e = q[i];
    if (!s.done[e.id] && s.turn >= ((s.origin && s.origin.mins && s.origin.mins[e.id]) || e.min) && evOk(s, e)) return e.id;
  }
  return randEvent(s);
}
/* ===== 随机宅事：概率触发引擎 =====
 * 每桩事件 = 触发条件 ok + 基础概率 base + 修正项 mods + 冷却 cd（单位：旬，一月三旬）。
 * 最终概率 = (基础概率 + Σ人物关系/当下环境/历史修正) × 随机系数(0.85~1.15)，夹在 0~95%。
 * 月终逐桩独立掷骰；同月若有多桩命中，取等级最重者（大事 > 日常 > 小事），同级随机。
 * 代码只判定「发不发生、是谁、概率几何」，写入 flags.evCtx.roll；AI 只能据此演绎，不得自造怀孕、升官、死亡等事实。 */
const EV_TIER = { big: { n: '大事', r: 3 }, mid: { n: '日常', r: 2 }, low: { n: '小事', r: 1 } };
function evLast(s, cat) { const l = (s.evLog || []).find(function (x) { return x.cat === cat; }); return l ? s.turn - l.turn : 999; }
function concsOf(s) { return s.people.filter(function (p) { return p.status !== 'gone' && p.rank >= 1; }); }
function yunPick(s) { return concsOf(s).filter(function (p) { return !p.preg && (p.age || 22) <= 42 && p.status !== 'yuan' && (p.chong || 0) >= 50; }).sort(function (a, b) { return b.chong - a.chong; })[0]; }
function diSick(s) { return s.kids.filter(function (k) { return k.di && k.alive !== false && !k.away && k.father == null && k.age < 12; }).sort(function (a, b) { return (a.hp || 70) - (b.hp || 70); })[0]; }
function chongGap(qs) { if (qs.length < 2) return 0; const c = qs.map(function (p) { return p.chong || 0; }); return Math.max.apply(null, c) - Math.min.apply(null, c); }
const EV_RULES = [
  { id: 'na_qie', cat: 'na', tier: 'big', fam: true, base: 5, cd: 36, // 家中大事：一年至多一次
    ok: function (s) { return s.lord.alive !== false && !s.flags.yishuang && s.lord.age < 52 && concsOf(s).length < 6; },
    mods: function (s) {
      const sons = s.kids.some(function (k) { return k.sex === '男' && k.alive !== false && k.father == null; });
      const nq = lordTrait(s).nq || 0;
      return [
        [!sons, 8, '膝下无嫡庶男嗣'],
        [s.flags.naHint && s.turn - s.flags.naHint < 9, 15, '近来已露纳妾之意'],
        [s.me.chong < 40, 5, '女君失宠'],
        [nq !== 0, nq * 3, '郎君性情'],
        [s.lord.car && s.lord.car.rank >= 5, 4, '郎君位高，同僚赠美']
      ];
    } },
  { id: 'qie_zheng', cat: 'zheng', tier: 'mid', base: 20, cd: 3, // 同类争宠：30 日内不重复
    ok: function (s) { const qs = concsOf(s); return s.lord.alive !== false && qs.length >= 2 && chongGap(qs) > 20; },
    mods: function (s) {
      const qs = concsOf(s);
      return [
        [chongGap(qs) > 35, 15, '郎君宠爱悬殊'],
        [qs.some(function (p) { return (p.ye || 0) >= 60; }), 20, '有妾室野心勃勃'],
        [s.me.wei < 40, 10, '主母威望不足'],
        [qs.some(function (p) { return p.preg; }), 8, '有妾室怀妊，恃孕生骄'],
        [qs.some(function (p) { return (p.yuan || 0) >= 60; }), 6, '院中积怨深'],
        [lordTrait(s).n === '多疑', 5, '郎君多疑，易被挑拨'],
        [evLast(s, 'zheng') > 9, 5, '近来未有类似风波'],
        [s.me.wei >= 70, -10, '主母威严，后宅秩序井然']
      ];
    } },
  { id: 'qie_yun', cat: 'yun', tier: 'big', base: 4, cd: 30, // 妾室有孕：至少间隔十月
    ok: function (s) { return s.lord.alive !== false && s.lord.age < 66 && !!yunPick(s); },
    mods: function (s) { const p = yunPick(s); return [[p.chong >= 70, 5, '专房之宠'], [!s.kids.some(function (k) { return k.sex === '男' && k.alive !== false && k.father == null; }), 3, '府中盼子'], [(p.yuan || 0) >= 60, -2, '心中郁结']]; },
    on: function (s, ctx) { const p = P(s, ctx.a); if (p) p.preg = 1; } },
  { id: 'di_bing', cat: 'bing', tier: 'big', base: 3, cd: 24,
    ok: function (s) { return !!diSick(s); },
    mods: function (s) { const k = diSick(s); return [[(k.hp || 70) < 60, 5, '素来体弱'], [k.age < 5, 3, '年幼'], [s.month <= 2 || s.month === 12, 2, '时值寒冬']]; },
    on: function (s, ctx) { const k = K(s, ctx.kid); if (k) k.hp = Math.max(5, (k.hp || 70) - 25); } },
  { id: 'jia_bing', cat: 'jbing', tier: 'big', fam: true, base: 2, cd: 36,
    ok: function (s) { return s.jia.alive !== false && (s.jia.age || 52) >= 55; },
    mods: function (s) { const a = s.jia.age || 52; return [[a >= 62, 4, '年过花甲'], [a >= 70, 6, '年逾古稀']]; } },
  { id: 'fen_jia', cat: 'fen', tier: 'big', fam: true, base: 2, cd: 72,
    ok: function (s) { return s.lord.alive !== false && !!s.estate; },
    mods: function (s) { return [[s.jia.alive === false, 6, '阿家已逝，无人镇得住族人'], [(s.estate.debt || 0) > 0, 4, '公中负债'], [s.me.wei < 40, 3, '主母压不住场面']]; } },
  { id: 'qin_zui', cat: 'zui', tier: 'big', fam: true, base: 2, cd: 72,
    ok: function (s) { return !!(s.clans && s.clans[s.natal]); },
    mods: function (s) { const c = s.lord.car; return [[!!(c && c.out), 4, '郎君失势，政敌趁势株连'], [!!(c && c.tan), 3, '朝中正查贪墨'], [s.clans[s.natal].rel < 40, 2, '本家疏远，消息不通']]; } },
  { id: 'nu_dao', cat: 'dao', tier: 'mid', base: 8, cd: 9, // 下人偷盗：三月内不重复
    ok: function (s) { return true; },
    mods: function (s) { return [[s.me.wei < 40, 8, '主母威望不足，下人懈怠'], [s.estate && s.estate.liyue === 'ke', 10, '克扣月例，下人生怨'], [s.me.wei >= 70, -5, '家规森严']]; } },
  { id: 'guan_tan', cat: 'tan', tier: 'mid', base: 5, cd: 12,
    ok: function (s) { return !!staffOf(s, 'guan'); },
    mods: function (s) { const g = staffOf(s, 'guan'); return [[g.zhong < 40, 15, '管家忠心动摇'], [g.zhong >= 70, -4, '管家忠谨'], [s.me.wei < 40, 5, '主母难以服众']]; } },
  { id: 'lord_zui', cat: 'leng', tier: 'mid', base: 12, cd: 6,
    ok: function (s) { return s.lord.alive !== false; },
    mods: function (s) { return [[s.me.chong < 40, 10, '夫妻渐生冷落'], [s.lord.car && s.lord.car.out, 10, '郎君仕途失意'], [evLast(s, 'leng') > 18, 4, '许久未曾醉归']]; } },
  { id: 'clan_yan', cat: 'yan', tier: 'mid', base: 15, cd: 6,
    ok: function (s) { return Object.keys(s.clans || {}).length > 0; },
    mods: function (s) { return [[s.lord.car && s.lord.car.rank >= 3, 8, '郎君官位渐显'], [s.me.xian >= 60, 5, '女君贤名在外']]; } },
  { id: 'clan_xi', cat: 'xi', tier: 'mid', base: 6, cd: 9, // 触发后三月内不重复
    ok: function (s) { return Object.keys(s.clans || {}).some(function (c) { return s.clans[c].rel < 35; }); },
    mods: function (s) { const n = Object.keys(s.clans).filter(function (c) { return s.clans[c].rel < 35; }).length; return [[true, n * 6, '交恶世家' + n + '家'], [s.me.wei < 35, 6, '门庭威势不振']]; } },
  { id: 'jia_wen', cat: 'an', tier: 'low', base: 30, cd: 3,
    ok: function (s) { return s.jia.alive !== false; },
    mods: function (s) { return [[s.me.jia < 40, 15, '阿家心存不满'], [s.me.jia >= 75, -10, '婆媳相得']]; } },
  { id: 'chen_xing', cat: 'an2', tier: 'low', base: 25, cd: 3,
    ok: function (s) { return evOk(s, metaOf('chen_xing')); },
    mods: function (s) { return [[s.me.wei < 40, 10, '晨省规矩松弛']]; } }
];
/** 计算一桩事件的概率明细（不掷骰、不改存档） */
function evOdds(s, r, rnd) {
  const fs = r.mods(s).filter(function (m) { return m[0] && m[1]; }).map(function (m) { return { d: m[1], n: m[2] }; });
  const sum = fs.reduce(function (t, f) { return t + f.d; }, r.base);
  const k = rnd == null ? 1 : rnd;
  return { id: r.id, cat: r.cat, tier: r.tier, base: r.base, fs: fs, k: k, p: Math.max(0, Math.min(95, Math.round(sum * k))) };
}
function evCandidates(s) {
  const cd = (s.flags && s.flags.evCd) || {};
  return EV_RULES.filter(function (r) {
    if (s.turn - (cd[r.cat] == null ? -999 : cd[r.cat]) < r.cd) return false;
    if (r.fam && s.turn - (cd.fam == null ? -999 : cd.fam) < 36) return false; // 家族大事：一年至多一次
    try { return r.ok(s); } catch (e) { return false; }
  });
}
/** 月终掷骰：命中则记冷却、写日志与当场人物；未命中返回 null */
function rollRandEvent(s) {
  if (!s.flags) s.flags = {};
  const hits = [];
  evCandidates(s).forEach(function (r) {
    const o = evOdds(s, r, 0.85 + Math.random() * 0.3);
    o.roll = Math.floor(Math.random() * 100);
    if (o.roll < o.p) hits.push(o);
  });
  if (!hits.length) return null;
  const top = Math.max.apply(null, hits.map(function (h) { return EV_TIER[h.tier].r; }));
  const tier = hits.filter(function (h) { return EV_TIER[h.tier].r === top; });
  const o = tier[Math.floor(Math.random() * tier.length)];
  (s.flags.evCd || (s.flags.evCd = {}))[o.cat] = s.turn;
  if (EV_RULES.some(function (r) { return r.id === o.id && r.fam; })) s.flags.evCd.fam = s.turn;
  if (!s.evLog) s.evLog = [];
  s.evLog.unshift({ turn: s.turn, t: dateStr(s), id: o.id, cat: o.cat, p: o.p });
  if (s.evLog.length > 40) s.evLog.length = 40;
  s.flags.evCtx = evCast(s, o.id);
  const rule = EV_RULES.find(function (r) { return r.id === o.id; });
  if (rule && rule.on) rule.on(s, s.flags.evCtx); // 先由代码定下事实（如有娠），剧情再据此展开
  s.flags.evCtx.roll = { id: o.id, tier: EV_TIER[o.tier].n, p: o.p, why: o.fs.map(function (f) { return f.n + (f.d > 0 ? '+' : '') + f.d + '%'; }) };
  return o.id;
}
/** 只作卜兆：取当下最可能发生的一桩，不掷骰、不记冷却 */
function randEvent(s) {
  const os = evCandidates(s).map(function (r) { return evOdds(s, r); }).sort(function (a, b) { return b.p - a.p; });
  return os.length ? os[0].id : 'jia_wen';
}
/* ===== 世家谱联动：宅事落到 S.gentry 里的真人身上，好感 = 两家交情 + 个人偏差 fo（±25） ===== */
function gClan(s, c) { return s.gentry && s.gentry.clans && s.gentry.clans[c]; }
function gAge(s, p) { return s.year - p.by; }
function gPick(s, c, f) { const cl = gClan(s, c); const ps = cl ? cl.people.filter(function (p) { return p.alive && f(p); }) : []; return ps.length ? ps.sort(function (a, b) { return (b.sheng || 0) - (a.sheng || 0); })[0] : null; }
/** 改其人好感偏差，记入其人往来记事与该家近年家事 */
function gTouch(s, c, pid, d, x) {
  const cl = gClan(s, c), p = cl && cl.people.find(function (q) { return q.id === pid; });
  if (!p) return null;
  p.fo = Math.max(-25, Math.min(25, Math.round((p.fo || 0) + d)));
  (p.mem || (p.mem = [])).unshift({ y: s.year, m: s.month, x: x, d: d });
  if (p.mem.length > 6) p.mem.length = 6;
  cl.news.unshift({ y: s.year, x: x }); if (cl.news.length > 14) cl.news.length = 14;
  return p;
}
/** 抽定当场人物：争宠取宠爱最悬殊的两人，世家取相应往来 */
function evCast(s, id) {
  const qs = concsOf(s), cs = Object.keys(s.clans || {});
  const low = cs.filter(function (c) { return s.clans[c].rel < 35; });
  const ctx = {};
  if (id === 'clan_yan') ctx.clan = cs[Math.floor(Math.random() * cs.length)];
  if (id === 'clan_xi') ctx.clan = low[Math.floor(Math.random() * low.length)];
  if (id === 'qie_zheng') { const a = qs.slice().sort(function (x, y) { return (y.chong || 0) - (x.chong || 0); }); ctx.a = a[0].id; ctx.b = a[a.length - 1].id; }
  if (id === 'qin_zui') ctx.clan = s.natal;
  if (ctx.clan) {
    const g = id === 'clan_yan' ? gPick(s, ctx.clan, function (p) { return p.sex === '女' && (p.role === 'wife' || p.role === 'elder'); })
      : id === 'qin_zui' ? (gPick(s, ctx.clan, function (p) { return p.sex === '男' && p.role !== 'lord' && gAge(s, p) >= 20; }) || gPick(s, ctx.clan, function (p) { return p.role === 'lord'; }))
      : gPick(s, ctx.clan, function (p) { return p.role === 'lord'; });
    if (g) { ctx.gp = g.id; ctx.gn = g.name; }
  }
  if (id === 'qie_yun') ctx.a = yunPick(s).id;
  if (id === 'di_bing') ctx.kid = diSick(s).id;
  if (id === 'na_qie') {
    const used = s.people.map(function (p) { return p.call; });
    const ns = ['碧玉', '绿珠', '团扇', '莫愁', '采薇', '阿纤', '翠娥', '明月', '素素', '小怜'].filter(function (n) { return used.indexOf(n) < 0; });
    ctx.name = ns.length ? ns[Math.floor(Math.random() * ns.length)] : '新人';
    ctx.origin = ['建康市井良家', '吴郡乐户', '会稽庄户之女', '北来流民之女', '同僚所赠歌伎'][Math.floor(Math.random() * 5)];
  }
  return ctx;
}
function heirScore(s, k) {
  const base = (k.jing + k.tan + k.shu + k.yi) / 4;
  let back = k.di ? s.me.wei : (k.mother === 'me' ? s.me.wei : (P(s, k.mother) ? P(s, k.mother).chong : 20));
  if (!k.di && k.raise === 'me') back = (back + s.me.wei) / 2;
  return Math.round(base * 0.5 + back * 0.25 + paOf(k) * 0.15 + (k.di ? 12 : 0) + Math.min(k.age, 10) + (k.stance === 'hu' ? 6 : (k.stance === 'ya' ? -12 : 0)));
}
function rankCheck(s) {
  const out = [];
  s.people.forEach(function (p) {
    if (p.status === 'gone') return;
    if (p.chong >= 85 && p.rank <= 2) {
      p.rank++; p.chong -= 10;
      out.push(p.call + ' 宠眷日盛，郎君请于女君，升为' + RANKS[p.rank]);
    } else if (p.chong <= 12 && p.rank >= 2 && p.rank < 4) {
      p.rank--;
      out.push(p.call + ' 久不当夕，退为' + RANKS[p.rank]);
    }
    if (p.yuan >= 85 && p.status !== 'yuan') {
      p.status = 'yuan';
      out.push(p.call + ' 积怨已深，心结转为「怨」，恐生事端');
    } else if (p.yuan < 60 && p.status === 'yuan') {
      p.status = 'ok';
      out.push(p.call + ' 心结稍解，怨气渐平');
    }
  });
  if (s.me.wei < 20 && !s.flags.lostKey) {
    s.flags.lostKey = true;
    out.push('女君威望不振，阿家收回库房钥匙，暂令宋氏协理中馈');
  } else if (s.me.wei >= 40 && s.flags.lostKey) {
    s.flags.lostKey = false;
    out.push('阿家将库房钥匙交还女君');
  }
  return out;
}
function addLog(s, x) {
  if (!s.log) s.log = [];
  s.log.unshift({ t: dateStr(s), x: x });
  if (s.log.length > 30) s.log.length = 30;
}
// 顶栏由 React 公共组件 GameHeader 渲染；页面仍按原逻辑调用 renderTop(S)，
// 这里把当前内存中的存档快照交给 React，使顶栏与时辰栏与页面即时一致。
function renderTop(s) { if (window.__wuyi) window.__wuyi.live(s); }

/* 旧存档（无线路）补记为「高门嫡女」线，阶段目标自当前旬起算 */
function routeUpgrade(s) {
  ensureTraits(s);
  if (!s.route) s.route = 'didi';
  if (s.me.ren === undefined) s.me.ren = 50;
  if (!s.camp) s.camp = { start: s.turn || 1, phase: 0, results: [], ending: null, seen: -1 };
  if (!s.origin) s.origin = { v: ROUTE_VER, legacy: true, route: s.route, note: '旧存档补记，人物与事件沿用原卷' };
  return s;
}
