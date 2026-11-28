const KEY = 'wuyi_jin_save_v1';
const CLANS = [
  { id: 'wang', sur: '王', jun: '琅琊临沂', type: '侨姓', tier: '甲族·第一流', seat: '建康乌衣巷', root: '故丞相王导之族', feng: '书法传家，世称“王与马，共天下”', note: '南渡侨姓之首，与司马氏共治江左' },
  { id: 'xie', sur: '谢', jun: '陈郡阳夏', type: '侨姓', tier: '甲族·新出', seat: '建康乌衣巷', root: '豫州刺史谢尚之族', feng: '雅量清谈，子弟如“芝兰玉树”', note: '谢安石尚高卧东山，门第方盛' },
  { id: 'yu', sur: '庾', jun: '颍川鄢陵', type: '侨姓', tier: '甲族·外戚', seat: '建康', root: '故太尉庾亮之族', feng: '以外戚执政，门风峻整', note: '明穆皇后母家，近年权势稍退' },
  { id: 'huan', sur: '桓', jun: '谯国龙亢', type: '侨姓', tier: '次门·军功新贵', seat: '荆州江陵', root: '征西大将军桓温之族', feng: '以兵权起家，士林颇有轻之者', note: '太原王氏曾拒桓氏求婚，门第之争可见' },
  { id: 'xi', sur: '郗', jun: '高平金乡', type: '侨姓', tier: '甲族', seat: '京口', root: '故太尉郗鉴之族', feng: '奉天师道，京口北府旧部', note: '“东床快婿”典出郗家择婿' },
  { id: 'gu', sur: '顾', jun: '吴郡吴县', type: '吴姓', tier: '江东望族', seat: '吴郡', root: '故骠骑将军顾荣之族', feng: '吴中“顾陆朱张”之首，重礼守土', note: '吴姓与侨姓通婚尚少' },
  { id: 'lu', sur: '陆', jun: '吴郡吴县', type: '吴姓', tier: '江东望族', seat: '吴郡华亭', root: '孙吴丞相陆逊之后', feng: '世为吴将相，儒素传家', note: '陆玩曾辞王导联姻，言“培塿无松柏”' },
  { id: 'yu2', sur: '虞', jun: '会稽余姚', type: '吴姓', tier: '江东望族', seat: '会稽', root: '孙吴虞翻之后', feng: '以《易》学传家，庄园广布', note: '会稽“虞魏孔贺”四姓之一' }
];
const LORDS = [
  { m: '徽', z: '子和', o: '秘书郎' },
  { m: '邃', z: '深源', o: '著作佐郎' },
  { m: '朗', z: '玄度', o: '尚书吏部郎' },
  { m: '澄', z: '叔清', o: '司徒左西属' },
  { m: '恺', z: '伯和', o: '丹阳尹丞' }
];
const XIAO = ['令则', '道荣', '阿姝', '妙容', '季姜'];
const RITES = [
  { n: '纳采', at: '永和二年 · 春', h: '雁至中堂', note: '雁随阳往来，取其顺阴阳、不失时之义。', lines: [
    ['', '春社方过，{H}家使者执雁至门。阿父与兄长于中堂受雁，你隔着云母屏风，只听得廊下一阵低语。'],
    ['使者', '吾家{L}郎君，字{Z}，年二十，起家{O}。敢以雁为贽，求女郎为妇。'],
    ['阿父', '某之女不肖，承{H}氏不弃，敢不从命。'],
    ['', '你握紧袖中的帕子——这一只雁，便是此生的第一步。']
  ] },
  { n: '问名', at: '永和二年 · 春', h: '书名于简', note: '问名所得，归卜于家庙以定吉凶。', lines: [
    ['使者', '敢问女郎名字、生辰，归而卜于家庙。'],
    ['阿母', '小字{X}，年十五，生于孟夏。'],
    ['', '你的小字“{X}”，第一次被写进别人家的简册。乳母在身后轻声道：“女郎从此，便是有主之人了。”']
  ] },
  { n: '纳吉', at: '永和二年 · 夏', h: '家庙卜吉', note: '卜吉而后婚约始成。', lines: [
    ['', '旬日之后，{H}家复遣使来告：家庙龟卜，其兆大吉。'],
    ['使者', '卜之于庙，得吉兆，谨以告。'],
    ['阿父', '吉兆既得，此婚定矣。'],
    ['', '族中长辈皆来道贺，从姊妹们围着你笑闹。独从妹阿蕖倚在廊柱边，久久不语。']
  ] },
  { n: '纳征', at: '永和二年 · 夏', h: '聘财盈庭', note: '纳征即送聘财，币用玄纁，以象阴阳备。', lines: [
    ['', '聘礼抵门：玄纁束帛、白璧一双、羊酒若干，另有{H}家庄园所出绢百匹，铺陈满庭。'],
    ['兄长', '玄纁以象阴阳，{H}氏好大的手面。'],
    ['阿母', '入了{H}家门，你便是女君，主中馈、掌钥匙。这些财帛，往后都是你要料理的家当。'],
    ['你', '儿谨记阿母教诲。']
  ] },
  { n: '请期', at: '永和二年 · 秋', h: '谦请吉期', note: '名为“请期”，实由男家卜定吉日。', lines: [
    ['使者', '吾家卜得秋九月吉日，不敢自专，谨请期于女家。'],
    ['阿父', '某敬诺，唯命是从。'],
    ['', '吉期既定。阿母做主，命从妹阿蕖为媵，随你同往{H}家。'],
    ['冰人', '{C}']
  ] },
  { n: '亲迎', at: '永和二年 · 秋九月', h: '却扇礼成', note: '晋人婚俗有“却扇”，郎君作诗而新妇却扇。', lines: [
    ['', '九月吉日，郎君{L}亲至迎妇，奠雁于堂。你以团扇障面，登上油壁车，车帷外是建康城的暮色。'],
    ['傧相', '新妇不却扇，郎君当作诗！'],
    ['郎君', '却扇诗三首已成，敢请女郎却扇。'],
    ['', '团扇缓缓移开，你第一次看清他的眉目。次日拜见阿家，执笲献枣栗。'],
    ['阿家', '既入我{H}家门，便守我{H}家的规矩。'],
    ['', '六礼既备，你成了{H}家的女君。十月，阿家将后院的钥匙交到你手里——此后春秋，由你亲手落笔……']
  ] }
];
const GUI = [
  { at: '建元二年 · 春', yr: '建元二年', age: 13, ageT: '十三', h: '女师入府', intro: '十三岁这年春，阿母延请女师入府。窗外杏花初发，女师问你：此春欲习何业？', opts: [
    { n: '诵《列女传》', d: '贤名+4 威望+2', fx: { xian: 4, wei: 2 }, tag: '知礼', r: '你随女师诵读《列女传》《女诫》，言动渐有法度。阿母在帘外听了半晌，含笑而去。' },
    { n: '临卫夫人帖', d: '贤名+2 郎君之宠起点+3', fx: { xian: 2, chong: 3 }, tag: '善书', r: '你日临卫夫人《笔阵图》，簪花小楷已有可观。阿父持你的字示客，客叹此女笔下有清致。' },
    { n: '随阿母理家', d: '威望+4 私库+40', fx: { wei: 4, zi: 40 }, tag: '能理家', r: '你第一次替阿母核对庄园租绢的簿册，竟查出管事一笔虚账。阿母赏你一匣钗环，道：“将来主中馈，便是这般。”' },
    { n: '与阿蕖同习琴', d: '与从妹阿蕖亲近 宠+1', fx: { chong: 1, ying: -10 }, tag: '姊妹相得', r: '从妹阿蕖与你同坐一席抚琴，弦错了便相视而笑。此后她每日来你房中，姊妹情分日笃。' }
  ] },
  { at: '永和元年 · 夏', yr: '永和元年', age: 14, ageT: '十四', h: '后园清谈', intro: '十四岁夏，兄长于后园设清谈之会，诸家子弟毕至，辩《庄子》逍遥之义。屏风之后，女眷亦可窥听。', opts: [
    { n: '隔屏续一句', d: '贤名+5 宠+2 阿家起点-2', fx: { xian: 5, chong: 2, jia: -2 }, tag: '有才名', r: '众人辩至“至人无己”而辞穷，你隔屏轻声续了一句。满座寂然，继而称善。自此乌衣巷传“{N}家有女，清言不让须眉”——只是也有长辈私议女郎太露锋芒。' },
    { n: '为阿母分茶待客', d: '阿家起点+5 贤名+1', fx: { jia: 5, xian: 1 }, tag: '端静', r: '你静坐不语，只为阿母分茶待客。诸家女眷归去，皆称你“端静守礼”，这话不知何时传进了几家太夫人耳里。' },
    { n: '暗记诸家子弟', d: '威望+3 辞婚另议+1次', fx: { wei: 3, house: 1 }, tag: '识人', r: '你隔着屏风，默默记下哪家郎君清谈时目中无人、哪家郎君醉后失仪。日后冰人登门，你心里自有一本账。' },
    { n: '将席位让与阿蕖', d: '与阿蕖亲近 贤名+2', fx: { xian: 2, ying: -10 }, tag: '姊妹相得', r: '你把屏风后最好的位置让给了阿蕖。她听得入神，散席后拉着你的袖子说了一夜。' }
  ] },
  { at: '永和二年 · 正月', yr: '永和二年', age: 15, ageT: '十五', h: '及笄之前', intro: '十五岁正月，笄礼在即。庄上报冬荒，佃户多有冻馁，阿父命开仓赈济。阿母替你梳头时问：及笄之后便要议婚，你可有什么心事？', opts: [
    { n: '捐私蓄赈佃户', d: '贤名+4 私库-40', fx: { xian: 4, zi: -40 }, tag: '仁厚', r: '你拿出历年积下的压岁钱与首饰，交管事买米施粥。乡里传言“{N}家女郎仁厚”，连族中长辈也称许。' },
    { n: '问阿母妾媵之道', d: '威望+3 阿家起点+2', fx: { wei: 3, jia: 2 }, tag: '知名分', r: '阿母沉默良久：“高门郎君，房中岂能无人？你记住，女君不与妾争宠，争的是名分与人心。”你把这句话记了一辈子。' },
    { n: '求阿父容你一观', d: '辞婚另议+1次 宠+2 威望-1', fx: { house: 1, chong: 2, wei: -1 }, tag: '有主见', r: '你鼓起勇气对阿父说，愿先看一看议婚之人的字与诗。阿父先是皱眉，继而大笑：“我家女儿，倒比你阿兄有主张。”' },
    { n: '与阿蕖结伴祈福', d: '与阿蕖亲近 宠+1', fx: { chong: 1, ying: -8 }, tag: '姊妹相得', r: '你与阿蕖往城外佛寺祈福，在佛前各许一愿。归途中她问你许了什么，你笑而不答；她却说：“我只愿与阿姊不分开。”' }
  ] }
];
let natal = null, house = null, lordP = null, xiao = '', houseConc = true;
let natalLeft = 2, houseLeft = 2, riteIdx = 0, lineIdx = 0, curStep = 0;
let gui = null, guiIdx = 0, guiJi = false;
const STEP_IDS = ['step-0', 'step-r', 'step-1', 'step-a', 'step-g', 'step-2', 'step-3', 'step-4'];
/* 本局随机：一律走带种子的 rng，种子与结果写入存档 origin */
let seed = 0, rng = Math.random, routeSel = null, alloc = {};

