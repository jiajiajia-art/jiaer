const S = loadSave();
/* 旧存档补字段 */
if (!Array.isArray(S.kids)) S.kids = [];
if (!S.asks) S.asks = [];
if (!S.flags) S.flags = {};
if (!S.clans) S.clans = {};
if (typeof S.turn !== 'number') S.turn = 1;
Object.keys(CLAN_MIN).forEach(function (c) {
  if (c !== S.house && !S.clans[c]) S.clans[c] = { rel: c === S.natal ? 72 : 45 };
});
S.kids.forEach(function (k) {
  fillKid(S, k);
  ['jing', 'tan', 'shu', 'yi'].forEach(function (f) { if (typeof k[f] !== 'number') k[f] = 0; });
  if (typeof k.age !== 'number') k.age = 0;
  if (!k.title) k.title = (k.di ? '嫡' : '庶') + (k.sex === '女' ? '女' : '子');
});
saveGame(S);

/* ===== 家族人生逻辑（与日程页、纪事页一致） ===== */
function kidAvg(k) { return (k.jing + k.tan + k.shu + k.yi) / 4; }
function life(k, x, tag) {
  if (!k.life) k.life = [];
  k.life.unshift({ t: yearStr(S.year), age: k.age, x: x });
  if (k.life.length > 30) k.life.length = 30;
  chronAdd(S, k.name + '：' + x, tag || '子孙');
}
function clanLabel(c) { return c && CLAN_MIN[c] ? CLAN_MIN[c][1] + CLAN_MIN[c][0] + '氏' : '寒门'; }
function lordOn() { return S.lord.alive !== false; }
function marryKid(k, opt, how) {
  const heartMatch = !!(k.heart && (opt.heart || (opt.clan && k.heart.clan === opt.clan)));
  let marr;
  if (heartMatch) {
    marr = '相得';
    k.bond = clamp(k.bond + 10);
  } else if (k.heart) {
    k.bond = clamp(k.bond - (how === 'mother' ? 14 : 6));
    if (k.trait === '倔强' && Math.random() < 0.45) {
      k.waitTo = k.age + 2;
      if (opt.clan && S.clans[opt.clan]) S.clans[opt.clan].rel = clamp(S.clans[opt.clan].rel - 6);
      life(k, '闻许婚' + opt.who + '，闭门绝食三日，誓不肯从。家中终是心软，婚议暂罢。心里仍念着' + k.heart.who + '。', '婚');
      return { ok: false, t: k.name + '性子倔强，闭门绝食三日不肯应婚。' + opt.who + '一家颇觉失了颜面，此婚暂罢。' };
    }
    marr = (k.trait === '多情' || Math.random() < 0.4) ? '怨偶' : '相敬';
  } else {
    marr = (k.yi + k.shu) / 2 + Math.random() * 40 > 55 ? '相得' : '相敬';
  }
  k.spouse = opt.who + (opt.clan ? '（' + clanLabel(opt.clan) + '）' : (opt.low ? '（出身寒微）' : ''));
  k.marr = marr;
  const old = k.heart;
  k.heart = null;
  k.heartKnown = false;
  if (k.sex === '女') k.away = true;
  else k.wife = { name: opt.clan ? CLAN_MIN[opt.clan][0] + '氏' : opt.who, clan: opt.clan || null, yuan: marr === '怨偶' ? 40 : 20, age: Math.max(14, k.age - 2) };
  if (opt.clan && S.clans[opt.clan]) S.clans[opt.clan].rel = clamp(S.clans[opt.clan].rel + 15);
  if (opt.low) { S.me.xian = clamp(S.me.xian - 8); S.me.wei = clamp(S.me.wei - 3); }
  const byTxt = how === 'lord' ? '郎君作主，' : (how === 'elder' ? '族中尊长作主，' : (how === 'heart' ? '顺其心意，' : '女君择定，'));
  const txt = byTxt + (k.sex === '女' ? '嫁与' : '娶') + k.spouse + '。夫妇' + (marr === '相得' ? '相得，琴瑟和鸣' : (marr === '相敬' ? '相敬如宾' : '貌合神离')) + (old && !heartMatch ? '；旧日心上人' + old.who + '，从此只作一场旧梦' : '') + (opt.low ? '；士林有“婚宦失类”之讥' : '') + '。';
  life(k, txt, '婚');
  return { ok: true, t: k.name + '：' + txt };
}
/* ===== 家族人生逻辑结束 ===== */

/* ===== 婚配：门第与六礼 ===== */
// 门第高下（王谢为首，庾桓郗次之；吴姓顾陆与侨姓次门相埒，虞氏稍逊）〔考〕
const GRADE = { wang: 5, xie: 5, yu: 4, huan: 4, xi: 4, gu: 4, lu: 4, yu2: 3 };
const QIAO = ['wang', 'xie', 'yu', 'huan', 'xi'];
const LESSER = [{ id: 'ji', n: '丹阳纪氏' }, { id: 'shen', n: '吴兴沈氏' }];
const LIULI = [
  ['纳采', '遣冰人执雁往女家，致意求婚'],
  ['问名', '问女之名与生辰，归而告庙'],
  ['纳吉', '卜于家庙，得吉兆，复告女家'],
  ['纳征', '致聘财束帛，婚约乃成'],
  ['请期', '择吉日，请女家允其期'],
  ['亲迎', '新婿亲往迎之，奠雁而归']
];
const GIFTS = {
  hou: { n: '厚礼', c: 100, d: '束帛俪皮俱备，两家生光' },
  ru: { n: '如礼', c: 50, d: '依礼而行，不丰不俭' },
  bo: { n: '薄礼', c: 15, d: '聊备其数，恐遭人讥俭' }
};
const NAJI = 10;

