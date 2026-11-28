const S = loadSave();
if (!S.promoLog) S.promoLog = [];

const RANK_INFO = [
  { n: '婢', d: '家生或买入之奴婢，籍属主家', c: 'bg-ink-400' },
  { n: '御婢', d: '经郎君幸御之婢，身份仍为奴婢〔考〕', c: 'bg-ink-600' },
  { n: '侍妾', d: '已放免为良，侍奉巾栉', c: 'bg-jin' },
  { n: '良妾', d: '良家之女纳为妾，妾之极位〔考〕', c: 'bg-zhu' },
  { n: '媵', d: '女君随嫁之妹侄，位在诸妾之上', c: 'bg-dai' }
];

function alivePeople() { return S.people.filter(function (p) { return p.status !== 'gone'; }); }
function initial(p) { return p.name.charAt(p.name.length > 2 ? 0 : p.name.length - 1); }

/* 晋升所需 */
function reqOf(p) {
  const m = S.me;
  if (p.rank >= 4) return { to: null, note: '媵乃随嫁身份，不在妾列升黜之内。' };
  if (p.rank === 3) return { to: null, note: '良妾已为妾之极位；媵由随嫁而定，不可由妾晋入。〔考〕' };
  const to = p.rank + 1;
  const items = [];
  let cost = 0;
  if (p.rank === 0) {
    items.push({ t: '郎君之宠 ≥ 20（已得幸御）', ok: p.chong >= 20 });
    cost = 20;
  } else if (p.rank === 1) {
    items.push({ t: '郎君之宠 ≥ 40', ok: p.chong >= 40 });
    items.push({ t: '女君威望 ≥ 30（主持放良文书）', ok: m.wei >= 30 });
    cost = 60;
  } else {
    items.push({ t: '郎君之宠 ≥ 60', ok: p.chong >= 60 });
    items.push({ t: '怨气 < 70', ok: p.yuan < 70 });
    items.push({ t: '女君威望 ≥ 40', ok: m.wei >= 40 });
    if (p.origin.indexOf('伎') >= 0 || p.origin.indexOf('婢') >= 0) items.push({ t: '出身微贱，须阿家首肯（阿家 ≥ 50）', ok: m.jia >= 50 });
    cost = 100;
  }
  items.push({ t: '私库 ≥ ' + cost + ' 缗（礼物与文书之费）', ok: m.zi >= cost });
  const can = items.every(function (x) { return x.ok; });
  return { to: to, items: items, cost: cost, can: can };
}
function canDemote(p) { return p.rank >= 1 && p.rank <= 3 && S.me.wei >= 45; }

/* 郎君属意：宠最盛且达宠爱门槛者 */
function lordWish() {
  const th = [20, 40, 60];
  const c = alivePeople().filter(function (p) { return p.rank <= 2 && p.chong >= th[p.rank]; }).sort(function (a, b) { return b.chong - a.chong; });
  return c[0] || null;
}
function xunLeft() { return 3 - S.xun; }

let sel = (lordWish() || alivePeople().find(function (p) { return p.rank < 4; }) || alivePeople()[0] || {}).id;
(function () {
  const q = new URLSearchParams(location.search).get('id');
  if (q && alivePeople().some(function (p) { return p.id === q; })) sel = q;
})();

function renderStatus() {
  const el = document.getElementById('statusBar');
  const w = lordWish();
  const wishTxt = w ? '郎君属意 <b class="font-kai text-[15px]">' + w.call + '</b>，盼晋为' + RANKS[w.rank + 1] : '郎君暂无所请';
  if (S.promoReady) {
    el.className = 'relative z-10 shrink-0 mx-4 mt-3 px-4 py-2.5 rounded-[4px] flex items-center gap-3 bg-zhu text-paper-light';
    el.innerHTML = '<iconify-icon icon="mdi:seal-variant" class="text-[24px]"></iconify-icon>' +
      '<p class="font-kai text-[18px] tracking-[0.15em]">月终考课 · 已开</p>' +
      '<p class="text-[13px] opacity-90">本月女君可议一人升黜　·　' + wishTxt + '</p>' +
      '<p class="text-[12px] opacity-75 mt-0.5">位份无必须高低之说：抬举或压制妾室，各有其后续剧情，看你自己。</p>' +
      '<button onclick="skipMonth()" class="ml-auto px-4 py-1.5 border border-paper-light/60 rounded-[3px] text-[13px] hover:bg-paper-light/10">本月不议</button>';
  } else {
    el.className = 'relative z-10 shrink-0 mx-4 mt-3 px-4 py-2.5 rounded-[4px] flex items-center gap-3 bg-ink/5 border border-ink/15';
    el.innerHTML = '<iconify-icon icon="mdi:timer-sand" class="text-[22px] text-jin"></iconify-icon>' +
      '<p class="font-kai text-[18px] tracking-[0.15em]">考课未至</p>' +
      '<p class="text-[13px] text-ink-600">再结 <b class="text-zhu">' + xunLeft() + '</b> 旬至月终，方可议位　·　' + wishTxt + '</p>' +
      '<a href="schedule.html" class="ml-auto px-4 py-1.5 bg-ink text-paper-light rounded-[3px] text-[13px] flex items-center gap-1"><iconify-icon icon="mdi:calendar-clock"></iconify-icon>去排日程</a>';
  }
}

