const S = loadSave();
skState(S);
saveGame(S);

const TONE = {
  zhu: { tx: 'text-zhu', bg: 'bg-zhu', bd: 'border-zhu', soft: 'bg-zhu/10' },
  jin: { tx: 'text-jin', bg: 'bg-jin', bd: 'border-jin', soft: 'bg-jin/10' },
  dai: { tx: 'text-dai', bg: 'bg-dai', bd: 'border-dai', soft: 'bg-dai/10' },
  ink: { tx: 'text-ink', bg: 'bg-ink', bd: 'border-ink', soft: 'bg-ink/10' }
};
let SEL = 'q1';

function cntHas(br) { return SK_NODES.filter(function (n) { return n.br === br && S.sk.has[n.id]; }).length; }
function nodeCard(n) {
  const b = skBr(n.br), t = TONE[b.tone], has = S.sk.has[n.id], why = skWhy(S, n.id);
  const lockedEx = n.ex && S.sk.has[n.ex];
  const ready = !why;
  let cls = 'relative w-full text-left px-2.5 py-2 rounded-[3px] border transition ';
  if (has) cls += t.bg + ' ' + t.bd + ' text-paper-light shadow-md';
  else if (ready) cls += 'bg-paper-light ' + t.bd + ' border-dashed hover:-translate-y-0.5 hover:shadow';
  else if (lockedEx) cls += 'bg-paper/40 border-ink/10 opacity-40 line-through';
  else cls += 'bg-paper/60 border-ink/15 opacity-70';
  if (SEL === n.id) cls += ' ring-2 ring-offset-1 ring-ink/60';
  return '<button class="' + cls + '" onclick="pick(\'' + n.id + '\')">' +
    '<span class="flex items-center gap-1.5"><iconify-icon icon="' + (has || ready ? n.icon : 'mdi:lock-outline') + '" class="text-[16px] ' + (has ? '' : t.tx) + '"></iconify-icon>' +
    '<b class="font-kai text-[15px] leading-none">' + n.n + '</b>' +
    '<span class="ml-auto text-[11px] tabular-nums ' + (has ? 'opacity-80' : 'text-ink-400') + '">' + (has ? '已习' : n.c + '点') + '</span></span>' +
    (ready && !has ? '<span class="absolute -top-1 -right-1 w-2.5 h-2.5 rounded-full ' + t.bg + ' animate-pulse"></span>' : '') +
    '</button>';
}
function link(on, tone) { return '<div class="mx-auto w-px h-3 ' + (on ? TONE[tone].bg : 'bg-ink/20') + '"></div>'; }
function column(b) {
  const t = TONE[b.tone], st = S.sk, pts = skPts(S, b.k), into = st.xp[b.k] % SK_STEP;
  const ns = function (tier) { return SK_NODES.filter(function (n) { return n.br === b.k && n.t === tier; }); };
  const h = function (id) { return !!st.has[id]; };
  const n1 = ns(1)[0], n2 = ns(2)[0], n3 = ns(3), n4 = ns(4)[0];
  return '<section class="flex-1 min-w-0 flex flex-col rounded-[4px] bg-paper-light/80 border border-ink/10 overflow-hidden">' +
    '<header class="px-3 py-2.5 ' + t.soft + ' border-b border-ink/10">' +
      '<div class="flex items-center gap-2"><iconify-icon icon="' + b.icon + '" class="text-[22px] ' + t.tx + '"></iconify-icon>' +
      '<b class="font-kai text-[22px] leading-none">' + b.n + '</b><span class="text-[11px] text-ink-400">' + b.sub + '</span>' +
      '<span class="ml-auto text-[12px] tabular-nums">' + cntHas(b.k) + '/5</span></div>' +
      '<div class="mt-2 flex items-center gap-2 text-[11px] text-ink-400"><span>修习</span>' +
        '<div class="flex-1 h-1.5 rounded-full bg-ink/10 overflow-hidden"><div class="h-full ' + t.bg + '" style="width:' + (into / SK_STEP * 100) + '%"></div></div>' +
        '<span class="tabular-nums">' + into + '/' + SK_STEP + '</span></div>' +
      '<p class="mt-1.5 text-[12px]">心得 <b class="tabular-nums ' + t.tx + ' text-[15px]">' + pts + '</b></p>' +
    '</header>' +
    '<div class="flex-1 min-h-0 overflow-y-auto p-3 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">' +
      '<p class="text-[10px] tracking-[0.3em] text-ink-400 mb-1">入门</p>' + nodeCard(n1) + link(h(n1.id), b.tone) +
      '<p class="text-[10px] tracking-[0.3em] text-ink-400 mb-1">登堂</p>' + nodeCard(n2) + link(h(n2.id), b.tone) +
      '<p class="text-[10px] tracking-[0.3em] text-ink-400 mb-1">流派 · 二择其一</p>' +
      '<div class="grid grid-cols-2 gap-1.5">' + n3.map(nodeCard).join('') + '</div>' +
      link(n3.some(function (n) { return h(n.id); }), b.tone) +
      '<p class="text-[10px] tracking-[0.3em] text-ink-400 mb-1">入室</p>' + nodeCard(n4) +
    '</div></section>';
}
function detail() {
  const n = skNode(SEL), b = skBr(n.br), t = TONE[b.tone], why = skWhy(S, n.id), has = S.sk.has[n.id];
  const pts = skPts(S, n.br);
  let pay = '';
  if (!has) {
    const own = Math.min(pts, n.c), wu = n.c - own;
    pay = '<p class="mt-3 text-[12px] text-ink-400">耗费：' + b.n + '心得 ' + own + (wu > 0 ? ' + 悟性 ' + wu : '') + '</p>';
  }
  const req = n.req ? n.req.map(function (r) { return skNode(r).n; }).join('、') : (n.reqAny ? n.reqAny.map(function (r) { return skNode(r).n; }).join(' 或 ') : '无');
  document.getElementById('skDetail').innerHTML =
    '<div class="flex items-center gap-3"><span class="w-12 h-12 grid place-items-center rounded-[3px] ' + (has ? t.bg + ' text-paper-light' : t.soft + ' ' + t.tx) + '"><iconify-icon icon="' + n.icon + '" class="text-[26px]"></iconify-icon></span>' +
    '<div><p class="text-[11px] text-ink-400">' + b.n + ' · 第' + cn(n.t) + '层' + (n.ex ? ' · 流派' : '') + '</p><h3 class="font-kai text-[26px] leading-tight">' + n.n + '</h3></div></div>' +
    '<p class="mt-3 font-kai text-[15px] text-ink-600 italic">“' + n.q + '”</p>' +
    '<div class="mt-3 p-3 rounded-[3px] bg-paper border border-ink/10 text-[14px] leading-relaxed">' + n.d + '</div>' +
    '<p class="mt-3 text-[12px] text-ink-400">前置：' + req + (n.ex ? '　·　与「' + skNode(n.ex).n + '」互斥' : '') + '</p>' + pay +
    (has ? '<p class="mt-4 text-center py-2 rounded-[3px] ' + t.soft + ' ' + t.tx + ' font-kai text-[16px]">已入其门</p>'
      : '<button onclick="learn()" class="mt-4 w-full py-2.5 rounded-[3px] text-[15px] font-kai ' + (why ? 'bg-ink/10 text-ink-400 cursor-not-allowed' : t.bg + ' text-paper-light hover:opacity-90') + '"' + (why ? ' disabled' : '') + '>' + (why || '修习此艺') + '</button>');
}
function head() {
  const total = Object.keys(S.sk.has).length;
  document.getElementById('skHead').innerHTML =
    '<div class="flex items-end gap-3"><h2 class="font-kai text-[28px] leading-none">技艺</h2><p class="text-[12px] text-ink-400">所行即所学：府中做事积修习，每满' + cn(SK_STEP) + '点得心得一点</p></div>' +
    '<div class="ml-auto flex items-center gap-4 text-[13px]">' +
      '<span class="flex items-center gap-1.5"><iconify-icon icon="mdi:star-four-points-outline" class="text-jin text-[18px]"></iconify-icon>悟性 <b class="tabular-nums text-[17px]">' + S.sk.wu + '</b><span class="text-[11px] text-ink-400">（可补任一脉，岁首+1）</span></span>' +
      '<span class="text-ink-400">已习 <b class="text-ink tabular-nums">' + total + '</b> / 20</span>' +
    '</div>';
}
function render() {
  head();
  document.getElementById('skTree').innerHTML = SK_BR.map(column).join('');
  detail();
}
function pick(id) { SEL = id; render(); }
function learn() {
  const n = skNode(SEL);
  if (!learnSk(S, SEL)) return;
  chronAdd(S, '习得「' + n.n + '」之艺。', '技艺');
  saveGame(S);
  render();
  const f = document.getElementById('skFlash');
  f.textContent = '习得 · ' + n.n;
  f.classList.remove('hidden');
  clearTimeout(learn.tm);
  learn.tm = setTimeout(function () { f.classList.add('hidden'); }, 1800);
}
render();
