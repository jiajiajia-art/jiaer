const S = loadSave();
if (!S.clans) S.clans = {};
if (!Array.isArray(S.kids)) S.kids = [];
if (!Array.isArray(S.people)) S.people = [];
if (!Array.isArray(S.asks)) S.asks = [];
if (!S.jia) S.jia = {};
Object.keys(CLAN_MIN).forEach(function (c) {
  if (c !== S.house && !S.clans[c]) S.clans[c] = { rel: c === S.natal ? 72 : 45 };
});

/* ===== 世家谱：随存档生成、逐年推演（S.gentry，与世家页一致） ===== */
const LESSER_G = { ji: ['纪', '丹阳'], shen: ['沈', '吴兴'] };
const ALLC = Object.assign({}, CLAN_MIN, LESSER_G);
const GRADE = { wang: 5, xie: 5, yu: 4, huan: 4, xi: 4, gu: 4, lu: 4, yu2: 3, ji: 2, shen: 2 };
const QIAO = ['wang', 'xie', 'yu', 'huan', 'xi'];
const G_TR = XING_N;
const OFF_HI = ['侍中', '散骑常侍', '黄门侍郎', '中书侍郎', '尚书左丞', '会稽内史', '吴兴太守', '司徒左长史', '秘书监', '光禄大夫', '征西司马', '扬州别驾'];
const OFF_LO = ['县令', '郡功曹', '州主簿', '参军事', '郡丞', '县长'];
const MN1 = ['恬', '邈', '珣', '珉', '琰', '冲', '邵', '肃', '靖', '愔', '谟', '允', '怿', '济', '述', '劭', '瑾', '彪', '淳', '逸', '质', '穆', '璩', '暠', '楷', '融', '颐', '嵩', '峻', '朗'];
const MN2 = ['凝之', '操之', '颐之', '茂之', '裕之', '静之', '敬之', '和之', '宣之', '韶之', '敷之', '泰之'];
const FN = ['令姜', '道茂', '孟姜', '韶容', '令娴', '季芸', '淑媛', '惠风', '妙音', '明月', '元姬', '道粲', '令晖', '婉华', '静姝', '蕙则', '季兰', '慧容', '道韶', '令仪'];
const QN = ['碧桃', '玉华', '青雀', '素娥', '采薇', '兰芷', '红绡', '若兰', '翠微', '宛容', '莲生', '春草', '绿萼', '秋芙'];
const QSUR = ['宋', '张', '孙', '朱', '刘', '周', '徐', '陈', '戴'];
const ZI = ['道和', '元晖', '叔平', '仲业', '季远', '思远', '孝先', '公叔', '宣明', '伯舒', '德昭', '茂远'];

