const S = loadSave();

/* ===== 家族人生逻辑（日程页与纪事页一致） ===== */
const MING = ['琰', '珣', '珉', '邈', '靖', '焕', '涣', '恬', '肃', '韶', '玄', '祎', '瑗', '湛', '朗', '弘'];
const OFF = {
  shi: ['州郡主簿', '著作佐郎', '秘书郎', '尚书郎', '中书侍郎', '黄门侍郎', '吏部尚书', '中书令', '尚书仆射'],
  jun: ['北府参军', '军府司马', '将军府长史', '鹰扬将军', '一州刺史', '都督诸军事']
};
function kidAvg(k) { return (k.jing + k.tan + k.shu + k.yi) / 4; }
function life(k, x, tag) {
  if (!k.life) k.life = [];
  k.life.unshift({ t: yearStr(S.year), age: k.age, x: x });
  if (k.life.length > 30) k.life.length = 30;
  chronAdd(S, k.name + '：' + x, tag || '子孙');
}
function clanLabel(c) { return c ? CLAN_MIN[c][1] + CLAN_MIN[c][0] + '氏' : '寒门'; }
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
function careerKid(k, mode, clan) {
  if (!k.ming) k.ming = pickOne(MING);
  const avg = kidAvg(k) + (k.di ? 8 : 0) + (mode === 'tuo' ? 15 : 0) + (paOf(k) - 45) / 3; // 郎君肯否为之奔走荐举
  let track, txt;
  if (mode === 'jia') { track = 'zhuang'; txt = '留家主持庄园与宗族庶务'; }
  else if (k.trait === '好武' && Math.random() < 0.7) { track = 'jun'; k.office = 0; txt = '投笔从戎，起为北府参军'; }
  else if ((k.trait === '疏放' || k.trait === '孤高') && mode === 'free' && Math.random() < 0.5) { track = 'yin'; txt = '不应州郡辟召，隐居东山，以清谈啸咏自适'; }
  else if (k.trait === '沉静' && mode === 'free' && Math.random() < 0.35) { track = 'fo'; txt = '好老庄释典，与名僧往还，无意仕进'; }
  else if (avg < 28 && mode === 'free') { track = 'zhuang'; txt = '中正未予品第，归家经营庄园'; }
  else {
    track = 'shi';
    const lv = avg >= 62 ? 2 : (avg >= 46 ? 1 : 0);
    k.office = lv;
    txt = '中正评为' + ['五品', '三品', '二品'][lv] + '，起家' + OFF.shi[lv];
  }
  k.track = track;
  k.career = txt;
  if (mode === 'tuo' && clan && S.clans[clan]) { S.clans[clan].rel = clamp(S.clans[clan].rel - 5); S.me.zi = Math.max(0, S.me.zi - 60); }
  life(k, '取名“' + k.ming + '”。' + txt + '。', '仕');
  return k.name + '（名' + k.ming + '）' + txt + '。';
}
/* ===== 家族人生逻辑结束 ===== */

let tab = S.asks.length ? 'ask' : 'tree';
const TAG_C = { '闺阁': 'bg-dai', '及笄': 'bg-jin', '入府': 'bg-zhu', '婚': 'bg-zhu-light', '生': 'bg-jin', '丧': 'bg-ink', '仕': 'bg-dai', '传家': 'bg-zhu', '终': 'bg-ink', '家': 'bg-ink-400', '人情': 'bg-dai', '子孙': 'bg-ink-400' };

function meHp() { if (S.me.hp == null) S.me.hp = 80; return S.me.hp; }
function lordOn() { return S.lord.alive !== false; }
function momName(id) {
  if (id === 'me') return meName(S);
  const p = P(S, id);
  if (p) return p.call;
  if (id && id.indexOf('in:') === 0) { const f = K(S, id.slice(3)); return f && f.wife ? f.wife.name : '新妇'; }
  return '—';
}
function monthKey() { return S.year * 12 + S.month; }
function btn(label, sub, call, tone, off) {
  return '<button ' + (off ? 'disabled ' : '') + 'onclick="' + call + '" class="text-left px-3 py-2 rounded-[3px] border transition disabled:opacity-40 disabled:cursor-not-allowed ' + (tone || 'border-ink/20 bg-paper/60 hover:border-ink/60') + '"><b class="text-[13px] block">' + label + '</b>' + (sub ? '<span class="text-[11px] text-ink-400 block mt-[2px]">' + sub + '</span>' : '') + '</button>';
}
function bar(label, v, color) {
  return '<div class="flex items-center gap-1.5 text-[11px]"><span class="w-4 text-ink-400">' + label + '</span><div class="flex-1 h-1.5 bg-ink/10 rounded-full overflow-hidden"><div class="h-full ' + color + '" style="width:' + v + '%"></div></div><span class="w-6 text-right">' + v + '</span></div>';
}

