const S = loadSave();
/* 旧存档补字段：子嗣缺失的属性一律补齐 */
if (!Array.isArray(S.kids)) S.kids = [];
if (!S.asks) S.asks = [];
if (!S.flags) S.flags = {};
S.kids.forEach(function (k) {
  fillKid(S, k);
  ['jing', 'tan', 'shu', 'yi'].forEach(function (f) { if (typeof k[f] !== 'number') k[f] = 0; });
  if (typeof k.age !== 'number') k.age = 0;
  if (!k.title) k.title = (k.di ? '嫡' : '庶') + (k.sex === '女' ? '女' : '子');
});
saveGame(S);

const ASK_N = { marry: '议婚待决', career: '前程待议', heart: '心事待断', quarrel: '兄弟争执' };
function clanLabel(c) { return c && CLAN_MIN[c] ? CLAN_MIN[c][1] + CLAN_MIN[c][0] + '氏' : '寒门'; }
function momName(id) {
  if (id === 'me') return meName(S);
  const p = P(S, id);
  if (p) return p.call;
  if (id && id.indexOf('in:') === 0) { const f = K(S, id.slice(3)); return f && f.wife ? f.wife.name : '新妇'; }
  return '—';
}
function relWord(yuan) { return yuan <= 20 ? '亲近' : (yuan <= 45 ? '寻常' : (yuan < 85 ? '有隙' : '结怨')); }
function kidChar(k) { return k.name.length > 1 ? k.name.charAt(1) : k.name; }
function stageOf(k) {
  if (k.alive === false) return '已殁';
  if (k.away) return '已出嫁';
  if (k.age < 3) return '襁褓';
  if (k.age < 6) return '垂髫';
  if (k.age < 13) return '总角 · 受学';
  if (k.age < (k.sex === '男' ? 20 : 15)) return k.sex === '男' ? '束发' : '及笄';
  return k.sex === '男' ? '弱冠以上' : '成人';
}

let cur = new URLSearchParams(location.search).get('id');
if (!cur || !K(S, cur)) {
  const first = S.kids.filter(function (k) { return k.alive !== false; })[0] || S.kids[0];
  cur = first ? first.id : null;
}