function renderLadder() {
  const ppl = alivePeople();
  let html = '<div class="flex items-center gap-3 p-2.5 rounded-[4px] bg-ink text-paper-light">' +
    '<span class="w-14 shrink-0 font-kai text-[20px] text-center text-jin">女君</span>' +
    '<span class="w-9 h-9 rounded-full bg-zhu grid place-items-center font-kai text-[16px]">' + CLAN_MIN[S.natal][0] + '</span>' +
    '<span class="text-[13px]">' + meName(S) + ' · 正室，主中馈</span></div>';
  for (let r = 4; r >= 0; r--) {
    const info = RANK_INFO[r];
    const here = ppl.filter(function (p) { return p.rank === r; });
    const chips = here.length ? here.map(function (p) {
      const on = p.id === sel;
      return '<button onclick="choose(\'' + p.id + '\')" class="flex items-center gap-1.5 pl-1 pr-2.5 py-1 rounded-full border transition ' + (on ? 'bg-ink text-paper-light border-ink' : 'bg-paper/70 border-ink/20 hover:border-ink/60') + '">' +
        '<span class="w-7 h-7 rounded-full ' + info.c + ' text-paper-light grid place-items-center font-kai text-[14px]">' + initial(p) + '</span>' +
        '<span class="text-[13px] font-semibold">' + p.call + '</span>' +
        (p.status === 'yuan' ? '<span class="text-[10px] px-1 rounded-[2px] bg-zhu text-paper-light">怨</span>' : '') + '</button>';
    }).join('') : '<span class="text-[12px] text-ink-200">— 虚位 —</span>';
    html += '<div class="flex items-center gap-3 p-2.5 rounded-[4px] bg-paper-light/80 border border-ink/10">' +
      '<div class="w-14 shrink-0 text-center"><p class="font-kai text-[19px]">' + info.n + '</p></div>' +
      '<div class="flex-1 min-w-0"><div class="flex flex-wrap gap-1.5">' + chips + '</div><p class="mt-1 text-[11px] text-ink-400">' + info.d + '</p></div></div>';
  }
  document.getElementById('ladder').innerHTML = html;
}

function bar(label, v, color) {
  return '<div class="flex items-center gap-2 text-[12px]"><span class="w-8 text-ink-400">' + label + '</span><div class="flex-1 h-2 bg-ink/10 rounded-full overflow-hidden"><div class="h-full ' + color + '" style="width:' + v + '%"></div></div><span class="w-7 text-right">' + v + '</span></div>';
}