/* ===== 左栏：主母一生 ===== */
function heirCand() {
  return S.kids.filter(function (k) { return k.sex === '男' && k.alive !== false && k.father == null && k.wife && !k.away; })
    .sort(function (a, b) { return (b.id === S.flags.heir ? 1000 : 0) + heirScore(S, b) - (a.id === S.flags.heir ? 1000 : 0) - heirScore(S, a); });
}
function renderLife() {
  const m = S.me;
  const kids = S.kids.filter(function (k) { return k.father == null; }).length;
  const grand = S.kids.filter(function (k) { return k.father != null; }).length + S.kids.reduce(function (n, k) { return n + (k.sex === '女' && k.away ? (k.issue || 0) : 0); }, 0);
  let end = '';
  if (S.ended) {
    const h = heirCand()[0];
    end = '<div class="relative mt-3 p-3 rounded-[3px] bg-paper-light/10 border border-jin/50">' +
      '<p class="font-kai text-[18px] text-jin">期颐终章</p>' +
      '<p class="text-[12px] leading-relaxed text-paper-dark/90 mt-1">一生至此。所养儿孙、所结恩怨，已尽入纪事。</p>' +
      (h ? '<button onclick="passOn()" class="mt-2 w-full py-2 bg-zhu rounded-[3px] text-[13px]">传中馈于' + h.name + '之妻' + h.wife.name + '，续写家族</button>' : '<p class="mt-2 text-[12px] text-paper-dark/70">膝下暂无已娶之子可承中馈。</p>') +
      '<a href="home.html" class="mt-2 block text-center py-2 border border-paper-light/40 rounded-[3px] text-[13px]">另开一世</a></div>';
  }
  document.getElementById('lifeCard').innerHTML =
    '<div class="absolute -right-8 -bottom-10 w-32 h-32 rounded-full bg-[radial-gradient(circle,rgba(168,50,42,0.45),transparent_70%)]"></div>' +
    '<p class="relative text-[11px] tracking-[0.3em] text-paper-dark/70">第' + cn(S.gen || 1) + '代主母 · ' + CLAN_MIN[S.house][1] + CLAN_MIN[S.house][0] + '氏</p>' +
    '<p class="relative mt-1 font-kai text-[28px] leading-tight">' + meName(S) + '</p>' +
    '<p class="relative text-[12px] text-paper-dark/80">' + m.age + ' 岁 · ' + dateStr(S) + '</p>' +
    '<div class="relative mt-2 h-1.5 bg-paper-light/15 rounded-full overflow-hidden"><div class="h-full bg-jin" style="width:' + Math.min(100, m.age) + '%"></div></div>' +
    '<p class="relative mt-1 text-[11px] text-paper-dark/60">寿限百岁 · 不因数值高低而夭折</p>' +
    '<div class="relative mt-3 grid grid-cols-2 gap-x-3 gap-y-1 text-[12px]">' +
    '<span>郎君 ' + S.lord.name + (lordOn() ? ' · ' + S.lord.age + '岁' : ' · 已故') + '</span>' +
    '<span>阿家 ' + (S.jia.alive !== false ? S.jia.name + ' · ' + S.jia.age + '岁' : '已故') + '</span>' +
    '<span>子女 ' + kids + ' 人</span><span>孙辈 ' + grand + ' 人</span>' +
    '<span>待决家事 <b class="text-jin">' + S.asks.length + '</b></span><span>纪事 ' + (S.chron || []).length + ' 则</span></div>' + end;
  const keyTags = ['闺阁', '及笄', '入府', '婚', '生', '丧', '仕', '传家', '终', '家'];
  const items = (S.chron || []).filter(function (c) { return keyTags.indexOf(c.tag) >= 0; }).slice(0, 60);
  document.getElementById('ageLine').innerHTML = items.length ? '<ol class="relative border-l border-ink/20 ml-1.5 space-y-2.5">' + items.map(function (c) {
    return '<li class="pl-3 relative"><span class="absolute -left-[5px] top-[6px] w-2.5 h-2.5 rounded-full ' + (TAG_C[c.tag] || 'bg-ink-400') + '"></span><p class="text-[11px] text-ink-400">' + c.t + ' · 女君' + c.age + '岁</p><p class="text-[12px] leading-snug">' + c.x + '</p></li>';
  }).join('') + '</ol>' : '<p class="text-[12px] text-ink-400">尚无大事。</p>';
}

