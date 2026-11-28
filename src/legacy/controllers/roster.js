const S = loadSave();
let tab = 'ren', cur = new URLSearchParams(location.search).get('id') || 'me';

const RANK_DESC = [
  { r: '女君', sub: '正妻 · 嫡妻', tone: 'bg-zhu', d: '六礼聘娶，告于宗庙。主中馈、掌钥匙与婢仆名籍；妾媵以“女君”称之并晨省；庶子女亦以之为嫡母。晋律禁“以妾为妻”，正妻之位不因宠移。', note: '“女君”见于《仪礼·丧服》“妾为女君”，晋人沿用。' },
  { r: '媵', sub: '随嫁之女', tone: 'bg-jin', d: '正妻出嫁时本家随嫁之妹、侄或族女，身份高于诸妾，所出之子在庶子中居先。可承女君之命协理家事。', note: '〔考〕媵制源于先秦，两晋高门是否普遍行之，史料不足，此为游戏设定。' },
  { r: '良妾', sub: '良家纳妾', tone: 'bg-dai', d: '出自良人（非奴籍）之家，经纳礼入门，有名分。生子则为庶子，可入宗谱，但不得僭越嫡子。', note: '“良贱”之别为魏晋身份制核心。' },
  { r: '侍妾', sub: '伎妾 · 姬人', tone: 'bg-dai', d: '因技艺或郎君所好收入房中的伎乐、姬人，名分轻于良妾。东晋士族蓄伎成风。', note: '如王献之之妾桃叶，事见《桃叶歌》传说。' },
  { r: '御婢', sub: '得幸之婢', tone: 'bg-ink-400', d: '婢女得郎君幸御而未脱奴籍者。生子可由家主“放免”为良。地位最为脆弱。', note: '〔考〕“御婢”一称多见于南朝及晋律佚文，此处借用。' },
  { r: '婢', sub: '家生奴婢', tone: 'bg-ink-400', d: '隶属家主名籍的奴婢，可买卖、可遣送庄园。不属后宅位份，列此以备升降。', note: '' }
];
const LI_NOTES = [
  { h: '士庶之别', t: '东晋行九品中正，士族与寒门之间“婚宦不通”。士族嫁娶非门当户对不议，与寒门联姻会被弹劾“失类”。侨姓（王、谢、庾、桓、郗等）与吴姓（顾、陆、朱、张、虞等）同为士族，但通婚尚少。' },
  { h: '六礼', t: '纳采、问名、纳吉、纳征、请期、亲迎。晋代士族婚礼沿用，亲迎时有“却扇”之俗——新妇以扇障面，郎君作诗方得见。' },
  { h: '嫡庶与宗子', t: '嫡妻所生之长子为宗子，承袭家业与爵位；庶子虽年长亦不得先之。然实际中庶子以才德得宠、甚而得家者亦有，故本作设“承嗣之望”。' },
  { h: '称谓', t: '妻称夫为“郎”“郎君”或“卿”（晋人夫妻相称“卿”，如王戎妻之“卿卿”）。婆婆称“阿家”，公公称“阿翁”。家人称正妻“女君”，外人称“夫人”。不用“老爷”“姨娘”“侧室”“通房”等明清称谓。' },
  { h: '嫡母与教养', t: '礼制上庶子以嫡母为母，嫡母有教养之权。将庶子移入正寝教养，既是宽仁之名，亦削其生母之势。' },
  { h: '中馈', t: '主持家中饮食、祭祀、婢仆、库藏之事，是正妻权柄所在。《易·家人》：“无攸遂，在中馈。”' },
  { h: '本作中的数值', t: '威望＝主中馈之威；贤名＝宗族士林之评；宠＝郎君恩眷；怨＝心结深浅，过 85 转为「怨」；位份不自升降，每月终考课一次，由女君议一人升黜（婢→御婢→侍妾→良妾，媵不由妾晋入），详见「晋升」页。' },
  { h: '一世之约', t: '本作没有“数值不达标即死亡”，也没有标准答案。女君寿至百岁为限，可一直过下去。郎君宿于何处、谁人有娠、生男生女、子孙性情与心上人、郎君纳谁为妾，皆由天意与各人自主；你能定的，是怎样养育儿孙、怎样处置家事、与哪位旁人或世家交好结仇。数值高，子孙前程与婚配自然更好；数值低，也只是另一种人生。' }
];