function groups() {
  const top = S.kids.filter(function (k) { return k.father == null; });
  const out = [{ h: '子女', list: top }];
  top.forEach(function (f) {
    const gs = S.kids.filter(function (k) { return k.father === f.id; });
    if (gs.length) out.push({ h: '孙辈 · ' + f.name + '房', list: gs });
  });
  const deep = S.kids.filter(function (k) { return k.father != null && !top.some(function (f) { return f.id === k.father; }); });
  if (deep.length) out.push({ h: '曾孙辈', list: deep });
  return out;
}
function pregNotes() {
  const a = [];
  if (S.me.preg) a.push('女君' + pregText(S.me.preg));
  S.people.forEach(function (p) { if (p.status !== 'gone' && p.preg) a.push(p.call + pregText(p.preg)); });
  return a;
}
function renderNav() {
  const box = document.getElementById('kidNav');
  document.getElementById('kidCnt').textContent = S.kids.length ? S.kids.length + ' 人' : '';
  const preg = pregNotes();
  let html = '';
  if (!S.kids.length) {
    html = '<div class="p-3 text-[12px] text-ink-400 leading-relaxed flex items-start gap-2"><iconify-icon icon="mdi:sprout-outline" class="text-[18px] text-dai shrink-0"></iconify-icon><span>名录尚空。子嗣降生后，自会录入此册。</span></div>';
  } else {
    html = groups().map(function (g) {
      return '<p class="px-2 pt-2 text-[11px] text-ink-400 tracking-[0.3em]">' + g.h + '</p>' + g.list.map(function (k) {
        const on = k.id === cur;
        const dead = k.alive === false;
        return '<button onclick="pickKid(\'' + k.id + '\')" class="w-full flex items-center gap-2 p-2 rounded-[3px] text-left ' + (on ? 'bg-ink text-paper-light' : 'hover:bg-ink/5') + (dead ? ' opacity-60' : '') + '"><span class="w-8 h-8 shrink-0 rounded-full ' + (k.di ? 'bg-zhu' : 'bg-ink-400') + ' text-paper-light grid place-items-center font-kai">' + kidChar(k) + '</span><span class="flex-1 min-w-0"><b class="text-[14px]">' + k.name + '</b><span class="block text-[11px] truncate ' + (on ? 'text-paper-dark' : 'text-ink-400') + '">' + k.title + ' · ' + k.age + '岁 · ' + stageOf(k) + '</span></span>' + (S.asks.some(function (a) { return a.kid === k.id; }) ? '<span class="w-2 h-2 rounded-full bg-zhu shrink-0" title="有家事待决"></span>' : '') + '</button>';
      }).join('');
    }).join('');
  }
  if (preg.length) html += '<div class="mt-2 p-2 rounded-[3px] border border-dashed border-zhu/50 text-[12px] text-zhu leading-relaxed"><iconify-icon icon="mdi:baby-carriage" class="align-[-2px]"></iconify-icon> ' + preg.join('；') + '<br><span class="text-ink-400">十月怀胎，二十八旬足月 · 是男是女，听天由命</span></div>';
  if (S.elders && S.elders.length) html += '<p class="px-2 pt-3 text-[11px] text-ink-400 tracking-[0.3em]">前代 · 已入宗谱</p><div class="px-2 text-[12px] text-ink-600 leading-relaxed">' + S.elders.map(function (e) { return e.name + '（' + e.title + '）'; }).join('、') + '</div>';
  box.innerHTML = html;
}
function pickKid(id) {
  cur = id;
  try { history.replaceState(null, '', 'kid.html?id=' + encodeURIComponent(id)); } catch (e) {}
  renderNav();
  renderDetail();
  document.getElementById('kidDetail').scrollTop = 0;
}
function kidOp(id, op) {
  const k = K(S, id);
  if (!k || k.alive === false) return;
  const mom = P(S, k.mother);
  if (op === 'nurse') k.nurse = !k.nurse;
  if (op === 'teacher' && S.me.zi >= 120 && !(k.teacher && S.year <= k.teacher)) { S.me.zi -= 120; k.teacher = S.year + 3; S.me.wei = clamp(S.me.wei + 2); chronAdd(S, '为' + k.name + '延请名师，束脩一百二十缗。', '子孙'); }
  if (op === 'hu' && k.stance !== 'hu') { k.stance = 'hu'; k.bond = clamp(k.bond + 5); if (mom) mom.yuan = clamp(mom.yuan - 8); S.kids.forEach(function (o) { if (o !== k && o.father == null && o.alive !== false && o.age >= 6) o.bond = clamp(o.bond - 2); }); }
  if (op === 'ya' && k.stance !== 'ya') { k.stance = 'ya'; k.bond = clamp(k.bond - 10); if (mom) mom.yuan = clamp(mom.yuan + 15); S.me.wei = clamp(S.me.wei + 2); }
  if (op === 'ping') k.stance = null;
  saveGame(S);
  renderTop(S);
  renderDetail();
}
function setWay(id, w) {
  const k = K(S, id);
  if (!k || k.raise !== 'me' || !WAYS[w]) return;
  k.way = w;
  saveGame(S);
  renderDetail();
}
function chip(k) {
  return '<button onclick="pickKid(\'' + k.id + '\')" class="inline-flex items-center gap-1.5 pl-1 pr-2.5 py-1 rounded-full border border-ink/20 bg-paper hover:border-ink/60 text-[12px]"><span class="w-6 h-6 rounded-full ' + (k.di ? 'bg-zhu' : 'bg-ink-400') + ' text-paper-light grid place-items-center font-kai text-[13px]">' + kidChar(k) + '</span>' + k.name + '<span class="text-ink-400">' + k.title + (k.alive === false ? ' · 已殁' : '') + '</span></button>';
}
function sec(title, icon, body) {
  return '<div class="pb-2 mb-2 border-b border-dashed border-ink/20 last:border-b-0"><p class="font-kai text-[16px] text-ink flex items-center gap-1.5"><iconify-icon icon="' + icon + '" class="text-zhu"></iconify-icon>' + title + '</p><div class="mt-1 text-[13px] leading-[1.8] text-ink-600">' + body + '</div></div>';
}
/* ===== 卷轴详情版式 ===== */
const GC = ['text-[#7b3f9e]', 'text-[#2f5f8f]', 'text-[#4f7d3a]', 'text-ink-400', 'text-zhu'];
const W = {
  jing: ['学究天人', '博通经史', '粗通章句', '初识之无', '懵然未学'],
  tan: ['玄言绝俗', '辞锋清发', '略能应对', '讷于言辞', '未解玄理'],
  shu: ['笔势飞动', '楷则端严', '字迹可观', '笔力尚稚', '未习翰墨'],
  yiF: ['姿容绝世', '风姿清丽', '端庄可观', '中人之姿', '貌不出众'],
  yiM: ['风神秀彻', '姿容俊爽', '仪表端方', '中人之貌', '形貌寻常'],
  bond: ['依依膝下', '亲厚有加', '尚称和睦', '情分疏淡', '形同生分'],
  heir: ['众望所归', '呼声颇高', '尚有可期', '望之甚微', '难承宗祧']
};
function gv(v, w, rev) {
  v = Math.round(Number(v) || 0);
  const i = rev ? (v >= 85 ? 4 : (v >= 60 ? 3 : (v >= 40 ? 2 : (v >= 20 ? 1 : 0)))) : (v >= 85 ? 0 : (v >= 70 ? 1 : (v >= 50 ? 2 : (v >= 25 ? 3 : 4))));
  return '<span class="flex-1 min-w-0 flex items-center justify-between gap-2"><span class="tabular-nums">' + v + '</span><span class="font-kai text-[15px] tracking-[0.1em] whitespace-nowrap ' + GC[i] + '">' + w[i] + '</span></span>';
}
function row(l, v, fix, lid, vid) {
  return '<div class="flex ' + (fix ? 'h-[38px] shrink-0' : 'flex-1 min-h-[30px] last:border-b-0') + ' border-b border-ink/40"><span' + (lid ? ' id="' + lid + '"' : '') + ' class="w-[80px] shrink-0 grid place-items-center border-r border-ink/40 bg-[#e2d3ae]/50 font-kai text-[15px] tracking-[0.12em]">' + l + '</span><span' + (vid ? ' id="' + vid + '"' : '') + ' class="flex-1 min-w-0 flex items-center gap-1.5 px-3 text-[14px] whitespace-nowrap overflow-hidden">' + v + '</span></div>';
}
function sealBtn(a, b) {
  return '<button onclick="swapMom(this)" data-on="0" data-a="' + a + '" data-b="' + b + '" title="切换生母 / 养母" class="absolute -right-[19px] top-[42px] z-10 w-[32px] h-[32px] rounded-full bg-ink text-paper-light font-kai text-[12px] leading-[12px] grid place-items-center ring-2 ring-[#cdb98f] shadow-[0_2px_6px_rgba(31,27,22,0.4)] hover:bg-zhu">养<br>母</button>';
}
function swapMom(b) {
  const on = b.getAttribute('data-on') === '1';
  document.getElementById('momLbl').textContent = on ? '生母' : '养母';
  document.getElementById('momVal').textContent = on ? b.getAttribute('data-a') : b.getAttribute('data-b');
  b.innerHTML = on ? '养<br>母' : '生<br>母';
  b.setAttribute('data-on', on ? '0' : '1');
}
function goBack(fb) { if (document.referrer && history.length > 1) history.back(); else location.href = fb; }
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
  return '<div class="h-full p-3 flex flex-col">' + rod +
    '<div class="relative flex-1 min-h-0 mx-3 border-x border-ink/25 shadow-[inset_0_0_36px_rgba(120,95,60,0.2)]" style="background-color:#efe5cc;background-image:radial-gradient(ellipse at 18% 28%,rgba(90,70,45,0.10),transparent 55%),radial-gradient(ellipse at 82% 78%,rgba(90,70,45,0.09),transparent 50%),repeating-linear-gradient(112deg,rgba(60,45,30,0.035) 0 2px,transparent 2px 30px)">' +
      '<div class="h-full flex gap-4 pl-3 pr-6 py-4">' +
        '<div class="w-[28px] shrink-0 flex items-end pb-1"><p class="[writing-mode:vertical-rl] font-kai text-[19px] tracking-[0.5em] text-ink-600">' + o.side + '</p></div>' +
        o.fig +
        '<div class="flex-1 min-w-0 flex flex-col gap-3">' +
          '<div class="flex-1 min-h-0 flex flex-col border-2 border-ink/55 bg-paper-light/35">' +
            '<div class="flex-1 min-h-0 grid grid-cols-[1.05fr_1fr] grid-rows-[minmax(0,1fr)]">' +
              '<div class="flex flex-col min-h-0 border-r border-ink/45">' + o.left + '</div>' +
              '<div class="relative flex flex-col min-h-0">' + o.right + (o.seal || '') +
                '<div class="flex-1 min-h-0 overflow-y-auto overflow-x-hidden px-4 py-3 text-[14px] leading-[1.9] text-ink-600 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">' + o.note + '</div>' +
              '</div>' +
            '</div>' +
            '<div class="shrink-0 flex min-h-[46px] border-t border-ink/45"><span class="w-[80px] shrink-0 grid place-items-center border-r border-ink/40 bg-[#e2d3ae]/50 font-kai text-[15px] tracking-[0.12em]">' + o.foot[0] + '</span><span class="flex-1 min-w-0 flex items-center flex-wrap gap-1.5 px-3 py-1.5 text-[14px]">' + o.foot[1] + '</span></div>' +
          '</div>' +
          '<div class="shrink-0 h-[34px] flex items-center gap-2 pr-12">' + (o.acts || '') + '</div>' +
        '</div>' +
      '</div>' +
    '</div>' + rod + '</div>';
}
function tag(t, c) { return '<span class="px-2 py-[1px] text-[12px] rounded-[2px] ' + c + '">' + t + '</span>'; }
function renderEmpty() {
  const preg = pregNotes();
  document.getElementById('kidDetail').innerHTML = '<div class="h-full flex items-center justify-center p-8"><div class="max-w-[520px] text-center">' +
    '<div class="mx-auto w-[120px] h-[120px] rounded-full bg-gradient-to-b from-[#e3d5b5] to-[#cdbb93] grid place-items-center ring-4 ring-paper-light"><iconify-icon icon="mdi:sprout-outline" class="text-[56px] text-dai"></iconify-icon></div>' +
    '<h2 class="mt-5 font-kai text-[30px] tracking-[0.2em]">膝 下 尚 空</h2>' +
    '<p class="mt-3 text-[14px] text-ink-600 leading-[1.9]">府中尚无一儿半女。郎君宿于何处、谁人先有娠、生男生女，皆看天意。<br>待子嗣降生，其性情、才学、教养与一生行迹，便录于此卷。</p>' +
    (preg.length ? '<p class="mt-4 inline-flex items-center gap-2 px-4 py-2 rounded-[3px] border border-dashed border-zhu/50 text-[13px] text-zhu"><iconify-icon icon="mdi:baby-carriage"></iconify-icon>' + preg.join('；') + ' · 十月怀胎</p>' : '') +
    '<div class="mt-6 flex justify-center gap-2"><a href="schedule.html" class="inline-flex items-center gap-1 px-4 py-2 bg-ink text-paper-light rounded-[3px] text-[13px]"><iconify-icon icon="mdi:calendar-clock"></iconify-icon>去安排本旬日程</a><a href="roster.html" class="inline-flex items-center gap-1 px-4 py-2 border border-ink/30 rounded-[3px] text-[13px]"><iconify-icon icon="mdi:book-open-page-variant-outline"></iconify-icon>翻位份册</a></div></div></div>';
}
function renderDetail() {
  const k = cur ? K(S, cur) : null;
  if (!k) { renderEmpty(); return; }
  const dead = k.alive === false;
  const color = dead ? 'bg-ink-200' : (k.di ? 'bg-zhu' : 'bg-ink-400');
  const fk = k.father != null ? K(S, k.father) : null;
  const fatherTxt = k.father != null ? (fk ? fk.name : '—') : '郎君' + S.lord.name;
  const raiser = k.raise === 'me' ? '嫡母' + meName(S) : momName(k.raise);
  const way = WAYS[k.way] || WAYS.li;
  const born = yearStr(S.year - k.age);
  const badges = tag(k.trait, 'bg-dai/10 text-dai') + tag(way.n, 'border border-ink/25 text-ink-600') +
    (S.flags.heir === k.id ? tag('承嗣家主', 'bg-jin text-paper-light') : '') +
    (dead ? tag('已殁', 'bg-ink text-paper-light') : '');

  // 承嗣之望（仅本房男嗣）
  let heir = '', heirNote = '';
  if (k.sex === '男' && k.father == null && !dead) {
    const sons = S.kids.filter(function (x) { return x.sex === '男' && x.alive !== false && x.father == null; }).sort(function (a, b) { return heirScore(S, b) - heirScore(S, a); });
    const rank = sons.indexOf(k) + 1;
    heir = row('承嗣之望', gv(Math.min(100, heirScore(S, k)), W.heir));
    heirNote = '承嗣之望于诸子之中居第' + cn(rank) + '（共' + cn(sons.length) + '人）' + (rank === 1 ? ' · 呼声最高' : '') + '。';
  } else if (k.sex === '女') {
    heir = row('议婚', k.spouse ? '已适 ' + k.spouse : '<span class="text-ink-400">待字闺中</span>');
    heirNote = '女郎不与承嗣。日后议婚，才德仪容关乎两家门第。';
  } else {
    heir = row('承嗣', '<span class="text-ink-400">随父房而定</span>');
    heirNote = '孙辈承嗣，随其父房而定。';
  }

  // 教养
  const own = k.raise === 'me' && k.age < 18 && !k.away && !dead;
  let teach = '<b class="text-ink">' + way.n + '</b> · ' + way.d + '<br>教养者：' + raiser + (k.raise !== 'me' && k.age < 18 ? '（非女君所能左右）' : '');
  if (own) {
    teach += '<div class="mt-2 flex items-center gap-1 flex-wrap">' + Object.keys(WAYS).map(function (w) {
      return '<button onclick="setWay(\'' + k.id + '\',\'' + w + '\')" title="' + WAYS[w].d + '" class="px-2 py-[2px] text-[12px] rounded-[2px] border ' + (k.way === w ? 'bg-ink text-paper-light border-ink' : 'border-ink/25 hover:border-ink/60') + '">' + WAYS[w].n + '</button>';
    }).join('') + '</div>';
  } else if (k.age >= 18) {
    teach += '<br><span class="text-ink-400">年已成人，教养之期已过。</span>';
  }

  // 抚育与立场
  if (!dead && !k.away && k.father == null && k.age < 18) {
    const B = 'px-2 py-[2px] text-[12px] rounded-[2px] border ';
    const tOn = k.teacher && S.year <= k.teacher;
    teach += '<div class="mt-2 pt-2 border-t border-dashed border-ink/15 text-[12px]">健康 <b class="' + ((k.hp || 70) < 35 ? 'text-zhu' : 'text-ink') + '">' + (k.hp || 70) + '</b>' + ((k.hp || 70) < 35 ? '（体弱，恐有不测）' : '') + (k.nurse ? ' · 乳母照看' : '') + (tOn ? ' · 名师授业至' + yearStr(k.teacher) : '') + (k.stance === 'hu' ? ' · <span class="text-dai">女君护持</span>' : (k.stance === 'ya' ? ' · <span class="text-zhu">女君压制</span>' : '')) +
      '<div class="mt-1.5 flex items-center gap-1 flex-wrap">' +
      (k.age < 8 ? '<button onclick="kidOp(\'' + k.id + '\',\'nurse\')" class="' + B + (k.nurse ? 'bg-ink text-paper-light border-ink' : 'border-ink/25 hover:border-ink/60') + '" title="乳母忠心则孩子康健，不忠则反受其害">交乳母带</button>' : '') +
      (k.age >= 5 ? '<button onclick="kidOp(\'' + k.id + '\',\'teacher\')" ' + (tOn || S.me.zi < 120 ? 'disabled ' : '') + 'class="' + B + 'border-ink/25 hover:border-ink/60 disabled:opacity-40" title="束脩一百二十缗，三年内经学、清谈、书法每年+3">请名师' + (tOn ? '（授业中）' : '') + '</button>' : '') +
      '<button onclick="kidOp(\'' + k.id + '\',\'hu\')" class="' + B + (k.stance === 'hu' ? 'bg-dai text-paper-light border-dai' : 'border-ink/25 hover:border-ink/60') + '" title="承嗣之望+6、康健更易；其母念你的好，其余兄弟姐妹心里不是滋味">护着</button>' +
      '<button onclick="kidOp(\'' + k.id + '\',\'ya\')" class="' + B + (k.stance === 'ya' ? 'bg-zhu text-paper-light border-zhu' : 'border-ink/25 hover:border-ink/60') + '" title="承嗣之望-12；亲近大减，其生母怨恨">压着</button>' +
      (k.stance ? '<button onclick="kidOp(\'' + k.id + '\',\'ping\')" class="' + B + 'border-ink/25 hover:border-ink/60">不偏不倚</button>' : '') +
      '</div></div>';
  }
  // 婚嫁
  const mAge = k.sex === '男' ? 17 : 14;
  let marry = '';
  if (k.spouse) {
    marry = (k.sex === '女' ? '嫁与 ' : '娶 ') + '<b class="text-ink">' + k.spouse + '</b>' + (k.marr ? ' · 夫妇' + (k.marr === '相得' ? '相得，琴瑟和鸣' : (k.marr === '相敬' ? '相敬如宾' : '貌合神离')) : '');
    if (k.wife) marry += '<br>新妇 ' + k.wife.name + (k.wife.age ? '，年' + k.wife.age : '') + ' · 与女君' + relWord(k.wife.yuan || 0) + '（怨 ' + (k.wife.yuan || 0) + '）';
    if (k.issue) marry += '<br>' + (k.sex === '女' ? '在夫家育有' : '房中已育') + ' ' + k.issue + ' 名子女';
  } else if (k.divorced) {
    marry = '曾与前配离绝，' + (k.waitTo && k.age < k.waitTo ? '且待来年再议' : '可再议婚');
  } else if (k.age >= mAge) {
    marry = '待字，尚未婚配' + (k.waitTo && k.age < k.waitTo ? '（前番婚议暂罢，' + k.waitTo + '岁后再议）' : '');
  } else {
    marry = '年未及婚（' + (k.sex === '男' ? '男十七' : '女十四') + '而议）';
  }
  let heart = '';
  if (!k.spouse) {
    if (k.heart && k.heartKnown) heart = '<br><span class="text-zhu">心属 ' + k.heart.who + (k.heart.low ? '（出身寒微）' : '') + '</span>';
    else if (k.age >= 13) heart = '<br><span class="text-ink-400">心事未明 · 亲近不足，不肯向女君吐露</span>';
  }
  const canMatch = !dead && !k.spouse && k.age >= mAge && k.age <= 40;
  const matchLink = canMatch ? '<br><a href="match.html?id=' + encodeURIComponent(k.id) + '" class="inline-flex items-center gap-1 mt-1 text-zhu underline"><iconify-icon icon="mdi:ring"></iconify-icon>往婚配为' + k.name + '议婚</a>' : '';
  // 前程
  let career = '';
  if (k.sex === '男') {
    if (k.career) career = (k.ming ? '名“' + k.ming + '”。' : '') + '<b class="text-ink">' + k.career + '</b>';
    else if (k.age >= 18) career = '前程待议，州中正将评品第。';
    else career = '年十八，中正评品，方议出处。';
  } else {
    career = k.away ? '已出适夫家，身在他门。' : '女郎不出仕，在家习书算女红。';
  }

  const asks = S.asks.filter(function (a) { return a.kid === k.id || a.kid2 === k.id; });
  const askHtml = asks.length ? '<div class="mb-2 p-2 rounded-[3px] bg-zhu/5 border-l-4 border-zhu text-[13px] flex items-center gap-2"><iconify-icon icon="mdi:alert-circle-outline" class="text-zhu text-[18px]"></iconify-icon><span class="flex-1">家事待决：' + asks.map(function (a) { return ASK_N[a.kind] || '家事'; }).join('、') + '</span><a href="chronicle.html" class="text-zhu underline">往纪事处置</a></div>' : '';

  const children = S.kids.filter(function (x) { return x.father === k.id; });
  const sibs = S.kids.filter(function (x) { return x.id !== k.id && (x.father || null) === (k.father || null); });
  const lifeL = (k.life || []).length ? '<ol class="relative pl-5 border-l-2 border-ink/15 space-y-3">' + k.life.map(function (l) {
    return '<li class="relative"><span class="absolute -left-[27px] top-1.5 w-3 h-3 rounded-full bg-zhu ring-4 ring-paper"></span><p class="text-[12px] text-ink-400">' + (l.t || '') + ' · ' + l.age + '岁</p><p class="text-[13px] text-ink leading-relaxed">' + l.x + '</p></li>';
  }).join('') + '</ol>' : '<p class="text-[13px] text-ink-400">年岁尚幼，生平未有可记之事。</p>';

  const raised = k.raise && k.raise !== k.mother;
  document.getElementById('kidDetail').innerHTML = board({
    side: (k.sex === '女' ? '女儿' : '儿子') + '详情',
    fig: fig(kidChar(k), color, k.name, (k.sex === '男' ? '郎' : '女郎') + ' · ' + k.age + '岁 · ' + stageOf(k)),
    left: row('名字', k.name + (k.ming ? '<span class="text-[12px] text-ink-400">（名' + k.ming + '）</span>' : '')) + row('年龄', k.age + ' 岁 <span class="text-[12px] text-ink-400">· ' + stageOf(k) + '</span>') +
      row('经学', gv(k.jing, W.jing)) + row('清谈', gv(k.tan, W.tan)) + row('书法', gv(k.shu, W.shu)) + row('仪容', gv(k.yi, k.sex === '女' ? W.yiF : W.yiM)) + row('亲近', gv(k.bond, W.bond)) + (k.father == null ? row('郎君之爱', paOf(k) + ' · ' + paName(paOf(k))) : '') + heir,
    right: row('嫡庶', tag(k.di ? '嫡出' : '庶出', (k.di ? 'bg-zhu' : 'bg-ink-400') + ' text-paper-light') + k.title, 1) +
      row('生母', momName(k.mother), 1, 'momLbl', 'momVal') +
      row('父', fatherTxt, 1) +
      row('生年', born + ' <span class="text-[12px] text-ink-400">· 第' + cn(Math.min(k.gen || 1, 99)) + '代</span>', 1),
    seal: raised ? sealBtn(momName(k.mother), raiser) : '',
    note: askHtml +
      '<p class="mb-2 text-[13px]">' + heirNote + (k.bond >= 55 ? '与女君亲近，肯吐露心事。' : '与女君未甚亲近，心事未必相告。') + '</p>' +
      sec('教养之道', 'mdi:book-education-outline', teach) +
      sec('婚嫁', 'mdi:ring', marry + heart + matchLink) +
      sec('出处前程', 'mdi:bank-outline', career) +
      sec('兄弟姊妹', 'mdi:account-group-outline', sibs.length ? '<div class="flex flex-wrap gap-1.5">' + sibs.map(chip).join('') + '</div>' : '<span class="text-ink-400">' + (k.father == null ? '尚无同胞' : '同房尚无手足') + '</span>') +
      sec('所出子女', 'mdi:family-tree', children.length ? '<div class="flex flex-wrap gap-1.5">' + children.map(chip).join('') + '</div>' : '<span class="text-ink-400">' + (k.sex === '女' && k.issue ? '子女生于夫家，不入本宗名录' : '膝下尚无') + '</span>') +
      sec('生平行迹', 'mdi:script-text-outline', '<p class="text-[11px] text-ink-400 mb-2">近事在前 · 至多三十条</p>' + lifeL),
    foot: ['特性', badges],
    acts: (canMatch ? '<a href="match.html?id=' + encodeURIComponent(k.id) + '" class="inline-flex items-center gap-1 px-3 py-1.5 bg-zhu text-paper-light rounded-[3px] text-[13px]"><iconify-icon icon="mdi:ring"></iconify-icon>为' + k.name + '议婚</a>' : '') +
      '<a href="schedule.html" class="inline-flex items-center gap-1 px-3 py-1.5 bg-ink text-paper-light rounded-[3px] text-[13px]"><iconify-icon icon="mdi:book-education-outline"></iconify-icon>去踩点安排教养</a>' +
      '<a href="chronicle.html" class="inline-flex items-center gap-1 px-3 py-1.5 border border-ink/30 rounded-[3px] text-[13px] hover:bg-ink/5"><iconify-icon icon="mdi:family-tree"></iconify-icon>查子孙谱</a>',
    back: 'roster.html'
  });
}