/* ===== 待决家事 ===== */
function askCard(a) {
  const k = a.kid ? K(S, a.kid) : null;
  let head = '', body = '', ops = '';
  if (a.kind === 'marry' && k) {
    head = k.name + '议婚';
    body = k.title + ' · ' + k.age + '岁 · 志趣' + k.trait + '。' + (k.heartKnown && k.heart ? '<span class="text-zhu">你知其心属' + k.heart.who + (k.heart.low ? '（出身寒微）' : '') + '。</span>' : '其心事你未必尽知。') + (k.divorced ? '前番婚事已离绝。' : '') + ' <a href="match.html?id=' + encodeURIComponent(k.id) + '" class="text-zhu underline">往婚配细议 · 遣媒 · 行六礼</a>';
    ops = a.opts.map(function (o, i) {
      const rel = o.clan ? relName(S.clans[o.clan].rel) : '无旧';
      return btn('许' + o.who, (o.clan ? clanLabel(o.clan) + ' · 两家' + rel : '门第稍逊') + ' · ' + o.note, "resolve('" + a.id + "','p'," + i + ")");
    }).join('');
    if (k.heart && k.heartKnown && !a.opts.some(function (o) { return o.clan && o.clan === k.heart.clan; })) ops += btn('顺其心意 · 许' + k.heart.who, k.heart.low ? '儿女得遂所愿；士林或讥“婚宦失类”，贤名与威望将损' : '儿女得遂所愿', "resolve('" + a.id + "','h',0)", 'border-zhu/50 bg-zhu/5 hover:border-zhu');
    ops += btn('暂缓一年', '冰人怏怏而去，提亲诸家略有不快', "resolve('" + a.id + "','w',0)");
  } else if (a.kind === 'career' && k) {
    head = k.name + '前程';
    body = k.title + ' · ' + k.age + '岁 · ' + k.trait + '之性 · 才学均值 ' + Math.round(kidAvg(k)) + '。州中正将评品第；人各有志，你只能扶一把，替不了他的路。';
    ops = btn('听其自择', '依其性情才学，或仕、或隐、或从戎', "resolve('" + a.id + "','free',0)");
    Object.keys(S.clans).filter(function (c) { return S.clans[c].rel >= 60; }).slice(0, 3).forEach(function (c) {
      ops += btn('托' + clanLabel(c) + '举荐', '私库-60 · 品第更优 · 人情用去一分', "resolve('" + a.id + "','tuo','" + c + "')", '', S.me.zi < 60);
    });
    ops += btn('令其留家承业', '主持庄园与宗族庶务，不入仕途', "resolve('" + a.id + "','jia',0)");
  } else if (a.kind === 'heart' && k) {
    head = k.name + '的心事';
    body = k.name + '红着脸向你吐露：心中系着' + (k.heart ? k.heart.who : '一人') + (k.heart && k.heart.low ? '，对方出身寒微' : '') + '。此心不由你，你能决定的只是如何回应。';
    ops = btn('默许其情', '亲近+ · 日后议婚可顺其心意', "resolve('" + a.id + "','ok',0)") +
      btn('劝其断念', '亲近- · 或真断，或藏得更深', "resolve('" + a.id + "','no',0)") +
      btn('不置可否', '只当未曾听见', "resolve('" + a.id + "','mute',0)");
  } else if (a.kind === 'quarrel') {
    const b = K(S, a.kid2);
    head = (k ? k.name : '') + '与' + (b ? b.name : '') + '相争';
    body = '二人' + a.topic + '，闹到了正寝。' + (k && b ? k.name + '（' + (k.di ? '嫡' : '庶') + '，' + k.age + '岁）、' + b.name + '（' + (b.di ? '嫡' : '庶') + '，' + b.age + '岁）。' : '');
    ops = btn('依礼而断', '嫡先于庶、长先于幼；输者之母或生怨', "resolve('" + a.id + "','li',0)") +
      btn('各责其过', '两人皆罚抄书，府中称持平', "resolve('" + a.id + "','ge',0)") +
      (lordOn() ? btn('交郎君去断', '郎君自有偏向，非你所能左右', "resolve('" + a.id + "','lang',0)") : '') +
      btn('私下分别抚慰', '私库-20 · 两边都暖一暖', "resolve('" + a.id + "','fu',0)", '', S.me.zi < 20);
  } else if (a.kind === 'clan' && S.clans[a.clan]) {
    head = clanLabel(a.clan) + '相托';
    body = clanLabel(a.clan) + a.topic + '。两家今为「' + relName(S.clans[a.clan].rel) + '」。';
    ops = btn('鼎力相助', '私库-60 · 两家交好；或得罪其对头', "resolve('" + a.id + "','help',0)", '', S.me.zi < 60) +
      btn('婉言谢绝', '两家略疏', "resolve('" + a.id + "','no',0)") +
      btn('落井下石', '结仇 · 威望+ · 其对头与你亲近', "resolve('" + a.id + "','harm',0)", 'border-zhu/40 hover:border-zhu');
  } else if (a.kind === 'bing') {
    head = '女君卧病';
    body = '入冬以来，你咳得厉害，夜里常常惊醒（体魄 ' + meHp() + '）。病中最见人心：谁来侍疾、谁只遣人问一声，你都看在眼里。';
    ops = btn('延请名医', '私库-150 · 体魄+22', "resolve('" + a.id + "','yi',0)", '', S.me.zi < 150) +
      btn('令儿女侍疾', '亲近者越多，病好得越快；疏远的儿女会推托', "resolve('" + a.id + "','shi',0)") +
      btn('静卧听天', '贤名+1 · 体魄+3', "resolve('" + a.id + "','ting',0)");
  } else if (a.kind === 'xifu') {
    const b = K(S, a.kid2), wa = k && k.wife, wb = b && b.wife;
    if (!wa || !wb) return '';
    head = '诸媳争主母之位';
    body = k.name + '之妻' + wa.name + '（长媳，与你怨 ' + (wa.yuan || 0) + '）与' + b.name + '之妻' + wb.name + '（与你怨 ' + (wb.yuan || 0) + '）明争暗斗，都想将来接你的库钥。早定名分，免得你身后兄弟阋墙。';
    ops = btn('立长媳', '依礼法 · 威望+2 · 次媳与其夫生怨', "resolve('" + a.id + "','zhang',0)") +
      btn('立贤媳', '择与你更亲者 · 贤名+3 · 落选者怨深', "resolve('" + a.id + "','xian',0)") +
      btn('各管一摊', '暂不立主 · 两边都不满，留待来日', "resolve('" + a.id + "','fen',0)");
  } else if (a.kind === 'jiaoyao') {
    head = '交出库钥';
    body = '你掌中馈已数十年。如今族中尊长、儿媳都在等你一句话。放手，便是从当家主母退为太夫人。';
    ops = btn('交予下一任主母', '威望-8 · 贤名+5 · 卸下重担，体魄+8', "resolve('" + a.id + "','jiao',0)") +
      btn('再掌几年', '威望+2 · 儿媳生怨 · 劳心伤神，体魄-4', "resolve('" + a.id + "','liu',0)") +
      btn('令诸媳共理', '威望-4 · 诸媳怨消，各得其权', "resolve('" + a.id + "','gong',0)");
  } else if (a.kind === 'yizhu') {
    head = '立下遗嘱';
    body = '你命人取来纸笔，把私库、田庄与身后诸事一一交代。怎么分，便是你留给这个家最后的规矩。';
    ops = btn('嫡长独承', '威望+3 · 嫡长亲近+ · 余子与庶母生怨', "resolve('" + a.id + "','zhang',0)") +
      btn('诸子均分', '贤名+4 · 诸子亲近+3 · 威望-3', "resolve('" + a.id + "','jun',0)") +
      btn('厚待亲养', '亲养者亲近+8 · 他人亲近-8', "resolve('" + a.id + "','yang',0)") +
      btn('散私库于旧人', '私库减半 · 贤名+6 · 诸院怨消', "resolve('" + a.id + "','san',0)");
  } else {
    return '';
  }
  const late = S.year - a.y >= 1;
  return '<div class="p-4 rounded-[4px] bg-paper border border-ink/10">' +
    '<div class="flex items-center gap-2"><iconify-icon icon="' + ({ marry: 'mdi:ring', career: 'mdi:school-outline', heart: 'mdi:heart-half-full', quarrel: 'mdi:sword-cross', clan: 'mdi:bank-outline', bing: 'mdi:pill', xifu: 'mdi:account-switch-outline', jiaoyao: 'mdi:key-chain-variant', yizhu: 'mdi:script-text-outline' }[a.kind]) + '" class="text-[20px] text-zhu"></iconify-icon><b class="font-kai text-[20px]">' + head + '</b><span class="text-[11px] text-ink-400">' + yearStr(a.y) + '起</span>' + (late ? '<span class="ml-auto text-[11px] text-zhu">再拖延，旁人便要替你作主了</span>' : '') + '</div>' +
    '<p class="mt-1.5 text-[13px] leading-relaxed text-ink-600">' + body + '</p>' +
    '<div class="mt-3 grid grid-cols-3 gap-2">' + ops + '</div></div>';
}
function renderAsk() {
  if (!S.asks.length) return '<div class="h-full grid place-items-center text-center"><div><iconify-icon icon="mdi:leaf-maple" class="text-[48px] text-dai"></iconify-icon><p class="font-kai text-[24px] mt-1">家中暂无待决之事</p><p class="text-[13px] text-ink-500 text-ink-600 mt-1">儿女婚嫁、前程、心事与世家往来，会随岁月自己找上门来。</p><a href="schedule.html" class="inline-block mt-4 px-5 py-2 bg-ink text-paper-light rounded-[3px] text-[14px]">去过日子</a></div></div>';
  return '<div class="space-y-3">' + S.asks.map(askCard).join('') + '</div>';
}
function resolve(id, c, arg) {
  const a = S.asks.find(function (x) { return x.id === id; });
  if (!a) return;
  const k = a.kid ? K(S, a.kid) : null;
  let t = '';
  if (a.kind === 'marry' && k) {
    if (c === 'w') {
      k.waitTo = k.age + 1;
      a.opts.forEach(function (o) { if (o.clan && S.clans[o.clan]) S.clans[o.clan].rel = clamp(S.clans[o.clan].rel - 2); });
      t = '你暂且按下' + k.name + '的婚事，冰人怏怏而去。';
    } else if (c === 'h' && k.heart) {
      t = marryKid(k, { clan: k.heart.clan, who: k.heart.who, heart: true, low: k.heart.low }, 'heart').t;
    } else if (c === 'p') {
      const o = a.opts[arg];
      a.opts.forEach(function (x, i) { if (i !== arg && x.clan && S.clans[x.clan]) S.clans[x.clan].rel = clamp(S.clans[x.clan].rel - 4); });
      t = marryKid(k, o, 'mother').t;
    }
  } else if (a.kind === 'career' && k) {
    t = c === 'tuo' ? '你备下厚礼，托' + clanLabel(arg) + '在中正面前美言。' + careerKid(k, 'tuo', arg) : careerKid(k, c);
  } else if (a.kind === 'heart' && k) {
    if (c === 'ok') { k.bond = clamp(k.bond + 6); t = '你只说了一句“且看缘分”。' + k.name + '眼中一亮，深深一拜。'; }
    else if (c === 'no') {
      k.bond = clamp(k.bond - 8);
      if (Math.random() < 0.5) { k.heart = null; t = k.name + '低头应了。过了些时日，那份心思似乎真的淡了。'; }
      else { k.heartKnown = false; t = k.name + '嘴上应了，转身却把一方旧帕子藏得更深。从此这桩心事，不再与你说。'; }
    } else t = '你没有说话。' + k.name + '等了许久，悄悄退了出去。';
  } else if (a.kind === 'quarrel') {
    const b = K(S, a.kid2);
    if (k && b) {
      if (c === 'li') {
        const w = (k.di && !b.di) ? k : ((b.di && !k.di) ? b : (k.age >= b.age ? k : b));
        const l = w === k ? b : k;
        w.bond = clamp(w.bond + 3); l.bond = clamp(l.bond - 6);
        const lm = P(S, l.mother);
        if (lm) lm.yuan = clamp(lm.yuan + 6);
        S.me.wei = clamp(S.me.wei + 2);
        t = '你依礼断了：' + w.name + '为先。' + l.name + '默然退下，' + (lm ? lm.call + '闻之不悦。' : '良久不语。');
      } else if (c === 'ge') {
        k.bond = clamp(k.bond - 2); b.bond = clamp(b.bond - 2); S.me.xian = clamp(S.me.xian + 2);
        t = '二人各罚抄《孝经》一遍。府中都说女君持平。';
      } else if (c === 'lang') {
        const wk = function (x) { return x.mother === 'me' ? S.me.chong : (P(S, x.mother) ? P(S, x.mother).chong : 30); };
        const w = Math.random() * (wk(k) + wk(b)) < wk(k) ? k : b;
        const l = w === k ? b : k;
        l.bond = clamp(l.bond - 4); S.me.wei = clamp(S.me.wei - 2);
        t = '郎君听罢，偏向了' + w.name + '。这是郎君的心意，你也只能看着' + l.name + '红了眼眶。';
      } else {
        S.me.zi = Math.max(0, S.me.zi - 20); k.bond = clamp(k.bond + 3); b.bond = clamp(b.bond + 3);
        t = '你分别唤二人来，各赏了一盒点心，好言劝慰。';
      }
    }
  } else if (a.kind === 'clan' && S.clans[a.clan]) {
    const cl = S.clans[a.clan];
    const others = Object.keys(S.clans).filter(function (x) { return x !== a.clan; });
    const rival = others.length ? pickOne(others) : null;
    if (c === 'help') {
      S.me.zi = Math.max(0, S.me.zi - 60); cl.rel = clamp(cl.rel + 15);
      if (rival && Math.random() < 0.5) { S.clans[rival].rel = clamp(S.clans[rival].rel - 5); t = '你出钱出力，' + clanLabel(a.clan) + '感念不已；只是' + clanLabel(rival) + '因此对你颇有微词。'; }
      else t = '你出钱出力，' + clanLabel(a.clan) + '感念不已，逢人便说女君仗义。';
    } else if (c === 'no') {
      cl.rel = clamp(cl.rel - 6);
      t = '你婉言谢绝。来人礼数周全地告退，两家却从此淡了些。';
    } else {
      cl.rel = clamp(cl.rel - 25); S.me.wei = clamp(S.me.wei + 4);
      if (rival) S.clans[rival].rel = clamp(S.clans[rival].rel + 10);
      t = '你不但未帮，反将此事透给了' + (rival ? clanLabel(rival) : '旁人') + '。' + clanLabel(a.clan) + '自此与你结下仇怨。';
    }
    chronAdd(S, t, '人情');
  } else if (a.kind === 'bing') {
    if (c === 'yi') { S.me.zi = Math.max(0, S.me.zi - 150); S.me.hp = clamp(meHp() + 22); t = '名医自会稽请来，施针用药月余，你终于能下床走动了。'; }
    else if (c === 'shi') {
      const ks = S.kids.filter(function (x) { return x.alive !== false && x.father == null && x.age >= 12 && !x.away; });
      const near = ks.filter(function (x) { return (x.bond || 0) >= 50; }), far = ks.filter(function (x) { return (x.bond || 0) < 50; });
      near.forEach(function (x) { x.bond = clamp(x.bond + 3); });
      far.forEach(function (x) { x.bond = clamp((x.bond || 0) - 2); });
      S.me.hp = clamp(meHp() + Math.min(18, 4 + near.length * 6));
      t = near.length ? near.map(function (x) { return x.name; }).join('、') + '轮流守在榻前，亲尝汤药。' + (far.length ? far.map(function (x) { return x.name; }).join('、') + '只遣人送来些补品。' : '') + '你的病渐渐好了。'
        : '你命儿女侍疾，来的人却寥寥。药是婢女端的，夜是自己熬的。';
    } else { S.me.xian = clamp(S.me.xian + 1); S.me.hp = clamp(meHp() + 3); t = '你不让人声张，只每日静卧读经。病去得慢，府中却都说女君心性坚忍。'; }
  } else if (a.kind === 'xifu') {
    const b = K(S, a.kid2);
    if (k && b && k.wife && b.wife) {
      if (c === 'fen') {
        S.flags.zhuMu = 'fen'; k.wife.yuan = clamp((k.wife.yuan || 0) + 5); b.wife.yuan = clamp((b.wife.yuan || 0) + 5);
        t = '你让' + k.wife.name + '管内账、' + b.wife.name + '管外务。两人都谢了恩，出门时却谁也没看谁。';
      } else {
        const w = c === 'zhang' ? k : ((k.wife.yuan || 0) <= (b.wife.yuan || 0) ? k : b), l = w === k ? b : k;
        S.flags.zhuMu = w.id;
        l.wife.yuan = clamp((l.wife.yuan || 0) + (c === 'zhang' ? 15 : 20)); l.bond = clamp((l.bond || 0) - (c === 'zhang' ? 5 : 8));
        w.wife.yuan = clamp((w.wife.yuan || 0) - 10);
        if (c === 'zhang') S.me.wei = clamp(S.me.wei + 2); else S.me.xian = clamp(S.me.xian + 3);
        t = '你当着族人定下：日后主中馈者，' + w.name + '之妻' + w.wife.name + '。' + l.name + '夫妇行礼退下，脸色难看。';
      }
      chronAdd(S, t, '传家');
    }
  } else if (a.kind === 'jiaoyao') {
    const wives = S.kids.filter(function (x) { return x.alive !== false && x.father == null && x.wife; });
    if (c === 'jiao') {
      const heir = K(S, S.flags.zhuMu) || wives.sort(function (x, y) { return y.age - x.age; })[0];
      S.flags.keyHanded = true; S.me.wei = clamp(S.me.wei - 8); S.me.xian = clamp(S.me.xian + 5); S.me.hp = clamp(meHp() + 8);
      if (heir && heir.wife) heir.wife.yuan = clamp((heir.wife.yuan || 0) - 15);
      t = '你把那串摩挲得发亮的库钥放进' + (heir && heir.wife ? heir.wife.name : '儿媳') + '掌心。她跪下接了。那一夜，你睡得出奇地沉。';
    } else if (c === 'liu') {
      S.me.wei = clamp(S.me.wei + 2); S.me.hp = clamp(meHp() - 4);
      wives.forEach(function (x) { x.wife.yuan = clamp((x.wife.yuan || 0) + 8); });
      t = '你只淡淡一句：“我还没老糊涂。”库钥仍挂在你腰间，儿媳们晨省时愈发小心了。';
    } else {
      S.flags.keyHanded = true; S.me.wei = clamp(S.me.wei - 4);
      wives.forEach(function (x) { x.wife.yuan = clamp((x.wife.yuan || 0) - 5); });
      t = '你把中馈分作几份，令诸媳共理，每月到正寝回一次话。';
    }
    chronAdd(S, t, '传家');
  } else if (a.kind === 'yizhu') {
    const ks = S.kids.filter(function (x) { return x.alive !== false && x.father == null; });
    S.flags.will = c;
    if (c === 'zhang') {
      const e = ks.filter(function (x) { return x.sex === '男' && x.di; }).sort(function (x, y) { return y.age - x.age; })[0];
      ks.forEach(function (x) { x.bond = clamp((x.bond || 0) + (x === e ? 6 : -8)); if (x !== e && P(S, x.mother)) P(S, x.mother).yuan = clamp(P(S, x.mother).yuan + 10); });
      S.me.wei = clamp(S.me.wei + 3);
      t = '遗嘱写定：家业由' + (e ? e.name : '嫡长') + '一人承继，余子各给田宅若干。几房庶母在背后红了眼。';
    } else if (c === 'jun') {
      ks.forEach(function (x) { x.bond = clamp((x.bond || 0) + 3); });
      S.me.xian = clamp(S.me.xian + 4); S.me.wei = clamp(S.me.wei - 3);
      t = '遗嘱写定：田庄铺面，诸子均分，嫡庶无别。族老摇头，儿女们却都松了口气。';
    } else if (c === 'yang') {
      ks.forEach(function (x) { x.bond = clamp((x.bond || 0) + (x.raise === 'me' ? 8 : -8)); });
      t = '遗嘱写定：亲手带大的孩子多分一份。另几个孩子听说后，许久没来请安。';
    } else {
      S.me.zi = Math.floor(S.me.zi / 2); S.me.xian = clamp(S.me.xian + 6);
      S.people.forEach(function (p) { if (p.status !== 'gone') p.yuan = clamp(p.yuan - 10); });
      t = '你把私库散了一半给跟了你几十年的婢仆、旧人。领赏的老嬷嬷跪在阶下，哭得说不出话。';
    }
    chronAdd(S, t, '传家');
  }
  S.asks = S.asks.filter(function (x) { return x.id !== id; });
  addLog(S, t);
  saveGame(S);
  showToast('家事已断', t || '此事已了。');
  render();
}