function mAge(k) { return k.sex === '男' ? 17 : 14; }
function kidChar(k) { return k.name.length > 1 ? k.name.charAt(1) : k.name; }
function marryAsk(k) { return S.asks.find(function (a) { return a.kind === 'marry' && a.kid === k.id; }); }
function stateOf(k) {
  if (k.alive === false) return { c: 'dead', t: '已殁' };
  if (k.spouse) return { c: 'wed', t: '已婚配' };
  if (k.age < mAge(k)) return { c: 'young', t: '年未及婚' };
  if (k.age > 40) return { c: 'old', t: '年长不复议婚' };
  if (k.waitTo && k.age < k.waitTo) return { c: 'wait', t: '婚议暂罢，' + k.waitTo + '岁后再议' };
  return { c: 'ok', t: '待字可议' };
}
function eligible() {
  return S.kids.filter(function (k) { const c = stateOf(k).c; return c === 'ok' || c === 'wait'; });
}
function quality(k) { return kidAvg(k) + (k.di ? 10 : 0) + S.me.xian * 0.2; }
function qualWord(q) { return q >= 65 ? '才貌俱佳，门户之望' : (q >= 50 ? '中人之选，尚称体面' : (q >= 35 ? '才具平平' : '声名未彰')); }
function gradeWord(c) {
  const d = (GRADE[S.house] || 4) - (GRADE[c] || 4);
  return d > 0 ? '门第稍逊于本家' : (d < 0 ? '门第高于本家' : '门当户对');
}
function chance(k, c) {
  let p = 0.3 + (S.clans[c].rel - 45) / 100 + (quality(k) - 45) / 100 + ((GRADE[S.house] || 4) - (GRADE[c] || 4)) * 0.12 + (k.di ? 0.05 : -0.12) + (k.divorced ? -0.1 : 0);
  return Math.max(0.05, Math.min(0.92, p));
}
function chanceWord(p) { return p >= 0.65 ? '冰人看好' : (p >= 0.4 ? '尚可一试' : (p >= 0.2 ? '恐难允准' : '几无可能')); }
function suitorName(k, c) {
  if (k.heart && k.heart.clan === c) return k.heart.who;
  return CLAN_MIN[c][0] + '家' + pickOne(['二', '三', '四', '五', '六', '七']) + (k.sex === '男' ? '娘' : '郎');
}
/* 世家谱（clans.html 生成的 S.gentry）：遣媒时优先就对方待字儿女择年貌相当者 */
function gentryPick(k, c) {
  const cl = S.gentry && S.gentry.clans && S.gentry.clans[c];
  if (!cl || !Array.isArray(cl.people)) return null;
  const sex = k.sex === '男' ? '女' : '男';
  const list = cl.people.filter(function (p) {
    if (!p.alive || p.role !== 'kid' || p.wed || p.sex !== sex) return false;
    const a = S.year - p.by;
    return (sex === '男' ? (a >= 17 && a <= 30) : (a >= 14 && a <= 24)) && Math.abs(a - k.age) <= 8;
  });
  if (!list.length) return null;
  list.sort(function (x, y) { return Math.abs(S.year - x.by - k.age) - Math.abs(S.year - y.by - k.age); });
  return pickOne(list.slice(0, 2));
}
function gentryWed(c, gid, k) {
  const cl = S.gentry && S.gentry.clans && S.gentry.clans[c];
  const p = cl && Array.isArray(cl.people) ? cl.people.find(function (x) { return x.id === gid; }) : null;
  if (!p) return;
  p.wed = (p.sex === '女' ? '适' : '娶') + clanLabel(S.house) + k.name;
  p.wedC = S.house;
}
function newAsk(k) {
  const a = { kind: 'marry', kid: k.id, opts: [], id: 'a' + S.turn + '_' + Math.floor(Math.random() * 10000), y: S.year };
  S.asks.push(a);
  return a;
}

let cur = new URLSearchParams(location.search).get('id');
if (!cur || !K(S, cur)) {
  const first = eligible()[0];
  cur = first ? first.id : null;
}