/* ===== 位份册补充：名额、待遇、礼仪、升黜之途（与 RANK_DESC 同序） ===== */
const RANK_EXT = [
  { q: '一人 · 不可并嫡', treat: '居正寝；掌中馈钥匙、库藏与婢仆名籍；四时祭祀主馈。', li: '受妾媵晨省；家宴坐郎君之侧；庶子女称“嫡母”。', path: '六礼聘娶而得，不因宠移，不在升黜之列。' },
  { q: '随嫁所定 · 不增补', treat: '居东厢；衣食次于女君，自有随身婢。', li: '晨省女君；家宴位在诸妾之上。', path: '由随嫁而定，不由妾晋入，亦不在升黜之列。〔考〕' },
  { q: '不设定员〔考〕', treat: '别居一院；有纳礼聘财，可役使婢。', li: '晨省女君，执妾礼；称“女君”，不称“姊”。', path: '妾之极位。侍妾宠≥60、怨<70、女君威望≥40，月终可荐晋；女君威望≥45 可降黜。' },
  { q: '不设定员〔考〕', treat: '居一阁；衣食随恩眷厚薄。', li: '晨省女君；侍宴执乐。', path: '御婢宠≥40、女君威望≥30，放免奴籍后晋入〔考〕；可荐晋良妾，亦可降黜。' },
  { q: '不设定员', treat: '仍居婢舍，免粗役；身仍奴籍。', li: '侍奉巾栉，不入晨省之列〔考〕。', path: '婢得幸、宠≥20 可晋；晋侍妾须先放免为良；可降黜为婢。' },
  { q: '视家资而定', treat: '居婢舍；籍属主家，可买卖、遣送庄园。', li: '听女君与管事役使。', path: '得郎君幸御、宠≥20，月终可荐晋御婢。' }
];
const LORD_TH = [20, 40, 60];
function openP(id) { cur = id; setTab('ren'); }
function jumpRk(id) {
  const d = document.getElementById('detail'), el = document.getElementById(id);
  if (!el) return;
  const k = d.offsetHeight / (d.getBoundingClientRect().height || 1);
  d.scrollTop += (el.getBoundingClientRect().top - d.getBoundingClientRect().top) * k - 12;
}
function rankWho(i) {
  return i === 0 ? [] : S.people.filter(function (p) { return p.status !== 'gone' && RANKS[p.rank] === RANK_DESC[i].r; }).sort(function (a, b) { return b.chong - a.chong; });
}
function canRise(p) { return p.rank <= 2 && p.chong >= LORD_TH[p.rank]; }
function chipP(p) {
  const n = S.kids.filter(function (k) { return k.mother === p.id; }).length;
  return '<button onclick="openP(\'' + p.id + '\')" title="查看人物详情" class="inline-flex items-center gap-1.5 px-2 py-[3px] rounded-[3px] border border-ink/25 bg-paper-light/70 text-[13px] hover:bg-ink/5">' +
    '<b class="font-kai text-[15px]">' + p.call + '</b><span class="text-[11px] text-ink-400 tabular-nums">宠 ' + p.chong + '</span>' +
    (n ? '<span class="text-[11px] text-dai">出 ' + n + '</span>' : '') +
    (p.preg ? '<span class="text-[11px] text-zhu">有娠' + pregMonth(p.preg) + '月</span>' : '') +
    (p.status === 'yuan' ? '<span class="text-[11px] px-1 bg-zhu text-paper-light rounded-[2px]">怨</span>' : '') +
    (canRise(p) ? '<span class="text-[11px] text-zhu">可荐晋</span>' : '') + '</button>';
}
function renderJie() {
  const live = S.people.filter(function (p) { return p.status !== 'gone'; });
  const gone = S.people.filter(function (p) { return p.status === 'gone'; });
  const wish = live.filter(canRise).sort(function (a, b) { return b.chong - a.chong; })[0];
  const log = (S.promoLog || []).slice(0, 8);
  const kidsN = S.kids.filter(function (k) { return k.alive !== false; }).length;
  function stat(t, v, c) { return '<div class="flex-1 min-w-0 px-3 py-2 border-r border-ink/20 last:border-r-0"><p class="text-[11px] text-ink-400 tracking-[0.2em]">' + t + '</p><p class="font-kai text-[17px] truncate ' + (c || '') + '">' + v + '</p></div>'; }
  function cell(t, v) { return '<div class="p-2 rounded-[3px] bg-paper-light/70 border border-ink/10"><p class="font-kai text-[14px] text-ink">' + t + '</p><p class="text-ink-600">' + v + '</p></div>'; }
  let h = '<div class="p-6">' +
    '<div class="flex items-end gap-3"><div class="min-w-0"><h2 class="font-kai text-[28px]">后宅位份册</h2><p class="text-[13px] text-ink-400 mt-1">依东晋门阀礼法拟定，自上而下。标〔考〕者为史料不足、作游戏设定之处。点人名可看详情。</p></div>' +
    '<div class="ml-auto flex gap-2 shrink-0"><a href="promote.html" class="' + BTN_Z + '"><iconify-icon icon="mdi:seal-variant"></iconify-icon>议位升黜</a><a href="kid.html" class="' + BTN_O + '"><iconify-icon icon="mdi:baby-face-outline"></iconify-icon>子嗣</a></div></div>' +
    '<div class="mt-4 flex rounded-[4px] border border-ink/20 bg-paper/70">' +
      stat('在册妾媵', live.length + ' 人') +
      stat('月终考课', S.promoReady ? '已开 · 可议一人' : '再结 ' + (3 - S.xun) + ' 旬', S.promoReady ? 'text-zhu' : '') +
      stat('郎君属意', wish ? wish.call + ' → ' + RANKS[wish.rank + 1] : '暂无所请', wish ? 'text-zhu' : '') +
      stat('膝下子嗣', kidsN + ' 人') +
      stat('离府', gone.length + ' 人') +
    '</div>' +
    '<div class="mt-5 relative pl-6 border-l-2 border-ink/20 space-y-3">' +
    RANK_DESC.map(function (r, i) {
      const x = RANK_EXT[i];
      const list = rankWho(i);
      const rise = list.filter(canRise);
      const who = i === 0 ? '<button onclick="openP(\'me\')" class="inline-flex items-center gap-1.5 px-2 py-[3px] rounded-[3px] border border-zhu/50 bg-paper-light/70 text-[13px] hover:bg-ink/5"><b class="font-kai text-[15px]">' + meName(S) + '</b><span class="text-[11px] text-zhu">你 · 主中馈</span></button>' :
        (list.length ? list.map(chipP).join('') : '<span class="text-[12px] text-ink-400">暂无在位者</span>');
      return '<div id="rk' + i + '" class="relative p-4 rounded-[4px] bg-paper/70 border border-ink/10"><span class="absolute -left-[33px] top-5 w-4 h-4 rounded-full ' + r.tone + ' ring-4 ring-paper-light"></span>' +
        '<div class="flex items-baseline gap-3"><b class="font-kai text-[22px]">' + r.r + '</b><span class="text-[12px] text-ink-400">' + r.sub + '</span><span class="ml-auto text-[12px] text-ink-400 whitespace-nowrap">名额 · <span class="text-ink">' + x.q + '</span>　在位 <b class="text-zhu">' + (i === 0 ? 1 : list.length) + '</b> 人</span></div>' +
        '<p class="text-[14px] leading-relaxed mt-1">' + r.d + '</p>' +
        '<div class="mt-2 grid grid-cols-3 gap-2 text-[12px] leading-[1.7]">' + cell('待遇', x.treat) + cell('礼仪', x.li) + cell('升黜之途', x.path) + '</div>' +
        '<div class="mt-2 flex items-center flex-wrap gap-1.5"><span class="text-[12px] text-ink-400 mr-1">在位</span>' + who +
          (rise.length ? '<a href="promote.html?id=' + encodeURIComponent(rise[0].id) + '" class="ml-auto text-[12px] text-zhu hover:underline">去议 ' + rise[0].call + ' 之位 →</a>' : '') + '</div>' +
        (r.note ? '<p class="text-[12px] text-ink-400 mt-2">' + r.note + '</p>' : '') + '</div>';
    }).join('') + '</div>' +
    '<div id="rkLog" class="mt-6"><p class="font-kai text-[20px] flex items-center gap-2"><span class="w-1.5 h-5 bg-zhu"></span>升黜记<a href="promote.html" class="ml-auto text-[12px] text-zhu hover:underline">晋升页全卷 →</a></p>' +
      (log.length ? '<ul class="mt-2 grid grid-cols-2 gap-2">' + log.map(function (x) { return '<li class="p-2 rounded-[3px] bg-paper/70 border border-ink/10 text-[13px] leading-relaxed"><p class="text-[11px] text-ink-400">' + x.t + '</p><p>' + x.x + '</p></li>'; }).join('') + '</ul>' :
        '<p class="mt-2 text-[13px] text-ink-400">尚无升黜之事。月终考课时，可于「晋升」页议一人升黜。</p>') +
    '</div>' +
    '<div class="mt-5"><p class="font-kai text-[20px] flex items-center gap-2"><span class="w-1.5 h-5 bg-ink-400"></span>离府者</p>' +
      (gone.length ? '<div class="mt-2 flex flex-wrap gap-1.5">' + gone.map(function (p) { return '<button onclick="openP(\'' + p.id + '\')" class="px-2 py-[3px] rounded-[3px] border border-ink/20 text-[13px] text-ink-400 hover:bg-ink/5">' + p.call + ' · 原' + RANKS[p.rank] + '</button>'; }).join('') + '</div>' :
        '<p class="mt-2 text-[13px] text-ink-400">后宅诸人皆在府中。</p>') +
    '</div></div>';
  return h;
}