/* ===== 子孙谱 ===== */
function setWay(id, w) {
  const k = K(S, id);
  if (!k || k.raise !== 'me' || !WAYS[w]) return;
  k.way = w;
  saveGame(S);
  render();
}
function kidCard(k) {
  const own = k.raise === 'me' && k.age < 18 && !k.away;
  const raiser = k.raise === 'me' ? '嫡母' + meName(S) : momName(k.raise);
  const status = [];
  if (k.spouse) status.push((k.sex === '女' ? '嫁' : '娶') + k.spouse + (k.marr ? '（' + k.marr + '）' : ''));
  else if (k.age >= (k.sex === '男' ? 17 : 14)) status.push('待字');
  if (k.career) status.push(k.career);
  if (k.issue && k.sex === '女') status.push('在夫家育有' + k.issue + '子女');
  const heart = k.spouse ? '' : (k.heart && k.heartKnown ? '心属' + k.heart.who : (k.age >= 13 ? '心事未明' : ''));
  const ways = own ? '<div class="mt-2 flex items-center gap-1 flex-wrap"><span class="text-[11px] text-ink-400 mr-1">教养之道</span>' + Object.keys(WAYS).map(function (w) {
    return '<button onclick="setWay(\'' + k.id + '\',\'' + w + '\')" title="' + WAYS[w].d + '" class="px-1.5 py-[1px] text-[11px] rounded-[2px] border ' + (k.way === w ? 'bg-ink text-paper-light border-ink' : 'border-ink/25 hover:border-ink/60') + '">' + WAYS[w].n + '</button>';
  }).join('') + '</div>' : '<p class="mt-2 text-[11px] text-ink-400">教养：' + raiser + (k.age < 18 ? ' · ' + WAYS[k.way].n + '（非你所定）' : '') + '</p>';
  const lifeL = (k.life || []).slice(0, 3).map(function (l) { return '<li>' + l.age + '岁　' + l.x + '</li>'; }).join('');
  return '<div class="p-3 rounded-[4px] bg-paper border border-ink/10 flex gap-3">' +
    '<div class="w-[54px] shrink-0 flex flex-col items-center"><span class="w-11 h-11 rounded-full ' + (k.di ? 'bg-zhu' : 'bg-ink-400') + ' text-paper-light grid place-items-center font-kai text-[20px]">' + k.name.charAt(1) + '</span><span class="mt-1 text-[11px] text-ink-400">' + k.age + '岁</span></div>' +
    '<div class="flex-1 min-w-0"><div class="flex items-center gap-1.5 flex-wrap"><a href="kid.html?id=' + encodeURIComponent(k.id) + '" title="查看子嗣详情" class="font-kai text-[18px] font-bold hover:text-zhu hover:underline">' + k.name + (k.ming ? '<span class="text-[12px] text-ink-400">（名' + k.ming + '）</span>' : '') + '</a><span class="text-[11px] px-1.5 border ' + (k.di ? 'border-zhu text-zhu' : 'border-ink-400 text-ink-400') + ' rounded-[2px]">' + k.title + '</span><span class="text-[11px] px-1.5 bg-dai/10 text-dai rounded-[2px]">' + k.trait + '</span>' + (heart ? '<span class="text-[11px] px-1.5 bg-zhu/10 text-zhu rounded-[2px]">' + heart + '</span>' : '') + '<span class="ml-auto text-[11px] text-ink-400">亲近 ' + k.bond + '</span></div>' +
    '<p class="text-[12px] text-ink-600 mt-[2px]">' + (status.length ? status.join(' · ') : (k.age < 6 ? '尚在襁褓与膝下' : '在家受教')) + '</p>' +
    '<div class="mt-1.5 grid grid-cols-4 gap-x-3">' + bar('经', k.jing, 'bg-ink') + bar('谈', k.tan, 'bg-dai') + bar('书', k.shu, 'bg-jin') + bar('仪', k.yi, 'bg-zhu') + '</div>' + ways +
    (lifeL ? '<ul class="mt-2 text-[11px] text-ink-600 leading-relaxed space-y-[2px] border-t border-dashed border-ink/15 pt-1.5">' + lifeL + '</ul>' : '') + '</div></div>';
}
function renderTree() {
  const alive = S.kids.filter(function (k) { return k.alive !== false; });
  const top = alive.filter(function (k) { return k.father == null; });
  let html = '<p class="text-[12px] text-ink-400 tracking-widest mb-2">子女 · ' + top.length + ' 人</p><div class="grid grid-cols-2 gap-2">' + (top.length ? top.map(kidCard).join('') : '<p class="text-[13px] text-ink-400">膝下尚空。</p>') + '</div>';
  top.forEach(function (f) {
    const gs = alive.filter(function (k) { return k.father === f.id; });
    if (!gs.length) return;
    html += '<p class="text-[12px] text-ink-400 tracking-widest mt-4 mb-2">孙辈 · ' + f.name + '房（母' + (f.wife ? f.wife.name : '—') + '）</p><div class="grid grid-cols-2 gap-2">' + gs.map(kidCard).join('') + '</div>';
  });
  const deep = alive.filter(function (k) { return k.father != null && !top.some(function (f) { return f.id === k.father; }); });
  if (deep.length) html += '<p class="text-[12px] text-ink-400 tracking-widest mt-4 mb-2">曾孙辈</p><div class="grid grid-cols-2 gap-2">' + deep.map(kidCard).join('') + '</div>';
  if (S.elders && S.elders.length) {
    html += '<p class="text-[12px] text-ink-400 tracking-widest mt-4 mb-2">前代 · 已入宗谱</p><div class="text-[12px] text-ink-600 leading-relaxed space-y-1">' + S.elders.map(function (e) { return '<p>' + e.name + '（' + e.title + '）' + (e.spouse ? ' · 配' + e.spouse : '') + (e.career ? ' · ' + e.career : '') + '</p>'; }).join('') + '</div>';
  }
  return html;
}