/* ===== 左栏 ===== */
function renderNav() {
  const box = document.getElementById('matchNav');
  const el = eligible();
  document.getElementById('matchCnt').textContent = el.length ? el.length + ' 人待字' : '';
  const young = S.kids.filter(function (k) { return stateOf(k).c === 'young' && k.age >= 8; }).sort(function (a, b) { return (mAge(a) - a.age) - (mAge(b) - b.age); });
  const wed = S.kids.filter(function (k) { return k.alive !== false && k.spouse; });
  let html = '';
  if (!el.length) {
    html += '<div class="p-3 text-[12px] text-ink-400 leading-relaxed flex items-start gap-2"><iconify-icon icon="mdi:flower-outline" class="text-[18px] text-dai shrink-0"></iconify-icon><span>眼下无待字之人。男十七、女十四，方可议婚。</span></div>';
  } else {
    html += el.map(function (k) {
      const on = k.id === cur;
      const st = stateOf(k);
      const a = marryAsk(k);
      return '<button onclick="pickKid(\'' + k.id + '\')" class="w-full flex items-center gap-2 p-2 rounded-[3px] text-left ' + (on ? 'bg-ink text-paper-light' : 'hover:bg-ink/5') + '"><span class="w-8 h-8 shrink-0 rounded-full ' + (k.di ? 'bg-zhu' : 'bg-ink-400') + ' text-paper-light grid place-items-center font-kai">' + kidChar(k) + '</span><span class="flex-1 min-w-0"><b class="text-[14px]">' + k.name + '</b><span class="block text-[11px] truncate ' + (on ? 'text-paper-dark' : 'text-ink-400') + '">' + k.title + ' · ' + k.age + '岁 · ' + (st.c === 'wait' ? '婚议暂罢' : (a ? '冰人候复' : '待字')) + '</span></span>' + (a ? '<iconify-icon icon="mdi:ring" class="text-zhu shrink-0" title="有婚议待决"></iconify-icon>' : '') + '</button>';
    }).join('');
  }
  if (young.length) {
    html += '<p class="px-2 pt-3 text-[11px] text-ink-400 tracking-[0.3em]">将及婚龄</p><div class="px-2 space-y-1">' + young.slice(0, 6).map(function (k) {
      return '<a href="kid.html?id=' + encodeURIComponent(k.id) + '" class="flex items-center justify-between text-[12px] text-ink-600 hover:text-zhu"><span>' + k.name + ' · ' + k.title + '</span><span class="text-ink-400">再' + cn(mAge(k) - k.age) + '年</span></a>';
    }).join('') + '</div>';
  }
  if (wed.length) {
    html += '<p class="px-2 pt-3 text-[11px] text-ink-400 tracking-[0.3em]">已成婚配</p><div class="px-2 space-y-1">' + wed.slice(0, 8).map(function (k) {
      return '<a href="kid.html?id=' + encodeURIComponent(k.id) + '" class="block text-[12px] text-ink-600 hover:text-zhu truncate">' + k.name + (k.sex === '女' ? ' 嫁 ' : ' 娶 ') + k.spouse + '</a>';
    }).join('') + '</div>';
  }
  box.innerHTML = html;
}
function pickKid(id) {
  cur = id;
  try { history.replaceState(null, '', 'match.html?id=' + encodeURIComponent(id)); } catch (e) {}
  renderNav();
  renderDetail();
  document.getElementById('matchDetail').scrollTop = 0;
}