function ri(a, b) { return a + Math.floor(Math.random() * (b - a + 1)); }
function gLabel(c) { return ALLC[c] ? ALLC[c][1] + ALLC[c][0] + '氏' : '寒门'; }
function kindOf(c) { return QIAO.indexOf(c) >= 0 ? '侨姓' : (CLAN_MIN[c] ? '吴姓' : '次等士族'); }
function relOf(c) {
  if (S.clans[c] && typeof S.clans[c].rel === 'number') return S.clans[c].rel;
  return (S.gentry && S.gentry.rel && typeof S.gentry.rel[c] === 'number') ? S.gentry.rel[c] : 50;
}
function gradeWord(c) {
  const d = (GRADE[S.house] || 4) - (GRADE[c] || 3);
  return d > 1 ? '门第远逊本家' : (d > 0 ? '门第稍逊本家' : (d < 0 ? '门第高于本家' : '门当户对'));
}
function uniq(arr, f) {
  let n = f();
  for (let i = 0; i < 30 && arr.some(function (p) { return p.name === n; }); i++) n = f();
  return n;
}
function ageOf(p, y) { return (y === undefined ? S.year : y) - p.by; }
function mk(c, o) {
  const G = S.gentry;
  return Object.assign({ id: c + '_' + (G.seq++), sex: '男', role: 'kid', by: S.year - 20, rong: ri(30, 80), zhi: ri(30, 80), yi: ri(30, 80), sheng: ri(20, 60), jian: ri(55, 92), fo: ri(-15, 15), trait: pickOne(G_TR), alive: true }, o);
}
function setWed(p, c) {
  const oc = pickOne(Object.keys(ALLC).filter(function (x) { return x !== c && x !== S.house; }));
  p.wedC = oc;
  p.wed = (p.sex === '男' ? '娶' : '适') + gLabel(oc);
}
function mkKid(c, arr, father, mother, age, nowY) {
  const sex = Math.random() < 0.5 ? '男' : '女';
  const f = Math.min(1, 0.35 + age / 27);
  const k = mk(c, {
    role: 'kid', sex: sex, by: nowY - age, father: father.id, mother: mother.id, di: mother.role === 'wife',
    zhi: clamp(ri(35, 98) * f), yi: clamp(ri(35, 98) * f), rong: clamp(ri(35, 95) * (age < 14 ? 0.7 + age / 45 : 1)),
    sheng: age < 12 ? ri(0, 10) : ri(5, 45), jian: ri(50, 94)
  });
  k.name = uniq(arr, function () { return ALLC[c][0] + (sex === '男' ? (Math.random() < 0.35 ? pickOne(MN2) : pickOne(MN1)) : pickOne(FN)); });
  if (age >= (sex === '男' ? 20 : 17) && Math.random() < 0.5) setWed(k, c);
  return k;
}
function mkWife(c, arr, husband, nowY) {
  const wc = pickOne(Object.keys(ALLC).filter(function (x) { return x !== c && x !== S.house; }));
  const wa = Math.max(16, ageOf(husband, nowY) - ri(1, 7));
  const w = mk(c, { role: 'wife', sex: '女', by: nowY - wa, from: wc, sheng: ri(30, 70), rong: ri(45, 92) });
  w.name = uniq(arr, function () { return ALLC[wc][0] + pickOne(FN); });
  return w;
}
function genClan(c) {
  const sur = ALLC[c][0], gr = GRADE[c] || 3, arr = [];
  const la = ri(30, 56);
  const lord = mk(c, { role: 'lord', sex: '男', by: S.year - la, sheng: clamp(ri(40, 72) + gr * 4), office: gr >= 3 ? pickOne(OFF_HI) : pickOne(OFF_LO), zi: pickOne(ZI) });
  lord.name = uniq(arr, function () { return sur + (Math.random() < 0.35 ? pickOne(MN2) : pickOne(MN1)); });
  arr.push(lord);
  const wife = mkWife(c, arr, lord, S.year);
  arr.push(wife);
  const wa = ageOf(wife);
  const nq = gr >= 4 ? ri(0, 3) : ri(0, 2);
  const moms = [wife];
  for (let i = 0; i < nq; i++) {
    const rk = (i === 0 && Math.random() < 0.4) ? '媵' : pickOne(['良妾', '侍妾', '侍妾']);
    const qa = rk === '媵' ? Math.max(16, wa - ri(0, 4)) : ri(17, Math.max(18, la - 3));
    const q = mk(c, { role: 'qie', rank: rk, sex: '女', by: S.year - qa, rong: ri(55, 96), sheng: ri(5, 30), yi: ri(40, 95) });
    q.name = uniq(arr, function () { return rk === '媵' ? ALLC[wife.from][0] + pickOne(FN) : pickOne(QSUR) + pickOne(QN); });
    q.origin = rk === '媵' ? gLabel(wife.from) + '之女，随正妻陪嫁为媵' : (rk === '良妾' ? '良家之女，以礼纳为良妾' : pickOne(['秦淮歌者出身，以色艺得幸', '府中家生婢，承恩得为侍妾', '乐籍出身，赎身入府']));
    arr.push(q);
    moms.push(q);
  }
  moms.forEach(function (m) {
    const maxA = Math.min(ageOf(m) - 16, la - 18);
    if (maxA < 0) return;
    const n = m.role === 'wife' ? ri(1, 4) : ri(0, 2);
    for (let i = 0; i < n; i++) arr.push(mkKid(c, arr, lord, m, ri(0, maxA), S.year));
  });
  return arr;
}
function curLord(cl) { return cl.people.find(function (p) { return p.alive && p.role === 'lord'; }); }
function gNews(cl, y, x) { cl.news.unshift({ y: y, x: x }); if (cl.news.length > 14) cl.news.length = 14; }
function succeed(c, cl, old, yy) {
  const heirs = cl.people.filter(function (p) { return p.alive && p.role === 'kid' && p.sex === '男' && p.father === old.id && ageOf(p, yy) >= 14; })
    .sort(function (a, b) { return (b.di ? 1 : 0) - (a.di ? 1 : 0) || ageOf(b, yy) - ageOf(a, yy); });
  let h = heirs[0];
  if (!h) h = cl.people.filter(function (p) { return p.alive && p.role === 'kid' && p.sex === '男' && ageOf(p, yy) >= 16; }).sort(function (a, b) { return ageOf(b, yy) - ageOf(a, yy); })[0];
  cl.people.forEach(function (p) {
    if (!p.alive) return;
    if (p.role === 'wife') p.role = 'elder';
    else if (p.role === 'qie') p.role = 'oldqie';
  });
  if (h) {
    h.role = 'lord';
    h.office = (GRADE[c] || 3) >= 3 ? pickOne(OFF_HI) : pickOne(OFF_LO);
    h.zi = h.zi || pickOne(ZI);
    h.sheng = clamp(h.sheng + 12);
    gNews(cl, yy, h.name + '袭为家主。');
  } else {
    h = mk(c, { role: 'lord', sex: '男', by: yy - ri(20, 34), sheng: ri(40, 65), office: pickOne(OFF_LO), zi: pickOne(ZI), adopt: true });
    h.name = uniq(cl.people, function () { return ALLC[c][0] + pickOne(MN1); });
    cl.people.push(h);
    gNews(cl, yy, '族中无嗣可承，以从子' + h.name + '入继，主持门户〔考〕。');
  }
  if (h.wed || ageOf(h, yy) >= 20) {
    const w = mkWife(c, cl.people, h, yy);
    if (h.wedC) { w.from = h.wedC; w.name = uniq(cl.people, function () { return ALLC[h.wedC][0] + pickOne(FN); }); }
    cl.people.push(w);
    if (!h.wed) { h.wed = '娶' + gLabel(w.from); h.wedC = w.from; }
  }
}
function yearTick(c, cl, yy) {
  const L0 = curLord(cl);
  cl.people.forEach(function (p) {
    if (!p.alive) return;
    const a = ageOf(p, yy);
    if (a < 18) {
      p.zhi = clamp(p.zhi + ri(1, 4));
      p.yi = clamp(p.yi + ri(1, 4));
      if (a < 16) p.rong = clamp(p.rong + ri(0, 3));
      p.jian = clamp(p.jian + ri(-1, 3));
    } else {
      if (a >= 35) p.rong = clamp(p.rong - ri(0, 2));
      p.jian = clamp(p.jian + (a >= 45 ? -ri(0, 4) : ri(-2, 2)));
      if (p.role === 'lord') p.sheng = clamp(p.sheng + ri(0, 2));
      else if (p.sex === '男') p.sheng = clamp(p.sheng + ri(-1, 2));
    }
    p.fo = Math.max(-25, Math.min(25, (p.fo || 0) + ri(-2, 2)));
    if (Math.random() < 0.05) {
      p.jian = clamp(p.jian - ri(8, 18));
      if (p.role === 'lord' || p.role === 'wife') gNews(cl, yy, p.name + '染疾，卧病经时。');
    }
    let dp = a >= 50 ? (a - 45) * 0.008 : 0.002;
    if (a < 5) dp += 0.03;
    if (p.jian < 25) dp += 0.12;
    if (p.jian <= 3) dp = 1;
    if (Math.random() < dp) {
      p.alive = false;
      p.dy = yy;
      gNews(cl, yy, p.name + '卒，年' + cn(Math.min(a, 99)) + '。');
    }
  });
  if (L0 && !L0.alive) succeed(c, cl, L0, yy);
  const L = curLord(cl);
  if (L && ageOf(L, yy) < 55 && !cl.people.some(function (p) { return p.alive && p.role === 'wife'; }) && ageOf(L, yy) >= 18 && Math.random() < 0.35) {
    const w = mkWife(c, cl.people, L, yy);
    cl.people.push(w);
    gNews(cl, yy, L.name + '续娶' + gLabel(w.from) + '之女' + w.name + '。');
  }
  if (L && ageOf(L, yy) < 60) {
    const liveKids = cl.people.filter(function (p) { return p.alive && p.role === 'kid' && p.father === L.id; }).length;
    cl.people.filter(function (p) { return p.alive && (p.role === 'wife' || p.role === 'qie') && ageOf(p, yy) >= 16 && ageOf(p, yy) <= 40; }).forEach(function (m) {
      if (liveKids >= 9) return;
      if (Math.random() < (m.role === 'wife' ? 0.2 : 0.14)) {
        const k = mkKid(c, cl.people, L, m, 0, yy);
        k.by = yy;
        cl.people.push(k);
        gNews(cl, yy, m.name + '生' + (k.sex === '男' ? '一子' : '一女') + '，名' + k.name + '。');
      }
    });
  }
  cl.people.forEach(function (p) {
    if (!p.alive || p.role !== 'kid' || p.wed) return;
    if (ageOf(p, yy) >= (p.sex === '男' ? 20 : 17) && Math.random() < 0.22) {
      setWed(p, c);
      gNews(cl, yy, p.name + p.wed + '。');
    }
  });
  cl.people = cl.people.filter(function (p) { return p.alive || yy - p.dy <= 6; });
}
function syncGentry() {
  if (!S.gentry || typeof S.gentry !== 'object') S.gentry = { y: S.year, seq: 1, rel: {}, clans: {} };
  const G = S.gentry;
  if (!G.rel) G.rel = {};
  if (!G.clans) G.clans = {};
  if (typeof G.seq !== 'number') G.seq = 1;
  if (typeof G.y !== 'number') G.y = S.year;
  Object.keys(LESSER_G).forEach(function (c) { if (typeof G.rel[c] !== 'number') G.rel[c] = ri(45, 58); });
  Object.keys(ALLC).forEach(function (c) {
    if (c === S.house || G.clans[c]) return;
    G.clans[c] = { people: genClan(c), news: [] };
  });
  const n = Math.min(60, S.year - G.y);
  for (let i = 1; i <= n; i++) {
    Object.keys(G.clans).forEach(function (c) { if (c !== S.house) yearTick(c, G.clans[c], G.y + i); });
  }
  if (S.year > G.y) G.y = S.year;
  // 交情变化记录：每次翻阅谱牒时，若交情有变则记一笔（旧存档自此开始记）
  if (!G.relHist || typeof G.relHist !== 'object') G.relHist = {};
  Object.keys(G.clans).forEach(function (c) {
    if (c === S.house) return;
    const h = Array.isArray(G.relHist[c]) ? G.relHist[c] : (G.relHist[c] = []);
    const v = relOf(c);
    if (!h.length || h[0].v !== v) h.unshift({ y: S.year, m: S.month, v: v });
    if (h.length > 12) h.length = 12;
  });
  saveGame(S);
}
syncGentry();