/* ===== 人情世家：交好与结仇 ===== */
function relWord(yuan) { return yuan <= 20 ? '亲近' : (yuan <= 45 ? '寻常' : (yuan < 85 ? '有隙' : '结怨')); }
function renRow(id, name, sub, state, goodL, goodS, badL, badS, cost) {
  const used = S.favor[id] === monthKey();
  return '<div class="flex items-center gap-3 p-3 rounded-[4px] bg-paper border border-ink/10">' +
    '<span class="w-9 h-9 shrink-0 rounded-full bg-dai text-paper-light grid place-items-center font-kai">' + name.charAt(name.length > 2 ? 0 : name.length - 1) + '</span>' +
    '<div class="flex-1 min-w-0"><p><b class="text-[14px]">' + name + '</b><span class="ml-2 text-[11px] text-ink-400">' + sub + '</span></p><p class="text-[12px] text-ink-600">' + state + (used ? '<span class="ml-2 text-ink-400">本月已有往来</span>' : '') + '</p></div>' +
    '<div class="w-[300px] shrink-0 grid grid-cols-2 gap-1.5">' + btn(goodL, goodS, "ren('" + id + "','good')", 'border-dai/40 bg-dai/5 hover:border-dai', used || S.me.zi < cost) + btn(badL, badS, "ren('" + id + "','bad')", 'border-zhu/40 hover:border-zhu', used) + '</div></div>';
}
function renderRen() {
  let html = '<p class="text-[12px] text-ink-400 tracking-widest mb-2">家中之人 · 每人每月一次往来；对方如何回应，由其本心</p><div class="space-y-2">';
  if (lordOn()) html += renRow('lord', S.lord.name, '郎君', '恩眷 ' + S.me.chong, '置办雅集', '私库-50 · 郎君未必领情', '冷落郎君', '宠-10 · 威望+2', 50);
  if (S.jia.alive !== false) html += renRow('jia', S.jia.name + '太夫人', '阿家', '对你之意 ' + S.me.jia, '奉经卷珍药', '私库-30', '当面顶撞', '阿家-12 威望+3 贤名-3', 30);
  S.people.filter(function (p) { return p.status !== 'gone'; }).forEach(function (p) {
    html += renRow('p:' + p.id, p.call, RANKS[p.rank] + ' · ' + p.age + '岁', '与你：' + relWord(p.yuan) + '（怨 ' + p.yuan + '）', '赠衣料首饰', '私库-30 · 怨深者未必领情', '减例申饬', '怨+15 威望+3 贤名-2', 30);
  });
  S.kids.filter(function (k) { return k.wife && !k.away && k.alive !== false; }).forEach(function (k) {
    html += renRow('w:' + k.id, k.wife.name, k.name + '之妻 · 新妇', '与你：' + relWord(k.wife.yuan) + '（怨 ' + k.wife.yuan + '）', '传以理家之道', '私库-20', '立规矩', '怨+15 威望+2', 20);
  });
  html += '</div><p class="text-[12px] text-ink-400 tracking-widest mt-5 mb-2">诸世家 · 婚宦往来皆系于此</p><div class="grid grid-cols-2 gap-2">';
  Object.keys(S.clans).forEach(function (c) {
    const v = S.clans[c].rel;
    const ties = S.kids.filter(function (k) { return k.spouse && k.spouse.indexOf(clanLabel(c)) >= 0; }).map(function (k) { return k.name; });
    const used = S.favor['c:' + c] === monthKey();
    html += '<div class="p-3 rounded-[4px] bg-paper border border-ink/10">' +
      '<div class="flex items-center gap-2"><b class="font-kai text-[18px]">' + clanLabel(c) + '</b>' + (c === S.natal ? '<span class="text-[11px] px-1.5 bg-zhu text-paper-light rounded-[2px]">本家</span>' : '') + '<span class="ml-auto text-[12px] ' + (v >= 60 ? 'text-dai' : (v < 20 ? 'text-zhu' : 'text-ink-600')) + '">' + relName(v) + ' · ' + v + '</span></div>' +
      '<div class="mt-1 h-1.5 bg-ink/10 rounded-full overflow-hidden"><div class="h-full ' + (v >= 60 ? 'bg-dai' : (v < 20 ? 'bg-zhu' : 'bg-jin')) + '" style="width:' + v + '%"></div></div>' +
      '<p class="mt-1 text-[11px] text-ink-400">' + (ties.length ? '姻亲：' + ties.join('、') : '尚无姻亲') + (used ? ' · 本月已有往来' : '') + '</p>' +
      '<div class="mt-2 grid grid-cols-2 gap-1.5">' + btn('遣人致礼', '私库-50', "ren('c:" + c + "','good')", 'border-dai/40 bg-dai/5 hover:border-dai', used || S.me.zi < 50) + btn('宴上讥其门风', '结仇 · 威望+2', "ren('c:" + c + "','bad')", 'border-zhu/40 hover:border-zhu', used) + '</div></div>';
  });
  return html + '</div>';
}
function rint(a, b) { return a + Math.floor(Math.random() * (b - a + 1)); }
function ren(id, how) {
  if (S.favor[id] === monthKey()) return;
  const m = S.me;
  let t = '';
  if (id === 'lord') {
    if (how === 'good') { m.zi = Math.max(0, m.zi - 50); const g = rint(0, 8); m.chong = clamp(m.chong + g); t = g >= 4 ? '雅集上郎君与诸名士谈至夜半，回来时对你笑了一笑。' : '雅集办得体面，郎君却兴致寥寥，早早散了。'; }
    else { m.chong = clamp(m.chong - 10); m.wei = clamp(m.wei + 2); t = '你闭门不见。郎君在廊下立了片刻，拂袖而去。'; }
  } else if (id === 'jia') {
    if (how === 'good') { m.zi = Math.max(0, m.zi - 30); const g = rint(4, 10); m.jia = clamp(m.jia + g); t = '阿家摩挲着经卷，' + (g >= 7 ? '难得夸了你一句“懂事”。' : '只淡淡说了句“放下吧”。'); }
    else { m.jia = clamp(m.jia - 12); m.wei = clamp(m.wei + 3); m.xian = clamp(m.xian - 3); t = '你当面顶撞了阿家。满堂婢仆噤声，阿家手中念珠断了线。'; }
  } else if (id.indexOf('p:') === 0) {
    const p = P(S, id.slice(2));
    if (!p) return;
    if (how === 'good') {
      m.zi = Math.max(0, m.zi - 30);
      if (p.status === 'yuan' && Math.random() < 0.5) { p.yuan = clamp(p.yuan - 2); t = p.call + '冷冷收下，连谢字都说得勉强。'; }
      else { const g = rint(4, 12); p.yuan = clamp(p.yuan - g); t = p.call + (g >= 8 ? '捧着衣料红了眼眶，次日晨省来得格外早。' : '恭恭敬敬谢了赏，心里怎么想，你却看不透。'); }
    } else { p.yuan = clamp(p.yuan + 15); p.chong = clamp(p.chong - 3); m.wei = clamp(m.wei + 3); m.xian = clamp(m.xian - 2); t = '你当众减了' + p.call + '的月例。她伏地谢罪，起身时眼神却变了。'; }
  } else if (id.indexOf('w:') === 0) {
    const k = K(S, id.slice(2));
    if (!k || !k.wife) return;
    if (how === 'good') { m.zi = Math.max(0, m.zi - 20); const g = rint(5, 12); k.wife.yuan = clamp(k.wife.yuan - g); t = '你手把手教' + k.wife.name + '核账理家，她渐渐肯与你说些体己话了。'; }
    else { k.wife.yuan = clamp(k.wife.yuan + 15); m.wei = clamp(m.wei + 2); t = '你给' + k.wife.name + '立了规矩，晨省加倍。' + k.name + '夹在中间，左右为难。'; }
  } else if (id.indexOf('c:') === 0) {
    const c = id.slice(2), cl = S.clans[c];
    if (!cl) return;
    if (how === 'good') { m.zi = Math.max(0, m.zi - 50); const g = rint(5, 12); cl.rel = clamp(cl.rel + g); t = clanLabel(c) + (g >= 9 ? '回了厚礼，还请你来年上巳同游。' : '收下礼物，回书客气而疏淡。'); }
    else { cl.rel = clamp(cl.rel - 15); m.wei = clamp(m.wei + 2); t = '宴集之上，你一句话讥得' + clanLabel(c) + '女眷满面通红。此仇他们会记着。'; }
    chronAdd(S, t, '人情');
  }
  S.favor[id] = monthKey();
  addLog(S, t);
  saveGame(S);
  showToast(how === 'good' ? '交好' : '结仇', t);
  render();
}