/* ===== 右栏 ===== */
function liuliStrip(active) {
  return '<div class="grid grid-cols-6 gap-2">' + LIULI.map(function (r, i) {
    const on = active !== undefined && i <= active;
    return '<div class="relative p-2.5 rounded-[3px] border ' + (on ? 'border-zhu bg-zhu/5' : 'border-ink/15 bg-paper') + '"><p class="flex items-center gap-1.5"><span class="w-5 h-5 rounded-full ' + (on ? 'bg-zhu' : 'bg-ink-400') + ' text-paper-light grid place-items-center text-[11px]">' + cn(i + 1) + '</span><b class="font-kai text-[16px]">' + r[0] + '</b></p><p class="mt-1 text-[11px] text-ink-400 leading-snug">' + r[1] + '</p></div>';
  }).join('') + '</div>';
}
function meterS(label, v, color) {
  return '<div><div class="flex justify-between text-[12px]"><span class="text-ink-600">' + label + '</span><b>' + Math.round(v) + '</b></div><div class="mt-1 h-1.5 bg-ink/10 rounded-full overflow-hidden"><div class="h-full ' + color + '" style="width:' + Math.max(0, Math.min(100, v)) + '%"></div></div></div>';
}
function renderEmpty() {
  const young = S.kids.filter(function (k) { return stateOf(k).c === 'young'; });
  const sub = !S.kids.length ? '府中尚无一儿半女。待子嗣降生成人，冰人自会登门。' : (young.length ? '膝下儿女尚未到议婚之年（男十七、女十四）。届时冰人登门，亦可由女君主动遣媒。' : '儿女皆已婚配或不在议婚之列。孙辈成人后，亦可于此为其议婚。');
  document.getElementById('matchDetail').innerHTML = '<div class="h-full flex items-center justify-center p-8"><div class="max-w-[560px] text-center">' +
    '<div class="mx-auto w-[120px] h-[120px] rounded-full bg-gradient-to-b from-[#e3d5b5] to-[#cdbb93] grid place-items-center ring-4 ring-paper-light"><iconify-icon icon="mdi:ring" class="text-[56px] text-zhu"></iconify-icon></div>' +
    '<h2 class="mt-5 font-kai text-[30px] tracking-[0.2em]">红 笺 未 启</h2>' +
    '<p class="mt-3 text-[14px] text-ink-600 leading-[1.9]">' + sub + '<br>婚姻论门第，士庶不婚；六礼备而后成。</p>' +
    (young.length ? '<p class="mt-3 text-[13px] text-ink-400">将及婚龄：' + young.slice(0, 5).map(function (k) { return k.name + '（' + k.age + '岁）'; }).join('、') + '</p>' : '') +
    '<div class="mt-6 flex justify-center gap-2"><a href="kid.html" class="inline-flex items-center gap-1 px-4 py-2 bg-ink text-paper-light rounded-[3px] text-[13px]"><iconify-icon icon="mdi:baby-face-outline"></iconify-icon>看子嗣名录</a><a href="schedule.html" class="inline-flex items-center gap-1 px-4 py-2 border border-ink/30 rounded-[3px] text-[13px]"><iconify-icon icon="mdi:calendar-clock"></iconify-icon>去安排本旬日程</a></div></div></div>';
}
function renderDetail() {
  const k = cur ? K(S, cur) : null;
  if (!k) { renderEmpty(); return; }
  const st = stateOf(k);
  const can = st.c === 'ok';
  const a = marryAsk(k);
  const q = quality(k);
  const color = k.di ? 'bg-zhu' : 'bg-ink-400';

  let heart = '';
  if (k.heart && k.heartKnown) heart = '<p class="mt-2 text-[13px] text-zhu flex items-center gap-1"><iconify-icon icon="mdi:heart-half-full"></iconify-icon>心属 ' + k.heart.who + (k.heart.low ? '（出身寒微，士庶不婚，恐招物议）' : '（' + clanLabel(k.heart.clan) + '）') + '</p>';
  else if (k.age >= 13) heart = '<p class="mt-2 text-[13px] text-ink-400 flex items-center gap-1"><iconify-icon icon="mdi:heart-outline"></iconify-icon>心事未明 · 亲近不足，不肯向女君吐露。许婚之后，其心意如何，非女君所能左右。</p>';

  let banner = '';
  if (!can) banner = '<div class="mt-4 p-3 rounded-[3px] bg-ink/5 border-l-4 border-ink-400 text-[13px] flex items-center gap-2"><iconify-icon icon="mdi:information-outline" class="text-[18px] text-ink-400"></iconify-icon><span class="flex-1">' + k.name + '：' + st.t + (st.c === 'young' ? '（' + (k.sex === '男' ? '男十七' : '女十四') + '而议）' : '') + '。此时不宜议婚。</span><a href="kid.html?id=' + encodeURIComponent(k.id) + '" class="text-zhu underline">看子嗣详情</a></div>';
  else if (a && S.year - a.y >= 1) banner = '<div class="mt-4 p-3 rounded-[3px] bg-zhu/5 border-l-4 border-zhu text-[13px] flex items-center gap-2"><iconify-icon icon="mdi:alert-circle-outline" class="text-[18px] text-zhu"></iconify-icon><span class="flex-1">冰人已候经年。再拖延至岁末，' + (lordOn() ? '郎君' : '族中尊长') + '便要替女君作主，许以首选之家。</span></div>';

  // 冰人登门
  let askHtml = '';
  if (a && a.opts && a.opts.length) {
    askHtml = a.opts.map(function (o, i) {
      const rel = o.clan && S.clans[o.clan] ? relName(S.clans[o.clan].rel) : '无旧';
      return '<div class="p-3 rounded-[3px] border ' + (o.mine ? 'border-zhu/40 bg-zhu/5' : 'border-ink/15 bg-paper-light/60') + ' flex items-center gap-3">' +
        '<div class="w-9 h-9 rounded-full ' + (o.clan ? (QIAO.indexOf(o.clan) >= 0 ? 'bg-ink' : 'bg-dai') : 'bg-ink-400') + ' text-paper-light grid place-items-center font-kai shrink-0">' + (o.clan ? CLAN_MIN[o.clan][0] : '士') + '</div>' +
        '<div class="flex-1 min-w-0"><p class="text-[14px]"><b>' + o.who + '</b><span class="ml-2 text-[12px] text-ink-400">' + (o.clan ? clanLabel(o.clan) + ' · ' + (QIAO.indexOf(o.clan) >= 0 ? '侨姓' : '吴姓') + ' · 两家' + rel : '次等士族') + '</span></p><p class="text-[12px] text-ink-600 truncate">' + (i === 0 ? '<span class="text-zhu">【首选】</span>' : '') + (o.note || '') + '</p></div>' +
        '<button ' + (can ? '' : 'disabled ') + 'onclick="openRite(\'' + k.id + '\',\'p\',' + i + ')" class="shrink-0 px-3 py-1.5 rounded-[3px] bg-ink text-paper-light text-[12px] disabled:opacity-40 disabled:cursor-not-allowed">许婚 · 行六礼</button></div>';
    }).join('');
    askHtml += '<p class="text-[11px] text-ink-400 leading-relaxed">首选之家即迟迟不决时，' + (lordOn() ? '郎君' : '族中尊长') + '代为许婚的人家。</p>';
  } else {
    askHtml = '<div class="p-4 rounded-[3px] border border-dashed border-ink/20 text-[13px] text-ink-400 leading-relaxed flex items-start gap-2"><iconify-icon icon="mdi:email-outline" class="text-[18px] shrink-0"></iconify-icon><span>尚无冰人登门。岁序更替，冰人自会上门；亦可由女君主动遣媒，向相宜之家纳采。</span></div>';
  }
  let extra = '';
  if (k.heart && k.heartKnown) extra += '<button ' + (can ? '' : 'disabled ') + 'onclick="openRite(\'' + k.id + '\',\'h\',0)" class="text-left px-3 py-2 rounded-[3px] border border-zhu/50 bg-zhu/5 hover:border-zhu disabled:opacity-40 disabled:cursor-not-allowed"><b class="text-[13px] block">顺其心意 · 许' + k.heart.who + '</b><span class="text-[11px] text-ink-400 block mt-[2px]">' + (k.heart.low ? '儿女得遂所愿；士庶通婚，士林或讥“婚宦失类”，贤名与威望将损' : '儿女得遂所愿，夫妇多半相得') + '</span></button>';
  if (a) extra += '<button ' + (can ? '' : 'disabled ') + 'onclick="waitAsk(\'' + k.id + '\')" class="text-left px-3 py-2 rounded-[3px] border border-ink/20 bg-paper/60 hover:border-ink/60 disabled:opacity-40 disabled:cursor-not-allowed"><b class="text-[13px] block">暂缓一年</b><span class="text-[11px] text-ink-400 block mt-[2px]">冰人怏怏而去，提亲诸家略有不快</span></button>';
  if (extra) askHtml += '<div class="grid grid-cols-2 gap-2">' + extra + '</div>';

  // 遣媒求亲
  const sentThis = k.mtTurn === S.turn;
  const noList = (k.mtNo && k.mtNo.y === S.year) ? k.mtNo.c : [];
  const inAsk = a ? a.opts.map(function (o) { return o.clan; }) : [];
  const rows = Object.keys(S.clans).filter(function (c) { return CLAN_MIN[c]; }).map(function (c) {
    const rel = S.clans[c].rel;
    const p = chance(k, c);
    let why = '', off = !can || sentThis || S.me.zi < NAJI;
    if (rel < 20) { why = '两家结怨，不通婚姻'; off = true; }
    else if (inAsk.indexOf(c) >= 0) { why = '已有婚议在前'; off = true; }
    else if (noList.indexOf(c) >= 0) { why = '今岁已婉辞'; off = true; }
    const isHeart = k.heart && k.heartKnown && k.heart.clan === c;
    return '<div class="flex items-center gap-3 py-2 border-b border-dashed border-ink/10 last:border-b-0">' +
      '<span class="w-8 h-8 rounded-full ' + (QIAO.indexOf(c) >= 0 ? 'bg-ink' : 'bg-dai') + ' text-paper-light grid place-items-center font-kai shrink-0">' + CLAN_MIN[c][0] + '</span>' +
      '<div class="flex-1 min-w-0"><p class="text-[13px]"><a href="clan.html?c=' + c + '" title="看此家谱牒" class="hover:text-zhu underline decoration-dotted decoration-ink/30"><b>' + clanLabel(c) + '</b></a><span class="ml-1.5 text-[11px] px-1.5 rounded-[2px] ' + (QIAO.indexOf(c) >= 0 ? 'bg-ink/10' : 'bg-dai/10 text-dai') + '">' + (QIAO.indexOf(c) >= 0 ? '侨姓' : '吴姓') + '</span>' + (c === S.natal ? '<span class="ml-1 text-[11px] text-jin">女君本家</span>' : '') + (isHeart ? '<span class="ml-1 text-[11px] text-zhu">心上人之家</span>' : '') + '</p>' +
      '<p class="text-[11px] text-ink-400">两家' + relName(rel) + ' · ' + gradeWord(c) + ' · ' + (why ? '<span class="text-zhu">' + why + '</span>' : chanceWord(p)) + '</p></div>' +
      '<button ' + (off ? 'disabled ' : '') + 'onclick="sendMei(\'' + k.id + '\',\'' + c + '\')" class="shrink-0 px-2.5 py-1 rounded-[3px] border border-ink/30 hover:border-ink text-[12px] disabled:opacity-40 disabled:cursor-not-allowed">遣媒纳采</button></div>';
  }).join('');
  const lesserOff = !can || sentThis;
  const lesser = '<div class="flex items-center gap-3 py-2">' +
    '<span class="w-8 h-8 rounded-full bg-ink-400 text-paper-light grid place-items-center font-kai shrink-0">士</span>' +
    '<div class="flex-1 min-w-0"><p class="text-[13px]"><b>次等士族</b><span class="ml-1.5 text-[11px] text-ink-400"><a href="clan.html?c=ji" class="hover:text-zhu">丹阳纪氏</a> · <a href="clan.html?c=shen" class="hover:text-zhu">吴兴沈氏</a></span></p><p class="text-[11px] text-ink-400">门第稍逊，求之必允；高门或微有议论</p></div>' +
    '<button ' + (lesserOff ? 'disabled ' : '') + 'onclick="sendMei(\'' + k.id + '\',\'lesser\')" class="shrink-0 px-2.5 py-1 rounded-[3px] border border-ink/30 hover:border-ink text-[12px] disabled:opacity-40 disabled:cursor-not-allowed">遣媒纳采</button></div>';

  document.getElementById('matchDetail').innerHTML = '<div class="p-6">' +
    '<div class="flex gap-5 items-start">' +
      '<div class="w-[96px] h-[96px] shrink-0 rounded-full ' + color + ' grid place-items-center font-kai text-[44px] text-paper-light ring-4 ring-paper">' + kidChar(k) + '</div>' +
      '<div class="flex-1 min-w-0">' +
        '<div class="flex items-center gap-2 flex-wrap"><h2 class="font-kai text-[30px] mr-1">' + k.name + (k.ming ? '<span class="text-[15px] text-ink-400">（名' + k.ming + '）</span>' : '') + '</h2>' +
          '<span class="px-2 py-[2px] ' + color + ' text-paper-light text-[12px] rounded-[2px]">' + (k.di ? '嫡出' : '庶出') + '</span>' +
          '<span class="px-2 py-[2px] border border-ink/30 text-[12px] rounded-[2px]">' + k.title + ' · ' + k.age + '岁</span>' +
          '<span class="px-2 py-[2px] bg-dai/10 text-dai text-[12px] rounded-[2px]">' + k.trait + '</span>' +
          '<span class="px-2 py-[2px] text-[12px] rounded-[2px] ' + (can ? 'bg-zhu/10 text-zhu' : 'bg-ink/10 text-ink-600') + '">' + st.t + '</span>' +
          (k.divorced ? '<span class="px-2 py-[2px] bg-ink/10 text-[12px] rounded-[2px]">曾离绝</span>' : '') +
        '</div>' +
        '<p class="text-[13px] text-ink-600 mt-1">' + (k.father != null ? '孙辈 · 女君以祖母之尊主持其婚事' : '本房' + (k.sex === '男' ? '郎君' : '女郎')) + ' · 门户之评：<b class="text-ink">' + qualWord(q) + '</b> · 本家' + clanLabel(S.house) + '</p>' +
        '<div class="mt-3 grid grid-cols-4 gap-x-5">' + meterS('才学均值', kidAvg(k), 'bg-ink') + meterS('仪容', k.yi, 'bg-zhu') + meterS('书法', k.shu, 'bg-jin') + meterS('与女君亲近', k.bond, 'bg-zhu-light') + '</div>' +
        heart +
      '</div>' +
    '</div>' +
    banner +
    '<div class="mt-5 grid grid-cols-[1fr_400px] gap-4">' +
      '<div class="p-4 rounded-[4px] bg-paper border border-ink/10"><p class="font-kai text-[18px] flex items-center gap-2"><iconify-icon icon="mdi:email-heart-outline" class="text-zhu"></iconify-icon>冰人登门 · 婚议待决' + (a ? '<span class="ml-auto text-[11px] font-song text-ink-400">' + yearStr(a.y) + '起</span>' : '') + '</p><div class="mt-3 space-y-2">' + askHtml + '</div></div>' +
      '<div class="p-4 rounded-[4px] bg-paper border border-ink/10"><p class="font-kai text-[18px] flex items-center gap-2"><iconify-icon icon="mdi:account-tie-voice-outline" class="text-zhu"></iconify-icon>遣媒求亲<a href="clans.html" class="ml-2 text-[11px] font-song text-zhu underline">看诸家人物</a><span class="ml-auto text-[11px] font-song text-ink-400">纳采之礼 ' + NAJI + ' 缗 · 每旬一遣</span></p>' +
        '<p class="mt-1 text-[11px] text-ink-400 leading-relaxed">' + (sentThis ? '<span class="text-zhu">本旬冰人已出，待下旬再遣。</span>' : '允与不允，由对方家长定夺；同姓不婚，故不向本家' + CLAN_MIN[S.house][0] + '氏求亲。') + '</p>' +
        '<div class="mt-1">' + rows + lesser + '</div></div>' +
    '</div>' +
    '<div class="mt-4 p-4 rounded-[4px] bg-paper border border-ink/10"><p class="font-kai text-[18px] flex items-center gap-2"><iconify-icon icon="mdi:scroll-text-outline" class="text-zhu"></iconify-icon>六礼<span class="ml-2 text-[11px] font-song text-ink-400">许婚后依次而行；东晋士族婚仪大体承《仪礼·士昏礼》，繁简随家〔考〕</span></p><div class="mt-3">' + liuliStrip() + '</div></div>' +
    '<div class="mt-3 flex justify-end gap-2"><a href="kid.html?id=' + encodeURIComponent(k.id) + '" class="inline-flex items-center gap-1 px-4 py-2 border border-ink/30 rounded-[3px] text-[13px]"><iconify-icon icon="mdi:baby-face-outline"></iconify-icon>看' + k.name + '详情</a><a href="chronicle.html" class="inline-flex items-center gap-1 px-4 py-2 border border-ink/30 rounded-[3px] text-[13px]"><iconify-icon icon="mdi:script-text-outline"></iconify-icon>往纪事看待决家事</a></div>' +
  '</div>';
}