/* ===== 诸姓简介与东晋史事（存疑者标〔考〕） ===== */
const INFO = {
  wang: {
    seat: '琅琊临沂 · 侨居建康乌衣巷，族人多卜居会稽',
    intro: '侨姓第一流高门。永嘉之乱，族人随琅琊王司马睿过江，王导居中辅政、王敦握兵上游，时谚“王与马，共天下”。门风尚清谈、工书法，子弟多居显要。',
    hist: [['建武、太兴间（317—318）', '王导劝进元帝即位，草创江左朝廷，抚纳吴姓士族。'], ['永昌元年（322）', '王敦自武昌举兵东下，后再谋逆病卒；王导率宗族诣阙待罪，门户未坠。'], ['咸康五年（339）', '王导薨，谥文献；其后王氏不复独擅朝政。'], ['永和年间', '王羲之为右军将军、会稽内史，书名冠绝当世；永和九年兰亭修禊。']],
    note: '王氏子弟多以“之”字为名，世奉天师道〔考〕。'
  },
  xie: {
    seat: '陈郡阳夏 · 侨居乌衣巷，别业在会稽东山',
    intro: '侨姓高门。东晋初谢鲲以名士著称，谢尚出镇豫州，门第渐隆；至谢安而与王氏并称“王谢”。',
    hist: [['东晋初', '谢鲲为王敦长史，任达不拘，为“江左八达”之一。'], ['永和年间', '谢尚为豫州刺史、镇西将军，谢氏始握方镇之重。'], ['升平四年（360）', '谢安年逾四十自东山出仕，为桓温司马，所谓“东山再起”。'], ['太元八年（383）', '淝水之战，谢安居中调度，谢石、谢玄大破苻坚。']],
    note: '谢道韫“未若柳絮因风起”之咏，见于《世说新语》。'
  },
  yu: {
    seat: '颍川鄢陵 · 侨居建康，兄弟相继镇武昌',
    intro: '侨姓高门。庾亮之妹为明帝皇后（明穆庾皇后），庾氏以外戚之重执掌朝政，兄弟相继镇守荆州上游。',
    hist: [['咸和元年（326）', '成帝冲幼，庾太后临朝，庾亮以帝舅辅政。'], ['咸和二年（327）', '庾亮征苏峻入朝，激成苏峻之乱，建康陷落，后赖温峤、陶侃、郗鉴平定。'], ['咸康年间', '庾亮镇武昌，庾冰入朝辅政，庾翼继镇荆州，谋北伐未果。'], ['永和元年（345）', '庾翼卒，桓温代镇荆州，上游之势自此转归桓氏。']],
    note: '太和年间庾氏子弟多为桓温所诛，门户由是衰落〔考〕。'
  },
  huan: {
    seat: '谯国龙亢 · 侨居姑孰，世镇荆州江陵',
    intro: '侨姓。家世本非一流，桓彝死节于苏峻之乱，其子桓温以武功起家，据荆州上游，权倾朝野。',
    hist: [['咸和三年（328）', '桓彝守宣城，为苏峻部将所害，死节。'], ['永和三年（347）', '桓温溯江伐蜀，灭成汉，威名大振。'], ['永和十年至太和四年', '桓温三度北伐，一度收复洛阳，终败于枋头。'], ['咸安元年（371）', '桓温废海西公，立简文帝；欲求九锡未果，宁康元年（373）卒。'], ['元兴二年（403）', '桓温幼子桓玄篡晋，国号楚，旋为刘裕所败。']],
    note: '桓氏门第初为王谢所轻，以兵权跻身高门〔考〕。'
  },
  xi: {
    seat: '高平金乡 · 侨居京口',
    intro: '侨姓。郗鉴率流民南渡，镇守京口，北府兵之渊源由此而起；郗氏以忠谨持重见称。',
    hist: [['太宁二年（324）', '郗鉴与明帝定策，讨平王敦之乱。'], ['咸和三年（328）', '郗鉴自京口起兵，与陶侃、温峤共平苏峻。'], ['东床快婿', '郗鉴遣门生往王导家择婿，王羲之坦腹东床，遂以女郗璿妻之。'], ['太和年间', '郗超为桓温谋主，号“髯参军”，与父郗愔所向不同。']],
    note: '郗愔笃信天师道，与王羲之兄弟往来甚密〔考〕。'
  },
  gu: {
    seat: '吴郡吴县 · 江东土著',
    intro: '吴姓“顾、陆、朱、张”四姓之首，世居吴郡。孙吴时顾雍为丞相；入晋后顾荣首倡迎纳司马睿，为吴人领袖。',
    hist: [['永嘉元年（307）', '司马睿至建邺，吴人未附；顾荣、纪瞻等先往拜谒，江东士族始归心。'], ['东晋初', '顾荣为军司，加散骑常侍，凡所谋画皆以咨之。'], ['成帝、穆帝间', '顾和官至尚书令，以清正著名〔考〕。'], ['东晋中后期', '顾恺之以画名世，号“才绝、画绝、痴绝”，籍属晋陵无锡〔考〕。']],
    note: '侨吴之间婚宦有隔，吴姓与侨姓高门联姻者少〔考〕。'
  },
  lu: {
    seat: '吴郡吴县（华亭） · 江东土著',
    intro: '吴姓高门。陆逊、陆抗两代为孙吴柱石；入晋后陆机、陆云兄弟入洛，以文名称。',
    hist: [['太安二年（303）', '陆机统兵讨长沙王失利，与弟陆云并为成都王所害，临刑有“华亭鹤唳”之叹。'], ['东晋初', '王导欲与陆玩结亲，陆玩辞以“培塿无松柏，薰莸不同器”。'], ['咸康年间', '陆玩官至侍中、司空，吴人位至三公者罕见〔考〕。']],
    note: '陆氏自矜吴中旧族，于侨姓婚议素多矜持〔考〕。'
  },
  yu2: {
    seat: '会稽余姚 · 江东土著',
    intro: '吴姓，世居会稽余姚，与孔、魏、贺并称会稽大姓〔考〕。孙吴虞翻以经学名家，子孙世传《易》学。',
    hist: [['咸和三年（328）', '虞潭起兵会稽，响应讨伐苏峻。'], ['东晋初', '虞预撰《晋书》，以史学见称。'], ['东晋中期', '虞氏子弟多仕于会稽、吴郡，郡望重于朝望〔考〕。']],
    note: '会稽为侨姓高门卜居之地，虞氏与王谢比邻往来〔考〕。'
  },
  ji: {
    seat: '丹阳秣陵 · 江东土著',
    intro: '丹阳纪氏，孙吴旧族。纪瞻以学行知名，东晋初拥立元帝有功；本局列为次等士族〔考〕。',
    hist: [['永嘉年间', '纪瞻与顾荣等共讨陈敏，迎纳司马睿。'], ['太宁二年（324）', '王敦再逆，纪瞻抱疾受命，率众御之。']],
    note: '纪氏门第高下，诸书所记不一，此从游戏设定〔考〕。'
  },
  shen: {
    seat: '吴兴武康 · 江东土著',
    intro: '吴兴沈氏，以武力豪强著称，宗族部曲之众雄于乡里，门第在士族之末〔考〕。',
    hist: [['永昌元年（322）', '沈充附王敦起兵，兵败被杀。'], ['兴宁三年（365）', '沈充之子沈劲守洛阳，城陷不屈而死，以忠烈洗雪家门。'], ['隆安三年（399）后', '孙恩之乱，吴兴沈氏亦有从之者，宗族几破〔考〕。']],
    note: '入刘宋后沈庆之、沈约相继而出，沈氏始为显族〔考〕。'
  }
};