/* 承嗣之望与有娠（原舆图「子嗣养成」页签，现统一在子嗣页） */
function renderHeir() {
  const sons = S.kids.filter(function (k) { return k.sex === '男' && k.alive !== false && k.father == null; }).map(function (k) { return { k: k, v: heirScore(S, k) }; });
  sons.sort(function (a, b) { return b.v - a.v; });
  const max = Math.max.apply(null, sons.map(function (x) { return x.v; }).concat([1]));
  const top = sons[0];
  let warn;
  if (!top) warn = '<span class="text-ink-400">尚无男嗣，承嗣之事且看天意</span>';
  else if (!top.k.di) warn = '<span class="text-zhu">庶子之望已压过嫡子，族中或有“立长”之议</span>';
  else if (sons.length > 1 && sons[0].v - sons[1].v < 8) warn = '<span class="text-jin">诸子之望相去不远，须加意教养</span>';
  else warn = '<span class="text-dai">嫡子承嗣之位尚稳</span>';
  let preg = '';
  if (S.me.preg) preg += '<p class="mt-1 text-[12px] text-zhu">女君' + pregText(S.me.preg) + '</p>';
  (S.people || []).forEach(function (p) { if (p.status !== 'gone' && p.preg) preg += '<p class="mt-1 text-[12px] text-zhu">' + p.call + pregText(p.preg) + '</p>'; });
  document.getElementById('heirBar').innerHTML = '<p class="text-[12px] text-ink-400 tracking-widest">承嗣之望</p>' + sons.slice(0, 5).map(function (x) {
    return '<a href="kid.html?id=' + encodeURIComponent(x.k.id) + '" class="flex items-center gap-2 mt-1 hover:text-zhu"><span class="w-12 text-[13px] font-semibold truncate">' + x.k.name + '</span><span class="text-[11px] w-4 ' + (x.k.di ? 'text-zhu' : 'text-ink-400') + '">' + (x.k.di ? '嫡' : '庶') + '</span><span class="flex-1 h-2 bg-ink/10 rounded-[2px] overflow-hidden"><span class="block h-full ' + (x.k.di ? 'bg-zhu' : 'bg-ink-400') + '" style="width:' + Math.round(x.v / max * 100) + '%"></span></span><b class="w-7 text-right text-[12px]">' + x.v + '</b></a>';
  }).join('') + '<p class="mt-1.5 text-[12px]">' + warn + '</p>' + preg;
}
renderTop(S);
renderHeir();
renderNav();
renderDetail();
