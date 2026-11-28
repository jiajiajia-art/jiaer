/* 乌衣深院 · 线路之幕
 * 读取本局存档中的 route / camp，按线路规则逐关判定阶段目标（达成或逾期），
 * 结算奖惩、写入纪事；三关落定后按线路结局规则判定本局结局，并提供「重新开局」。
 * 判定结果全部写回存档（s.camp），读档后只展示、不重判。 */
(function () {
  const page = (location.pathname.split('/').pop() || '').toLowerCase();
  if (page === 'home.html' || page === 'event.html' || page === '') return;
  const host = document.getElementById('stage') || document.body;
  const esc = function (t) { return String(t).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
  const CARD = 'style="background:#f6efdf;border:1px solid rgba(168,132,63,0.5);border-radius:4px;box-shadow:0 24px 60px rgba(0,0,0,0.45);max-height:660px;overflow:auto"';

  function live() {
    const s = window.S;
    if (s && typeof s === 'object' && s.me && s.camp) return s;
    try { return JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (e) { return null; }
  }
  function persist(G) {
    saveGame(G);
    if (window.S === G) renderTop(G);
  }

  function advance(G) {
    const route = routeOf(G.route);
    const c = G.camp;
    let changed = false;
    while (!c.ending && c.phase < route.phases.length) {
      const ph = route.phases[c.phase];
      const checks = routePhaseCheck(G, ph);
      const all = checks.every(function (x) { return x.ok; });
      const elapsed = (G.turn || 1) - c.start;
      if (!all && elapsed < ph.by) break;
      const fx = all ? ph.win : ph.lose;
      routeApply(G, fx);
      c.results.push({ phase: c.phase, name: ph.name, ok: all, turn: G.turn, date: dateStr(G), checks: checks, fx: fx });
      const x = route.name + '线 · 第' + cn(c.phase + 1) + '关「' + ph.name + '」' + (all ? '达成' : '逾期未竟') + '（' + routeFxText(fx) + '）。';
      chronAdd(G, x, '线路');
      addLog(G, x);
      c.phase++;
      changed = true;
    }
    if (!c.ending && c.phase >= route.phases.length) {
      c.ending = routeJudge(G);
      c.ending.date = dateStr(G);
      chronAdd(G, '本卷落定：「' + c.ending.title + '」。' + c.ending.text, '结局');
      changed = true;
    }
    return changed;
  }

  function close() { const o = document.getElementById('wyCamp'); if (o) o.remove(); }
  function overlay(html) {
    close();
    const o = document.createElement('div');
    o.id = 'wyCamp';
    o.setAttribute('role', 'dialog');
    o.setAttribute('aria-modal', 'true');
    o.style.cssText = 'position:absolute;inset:0;z-index:95;display:flex;align-items:center;justify-content:center;background:rgba(31,27,22,0.66);backdrop-filter:blur(2px)';
    o.innerHTML = html;
    host.appendChild(o);
    return o;
  }
  function checkList(cs) {
    return '<ul class="mt-2 space-y-1 text-[13px]">' + cs.map(function (x) { return '<li style="' + (x.ok ? 'color:#3f5a56' : 'color:#9a3b2e') + '">' + (x.ok ? '✓ ' : '✗ ') + esc(x.text) + '</li>'; }).join('') + '</ul>';
  }

  function phaseModal(G, r) {
    const route = routeOf(G.route);
    const next = route.phases[r.phase + 1];
    const o = overlay('<div ' + CARD + ' class="w-[620px] p-7 font-song text-ink">' +
      '<p class="text-[12px] tracking-[0.4em] text-ink-400">' + esc(route.name) + ' · 阶段目标 · ' + esc(r.date) + '</p>' +
      '<h2 class="mt-1 font-kai text-[30px]">第' + cn(r.phase + 1) + '关「' + esc(r.name) + '」' + (r.ok ? '达成' : '逾期未竟') + '</h2>' +
      checkList(r.checks) +
      '<p class="mt-3 text-[13px] text-ink-600">' + (r.ok ? '所得：' : '所失：') + esc(routeFxText(r.fx)) + '</p>' +
      (next ? '<p class="mt-3 rounded-[3px] bg-ink/5 p-3 text-[13px]">下一关 · <b class="font-kai text-[16px] text-zhu">' + esc(next.name) + '</b> · ' + esc(next.desc) + '（限入府后第' + cn(next.by) + '旬前）</p>' : '<p class="mt-3 text-[13px] text-zhu">三关俱已落定，本卷结局即将揭晓。</p>') +
      '<button data-ok class="mt-5 rounded-[3px] bg-ink px-6 py-2 text-paper-light tracking-[0.2em]">知 道 了</button></div>');
    o.querySelector('[data-ok]').addEventListener('click', function () { close(); tick(); });
  }

  function endingModal(G) {
    const route = routeOf(G.route), e = G.camp.ending, og = G.origin || {};
    const st = e.stats;
    const o = overlay('<div ' + CARD + ' class="grid w-[1000px] grid-cols-[1fr_340px] font-song text-ink">' +
      '<section class="bg-ink p-8 text-paper-light">' +
      '<p class="text-[12px] tracking-[0.5em] text-jin">本卷结局 · ' + esc(route.name) + ' · ' + esc(e.date || '') + '</p>' +
      '<h2 class="mt-4 font-kai text-[56px] leading-none">' + esc(e.title) + '</h2>' +
      '<p class="mt-4 font-kai text-[18px] leading-[1.9] text-paper-dark">' + esc(e.text) + '</p>' +
      '<div class="mt-5 grid grid-cols-3 gap-3">' + G.camp.results.map(function (r) {
        return '<div class="rounded-[3px] p-3" style="background:rgba(246,239,223,.08)"><p class="font-kai text-[16px]">' + (r.ok ? '✓ ' : '✗ ') + esc(r.name) + '</p><p class="mt-1 text-[11px] text-paper-dark/80">' + esc(r.date) + ' · ' + r.checks.filter(function (x) { return x.ok; }).length + '/' + r.checks.length + '</p></div>';
      }).join('') + '</div>' +
      '<p class="mt-5 text-[12px] text-paper-dark/80">判定时：威望' + st.wei + ' · 贤名' + st.xian + ' · 宠爱' + st.chong + ' · 阿家' + st.jia + ' · 私库' + st.zi + ' · 人际' + st.ren + ' · 后宅最高怨' + st.maxYuan + ' · 世家往来均' + st.relAvg + '</p>' +
      '<p class="mt-1 text-[12px] text-paper-dark/60">结局判定次序：' + esc(e.rule) + '（达成 ' + e.ok + '/3 关）</p></section>' +
      '<aside class="flex flex-col p-7">' +
      '<h3 class="font-kai text-[22px]">本局来历</h3>' +
      '<ul class="mt-2 space-y-1 text-[12px] text-ink-600">' +
      (og.legacy ? '<li>' + esc(og.note) + '</li>' : '<li>卷种 ' + esc(og.seed) + '</li><li>本家 ' + esc(og.natal || '') + ' · 夫家 ' + esc(og.house || '') + '</li><li>' + esc((og.roster || []).join('；')) + '</li><li>首桩宅事 ' + esc(og.firstEvent || '') + '</li>') +
      '</ul>' +
      '<a href="home.html?new=1" class="mt-auto block rounded-[3px] bg-zhu px-4 py-3 text-center text-[15px] tracking-[0.2em] text-paper-light">重新开局</a>' +
      '<button data-stay class="mt-2 rounded-[3px] border border-ink/25 px-4 py-2 text-[13px]">留在此卷 · 继续度日</button></aside></div>');
    o.querySelector('[data-stay]').addEventListener('click', function () { close(); });
  }

  function wyPillRow(host) {
    var row = document.getElementById('wyPillRow');
    if (!row) { row = document.createElement('div'); row.id = 'wyPillRow'; row.style.cssText = 'position:absolute;left:10px;bottom:10px;z-index:81;display:flex;gap:8px;align-items:flex-end'; host.appendChild(row); }
    return row;
  }
  const WY_DEBUG = /[?&#]debug=1/.test(location.href) || (function () { try { return localStorage.getItem('wuyiDebug') === '1'; } catch (e) { return false; } })();
  let pillKey = '';
  function renderPill(G) {
    const route = routeOf(G.route), c = G.camp;
    const ph = route.phases[c.phase];
    const checks = ph ? routePhaseCheck(G, ph) : [];
    const left = ph ? Math.max(0, c.start + ph.by - (G.turn || 1)) : 0;
    const key = JSON.stringify([G.route, c.phase, !!c.ending, checks, left]);
    if (key === pillKey && document.getElementById('wyCampPill')) return;
    pillKey = key;
    const old = document.getElementById('wyCampPill');
    const wasOpen = old && !old.querySelector('div').classList.contains('hidden');
    if (old) old.remove();
    const w = document.createElement('div');
    w.id = 'wyCampPill';
    w.style.cssText = 'position:relative;order:2';
    w.innerHTML = '<button class="flex items-center gap-2 rounded-full bg-zhu/90 px-3 py-1 text-[12px] text-paper-light shadow">' +
      '<span class="font-kai">' + esc(route.name) + '</span>' + (c.ending ? ' · 结局「' + esc(c.ending.title) + '」' : '· 第' + cn(c.phase + 1) + '关「' + esc(ph.name) + '」 ' + checks.filter(function (x) { return x.ok; }).length + '/' + checks.length + ' · 余' + left + '旬') + '</button>' +
      '<div class="hidden w-[320px] rounded-[4px] border border-ink/20 bg-paper-light p-4 text-[12px] text-ink shadow-xl" style="position:absolute;bottom:32px;left:0">' +
      '<p class="font-kai text-[18px]">' + esc(route.name) + ' · 志在' + esc(route.goal) + '</p>' +
      '<p class="mt-1 text-ink-600">' + esc(route.goalDesc) + '</p>' +
      '<ol class="mt-2 space-y-1">' + route.phases.map(function (p, i) {
        const r = c.results[i];
        return '<li style="color:' + (r ? (r.ok ? '#3f5a56' : '#9a3b2e') : (i === c.phase ? '#1f1b16' : '#9a8f7e')) + '">' + (r ? (r.ok ? '✓ ' : '✗ ') : (i === c.phase ? '▸ ' : '○ ')) + '第' + cn(i + 1) + '关 ' + esc(p.name) + '</li>';
      }).join('') + '</ol>' +
      (ph ? '<p class="mt-2 text-ink-600">' + esc(ph.desc) + '</p>' + (WY_DEBUG ? checkList(checks) + '<p class="mt-1 text-ink-400">[DEBUG] 达成：' + esc(routeFxText(ph.win)) + ' · 逾期：' + esc(routeFxText(ph.lose)) + '</p>' : '<p class="mt-1 text-ink-400">尚余约 ' + left + ' 旬，可留意相关人物与宅事。</p>') : '') +
      (c.ending ? '<button data-end class="mt-3 w-full rounded-[3px] bg-zhu px-3 py-2 text-paper-light">查看本卷结局 · 重新开局</button>' : '') + '</div>';
    wyPillRow(host).appendChild(w);
    const btn = w.querySelector('button'), panel = w.querySelector('div');
    if (wasOpen) panel.classList.remove('hidden');
    btn.addEventListener('click', function (e) { e.stopPropagation(); panel.classList.toggle('hidden'); });
    const eb = w.querySelector('[data-end]');
    if (eb) eb.addEventListener('click', function () { endingModal(live()); });
  }

  function tick() {
    const G = live();
    if (!G || !G.camp || !routeOf(G.route)) return;
    if (advance(G)) persist(G);
    renderPill(G);
    if (document.getElementById('wyCamp') || document.getElementById('wyLife')) return;
    const c = G.camp;
    if (c.seen < c.results.length - 1) {
      c.seen++;
      persist(G);
      phaseModal(G, c.results[c.seen]);
      return;
    }
    if (c.ending && !c.endSeen) {
      c.endSeen = true;
      persist(G);
      endingModal(G);
    }
  }
  setTimeout(tick, 50);
  setInterval(tick, 2000);
})();