/* ===== 视图状态 ===== */
const CKEYS = Object.keys(ALLC).filter(function (c) { return c !== S.house; });
let curC = new URLSearchParams(location.search).get('c');
if (CKEYS.indexOf(curC) < 0) curC = CKEYS.indexOf(S.natal) >= 0 ? S.natal : CKEYS[0];
const CL = S.gentry.clans[curC];
const SEAL = function (c) { return QIAO.indexOf(c) >= 0 ? 'bg-ink' : (CLAN_MIN[c] ? 'bg-dai' : 'bg-ink-400'); };

function favOf(p) { return clamp(relOf(curC) + (p.fo || 0)); }
function idLabel(p) {
  const L = curLord(CL);
  if (p.role === 'lord') return p.alive ? '家主' : '先君';
  if (p.role === 'wife') return '正妻';
  if (p.role === 'elder') return '太夫人〔考〕';
  if (p.role === 'qie') return p.rank;
  if (p.role === 'oldqie') return '先君' + p.rank;
  if (L && p.father === L.id) return (p.di ? '嫡' : '庶') + (p.sex === '男' ? '子' : '女');
  return '先君' + (p.sex === '男' ? '之子' : '之女');
}
function canWed(p) {
  if (!p.alive || p.role !== 'kid' || p.wed) return false;
  const a = ageOf(p);
  return p.sex === '男' ? (a >= 17 && a <= 30) : (a >= 14 && a <= 24);
}
function myKidsFor(p) {
  return S.kids.filter(function (k) {
    if (k.alive === false || k.spouse || k.sex === p.sex) return false;
    return k.age >= (k.sex === '男' ? 17 : 14) && k.age <= 40 && Math.abs(k.age - ageOf(p)) <= 8;
  });
}
function pHref(p) { return 'clans.html?c=' + curC + '&p=' + encodeURIComponent(p.id); }
function chip(p) {
  const dead = !p.alive;
  const dot = p.role === 'lord' ? 'bg-ink' : (p.role === 'wife' || p.role === 'elder' ? 'bg-zhu' : (p.role === 'kid' ? (p.di ? 'bg-dai' : 'bg-ink-400') : 'bg-jin'));
  const tag = dead ? '<span class="text-[10px] text-ink-400">殁' + (p.dy ? '于' + yearStr(p.dy) : '') + '</span>' : (canWed(p) ? '<span class="text-[10px] text-zhu">待字</span>' : (p.wed && p.role === 'kid' ? '<span class="text-[10px] text-ink-400">' + (p.sex === '女' ? '已' : '') + p.wed + '</span>' : ''));
  return '<a href="' + pHref(p) + '" title="展开' + p.name + '卷轴" class="inline-flex items-center gap-1.5 px-2 py-1 rounded-[3px] border text-[13px] ' + (dead ? 'border-ink/10 bg-ink/5 text-ink-400' : 'border-ink/20 bg-paper hover:border-zhu hover:text-zhu') + '">' +
    '<span class="w-2 h-2 rounded-full shrink-0 ' + (dead ? 'bg-ink-200' : dot) + '"></span>' +
    '<span class="font-kai text-[15px] ' + (dead ? 'line-through decoration-ink/40' : '') + '">' + p.name + '</span>' +
    '<span class="text-[11px] text-ink-400">' + idLabel(p).replace('〔考〕', '') + (dead ? '' : ' · ' + ageOf(p) + '岁') + '</span>' + tag + '</a>';
}