function rnd(a) { return a[Math.floor(Math.random() * a.length)]; }
function clan(id) { return CLANS.find(function (c) { return c.id === id; }) || CLANS[0]; }
function $(id) { return document.getElementById(id); }

function renderSteps() {
  const names = ['启卷', '线路', '本家', '定才', '闺阁', '说亲', '于归', '入府'];
  $('steps').innerHTML = names.map(function (n, i) {
    const on = i <= curStep;
    return '<li class="flex items-center gap-2 shrink-0"><span class="w-6 h-6 shrink-0 rounded-full grid place-items-center text-[12px] ' + (on ? 'bg-zhu text-paper-light' : 'border border-ink/30') + '">' + (i + 1) + '</span><span class="whitespace-nowrap ' + (i === curStep ? 'text-ink font-semibold' : '') + '">' + n + '</span>' + (i < names.length - 1 ? '<span class="w-6 h-px shrink-0 bg-ink/20 mx-1"></span>' : '') + '</li>';
  }).join('');
}
function go(n) {
  curStep = n;
  STEP_IDS.forEach(function (id, i) {
    $(id).classList.toggle('hidden', i !== n);
    $(id).classList.toggle('flex', i === n);
  });
  renderSteps();
}
function startNew() {
  natal = null; house = null; natalLeft = 2; houseLeft = 2; gui = null; routeSel = null; alloc = {};
  seed = (Date.now() ^ Math.floor(Math.random() * 0x7fffffff)) >>> 0;
  rng = routeRng(seed);
  renderRoutes();
  go(1);
}
/* ===== 线路 ===== */
function statLine(b) {
  return ROUTE_ATTRS.map(function (a) { return '<span class="whitespace-nowrap">' + a.n + ' <b class="text-ink">' + b[a.k] + '</b></span>'; }).join('<span class="text-ink/20"> · </span>');
}
function renderRoutes() {
  $('rList').innerHTML = ROUTES.map(function (r) {
    return '<button onclick="pickRoute(\'' + r.id + '\')" class="group text-left flex flex-col p-4 rounded-[4px] bg-paper-light/85 border border-ink/15 hover:border-zhu hover:bg-paper-light transition min-h-0">' +
      '<div class="flex items-center gap-3"><span class="w-10 h-10 shrink-0 grid place-items-center bg-zhu text-paper-light font-kai text-[20px] rounded-[3px] rotate-[-3deg]">' + r.seal + '</span>' +
      '<div><p class="font-kai text-[22px] leading-tight group-hover:text-zhu">' + r.name + '</p><p class="text-[12px] text-ink-400">' + r.tag + '</p></div></div>' +
      '<p class="mt-2 text-[13px] leading-relaxed text-ink-600">' + r.blurb + '</p>' +
      '<p class="mt-2 text-[12px] text-ink-600 leading-relaxed">' + statLine(r.base) + '</p>' +
      '<p class="mt-2 text-[12px]"><span class="text-ink-400">可调点数</span> <b class="text-zhu">' + r.points + '</b> <span class="text-ink-400 ml-2">身边人</span> ' + r.contacts + '</p>' +
      '<p class="mt-2 pt-2 border-t border-dashed border-ink/15 text-[12px]"><span class="text-zhu">志在' + r.goal + '</span>：' + r.phases.map(function (p) { return p.name; }).join(' → ') + '</p>' +
      '<p class="mt-1 text-[12px] text-ink-400">结局：' + r.endings.map(function (e) { return e.title; }).join(' / ') + '</p></button>';
  }).join('');
}
function pickRoute(id) {
  routeSel = routeOf(id);
  if (!routeSel) return;
  ROUTE_ATTRS.forEach(function (a) { alloc[a.k] = 0; });
  go(2);
  rollNatal(true);
}
/* ===== 定才：属性自定义 ===== */
function toAttr() {
  if (!natal || !routeSel) return;
  go(3);
  renderAttr();
}
function renderAttr() {
  const r = routeSel, left = r.points - routeSpent(alloc), st = routeStats(r, alloc);
  $('aRoute').textContent = r.name + ' · ' + natal.jun + natal.sur + '氏';
  $('aPts').textContent = left;
  $('aList').innerHTML = ROUTE_ATTRS.map(function (a) {
    const v = alloc[a.k] || 0;
    const canUp = left > 0 && v < ROUTE_PT_MAX, canDn = v > ROUTE_PT_MIN;
    return '<div class="flex items-center gap-3 px-4 py-2.5 rounded-[3px] bg-paper-light/80 border border-ink/10">' +
      '<div class="w-[64px] shrink-0 font-kai text-[19px]">' + a.n + '</div>' +
      '<div class="flex-1 min-w-0"><p class="text-[12px] text-ink-600 truncate">' + a.d + '</p>' +
      '<div class="mt-1 flex gap-[3px]">' + [-3, -2, -1, 1, 2, 3, 4, 5].map(function (i) { const on = i < 0 ? v <= i : v >= i; return '<span class="h-1.5 flex-1 rounded-full ' + (on ? (i < 0 ? 'bg-ink-400' : 'bg-zhu') : 'bg-ink/10') + '"></span>'; }).join('') + '</div></div>' +
      '<button ' + (canDn ? '' : 'disabled ') + 'onclick="adjAttr(\'' + a.k + '\',-1)" aria-label="减' + a.n + '" class="w-8 h-8 rounded-[3px] border border-ink/30 hover:border-zhu disabled:opacity-30">－</button>' +
      '<div class="w-[84px] text-center"><b class="text-[18px]">' + st[a.k] + '</b><span class="block text-[11px] ' + (v > 0 ? 'text-zhu' : (v < 0 ? 'text-ink-400' : 'text-ink-400')) + '">底 ' + r.base[a.k] + (v ? ' ' + (v > 0 ? '+' : '') + v * a.step : '') + '</span></div>' +
      '<button ' + (canUp ? '' : 'disabled ') + 'onclick="adjAttr(\'' + a.k + '\',1)" aria-label="加' + a.n + '" class="w-8 h-8 rounded-[3px] border border-ink/30 hover:border-zhu disabled:opacity-30">＋</button></div>';
  }).join('');
  $('btnAttr').disabled = left < 0;
}
function adjAttr(k, d) {
  const v = (alloc[k] || 0) + d;
  if (v > ROUTE_PT_MAX || v < ROUTE_PT_MIN) return;
  if (d > 0 && routeSpent(alloc) >= routeSel.points) return;
  alloc[k] = v;
  renderAttr();
}
function resetAttr() { ROUTE_ATTRS.forEach(function (a) { alloc[a.k] = 0; }); renderAttr(); }
function confirmAttr() {
  if (routeSpent(alloc) > routeSel.points) return;
  toGui();
}
function spin(el, done) {
  let t = 0;
  const timer = setInterval(function () {
    el.textContent = rnd(CLANS).sur;
    t++;
    if (t > 12) { clearInterval(timer); done(); }
  }, 65);
}
function rollNatal(first) {
  if (!first) {
    if (natalLeft <= 0) return;
    natalLeft--;
  }
  $('natalLeft').textContent = natalLeft;
  $('btnReNatal').classList.toggle('opacity-40', natalLeft <= 0);
  spin($('nSur'), function () {
    const pool = CLANS.filter(function (c) { return !routeSel.natal || routeSel.natal.indexOf(c.id) >= 0; });
    const alt = pool.filter(function (c) { return !natal || c.id !== natal.id; });
    natal = rPick(rng, alt.length ? alt : pool);
    xiao = rPick(rng, XIAO);
    renderNatal();
  });
}
function renderNatal() {
  const c = natal;
  $('nSur').textContent = c.sur;
  $('nTypeSeal').textContent = c.type;
  $('nTitle').textContent = c.jun + c.sur + '氏';
  $('nTier').textContent = c.tier;
  $('nRoot').textContent = c.root;
  $('nSeat').textContent = c.seat;
  $('nFeng').textContent = c.feng;
  $('nNote').textContent = c.note;
  $('nIdent').textContent = '【' + routeSel.name + '】你是' + c.jun + c.sur + '氏' + (routeSel.id === 'shuchu' ? '庶出之女，生母为父之婢妾' : (routeSel.id === 'cimen' ? '之女，随父兄在荆州长大' : (routeSel.id === 'wuxing' ? '之女，家有庄园部曲' : '嫡长女'))) + '，小字“' + xiao + '”，年方十三，尚未及笄，居于闺中。家中以门第自矜，将来婚配非' + (c.type === '侨姓' ? '侨姓甲族' : '江东望族或侨姓高门') + '不议。';
}
/* ===== 闺阁岁时 ===== */
function toGui() {
  if (!natal) return;
  gui = { xian: 0, wei: 0, chong: 0, jia: 0, zi: 0, ying: 0, house: 0, tags: [], log: [] };
  guiIdx = 0; guiJi = false;
  $('guiBox').innerHTML = '';
  go(4);
  showGui();
}
function gfill(t) { return t.split('{N}').join(natal.sur); }
function guiSeal(ch, label, first) {
  const d = document.createElement('div');
  d.className = 'flex items-center gap-3 ' + (first ? '' : 'pt-3');
  d.innerHTML = '<span class="w-8 h-8 shrink-0 bg-dai text-paper-light font-kai text-[15px] grid place-items-center rounded-[3px] rotate-[-4deg] shadow">' + ch + '</span><span class="text-[13px] tracking-[0.3em] text-dai">' + label + '</span><span class="flex-1 h-px bg-ink/15"></span>';
  $('guiBox').appendChild(d);
}
function guiPara(cls, txt) {
  const p = document.createElement('p');
  p.className = cls;
  p.textContent = txt;
  $('guiBox').appendChild(p);
  $('guiBox').scrollTop = $('guiBox').scrollHeight;
}
function toggleGuiOpts(on) {
  $('guiOpts').classList.toggle('hidden', !on);
  $('guiOpts').classList.toggle('grid', on);
  $('guiNextRow').classList.toggle('hidden', on);
  $('guiNextRow').classList.toggle('flex', !on);
}
function renderGuiDots() {
  const labels = GUI.map(function (g) { return g.ageT + '岁'; }).concat(['及笄']);
  const cur = guiJi ? GUI.length : guiIdx;
  $('guiDots').innerHTML = labels.map(function (l, i) {
    return '<span class="px-2 py-[2px] rounded-[2px] ' + (i < cur ? 'bg-dai text-paper-light' : (i === cur ? 'bg-zhu text-paper-light' : 'border border-ink/25 text-ink-400')) + '">' + l + '</span>';
  }).join('<span class="w-5 h-px bg-ink/20"></span>');
}
function renderGuiStat() {
  const row = function (n, v, unit) {
    return '<div class="flex justify-between"><span class="text-paper-dark/70">' + n + '</span><b class="' + (v > 0 ? 'text-jin' : (v < 0 ? 'text-zhu-light' : '')) + '">' + (v > 0 ? '+' : '') + v + (unit || '') + '</b></div>';
  };
  $('guiStat').innerHTML = '<p class="text-[12px] tracking-[0.3em] text-jin">闺 中 所 积</p><p class="text-[11px] text-paper-dark/60 leading-relaxed">入府后化为女君起点</p>' +
    row('贤名', gui.xian) + row('威望', gui.wei) + row('郎君之宠', gui.chong) + row('阿家之意', gui.jia) + row('私库', gui.zi, '缗') +
    '<div class="flex justify-between"><span class="text-paper-dark/70">与阿蕖</span><b>' + (gui.ying <= -15 ? '亲厚' : (gui.ying < 0 ? '相得' : '寻常')) + '</b></div>' +
    (gui.house ? row('辞婚另议', gui.house, '次') : '') +
    '<div class="mt-auto pt-2 border-t border-paper-light/15 text-[12px] leading-relaxed">' + (gui.tags.length ? gui.tags.map(function (t) { return '<span class="inline-block mr-1 mb-1 px-1.5 py-[1px] border border-jin/60 text-jin rounded-[2px]">' + t + '</span>'; }).join('') : '<span class="text-paper-dark/60">尚待岁月落笔</span>') + '</div>';
}
function showGui() {
  const g = GUI[guiIdx];
  $('guiAt').textContent = '其四 · 闺阁岁时 · ' + g.at;
  $('guiHead').textContent = g.h + '（' + g.ageT + '岁）';
  guiSeal(g.ageT.charAt(g.ageT.length - 1), g.at + ' · ' + g.ageT + '岁', guiIdx === 0);
  guiPara('text-[16px] leading-[2] text-ink-600 font-kai pl-11', gfill(g.intro));
  $('guiOpts').innerHTML = g.opts.map(function (o, i) {
    return '<button class="text-left p-3 rounded-[4px] border border-ink/25 bg-paper-light/80 hover:border-zhu hover:bg-paper-light transition flex items-start gap-3" onclick="pickGui(' + i + ')"><span class="w-7 h-7 shrink-0 rounded-full bg-ink text-paper-light grid place-items-center font-kai text-[14px]">' + '甲乙丙丁'.charAt(i) + '</span><span class="min-w-0"><b class="font-kai text-[17px]">' + o.n + '</b><span class="block text-[12px] text-ink-400 mt-[2px]">' + o.d + '</span></span></button>';
  }).join('');
  toggleGuiOpts(true);
  renderGuiDots();
  renderGuiStat();
}
function pickGui(i) {
  const g = GUI[guiIdx], o = g.opts[i];
  Object.keys(o.fx).forEach(function (k) { gui[k] += o.fx[k]; });
  if (gui.tags.indexOf(o.tag) < 0) gui.tags.push(o.tag);
  gui.log.push({ t: g.yr, age: g.age, x: g.ageT + '岁，' + o.n + '。' + gfill(o.r) });
  guiPara('ml-11 pl-4 border-l-2 border-zhu/50 text-[16px] leading-[2] font-kai text-ink', '【' + o.n + '】' + gfill(o.r));
  $('guiNextText').textContent = guiIdx < GUI.length - 1 ? '续 · 又一岁' : '行笄礼';
  toggleGuiOpts(false);
  renderGuiStat();
}
function guiNext() {
  if (guiJi) { toMatch(); return; }
  if (guiIdx < GUI.length - 1) { guiIdx++; showGui(); return; }
  guiJi = true;
  $('guiAt').textContent = '其四 · 闺阁岁时 · 永和二年 · 二月';
  $('guiHead').textContent = '笄礼既成（十五岁）';
  guiSeal('笄', '永和二年 · 二月 · 笄礼', false);
  guiPara('text-[16px] leading-[2] text-ink-600 font-kai pl-11', '二月吉日，本家为你行笄礼。阿母为你绾发加笄，族中女眷环坐观礼。自此你不再是垂髫小女，小字“' + xiao + '”只在家人口中唤起。');
  guiPara('text-[16px] leading-[2] text-ink-600 font-kai pl-11', '闺中三载，族中评你“' + gui.tags.join('、') + '”。' + (gui.ying <= -15 ? '从妹阿蕖与你形影不离，阿母看在眼里，暗暗有了主意。' : '') + '消息很快传遍乌衣巷——及笄之女，冰人登门只在旦夕。');
  $('guiNextText').textContent = '冰人登门 · 议婚';
  renderGuiDots();
}
function toMatch() {
  if (!natal) return;
  houseLeft = 2 + (gui ? gui.house : 0);
  go(5);
  rollHouse(true);
}
function rollHouse(first) {
  if (!first) {
    if (houseLeft <= 0) return;
    houseLeft--;
  }
  $('houseLeft').textContent = houseLeft;
  $('btnReHouse').classList.toggle('opacity-40', houseLeft <= 0);
  spin($('hSur'), function () {
    const ok = CLANS.filter(function (c) { return c.id !== natal.id && (routeSel.house === 'qiao' ? c.type === '侨姓' : (routeSel.house === 'jia' ? c.tier.indexOf('甲族') >= 0 : true)); });
    const alt = ok.filter(function (c) { return !house || c.id !== house.id; });
    house = rPick(rng, alt.length ? alt : ok);
    lordP = rPick(rng, LORDS);
    houseConc = rng() < 0.6;
    renderHouse();
  });
}
function matchInfo() {
  const a = natal, b = house;
  let score = 78, word = '', note = '';
  if (a.type !== b.type) {
    score = 52;
    word = '女郎是' + a.type + '，' + b.jun + b.sur + '氏却是' + b.type + '。侨吴之婚，世所罕见——当年陆氏辞王丞相之聘，至今为人称道。然两家若成，江东庄田与朝中清望可以相济。';
    note = '侨吴联姻：夫家族人或有隔阂，阿家初时较冷淡。';
  } else if (b.tier.indexOf('次门') >= 0) {
    score = 45;
    word = '桓氏如今手握荆州兵马，郎君前程不可限量。只是旧族多言其“兵家子”，女郎下嫁，须得自重身份，方不堕家声。';
    note = '下嫁次门：女君威望起点较高，然阿家心存芥蒂。';
  } else if (a.tier.indexOf('次门') >= 0) {
    score = 58;
    word = b.jun + b.sur + '氏肯与桓家议婚，已是看重征西大将军的面子。入门之后，女郎行事须格外守礼，莫让人说“兵家女不知礼”。';
    note = '高攀甲族：郎君之宠起点略低，须以礼法立威。';
  } else {
    score = 86;
    word = '两家皆是南渡衣冠，门户相当。' + b.sur + '郎年少清俊，起家便是' + lordP.o + '，京中多少人家盼着这门婚事。女郎的福气，在后头呢。';
    note = '门当户对：诸项起点均衡。';
  }
  return { score: score, word: word, note: note };
}
function renderHouse() {
  const b = house;
  $('hSur').textContent = b.sur;
  $('hTitle').textContent = b.jun + b.sur + '氏';
  $('hType').textContent = b.type;
  $('hTier').textContent = b.tier;
  $('hRoot').textContent = b.root + '，居于' + b.seat;
  $('hFeng').textContent = '家风：' + b.feng;
  $('lordInfo').innerHTML = '<b class="font-kai text-[20px]">' + b.sur + lordP.m + '</b>，字' + lordP.z + '，年二十，起家' + lordP.o + '。好清谈，善隶书。<br><span class="text-[13px] text-ink-400">' + (houseConc ? '冰人私下透露：郎君房中已有一良家妾宋氏，侍奉多年，颇得倚重，尚无所出。' : '冰人私下透露：郎君洁身自守，房中尚无妾室。') + '</span>';
  const m = matchInfo();
  $('matchWord').textContent = '“' + m.word + '”';
  $('matchBar').style.width = m.score + '%';
  $('matchVal').textContent = m.score >= 80 ? '上上' : (m.score >= 55 ? '中上' : '中下');
  $('matchNote').textContent = m.note;
}
function toRites() {
  if (!house) return;
  riteIdx = 0; lineIdx = 0;
  $('storyBox').innerHTML = '';
  go(6);
  showRiteHead();
  showLine();
}
function fill(t) {
  return t.split('{X}').join(xiao).split('{H}').join(house.sur).split('{L}').join(house.sur + lordP.m).split('{Z}').join(lordP.z).split('{O}').join(lordP.o).split('{C}').join(houseConc ? '女郎莫怪老身多嘴——{L}郎君房中那位宋氏，是郎君未娶时阿家拨去侍奉的良家女，颇得倚重，只是尚无所出。入门之后谁先诞下长子，嫡庶名分，全凭女郎自持。'.split('{L}').join(house.sur + lordP.m) : '女郎好福气——{L}郎君房中干干净净，未曾纳妾。只是高门郎君，日后添人也是常事，女郎早些立稳脚跟才好。'.split('{L}').join(house.sur + lordP.m));
}
function showRiteHead() {
  const r = RITES[riteIdx];
  $('storyAt').textContent = r.at + ' · 六礼之' + '一二三四五六'.charAt(riteIdx);
  $('storyHead').textContent = r.h;
  $('riteNote').textContent = '礼注：' + r.note;
  const d = document.createElement('div');
  d.className = 'flex items-center gap-3 ' + (riteIdx > 0 ? 'pt-3' : '');
  d.innerHTML = '<span class="w-8 h-8 shrink-0 bg-zhu text-paper-light font-kai text-[16px] grid place-items-center rounded-[3px] rotate-[-4deg] shadow">' + r.n.charAt(1) + '</span><span class="text-[13px] tracking-[0.4em] text-zhu">' + r.n + '</span><span class="flex-1 h-px bg-ink/15"></span>';
  $('storyBox').appendChild(d);
}
function showLine() {
  const ln = RITES[riteIdx].lines[lineIdx];
  const who = ln[0], txt = fill(ln[1]);
  const d = document.createElement('div');
  if (!who) {
    d.className = 'text-[16px] leading-[2] text-ink-600 font-kai pl-11';
    d.textContent = txt;
  } else {
    d.className = 'flex items-start gap-3 pl-11';
    const tag = document.createElement('span');
    tag.className = 'shrink-0 mt-[5px] px-2 py-[2px] text-[12px] tracking-[0.2em] rounded-[2px] ' + (who === '你' ? 'bg-zhu text-paper-light' : 'bg-ink text-paper-light');
    tag.textContent = who === '你' ? '你（' + xiao + '）' : who;
    const p = document.createElement('p');
    p.className = 'font-kai text-[17px] leading-[1.9] text-ink';
    p.textContent = '“' + txt + '”';
    d.appendChild(tag);
    d.appendChild(p);
  }
  $('storyBox').appendChild(d);
  $('storyBox').scrollTop = $('storyBox').scrollHeight;
  const last = riteIdx === RITES.length - 1 && lineIdx === RITES[riteIdx].lines.length - 1;
  $('btnRiteText').textContent = last ? '礼成 · 新妇入府' : '续 读';
}
function nextRite() {
  if (lineIdx < RITES[riteIdx].lines.length - 1) {
    lineIdx++;
    showLine();
    return;
  }
  if (riteIdx < RITES.length - 1) {
    riteIdx++;
    lineIdx = 0;
    showRiteHead();
    showLine();
    return;
  }
  createSave();
  go(7);
}
function createSave() {
  const n = natal, h = house, lp = lordP, route = routeSel;
  const m = matchInfo();
  const mom = rPick(rng, CLANS.filter(function (c) { return c.id !== h.id && c.id !== n.id; }));
  const lt = rPick(rng, XING), jt = rPick(rng, XING);
  const office = h.id === 'huan' ? '征西府参军' : (h.type === '吴姓' ? '吴郡功曹' : lp.o);
  // 开局身世：婚因、夫家光景、父母、自身性情、公公、房中旧人，皆随机
  const WHY = [
    { k: 'lianyin', n: '两家联姻', d: '门户相当，奉父母之命成婚，夫妻素未谋面', fx: { chong: -6 } },
    { k: 'chongxi', n: '冲喜', d: '郎君久病缠绵，夫家急求新妇入门冲喜', fx: { jia: 8, chong: -2 } },
    { k: 'xuxian', n: '续弦', d: '郎君前妻早亡，你是续娶的填房，比郎君小了许多', fx: { chong: 4, wei: -4 } },
    { k: 'gaojia', n: '高嫁', d: '夫家门第远在本家之上，人人都说你攀了高枝', fx: { jia: -8, wei: -4 } },
    { k: 'dijia', n: '低嫁', d: '本家门第更高，夫家上下诚惶诚恐', fx: { wei: 6, jia: 4 } },
    { k: 'mumin', n: '慕名求娶', d: '郎君曾于宴上见你一面，执意求娶', fx: { chong: 12 } },
    { k: 'baoen', n: '报恩结亲', d: '两家父辈有救命之恩，早早定下了这门亲', fx: { jia: 6, xian: 2 } }
  ];
  const FORT = [
    { k: 'sheng', n: '鼎盛', d: '夫家正当鼎盛，田连阡陌', zi: 120, debt: 0, tian: 2 },
    { k: 'ping', n: '平稳', d: '夫家家计平稳，不丰不俭', zi: 0, debt: 0, tian: 1 },
    { k: 'luo', n: '中落', d: '夫家已然中落，外头还欠着债，全凭旧日门楣撑着', zi: -60, debt: 900, tian: 1 }
  ];
  const why = rPick(rng, WHY), fort = rPick(rng, FORT);
  const father = rPick(rng, ['官居尚书郎', '出任一郡太守', '致仕在家的散骑常侍', '闲居乡里的名士', '领兵在外的将军', '富甲一方的庄主']);
  const mother = route.id === 'shuchu' ? rPick(rng, ['生母原是家伎，早已亡故', '生母是婢妾，至今仍在本家后院']) : rPick(rng, ['生母是本家主母', '生母出身名门，与阿父相敬如宾', '生母早逝，由祖母抚养长大']);
  const meX = rPick(rng, XING);
  const gongAlive = rng() < 0.35;
  const noConc = !houseConc;
  const lage = rInt(rng, 18, 26) + (why.k === 'xuxian' ? 10 : 0);
  const mixed = n.type !== h.type && route.id !== 'wuxing';
  const g = gui || { xian: 0, wei: 0, chong: 0, jia: 0, zi: 0, ying: 0, house: 0, tags: [], log: [] };
  const cl = function (v) { return Math.max(0, Math.min(100, Math.round(v))); };
  const base = routeStats(route, alloc);
  const lowHouse = h.tier.indexOf('次门') >= 0;
  const me = {
    xiao: xiao, age: 15,
    wei: cl(base.wei + g.wei + (lowHouse ? 8 : 0)),
    xian: cl(base.xian + g.xian),
    chong: cl(base.chong + g.chong),
    zi: Math.max(0, base.zi + g.zi),
    jia: cl(base.jia + g.jia + (mixed ? -8 : 0) + (lowHouse ? -7 : 0)),
    ren: base.ren
  };
  Object.keys(why.fx).forEach(function (k) { me[k] = cl(me[k] + why.fx[k]); });
  me.zi = Math.max(0, me.zi + fort.zi);
  me.xing = meX.n;
  if (meX.tone === 'warm') { me.ren = cl(me.ren + 4); me.xian = cl(me.xian + 2); } else if (meX.tone === 'cold') { me.wei = cl(me.wei + 4); me.ren = cl(me.ren - 2); }
  const ros = routeRoster(rng, route, n, h, me.ren, mom);
  if (noConc) { ros.people = ros.people.filter(function (p) { return p.id !== 'song' && p.id !== 'tao' && p.id !== 'man'; }); ros.log.push('郎君房中尚无妾室'); }
  const ying = ros.people.find(function (p) { return p.id === 'ying'; });
  if (ying) { ying.yuan = cl(ying.yuan + g.ying); if (g.ying <= -15) ying.knot = '与阿姊自幼同席，情分甚笃；只怕入府后名分有别，渐行渐远'; }
  const clans = {};
  CLANS.forEach(function (c) {
    if (c.id === h.id) return;
    const b0 = c.id === n.id ? (route.id === 'shuchu' ? 55 : 72) : (c.id === mom.id ? 60 : 38 + rInt(rng, 0, 14));
    clans[c.id] = { rel: cl(b0 + Math.round((me.ren - 50) / 3)) };
  });
  const order = routeEventOrder(rng, route.id);
  const chron = [
    { t: '永和二年', age: 15, x: '九月亲迎，却扇礼成，以' + route.name + '之身嫁入' + h.jun + h.sur + '氏为女君；十月接掌后院钥匙，始主中馈。志在' + route.goal + '。冰人旧评：' + m.note, tag: '入府' },
    { t: '永和二年', age: 15, x: '二月行笄礼' + (g.tags.length ? '，族中评曰“' + g.tags.join('、') + '”' : '') + '。是春，' + h.jun + h.sur + '氏遣使纳采，冰人说合。', tag: '及笄' }
  ].concat(g.log.slice().reverse().map(function (x) { return { t: x.t, age: x.age, x: x.x, tag: '闺阁' }; }));
  const s = {
    natal: n.id, house: h.id, year: 2, month: 10, xun: 0, turn: 1,
    route: route.id,
    me: me,
    lord: { name: h.sur + lp.m, zi: lp.z, office: office, age: lage, xing: lt.n, hobby: HOUSE_HOBBY[h.id] },
    jia: { name: mom.sur + '氏', clan: mom.id, age: 45, xing: jt.n },
    people: ros.people,
    kids: [],
    clans: clans,
    chron: chron,
    gong: gongAlive ? { name: h.sur + '公', age: lage + rInt(rng, 24, 32), xing: rPick(rng, XING).n, hao: rInt(rng, 40, 60) } : null,
    estate: { tian: fort.tian, pu: route.id === 'wuxing' ? 2 : 1, debt: fort.debt, liyue: 'chang' },
    flags: { declined: fort.k === 'luo', chongxi: why.k === 'chongxi' }, done: {}, pending: order[0], settle: null,
    camp: { start: 1, phase: 0, results: [], ending: null, seen: -1 },
    origin: {
      v: ROUTE_VER, seed: seed, route: route.id, routeName: route.name,
      why: why.n, fortune: fort.n, father: father, mother: mother, meXing: meX.n, gong: gongAlive, noConc: noConc,
      natal: n.jun + n.sur + '氏', house: h.jun + h.sur + '氏', lord: h.sur + lp.m + '（' + office + '）', mom: mom.sur + '氏', xiao: xiao,
      alloc: Object.assign({}, alloc), base: base, gui: { tags: g.tags.slice(), fx: { wei: g.wei, xian: g.xian, chong: g.chong, jia: g.jia, zi: g.zi } },
      start: Object.assign({}, me), roster: ros.log, order: order, mins: routeEventMins(rng, order), firstEvent: ROUTE_OPEN_NAMES[order[0]] || order[0],
      phases: route.phases.map(function (p) { return p.name + '@' + p.by; }), endings: route.endings.map(function (e) { return e.key; })
    },
    log: [{ t: '永和二年十月上旬', x: '新妇入府，女君始主中馈。首桩宅事「' + (ROUTE_OPEN_NAMES[order[0]] || '') + '」已起。' }]
  };
  try { localStorage.setItem(KEY, JSON.stringify(s)); } catch (e) {}
  $('sumMe').textContent = n.sur + '氏';
  $('sumJia').textContent = mom.sur + '氏太夫人';
  const RK = ['婢', '御婢', '侍妾', '良妾', '媵'];
  $('sumPeople').innerHTML = ros.people.map(function (p) {
    return '<div class="p-3 rounded-[4px] bg-paper-light/80 border border-ink/10"><p class="text-[12px] text-ink-400">' + (p.extra ? '随侍' : RK[p.rank]) + '</p><p class="font-semibold mt-1">' + p.call + (p.call !== p.name ? '（' + p.name + '）' : '') + '</p><p class="text-[12px] text-ink-600 mt-1 leading-snug">' + p.origin + '</p></div>';
  }).join('');
  $('sumRoute').textContent = '你出身' + route.name + '，此番入府，志在' + route.goal + '。眼下最要紧的，是在阿家、郎君与诸房之间站稳脚跟——而一桩「' + s.origin.firstEvent + '」的宅事，已在府中等你处置。';
  $('sumIntro').textContent = '你年十五，九月嫁入' + h.jun + h.sur + '氏，十月便接过了后院的钥匙。此番婚事，乃是' + why.n + '——' + why.d + '。你阿父' + father + '，' + mother + '。夫家' + fort.d + '。' + (gongAlive ? '阿舅尚在，' : '阿舅早逝，') + '郎君' + h.sur + lp.m + '年方' + (function (n) { const d = ['', '一', '二', '三', '四', '五', '六', '七', '八', '九']; return (n >= 20 ? d[Math.floor(n / 10)] : '') + '十' + d[n % 10]; })(lage) + '，今任' + office + '，平日' + HOUSE_HOBBY[h.id] + '。北堂奉养' + (gongAlive ? '' : '寡居的') + '阿家' + mom.sur + '氏。' + (noConc ? '郎君房中尚无妾室。' : '') + '人心隔肚皮，郎君与阿家是何性情，须你日后自己慢慢看出来。依礼，你为女君，主中馈，掌后院钥匙与婢仆名籍；妾媵晨省于你，日后庶出子女亦以你为嫡母。然礼是礼，人心是人心。';
  $('sumGui').textContent = '点击「入府 · 主中馈」，你将正式接掌后院：安排日程、走访各院、处置宅事，并在岁月流转中经营这个家。';
  // 开发调试：仅当 URL 含 debug=1 或 localStorage.wuyiDebug === '1' 时显示条件与数值
  var dbgRoute = route.name + ' · 志在' + route.goal + '：' + route.phases.map(function (p, i) { return '第' + (i + 1) + '关「' + p.name + '」（' + p.conds.map(function (c) { return c[0]; }).join('、') + '，限第' + p.by + '旬前）'; }).join('；') + '。首桩宅事「' + s.origin.firstEvent + '」已在府中等你处置。卷种 ' + seed + '。';
  var dbgGui = '闺中所得：' + (g.tags.length ? g.tags.join('、') : '无') + '。入府起点——威望 ' + s.me.wei + ' · 贤名 ' + s.me.xian + ' · 郎君之宠 ' + s.me.chong + ' · 阿家之意 ' + s.me.jia + ' · 私库 ' + s.me.zi + ' 缗 · 人际 ' + s.me.ren + '。';
  var dbgOn = /[?&#]debug=1/.test(location.href) || (function () { try { return localStorage.getItem('wuyiDebug') === '1'; } catch (e) { return false; } })();
  var dbgEl = $('sumDebug');
  if (dbgEl) {
    dbgEl.textContent = dbgOn ? '[DEBUG] ' + dbgRoute + '\n' + dbgGui + '\n' + ros.people.map(function (p) { return p.call + ' 宠' + p.chong + '/怨' + p.yuan; }).join(' · ') : '';
    dbgEl.style.display = dbgOn ? '' : 'none';
  }
}


(function init() {
  renderSteps();
  try {
    if (localStorage.getItem(KEY)) { $('contLink').classList.remove('hidden'); }
  } catch (e) {}
  if (/[?&]new=1/.test(location.search)) startNew();
  aiState();
})();

/* ===== 墨灵 AI 配置（各页共用 localStorage: wuyi_ai_cfg_v1） ===== */
var AI_KEY = 'wuyi_ai_cfg_v1';
const AI_PRESETS = {
  deepseek: { proto: 'openai', url: 'https://api.deepseek.com/v1', model: 'deepseek-chat' },
  openai: { proto: 'openai', url: 'https://api.openai.com/v1', model: 'gpt-4o-mini' },
  moonshot: { proto: 'openai', url: 'https://api.moonshot.cn/v1', model: 'moonshot-v1-8k' },
  qwen: { proto: 'openai', url: 'https://dashscope.aliyuncs.com/compatible-mode/v1', model: 'qwen-plus' },
  zhipu: { proto: 'openai', url: 'https://open.bigmodel.cn/api/paas/v4', model: 'glm-4-flash' },
  siliconflow: { proto: 'openai', url: 'https://api.siliconflow.cn/v1', model: 'Qwen/Qwen2.5-7B-Instruct' },
  ollama: { proto: 'openai', url: 'http://localhost:11434/v1', model: 'qwen2.5:7b' },
  anthropic: { proto: 'anthropic', url: 'https://api.anthropic.com/v1', model: 'claude-3-5-haiku-latest' }
};
function aiCfg() {
  try { const c = JSON.parse(localStorage.getItem(AI_KEY) || 'null'); return c && typeof c === 'object' ? c : null; } catch (e) { return null; }
}
function aiEndpoint(c) {
  let u = String(c.url || '').trim().replace(/\/+$/, '');
  if (c.proto === 'anthropic') {
    if (!/\/messages$/.test(u)) u += /\/v\d+$/.test(u) ? '/messages' : '/v1/messages';
  } else if (!/\/chat\/completions$/.test(u)) {
    u += /\/v\d+$/.test(u) ? '/chat/completions' : '/v1/chat/completions';
  }
  return u;
}
function aiState() {
  const c = aiCfg();
  const el = $('aiState');
  if (!el) return;
  if (c && c.on !== false && c.url && c.model) {
    el.textContent = '已接入 · ' + c.model + (c.lastOk ? ' · 已测通' : ' · 未测试');
    el.className = 'text-zhu';
  } else {
    el.textContent = '未配置 · 将以本地模拟应答';
    el.className = '';
  }
}
function aiForm() {
  return {
    on: $('aiOn').checked,
    proto: $('aiProto').value,
    url: $('aiUrl').value.trim(),
    model: $('aiModel').value.trim(),
    key: $('aiKey').value.trim(),
    temp: $('aiTemp').value,
    maxTokens: $('aiMax').value,
    timeout: $('aiTimeout').value
  };
}
function aiPreview() {
  const c = aiForm();
  $('aiEp').textContent = c.url ? 'POST ' + aiEndpoint(c) : 'POST （请先填写接口地址）';
  $('aiHdr').textContent = c.proto === 'anthropic'
    ? 'x-api-key: <密钥> · anthropic-version: 2023-06-01'
    : 'Authorization: Bearer <密钥>';
}
function openAi() {
  const c = aiCfg() || { on: true, proto: 'openai', url: '', model: '', key: '', temp: 0.8, maxTokens: 400, timeout: 30 };
  $('aiOn').checked = c.on !== false;
  $('aiProto').value = c.proto || 'openai';
  $('aiUrl').value = c.url || '';
  $('aiModel').value = c.model || '';
  $('aiKey').value = c.key || '';
  $('aiKey').type = 'password';
  $('aiTemp').value = c.temp != null ? c.temp : 0.8;
  $('aiMax').value = c.maxTokens || 400;
  $('aiTimeout').value = c.timeout || 30;
  $('aiPreset').value = '';
  $('aiMsg').textContent = '';
  aiPreview();
  $('aiModal').classList.remove('hidden');
  $('aiModal').classList.add('flex');
}
function closeAi() {
  $('aiModal').classList.add('hidden');
  $('aiModal').classList.remove('flex');
  aiState();
}
function applyPreset(v) {
  const p = AI_PRESETS[v];
  if (!p) return;
  $('aiProto').value = p.proto;
  $('aiUrl').value = p.url;
  $('aiModel').value = p.model;
  aiPreview();
}
function aiMsg(t, ok) {
  $('aiMsg').textContent = t;
  $('aiMsg').className = 'text-[12px] leading-relaxed ' + (ok ? 'text-[#4f6b4a]' : 'text-zhu');
}
function saveAi(silent) {
  const c = aiForm();
  if (c.on && (!c.url || !c.model)) { aiMsg('接口地址与模型名不可为空；若暂不接入，请取消勾选「启用」。'); return null; }
  const old = aiCfg() || {};
  c.lastOk = old.lastOk && old.url === c.url && old.model === c.model && old.key === c.key ? old.lastOk : '';
  try { localStorage.setItem(AI_KEY, JSON.stringify(c)); } catch (e) { aiMsg('保存失败：浏览器禁止本地存储。'); return null; }
  if (!silent) aiMsg('已保存。后宅、日程舆图对话、宅事自由输入将共用此配置。', true);
  aiState();
  return c;
}
function clearAi() {
  try { localStorage.removeItem(AI_KEY); } catch (e) {}
  openAi();
  aiMsg('已清除配置，游戏将使用本地模拟应答。', true);
  aiState();
}
function testAi() {
  const c = saveAi(true);
  if (!c) return;
  if (!c.on) { aiMsg('当前未启用，无需测试。'); return; }
  aiMsg('正在测试连接：' + aiEndpoint(c) + ' …', true);
  const sys = '你是东晋高门宅中的老仆，用一句不超过二十字的文言回话。';
  const user = '女君唤你，应一声。';
  const headers = { 'Content-Type': 'application/json' };
  let body;
  if (c.proto === 'anthropic') {
    headers['x-api-key'] = c.key || '';
    headers['anthropic-version'] = '2023-06-01';
    headers['anthropic-dangerous-direct-browser-access'] = 'true';
    body = { model: c.model, system: sys, messages: [{ role: 'user', content: user }], max_tokens: 60 };
  } else {
    if (c.key) headers.Authorization = 'Bearer ' + c.key;
    body = { model: c.model, messages: [{ role: 'system', content: sys }, { role: 'user', content: user }], max_tokens: 60, temperature: 0.7, stream: false };
  }
  const sec = parseInt(c.timeout, 10) || 30;
  const ctl = typeof AbortController !== 'undefined' ? new AbortController() : null;
  const timer = setTimeout(function () { if (ctl) ctl.abort(); }, sec * 1000);
  const t0 = Date.now();
  fetch(aiEndpoint(c), { method: 'POST', headers: headers, body: JSON.stringify(body), signal: ctl ? ctl.signal : undefined })
    .then(function (r) {
      clearTimeout(timer);
      return r.text().then(function (t) {
        if (!r.ok) throw new Error('HTTP ' + r.status + ' · ' + t.replace(/\s+/g, ' ').slice(0, 160));
        const j = JSON.parse(t);
        let out = c.proto === 'anthropic'
          ? (j.content || []).map(function (x) { return x.text || ''; }).join('')
          : (j.choices && j.choices[0] && ((j.choices[0].message && j.choices[0].message.content) || j.choices[0].text)) || '';
        out = String(out).replace(/<think>[\s\S]*?<\/think>/g, '').trim();
        if (!out) throw new Error('返回内容为空');
        return out;
      });
    })
    .then(function (out) {
      c.lastOk = new Date().toISOString();
      try { localStorage.setItem(AI_KEY, JSON.stringify(c)); } catch (e) {}
      aiMsg('连接成功（' + (Date.now() - t0) + ' ms）。模型回话：「' + out.slice(0, 60) + '」', true);
      aiState();
    })
    .catch(function (e) {
      clearTimeout(timer);
      const m = e && e.name === 'AbortError' ? '请求超时（' + sec + ' 秒）' : (e && e.message ? e.message : String(e));
      aiMsg('连接失败：' + m + '。若为 Failed to fetch，多为跨域（CORS）限制或地址错误，可改用支持 CORS 的中转地址；失败时游戏自动回退本地模拟。');
    });
}

/* 自其他页「AI 配置」链接（home.html#ai → #/home?ai）而来：直接打开配置弹层 */
if (/[?&]ai(?:[=&]|$)/.test(location.search)) setTimeout(openAi, 0);
