const S = loadSave();
if (!S.clans) S.clans = {};
if (!Array.isArray(S.kids)) S.kids = [];
Object.keys(CLAN_MIN).forEach(function (c) {
  if (c !== S.house && !S.clans[c]) S.clans[c] = { rel: c === S.natal ? 72 : 45 };
});

/* ===== 世家谱：随存档生成、逐年推演（S.gentry） ===== */
const LESSER_G = { ji: ['纪', '丹阳'], shen: ['沈', '吴兴'] };
const ALLC = Object.assign({}, CLAN_MIN, LESSER_G);
// 门第高下，与婚配页一致；次等士族另记〔考〕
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
  saveGame(S);
}
syncGentry();

/* ===== 视图状态 ===== */
const CKEYS = Object.keys(ALLC).filter(function (c) { return c !== S.house; });
let curC = new URLSearchParams(location.search).get('c');
if (CKEYS.indexOf(curC) < 0) curC = CKEYS.indexOf(S.natal) >= 0 ? S.natal : CKEYS[0];
let filt = 'all';
let sortK = 'age';
let desc = true;
const COLS = [['age', '年龄'], ['rong', '容貌'], ['zhi', '才智'], ['yi', '才艺'], ['sheng', '声望'], ['jian', '健康'], ['fav', '好感']];
const FILTS = [['lord', '只看家主'], ['wife', '只看正妻'], ['qie', '只看妾媵'], ['kid', '只看子女'], ['all', '查看全部'], ['stat', '统计']];