/* ===== 左栏：门第 · 简介 · 史事 ===== */
function renderHead() {
  const c = curC, rel = relOf(c), L = curLord(CL), gr = GRADE[c] || 3;
  const live = CL.people.filter(function (p) { return p.alive; });
  const wed = live.filter(canWed).length;
  let stars = '';
  for (let i = 0; i < 5; i++) stars += '<span class="w-3.5 h-3.5 rounded-[2px] ' + (i < gr ? 'bg-zhu' : 'bg-ink/10') + '"></span>';
  document.getElementById('pHead').innerHTML =
    '<div class="relative px-4 pt-4 pb-3 border-b border-dashed border-ink/20 bg-[radial-gradient(ellipse_at_85%_0%,rgba(168,50,42,0.10),transparent_60%)]">' +
      '<div class="flex items-start gap-3">' +
        '<span class="w-[62px] h-[62px] shrink-0 rounded-[4px] ' + SEAL(c) + ' text-paper-light grid place-items-center font-kai text-[36px] ring-2 ring-paper-light shadow-[0_4px_10px_rgba(31,27,22,0.25)]">' + ALLC[c][0] + '</span>' +
        '<div class="min-w-0 flex-1">' +
          '<p class="font-kai text-[24px] leading-tight whitespace-nowrap">' + gLabel(c) + '</p>' +
          '<p class="mt-1 flex items-center flex-wrap gap-1 text-[11px]"><span class="px-1.5 py-[1px] rounded-[2px] ' + (QIAO.indexOf(c) >= 0 ? 'bg-ink/10' : 'bg-dai/10 text-dai') + '">' + kindOf(c) + '</span>' +
            (c === S.natal ? '<span class="px-1.5 py-[1px] rounded-[2px] bg-jin/15 text-jin">本家</span>' : '') +
            (S.jia && S.jia.clan === c ? '<span class="px-1.5 py-[1px] rounded-[2px] bg-jin/15 text-jin">阿家母族</span>' : '') + '</p>' +
          '<p class="mt-1 text-[11px] text-ink-400 leading-snug">' + INFO[c].seat + '</p>' +
        '</div>' +
      '</div>' +
      '<div class="mt-3 grid grid-cols-2 gap-x-3 gap-y-1.5 text-[12px]">' +
        '<div class="flex items-center gap-1.5"><span class="text-ink-400">门第</span><span class="flex gap-[3px]">' + stars + '</span></div>' +
        '<div class="text-right text-ink-600">' + gradeWord(c) + '</div>' +
        '<div><span class="text-ink-400">家主</span> <b class="font-kai text-[14px]">' + (L ? L.name : '暂缺') + '</b></div>' +
        '<div class="text-right text-ink-600 truncate">' + (L && L.office ? L.office : '—') + '</div>' +
        '<div><span class="text-ink-400">在世</span> <b class="tabular-nums">' + live.length + '</b> 人</div>' +
        '<div class="text-right"><span class="text-ink-400">待字</span> <b class="tabular-nums ' + (wed ? 'text-zhu' : '') + '">' + wed + '</b> 人</div>' +
      '</div>' +
      '<div class="mt-2"><div class="flex justify-between text-[12px]"><span class="text-ink-600">两家交情</span><b class="' + (rel >= 60 ? 'text-zhu' : (rel < 20 ? 'text-ink-400' : '')) + '">' + relName(rel) + ' · ' + rel + '</b></div><div class="mt-1 h-1.5 bg-ink/10 rounded-full overflow-hidden"><div class="h-full ' + (rel >= 60 ? 'bg-zhu' : 'bg-ink-400') + '" style="width:' + rel + '%"></div></div></div>' +
      '<div class="mt-3 flex items-center gap-2">' +
        '<a href="clans.html?c=' + c + '" class="flex-1 h-[32px] inline-flex items-center justify-center gap-1 rounded-[3px] border border-ink/30 text-[12px] hover:bg-ink/5"><iconify-icon icon="mdi:format-list-bulleted" class="text-zhu"></iconify-icon>此家名录</a>' +
        '<a href="match.html" class="flex-1 h-[32px] inline-flex items-center justify-center gap-1 rounded-[3px] bg-zhu text-paper-light text-[12px] hover:bg-zhu-light"><iconify-icon icon="mdi:ring"></iconify-icon>往婚配遣媒</a>' +
      '</div>' +
    '</div>';
}
function renderIntro() {
  const I = INFO[curC];
  document.getElementById('pIntro').innerHTML =
    '<p class="font-kai text-[17px] flex items-center gap-1.5"><iconify-icon icon="mdi:book-open-page-variant-outline" class="text-zhu"></iconify-icon>家族简介</p>' +
    '<p class="mt-1 text-[13px] leading-[1.85] text-ink-600 indent-[2em]">' + I.intro + '</p>' +
    '<p class="mt-3 font-kai text-[17px] flex items-center gap-1.5"><iconify-icon icon="mdi:script-text-outline" class="text-zhu"></iconify-icon>东晋史事</p>' +
    '<div class="mt-1 ml-1 border-l-2 border-zhu/30">' + I.hist.map(function (h) {
      return '<div class="relative pl-3 py-1.5"><span class="absolute -left-[5px] top-[11px] w-2 h-2 rounded-full bg-zhu"></span><p class="text-[11px] text-jin">' + h[0] + '</p><p class="text-[13px] leading-relaxed">' + h[1] + '</p></div>';
    }).join('') + '</div>' +
    '<p class="mt-2 px-2 py-1.5 rounded-[3px] bg-ink/5 text-[12px] text-ink-600 leading-relaxed">' + I.note + '</p>' +
    '<p class="mt-2 text-[11px] text-ink-400 leading-relaxed">史事据《晋书》《世说新语》约略撮述；游戏中人物为虚构，与史实人物并不对应。门第：王谢为首，庾桓郗与吴姓顾陆相埒，虞氏稍逊，纪沈为次等士族〔考〕。</p>';
}

