/* 乌衣深院 · 人生之幕
 * Shared layer loaded by every original page. It reads the original save
 * (wuyi_jin_save_v1) and adds: life aspiration, five life stages with goals,
 * the year-end family council, the life verdict and family legacy, and
 * clan adoption when no married son can inherit. Its own state lives in
 * wuyi_life_v1 so it never fights the pages' in-memory saves.
 */
(function () {
  var KEY = 'wuyi_jin_save_v1';
  var LKEY = 'wuyi_life_v1';
  var page = (location.pathname.split('/').pop() || 'home.html').toLowerCase();
  var QUIET = page === 'home.html' || page === 'event.html' || page === '' || page === 'index.html';

  function load(k) { try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch (e) { return null; } }
  function store(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  function clamp(v) { return Math.max(0, Math.min(100, Math.round(v))); }
  function avg(a) { return a.length ? a.reduce(function (x, y) { return x + y; }, 0) / a.length : 0; }
  function esc(t) { return String(t).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  var SUR = { wang: '王', xie: '谢', yu: '庾', huan: '桓', xi: '郗', gu: '顾', lu: '陆', yu2: '虞' };

  var STAGES = [null,
    { name: '新妇入门', sub: '立足后宅', to: 20, intro: '库钥、礼数与旧人——先在这座深院里站稳脚跟。' },
    { name: '妻妾子嗣', sub: '内宅成局', to: 35, intro: '儿女降生，嫡庶长幼之序，从第一声啼哭开始。' },
    { name: '儿女婚宦', sub: '为人作嫁', to: 50, intro: '当年被安排的人，如今要去安排别人的一生。' },
    { name: '家门风雨', sub: '主母当国', to: 65, intro: '前半生种下的因，此时一一结果。' },
    { name: '未亡传家', sub: '择人而托', to: 100, intro: '放权、分家、择定下一位主母，为一生落款。' }
  ];
  function stageOf(age) { return age < 20 ? 1 : age < 35 ? 2 : age < 50 ? 3 : age < 65 ? 4 : 5; }

  var ASP = [
    { id: 'zhangjia', name: '掌家', motto: '中馈在手，令行后宅', desc: '目标偏重威望、库钥与家资。' },
    { id: 'huzi', name: '护子', motto: '儿女平安，母子同心', desc: '目标偏重子女亲情与安好。' },
    { id: 'xingmen', name: '兴门', motto: '门第日隆，冠盖相望', desc: '目标偏重世家往来与婚宦。' },
    { id: 'qiuqing', name: '求情', motto: '人间有情，不负相守', desc: '目标偏重郎君之宠与人心。' },
    { id: 'zishou', name: '自守', motto: '身在深院，心有一隅', desc: '目标偏重私库、贤名与自持。' }
  ];
  function aspOf(id) { for (var i = 0; i < ASP.length; i++) if (ASP[i].id === id) return ASP[i]; return null; }

  var POL = [
    { id: 'zhengdun', name: '整顿中馈', desc: '威望+6；诸妾怨气+3', fx: function (G) { G.me.wei = clamp(G.me.wei + 6); people(G).forEach(function (p) { if (p.rank >= 2) p.yuan = clamp(p.yuan + 3); }); } },
    { id: 'qiuzi', name: '求子固位', desc: '郎君之宠+6', fx: function (G) { G.me.chong = clamp(G.me.chong + 6); } },
    { id: 'yuyu', name: '抚育儿女', desc: '亲养子女四艺各+3、亲情+3', fx: function (G) { lordKids(G).forEach(function (k) { if (k.raise === 'me' && k.age < 18) { ['jing', 'tan', 'shu', 'yi'].forEach(function (x) { k[x] = clamp((k[x] || 0) + 3); }); k.bond = clamp((k.bond || 0) + 3); } }); } },
    { id: 'anfu', name: '安抚诸院', desc: '私库-100；诸人怨气-10', fx: function (G) { G.me.zi = Math.max(0, G.me.zi - 100); people(G).forEach(function (p) { p.yuan = clamp(p.yuan - 10); }); } },
    { id: 'renqing', name: '经营人情', desc: '私库-120；诸家往来+6', fx: function (G) { G.me.zi = Math.max(0, G.me.zi - 120); Object.keys(G.clans || {}).forEach(function (c) { G.clans[c].rel = clamp(G.clans[c].rel + 6); }); } },
    { id: 'shitu', name: '扶持仕途', desc: '私库-120；贤名+3、威望+2', fx: function (G) { G.me.zi = Math.max(0, G.me.zi - 120); G.me.xian = clamp(G.me.xian + 3); G.me.wei = clamp(G.me.wei + 2); } },
    { id: 'jingyang', name: '守成静养', desc: '贤名+2、阿家之意+3', fx: function (G) { G.me.xian = clamp(G.me.xian + 2); G.me.jia = clamp(G.me.jia + 3); } }
  ];

  function lordKids(G) { return (G.kids || []).filter(function (k) { return k.alive !== false && k.father == null; }); }
  function grandKids(G) { return (G.kids || []).filter(function (k) { return k.alive !== false && k.father != null; }); }
  function people(G) { return (G.people || []).filter(function (p) { return p.status !== 'gone'; }); }
  function noYuan(G) { return !people(G).some(function (p) { return p.status === 'yuan' || p.yuan >= 85; }); }
  function relAvg(G) { var c = G.clans || {}; return avg(Object.keys(c).map(function (k) { return c[k].rel || 0; })); }
  function bondAvg(G) { return avg(lordKids(G).map(function (k) { return k.bond || 0; })); }
  function heirs(G) { return lordKids(G).filter(function (k) { return k.sex === '男' && k.wife && !k.away; }); }

  var COMMON = {
    1: [['阿家之意不低于五十', function (G) { return G.me.jia >= 50; }], ['威望不低于五十', function (G) { return G.me.wei >= 50; }], ['库房钥匙始终在手', function (G) { return !(G.flags || {}).lostKey; }]],
    2: [['膝下有所出', function (G) { return lordKids(G).length >= 1; }], ['膝下有子', function (G) { return lordKids(G).some(function (k) { return k.sex === '男'; }); }], ['后宅无人积怨成「怨」', noYuan]],
    3: [['适龄儿女皆有婚配', function (G) { var ks = lordKids(G).filter(function (k) { return k.age >= 18; }); return ks.length > 0 && ks.every(function (k) { return !!k.spouse; }); }], ['有子已定前程', function (G) { return lordKids(G).some(function (k) { return !!k.career; }); }], ['贤名不低于六十', function (G) { return G.me.xian >= 60; }]],
    4: [['私库不少于三百缗', function (G) { return G.me.zi >= 300; }], ['已有孙辈', function (G) { return grandKids(G).length >= 1; }], ['世家往来平均不低于四十五', function (G) { return relAvg(G) >= 45; }]],
    5: [['有已娶之子可承中馈', function (G) { return heirs(G).length > 0; }], ['后宅无人积怨成「怨」', noYuan], ['儿女亲情平均不低于五十', function (G) { return lordKids(G).length > 0 && bondAvg(G) >= 50; }]]
  };
  var ASP_GOALS = {
    zhangjia: [['威望≥六十', function (G) { return G.me.wei >= 60; }], ['威望≥六十五', function (G) { return G.me.wei >= 65; }], ['私库≥六百缗', function (G) { return G.me.zi >= 600; }], ['威望≥七十五', function (G) { return G.me.wei >= 75; }], ['库钥始终在手', function (G) { return !(G.flags || {}).lostKey; }]],
    huzi: [['阿家之意≥五十五', function (G) { return G.me.jia >= 55; }], ['亲养儿女亲情≥六十', function (G) { var ks = lordKids(G).filter(function (k) { return k.raise === 'me'; }); return ks.length > 0 && avg(ks.map(function (k) { return k.bond || 0; })) >= 60; }], ['无一子女亲情低于三十五', function (G) { var ks = lordKids(G); return ks.length > 0 && ks.every(function (k) { return (k.bond || 0) >= 35; }); }], ['儿女亲情平均≥六十', function (G) { return lordKids(G).length > 0 && bondAvg(G) >= 60; }], ['膝下至少两名子女安在', function (G) { return lordKids(G).length >= 2; }]],
    xingmen: [['三家世家往来≥五十五', function (G) { var c = G.clans || {}; return Object.keys(c).filter(function (k) { return c[k].rel >= 55; }).length >= 3; }], ['贤名≥六十', function (G) { return G.me.xian >= 60; }], ['两名以上子女与世家结亲', function (G) { return lordKids(G).filter(function (k) { return k.spouse && /氏）/.test(k.spouse); }).length >= 2; }], ['世家往来平均≥五十', function (G) { return relAvg(G) >= 50; }], ['世家往来平均≥五十五', function (G) { return relAvg(G) >= 55; }]],
    qiuqing: [['郎君之宠≥五十', function (G) { return G.me.chong >= 50; }], ['郎君之宠≥五十五', function (G) { return G.me.chong >= 55; }], ['有儿女婚姻相得', function (G) { return lordKids(G).some(function (k) { return k.marr === '相得'; }); }], ['后宅无人怨气过六十', function (G) { return !people(G).some(function (p) { return p.yuan > 60; }); }], ['儿女亲情平均≥六十', function (G) { return lordKids(G).length > 0 && bondAvg(G) >= 60; }]],
    zishou: [['私库≥四百缗', function (G) { return G.me.zi >= 400; }], ['贤名≥五十五', function (G) { return G.me.xian >= 55; }], ['私库≥六百缗', function (G) { return G.me.zi >= 600; }], ['贤名≥六十五', function (G) { return G.me.xian >= 65; }], ['私库≥八百缗', function (G) { return G.me.zi >= 800; }]]
  };
  function goals(G, L, st) {
    var out = (COMMON[st] || []).slice();
    var a = ASP_GOALS[L.asp];
    if (a && a[st - 1]) out.push(['【' + aspOf(L.asp).name + '】' + a[st - 1][0], a[st - 1][1]]);
    return out.map(function (g) { var ok = false; try { ok = !!g[1](G); } catch (e) {} return { text: g[0], ok: ok }; });
  }

  var ENDINGS = {
    fenlie: ['门庭分裂', '她护住了每一个孩子，却没能让他们护住彼此。', '析产之家', '私库减半'],
    lixin: ['母子离心', '她为儿女筹谋了一生，儿女却只记得她的筹谋。', '疏冷之门', '威望+5，子女亲情-10'],
    guangai: ['冠盖满门', '一桩桩婚事、一封封书信，她把整个建康织进了家门的经纬。', '冠冕之家', '世家往来+8'],
    weizhong: ['威重内外', '府中上下敬她如山，却少有人敢在她面前落泪。', '严门', '威望+12，诸院怨气+8'],
    jiguan: ['机关算尽', '家门兴盛如她所愿；旧怨也如她所种，一一传了下去。', '旧怨之门', '威望+8，诸院怨气+10'],
    heli: ['和离归家', '她终于走出了那道门。本家的旧院里，海棠还是她出嫁那年的样子。', '归宗之门', '威望+4、本家往来+10'],
    lingli: ['另立门户', '她带走的不只是嫁妆，还有亲手经营起来的田庄铺面。从此她的名字，只属于她自己。', '自立之门', '私库+200'],
    bailuo: ['夫家败落', '债台高筑，门楣蒙尘。她撑到了最后，却撑不住一个家的下坠。', '寒素之门', '私库减半、威望-6'],
    zhongxing: ['家族中兴', '她嫁进来时，这个家只剩一块旧匾；她走时，匾下车马盈门。', '中兴之门', '威望+10、私库+150'],
    jiakong: ['被妾室架空', '名分上她是女君，可府里人人都知道，真正说了算的另有其人。', '旁落之门', '威望-8'],
    yazhi: ['被婆母压制', '库钥在北堂，规矩在北堂，连她的儿女也唤北堂作“当家的”。', '北堂之门', '阿家之意+10、威望-5'],
    shishi: ['子嗣夭折，失势深院', '那几个小小的坟茔，带走了她在这座宅子里的底气。', '寂寥之门', '贤名+4'],
    yishuang: ['一生一世一双人', '满城高门三妻四妾，唯她这一房，自始至终只有两个人。', '一心之门', '郎君之宠+12、贤名+4'],
    qinse: ['琴瑟旧盟', '礼法许他三妻四妾，她却守住了一个人的心。', '情笃之家', '郎君之宠+12'],
    dushou: ['独守中馈', '郎君去后，她一人撑起门户，族中再无人敢称这一房“孤儿寡母”。', '坚贞之门', '阿家之意+10、威望+5'],
    zhushu: ['闺门著述', '深院锁住了她的身，却没锁住她的笔。', '书香之门', '贤名+8'],
    ciming: ['慈名传世', '凡在她屋檐下避过雨的人，都在她灵前跪了很久。', '仁厚之门', '贤名+8，诸院怨气-10'],
    ersun: ['儿孙满堂', '晚年膝下，曾孙绕着廊柱追逐。她这一生最吵闹的声音，成了最好的声音。', '多福之门', '子女亲情+10'],
    qingxing: ['清醒一世', '她没有争到最多的东西，却始终知道自己要的是什么。', '自守之门', '私库+100'],
    shenyuan: ['深院持衡', '没有惊天动地，也没有门户倾覆。她让一座深院平平稳稳地走过了几十年。', '中和之家', '各项起点+3']
  };
  function tier(v, a, b, c) { return v >= 70 ? a : v >= 45 ? b : c; }

  function carScore(G) { var c = G.lord && G.lord.car; if (!c) return 40; return clamp((c.best || c.rank) / 8 * 100); }
  function carVerdict(G) {
    var c = G.lord && G.lord.car, f = G.flags || {};
    if (!c) return '郎君宦海浮沉，无甚可记。';
    if (f.lordWar) return '郎君战死沙场，马革裹尸而还。';
    if (f.chaojia) return '郎君贪腐败露，抄家流放，门楣蒙尘。';
    if (c.out > 0) return '郎君因罪免官，终老林下。';
    if (c.path === 'wu' && c.best >= 6) return '郎君北伐有功，名列良将。';
    if (f.carSusp && c.path === 'wu') return '郎君因军权见忌，壮志未酬。';
    if (f.dangFall) return '郎君卷入党争，一朝失势。';
    var kin = G.clans && G.clans[G.natal] ? G.clans[G.natal].rel : 0;
    if (kin >= 75 && c.best >= 5) return '借姻亲之力，郎君位列外戚显贵。';
    if (c.path === 'wen' && c.best >= 7) return '郎君入台阁，为清贵重臣。';
    if (c.path === 'di' && c.best >= 5) return '郎君外放名臣，治理一州。';
    if (c.men >= 80 && c.best >= 7) return '郎君执门阀之牛耳。';
    if (G.lord.alive === false) return '郎君早逝，是她守住了这个家。';
    return G.lord.age >= 60 ? '郎君告老归隐，诗酒自娱。' : '郎君宦海浮沉，不温不火。';
  }
  function verdict(G, L) {
    var ks = lordKids(G);
    var flags = G.flags || {};
    var jiaye = clamp(G.me.zi / 12 + G.me.wei * 0.4 + (flags.lostKey ? 0 : 10));
    var ernv = ks.length ? clamp(avg(ks.map(function (k) { return (k.bond || 0) * 0.6 + ({ '相得': 25, '相敬': 12, '怨偶': -10 }[k.marr] || 5) + (k.career ? 8 : 0); }))) : 15;
    var pp = people(G).map(function (p) { return 100 - (p.yuan || 0) - (p.status === 'yuan' ? 15 : 0); });
    ks.forEach(function (k) { if (k.wife) pp.push(100 - (k.wife.yuan || 20)); });
    var renxin = clamp(pp.length ? avg(pp) : 55);
    var menwang = clamp(relAvg(G) * 0.7 + ks.filter(function (k) { return !!k.career; }).length * 5);
    var ratio = L.all ? L.ok / L.all : 0;
    var ziwo = clamp(ratio * 55 + G.me.xian * 0.3 + (L.asp === 'zishou' ? 10 : 0));
    var total = ks.length + grandKids(G).length;
    var key = 'shenyuan';
    var E0 = G.estate || {}, live = people(G);
    var dead = (G.kids || []).filter(function (k) { return k.father == null && k.alive === false; }).length;
    var special = null;
    if (flags.heli) special = (E0.tian || 0) + (E0.pu || 0) >= 4 || G.me.zi >= 800 ? 'lingli' : 'heli';
    else if ((E0.debt || 0) >= 1500) special = 'bailuo';
    else if (flags.declined && !E0.debt && G.me.wei >= 60 && G.me.zi >= 600) special = 'zhongxing';
    else if (G.me.wei < 30 && live.some(function (p) { return p.rank >= 2 && p.chong >= G.me.chong + 25; })) special = 'jiakong';
    else if (G.jia && G.jia.alive !== false && flags.lostKey && G.me.jia < 30) special = 'yazhi';
    else if (dead >= 2 && !ks.length) special = 'shishi';
    if (ks.length >= 2 && ks.filter(function (k) { return (k.bond || 0) < 25; }).length >= 2 && heirs(G).length >= 2) key = 'fenlie';
    else if (ks.length && avg(ks.map(function (k) { return k.bond || 0; })) < 30) key = 'lixin';
    else if (menwang >= 70) key = 'guangai';
    else if (jiaye >= 68 && renxin < 50) key = 'weizhong';
    else if (menwang >= 56 && renxin < 42) key = 'jiguan';
    else if (flags.yishuang) key = 'yishuang';
    else if (G.me.chong >= 70 && G.lord && G.lord.alive !== false) key = 'qinse';
    else if (G.lord && G.lord.alive === false && jiaye >= 60) key = 'dushou';
    else if (ziwo >= 75) key = 'zhushu';
    else if (renxin >= 70) key = 'ciming';
    else if (total >= 8 && ernv >= 55) key = 'ersun';
    else if (L.asp === 'zishou' && ziwo >= 50) key = 'qingxing';
    if (special) key = special;
    var E = ENDINGS[key];
    return {
      key: key, title: E[0], epitaph: E[1], legacy: E[2], legacyDesc: E[3], age: G.me.age,
      dims: [
        ['家业', jiaye, tier(jiaye, '仓廪丰实，门户无虞。', '家资不薄，守成有余。', '家计渐窘，晚景萧条。')],
        ['儿女', ernv, tier(ernv, '儿女成才，婚宦俱佳。', '儿女各有前程，也各有遗憾。', '儿女与她之间，始终隔着一层。')],
        ['人心', renxin, tier(renxin, '后宅诸人念她的好。', '府中敬她多于爱她。', '她身后，许多人松了一口气。')],
        ['门望', menwang, tier(menwang, '以婚姻织就人情之网。', '与诸家往来如常。', '门庭冷落，世家渐少往来。')],
        ['仕途', carScore(G), carVerdict(G)],
        ['自我', ziwo, tier(ziwo, '她始终记得自己是谁。', '她偶尔也为自己活过。', '她为所有人活过，唯独未曾问过自己。')]
      ]
    };
  }

  function applyLegacy(G, key) {
    var me = G.me;
    var ps = people(G);
    switch (key) {
      case 'fenlie': me.zi = Math.round(me.zi / 2); break;
      case 'lixin': me.wei = clamp(me.wei + 5); lordKids(G).forEach(function (k) { k.bond = clamp((k.bond || 0) - 10); }); break;
      case 'guangai': Object.keys(G.clans || {}).forEach(function (c) { G.clans[c].rel = clamp(G.clans[c].rel + 8); }); break;
      case 'weizhong': me.wei = clamp(me.wei + 12); ps.forEach(function (p) { p.yuan = clamp(p.yuan + 8); }); break;
      case 'jiguan': me.wei = clamp(me.wei + 8); ps.forEach(function (p) { p.yuan = clamp(p.yuan + 10); }); break;
      case 'qinse': me.chong = clamp(me.chong + 12); break;
      case 'heli': me.wei = clamp(me.wei + 4); if (G.clans && G.clans[G.natal]) G.clans[G.natal].rel = clamp(G.clans[G.natal].rel + 10); break;
      case 'lingli': me.zi += 200; break;
      case 'bailuo': me.zi = Math.round(me.zi / 2); me.wei = clamp(me.wei - 6); break;
      case 'zhongxing': me.wei = clamp(me.wei + 10); me.zi += 150; break;
      case 'jiakong': me.wei = clamp(me.wei - 8); break;
      case 'yazhi': me.jia = clamp(me.jia + 10); me.wei = clamp(me.wei - 5); break;
      case 'shishi': me.xian = clamp(me.xian + 4); break;
      case 'yishuang': me.chong = clamp(me.chong + 12); me.xian = clamp(me.xian + 4); break;
      case 'dushou': me.jia = clamp(me.jia + 10); me.wei = clamp(me.wei + 5); break;
      case 'zhushu': case 'ciming': me.xian = clamp(me.xian + 8); if (key === 'ciming') ps.forEach(function (p) { p.yuan = clamp(p.yuan - 10); }); break;
      case 'ersun': lordKids(G).forEach(function (k) { k.bond = clamp((k.bond || 0) + 10); }); break;
      case 'qingxing': me.zi += 100; break;
      default: ['wei', 'xian', 'chong', 'jia'].forEach(function (x) { me[x] = clamp(me[x] + 3); });
    }
  }

  function fresh(G, lineage) {
    return { sig: sigOf(G), gen: G.gen || 1, turn: G.turn || 1, year: G.year, stage: stageOf(G.me.age), asp: null, policy: 'zhengdun', honor: 0, ok: 0, all: 0, lineage: lineage || [], ending: null, pendingLegacy: null };
  }

  function sigOf(G) { var c = (G.chron || [])[(G.chron || []).length - 1]; return c ? String(c.t || '') + String(c.x || '').slice(0, 24) : ''; }

  // Reconcile wuyi_life_v1 with the page save; returns {G, L} or null.
  function sync() {
    var G = load(KEY);
    if (!G || !G.me) return null;
    var L = load(LKEY);
    if (!L) L = fresh(G, []);
    else if ((G.turn || 1) < (L.turn || 1) || ((G.gen || 1) === 1 && L.sig && L.sig !== sigOf(G))) L = fresh(G, []); // a new game was started
    else if ((G.gen || 1) !== L.gen) {
      var leg = L.ending && L.ending.key;
      L = fresh(G, L.lineage);
      if (leg) {
        applyLegacy(G, leg);
        G.flags = G.flags || {};
        store(KEY, G);
        L.inherited = leg;
      }
    }
    L.turn = G.turn || 1;
    if (G.ended && !L.ending) {
      var st = goals(G, L, 5);
      L.ok += st.filter(function (r) { return r.ok; }).length;
      L.all += st.length;
      L.finalGoals = st;
      L.ending = verdict(G, L);
      var natal = G.natal && SUR[G.natal] ? SUR[G.natal] + '氏' : (G.meName || '女君');
      L.lineage.push({ gen: G.gen || 1, name: natal + (G.me.xiao ? '（小字' + G.me.xiao + '）' : ''), ending: L.ending.title, epitaph: L.ending.epitaph, age: G.me.age });
    }
    store(LKEY, L);
    return { G: G, L: L };
  }

  function yearLabel(y) { try { if (typeof window.yearStr === 'function') return window.yearStr(y); } catch (e) {} return '第' + y + '年'; }

  // ───────── UI ─────────
  var host = document.getElementById('stage') || document.body;
  var overlayOpen = false;

  function overlay(html) {
    close();
    overlayOpen = true;
    var o = document.createElement('div');
    o.id = 'wyLife';
    o.setAttribute('role', 'dialog');
    o.setAttribute('aria-modal', 'true');
    o.style.cssText = 'position:absolute;inset:0;z-index:90;display:flex;align-items:center;justify-content:center;background:rgba(31,27,22,0.66);backdrop-filter:blur(2px)';
    o.innerHTML = html;
    host.appendChild(o);
    return o;
  }
  function close() { var o = document.getElementById('wyLife'); if (o) o.remove(); overlayOpen = false; }
  var CARD = 'style="background:#f6efdf;border:1px solid rgba(168,132,63,0.5);border-radius:4px;box-shadow:0 24px 60px rgba(0,0,0,0.45);max-height:660px;overflow:auto"';

  function aspireModal(G, L) {
    var again = (G.gen || 1) > 1;
    var o = overlay('<div ' + CARD + ' class="w-[980px] p-8 font-song text-ink">' +
      '<p class="text-[12px] tracking-[0.4em] text-ink-400">' + (again ? '第' + G.gen + '卷 · 新女君' : '入府之初') + '</p>' +
      '<h2 class="mt-1 font-kai text-[32px]">' + (again ? '上一代的路走完了，你想把这一生过成什么样子？' : '出嫁前夜，你对自己许下什么') + '</h2>' +
      (L.inherited ? '<p class="mt-2 text-[13px] text-zhu">承袭家风「' + esc(ENDINGS[L.inherited][2]) + '」：' + esc(ENDINGS[L.inherited][3]) + '，已生效。</p>' : '') +
      '<p class="mt-2 text-[13px] text-ink-600">志向决定人生五幕中每一幕的额外目标，也影响一生落款。没有唯一正确的贤妻之路。</p>' +
      '<div class="mt-6 grid grid-cols-5 gap-3">' + ASP.map(function (a) {
        return '<button data-asp="' + a.id + '" class="flex h-[210px] flex-col rounded-[4px] border border-ink/20 bg-paper p-4 text-left hover:border-zhu">' +
          '<span class="grid h-10 w-10 place-items-center rounded-[2px] bg-zhu font-kai text-[16px] text-paper-light">' + a.name + '</span>' +
          '<span class="mt-3 font-kai text-[18px] leading-snug">' + a.motto + '</span>' +
          '<span class="mt-auto text-[12px] text-ink-600">' + a.desc + '</span></button>';
      }).join('') + '</div></div>');
    o.querySelectorAll('[data-asp]').forEach(function (b) {
      b.addEventListener('click', function () {
        var L2 = load(LKEY) || L;
        L2.asp = b.getAttribute('data-asp');
        store(LKEY, L2);
        close();
        renderPill();
        tick();
      });
    });
  }

  function councilModal(G, L) {
    var newStage = stageOf(G.me.age);
    var stageRes = null;
    if (newStage > L.stage) stageRes = goals(G, L, L.stage);
    var stageHtml = '';
    if (stageRes) {
      var ok = stageRes.filter(function (r) { return r.ok; }).length;
      stageHtml = '<div class="mb-5 rounded-[4px] bg-ink p-5 text-paper-light">' +
        '<p class="text-[12px] tracking-[0.4em] text-jin">第' + L.stage + '幕落定</p>' +
        '<p class="mt-1 font-kai text-[28px]">' + STAGES[L.stage].name + ' · 达成 ' + ok + '/' + stageRes.length + '</p>' +
        '<ul class="mt-2 grid grid-cols-2 gap-x-6 gap-y-1 text-[13px]">' + stageRes.map(function (r) { return '<li style="' + (r.ok ? '' : 'opacity:.5;text-decoration:line-through') + '">' + (r.ok ? '✓ ' : '✗ ') + esc(r.text) + '</li>'; }).join('') + '</ul>' +
        '<p class="mt-3 text-[13px] text-paper-dark">下一幕 · <b class="font-kai text-[16px] text-jin">' + STAGES[newStage].name + '</b> · ' + STAGES[newStage].intro + '</p></div>';
    }
    var o = overlay('<div ' + CARD + ' class="w-[860px] p-7 font-song text-ink">' + stageHtml +
      '<p class="text-[12px] tracking-[0.4em] text-ink-400">岁终家议</p>' +
      '<h2 class="mt-1 font-kai text-[30px]">' + esc(yearLabel(G.year)) + ' · 议定来年方针</h2>' +
      '<p class="mt-1 text-[13px] text-ink-600">女君' + G.me.age + '岁 · 私库' + G.me.zi + '缗 · 去岁方针「' + (POL.filter(function (p) { return p.id === L.policy; })[0] || POL[0]).name + '」。所选方针立即生效。</p>' +
      '<div class="mt-4 grid grid-cols-2 gap-2">' + POL.map(function (p) {
        return '<button data-pol="' + p.id + '" class="rounded-[3px] border ' + (p.id === L.policy ? 'border-ink' : 'border-ink/20') + ' bg-paper px-4 py-3 text-left hover:border-zhu">' +
          '<span class="block font-kai text-[18px]">' + p.name + '</span><span class="text-[12px] text-ink-600">' + p.desc + '</span></button>';
      }).join('') + '</div></div>');
    o.querySelectorAll('[data-pol]').forEach(function (b) {
      b.addEventListener('click', function () {
        var id = b.getAttribute('data-pol');
        var G2 = load(KEY);
        var L2 = load(LKEY) || L;
        var p = POL.filter(function (x) { return x.id === id; })[0];
        if (G2 && p) { p.fx(G2); store(KEY, G2); }
        if (stageRes) {
          var ok = stageRes.filter(function (r) { return r.ok; }).length;
          L2.ok += ok; L2.all += stageRes.length; L2.honor += ok;
          L2.stage = newStage;
        }
        L2.policy = id;
        L2.year = G.year;
        store(LKEY, L2);
        close();
        location.reload();
      });
    });
  }

  function endingModal(G, L) {
    var e = L.ending;
    var hs = heirs(G);
    var onChron = page === 'chronicle.html' && typeof window.passOn === 'function';
    var o = overlay('<div ' + CARD + ' class="grid w-[1080px] grid-cols-[1fr_380px] font-song text-ink">' +
      '<section class="bg-ink p-9 text-paper-light">' +
      '<p class="text-[12px] tracking-[0.5em] text-jin">一生落款 · 第' + (G.gen || 1) + '代主母 · 享年' + e.age + '</p>' +
      '<h2 class="mt-4 font-kai text-[64px] leading-none">' + esc(e.title) + '</h2>' +
      '<p class="mt-5 font-kai text-[18px] leading-[1.9] text-paper-dark">' + esc(e.epitaph) + '</p>' +
      '<div class="mt-6 grid grid-cols-6 gap-3">' + e.dims.map(function (d) {
        return '<div><div class="flex items-baseline justify-between"><span class="font-kai text-[16px]">' + d[0] + '</span><span class="font-kai text-[20px] text-jin">' + d[1] + '</span></div>' +
          '<div class="mt-1 h-1 rounded-full" style="background:rgba(246,239,223,.15)"><div class="h-full rounded-full bg-jin" style="width:' + d[1] + '%"></div></div>' +
          '<p class="mt-2 text-[12px] text-paper-dark/80">' + d[2] + '</p></div>';
      }).join('') + '</div>' +
      '<p class="mt-6 text-[12px] text-paper-dark/80">一生目标达成 ' + L.ok + '/' + L.all + ' · 家声 ' + L.honor + '</p></section>' +
      '<aside class="flex flex-col p-7">' +
      '<h3 class="font-kai text-[24px]">传中馈</h3>' +
      '<p class="mt-1 text-[13px] text-ink-600">家风「<b class="text-zhu">' + esc(e.legacy) + '</b>」将传给下一代：' + esc(e.legacyDesc) + '。</p>' +
      (onChron ? '<div class="mt-4 space-y-2">' + hs.map(function (k) {
        return '<button data-heir="' + esc(k.id) + '" class="w-full rounded-[3px] border border-ink/20 bg-paper p-3 text-left hover:border-zhu"><span class="block font-kai text-[17px]">' + esc(k.wife.name) + ' <span class="text-[12px] text-ink-600">' + esc(k.name) + '之妻</span></span><span class="text-[12px] text-ink-600">' + esc(k.career || '布衣') + ' · ' + k.age + '岁</span></button>';
      }).join('') +
      '<button data-heir="__clan" class="w-full rounded-[3px] border border-dashed border-ink/30 p-3 text-left hover:border-zhu"><span class="block font-kai text-[17px]">自宗族择旁支承家</span><span class="text-[12px] text-ink-600">' + (hs.length ? '舍诸子而另立，族中颇有议论' : '膝下无可承家之子，唯此一途') + '</span></button></div>'
        : '<a href="chronicle.html" class="mt-4 block rounded-[3px] bg-zhu px-4 py-3 text-center text-[14px] text-paper-light">往家族纪事 · 择人传家</a>') +
      '<a href="home.html" class="mt-auto block rounded-[3px] border border-ink/25 px-4 py-2 text-center text-[13px]">另开一世</a></aside></div>');
    o.querySelectorAll('[data-heir]').forEach(function (b) {
      b.addEventListener('click', function () { passTo(b.getAttribute('data-heir')); });
    });
  }

  // Hand over through the page's own passOn(), steering its heir choice.
  function passTo(id) {
    try {
      /* global S, saveGame, passOn */
      if (typeof S === 'undefined' || typeof passOn !== 'function') return;
      S.flags = S.flags || {};
      if (id === '__clan') {
        var cs = Object.keys(S.clans || {}).filter(function (c) { return c !== S.house && SUR[c]; });
        var wc = cs[Math.floor(Math.random() * cs.length)] || 'gu';
        var aid = 'adopt' + (S.turn || 0);
        S.kids.push({ id: aid, name: '嗣子', title: '嗣子', sex: '男', di: true, alive: true, away: false, father: null, mother: 'me', raise: 'me', age: 24, ming: ['恢', '邈', '琰', '珣', '靖之'][Math.floor(Math.random() * 5)], career: '布衣', jing: 30, tan: 30, shu: 30, yi: 30, bond: 40, life: [], wife: { name: SUR[wc] + '氏', clan: wc, age: 19, yuan: 20 } });
        S.flags.heir = aid;
        S.me.jia = Math.max(0, (S.me.jia || 50) - 6);
      } else {
        S.flags.heir = id;
      }
      passOn();
      setTimeout(function () { location.reload(); }, 1200);
    } catch (err) {
      console.error('[wuyi-life] passTo failed', err);
    }
  }

  function wyPillRow(host) {
    var row = document.getElementById('wyPillRow');
    if (!row) { row = document.createElement('div'); row.id = 'wyPillRow'; row.style.cssText = 'position:absolute;left:10px;bottom:10px;z-index:81;display:flex;gap:8px;align-items:flex-end'; host.appendChild(row); }
    return row;
  }
  // Small always-available stage tracker.
  var WY_DEBUG = /[?&#]debug=1/.test(location.href) || (function () { try { return localStorage.getItem('wuyiDebug') === '1'; } catch (e) { return false; } })();
  var NUMRE = /[≥≤]|不低于|不少于|过[一二三四五六七八九]十/;
  var pillKey = '';
  function renderPill() {
    var r = sync();
    if (!r || page === 'home.html' || page === '') return;
    var G = r.G, L = r.L, st = stageOf(G.me.age);
    var gs = goals(G, L, st);
    var ok = gs.filter(function (g) { return g.ok; }).length;
    var a = aspOf(L.asp);
    var key = [st, ok, gs.length, L.asp, L.policy, L.honor].join('|');
    if (key === pillKey && document.getElementById('wyPill')) return;
    pillKey = key;
    var old = document.getElementById('wyPill');
    if (old) old.remove();
    var w = document.createElement('div');
    w.id = 'wyPill';
    w.style.cssText = 'position:relative;order:1;font-family:inherit';
    w.innerHTML = '<button aria-expanded="false" class="flex items-center gap-2 rounded-full bg-ink/90 px-3 py-1 text-[12px] text-paper-light shadow" style="backdrop-filter:blur(2px)">' +
      '<span class="font-kai text-jin">第' + st + '幕</span>' + STAGES[st].name + '</button>' +
      '<div class="mt-2 hidden w-[300px] rounded-[4px] border border-ink/20 bg-paper-light p-4 text-[12px] text-ink shadow-xl" style="position:absolute;bottom:32px;left:0">' +
      '<p class="font-kai text-[18px]">' + STAGES[st].name + ' · ' + STAGES[st].sub + '</p>' +
      '<p class="mt-1 text-ink-600">' + STAGES[st].intro + '</p>' +
      '<p class="mt-2">志在「<b class="text-zhu">' + (a ? a.name : '未立') + '</b>」· 方针「' + (POL.filter(function (p) { return p.id === L.policy; })[0] || POL[0]).name + '」· 家声 ' + L.honor + '</p>' +
      '<ul class="mt-2 space-y-1">' + (WY_DEBUG ? gs : gs.filter(function (g) { return !NUMRE.test(g.text); })).map(function (g) { return '<li style="color:' + (g.ok ? '#3f5a56' : '#7a6f5e') + '">' + (g.ok ? '✓ ' : '○ ') + esc(g.text) + '</li>'; }).join('') + '</ul>' + (!WY_DEBUG && gs.some(function (g) { return NUMRE.test(g.text); }) ? '<p class="mt-1 text-ink-400">另有威望、贤名、私库等家声积累，日久自见分晓。</p>' : '') +
      '<p class="mt-2 text-ink-400">本幕于 ' + STAGES[st].to + ' 岁结算；每岁终议定方针。</p></div>';
    wyPillRow(host).appendChild(w);
    var btn = w.querySelector('button'), panel = w.querySelector('div');
    btn.addEventListener('click', function (e) {
      e.stopPropagation();
      var open = panel.classList.contains('hidden');
      panel.classList.toggle('hidden', !open);
      btn.setAttribute('aria-expanded', open ? 'true' : 'false');
    });
  }

  function tick() {
    if (overlayOpen) return;
    var r = sync();
    if (!r) return;
    var G = r.G, L = r.L;
    if (L.ending) {
      if (!QUIET) endingModal(G, L);
      return;
    }
    if (QUIET) return;
    if (!L.asp) { aspireModal(G, L); return; }
    if (G.year > L.year) { councilModal(G, L); return; }
  }

  function boot() {
    renderPill();
    tick();
    // schedule.html advances time in place; keep checking while it is open.
    setInterval(function () { if (!overlayOpen) { renderPill(); tick(); } }, 2000);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else setTimeout(boot, 0);
})();