/* ===== 家族纪事 ===== */
let jiTag = '全部', jiKw = '';
function jiTagOf(c) { return c.tag || '事'; }
function jiEsc(v) { return String(v).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;'); }
function jiFiltered() {
  const kw = jiKw.trim();
  return (S.chron || []).filter(function (c) {
    if (jiTag !== '全部' && jiTagOf(c) !== jiTag) return false;
    if (kw && (String(c.x) + ' ' + String(c.t)).indexOf(kw) < 0) return false;
    return true;
  });
}
function jiItems() {
  const list = jiFiltered();
  if (!list.length) return '<li class="flex flex-col items-center gap-2 py-10 text-ink-400"><iconify-icon icon="mdi:script-text-outline" class="text-[32px]"></iconify-icon><span class="font-kai text-[16px]">卷中未见此类纪事</span><span class="text-[12px]">可换一类，或清去检索之字</span></li>';
  return list.map(function (c) {
    return '<li class="flex gap-3 p-2.5 rounded-[3px] bg-paper/70 border border-ink/10"><span class="shrink-0 w-[92px] text-[11px] text-ink-400 leading-tight">' + c.t + '<br>女君' + c.age + '岁</span><span class="shrink-0 h-5 px-1.5 rounded-[2px] text-[11px] text-paper-light grid place-items-center ' + (TAG_C[c.tag] || 'bg-ink-400') + '">' + (c.tag || '事') + '</span><span class="text-[13px] leading-relaxed">' + c.x + '</span></li>';
  }).join('');
}
function jiSetTag(t) { jiTag = t; render(); }
function jiSetKw(v) {
  jiKw = v;
  document.getElementById('jiList').innerHTML = jiItems();
  document.getElementById('jiCount').textContent = jiFiltered().length;
}
function jiReset() { jiTag = '全部'; jiKw = ''; render(); }
function renderJi() {
  const list = S.chron || [];
  const counts = {}, order = [];
  list.forEach(function (c) { const t = jiTagOf(c); if (!counts[t]) { counts[t] = 0; order.push(t); } counts[t]++; });
  if (jiTag !== '全部' && !counts[jiTag]) jiTag = '全部';
  const chip = function (t, n) {
    const on = t === jiTag;
    return '<button onclick="jiSetTag(\'' + t + '\')" class="flex items-center gap-1 h-7 px-2.5 rounded-[3px] text-[12px] border ' + (on ? 'bg-ink text-paper-light border-ink' : 'border-ink/20 hover:bg-ink/10') + '">' + (t === '全部' ? '' : '<span class="w-2 h-2 rounded-full ' + (TAG_C[t] || 'bg-ink-400') + '"></span>') + t + '<span class="' + (on ? 'text-paper-dark/70' : 'text-ink-400') + '">' + n + '</span></button>';
  };
  return '<div class="flex items-end gap-3 mb-3"><h2 class="font-kai text-[26px] leading-none">' + CLAN_MIN[S.house][1] + CLAN_MIN[S.house][0] + '氏家族纪事</h2><p class="text-[12px] text-ink-400">每一局都不一样，没有标准答案</p></div>' +
    '<div class="sticky -top-4 z-10 -mx-4 px-4 py-2 mb-3 bg-paper/95 border-b border-ink/15">' +
      '<div class="flex items-center gap-2 mb-2"><iconify-icon icon="mdi:filter-variant" class="text-[18px] text-zhu"></iconify-icon><span class="font-kai text-[15px]">检阅纪事</span>' +
        '<label class="flex-1 min-w-0 flex items-center gap-1.5 h-8 px-2.5 rounded-[3px] bg-paper-light border border-ink/20 focus-within:border-zhu"><iconify-icon icon="mdi:magnify" class="text-ink-400"></iconify-icon><input type="text" value="' + jiEsc(jiKw) + '" oninput="jiSetKw(this.value)" placeholder="检索人名、年号或事由，如：郎、婚、太元" class="flex-1 min-w-0 bg-transparent outline-none text-[13px] placeholder:text-ink-400"></label>' +
        '<span class="shrink-0 text-[12px] text-ink-400">得 <b id="jiCount" class="text-zhu">' + jiFiltered().length + '</b> / ' + list.length + ' 则</span>' +
        '<button onclick="jiReset()" class="shrink-0 h-8 px-2.5 rounded-[3px] text-[12px] border border-ink/20 hover:bg-ink/10">清除</button></div>' +
      '<div class="flex flex-wrap gap-1.5">' + chip('全部', list.length) + order.map(function (t) { return chip(t, counts[t]); }).join('') + '</div>' +
    '</div>' +
    '<ol id="jiList" class="space-y-2">' + jiItems() + '</ol>';
}

/* ===== 传中馈：一世终了，家族续写 ===== */
function passOn() {
  const h = heirCand()[0];
  if (!S.ended || !h) return;
  const oldName = meName(S), oldNatal = S.natal, w = h.wife;
  chronAdd(S, oldName + '一世已终，中馈传于' + h.name + '之妻' + w.name + '。家族纪事翻开新卷。', '传家');
  S.elders = (S.elders || []).concat(S.kids.filter(function (k) { return k.father == null || k.father !== h.id; }).map(function (k) { return { name: k.name, title: k.title, spouse: k.spouse || '', career: k.career || '' }; }));
  S.gen = (S.gen || 1) + 1;
  if (w.clan) { S.natal = w.clan; S.meName = null; } else { S.meName = w.name; }
  S.me = { xiao: '', wei: 42, xian: 50, chong: 45, zi: 200 + Math.round(S.me.zi / 2), jia: 60, age: w.age || Math.max(18, h.age - 2) };
  S.jia = { name: CLAN_MIN[oldNatal][0] + '氏', clan: oldNatal, alive: false, age: 100 };
  S.lord = { name: CLAN_MIN[S.house][0] + (h.ming || h.name.slice(1)), zi: '', office: h.career || '布衣', age: h.age, alive: true };
  S.kids = S.kids.filter(function (k) { return k.father === h.id && k.alive !== false; }).map(function (k) {
    k.father = null; k.mother = 'me'; k.raise = 'me'; k.di = true;
    k.title = '嫡' + k.title.replace('孙女', '女').replace('孙', '子');
    return k;
  });
  S.people.forEach(function (p) { if (p.status !== 'gone') { p.status = 'gone'; p.fate = '随前代退居'; } });
  EVENT_META.forEach(function (e) { if (!e.repeat) S.done[e.id] = true; });
  S.pending = null;
  S.flags = {};
  S.asks = [];
  S.favor = {};
  S.ended = false;
  S.promoReady = false;
  if (S.clans[S.natal]) S.clans[S.natal].rel = Math.max(S.clans[S.natal].rel, 72);
  addLog(S, '新女君' + meName(S) + '主中馈。');
  saveGame(S);
  showToast('家族续写', '你如今是' + meName(S) + '，' + S.me.age + '岁，' + S.lord.name + '之妻。前代恩怨已入纪事，这一世的路，重新由你来走。');
  render();
}

/* ===== 渲染 ===== */
function setTab(t) {
  tab = t;
  render();
}
function render() {
  ['ask', 'tree', 'ren', 'ji'].forEach(function (x) {
    document.getElementById('tab-' + x).className = 'px-4 py-1.5 text-[14px] rounded-[3px] ' + (x === tab ? 'bg-ink text-paper-light' : 'hover:bg-ink/10');
  });
  document.getElementById('tab-ask').textContent = '待决家事' + (S.asks.length ? '（' + S.asks.length + '）' : '');
  const panel = document.getElementById('panel');
  panel.innerHTML = tab === 'ask' ? renderAsk() : (tab === 'tree' ? renderTree() : (tab === 'ren' ? renderRen() : renderJi()));
  renderTop(S);
  renderLife();
}
function showToast(h, t) {
  document.getElementById('toastHead').textContent = h;
  document.getElementById('toastText').textContent = t;
  document.getElementById('toast').classList.remove('hidden');
  document.getElementById('toast').classList.add('flex');
}
function closeToast() {
  document.getElementById('toast').classList.add('hidden');
  document.getElementById('toast').classList.remove('flex');
}

render();