/* ===== 中栏：家主要人 · 世系谱 ===== */
function personCard(p, sub) {
  return '<a href="' + pHref(p) + '" class="flex items-center gap-2.5 p-2 rounded-[4px] bg-paper border border-ink/10 hover:border-zhu min-w-0">' +
    '<span class="w-10 h-10 shrink-0 rounded-full ' + (p.role === 'lord' ? 'bg-ink' : (p.sex === '女' ? 'bg-zhu' : 'bg-dai')) + ' text-paper-light grid place-items-center font-kai text-[20px]">' + p.name.charAt(p.name.length - 1) + '</span>' +
    '<span class="min-w-0 flex-1"><span class="block font-kai text-[16px] truncate">' + p.name + (p.zi ? '<span class="ml-1 text-[11px] font-song text-ink-400">字' + p.zi + '</span>' : '') + '</span>' +
    '<span class="block text-[11px] text-ink-400 truncate">' + sub + '</span></span>' +
    '<span class="shrink-0 text-right text-[11px] text-ink-400 leading-tight">声望<br><b class="text-[14px] text-ink tabular-nums">' + (p.sheng || 0) + '</b></span></a>';
}
function genRow(label, list, extra) {
  if (!list.length) return '';
  return '<div class="relative flex gap-3 pb-3 last:pb-0">' +
    '<div class="w-[52px] shrink-0 flex flex-col items-center"><span class="px-1.5 py-0.5 rounded-[2px] bg-ink text-paper-light font-kai text-[13px] whitespace-nowrap">' + label + '</span><span class="flex-1 w-px bg-ink/25 mt-1"></span></div>' +
    '<div class="flex-1 min-w-0 pt-0.5">' + (extra || '') + '<div class="flex flex-wrap gap-1.5">' + list.map(chip).join('') + '</div></div></div>';
}
function renderTree() {
  const ppl = CL.people, L = curLord(CL);
  const live = ppl.filter(function (p) { return p.alive; });
  // 族中要人
  const cards = [];
  if (L) cards.push(personCard(L, '家主 · ' + ageOf(L) + '岁' + (L.office ? ' · ' + L.office : '') + (L.adopt ? ' · 从子入继' : '')));
  const wf = live.find(function (p) { return p.role === 'wife'; });
  if (wf) cards.push(personCard(wf, '正妻 · ' + ageOf(wf) + '岁 · ' + (wf.from ? gLabel(wf.from) + '之女' : '出身未详')));
  live.filter(function (p) { return p.role === 'elder'; }).forEach(function (p) { cards.push(personCard(p, '太夫人〔考〕 · ' + ageOf(p) + '岁')); });
  live.filter(function (p) { return p.sex === '男' && p.role === 'kid' && ageOf(p) >= 16; })
    .sort(function (a, b) { return b.sheng - a.sheng; }).slice(0, 2)
    .forEach(function (p) { cards.push(personCard(p, '族中俊彦 · ' + idLabel(p) + ' · ' + ageOf(p) + '岁')); });
  // 世系
  const elders = ppl.filter(function (p) { return (p.role === 'lord' && !p.alive) || p.role === 'elder' || p.role === 'oldqie'; });
  const sibs = ppl.filter(function (p) { return p.role === 'kid' && (!L || p.father !== L.id); });
  const house = ppl.filter(function (p) { return p.role === 'lord' && p.alive || p.role === 'wife' || p.role === 'qie'; });
  let kidsHtml = '';
  if (L) {
    const moms = ppl.filter(function (p) { return p.role === 'wife' || p.role === 'qie' || p.role === 'elder' || p.role === 'oldqie'; });
    const used = {};
    moms.forEach(function (m) {
      const ks = ppl.filter(function (k) { return k.role === 'kid' && k.father === L.id && k.mother === m.id; });
      if (!ks.length) return;
      ks.forEach(function (k) { used[k.id] = 1; });
      kidsHtml += '<div class="mb-1.5"><p class="text-[11px] text-ink-400 mb-1">' + (m.role === 'wife' || m.role === 'elder' ? '嫡出 · 母' : '庶出 · 母') + ' ' + m.name + '（' + idLabel(m).replace('〔考〕', '') + '）</p><div class="flex flex-wrap gap-1.5">' + ks.map(chip).join('') + '</div></div>';
    });
    const rest = ppl.filter(function (k) { return k.role === 'kid' && k.father === L.id && !used[k.id]; });
    if (rest.length) kidsHtml += '<div class="mb-1.5"><p class="text-[11px] text-ink-400 mb-1">生母已不在谱中</p><div class="flex flex-wrap gap-1.5">' + rest.map(chip).join('') + '</div></div>';
  }
  const lordKidsN = L ? ppl.filter(function (k) { return k.role === 'kid' && k.father === L.id; }).length : 0;
  document.getElementById('pTree').innerHTML =
    '<div class="grid grid-cols-2 gap-2">' + (cards.length ? cards.join('') : '<p class="col-span-2 text-[13px] text-ink-400">族中暂无主事之人。</p>') + '</div>' +
    '<div class="mt-4 flex items-center gap-2"><iconify-icon icon="mdi:family-tree" class="text-zhu text-[18px]"></iconify-icon><b class="font-kai text-[17px]">世系 · 家族成员谱</b><span class="ml-auto text-[11px] text-ink-400">已殁者存录六年 · 共 ' + ppl.length + ' 人</span></div>' +
    '<div class="mt-2 p-3 rounded-[4px] bg-paper/70 border border-ink/10">' +
      genRow('先 代', elders) +
      genRow('当 代', house) +
      (sibs.length ? genRow('昆 季', sibs, '<p class="text-[11px] text-ink-400 mb-1">家主之兄弟姊妹、从子女</p>') : '') +
      (lordKidsN ? '<div class="relative flex gap-3"><div class="w-[52px] shrink-0 flex flex-col items-center"><span class="px-1.5 py-0.5 rounded-[2px] bg-zhu text-paper-light font-kai text-[13px] whitespace-nowrap">子 女</span></div><div class="flex-1 min-w-0 pt-0.5">' + kidsHtml + '</div></div>' : '<p class="pl-[64px] text-[12px] text-ink-400">家主膝下尚无子女。</p>') +
    '</div>' +
    '<p class="mt-2 flex items-center flex-wrap gap-3 text-[11px] text-ink-400"><span class="inline-flex items-center gap-1"><span class="w-2 h-2 rounded-full bg-ink"></span>家主</span><span class="inline-flex items-center gap-1"><span class="w-2 h-2 rounded-full bg-zhu"></span>正妻 · 太夫人</span><span class="inline-flex items-center gap-1"><span class="w-2 h-2 rounded-full bg-jin"></span>妾媵</span><span class="inline-flex items-center gap-1"><span class="w-2 h-2 rounded-full bg-dai"></span>嫡出</span><span class="inline-flex items-center gap-1"><span class="w-2 h-2 rounded-full bg-ink-400"></span>庶出</span></p>';
}