function renderDetail() {
  const el = document.getElementById('detail');
  const p = P(S, sel);
  if (!p) { el.innerHTML = '<p class="text-[13px] text-ink-400">后宅无人可议。</p>'; return; }
  const info = RANK_INFO[p.rank];
  const rq = reqOf(p);
  const w = lordWish();
  let html = '<div class="flex gap-4">' +
    '<span class="w-16 h-16 shrink-0 rounded-full ' + info.c + ' text-paper-light grid place-items-center font-kai text-[30px]">' + initial(p) + '</span>' +
    '<div class="flex-1 min-w-0"><div class="flex items-center gap-2"><b class="font-kai text-[24px]">' + p.name + '</b><span class="text-[12px] text-ink-400">称「' + p.call + '」</span>' +
    '<span class="text-[12px] px-2 py-[1px] border border-zhu text-zhu rounded-[2px]">' + RANKS[p.rank] + '</span>' +
    (w && w.id === p.id ? '<span class="text-[11px] px-1.5 py-[1px] bg-zhu text-paper-light rounded-[2px] flex items-center gap-0.5"><iconify-icon icon="mdi:heart"></iconify-icon>郎君属意</span>' : '') + '</div>' +
    '<p class="text-[12px] text-ink-600 mt-1">' + p.role + '</p><p class="text-[12px] text-ink-400">' + p.origin + '</p></div></div>' +
    '<div class="mt-3 grid grid-cols-3 gap-3">' + bar('宠爱', p.chong, 'bg-zhu') + bar('怨气', p.yuan, 'bg-ink-600') + bar('野心', p.ye, 'bg-jin') + '</div>' +
    '<p class="mt-2 text-[12px] text-dai flex items-start gap-1"><iconify-icon icon="mdi:heart-broken-outline" class="mt-[2px]"></iconify-icon>心结：' + p.knot + '</p>';

  // 晋升
  html += '<div class="mt-4 p-3 rounded-[4px] border border-dashed border-ink/25">';
  if (!rq.to) {
    html += '<p class="font-kai text-[17px] flex items-center gap-1"><iconify-icon icon="mdi:stairs-up" class="text-ink-200"></iconify-icon>不可再晋</p><p class="mt-1 text-[12px] text-ink-600">' + rq.note + '</p>';
  } else {
    html += '<div class="flex items-center gap-2"><iconify-icon icon="mdi:stairs-up" class="text-zhu text-[20px]"></iconify-icon><b class="font-kai text-[17px]">荐晋为' + RANKS[rq.to] + '</b><span class="ml-auto text-[12px] text-jin">费 ' + rq.cost + ' 缗</span></div>' +
      '<ul class="mt-2 space-y-1 text-[12px]">' + rq.items.map(function (x) {
        return '<li class="flex items-center gap-1.5 ' + (x.ok ? 'text-dai' : 'text-zhu') + '"><iconify-icon icon="' + (x.ok ? 'mdi:check-circle-outline' : 'mdi:close-circle-outline') + '"></iconify-icon>' + x.t + '</li>';
      }).join('') + '</ul>' +
      '<p class="mt-2 text-[11px] text-ink-400">其人怨-15 野心+8；女君贤名+4；同列诸妾心生嫉妒（怨+6）。' + (w && w.id !== p.id ? '<span class="text-zhu">郎君别有所属，恐不悦（女君宠-2）</span>' : '顺郎君之意（女君宠+3）') + '</p>' +
      '<button onclick="doPromote()" ' + (S.promoReady && rq.can ? '' : 'disabled') + ' class="mt-3 w-full py-2 bg-zhu text-paper-light rounded-[3px] text-[15px] tracking-[0.2em] hover:bg-zhu-light disabled:opacity-40 disabled:cursor-not-allowed">荐 晋</button>';
  }
  html += '</div>';

  // 降黜
  if (p.rank >= 1 && p.rank <= 3) {
    const ok = canDemote(p);
    html += '<div class="mt-3 p-3 rounded-[4px] border border-dashed border-ink/25">' +
      '<div class="flex items-center gap-2"><iconify-icon icon="mdi:stairs-down" class="text-ink-600 text-[20px]"></iconify-icon><b class="font-kai text-[17px]">降为' + RANKS[p.rank - 1] + '</b></div>' +
      '<p class="mt-1 text-[12px] flex items-center gap-1.5 ' + (S.me.wei >= 45 ? 'text-dai' : 'text-zhu') + '"><iconify-icon icon="' + (S.me.wei >= 45 ? 'mdi:check-circle-outline' : 'mdi:close-circle-outline') + '"></iconify-icon>女君威望 ≥ 45（以家法正位次）</p>' +
      '<p class="mt-1 text-[11px] text-ink-400">其人怨+25 野心+10 宠-5；女君威望+4 贤名-4' + (w && w.id === p.id ? '；黜郎君所爱，女君宠-4' : '') + '。</p>' +
      '<button onclick="doDemote()" ' + (S.promoReady && ok ? '' : 'disabled') + ' class="mt-3 w-full py-2 border border-ink/40 rounded-[3px] text-[15px] tracking-[0.2em] hover:bg-ink/5 disabled:opacity-40 disabled:cursor-not-allowed">降 黜</button></div>';
  }
  if (!S.promoReady) html += '<p class="mt-3 text-[12px] text-ink-400 flex items-center gap-1"><iconify-icon icon="mdi:information-outline"></iconify-icon>升黜须待月终考课；可先察其条件，回日程推进旬日。</p>';
  el.innerHTML = html;
}

function renderLog() {
  const el = document.getElementById('promoLog');
  el.innerHTML = S.promoLog.length ? S.promoLog.map(function (x) {
    return '<li class="pb-2 border-b border-dashed border-ink/15"><p class="text-ink-400">' + x.t + '</p><p>' + x.x + '</p></li>';
  }).join('') : '<li class="text-ink-400">尚无升黜之事。</li>';
}