function setTab(t) {
  tab = t;
  ['ren', 'jie', 'li'].forEach(function (x) {
    document.getElementById('tab-' + x).className = 'flex-1 py-1.5 text-[13px] rounded-[3px] ' + (x === t ? 'bg-ink text-paper-light' : 'hover:bg-ink/10');
  });
  renderList();
  renderDetail();
}
function entries() {
  const out = [
    { id: 'lord', n: S.lord.name, t: '郎君 · 家主', c: 'bg-ink', g: '尊长' },
    { id: 'jia', n: S.jia.name + '太夫人', t: '阿家', c: 'bg-jin', g: '尊长' },
    { id: 'me', n: meName(S), t: '女君 · 正妻（你）', c: 'bg-zhu', g: '正室' }
  ];
  S.people.slice().sort(function (a, b) { return b.rank - a.rank; }).forEach(function (p) {
    out.push({ id: p.id, n: p.call, t: RANKS[p.rank] + (p.status === 'gone' ? ' · 已离府' : ''), c: p.status === 'yuan' ? 'bg-zhu-light' : (p.status === 'gone' ? 'bg-ink-200' : 'bg-dai'), g: '妾媵' });
  });
  S.kids.forEach(function (k) { out.push({ id: 'k:' + k.id, n: k.name, t: k.title, c: k.di ? 'bg-zhu' : 'bg-ink-400', g: '子嗣' }); });
  FAM().forEach(function (f) { out.push({ id: 'f:' + f.id, n: f.n, t: f.t, c: 'bg-jin', g: '本家' }); });
  (S.staff || []).forEach(function (x) { out.push({ id: 's:' + x.id, n: x.name, t: STAFF_ROLE[x.id] + ' · 忠' + x.zhong, c: 'bg-ink-600', g: '下人' }); });
  Object.keys(S.clans || {}).filter(function (c) { return c !== S.natal && CLAN_MIN[c]; }).sort(function (a, b) { return S.clans[b].rel - S.clans[a].rel; }).forEach(function (c) {
    out.push({ id: 'c:' + c, n: CLAN_MIN[c][0] + '氏主母', t: CLAN_MIN[c][1] + CLAN_MIN[c][0] + '氏 · 往来' + S.clans[c].rel, c: 'bg-dai', g: '世家相识' });
  });
  return out;
}
function renderList() {
  const box = document.getElementById('nameList');
  if (tab === 'jie') {
    box.innerHTML = RANK_DESC.map(function (r, i) {
      const cnt = i === 0 ? 1 : rankWho(i).length;
      return '<button onclick="jumpRk(\'rk' + i + '\')" class="w-full flex items-center gap-2 p-2 rounded-[3px] text-left hover:bg-ink/5"><span class="w-7 h-7 rounded-full ' + r.tone + ' text-paper-light grid place-items-center text-[12px]">' + (i + 1) + '</span><span class="flex-1"><b class="text-[14px]">' + r.r + '</b><span class="block text-[11px] text-ink-400">' + r.sub + '</span></span><span class="text-[12px] text-ink-400">' + cnt + ' 人</span></button>';
    }).join('') +
      '<button onclick="jumpRk(\'rkLog\')" class="w-full flex items-center gap-2 p-2 rounded-[3px] text-left hover:bg-ink/5 border-t border-dashed border-ink/20"><span class="w-7 h-7 rounded-full bg-ink text-paper-light grid place-items-center"><iconify-icon icon="mdi:scroll-text-outline"></iconify-icon></span><span class="flex-1"><b class="text-[14px]">升黜记</b><span class="block text-[11px] text-ink-400">历次考课议位</span></span><span class="text-[12px] text-ink-400">' + (S.promoLog || []).length + ' 条</span></button>' +
      '<a href="promote.html" class="mt-1 flex items-center gap-2 p-2 rounded-[3px] bg-zhu/10 text-zhu text-[13px] hover:bg-zhu/15"><iconify-icon icon="mdi:seal-variant"></iconify-icon>' + (S.promoReady ? '月终考课已开 · 去议位' : '考课未至 · 先察条件') + '</a>';
    return;
  }
  if (tab === 'li') {
    box.innerHTML = LI_NOTES.map(function (n, i) {
      return '<a href="#li' + i + '" class="block p-2 rounded-[3px] hover:bg-ink/5 text-[14px]">' + n.h + '</a>';
    }).join('');
    return;
  }
  let g = '';
  box.innerHTML = entries().map(function (e) {
    let head = '';
    if (e.g !== g) { g = e.g; head = '<p class="px-2 pt-2 text-[11px] text-ink-400 tracking-[0.3em]">' + g + '</p>'; }
    const on = cur === e.id;
    return head + '<button onclick="pickP(\'' + e.id + '\')" class="w-full flex items-center gap-2 p-2 rounded-[3px] text-left ' + (on ? 'bg-ink text-paper-light' : 'hover:bg-ink/5') + '"><span class="w-8 h-8 rounded-full ' + e.c + ' text-paper-light grid place-items-center font-kai">' + e.n.charAt(e.n.length > 2 ? 0 : e.n.length - 1) + '</span><span class="flex-1 min-w-0"><b class="text-[14px]">' + e.n + '</b><span class="block text-[11px] ' + (on ? 'text-paper-dark' : 'text-ink-400') + '">' + e.t + '</span></span></button>';
  }).join('');
}