/* ===== 动作 ===== */
function sendMei(id, c) {
  const k = K(S, id);
  if (!k || stateOf(k).c !== 'ok' || k.mtTurn === S.turn) return;
  let a = marryAsk(k);
  let t = '';
  k.mtTurn = S.turn;
  if (c === 'lesser') {
    const l = pickOne(LESSER);
    const opt = { clan: null, who: l.n + (k.sex === '男' ? '之女' : '之子'), note: '女君遣媒所求，次等士族，对方欣然允婚', mine: true };
    if (!a) a = newAsk(k);
    a.opts.unshift(opt);
    t = '女君遣冰人往' + l.n + '为' + k.name + '求亲。对方喜出望外，当即允婚，待行六礼。';
    life(k, '女君遣冰人往' + l.n + '求亲，对方允之，待行六礼。', '婚');
    addLog(S, t);
    saveGame(S);
    showResult('遣媒纳采', t, k, true);
    return;
  }
  if (!S.clans[c] || !CLAN_MIN[c] || S.clans[c].rel < 20 || S.me.zi < NAJI) return;
  S.me.zi = Math.max(0, S.me.zi - NAJI);
  const p = chance(k, c);
  if (Math.random() < p) {
    const gp = (k.heart && k.heart.clan === c) ? null : gentryPick(k, c);
    const who = gp ? gp.name : suitorName(k, c);
    if (!a) a = newAsk(k);
    a.opts = a.opts.filter(function (o) { return o.clan !== c; });
    a.opts.unshift({ clan: c, who: who, gid: gp ? gp.id : undefined, note: '女君遣媒所求，' + clanLabel(c) + '已允问名' + (gp ? '（' + (S.year - gp.by) + '岁，性' + gp.trait + '）' : ''), mine: true });
    t = '女君执雁遣媒，往' + clanLabel(c) + '为' + k.name + '求' + who + '。对方家长允之，问名已毕，待女君定夺。';
    life(k, '女君遣冰人往' + clanLabel(c) + '求亲，对方允之，待行六礼。', '婚');
    addLog(S, t);
    saveGame(S);
    showResult('遣媒纳采', t, k, true);
  } else {
    S.clans[c].rel = clamp(S.clans[c].rel - 3);
    if (!k.mtNo || k.mtNo.y !== S.year) k.mtNo = { y: S.year, c: [] };
    k.mtNo.c.push(c);
    const why = (GRADE[c] || 4) > (GRADE[S.house] || 4) ? '自矜门高' : (S.clans[c].rel < 40 ? '两家交情尚浅' : (k.di ? '家中已有属意之人' : '嫌其庶出'));
    t = clanLabel(c) + '受了雁礼，却以“' + (k.sex === '男' ? '小女年幼' : '小儿未立') + '”婉辞。冰人私下道：对方' + why + '。';
    chronAdd(S, '为' + k.name + '向' + clanLabel(c) + '求亲，对方婉辞。', '人情');
    addLog(S, t);
    saveGame(S);
    showResult('婉辞', t, k, false);
  }
}
function waitAsk(id) {
  const k = K(S, id);
  const a = k ? marryAsk(k) : null;
  if (!a) return;
  k.waitTo = k.age + 1;
  a.opts.forEach(function (o) { if (o.clan && S.clans[o.clan]) S.clans[o.clan].rel = clamp(S.clans[o.clan].rel - 2); });
  S.asks = S.asks.filter(function (x) { return x.id !== a.id; });
  const t = '你暂且按下' + k.name + '的婚事，冰人怏怏而去。';
  chronAdd(S, k.name + '：婚议暂缓一年，冰人怏怏而去。', '家');
  addLog(S, t);
  saveGame(S);
  showResult('婚议暂缓', t, k, false);
}