function renderAll() { renderTop(S); renderStatus(); renderLadder(); renderDetail(); renderLog(); }
function choose(id) { sel = id; renderLadder(); renderDetail(); }

function record(x, title, res) {
  S.promoLog.unshift({ t: dateStr(S), x: x });
  if (S.promoLog.length > 30) S.promoLog.length = 30;
  addLog(S, x);
  S.promoReady = false;
  saveGame(S);
  document.getElementById('resTitle').textContent = title;
  document.getElementById('resDate').textContent = dateStr(S);
  document.getElementById('resList').innerHTML = res.map(function (r) {
    return '<li class="flex gap-2"><span class="mt-[8px] w-1.5 h-1.5 rounded-full bg-ink shrink-0"></span><span>' + r + '</span></li>';
  }).join('');
  const mask = document.getElementById('resultMask');
  mask.classList.remove('hidden');
  mask.classList.add('flex');
  renderAll();
}
function closeResult() {
  const mask = document.getElementById('resultMask');
  mask.classList.add('hidden');
  mask.classList.remove('flex');
}

function doPromote() {
  const p = P(S, sel);
  if (!S.promoReady || !p) return;
  const rq = reqOf(p);
  if (!rq.to || !rq.can) return;
  const w = lordWish();
  const m = S.me;
  const from = RANKS[p.rank];
  p.rank = rq.to;
  m.zi -= rq.cost;
  p.yuan = clamp(p.yuan - 15); p.ye = clamp(p.ye + 8); p.chong = clamp(p.chong + 3);
  m.xian = clamp(m.xian + 4);
  const res = ['女君具礼，' + p.call + ' 由' + from + '晋为<b class="text-zhu">' + RANKS[p.rank] + '</b>。私库-' + rq.cost + ' 贤名+4'];
  if (rq.to === 2) res.push('依例为其放免奴籍，立券为良。〔考〕');
  if (w && w.id === p.id) { m.chong = clamp(m.chong + 3); res.push('郎君闻之甚悦，夜里称女君“有容人之量”。宠+3'); }
  else if (w) { m.chong = clamp(m.chong - 2); res.push('<span class="text-zhu">郎君本属意' + w.call + '，面上不言，神色淡了几分。宠-2</span>'); }
  const jealous = alivePeople().filter(function (o) { return o.id !== p.id && o.rank >= 1 && o.rank >= p.rank - 1 && o.rank <= 3; });
  jealous.forEach(function (o) { o.yuan = clamp(o.yuan + 6); });
  if (jealous.length) res.push(jealous.map(function (o) { return o.call; }).join('、') + ' 见其骤升，心生不平。怨+6');
  if (p.ye >= 70) res.push('<span class="text-zhu">' + p.call + ' 野心日炽，恐不以此为足。</span>');
  if (p.status === 'yuan' && p.yuan < 60) { p.status = 'ok'; res.push(p.call + ' 心结稍解，怨气渐平。'); }
  record(p.call + ' 晋为' + RANKS[p.rank], '荐晋', res);
}

function doDemote() {
  const p = P(S, sel);
  if (!S.promoReady || !p || !canDemote(p)) return;
  const w = lordWish();
  const m = S.me;
  const from = RANKS[p.rank];
  p.rank--;
  p.yuan = clamp(p.yuan + 25); p.ye = clamp(p.ye + 10); p.chong = clamp(p.chong - 5);
  m.wei = clamp(m.wei + 4); m.xian = clamp(m.xian - 4);
  const res = ['女君以家法正位次，' + p.call + ' 由' + from + '降为<b class="text-zhu">' + RANKS[p.rank] + '</b>。威望+4 贤名-4'];
  if (w && w.id === p.id) { m.chong = clamp(m.chong - 4); res.push('<span class="text-zhu">郎君所爱遭黜，数日不入正寝。宠-4</span>'); }
  if (p.yuan >= 85 && p.status !== 'yuan') { p.status = 'yuan'; res.push('<span class="text-zhu">' + p.call + ' 积怨已深，心结转为「怨」，恐生事端。</span>'); }
  else res.push(p.call + ' 叩首谢恩，退下时指节发白。');
  record(p.call + ' 降为' + RANKS[p.rank], '降黜', res);
}

function skipMonth() {
  if (!S.promoReady) return;
  S.me.wei = clamp(S.me.wei + 1);
  record('本月考课，女君不议升黜', '不议', ['女君言“诸院各安其分”，本月位份不动。威望+1']);
}

renderAll();