function CL() { return S.gentry.clans[curC]; }
function favOf(p) { return clamp(relOf(curCOf(p)) + (p.fo || 0)); }
function curCOf(p) { return p.id.split('_')[0]; }
function idLabel(p) {
  const cl = S.gentry.clans[curCOf(p)];
  const L = curLord(cl);
  if (p.role === 'lord') return '家主';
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
function inFilt(p) {
  if (!p.alive) return false;
  if (filt === 'all') return true;
  if (filt === 'lord') return p.role === 'lord';
  if (filt === 'wife') return p.role === 'wife' || p.role === 'elder';
  if (filt === 'qie') return p.role === 'qie' || p.role === 'oldqie';
  if (filt === 'kid') return p.role === 'kid';
  return true;
}
function sv(p, k) { return k === 'age' ? ageOf(p) : (k === 'fav' ? favOf(p) : (p[k] || 0)); }
function hi(v) { return v >= 85 ? 'text-zhu font-bold' : ''; }
function myKidsFor(p) {
  return S.kids.filter(function (k) {
    if (k.alive === false || k.spouse || k.sex === p.sex) return false;
    return k.age >= (k.sex === '男' ? 17 : 14) && k.age <= 40 && Math.abs(k.age - ageOf(p)) <= 8;
  });
}

/* ===== 渲染 ===== */
function renderTabs() {
  document.getElementById('clanTabs').innerHTML = CKEYS.map(function (c) {
    const on = c === curC;
    return '<button onclick="pickClan(\'' + c + '\')" class="shrink-0 h-[38px] pl-1.5 pr-3 flex items-center gap-1.5 rounded-full border text-[14px] ' + (on ? 'bg-ink text-paper-light border-ink' : 'bg-paper-light/80 border-ink/20 hover:border-ink/60') + '">' +
      '<span class="w-7 h-7 rounded-full grid place-items-center font-kai text-[15px] ' + (on ? 'bg-zhu text-paper-light' : (QIAO.indexOf(c) >= 0 ? 'bg-ink text-paper-light' : (CLAN_MIN[c] ? 'bg-dai text-paper-light' : 'bg-ink-400 text-paper-light'))) + '">' + ALLC[c][0] + '</span>' +
      '<span class="font-kai">' + ALLC[c][1] + ALLC[c][0] + '</span>' + (c === S.natal ? '<span class="text-[10px] ' + (on ? 'text-paper-dark' : 'text-jin') + '">本家</span>' : '') + '</button>';
  }).join('');
}
function renderSide() {
  document.getElementById('clanSide').innerHTML = FILTS.map(function (f) {
    const on = filt === f[0];
    return '<button onclick="setFilt(\'' + f[0] + '\')" class="h-[50px] w-full rounded-[4px] font-kai text-[19px] tracking-[0.12em] border-2 shadow-[0_3px_6px_rgba(31,27,22,0.16)] ' + (on ? 'bg-zhu text-paper-light border-[#7d241e]' : 'bg-gradient-to-b from-[#fbf3dc] to-[#ecd9a8] text-ink-800 border-[#cdb07a] hover:border-zhu') + '">' + f[1] + '</button>';
  }).join('') + '<div class="mt-auto pb-1 flex justify-center"><span class="w-[54px] h-[54px] border-2 border-zhu/70 text-zhu/80 font-kai text-[15px] leading-[17px] grid place-items-center rounded-[3px] rotate-[-6deg]">诸姓<br>名录</span></div>';
}
function renderInfo() {
  const c = curC, cl = CL(), L = curLord(cl), rel = relOf(c);
  const alive = cl.people.filter(function (p) { return p.alive; }).length;
  document.getElementById('clanInfo').innerHTML =
    '<span class="w-9 h-9 shrink-0 rounded-full ' + (QIAO.indexOf(c) >= 0 ? 'bg-ink' : (CLAN_MIN[c] ? 'bg-dai' : 'bg-ink-400')) + ' text-paper-light grid place-items-center font-kai text-[19px]">' + ALLC[c][0] + '</span>' +
    '<div class="min-w-0"><p class="text-[15px] whitespace-nowrap"><b class="font-kai text-[20px]">' + gLabel(c) + '</b><span class="ml-2 text-[11px] px-1.5 py-[1px] rounded-[2px] ' + (QIAO.indexOf(c) >= 0 ? 'bg-ink/10' : 'bg-dai/10 text-dai') + '">' + kindOf(c) + '</span>' + (c === S.natal ? '<span class="ml-1 text-[11px] text-jin">女君本家</span>' : '') + (S.jia && S.jia.clan === c ? '<span class="ml-1 text-[11px] text-jin">阿家母族</span>' : '') + '</p>' +
    '<p class="text-[12px] text-ink-400 whitespace-nowrap">家主 ' + (L ? L.name + (L.office ? ' · ' + L.office : '') : '暂缺') + ' · 在世 ' + alive + ' 人 · ' + gradeWord(c) + '</p></div>' +
    '<div class="ml-auto flex items-center gap-3 shrink-0">' +
      '<div class="w-[180px]"><div class="flex justify-between text-[12px]"><span class="text-ink-600">两家交情</span><b class="' + (rel >= 60 ? 'text-zhu' : (rel < 20 ? 'text-ink-400' : '')) + '">' + relName(rel) + ' · ' + rel + '</b></div><div class="mt-1 h-1.5 bg-ink/10 rounded-full overflow-hidden"><div class="h-full ' + (rel >= 60 ? 'bg-zhu' : 'bg-ink-400') + '" style="width:' + rel + '%"></div></div></div>' +
      '<a href="clan.html?c=' + c + '" class="inline-flex items-center gap-1 px-3 py-1.5 border border-ink/30 rounded-[3px] text-[12px] hover:bg-ink/5"><iconify-icon icon="mdi:family-tree" class="text-zhu"></iconify-icon>世家谱牒</a>' +
      '<a href="match.html" class="inline-flex items-center gap-1 px-3 py-1.5 border border-ink/30 rounded-[3px] text-[12px] hover:bg-ink/5"><iconify-icon icon="mdi:ring" class="text-zhu"></iconify-icon>往婚配遣媒</a>' +
    '</div>';
}
function renderTable() {
  const cl = CL();
  const list = cl.people.filter(inFilt).sort(function (a, b) { const d = sv(a, sortK) - sv(b, sortK); return desc ? -d : d; });
  const th = function (t, k) {
    const on = k && k === sortK;
    return '<th class="py-2.5 font-kai text-[18px] font-normal ' + (k ? 'cursor-pointer hover:text-zhu ' : '') + (on ? 'text-zhu' : 'text-ink-800') + '"' + (k ? ' onclick="setSort(\'' + k + '\')"' : '') + '>' + t + (on ? '<iconify-icon icon="' + (desc ? 'mdi:menu-down' : 'mdi:menu-up') + '" class="align-middle"></iconify-icon>' : '') + '</th>';
  };
  let html = '<table class="w-full table-fixed text-center"><colgroup><col class="w-[150px]"><col class="w-[108px]"><col span="7"><col class="w-[80px]"><col class="w-[96px]"></colgroup>' +
    '<thead class="sticky top-0 z-10 bg-[#f3ead3]"><tr class="border-b border-ink/20">' + th('姓名') + th('身份') + COLS.map(function (x) { return th(x[1], x[0]); }).join('') +  '<th></th></tr></thead><tbody>';
  if (!list.length) {
    html += '<tr><td colspan="10" class="py-16 text-[14px] text-ink-400"><iconify-icon icon="mdi:feather" class="text-[28px] block mx-auto mb-2"></iconify-icon>' + gLabel(curC) + '此列暂无在世之人。</td></tr>';
  }
  html += list.map(function (p) {
    const tagW = p.wed ? '<span class="block text-[10px] text-ink-400 truncate">' + (p.sex === '女' && p.role === 'kid' ? '已' : '') + p.wed + '</span>' : (canWed(p) ? '<span class="block text-[10px] text-zhu">待字可议</span>' : '');
    return '<tr class="border-b border-dashed border-ink/10 hover:bg-[#e9dcb9]/40">' +
      '<td class="py-2 text-[17px] whitespace-nowrap">【' + p.name + '】</td>' +
      '<td class="text-[13px] text-ink-600 leading-tight">' + idLabel(p) + tagW + '</td>' +
      COLS.map(function (x) { const v = sv(p, x[0]); return '<td class="text-[17px] tabular-nums ' + (x[0] === 'age' ? '' : hi(v)) + '">' + v + '</td>'; }).join('') +
      '<td><button onclick="openP(\'' + p.id + '\')" class="px-4 py-1 rounded-full border-2 border-[#cdb07a] bg-gradient-to-b from-[#fbf3dc] to-[#ecd9a8] font-kai text-[16px] hover:border-zhu">查看</button></td></tr>';
  }).join('');
  html += '</tbody></table>';
  document.getElementById('clanBody').innerHTML = html;
  const colName = (COLS.find(function (x) { return x[0] === sortK; }) || COLS[0])[1];
  document.getElementById('clanFoot').innerHTML =
    '<span class="text-[12px] text-ink-400 w-[260px]">共 ' + list.length + ' 人 · 点表头可改按某项排序</span>' +
    '<button onclick="toggleOrder()" class="mx-auto h-[38px] px-8 rounded-[3px] bg-zhu text-paper-light font-kai text-[18px] tracking-[0.1em] shadow-[0_3px_8px_rgba(168,50,42,0.3)] hover:bg-zhu-light">按' + colName + ' · ' + (desc ? '降序' : '升序') + '【点击更换】</button>' +
    '<span class="w-[260px] text-right text-[12px] text-ink-400"><b class="text-zhu">红字</b>为八十五以上之殊才</span>';
}
function avg(arr, k) { return arr.length ? Math.round(arr.reduce(function (s, p) { return s + sv(p, k); }, 0) / arr.length) : 0; }
function renderStat() {
  const cl = CL();
  const live = cl.people.filter(function (p) { return p.alive; });
  const adults = live.filter(function (p) { return ageOf(p) >= 16; });
  const cnt = function (f) { return live.filter(f).length; };
  const tiles = [
    ['mdi:account-tie', '家主', cnt(function (p) { return p.role === 'lord'; })],
    ['mdi:flower-tulip-outline', '正妻 · 太夫人', cnt(function (p) { return p.role === 'wife' || p.role === 'elder'; })],
    ['mdi:account-group-outline', '妾媵', cnt(function (p) { return p.role === 'qie' || p.role === 'oldqie'; })],
    ['mdi:baby-face-outline', '子女', cnt(function (p) { return p.role === 'kid'; })]
  ].map(function (t) { return '<div class="p-3 rounded-[4px] bg-paper border border-ink/10 flex items-center gap-3"><iconify-icon icon="' + t[0] + '" class="text-[26px] text-zhu"></iconify-icon><div><p class="text-[12px] text-ink-400">' + t[1] + '</p><b class="text-[22px] tabular-nums">' + t[2] + '</b></div></div>'; }).join('');
  const tops = COLS.slice(1).map(function (x) {
    const best = live.slice().sort(function (a, b) { return sv(b, x[0]) - sv(a, x[0]); })[0];
    return '<div class="flex items-center gap-2 py-1.5 border-b border-dashed border-ink/10 last:border-b-0 text-[13px]"><span class="w-10 font-kai text-[15px]">' + x[1] + '</span><span class="w-12 text-ink-400 tabular-nums">均 ' + avg(adults, x[0]) + '</span>' + (best ? '<button onclick="openP(\'' + best.id + '\')" class="flex-1 text-left truncate hover:text-zhu">最：【' + best.name + '】<b class="tabular-nums ' + hi(sv(best, x[0])) + '">' + sv(best, x[0]) + '</b></button>' : '<span class="flex-1 text-ink-400">—</span>') + '</div>';
  }).join('');
  const wedable = live.filter(canWed);
  const wedHtml = wedable.length ? wedable.map(function (p) {
    const mine = myKidsFor(p);
    return '<div class="flex items-center gap-2 py-1.5 border-b border-dashed border-ink/10 last:border-b-0 text-[13px]"><button onclick="openP(\'' + p.id + '\')" class="hover:text-zhu">【' + p.name + '】</button><span class="text-ink-400">' + idLabel(p) + ' · ' + ageOf(p) + '岁</span><span class="ml-auto text-[11px] ' + (mine.length ? 'text-zhu' : 'text-ink-400') + '">' + (mine.length ? '与' + mine.map(function (k) { return k.name; }).join('、') + '年貌相当' : '本家暂无相当儿女') + '</span></div>';
  }).join('') : '<p class="py-2 text-[13px] text-ink-400">眼下无待字之人。</p>';
  const news = cl.news.length ? cl.news.map(function (n) { return '<p class="py-1 text-[13px] leading-relaxed"><span class="text-[11px] text-ink-400 mr-2">' + yearStr(n.y) + '</span>' + n.x + '</p>'; }).join('') : '<p class="py-1 text-[13px] text-ink-400">自女君留意以来，此家尚无大事。岁序推移，自有消息传来。</p>';
  const over = CKEYS.map(function (c) {
    const k = S.gentry.clans[c], L = curLord(k), r = relOf(c);
    const lv = k.people.filter(function (p) { return p.alive; });
    return '<tr onclick="pickClan(\'' + c + '\')" class="cursor-pointer border-b border-dashed border-ink/10 hover:bg-[#e9dcb9]/40 ' + (c === curC ? 'bg-zhu/5' : '') + '"><td class="py-1.5 text-left pl-2 font-kai text-[15px]">' + gLabel(c) + '</td><td class="text-[12px] text-ink-600">' + kindOf(c) + '</td><td class="text-[12px]">' + gradeWord(c).replace('本家', '') + '</td><td class="text-[13px] ' + (r >= 60 ? 'text-zhu' : '') + '">' + relName(r) + ' ' + r + '</td><td class="tabular-nums">' + lv.length + '</td><td class="tabular-nums ' + (lv.filter(canWed).length ? 'text-zhu' : 'text-ink-400') + '">' + lv.filter(canWed).length + '</td><td class="text-[13px] truncate">' + (L ? L.name : '—') + '</td></tr>';
  }).join('');
  document.getElementById('clanBody').innerHTML = '<div class="p-4 grid grid-cols-[1fr_430px] gap-4">' +
    '<div class="flex flex-col gap-3 min-w-0">' +
      '<div class="grid grid-cols-4 gap-2">' + tiles + '</div>' +
      '<div class="grid grid-cols-2 gap-3">' +
        '<div class="p-3 rounded-[4px] bg-paper border border-ink/10"><p class="font-kai text-[17px] flex items-center gap-1.5"><iconify-icon icon="mdi:chart-bar" class="text-zhu"></iconify-icon>才貌品第<span class="ml-auto text-[11px] font-song text-ink-400">均值计成丁者</span></p><div class="mt-1">' + tops + '</div></div>' +
        '<div class="p-3 rounded-[4px] bg-paper border border-ink/10"><p class="font-kai text-[17px] flex items-center gap-1.5"><iconify-icon icon="mdi:ring" class="text-zhu"></iconify-icon>待字儿女<span class="ml-auto text-[11px] font-song text-ink-400">男十七、女十四而议</span></p><div class="mt-1">' + wedHtml + '</div><p class="mt-2 text-[11px] text-ink-400 leading-relaxed">往婚配页向此家遣媒，冰人多就其待字儿女中择年貌相当者问名；允与不允，由其家长定夺。</p></div>' +
      '</div>' +
      '<div class="p-3 rounded-[4px] bg-paper border border-ink/10"><p class="font-kai text-[17px] flex items-center gap-1.5"><iconify-icon icon="mdi:newspaper-variant-outline" class="text-zhu"></iconify-icon>近年家事</p><div class="mt-1">' + news + '</div></div>' +
    '</div>' +
    '<div class="p-3 rounded-[4px] bg-paper border border-ink/10 self-start"><p class="font-kai text-[17px] flex items-center gap-1.5"><iconify-icon icon="mdi:bank-outline" class="text-zhu"></iconify-icon>诸姓一览<span class="ml-auto text-[11px] font-song text-ink-400">点行可切换</span></p>' +
      '<table class="mt-2 w-full table-fixed text-center"><colgroup><col class="w-[92px]"><col class="w-[56px]"><col class="w-[66px]"><col class="w-[62px]"><col class="w-[36px]"><col class="w-[36px]"><col></colgroup><thead><tr class="text-[12px] text-ink-400 border-b border-ink/20"><th class="py-1 font-normal text-left pl-2">世家</th><th class="font-normal">望</th><th class="font-normal">门第</th><th class="font-normal">交情</th><th class="font-normal">口</th><th class="font-normal">待字</th><th class="font-normal">家主</th></tr></thead><tbody>' + over + '</tbody></table>' +
      '<p class="mt-2 text-[11px] text-ink-400 leading-relaxed">交情与婚配页一致：结亲则厚，婉辞、拖延则薄；不足二十即结怨，不通婚姻。门第：王谢为首，庾桓郗与吴姓顾陆相埒，虞氏稍逊，纪沈为次等士族〔考〕。</p></div>' +
  '</div>';
  document.getElementById('clanFoot').innerHTML = '<span class="text-[12px] text-ink-400">' + gLabel(curC) + ' · 统计 · 计在世者 ' + live.length + ' 人</span><button onclick="setFilt(\'all\')" class="ml-auto h-[38px] px-6 rounded-[3px] bg-ink text-paper-light font-kai text-[17px]">回名录</button>';
}
function renderMain() {
  renderTabs();
  renderSide();
  renderInfo();
  if (filt === 'stat') renderStat(); else renderTable();
  document.getElementById('clanBody').scrollTop = 0;
}
function pickClan(c) {
  if (CKEYS.indexOf(c) < 0) return;
  curC = c;
  try { history.replaceState(null, '', 'clans.html?c=' + c); } catch (e) {}
  renderMain();
}
function setFilt(f) { filt = f; renderMain(); }
function setSort(k) { if (sortK === k) desc = !desc; else { sortK = k; desc = true; } renderTable(); }
function toggleOrder() { desc = !desc; renderTable(); }

/* ===== 卷轴详情 ===== */
const GC = ['text-[#7b3f9e]', 'text-[#2f5f8f]', 'text-[#4f7d3a]', 'text-ink-400', 'text-zhu'];
const W = {
  rongF: ['姿容绝世', '风姿清丽', '端庄可观', '中人之姿', '貌不出众'],
  rongM: ['风神秀彻', '姿容俊爽', '仪表端方', '中人之貌', '形貌寻常'],
  zhi: ['颖悟绝伦', '识度过人', '才识中平', '资质平庸', '愚钝难教'],
  yi: ['艺冠一时', '多才多艺', '略通一二', '技艺生疏', '一无所长'],
  sheng: ['名重江左', '士林推重', '薄有声名', '声闻不彰', '默默无闻'],
  jian: ['康强无恙', '体气尚健', '偶有微恙', '沉疴缠身', '病骨支离'],
  fav: ['倾心相交', '颇有好感', '不冷不热', '心存芥蒂', '视若仇雠']
};
function gv(v, w) {
  v = Math.round(Number(v) || 0);
  const i = v >= 85 ? 0 : (v >= 70 ? 1 : (v >= 50 ? 2 : (v >= 25 ? 3 : 4)));
  return '<span class="flex-1 min-w-0 flex items-center justify-between gap-2"><span class="tabular-nums ' + hi(v) + '">' + v + '</span><span class="font-kai text-[15px] tracking-[0.1em] whitespace-nowrap ' + GC[i] + '">' + w[i] + '</span></span>';
}
function row(l, v, fix) {
  return '<div class="flex ' + (fix ? 'h-[38px] shrink-0' : 'flex-1 min-h-[28px] last:border-b-0') + ' border-b border-ink/40"><span class="w-[80px] shrink-0 grid place-items-center border-r border-ink/40 bg-[#e2d3ae]/50 font-kai text-[15px] tracking-[0.12em]">' + l + '</span><span class="flex-1 min-w-0 flex items-center px-3 text-[14px] whitespace-nowrap overflow-hidden">' + v + '</span></div>';
}
function fig(ch, color, name, sub) {
  const bar = '<div class="shrink-0 h-[10px] -mx-[6px] rounded-[3px] bg-gradient-to-b from-[#7a6446] to-[#3a2f22]"></div>';
  return '<div class="w-[226px] shrink-0 h-full flex flex-col">' + bar +
    '<div class="flex-1 min-h-0 p-[9px] bg-[#d6c49c] border-x border-ink/30 shadow-[0_6px_14px_rgba(31,27,22,0.22)]">' +
      '<div class="relative h-full overflow-hidden border border-ink/35 bg-gradient-to-b from-[#f4eddc] via-[#e8dcbf] to-[#cfbb92]">' +
        '<div class="absolute inset-x-0 top-[28%] h-[120px] opacity-30 bg-[radial-gradient(ellipse_at_25%_100%,#7a6f5e_0,transparent_62%)]"></div>' +
        '<div class="absolute left-1/2 -translate-x-1/2 top-[14%] w-[136px] h-[136px] rounded-full bg-paper-light/60"></div>' +
        '<div class="absolute left-1/2 -translate-x-1/2 bottom-0 w-[180px] h-[60%] rounded-t-[96px] ' + color + ' opacity-90"></div>' +
        '<div class="absolute left-1/2 -translate-x-1/2 bottom-[calc(60%-34px)] w-0 h-0 border-x-[24px] border-x-transparent border-t-[40px] border-t-paper-light/80"></div>' +
        '<div class="absolute left-1/2 -translate-x-1/2 bottom-[26%] w-[156px] h-[12px] bg-jin/80"></div>' +
        '<div class="absolute left-1/2 -translate-x-1/2 top-[19%] w-[92px] h-[92px] rounded-full ' + color + ' grid place-items-center font-kai text-[44px] text-paper-light ring-4 ring-paper-light/70 shadow-[0_4px_10px_rgba(31,27,22,0.25)]">' + ch + '</div>' +
        '<div class="absolute right-2 top-2 px-[3px] py-2 bg-paper-light/90 border border-ink/30 [writing-mode:vertical-rl] font-kai text-[16px] tracking-[0.3em]">' + name + '</div>' +
        '<p class="absolute bottom-2 inset-x-2 text-center text-[11px] text-paper-light tracking-[0.15em] truncate">' + sub + '</p>' +
      '</div>' +
    '</div>' + bar + '</div>';
}
function board(o) {
  const knob = 'absolute top-1/2 -translate-y-1/2 w-[12px] h-[24px] rounded-[4px] bg-gradient-to-b from-[#9a7f58] to-[#3a2f22]';
  const rod = '<div class="relative shrink-0 h-[16px] rounded-full bg-gradient-to-b from-[#6b5841] via-[#2b231a] to-[#54442f] shadow-[0_3px_6px_rgba(31,27,22,0.35)]"><span class="' + knob + ' -left-[2px]"></span><span class="' + knob + ' -right-[2px]"></span></div>';
  return '<div class="h-full flex flex-col">' + rod +
    '<div class="relative flex-1 min-h-0 mx-3 border-x border-ink/25 shadow-[inset_0_0_36px_rgba(120,95,60,0.2)]" style="background-color:#efe5cc;background-image:radial-gradient(ellipse at 18% 28%,rgba(90,70,45,0.10),transparent 55%),radial-gradient(ellipse at 82% 78%,rgba(90,70,45,0.09),transparent 50%),repeating-linear-gradient(112deg,rgba(60,45,30,0.035) 0 2px,transparent 2px 30px)">' +
      '<div class="h-full flex gap-4 pl-3 pr-6 py-4">' +
        '<div class="w-[28px] shrink-0 flex items-end pb-1"><p class="[writing-mode:vertical-rl] font-kai text-[19px] tracking-[0.5em] text-ink-600">' + o.side + '</p></div>' +
        o.fig +
        '<div class="flex-1 min-w-0 flex flex-col gap-3">' +
          '<div class="flex-1 min-h-0 flex flex-col border-2 border-ink/55 bg-paper-light/35">' +
            '<div class="flex-1 min-h-0 grid grid-cols-[1.05fr_1fr] grid-rows-[minmax(0,1fr)]">' +
              '<div class="flex flex-col min-h-0 border-r border-ink/45">' + o.left + '</div>' +
              '<div class="relative flex flex-col min-h-0">' + o.right +
                '<div class="flex-1 min-h-0 overflow-y-auto overflow-x-hidden px-4 py-3 text-[14px] leading-[1.9] text-ink-600 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">' + o.note + '</div>' +
              '</div>' +
            '</div>' +
            '<div class="shrink-0 flex min-h-[46px] border-t border-ink/45"><span class="w-[80px] shrink-0 grid place-items-center border-r border-ink/40 bg-[#e2d3ae]/50 font-kai text-[15px] tracking-[0.12em]">' + o.foot[0] + '</span><span class="flex-1 min-w-0 flex items-center flex-wrap gap-1.5 px-3 py-1.5 text-[14px]">' + o.foot[1] + '</span></div>' +
          '</div>' +
          '<div class="shrink-0 h-[34px] flex items-center gap-2 pr-12">' + (o.acts || '') + '</div>' +
        '</div>' +
      '</div>' +
      '<button onclick="closeP()" title="收卷" class="absolute right-2 bottom-2 w-[46px] h-[46px] rounded-full bg-ink text-paper-light font-kai text-[24px] grid place-items-center ring-2 ring-[#cdb98f] shadow-[0_4px_10px_rgba(31,27,22,0.4)] hover:bg-zhu">合</button>' +
    '</div>' + rod + '</div>';
}
function pLink(p) { return '<button onclick="openP(\'' + p.id + '\')" class="px-2 py-[1px] rounded-[2px] bg-ink/5 hover:bg-zhu/10 hover:text-zhu text-[13px]">' + p.name + '<span class="text-[11px] text-ink-400 ml-1">' + idLabel(p) + '</span></button>'; }
function openP(id) {
  const c = id.split('_')[0];
  const cl = S.gentry.clans[c];
  const p = cl ? cl.people.find(function (x) { return x.id === id; }) : null;
  if (!p) return;
  const a = ageOf(p), fav = favOf(p), rel = relOf(c);
  const L = curLord(cl);
  const fa = p.father ? cl.people.find(function (x) { return x.id === p.father; }) : null;
  const mo = p.mother ? cl.people.find(function (x) { return x.id === p.mother; }) : null;
  const kids = cl.people.filter(function (x) { return x.alive && (x.father === p.id || x.mother === p.id); });
  const color = p.role === 'lord' ? 'bg-ink' : (p.role === 'wife' || p.role === 'elder' ? 'bg-zhu' : (p.role === 'kid' ? (p.di ? 'bg-dai' : 'bg-ink-400') : 'bg-jin'));
  let note = '';
  if (p.role === 'lord') note = gLabel(c) + '家主' + (p.adopt ? '（从子入继）' : '') + '，' + (p.office ? '官' + p.office + '，' : '') + '' + (p.zi ? '字' + p.zi + '。' : '');
  else if (p.role === 'wife' || p.role === 'elder') note = (p.from ? gLabel(p.from) + '之女，' : '') + '适' + gLabel(c) + (L && p.role === 'wife' ? '，为家主' + L.name + '正妻' : '，夫君已殁，今居北堂') + '。';
  else if (p.role === 'qie' || p.role === 'oldqie') note = (p.origin || '出身未详') + '。今为' + idLabel(p).replace('〔考〕', '') + '。';
  else note = (fa ? fa.name + '之' : '') + (p.di ? '嫡' : '庶') + (p.sex === '男' ? '子' : '女') + (mo ? '，母' + mo.name : '') + '。' + (p.wed ? '已' + p.wed + '。' : (canWed(p) ? '<span class="text-zhu">年已及婚，尚未许人，冰人或可往求。</span>' : (a < (p.sex === '男' ? 17 : 14) ? '年尚幼，未及议婚。' : '')));
  note += '<br>两家' + relName(rel) + '（' + rel + '），其人于本家' + (fav >= 70 ? '甚是亲善' : (fav >= 45 ? '不冷不热' : '颇有成见')) + '。' + (p.jian < 30 ? '<span class="text-zhu">近来病体缠绵，恐非久寿之相。</span>' : '') +
    (p.mem && p.mem.length ? '<br><b class="font-kai text-[14px]">往来记事</b>' + p.mem.map(function (e) { return '<br><span class="text-[12px] ' + (e.d > 0 ? 'text-dai' : (e.d < 0 ? 'text-zhu' : 'text-ink-400')) + '">· ' + e.x + '</span>'; }).join('') : '') +
    '<br><span class="text-[12px] text-ink-400">旁人心意，非女君所能左右；交好结仇，惟凭往来行事。</span>';
  const mine = canWed(p) ? myKidsFor(p) : [];
  const fam = [];
  if (fa) fam.push(pLink(fa));
  if (mo) fam.push(pLink(mo));
  kids.forEach(function (k) { fam.push(pLink(k)); });
  const acts = (mine.length ? '<a href="match.html?id=' + encodeURIComponent(mine[0].id) + '" class="inline-flex items-center gap-1 px-3 py-1.5 bg-zhu text-paper-light rounded-[3px] text-[13px]"><iconify-icon icon="mdi:ring"></iconify-icon>为' + mine[0].name + '议婚</a>' : '') +
    '<button onclick="closeP()" class="inline-flex items-center gap-1 px-3 py-1.5 border border-ink/30 rounded-[3px] text-[13px] hover:bg-ink/5"><iconify-icon icon="mdi:format-list-bulleted"></iconify-icon>回' + gLabel(c) + '名录</button>' +
    '<a href="clan.html?c=' + c + '" class="inline-flex items-center gap-1 px-3 py-1.5 border border-ink/30 rounded-[3px] text-[13px] hover:bg-ink/5"><iconify-icon icon="mdi:family-tree" class="text-zhu"></iconify-icon>' + gLabel(c) + '谱牒</a>' +
    (mine.length ? '<span class="text-[12px] text-ink-400">与本家' + mine.map(function (k) { return k.name; }).join('、') + '年貌相当</span>' : '');
  document.getElementById('pBox').innerHTML = board({
    side: gLabel(c) + ' · 人物',
    fig: fig(p.name.charAt(p.name.length - 1), color, p.name, gLabel(c) + ' · ' + idLabel(p).replace('〔考〕', '')),
    left: row('姓名', p.name + (p.zi ? '<span class="ml-2 text-[12px] text-ink-400">字' + p.zi + '</span>' : '')) + row('年龄', a + ' 岁') + row('身份', idLabel(p)) +
      row('容貌', gv(p.rong, p.sex === '女' ? W.rongF : W.rongM)) + row('才智', gv(p.zhi, W.zhi)) + row('才艺', gv(p.yi, W.yi)) + row('声望', gv(p.sheng, W.sheng)) + row('健康', gv(p.jian, W.jian)) + row('好感', gv(fav, W.fav)),
    right: row('世家', gLabel(c) + ' · ' + kindOf(c), 1) + row('门第', gradeWord(c), 1) + row('婚配', p.wed ? p.wed : (canWed(p) ? '<span class="text-zhu">待字可议</span>' : (p.role === 'kid' ? '未及婚龄' : '—')), 1),
    note: note,
    foot: ['亲属', fam.length ? fam.join('') : '<span class="text-ink-400">族中未录</span>'],
    acts: acts
  });
  const m = document.getElementById('pMask');
  m.classList.remove('hidden');
  m.classList.add('flex');
}
function closeP() {
  const m = document.getElementById('pMask');
  m.classList.add('hidden');
  m.classList.remove('flex');
}

renderTop(S);
renderMain();
const qP = new URLSearchParams(location.search).get('p');
if (qP && qP.split('_')[0] === curC) openP(qP);