/* 本家亲眷：由 S.fam 的性情而定，姓随本家 */
function FAM() {
  const f = S.fam || {}, sur = CLAN_MIN[S.natal][0], out = [
    { id: 'fu', n: '阿父', t: sur + '氏家主', x: f.fu, d: '你的父亲，' + sur + '氏一门之主。你在夫家的一举一动，都关乎他在朝中的颜面。' },
    { id: 'mu', n: S.route === 'shuchu' ? '嫡母' : '阿母', t: '本家主母', x: f.mu, d: S.route === 'shuchu' ? '本家主母，你名义上的母亲。待你不薄不厚，出嫁时的妆奁是她亲手点的。' : '你的母亲。出嫁那日她给你插上金钗，叮嘱“女君不与妾争宠，争的是名分与人心”。' },
    { id: 'xiong', n: sur + (f.xn || '玄'), t: '兄长', x: f.xiong, d: '你的兄长，' + sur + '氏的承嗣之人。本家子弟的前程，多半要靠夫家提携。' }
  ];
  if (S.route === 'shuchu') out.push({ id: 'sheng', n: '生母', t: '本家婢妾', x: f.sheng, d: '你的生母，原是本家婢妾。你出嫁后，她在本家后院的日子全看你在夫家的体面。' });
  return out;
}
function simpleBoard(side, ch, color, name, sub, left, right, note, foot) {
  return board({ side: side, fig: fig(ch, color, name, sub), left: left, right: right, note: note, foot: foot, acts: '', back: 'mansion.html' });
}
function renderExtra(id) {
  const k = id.slice(2), sur = CLAN_MIN[S.natal][0], rel = S.clans && S.clans[S.natal] ? S.clans[S.natal].rel : 60;
  if (id.indexOf('f:') === 0) {
    const f = FAM().find(function (x) { return x.id === k; });
    if (!f) return '';
    const X = xingOf(f.x);
    return simpleBoard('本家亲眷', f.n.charAt(f.n.length - 1), 'bg-jin', f.n, f.t,
      row('称呼', f.n) + row('身份', f.t) + row('性情', X.n) + row('本家往来', String(rel)) + row('居处', CLAN_MIN[S.natal][1] + ' · ' + sur + '氏宅'),
      row('门第', CLAN_MIN[S.natal][1] + sur + '氏', 1) + row('与你', '骨肉至亲', 1) + row('可往', '舆图 · ' + sur + '氏府', 1),
      f.d + '<br>性' + X.n + '：' + X.d + '。<br><span class="text-ink-400">本家往来越深，和离、求援、为儿女议婚时越能得力。可往舆图上的本家府第拜访。</span>',
      ['心意', rel >= 70 ? '盼你在夫家站稳脚跟' : (rel >= 40 ? '偶有书信往来' : '嫌你久不归宁')]);
  }
  if (id.indexOf('s:') === 0) {
    const x = (S.staff || []).find(function (y) { return y.id === k; });
    if (!x) return '';
    const X = xingOf(x.xing);
    return simpleBoard('下人详情', x.name.charAt(x.name.length - 1), 'bg-ink-600', x.name, STAFF_ROLE[x.id],
      row('名字', x.name) + row('职司', STAFF_ROLE[x.id]) + row('忠心', gv(x.zhong, W.bond)) + row('好感', String(x.hao)) + row('性情', X.n),
      row('籍属', x.id === 'pei' ? '陪嫁 · 随你而来' : '夫家', 1) + row('听命', x.zhong >= 60 ? '可托心腹' : '尚须提防', 1) + row('秘密', knowSecret(S, 's_' + x.id) ? '已知' : '未知', 1),
      { guan: '府中管家，掌外院与田庄账目，每旬在议事厅回话。', pei: '你从本家带来的陪嫁婢，自小服侍你，是你在这座宅子里最信得过的人。', ru: '府中乳母，带过郎君幼时，也将带你的孩子。', mei: '当年说合这门亲事的冰人，常出入各家后宅。' }[x.id] +
      '<br>性' + X.n + '：' + X.d + '。<br><b class="text-ink">秘密：</b>' + (knowSecret(S, 's_' + x.id) ? '<span class="text-zhu">' + x.sec + '</span>' : '<span class="text-ink-400">尚未察知</span>'),
      ['差遣', x.zhong >= 60 ? '可遣其打探、传话、守门' : '忠心不足，差遣恐走漏风声']);
  }
  if (id.indexOf('c:') === 0) {
    const c = S.clans[k], N = CLAN_MIN[k];
    if (!c) return '';
    const lv = c.rel >= 70 ? '通家之好' : (c.rel >= 50 ? '时相往来' : (c.rel >= 30 ? '点头之交' : '面和心远'));
    return simpleBoard('世家相识', N[0], 'bg-dai', N[0] + '氏主母', N[1] + N[0] + '氏',
      row('门第', N[1] + N[0] + '氏') + row('往来', String(c.rel)) + row('交情', lv) + row('与阿家', k === S.jia.clan ? '阿家本家' : '—'),
      row('结交', '宴集 · 拜访', 1) + row('可往', '舆图 · ' + N[0] + '氏府', 1) + row('姻亲', k === S.jia.clan ? '有' : '—', 1),
      N[1] + N[0] + '氏的主母，与你在诸家宴集上相识。往来越深，越能为郎君仕途、儿女婚事说上话。<br><span class="text-ink-400">可在舆图上前往其府第投帖拜访，或在宴集上结交。</span>',
      ['交情', lv]);
  }
  return '';
}
function pickP(id) { cur = id; renderList(); renderDetail(); }
/* ===== 卷轴详情版式 ===== */
const GC = ['text-[#7b3f9e]', 'text-[#2f5f8f]', 'text-[#4f7d3a]', 'text-ink-400', 'text-zhu'];
const W = {
  wei: ['令行禁止', '治家有方', '尚能服众', '威令不行', '中馈难持'],
  xian: ['贤声远播', '士林称道', '清誉平平', '颇受訾议', '声名狼藉'],
  chong: ['专房之宠', '恩眷正浓', '偶得垂顾', '恩意淡薄', '门庭冷落'],
  jia: ['视若亲女', '慈爱亲厚', '寻常相待', '颇为冷淡', '深相厌憎'],
  yuan: ['心平气和', '微有芥蒂', '时有怨言', '郁结于心', '积怨成仇'],
  ye: ['恬淡无求', '安守本分', '颇有所图', '心存觊觎', '志在中馈'],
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
/* 印象较长：单行截断，悬停看全文（叙话面板与纪事中亦有全文） */
function impTag(t) { return '<span class="truncate text-[13px] text-ink-600" title="' + t + '">' + t + '</span>'; }
function row(l, v, fix, lid, vid) {
  return '<div class="flex ' + (fix ? 'h-[38px] shrink-0' : 'flex-1 min-h-[30px] last:border-b-0') + ' border-b border-ink/40"><span' + (lid ? ' id="' + lid + '"' : '') + ' class="w-[80px] shrink-0 grid place-items-center border-r border-ink/40 bg-[#e2d3ae]/50 font-kai text-[15px] tracking-[0.12em]">' + l + '</span><span' + (vid ? ' id="' + vid + '"' : '') + ' class="flex-1 min-w-0 flex items-center px-3 text-[14px] whitespace-nowrap overflow-hidden">' + v + '</span></div>';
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
        '<div class="flex-1 min-w-0 flex flex-col gap-3 overflow-hidden">' +
          '<div class="flex-1 min-h-0 flex flex-col border-2 border-ink/55 bg-paper-light/35">' +
            '<div class="flex-1 min-h-0 grid grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)] grid-rows-[minmax(0,1fr)]">' +
              '<div class="flex flex-col min-h-0 border-r border-ink/45">' + o.left + '</div>' +
              '<div class="relative flex flex-col min-h-0">' + o.right + (o.seal || '') +
                '<div class="flex-1 min-h-0 overflow-y-auto overflow-x-hidden px-4 py-3 text-[14px] leading-[1.9] text-ink-600 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">' + o.note + '</div>' +
              '</div>' +
            '</div>' +
            '<div class="shrink-0 flex min-h-[46px] border-t border-ink/45"><span class="w-[80px] shrink-0 grid place-items-center border-r border-ink/40 bg-[#e2d3ae]/50 font-kai text-[15px] tracking-[0.12em]">' + o.foot[0] + '</span><span class="flex-1 min-w-0 flex items-center flex-wrap gap-1.5 px-3 py-1.5 text-[14px]">' + o.foot[1] + '</span></div>' +
          '</div>' +
          (o.acts ? '<div class="shrink-0 h-[34px] flex items-center gap-2 pr-14">' + o.acts + '</div>' : '') +
        '</div>' +
      '</div>' +
    '</div>' + rod + '</div>';
}
function tag(t, c) { return '<span class="px-2 py-[1px] text-[12px] rounded-[2px] ' + c + '">' + t + '</span>'; }
const BTN_Z = 'inline-flex items-center gap-1 px-3 py-1.5 bg-zhu text-paper-light rounded-[3px] text-[13px]';
const BTN_I = 'inline-flex items-center gap-1 px-3 py-1.5 bg-ink text-paper-light rounded-[3px] text-[13px]';
const BTN_O = 'inline-flex items-center gap-1 px-3 py-1.5 border border-ink/30 rounded-[3px] text-[13px] hover:bg-ink/5';
function renderDetail() {
  const d = document.getElementById('detail');
  if (tab === 'jie') {
    d.scrollTop = 0;
    d.innerHTML = renderJie();
    return;
  }
  if (tab === 'li') {
    d.innerHTML = '<div class="p-6"><h2 class="font-kai text-[28px]">礼制注</h2><p class="text-[13px] text-ink-400 mt-1">本作所据东晋礼俗常识。若与史实有出入，以史为准。</p><div class="mt-4 grid grid-cols-2 gap-3">' +
      LI_NOTES.map(function (n, i) { return '<div id="li' + i + '" class="p-4 rounded-[4px] bg-paper border border-ink/10"><p class="font-kai text-[19px] flex items-center gap-2"><span class="w-1.5 h-5 bg-zhu"></span>' + n.h + '</p><p class="mt-2 text-[13px] leading-[1.8] text-ink-600">' + n.t + '</p></div>'; }).join('') + '</div></div>';
    return;
  }
  let html = '';
  if (cur === 'me') {
    const kidsOf = S.kids.filter(function (k) { return k.mother === 'me' || k.raise === 'me'; }).map(function (k) { return k.name + (k.mother === 'me' ? '' : '（嫡母教养）'); });
    const allies = [S.flags.yingAlly ? '阿蕖' : '', S.flags.manMine ? '阿蛮' : ''].filter(Boolean).join('、') || '暂无';
    html = board({
      side: '女君详情',
      fig: fig(CLAN_MIN[S.natal][0], 'bg-zhu', meName(S), '小字 ' + S.me.xiao),
      left: row('名字', meName(S)) + row('小字', S.me.xiao) + row('年龄', (S.me.age || 23) + ' 岁') + row('威望', gv(S.me.wei, W.wei)) + row('贤名', gv(S.me.xian, W.xian)) + row('郎君之宠', gv(S.me.chong, W.chong)) + row('阿家之意', gv(S.me.jia, W.jia)) + row('私库', S.me.zi + ' 缗') + row('产业', estateText(S)) + row('下人', (S.staff || []).map(function (x) { return STAFF_ROLE[x.id] + x.name + ' 忠' + x.zhong; }).join(' · ')) + row('同盟', allies),
      right: row('位份', '女君 · 正妻', 1) + row('本家', CLAN_MIN[S.natal][1] + CLAN_MIN[S.natal][0] + '氏', 1) + row('中馈', S.flags.lostKey ? '<span class="text-zhu">钥匙暂失</span>' : '<span class="text-dai">主中馈</span>', 1),
      note: CLAN_MIN[S.natal][1] + CLAN_MIN[S.natal][0] + '氏之女，适' + CLAN_MIN[S.house][1] + CLAN_MIN[S.house][0] + '氏，' + (S.year > 2 ? '入门' + cn(Math.min(S.year - 2, 99)) + '载' : '新妇入门未久') + '。<br>威望低于 20，则阿家收回钥匙；贤名乃宗族士林之评；郎君之宠关乎当夕从否、得娠；阿家之意定北堂态度。' + meLogHtml(),
      foot: ['所出', kidsOf.length ? kidsOf.join('、') : '<span class="text-ink-400">膝下尚空，子嗣听天</span>'],
      acts: '<a href="schedule.html" class="' + BTN_I + '"><iconify-icon icon="mdi:map-outline"></iconify-icon>去府中舆图行事</a>',
      back: 'mansion.html'
    });
  } else if (cur === 'lord') {
    const favs = S.people.filter(function (p) { return p.status !== 'gone'; }).concat([{ call: meName(S) + '（女君）', chong: S.me.chong }]).sort(function (a, b) { return b.chong - a.chong; });
    html = board({
      side: '郎君详情',
      fig: fig(S.lord.name.charAt(1), 'bg-ink', S.lord.name, '字 ' + S.lord.zi),
      left: row('名字', S.lord.name) + row('字', S.lord.zi) + row('年龄', S.lord.age + ' 岁') + row('官职', S.lord.car ? carRankName(S) : S.lord.office) + row('印象', impTag(impression(S, 'lord', lordTrait(S), 'lord'))) + row('最宠', favs[0] ? favs[0].call : '—') + row('其宠', favs[0] ? gv(favs[0].chong, W.chong) : '—'),
      right: row('身份', '郎君 · 家主', 1) + row('本宗', CLAN_MIN[S.house][1] + CLAN_MIN[S.house][0] + '氏', 1) + row('好尚', '清谈 · 隶书', 1),
      note: '年' + S.lord.age + '，现任' + S.lord.office + '。' + (S.lord.car ? (function () {
        const c = S.lord.car, P0 = CAR_PATH[c.path], sc = carScore(S), req = carReq(S);
        const band = sc.v >= 80 ? '大概率升迁' : (sc.v >= 60 ? '或升或平调' : (sc.v >= 40 ? '留任或外放' : '恐遭降免、调查'));
        const ok = function (b) { return b ? '<span class="text-dai">已合</span>' : '<span class="text-zhu">未合</span>'; };
        return '<p class="mt-2 font-kai text-[16px] text-ink">仕途 · ' + P0.n + ' · ' + cn(carPinOf(c.rank)) + '品' + (c.post === 'wai' ? ' · 外任' + c.wai + (c.suiren === true ? '（女君随任）' : (c.suiren === false ? '（女君留京）' : '（待定）')) : ' · 在京') + '</p>' +
          '<p class="text-[13px] leading-[1.9]">门第 ' + c.men + ' · ' + P0.cai + ' ' + c.cai + ' · ' + P0.gong + ' ' + c.gong + ' · 圣眷 ' + c.juan + ' · ' + P0.qing + ' ' + c.qing + ' · 清廉 ' + carLian(c) +
          (c.path === 'wu' ? ' · 士兵忠诚 ' + c.bing + ' · 军功之役 ' + c.zhan : '') + (c.path === 'di' ? ' · 政绩 ' + c.zj + ' 项' : '') + (c.path === 'wen' ? ' · 党争 ' + c.dang + ' 次' : '') +
          '<br>举荐与姻亲 ' + sc.kin + (c.jian ? '（举荐人 ' + c.jian + '）' : '') + (carKin(S) >= 65 ? ' · 外戚之势已成' : '') + (c.susp >= 15 ? ' · <span class="text-zhu">朝廷猜忌 ' + c.susp + '</span>' : '') + (c.tan ? ' · <span class="text-zhu">贪腐 ' + c.tan + '</span>' : '') + (c.fail ? ' · 重大失败 ' + c.fail : '') + (c.hurt ? ' · 旧伤 ' + c.hurt + ' 处' : '') + (c.cap ? ' · <span class="text-zhu">身陷敌营</span>' : '') +
          '<br><b class="text-ink">升迁分 ' + sc.v + '</b>（' + band + '）' +
          (c.rank < 8 ? '<br>迁' + CAR_PATH[c.path].steps[c.rank + 1].join('／') + '（' + cn(carPinOf(c.rank + 1)) + '品）之格：' + req.map(function (r) { return r[0] + ' ' + ok(r[1]); }).join('，') : '<br>已位极人臣。') +
          (sc.home[1].length ? '<br><span class="text-ink-400">后宅之影响：' + sc.home[1].join('；') + '</span>' : '') + '</p>';
      })() : '') + '好清谈，善隶书，与诸名士游。<p class="mt-2 font-kai text-[16px] text-ink">恩眷所在</p>' +
        favs.map(function (p) { return '<div class="flex items-center gap-2 py-[2px] border-b border-dashed border-ink/15 text-[13px]"><span class="w-28 shrink-0 text-ink truncate">' + p.call + '</span>' + gv(p.chong, W.chong) + '</div>'; }).join('') +
        '<p class="mt-2 text-[12px] text-ink-400">宠最盛者若宠过 40，郎君有机率不从女君当夕之排。</p>',
      foot: ['性情', '温雅而少决断，家事多听阿家'],
      acts: '',
      back: 'mansion.html'
    });
  } else if (cur === 'jia') {
    html = board({
      side: '阿家详情',
      fig: fig('家', 'bg-jin', S.jia.name + '太夫人', '阿家'),
      left: row('名字', S.jia.name + '太夫人') + row('年龄', (S.jia.age || 52) + ' 岁') + row('印象', impTag(impression(S, 'jia', jiaTrait(S), 'elder'))) + row('出身', (CLAN_MIN[S.jia.clan] ? CLAN_MIN[S.jia.clan][1] + CLAN_MIN[S.jia.clan][0] + '氏' : '—')) + row('待女君', gv(S.me.jia, W.jia)) + row('所喜', '晨昏定省、恭顺之妇') + row('所恶', '妒、奢'),
      right: row('身份', '阿家 · 北堂', 1) + row('居处', '寡居北堂', 1) + row('日课', '礼佛诵经', 1),
      note: (CLAN_MIN[S.jia.clan] ? CLAN_MIN[S.jia.clan][1] : '') + S.jia.name + '之女，寡居北堂。礼佛诵经，' + (K(S, 'hu') ? '偏怜长孙阿虎' : '日日盼抱长孙') + '。中馈之权名在女君，实则一言可夺。',
      foot: ['心结', '夫君早逝，唯恐家声堕于己手；看重长孙，以为“长者当立”'],
      acts: '',
      back: 'mansion.html'
    });
  } else if (/^[fsc]:/.test(cur)) {
    html = renderExtra(cur);
  } else if (cur.indexOf('k:') === 0) {
    const k = K(S, cur.slice(2));
    const mom = k.mother === 'me' ? meName(S) : (P(S, k.mother) ? P(S, k.mother).call : '—');
    const raiser = k.raise === 'me' ? '嫡母' + meName(S) : (P(S, k.raise) ? P(S, k.raise).call : '—');
    const girl = k.sex === '女';
    html = board({
      side: (girl ? '女儿' : '儿子') + '详情',
      fig: fig(k.name.charAt(1), k.di ? 'bg-zhu' : 'bg-ink-400', k.name, k.title + ' · ' + k.age + '岁'),
      left: row('名字', k.name) + row('年龄', k.age + ' 岁') + row('经学', gv(k.jing, W.jing)) + row('清谈', gv(k.tan, W.tan)) + row('书法', gv(k.shu, W.shu)) + row('仪容', gv(k.yi, girl ? W.yiF : W.yiM)) + row('亲近', gv(k.bond, W.bond)) + row('郎君之爱', paOf(k) + ' · ' + paName(paOf(k))) +
        (girl ? row('议婚', k.spouse ? '已适 ' + k.spouse : '<span class="text-ink-400">待字闺中</span>') : row('承嗣之望', gv(heirScore(S, k), W.heir))),
      right: row('嫡庶', (k.di ? '嫡出' : '庶出') + ' · ' + k.title, 1) + row('生母', mom, 1, 'momLbl', 'momVal') + row('教养', WAYS[k.way] ? WAYS[k.way].n : '—', 1),
      seal: k.raise && k.raise !== k.mother ? sealBtn(mom, raiser) : '',
      note: '生母 ' + mom + '，教养 ' + raiser + '。' + (girl ? '女郎日后议婚，才德仪容关乎两家门第。' : '') +
        (k.spouse ? '<br>婚配 ' + k.spouse + (k.marr ? '（' + k.marr + '）' : '') : '') + (k.career ? '<br>出处 ' + k.career : ''),
      foot: ['志趣', tag(k.trait || '未显', 'bg-dai/10 text-dai') + (WAYS[k.way] ? tag(WAYS[k.way].n, 'border border-ink/25 text-ink-600') : '')],
      acts: '<a href="kid.html?id=' + encodeURIComponent(k.id) + '" class="' + BTN_Z + '"><iconify-icon icon="mdi:baby-face-outline"></iconify-icon>子嗣详情</a><a href="schedule.html" class="' + BTN_I + '"><iconify-icon icon="mdi:book-education-outline"></iconify-icon>去安排教养</a><a href="chronicle.html" class="' + BTN_O + '"><iconify-icon icon="mdi:family-tree"></iconify-icon>查子孙谱</a>',
      back: 'mansion.html'
    });
  } else {
    const p = P(S, cur);
    const kids = S.kids.filter(function (k) { return k.mother === p.id; }).map(function (k) { return k.name + (k.raise === 'me' ? '（已归嫡母教养）' : ''); });
    const state = p.status === 'gone' ? '已离府' : (p.status === 'yuan' ? '怨' : (p.yuan >= 60 ? '郁' : '平'));
    const stC = p.status === 'yuan' ? 'bg-zhu text-paper-light' : (p.yuan >= 60 ? 'border border-zhu text-zhu' : 'border border-dai text-dai');
    html = board({
      side: '妾媵详情',
      fig: fig(p.call.charAt(p.call.length - 1), p.status === 'yuan' ? 'bg-zhu-light' : (p.status === 'gone' ? 'bg-ink-200' : 'bg-dai'), p.call, p.name),
      left: row('名字', p.name) + row('称呼', p.call) + row('年龄', (p.age || 22) + ' 岁') + row('出身', p.origin) + row('印象', impTag(impression(S, p.id, concTrait(p), 'conc'))) + row('宠爱', gv(p.chong, W.chong)) + row('对你好感', String(100 - p.yuan)) + row('所求', DESIRE[p.yu] ? DESIRE[p.yu].n : '—') + row('怨怼', gv(p.yuan, W.yuan, 1)) + row('野心', gv(p.ye, W.ye, 1)),
      right: row('位份', RANKS[p.rank] + (p.status === 'gone' ? ' · 已离府' : ''), 1) + row('心结', tag('心结 · ' + state, stC), 1) + row('身孕', p.preg ? '<span class="text-zhu">有娠 ' + p.preg + ' 旬</span>' : '<span class="text-ink-400">无</span>', 1),
      note: p.role + '<p class="mt-2"><b class="text-ink">心结：</b>' + p.knot + '</p>' + (DESIRE[p.yu] ? '<p class="mt-1 text-[12px]"><b class="text-ink">所求：</b>' + DESIRE[p.yu].d + '</p>' : '') + '<p class="mt-1 text-[12px]"><b class="text-ink">秘密：</b>' + (knowSecret(S, p.id) ? '<span class="text-zhu">' + p.sec + '</span>（把柄在手）' : '<span class="text-ink-400">尚不可知 · 可遣心腹婢暗查</span>') + '</p><p class="mt-2 text-[12px] text-ink-400">' + (p.rank >= 4 ? '媵乃随嫁身份，不在升黜之列。' : (p.rank === 3 ? '良妾已为妾之极位。' : '晋' + RANKS[p.rank + 1] + '须宠≥' + LORD_TH[p.rank] + (canRise(p) ? '（已达）' : '') + '，月终考课时由女君议位。')) + (p.yuan >= 85 ? '怨已成。' : '怨过 85 则成怨。') + '</p>',
      foot: ['所出', kids.length ? kids.join('、') : '<span class="text-ink-400">无</span>'],
      acts: (p.status !== 'gone' && p.rank < 4 ? '<a href="promote.html?id=' + encodeURIComponent(p.id) + '" class="' + BTN_Z + '"><iconify-icon icon="mdi:seal-variant"></iconify-icon>议位升黜</a>' : '') + '<a href="chronicle.html" class="' + BTN_I + '">人情往来</a><a href="mansion.html" class="' + BTN_O + '">回后宅寻人</a>' + (kids.length ? '<a href="kid.html" class="' + BTN_O + '">子嗣</a>' : ''),
      back: 'mansion.html'
    });
  }
  d.innerHTML = html;
}

renderTop(S);
setTab('ren');

/* 女君档案 · 行迹：本旬行迹、托付与往旬摘记（原府中舆图「行迹」页签） */
function meLogHtml() {
  const w = S.walk && S.walk.turn === S.turn ? S.walk : null, QS = S.quests || [];
  const h = function (t) { return '<p class="mt-1 mb-1 font-kai text-[16px] text-ink">' + t + '</p>'; };
  return '<div class="mt-3 pt-3 border-t border-dashed border-ink/20">' +
    (QS.length ? h('托付 · ' + QS.length + ' 桩') + '<ul class="space-y-1.5 text-[12px] leading-relaxed">' + QS.map(function (q) { return '<li><b class="text-ink">' + q.t + '</b><span class="text-ink-400"> · ' + q.g + ' · 余' + cn(Math.max(0, q.due - S.turn)) + '旬</span><br><span class="text-ink-600">' + q.d + '</span></li>'; }).join('') + '</ul>' : '') +
    h('本旬行迹 · ' + dateStr(S)) +
    (w && w.res && w.res.length ? '<ul class="space-y-1 text-[13px] leading-relaxed">' + w.res.map(function (x) { return '<li class="flex gap-2"><span class="shrink-0 w-9 text-[12px] text-zhu font-kai">' + x.s + '时</span><span>' + x.x + '</span></li>'; }).join('') + '</ul>' : '<p class="text-[13px] text-ink-600">本旬尚未出行。</p>') +
    h('往旬摘记') + '<ul class="space-y-1 text-[12px] text-ink-600 leading-relaxed">' + ((S.log || []).slice(0, 12).map(function (l) { return '<li><span class="text-ink-400">' + l.t + '</span> ' + l.x + '</li>'; }).join('') || '<li>尚无。</li>') + '</ul></div>';
}