let rite = null;
function openRite(id, kind, idx) {
  const k = K(S, id);
  if (!k || stateOf(k).c !== 'ok') return;
  let opt;
  if (kind === 'h') {
    if (!k.heart || !k.heartKnown) return;
    opt = { clan: k.heart.clan, who: k.heart.who, heart: true, low: k.heart.low };
  } else {
    const a = marryAsk(k);
    if (!a || !a.opts[idx]) return;
    opt = a.opts[idx];
  }
  rite = { id: id, kind: kind, idx: idx, opt: opt, gift: S.me.zi >= GIFTS.ru.c ? 'ru' : 'bo' };
  drawRite();
}
function setGift(g) { if (rite && GIFTS[g] && S.me.zi >= GIFTS[g].c) { rite.gift = g; drawRite(); } }
function drawRite() {
  const k = K(S, rite.id);
  const o = rite.opt;
  const giftWord = k.sex === '男' ? '聘财' : '妆奁';
  const gifts = Object.keys(GIFTS).map(function (g) {
    const G = GIFTS[g];
    const on = rite.gift === g;
    const off = S.me.zi < G.c;
    return '<button ' + (off ? 'disabled ' : '') + 'onclick="setGift(\'' + g + '\')" class="text-left px-3 py-2 rounded-[3px] border disabled:opacity-40 disabled:cursor-not-allowed ' + (on ? 'border-zhu bg-zhu/10' : 'border-ink/20 hover:border-ink/60') + '"><b class="text-[13px] block">' + G.n + ' · ' + G.c + ' 缗</b><span class="text-[11px] text-ink-400">' + G.d + '</span></button>';
  }).join('');
  const warn = o.low ? '<p class="mt-3 p-2 rounded-[3px] bg-zhu/5 border-l-4 border-zhu text-[12px] text-zhu">士庶不婚，此婚恐招“婚宦失类”之讥：女君贤名与威望将损。' + (k.sex === '男' ? '寒门之女入门，或只得以妾礼相待〔考〕，此处依其心意仍以正室论。' : '') + '</p>' : '';
  const heartWarn = (k.heart && !(o.heart || (o.clan && k.heart.clan === o.clan))) ? '<p class="mt-3 p-2 rounded-[3px] bg-ink/5 border-l-4 border-ink-400 text-[12px] text-ink-600">' + (k.heartKnown ? k.name + '心属' + k.heart.who + '，此婚非其所愿' : k.name + '似有心事未曾吐露') + '。肯不肯从、婚后和睦与否，由其自己。</p>' : '';
  document.getElementById('riteBox').innerHTML = '<div class="p-6">' +
    '<div class="flex items-center gap-2"><iconify-icon icon="mdi:ring" class="text-[24px] text-zhu"></iconify-icon><b class="font-kai text-[24px]">为' + k.name + '许婚</b><button onclick="closeRite()" class="ml-auto w-8 h-8 grid place-items-center rounded-[3px] hover:bg-ink/10" aria-label="关闭"><iconify-icon icon="mdi:close" class="text-[20px]"></iconify-icon></button></div>' +
    '<p class="mt-1 text-[13px] text-ink-600">' + (k.sex === '女' ? '嫁与 ' : '娶 ') + '<b class="text-ink">' + o.who + '</b>' + (o.clan ? '（' + clanLabel(o.clan) + '）' : (o.low ? '（出身寒微）' : '')) + ' · ' + (o.note || (o.heart ? '顺其心意' : '')) + '</p>' +
    '<div class="mt-4">' + liuliStrip(1) + '</div>' +
    '<p class="mt-4 font-kai text-[17px]">纳征 · 备' + giftWord + '<span class="ml-2 text-[12px] font-song text-ink-400">私库现有 ' + S.me.zi + ' 缗</span></p>' +
    '<div class="mt-2 grid grid-cols-3 gap-2">' + gifts + '</div>' +
    warn + heartWarn +
    '<div class="mt-5 flex justify-end gap-2"><button onclick="closeRite()" class="px-4 py-2 border border-ink/30 rounded-[3px] text-[13px]">再斟酌</button><button onclick="doRite()" class="inline-flex items-center gap-1 px-5 py-2 bg-zhu text-paper-light rounded-[3px] text-[13px]"><iconify-icon icon="mdi:calendar-heart"></iconify-icon>纳吉请期，择吉亲迎</button></div>' +
  '</div>';
  const m = document.getElementById('riteMask');
  m.classList.remove('hidden');
  m.classList.add('flex');
}
function doRite() {
  if (!rite) return;
  const k = K(S, rite.id);
  if (!k || stateOf(k).c !== 'ok') { closeRite(); return; }
  const a = marryAsk(k);
  const o = rite.opt;
  const G = GIFTS[rite.gift] || GIFTS.bo;
  const r = marryKid(k, o, rite.kind === 'h' ? 'heart' : 'mother');
  let t = r.t;
  if (r.ok) {
    S.me.zi = Math.max(0, S.me.zi - G.c);
    if (rite.gift === 'hou') {
      S.me.xian = clamp(S.me.xian + 2);
      if (o.clan && S.clans[o.clan]) S.clans[o.clan].rel = clamp(S.clans[o.clan].rel + 4);
      if (k.wife) k.wife.yuan = clamp((k.wife.yuan || 0) - 6);
      if (k.sex === '女') k.bond = clamp(k.bond + 3);
      t += '六礼丰备，' + (k.sex === '男' ? '聘财' : '妆奁') + '之盛，一时传为美谈。';
    } else if (rite.gift === 'bo') {
      S.me.xian = clamp(S.me.xian - 2);
      if (o.clan && S.clans[o.clan]) S.clans[o.clan].rel = clamp(S.clans[o.clan].rel - 3);
      if (k.wife) k.wife.yuan = clamp((k.wife.yuan || 0) + 6);
      t += (k.sex === '男' ? '聘财' : '妆奁') + '微薄，亲家面上不说，心下却有些计较。';
    }
    if (a && rite.kind === 'p') a.opts.forEach(function (x, i) { if (i !== rite.idx && x.clan && S.clans[x.clan]) S.clans[x.clan].rel = clamp(S.clans[x.clan].rel - 4); });
    if (o.gid && o.clan) gentryWed(o.clan, o.gid, k);
  }
  if (a) S.asks = S.asks.filter(function (x) { return x.id !== a.id; });
  addLog(S, t);
  saveGame(S);
  showResult(r.ok ? '六礼既成' : '婚议暂罢', t, k, r.ok);
}
function showResult(title, t, k, good) {
  rite = null;
  document.getElementById('riteBox').innerHTML = '<div class="p-8 text-center">' +
    '<div class="mx-auto w-[84px] h-[84px] rounded-full ' + (good ? 'bg-zhu' : 'bg-ink-400') + ' grid place-items-center ring-4 ring-paper"><iconify-icon icon="' + (good ? 'mdi:ring' : 'mdi:email-off-outline') + '" class="text-[40px] text-paper-light"></iconify-icon></div>' +
    '<h3 class="mt-4 font-kai text-[28px] tracking-[0.2em]">' + title + '</h3>' +
    '<p class="mt-3 text-[14px] text-ink-600 leading-[1.9] max-w-[560px] mx-auto">' + t + '</p>' +
    '<p class="mt-2 text-[12px] text-ink-400">此事已录入家族纪事。</p>' +
    '<div class="mt-6 flex justify-center gap-2"><a href="kid.html?id=' + encodeURIComponent(k.id) + '" class="inline-flex items-center gap-1 px-4 py-2 border border-ink/30 rounded-[3px] text-[13px]"><iconify-icon icon="mdi:baby-face-outline"></iconify-icon>看' + k.name + '详情</a><button onclick="closeRite()" class="inline-flex items-center gap-1 px-5 py-2 bg-ink text-paper-light rounded-[3px] text-[13px]"><iconify-icon icon="mdi:check"></iconify-icon>回婚配</button></div>' +
  '</div>';
  const m = document.getElementById('riteMask');
  m.classList.remove('hidden');
  m.classList.add('flex');
  renderTop(S);
}
function closeRite() {
  rite = null;
  const m = document.getElementById('riteMask');
  m.classList.add('hidden');
  m.classList.remove('flex');
  if (cur && K(S, cur) && stateOf(K(S, cur)).c !== 'ok' && stateOf(K(S, cur)).c !== 'wait') {
    const next = eligible()[0];
    if (next) cur = next.id;
  }
  renderTop(S);
  renderNav();
  renderDetail();
}

renderTop(S);
renderNav();
renderDetail();