/* ===== 右栏：两家往来 · 近年家事 ===== */
function sec(icon, t, sub, body) {
  return '<div class="mb-3 last:mb-0"><p class="font-kai text-[16px] flex items-center gap-1.5"><iconify-icon icon="' + icon + '" class="text-zhu"></iconify-icon>' + t + (sub ? '<span class="ml-auto text-[11px] font-song text-ink-400">' + sub + '</span>' : '') + '</p><div class="mt-1">' + body + '</div></div>';
}
function line(x, cls) { return '<p class="py-1 border-b border-dashed border-ink/10 last:border-b-0 text-[13px] leading-relaxed ' + (cls || '') + '">' + x + '</p>'; }
function renderRel() {
  const c = curC, lab = gLabel(c), key = ALLC[c][1] + ALLC[c][0], rel = relOf(c);
  document.getElementById('relTag').innerHTML = '<b class="' + (rel >= 60 ? 'text-zhu' : (rel < 20 ? 'text-ink-400' : '')) + '">' + relName(rel) + ' ' + rel + '</b>';
  // 姻亲关系
  const ties = [];
  if (c === S.natal) ties.push(line('<b class="text-jin">本家</b> · 女君' + meName(S) + '出自' + lab + '，于归' + gLabel(S.house) + '。'));
  if (S.jia && S.jia.clan === c) ties.push(line('<b class="text-jin">母族</b> · 阿家' + (S.jia.name || '') + '出自' + lab + '，郎君为其外甥。'));
  S.people.forEach(function (p) {
    if (p.origin && p.origin.indexOf(key) >= 0 && p.status !== 'gone') ties.push(line('<b>同宗</b> · 后宅' + (RANKS[p.rank] || '') + p.name + '，' + p.origin + '。'));
  });
  // 婚姻联结
  const bonds = [];
  S.kids.forEach(function (k) {
    if (!k.spouse) return;
    const hit = (k.wife && k.wife.clan === c) || k.spouse.indexOf(lab) >= 0 || k.spouse.indexOf(key) >= 0;
    if (!hit) return;
    bonds.push(line('<a href="kid.html" class="hover:text-zhu">' + k.name + '</a>' + (k.sex === '女' ? '嫁与' : '娶') + k.spouse + (k.marr ? '<span class="ml-1 text-[11px] ' + (k.marr === '怨偶' ? 'text-ink-400' : 'text-zhu') + '">' + k.marr + '</span>' : '') + (k.alive === false ? '<span class="ml-1 text-[11px] text-ink-400">已殁</span>' : '')));
  });
  CL.people.forEach(function (p) {
    if (p.wedC !== S.house) return;
    bonds.push(line('<a href="' + pHref(p) + '" class="hover:text-zhu">' + p.name + '</a>（' + idLabel(p).replace('〔考〕', '') + '）' + (p.sex === '女' && p.role === 'kid' ? '已' : '') + p.wed + (p.alive ? '' : '<span class="ml-1 text-[11px] text-ink-400">已殁</span>')));
  });
  // 议婚中
  const asks = [];
  S.asks.forEach(function (a) {
    if (a.kind !== 'marry' || !Array.isArray(a.opts)) return;
    const k = S.kids.find(function (x) { return x.id === a.kid; });
    a.opts.forEach(function (o) {
      if (o.clan !== c) return;
      asks.push(line('<a href="match.html?id=' + encodeURIComponent(a.kid) + '" class="hover:text-zhu">' + (k ? k.name : '儿女') + '</a> 与 ' + o.who + ' 议婚' + (o.mine ? '（女君遣媒所求）' : '（对方来求）') + '<span class="ml-1 text-[11px] text-zhu">六礼未成</span>'));
    });
  });
  // 交情变化
  const h = (S.gentry.relHist && S.gentry.relHist[c]) || [];
  const hist = h.map(function (r, i) {
    const nx = h[i + 1];
    const d = nx ? r.v - nx.v : 0;
    return '<div class="flex items-center gap-2 py-1 text-[12px]"><span class="w-[92px] shrink-0 text-ink-400">' + yearStr(r.y) + (r.m ? cn(r.m) + '月' : '') + '</span><span class="flex-1 h-1.5 bg-ink/10 rounded-full overflow-hidden"><span class="block h-full ' + (r.v >= 60 ? 'bg-zhu' : 'bg-ink-400') + '" style="width:' + r.v + '%"></span></span><b class="w-[30px] text-right tabular-nums">' + r.v + '</b><span class="w-[34px] text-right tabular-nums ' + (d > 0 ? 'text-zhu' : 'text-ink-400') + '">' + (nx ? (d > 0 ? '+' + d : d) : '始录') + '</span></div>';
  }).join('');
  const chron = (S.chron || []).filter(function (x) { return x && x.x && (x.x.indexOf(key) >= 0); }).slice(0, 8);
  const chronHtml = chron.map(function (x) { return line('<span class="text-[11px] text-ink-400 mr-1.5">' + x.t + '</span>' + x.x); }).join('');
  // 待字儿女
  const wedable = CL.people.filter(canWed);
  const wedHtml = wedable.map(function (p) {
    const mine = myKidsFor(p);
    return '<div class="flex items-center gap-2 py-1 border-b border-dashed border-ink/10 last:border-b-0 text-[13px]"><a href="' + pHref(p) + '" class="hover:text-zhu font-kai text-[15px]">' + p.name + '</a><span class="text-[11px] text-ink-400">' + idLabel(p) + ' · ' + ageOf(p) + '岁</span>' +
      (mine.length ? '<a href="match.html?id=' + encodeURIComponent(mine[0].id) + '" class="ml-auto shrink-0 px-2 py-[1px] rounded-[2px] bg-zhu text-paper-light text-[11px]">为' + mine[0].name + '议婚</a>' : '<span class="ml-auto shrink-0 text-[11px] text-ink-400">本家暂无相当</span>') + '</div>';
  }).join('');
  const news = CL.news.length ? CL.news.map(function (n) { return line('<span class="text-[11px] text-ink-400 mr-1.5">' + yearStr(n.y) + '</span>' + n.x); }).join('') : '<p class="py-1 text-[12px] text-ink-400">自女君留意以来，此家尚无大事。岁序推移，自有消息传来。</p>';
  const none = function (t) { return '<p class="py-1 text-[12px] text-ink-400">' + t + '</p>'; };
  document.getElementById('pRel').innerHTML =
    sec('mdi:account-heart-outline', '两家姻亲', '', ties.length ? ties.join('') : none('两家素无亲故。')) +
    sec('mdi:ring', '婚姻联结', bonds.length ? bonds.length + ' 桩' : '', (bonds.length ? bonds.join('') : none('两家儿女尚无婚姻之约。')) + (asks.length ? asks.join('') : '')) +
    sec('mdi:chart-timeline-variant', '交情变化', '每逢翻阅谱牒记录', (hist || none('尚无记录。')) + (chronHtml ? '<p class="mt-1 text-[11px] text-ink-400">往来纪事</p>' + chronHtml : '') +
      '<p class="mt-1 text-[11px] text-ink-400 leading-relaxed">结亲则厚（+15），婉辞、拖延则薄；不足二十即结怨，不通婚姻。</p>') +
    sec('mdi:flower-outline', '待字儿女', '男十七、女十四而议', wedable.length ? wedHtml : none('眼下无待字之人。')) +
    sec('mdi:newspaper-variant-outline', '近年家事', '', news);
}

function renderTabs() {
  document.getElementById('clanTabs').innerHTML = CKEYS.map(function (c) {
    const on = c === curC;
    return '<a href="clan.html?c=' + c + '" class="shrink-0 h-[38px] pl-1.5 pr-3 flex items-center gap-1.5 rounded-full border text-[14px] ' + (on ? 'bg-ink text-paper-light border-ink' : 'bg-paper-light/80 border-ink/20 hover:border-ink/60') + '">' +
      '<span class="w-7 h-7 rounded-full grid place-items-center font-kai text-[15px] text-paper-light ' + (on ? 'bg-zhu' : SEAL(c)) + '">' + ALLC[c][0] + '</span>' +
      '<span class="font-kai">' + ALLC[c][1] + ALLC[c][0] + '</span>' + (c === S.natal ? '<span class="text-[10px] ' + (on ? 'text-paper-dark' : 'text-jin') + '">本家</span>' : '') + '</a>';
  }).join('');
}

document.title = '乌衣深院 · ' + gLabel(curC) + '谱牒';
renderTop(S);
renderTabs();
renderHead();
renderIntro();
renderTree();
renderRel();
