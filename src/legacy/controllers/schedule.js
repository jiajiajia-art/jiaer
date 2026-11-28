const S = loadSave();
skState(S);

/* ===== 家族人生逻辑（日程页与纪事页一致） ===== */
const ORD = ['长', '次', '三', '四', '五', '六', '七', '八', '九', '十'];
const BOY_N = ['阿麟', '阿昙', '阿练', '阿螭', '阿戎', '阿宁', '阿兴', '阿灵', '阿度', '阿秀', '阿元', '阿胡', '阿玄', '阿迈', '阿遏', '阿末', '阿镇', '阿蒙'];
const GIRL_N = ['阿蓁', '阿韶', '阿令', '阿媛', '阿蕙', '阿姜', '阿英', '阿容', '阿妙', '阿瑶', '阿薇', '阿纨', '阿蕴', '阿嫣'];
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
function hasAsk(kidId, kind) { return S.asks.some(function (a) { return a.kid === kidId && (!kind || a.kind === kind); }); }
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

function alive(id) { const p = P(S, id); return p && p.status !== 'gone'; }
function homeKids() { return S.kids.filter(function (k) { return k.alive !== false && !k.away; }); }
function teachable() { return homeKids().filter(function (k) { return k.age >= 3 && k.age < 18; }); }
function concs() { return S.people.filter(function (p) { return p.status !== 'gone' && p.rank >= 1; }); }
function lordOn() { return S.lord.alive !== false; }
function strip(x) { return String(x).replace(/<[^>]+>/g, ''); }
function momName(id) {
  if (id === 'me') return meName(S);
  const p = P(S, id);
  if (p) return p.call;
  if (id && id.indexOf('in:') === 0) { const f = K(S, id.slice(3)); return f && f.wife ? f.wife.name : '新妇'; }
  return '—';
}

/* ===== 墨灵 AI 接口（启卷 · 踩点 · 宅事三页一致） ===== */
const AI_KEY = 'wuyi_ai_cfg_v1';
function aiCfg() {
  try { const c = JSON.parse(localStorage.getItem(AI_KEY) || 'null'); return c && typeof c === 'object' ? c : null; } catch (e) { return null; }
}
function aiReady(c) {
  c = c || aiCfg();
  return !!(c && c.on !== false && c.url && c.model);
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
function aiChat(messages, opt, cfg) {
  const c = cfg || aiCfg();
  opt = opt || {};
  if (!aiReady(c)) return Promise.reject(new Error('未配置 AI'));
  const sys = messages.filter(function (m) { return m.role === 'system'; }).map(function (m) { return m.content; }).join('\n');
  const rest = messages.filter(function (m) { return m.role !== 'system'; });
  const temp = isNaN(parseFloat(c.temp)) ? 0.8 : parseFloat(c.temp);
  const maxT = opt.max || parseInt(c.maxTokens, 10) || 400;
  const headers = { 'Content-Type': 'application/json' };
  let body;
  if (c.proto === 'anthropic') {
    headers['x-api-key'] = c.key || '';
    headers['anthropic-version'] = '2023-06-01';
    headers['anthropic-dangerous-direct-browser-access'] = 'true';
    body = { model: c.model, system: sys, messages: rest, max_tokens: maxT, temperature: Math.min(1, temp) };
  } else {
    if (c.key) headers.Authorization = 'Bearer ' + c.key;
    body = { model: c.model, messages: (sys ? [{ role: 'system', content: sys }] : []).concat(rest), temperature: temp, max_tokens: maxT, stream: false };
  }
  const sec = parseInt(c.timeout, 10) || 30;
  const ctl = typeof AbortController !== 'undefined' ? new AbortController() : null;
  const timer = setTimeout(function () { if (ctl) ctl.abort(); }, sec * 1000);
  return fetch(aiEndpoint(c), { method: 'POST', headers: headers, body: JSON.stringify(body), signal: ctl ? ctl.signal : undefined })
    .then(function (r) {
      clearTimeout(timer);
      return r.text().then(function (t) {
        if (!r.ok) throw new Error('HTTP ' + r.status + ' · ' + t.replace(/\s+/g, ' ').slice(0, 140));
        let j;
        try { j = JSON.parse(t); } catch (e) { throw new Error('返回的不是 JSON：' + t.slice(0, 80)); }
        let out = '';
        if (c.proto === 'anthropic') out = (j.content || []).map(function (x) { return x.text || ''; }).join('');
        else if (j.choices && j.choices[0]) out = (j.choices[0].message && j.choices[0].message.content) || j.choices[0].text || '';
        out = String(out || '').replace(/<think>[\s\S]*?<\/think>/g, '').trim();
        if (!out) throw new Error('返回内容为空' + (j.error ? '：' + (j.error.message || JSON.stringify(j.error)) : ''));
        return out;
      });
    }, function (e) {
      clearTimeout(timer);
      if (e && e.name === 'AbortError') throw new Error('请求超时（' + sec + ' 秒）');
      throw new Error('网络或跨域（CORS）错误：' + (e && e.message ? e.message : e));
    });
}

/* ===== AI 统一层：提示词拼装、结构化输出、往来记忆 =====
 * 原则：AI 只写言语与神态；数值由规则落地（mood 限幅 -3~3，再乘人物性情系数）。 */
const AI_OUT = '输出格式：只输出一个 JSON 对象，不要任何其他文字或代码块标记：{"reply":"你的回应，可用括号写一两处神态动作","mood":整数}。mood 取 -3 到 3，表示此番话后你对女君好感的变化。';
function parseAI(txt) {
  const raw = String(txt || '').replace(/<think>[\s\S]*?<\/think>/g, '').replace(/```(?:json)?/g, '').trim();
  const m = raw.match(/\{[\s\S]*\}/);
  if (m) {
    try {
      const o = JSON.parse(m[0]);
      const t = String(o.reply || o.text || o.say || '').trim();
      if (t) { let d = parseInt(o.mood, 10); if (isNaN(d)) d = 0; return { t: t.slice(0, 300), d: Math.max(-3, Math.min(3, d)), ok: true }; }
    } catch (e) { /* 落到旧格式 */ }
  }
  const p = parseMood(raw.replace(/\{[\s\S]*\}/, '').trim() || raw);
  return { t: p.t, d: p.d, ok: false };
}
/* 往来记忆：叙话要点（talkMem）+ 事件与夜事（aiMem），各人最近五条 */
if (!S.aiMem) S.aiMem = {};
function memPush(key, x) { if (!key) return; const m = S.aiMem[key] || []; m.push({ t: dateStr(S), x: strip(x).slice(0, 70) }); S.aiMem[key] = m.slice(-5); }
function memLine(key) {
  const a = (S.talkMem[key] || []).map(function (m) { return m.t + ' 叙话：' + m.x; });
  const b = (S.aiMem[key] || []).map(function (m) { return m.t + ' ' + m.x; });
  return a.concat(b).slice(-6).join('；');
}
const AI_CALL = { jia: function () { return '称女君为“新妇”或其小字“' + (S.me.xiao || '') + '”，自称“吾”'; }, lord: function () { return '称女君为“卿”，自称“我”'; }, conc: function (a) { return a.p && a.p.rank === 0 ? '称女君为“女君”，自称“婢子”' : '称女君为“女君”，自称“妾”'; }, kid: function () { return '称女君为“阿母”，自称“儿”'; }, staff: function (a) { return '称女君为“女君”，自称“' + (a.x && (a.x.id === 'ru' || a.x.id === 'mei') ? '老奴' : '奴婢') + '”'; }, npc: function () { return '称女君为“女君”'; } };
/* o: { a 扮演者（无则为旁白）, task 本次要写什么, at 地点（默认女君所在）, u 已用时辰 } */
function aiPrompt(o) {
  const a = o.a, at = o.at || S.walk.at, L = LOCS[at], u = o.u == null ? usedShi() : o.u;
  const house = CLAN_MIN[S.house][1] + CLAN_MIN[S.house][0] + '氏';
  const scene = strip(roomText(at).replace(/<br>/g, ' '));
  let t = '你在一款东晋门阀后宅的文字角色扮演游戏中写作。\n' +
    '时间：' + dateStr(S) + '，' + SEASON[S.month] + '，' + weather() + '，' + SHI[Math.min(11, u)] + '时。\n' +
    '地点：' + (L.out ? '建康' : house + '府中') + L.name + '。此刻情形：' + scene + '\n' +
    '女君（玩家）：' + meName(S) + '，小字' + (S.me.xiao || '') + '，出身' + CLAN_MIN[S.natal][1] + CLAN_MIN[S.natal][0] + '氏，嫁入' + house + '主中馈，年' + S.me.age + '，威望' + S.me.wei + '、贤名' + S.me.xian + '，今日身着' + OUTFITS[S.mud.wear].n + '。\n';
  if (a) {
    const mem = memLine(a.key);
    t += '你扮演：' + persona(a) + (a.w ? '此刻你正' + a.w.doing + '。' : '') + '\n称谓：' + (AI_CALL[a.kind] ? AI_CALL[a.kind](a) : '称女君为“女君”') + '。\n' + (mem ? '你与女君近来的往来：' + mem + '\n' : '');
  }
  t += '本次任务：' + o.task + '\n' +
    '规则：1.' + (a ? '只以该人物口吻说话' : '以旁白口吻叙述') + '，用带古意的白话，不超过90字，不用现代词汇，不替女君说话或做决定；2.人物有自己的心思与立场，可以试探、隐瞒、婉拒，须合乎身份与性情；3.不得编造生死、怀孕、升降位份、钱财增减等重大事实；4.内容含蓄，不写露骨情节。\n' + AI_OUT;
  return t;
}

/* ===== 大地图踩点 · 每旬十二时辰 ===== */
const SHI = ['卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥', '子', '丑', '寅'];
const PH = ['晨', '昼', '暮', '夜'];
const XUN_SHI = 12;
/* 一套舆图数据，按区域分卷：府中 · 建康城 · 会稽；地点、路径、时辰统一计算 */
const MAPS = {
  fu: { name: '府中', icon: 'mdi:home-city-outline', cap: '府邸', desc: '夫家本宅。北堂阿家、书斋郎君、诸院妾媵与家塾子弟皆在此，宅事多发于院落之间。出府门即入建康，首次出府阿家微有不悦。' },
  jk: { name: '建康', icon: 'mdi:castle', cap: '建康城 · 秦淮', desc: '东晋都城。北有台城宫阙，南临秦淮。乌衣巷侨姓高门相望，宗室王府、市肆寺渡俱全；凡事皆可为，命妇有望者可入内廷朝见太后。' },
  wu: { name: '吴郡', icon: 'mdi:waves', cap: '吴郡 · 姑苏', only: true, desc: '吴中旧族之乡，顾、陆世为姻亲。自新亭舟行四时辰可至，此地唯可投帖拜访世家。' },
  ye: { name: '产业', icon: 'mdi:sprout', cap: '田庄 · 铺面 · 桑园', desc: '女君名下与夫家的田庄、店铺、桑园、宅院。置办、陪嫁、继承所得皆会在此添上一处；亲往可巡视打理。' },
  kj: { name: '会稽', icon: 'mdi:image-filter-hdr', cap: '会稽 · 山阴道上', only: true, desc: '山阴道上，镜湖之滨，会稽虞氏所居。自新亭舟行五时辰可至，此地唯可投帖拜访世家。' }
};
const LOCS = {
  beitang: { name: '北堂', sub: '阿家所居', x: 35, y: 11, icon: 'mdi:temple-buddhist-outline', desc: '阿家所居。佛龛前一盏长明灯常年不灭，檀香与药香混在一处。' },
  shuige: { name: '水阁', sub: '临池 · 桃叶', x: 11, y: 24, icon: 'mdi:waves', desc: '临池而筑，四面竹帘，池中养着几尾赤鲤，常有人倚栏试曲。' },
  shuzhai: { name: '书斋', sub: '郎君清谈处', x: 58, y: 24, icon: 'mdi:bookshelf', desc: '郎君书斋。满架书卷与麈尾，案上常摊着未写完的笺。' },
  xiyuan: { name: '西院', sub: '宋氏所居', x: 11, y: 50, icon: 'mdi:home-variant-outline', desc: '宋氏所居。院中一株老石榴，廊下晾着针黹与旧衣。' },
  qinge: { name: '寝阁', sub: '女君卧房', x: 22, y: 37, icon: 'mdi:bed-king-outline', desc: '女君自己的卧房。妆台上一面铜镜、一匣本家带来的旧钗，帐后一张琴，是这座宅子里唯一只属于你的地方。' },
  langyuan: { name: '郎君寝院', sub: '前院 · 郎君居所', x: 81, y: 24, icon: 'mdi:home-account', desc: '郎君起居之所。檐下挂着鹤氅，案头一卷《老子》，侍童守在门口，女眷来时须先通传。' },
  yishi: { name: '议事厅', sub: '管事回话 · 家族议事', x: 84, y: 45, icon: 'mdi:table-account', desc: '前院议事厅。管事每旬在此回话、报账，族中有大事也在此会议，女君坐于屏风之后。' },
  zhengyuan: { name: '正寝', sub: '女君主院 · 前堂', x: 35, y: 40, icon: 'mdi:home-city-outline', desc: '女君主院。堂上设屏风坐榻，妾媵晨省皆拜于阶下。' },
  dongxiang: { name: '东厢', sub: '媵所居', x: 58, y: 50, icon: 'mdi:window-shutter', desc: '东厢。窗下一架织机，本家带来的箱笼尚未全开。' },
  zhongting: { name: '中庭', sub: '曲廊 · 紫藤', x: 35, y: 64, icon: 'mdi:flower-pollen-outline', desc: '诸院交汇处，曲廊、古井与一架紫藤，仆婢往来必经。' },
  bishe: { name: '婢舍', sub: '使女杂役', x: 11, y: 78, icon: 'mdi:broom', desc: '使女杂役所居，灶烟与皂角气味终日不散，最是消息灵通之处。' },
  kufang: { name: '库房', sub: '庖厨 · 中馈', x: 31, y: 89, icon: 'mdi:key-chain-variant', desc: '库房与庖厨相连，绢帛米粮、钱缗账簿尽在此处，钥匙即中馈之权。' },
  jiashu: { name: '家塾', sub: '子弟受学', x: 58, y: 77, icon: 'mdi:school-outline', desc: '家塾。塾师授《孝经》《论语》，廊下挂着子弟习字的纸。' },
  houyuan: { name: '后园', sub: '假山 · 秋千', x: 11, y: 8, icon: 'mdi:tree-outline', desc: '宅后的园子。一座太湖石假山，山后藏着一架秋千，池边几株老梅。' },
  citang: { name: '祠堂', sub: '列祖神主', x: 81, y: 8, icon: 'mdi:candelabra', desc: '家庙祠堂。神主牌位一层层排上去，香案上供着时鲜，平日锁着，只有祭祀与大事才开。' },
  majiu: { name: '马厩', sub: '牛车 · 马夫', x: 84, y: 82, icon: 'mdi:horse-variant', desc: '马厩与车房。几头健牛嚼着草料，郎君的青骢马单独拴在一边，马夫正在刷车。' },
  jiaomen: { name: '角门', sub: '后巷小门', x: 50, y: 93, icon: 'mdi:door-sliding', desc: '府后一道不起眼的小门，通着后巷。婢仆采买由此出入，门房是个耳背的老苍头。' },
  fumen: { name: '府门', sub: '乌头门', x: 68, y: 63, icon: 'mdi:gate', desc: '府门。乌头大门，门吏日夜看守；女眷出府，门吏须禀北堂。' },
  wuyixiang: { name: '乌衣巷', sub: '王谢朱门', x: 56, y: 46, map: 'jk', icon: 'mdi:road-variant', out: true, desc: '乌衣巷口。诸家朱门相望，牛车往来，清谈之声隔墙可闻。' },
  taoyedu: { name: '桃叶渡', sub: '秦淮渡口', x: 80, y: 38, map: 'jk', icon: 'mdi:sail-boat', out: true, desc: '秦淮桃叶渡。画舫与渡船挤在柳荫下，歌声随水而来。' },
  dongshi: { name: '东市', sub: '建康市肆', x: 30, y: 40, map: 'jk', icon: 'mdi:storefront-outline', out: true, desc: '建康东市。吴绫蜀锦、海盐药材，牙婆与商贾吆喝不绝。' },
  waguansi: { name: '瓦官寺', sub: '讲经进香', x: 20, y: 74, map: 'jk', icon: 'mdi:pagoda', out: true, desc: '瓦官寺。寺塔高耸，沙门讲经，士女进香者络绎不绝。' },
  taicheng: { name: '台城', sub: '宫城 · 尚书省', x: 52, y: 10, map: 'jk', icon: 'mdi:castle', out: true, block: '外朝重地，女眷不得入；内廷崇德宫可凭命妇身份朝见', desc: '台城，宫城与尚书省所在，郎君入值理事之处。' },
  zhuque: { name: '朱雀航', sub: '秦淮浮桥', x: 50, y: 62, map: 'jk', icon: 'mdi:bridge', out: true, desc: '朱雀航。秦淮河上最大的浮桥，桥头朱雀观高耸，南北车马皆由此过。' },
  qingxi: { name: '青溪', sub: '园林 · 游宴', x: 84, y: 16, map: 'jk', icon: 'mdi:flower-tulip-outline', out: true, desc: '青溪曲水，两岸高门别馆相望，士女春秋游宴，曲水流觞。' },
  changgan: { name: '长干里', sub: '市井坊巷', x: 46, y: 82, map: 'jk', icon: 'mdi:home-group', out: true, desc: '长干里。小户人家比屋而居，巷口有卖饧糖的担子，孩童竹马嬉戏。' },
  xinting: { name: '新亭', sub: '江渚送别', x: 18, y: 92, map: 'jk', icon: 'mdi:ferry', out: true, desc: '新亭临江，送往迎来之所。由此登舟，经破冈渎可往会稽。' },
  shitou: { name: '石头城', sub: '江防重镇', x: 10, y: 22, map: 'jk', icon: 'mdi:shield-outline', out: true, block: '军镇所在，女眷不得近前', desc: '石头城，据江而守，建康西面门户。' },
  /* 宫城与宗室：台城外朝仍不许女眷入；内廷崇德宫凭命妇身份（威望）入宫朝见 */
  chongde: { name: '崇德宫', sub: '褚太后临朝', x: 70, y: 8, map: 'jk', icon: 'mdi:crown-outline', out: true, palace: true, get block() { return S.me.wei >= 60 ? '' : '须威望≥60，方以命妇之礼入宫朝见'; }, desc: '台城内廷崇德宫。褚太后垂帘临朝，命妇以时入宫朝见，宫人引至殿下。' },
  kjwang: { name: '会稽王府', sub: '宗室 · 辅政', x: 40, y: 27, map: 'jk', icon: 'mdi:chess-king', out: true, royal: '会稽王司马昱', desc: '会稽王府。王以宗室辅政，好清谈玄理，门下名士云集。' },
  wlwang: { name: '武陵王府', sub: '宗室 · 好武', x: 90, y: 62, map: 'jk', icon: 'mdi:sword-cross', out: true, royal: '武陵王司马晞', desc: '武陵王府。王性好武事，府中多畜武士，与桓氏颇有往还。' },
  qinglou: { name: '秦淮青楼', sub: '画舫 · 歌楼', x: 70, y: 52, map: 'jk', icon: 'mdi:lantern', out: true, desc: '秦淮河畔的歌楼画舫。丝竹彻夜不歇，高门子弟一掷千金；良家女眷踏足此地，难免惹人议论。' },
  yahang: { name: '东市牙行', sub: '拍卖 · 估价', x: 16, y: 54, map: 'jk', icon: 'mdi:gavel', out: true, desc: '东市牙行。每月朔日开市拍卖，古玩字画、田契铺契、海外奇珍皆在此易手，诸家管事常来争抢。' },
  cz_wang: { name: '王氏府', sub: '琅琊王氏', x: 68, y: 26, map: 'jk', icon: 'mdi:bank-outline', out: true, clan: 'wang', desc: '王氏府第。门前列戟，堂上悬右军墨迹，往来皆一时名士。' },
  cz_xie: { name: '谢氏府', sub: '陈郡谢氏', x: 74, y: 56, map: 'jk', icon: 'mdi:bank-outline', out: true, clan: 'xie', desc: '谢氏府第。庭前芝兰玉树，子弟咏絮论诗，家风清旷。' },
  cz_yu: { name: '庾氏府', sub: '颍川庾氏', x: 30, y: 12, map: 'jk', icon: 'mdi:bank-outline', out: true, clan: 'yu', desc: '庾氏府第。外戚旧家，堂宇宏丽，门客甚众。' },
  cz_huan: { name: '桓氏府', sub: '谯国桓氏', x: 78, y: 76, map: 'jk', icon: 'mdi:bank-outline', out: true, clan: 'huan', desc: '桓氏府第。门下多荆州军府旧部，甲士执戟，气象森严。' },
  cz_xi: { name: '郗氏府', sub: '高平郗氏', x: 30, y: 58, map: 'jk', icon: 'mdi:bank-outline', out: true, clan: 'xi', desc: '郗氏府第。北府旧门，家风简素，好道奉天师。' },
  cz_gu: { name: '顾氏宅', sub: '吴郡顾氏', x: 34, y: 44, map: 'wu', icon: 'mdi:bank-outline', out: true, clan: 'gu', desc: '顾氏旧宅。吴中四姓之首，园中太湖石嶙峋，宾客说吴语。' },
  cz_lu: { name: '陆氏宅', sub: '吴郡陆氏', x: 66, y: 58, map: 'wu', icon: 'mdi:bank-outline', out: true, clan: 'lu', desc: '陆氏旧宅。华亭鹤唳之家，诗书传世，与顾氏世为姻亲。' },
  cz_yu2: { name: '虞氏宅', sub: '会稽虞氏', x: 50, y: 52, map: 'kj', icon: 'mdi:bank-outline', out: true, clan: 'yu2', desc: '虞氏宅第。山阴道上，门临镜湖，藏书万卷。' },
};
Object.keys(LOCS).forEach(function (k) { if (!LOCS[k].map) LOCS[k].map = 'fu'; });
/* 产业分卷：存档中的嫁妆产业（s.dowry.assets）逐处成为地点；店铺/宅院由东市去，田庄/桑园由新亭出城 */
const YE_KIND = { tian: ['田庄', 'mdi:sprout', 'xinting', 3], pu: ['店铺', 'mdi:storefront-outline', 'dongshi', 2], sang: ['桑园织坊', 'mdi:spool', 'xinting', 3], zhai: ['宅院铺面', 'mdi:home-city-outline', 'dongshi', 2] };
const YE_OWN = { si: '个人嫁妆', gong: '夫妻共有', fu: '夫家产业' };
const YE_COL = { pu: 18, zhai: 40, sang: 62, tian: 84 };
const YE_EDGES = [];
(function () {
  const as = (S.dowry && S.dowry.assets) || [], cnt = {};
  as.forEach(function (a) {
    const K = YE_KIND[a.kind]; if (!K) return;
    const i = cnt[a.kind] = (cnt[a.kind] || 0) + 1;
    const id = 'ye_' + a.id;
    LOCS[id] = { name: a.name, sub: K[0] + ' · ' + YE_OWN[a.own], x: YE_COL[a.kind], y: 16 + ((i - 1) % 5) * 17, map: 'ye', icon: K[1], out: true, asset: a.id,
      desc: (a.loc ? a.loc + '。' : '') + K[0] + '「' + a.name + '」，属' + YE_OWN[a.own] + '，管事' + a.mgr.name + '，屋舍' + (a.cond >= 70 ? '齐整' : a.cond >= 45 ? '有些旧了' : '破败失修') + (a.disaster ? '，新遭灾损' : '') + (a.dispute ? '，正有地界纷争' : '') + '。' };
    YE_EDGES.push([id, K[2], K[3]]);
  });
})();
function yeAsset(at) { const L = LOCS[at]; return L && L.asset && S.dowry ? S.dowry.assets.find(function (a) { return a.id === L.asset; }) : null; }
const EDGES = [
  ['zhengyuan', 'qinge', 1], ['shuzhai', 'langyuan', 1], ['langyuan', 'yishi', 1], ['yishi', 'dongxiang', 1], ['yishi', 'fumen', 1],
  ['zhengyuan', 'beitang', 1], ['zhengyuan', 'xiyuan', 1], ['zhengyuan', 'dongxiang', 1], ['zhengyuan', 'zhongting', 1],
  ['beitang', 'shuige', 2], ['beitang', 'shuzhai', 1], ['shuige', 'xiyuan', 1], ['shuzhai', 'dongxiang', 1],
  ['xiyuan', 'bishe', 1], ['bishe', 'kufang', 1], ['zhongting', 'kufang', 1], ['zhongting', 'jiashu', 1],
  ['dongxiang', 'jiashu', 1], ['zhongting', 'fumen', 1], ['fumen', 'wuyixiang', 1],
  ['houyuan', 'shuige', 1], ['houyuan', 'beitang', 1], ['citang', 'langyuan', 1], ['citang', 'shuzhai', 1], ['majiu', 'fumen', 1], ['kufang', 'jiaomen', 1], ['jiashu', 'jiaomen', 1], ['jiaomen', 'changgan', 2],
  ['wuyixiang', 'taoyedu', 2], ['wuyixiang', 'dongshi', 2], ['wuyixiang', 'zhuque', 1], ['wuyixiang', 'taicheng', 2],
  ['taoyedu', 'qingxi', 1], ['zhuque', 'changgan', 1], ['changgan', 'waguansi', 1], ['changgan', 'xinting', 1], ['dongshi', 'shitou', 2],
  ['taicheng', 'chongde', 1], ['taoyedu', 'qinglou', 1], ['zhuque', 'qinglou', 1], ['dongshi', 'yahang', 1], ['wuyixiang', 'kjwang', 1], ['taoyedu', 'wlwang', 1],
  ['wuyixiang', 'cz_wang', 1], ['wuyixiang', 'cz_xie', 1], ['dongshi', 'cz_yu', 1], ['zhuque', 'cz_huan', 1], ['dongshi', 'cz_xi', 1],
  ['xinting', 'cz_gu', 4], ['xinting', 'cz_lu', 4], ['cz_gu', 'cz_lu', 1], ['xinting', 'cz_yu2', 5]
];
YE_EDGES.forEach(function (e) { EDGES.push(e); });
/* 夫家本宅即「府中」，不在舆图上另列；建康以外的分卷只设世家宅第，唯可拜访 */
delete LOCS['cz_' + S.house];
for (let i = EDGES.length - 1; i >= 0; i--) if (!LOCS[EDGES[i][0]] || !LOCS[EDGES[i][1]]) EDGES.splice(i, 1);
Object.keys(MAPS).forEach(function (m) { if (!Object.keys(LOCS).some(function (k) { return LOCS[k].map === m; })) delete MAPS[m]; });
/* 世家主母：性情取自世家谱牒（通用性格表），隐藏不显，只从言谈与往来增减中察觉 */
const TONE_LINE = {
  warm: { g: '（亲自迎到阶下）贵客，快请进，往后常来走动。', s: '（拉着你的手）你这孩子，倒叫人疼。' },
  mid: { g: '（敛衽还礼）女君远来，请坐。', s: '（呷一口茶）建康城里，难得有你这样知礼的新妇。' },
  cold: { g: '（端坐不起，抬了抬眼）坐罢。有话直说。', s: '（淡淡）我家门第，向来不轻易与人往来。' }
};
function matron(c) {
  const G = S.gentry && S.gentry.clans && S.gentry.clans[c];
  const w = G && G.people ? G.people.find(function (p) { return p.alive && (p.role === 'wife' || p.role === 'elder') && p.sex === '女'; }) : null;
  const seed = rHash(c + S.house);
  if (w) return { name: w.name, xing: XING_N.indexOf(w.trait) >= 0 ? w.trait : xingPick(rHash(w.name)) };
  return { name: CLAN_MIN[c][0] + '家主母', xing: xingPick(seed) };
}
/* 按主母性情折算拜访与叙话所得：看重威望/贤名者达 60 则格外给面子，看重礼者私库≥200 方肯另眼相看 */
function matronMul(c) {
  const x = xingOf(matron(c).xing);
  if (x.need === 'wei') return S.me.wei >= 60 ? 1.3 : x.t * 0.8;
  if (x.need === 'xian') return S.me.xian >= 60 ? 1.3 : x.t * 0.8;
  if (x.need === 'zi') return S.me.zi >= 200 ? 1.3 : 0.8;
  return x.t;
}
const NPCS = [
  { id: 'npc_aunt', at: 'wuyixiang', t: '本家从母', doing: '在本家门前送客', greet: '（拉住你的手上下打量）我的儿，在夫家可还好？像是清减了些。', quick: ['本家近来可好？', '夫家诸事尚可，从母放心。', '想请从母替我打听一桩事。'], say: ['（压低声音）你阿父前日还念着你，说夫家门第虽高，你也莫太委屈自己。', '子嗣最是要紧，有了嫡子，谁也越不过你去。', '（叹气）高门里的事，哪一桩不是绵里藏针。'] },
  { id: 'npc_ya', at: 'dongshi', t: '东市牙婆', name: '吴媪', doing: '在绢行门口拉主顾', greet: '（满脸堆笑）哎哟，这不是府上的女君么！老身给女君见礼了。', quick: ['近来市上有何新鲜事？', '府里缺个手脚勤快的婢子。', '你可听过我府中的闲话？'], say: ['（凑近）女君不知，前几日还有人托老身打听府上西院那位的来历呢。', '要婢子容易，只是好的价钱也高，女君心里有数便是。', '建康城里的高门，哪家没几桩说不得的事？老身嘴紧着呢。'] },
  { id: 'npc_seng', at: 'waguansi', t: '瓦官寺', name: '讲经沙门', doing: '在殿前为香客解经', greet: '（合十）檀越远来，可是心中有事？', quick: ['近来心绪难平，请上人开解。', '想为阿家与儿女祈福。', '何为“色即是空”？'], say: ['（微笑）心如止水，外物自来自去。檀越所执，未必是檀越所有。', '福田在心，不在香火多寡。', '世间恩怨，譬如池上涟漪，风过即平。'] },
  { id: 'npc_boat', at: 'taoyedu', t: '渡头船娘', name: '阿秋', doing: '撑着小船候客', greet: '（把篙一横）女君要过渡么？今儿水平，稳当着呢。', quick: ['你在渡口多少年了？', '你可认得从前在此卖唱的桃叶？', '秦淮近来有何新闻？'], say: ['渡口的事，十成里倒有七成落进我耳朵。', '（笑）桃叶？她当年一开口，满河的船都停了篙。', '前些日子还有高门郎君半夜来渡口听曲呢，女君莫问是谁。'] }
];
if (LOCS['cz_' + S.natal]) NPCS[0].at = 'cz_' + S.natal;
/* 宫城 · 宗室 · 市井人物；effect 决定叙话心意落到哪一项 */
NPCS.push(
  { id: 'npc_taihou', at: 'chongde', t: '皇太后', name: '褚太后', doing: '垂帘听政之余，于偏殿见命妇', ph: [0, 1], effect: 'wei',
    greet: '（帘后传出温和的声音）近前来。听闻你持家有方，起来说话。', quick: ['臣妾家中儿女皆安，谢太后垂问。', '太后操劳国事，还请保重凤体。', '臣妾斗胆，想请太后赐教持家之道。'],
    say: ['（轻笑）治家如治国，宽严相济而已。', '外间都说今上年幼，吾一妇人，也只是勉力撑持。', '高门内宅和睦，便是替朝廷省了许多心。'],
    persona: '东晋褚太后（褚蒜子），出身河南褚氏，穆帝之母，以太后之尊临朝称制。端庄沉稳，言辞含蓄，关心高门内宅是否和睦、命妇是否贤德，偶露垂帘之辛劳。' },
  { id: 'npc_kjfei', at: 'kjwang', t: '会稽王妃', name: '会稽王妃', doing: '在后园品茗赏梅', effect: 'chong',
    greet: '（起身相迎）贵客临门，快请入座，今日新得了些顾渚茶。', quick: ['王爷辅政辛劳，府中可还安好？', '王妃这茶香得紧。', '近来朝中可有什么新鲜事？'],
    say: ['王爷整日与名士清谈，府中倒是我一人操持。', '（压低声音）桓家近来势大，王爷也颇为忧心。', '你家郎君才名，王爷也曾提起过。'],
    persona: '会稽王司马昱之妃，宗室贵妇，年三十余，温雅好客，消息灵通，常替丈夫留意各家子弟才具，言谈中不时透露朝局。' },
  { id: 'npc_wlfei', at: 'wlwang', t: '武陵王妃', name: '武陵王妃', doing: '看府中武士角抵', effect: 'chong',
    greet: '（爽朗一笑）难得有清贵人家的女君肯来我这武夫之家！', quick: ['王妃好兴致。', '听闻王府与桓氏走得近？', '王妃可曾去过荆州？'],
    say: ['我家王爷就爱舞刀弄枪，清谈那一套他是坐不住的。', '（挑眉）桓家？他们送来的骏马倒是不错。', '建康城里规矩太多，我倒想念北边的日子。'],
    persona: '武陵王司马晞之妃，性情爽直，不拘礼法，与武将之家往来甚密，说话直来直去，对清谈名士略带不屑。' },
  { id: 'npc_shuo', at: 'zhuque', t: '茶肆说书人', name: '张瞽', doing: '在桥头茶肆说北地旧事', effect: 'wei',
    greet: '（侧耳）听脚步，是位贵人。贵人可要听一段《祖逖击楫》？', quick: ['说一段来听听。', '近来城中可有新鲜事？', '你可听过我家府上的传闻？'], say: ['（拍醒木）话说那祖将军中流击楫，誓清中原……', '老朽眼瞎耳不聋，城里的风声都听得见。', '高门府里的事，老朽可不敢乱说。'],
    persona: '朱雀航茶肆中的盲眼说书人张瞽，年近七十，北方流民出身，满肚子南渡旧事与市井传闻，说话爱卖关子。' },
  { id: 'npc_tang', at: 'changgan', t: '卖饧翁', name: '刘翁', doing: '挑着饧糖担子在巷口吆喝', effect: 'xian',
    greet: '（放下担子）哟，贵人怎么到这穷巷子里来了？尝块饧糖？', quick: ['坊中近来日子可还过得？', '给我包几块，带回去给孩子。', '巷里可有难处的人家？'], say: ['米价又涨了，坊里好几户揭不开锅。', '（笑眯眯）贵人心善，菩萨看着呢。', '这长干里的孩子，哪个没吃过我的饧糖？'],
    persona: '长干里挑担卖饧糖的老翁刘翁，年六十余，和蔼爱笑，熟知坊中贫户疾苦，对肯来巷中施惠的高门女眷十分感激。' }
);
/* 每家世家宅第一位主母（本家则由从母接待） */
Object.keys(LOCS).forEach(function (id) {
  const c = LOCS[id].clan;
  if (!c || c === S.natal) return;
  const cl = S.gentry && S.gentry.clans && S.gentry.clans[c];
  const wife = cl && cl.people && cl.people.find(function (p) { return p.alive && p.role === 'wife'; });
  const sur = CLAN_MIN[c][0], lab = CLAN_MIN[c][1] + sur + '氏';
  NPCS.push({ id: 'npc_cz_' + c, at: id, t: lab + '主母', name: wife ? wife.name : sur + '家主母', doing: '在堂上理事待客', ph: [0, 1, 2], effect: 'clan', clan: c,
    greet: '（含笑起身）稀客稀客，女君远来辛苦，快请上座。', quick: ['两家许久未走动，特来问安。', '府上诸位郎君女郎可都安好？', '听闻府上有适龄的女郎？'],
    say: ['我家郎主常说，两家门第相当，正该多些往来。', '孩子们都好，只是家塾里那几个顽得很。', '（意味深长）儿女婚事，总要门当户对才好。'],
    persona: lab + '的当家主母' + (wife ? wife.name : '') + '，持重有礼，关心两家门第往来与儿女婚配，言谈间不时掂量对方家世。' });
});
/* ===== 本家亲人与世家主母：皆可登门叙话，性情各异 ===== */
(function () {
  const nat = 'cz_' + S.natal, sur = CLAN_MIN[S.natal][0], H = CLAN_MIN[S.house][0];
  const F = S.fam || { fu: '温厚', mu: '慈和', xiong: '豪爽', sheng: '怯弱', xn: '玄' };
  const fu = xingOf(F.fu), mu = xingOf(F.mu), xi = xingOf(F.xiong), sh = xingOf(F.sheng);
  const shu = S.route === 'shuchu';
  const T = function (x, o) { return o[x.tone] || o.mid; };
  NPCS.push(
    { id: 'npc_fu', at: nat, t: '阿父', name: '阿父', doing: '在堂上与门客对弈', ph: [1, 2], effect: 'natal', mul: fu.t, xing: fu.n,
      greet: T(fu, { warm: '（推开棋枰，起身）我儿回来了！快坐，瘦了。', mid: '（屏退门客）你来得正好，' + H + '家近来在朝中如何？', cold: '（落下一子，头也不抬）回来了。坐。' + H + '家可有人怠慢你？' }),
      quick: ['女儿在夫家一切安好，阿父放心。', '夫家有些难处，想请阿父拿个主意。', '阿父近来身子可好？'],
      say: T(fu, { warm: ['（摩挲你的手）有阿父在，谁也欺负不了你。', '缺什么只管遣人回来取，莫要委屈自己。'], mid: ['两家联姻，你便是那根线。线断不得。', '郎君的仕途，便是你的仕途，也是' + sur + '家的。'], cold: ['出嫁从夫，凡事以' + H + '家门风为重，莫叫人说' + sur + '家女儿不知礼。', '（沉吟）你既是女君，便要拿出女君的样子。'] }),
      persona: '女君的父亲，' + CLAN_MIN[S.natal][1] + sur + '氏家主，年五十余，性' + fu.n + '（' + fu.d + '）。' + (shu ? '女君是他庶出的女儿，他心里有愧，面上却不显。' : '女君是他的嫡长女。') + '关心女儿在夫家地位与两家联姻之利。' },
    { id: 'npc_mu', at: nat, t: shu ? '嫡母' : '阿母', name: shu ? '嫡母' : '阿母', doing: '在内室理家', ph: [0, 1, 2], effect: 'natal', mul: shu ? mu.t * 0.6 : mu.t, xing: mu.n,
      greet: shu ? '（端坐不动）回来了。在' + H + '家，可别丢了' + sur + '家的脸。' : T(mu, { warm: '（一把揽你入怀）我的儿……快让阿母看看。', mid: '（拉你到内室，掩上门）说罢，后宅里谁给你气受了？', cold: '（放下账簿）回来了。站直些，像个女君的样子。' }),
      quick: ['后宅妾室难缠，阿母教我。', '阿家待我尚可，阿母放心。', '想问阿母求子之道。'],
      say: shu ? ['（淡淡）你如今是' + H + '家女君了，比你生母强。', '有事找你阿父去。'] : T(mu, { warm: ['妾室再得宠，也越不过正妻去。你只管宽厚，自有人心向着你。', '（替你理了理鬓发）女人这一辈子，熬过去便好了。'], mid: ['管住库房钥匙，管住仆婢名籍，便管住了后宅。', '对妾室，恩要给在明处，规矩要立在暗处。'], cold: ['哭什么。当年阿母进门时，比你难十倍。', '早些生个嫡子，旁的都是虚的。'] }),
      persona: shu ? '女君的嫡母，' + sur + '氏主母，性' + mu.n + '（' + mu.d + '），从不待见这个庶女，如今见她嫁入高门，心中五味杂陈。' : '女君的生母，' + sur + '氏主母，年四十余，性' + mu.n + '（' + mu.d + '），最懂后宅之事，常教女儿持家与对付妾室之道。' },
    { id: 'npc_xiong', at: nat, t: '阿兄', name: sur + F.xn, doing: '在廊下试新弓', ph: [0, 1, 2], effect: 'natal', mul: xi.t, xing: xi.n,
      greet: T(xi, { warm: '（哈哈大笑）阿妹回来了！' + H + '家那小子待你如何？敢欺负你，阿兄去找他！', mid: '（拱手）女君驾临，有失远迎。妹夫近来可好？', cold: '（放下书卷）阿妹。《礼》云，归宁父母——你来得合礼。' }),
      quick: ['阿兄近来仕途可顺？', '郎君想结交些朝中人物，阿兄可能引荐？', '阿兄可还记得小时候的事？'],
      say: T(xi, { warm: ['有什么难处只管说，阿兄的就是你的。', '（拍胸脯）你那郎君若敢冷落你，阿兄头一个不答应。'], mid: ['妹夫在吏部，替阿兄留意个好缺。', '咱们两家，正该互相帮衬。'], cold: ['妇人当以贞静为本，阿妹莫与妾室计较。', '（皱眉）回娘家太勤，夫家要说闲话的。'] }),
      persona: '女君的兄长' + sur + F.xn + '，年二十余，在朝为郎官，性' + xi.n + '（' + xi.d + '）。与女君自幼一起长大。' }
  );
  if (shu) NPCS.push({ id: 'npc_sheng', at: nat, t: '生母', name: '姨娘', doing: '在后院偏屋做针线', ph: [0, 1, 2], effect: 'natal', mul: Math.max(1.2, sh.t), xing: sh.n,
    greet: '（慌忙起身，又不敢上前）女……女君来了。快坐，这屋里脏。', quick: ['阿娘，叫我小字便是。', '阿娘身子可好？缺什么只管说。', '我在夫家很好，阿娘放心。'],
    say: ['（偷偷抹泪）你好，阿娘便什么都好。', '莫常来，叫主母看见了，于你不好。', '（塞给你一个小布包）是阿娘攒的几个钱，你收着。'],
    persona: '女君的生母，' + sur + '家的婢妾，年近四十，性' + sh.n + '（' + sh.d + '），一生卑微，见了女儿既欢喜又惶恐，总怕连累她。' });
  /* 世家主母：取世家谱牒中的主母（若已生成），性情影响拜访所得 */
  Object.keys(S.clans || {}).forEach(function (c) {
    if (c === S.natal || !LOCS['cz_' + c]) return;
    const w = matron(c);
    NPCS.push({ id: 'npc_m_' + c, at: 'cz_' + c, t: CLAN_MIN[c][0] + '家主母', name: w.name, doing: '在堂上见客', ph: [0, 1, 2], effect: 'clan', clan: c, xing: w.xing,
      greet: TONE_LINE[xingOf(w.xing).tone].g,
      quick: ['久仰主母贤名，今日特来拜望。', '两家素有往来，日后还望多多照应。', '近来府上可好？'],
      say: [TONE_LINE[xingOf(w.xing).tone].s, '我家子弟，日后还要仰仗' + H + '家郎君。', '（呷一口茶）建康城里，难得有你这样知礼的新妇。'],
      persona: CLAN_MIN[c][1] + CLAN_MIN[c][0] + '氏主母' + w.name + '，性' + w.xing + '（' + xingOf(w.xing).d + '），与' + H + '家往来' + relName(S.clans[c].rel) + '（' + S.clans[c].rel + '/100）。' });
  });
})();
function npcName(x) { return x.id === 'npc_aunt' ? CLAN_MIN[S.natal][0] + '家从母' : x.name; }
function newWalk() { return { turn: S.turn, left: XUN_SHI, at: 'qinge', did: {}, ye: null, out: false, res: [], talks: 0 }; }
if (!S.walk || S.walk.turn !== S.turn || !LOCS[S.walk.at]) S.walk = newWalk();
if (!S.talkMem) S.talkMem = {};
function usedShi() { return XUN_SHI - S.walk.left; }
function phase() { return Math.min(3, Math.floor(usedShi() / 3)); }
function shiNow() { return SHI[Math.min(11, usedShi())]; }
function rnd(key) {
  const s = S.turn + ':' + key + ':' + phase();
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return ((h >>> 0) % 10000) / 10000;
}
function kidHome(k) {
  if (k.raise === 'me') return 'zhengyuan';
  const p = P(S, k.raise);
  if (p && p.status !== 'gone' && LOCS[p.home]) return p.home;
  return String(k.raise || '').indexOf('in:') === 0 ? 'dongxiang' : 'zhengyuan';
}
function actors() {
  const a = [];
  if (S.jia.alive !== false) a.push({ key: 'jia', kind: 'jia', n: S.jia.name, t: '阿家', c: 'bg-jin' });
  if (lordOn()) a.push({ key: 'lord', kind: 'lord', n: S.lord.name, t: '郎君', c: 'bg-ink' });
  S.people.forEach(function (p) { if (p.status !== 'gone') a.push({ key: p.id, kind: 'conc', n: p.call, t: RANKS[p.rank], c: p.status === 'yuan' ? 'bg-zhu-light' : 'bg-dai', p: p }); });
  homeKids().forEach(function (k) { if (k.age >= 5) a.push({ key: 'kid:' + k.id, kind: 'kid', n: k.name, t: k.title, c: k.di ? 'bg-zhu' : 'bg-ink-400', k: k }); });
  (S.staff || []).forEach(function (x) { a.push({ key: 's:' + x.id, kind: 'staff', n: x.name, t: STAFF_ROLE[x.id], c: 'bg-ink-600', x: x }); });
  NPCS.forEach(function (x) { a.push({ key: x.id, kind: 'npc', n: npcName(x), t: x.t, c: 'bg-ink-600', npc: x }); });
  return a;
}
/* 人物去处由其作息与心意而定，玩家不能指使 */
function whereIs(a) {
  const ph = phase(), r = rnd(a.key);
  if (a.kind === 'jia') {
    if (ph === 0) return r < 0.2 ? { at: 'citang', doing: '在祠堂给先夫上香' } : { at: 'beitang', doing: '在佛龛前诵晨经' };
    if (ph === 1) return r < 0.25 ? { at: 'kufang', doing: '亲来库房翻看账簿' } : { at: 'beitang', doing: '倚榻听婢女读经' };
    if (ph === 2) return { at: 'beitang', doing: '用过晚膳，捻着念珠' };
    return { at: 'beitang', doing: '已安寝', sleep: true };
  }
  if (a.kind === 'lord') {
    if (ph === 0) return r < 0.6 ? { at: 'taicheng', doing: '入台城理事' } : (r < 0.8 ? { at: 'langyuan', doing: '晨起盥洗，侍童正为他束发' } : { at: 'shuzhai', doing: '晨起读书' });
    if (ph === 1) return r < 0.45 ? { at: 'taicheng', doing: '在尚书省理事' } : (r < 0.7 ? { at: 'wuyixiang', doing: '与名士在巷口清谈' } : { at: 'shuzhai', doing: '临帖会客' });
    if (ph === 2) {
      if (r < 0.5) return { at: 'shuzhai', doing: '挑灯读《老子》' };
      if (r < 0.5 + S.me.chong / 400) return { at: 'qinge', doing: '踱来女君寝阁闲坐' };
      return alive('tao') ? { at: 'shuige', doing: '在水阁听曲' } : { at: 'shuzhai', doing: '独坐书斋' };
    }
    return r < 0.4 ? { at: 'shuzhai', doing: '夜读未寝' } : { at: 'langyuan', doing: '回寝院更衣，将欲歇下' };
  }
  if (a.kind === 'conc') {
    const p = a.p, home = LOCS[p.home] ? p.home : 'xiyuan';
    if (p.preg) return { at: home, doing: '有娠在身，闭门静养' };
    if (ph === 0) {
      if (p.rank >= 1 && p.status !== 'yuan' && r < 0.7) return { at: 'zhengyuan', doing: '来正寝晨省' };
      return { at: home, doing: p.rank >= 1 ? (p.status === 'yuan' ? '称病未去晨省' : '晨起梳洗') : '洒扫庭院' };
    }
    if (ph === 1) {
      if (p.id === 'song' && r < 0.35) return { at: 'kufang', doing: '在库房协理出入' };
      if (p.rank === 0) return r < 0.45 ? { at: 'xiyuan', doing: '在西院听候使唤' } : (r < 0.75 ? { at: 'kufang', doing: '在庖厨帮工' } : { at: 'bishe', doing: '浆洗衣裳' });
      if (home === 'shuige') return { at: home, doing: '倚栏试曲' };
      if (r < 0.2) return { at: 'zhongting', doing: '在紫藤下闲坐' };
      if (r < 0.32) return { at: 'shuige', doing: '在水阁看鱼' };
      if (r < 0.42) return { at: 'houyuan', doing: '在后园梅下闲走' };
      return { at: home, doing: '做针黹' };
    }
    if (ph === 2) {
      if (lordOn() && p.rank >= 1 && r < p.chong / 250) return { at: 'shuzhai', doing: '往书斋送羹汤' };
      return { at: home, doing: '对镜理妆' };
    }
    return { at: home, doing: p.rank === 0 ? '在灯下缝补' : '灯下独坐' };
  }
  if (a.kind === 'kid') {
    const k = a.k, h = kidHome(k);
    if (k.age < 14 && ph === 3) return { at: h, doing: '已睡下', sleep: true };
    if (k.age >= 18 && k.sex === '男') {
      if (ph === 1 && (k.track === 'shi' || k.track === 'jun')) return { at: 'taicheng', doing: '在官署当值' };
      if (ph === 0) return S.jia.alive !== false && r < 0.5 ? { at: 'beitang', doing: '向祖母问安' } : { at: 'jiashu', doing: '督课弟侄' };
      if (ph === 2 && r < 0.4) return { at: 'zhengyuan', doing: '来向女君昏定' };
      return { at: 'shuzhai', doing: '读书会友' };
    }
    if (k.age < 6) return { at: h, doing: '在院中嬉戏' };
    if (k.age < 18 && k.sex === '男' && ph <= 1) return { at: 'jiashu', doing: '在家塾读书' };
    if (k.age < 18 && k.sex === '女' && ph === 1) return r < 0.4 ? { at: 'shuige', doing: '在水阁边扑蝶' } : (r < 0.6 ? { at: 'houyuan', doing: '在后园荡秋千' } : { at: h, doing: '习书算女红' });
    if (k.age < 14 && ph === 2 && r < 0.25) return { at: 'houyuan', doing: '在假山洞里捉迷藏' };
    return { at: h, doing: ph === 2 ? '温书' : '闲坐' };
  }
  if (a.kind === 'staff') return staffWhere(a);
  if (a.kind === 'npc') return ph === 3 || (a.npc.ph && a.npc.ph.indexOf(ph) < 0) ? null : { at: a.npc.at, doing: a.npc.doing };
  return null;
}
let ALL = [];
function scan() { ALL = actors().map(function (a) { a.w = whereIs(a); return a; }).filter(function (a) { return a.w; }); }
function here(loc) { return ALL.filter(function (a) { return a.w.at === loc; }); }
const G = (function () {
  const g = {};
  Object.keys(LOCS).forEach(function (k) { g[k] = []; });
  EDGES.forEach(function (e) { g[e[0]].push([e[1], e[2]]); g[e[1]].push([e[0], e[2]]); });
  return g;
})();
function route(from) {
  const d = {}, prev = {}, done = {};
  Object.keys(LOCS).forEach(function (k) { d[k] = Infinity; });
  d[from] = 0;
  for (;;) {
    let u = null;
    Object.keys(d).forEach(function (k) { if (!done[k] && d[k] < Infinity && (u === null || d[k] < d[u])) u = k; });
    if (u === null) break;
    done[u] = true;
    G[u].forEach(function (e) { if (d[u] + e[1] < d[e[0]]) { d[e[0]] = d[u] + e[1]; prev[e[0]] = u; } });
  }
  return { d: d, prev: prev };
}
function dirOf(a, b) {
  const A = LOCS[a], B = LOCS[b];
  if (A.map !== B.map) return '往' + MAPS[B.map].name;
  const dx = (B.x - A.x) * 7, dy = (B.y - A.y) * 5.1;
  const ew = dx > 0 ? '东' : '西', ns = dy > 0 ? '南' : '北';
  if (Math.abs(dx) > Math.abs(dy) * 1.8) return ew;
  if (Math.abs(dy) > Math.abs(dx) * 1.8) return ns;
  return ew + ns;
}
function toast(x) {
  const t = document.getElementById('toast');
  t.textContent = x;
  t.classList.remove('hidden');
  clearTimeout(toast.tm);
  toast.tm = setTimeout(function () { t.classList.add('hidden'); }, Math.max(2600, String(x).length * 120));
}
function walkLog(stamp, x) {
  S.walk.res.push({ s: stamp, x: x });
}
function pendPlace() { const m = S.pending ? metaOf(S.pending) : null; return m && LOCS[m.loc] ? LOCS[m.loc].name : '宅中'; }
/* ===== 入夜未归：府中催促、夜禁与夜宿在外 =====
 * 酉时（暮）仍在府外：北堂遣人来问；亥时：郎君遣仆持灯来迎；子时起：夜禁已下，夜不归府。 */
const NIGHT_GO = ['苍头', '老仆', '侍童'];
function isOut() { return !!LOCS[S.walk.at].out; }
function nightCheck() {
  const w = S.walk, u = usedShi(), stamp = shiNow(), L = LOCS[w.at];
  if (!isOut()) return;
  const jiaOn = S.jia.alive !== false;
  if (u >= 6 && !w.urge1) {
    w.urge1 = true;
    walkLog(stamp, '<span class="text-jin">日已西斜，府中' + pickOne(NIGHT_GO) + '寻到' + L.name + '：「' + (jiaOn ? '太夫人问，女君今日几时回府？' : '府中问女君几时回府，晚膳已备下了。') + '」</span>');
    toast('府中来人催促：天色将晚，宜早回府');
  }
  if (u >= 8 && !w.urge2) {
    w.urge2 = true;
    if (jiaOn) S.me.jia = clamp(S.me.jia - 3);
    const lordTxt = lordOn() ? (S.me.chong >= 55 ? '郎君放心不下，遣侍童提灯一路寻来，说郎君在府门候着。' : '郎君遣人来传话，语气淡淡：「坊门将闭，女君自重。」') : '老管家亲自提灯来迎。';
    walkLog(stamp, '<span class="text-zhu">亥时，' + lordTxt + (jiaOn ? '北堂已熄了灯，阿家却未睡下（阿家-3）。' : '') + '</span>');
    toast('亥时已至，坊门将闭，再不回府便要犯夜');
  }
  if (u >= 9 && !w.late) {
    w.late = true;
    const natal = L.clan && L.clan === S.natal;
    if (natal) {
      if (jiaOn) S.me.jia = clamp(S.me.jia - 3);
      S.me.xian = clamp(S.me.xian - 1);
      walkLog(stamp, '<span class="text-zhu">夜禁已下，你只得留宿本家。叔母命人收拾了你出嫁前的旧屋，灯下絮絮问起夫家冷暖。只是明日回府，北堂少不得一番话说（阿家-3 贤名-1）。</span>');
    } else {
      S.me.xian = clamp(S.me.xian - 4); S.me.wei = clamp(S.me.wei - 2);
      if (jiaOn) S.me.jia = clamp(S.me.jia - 5);
      walkLog(stamp, '<span class="text-zhu">' + pickOne([
        '子时鼓响，夜禁已下。你的牛车在坊口被巡夜吏拦下，验过' + CLAN_MIN[S.house][0] + '氏门籍方才放行，次日乌衣巷便有人说起此事。',
        '夜禁已下，你只得寄宿在' + L.name + '附近一处客舍。帘外更鼓一声声，婢女缩在角落里不敢合眼。',
        '更深露重，车夫迷了路，绕了半个建康城。府门外的灯笼一直亮到四更。'
      ]) + '（贤名-4 威望-2' + (jiaOn ? ' 阿家-5' : '') + '）</span>');
    }
    toast('犯夜未归：贤名、阿家之意受损');
  }
}
let endTimer = null;
function checkEnd() {
  if (S.walk.left > 0 || S.ended || T) return;
  if (S.pending) { toast('十二时辰已尽，但宅事未决，须先往' + pendPlace() + '处置'); return; }
  toast('十二时辰已尽，夜深结旬');
  clearTimeout(endTimer);
  endTimer = setTimeout(endXun, 900);
}
function moveTo(id) {
  const w = S.walk, L = LOCS[id];
  if (T) { toast('正与' + T.a.n + '叙话，请先告退'); return; }
  if (S.ended || !L || id === w.at) return;
  if (L.block) { toast(L.name + '：' + L.block); return; }
  const r = route(w.at), cost = r.d[id];
  if (!isFinite(cost)) return;
  if (cost > w.left) { toast('往' + L.name + '需' + cn(cost) + '个时辰，本旬只余' + cn(w.left) + '个'); return; }
  if (isOut() && L.out && usedShi() >= 8) { toast('坊门已闭，夜里不得在城中游走，只能回府'); return; }
  const path = [id];
  while (path[0] !== w.at) path.unshift(r.prev[path[0]]);
  const stamp = shiNow(), from = w.at;
  snapPos();
  w.left -= cost;
  w.at = id;
  let x = '自' + LOCS[from].name + (path.length > 2 ? '经' + path.slice(1, -1).map(function (k) { return LOCS[k].name; }).join('、') : '') + '至' + L.name + '（耗' + cn(cost) + '时辰）';
  if (L.out && S.me.preg >= 19) {
    if (S.jia.alive !== false) S.me.jia = clamp(S.me.jia - 2);
    x += '。女君身怀六甲仍出府，阿家闻之不悦（阿家-2）';
    if (Math.random() < 0.04) { const rr = []; miscarry('me', rr, '车驾颠簸动了胎气'); rr.forEach(function (t) { walkLog(stamp, t); }); }
  }
  if (L.out && !w.out && (from === 'jiaomen' || w.che)) {
    w.out = true;
    if (w.che) x += '。车已备好，说是往寺里进香，北堂没说什么';
    else if (Math.random() < 0.3 && S.jia.alive !== false) { S.me.jia = clamp(S.me.jia - 4); x += '。偏巧被采买回来的婢女撞见，传到了北堂（阿家-4）'; }
    else x += '。从角门悄悄出去，没人看见';
  }
  if (L.out && !w.out) {
    w.out = true;
    if (S.jia.alive !== false) { S.me.jia = clamp(S.me.jia - 2); x += '。门吏禀过北堂，阿家对女君出府颇有微词（阿家-2）'; }
  }
  walkLog(stamp, x + '。');
  if (!L.out && LOCS[from].out && (w.urge1 || w.urge2)) walkLog(shiNow(), w.late ? '你踏着残月回府，门吏低头开门，一句话也不敢多说。' : '你赶在坊门关闭前回了府，门吏松了口气。');
  nightCheck();
  SEL = id;
  PLACE_OPEN = true;
  closeMap();
  SCN = { focus: null, pick: null };
  VIEW = L.map;
  keepCtx();
  saveGame(S);
  scan();
  mout('<b class="font-kai">' + L.name + '</b>　' + roomText(id));
  arriveLines(id, from).forEach(function (t) { mout(t, 'text-dai'); });
  if (Math.random() < 0.35) mout(pickOne(AMBIENT[L.map] || AMBIENT.fu), 'text-ink-400 italic');
  renderAll();
  geTry(id);
  checkEnd();
}
function nightName(ye) {
  if (!ye) return '未定（郎君自便）';
  if (ye === 'me') return '请郎君过正寝';
  if (ye === 'kid') return '灯下陪儿女';
  if (ye === 'none') return '闭门焚香';
  const p = P(S, ye);
  return p ? '劝郎君往' + p.call + '处' : '未定';
}
function actsHere() {
  const w = S.walk, at = w.at, ph = phase(), hs = here(at), a = [];
  const lordHere = hs.some(function (x) { return x.kind === 'lord'; });
  if (S.pending) {
    const m = metaOf(S.pending);
    if (m && m.loc === at) a.push({ id: 'ev', n: '处置宅事 · ' + m.name, d: m.who + ' 正在此候女君发落', fx: '转入宅事页', cost: 0, icon: 'mdi:alert-decagram-outline', hot: true });
  }
  const ya = yeAsset(at);
  if (ya) {
    if (ya.own !== 'fu') a.push({ id: 'ye:xun', n: '巡视' + ya.name, d: '亲自查看屋舍账目，召' + ya.mgr.name + '回话', fx: '屋舍+5 管事忠心+3', cost: 2, icon: 'mdi:clipboard-text-search-outline', why: S.walk.did['ye:xun'] ? '本旬已巡视过' : '' });
    a.push({ id: 'ye:book', n: '翻阅产业簿', d: '查看收益、管事与经营之策', fx: '转入产业页', cost: 0, icon: 'mdi:book-open-variant' });
  }
  if (at === 'beitang') {
    if (S.jia.alive !== false) a.push({ id: 'xing', n: '定省北堂', d: '侍奉阿家朝食，陪诵经一卷', fx: '阿家之意↑ 贤名+2', cost: 2, ph: [0], icon: 'mdi:human-female-boy' });
    else a.push({ id: 'ji', n: '北堂上香', d: '于阿家灵前上香，诵经一卷', fx: '贤名+2', cost: 1, icon: 'mdi:candle' });
  }
  if (at === 'zhengyuan') {
    if (concs().length) a.push({ id: 'li', n: '受妾媵晨省', d: '于正寝受诸妾拜见，申明位次', fx: '威望+5 诸妾怨+' + (hasSk(S, 'z2') ? 1 : 3), cost: 2, ph: [0], icon: 'mdi:account-group-outline', need: hs.some(function (x) { return x.kind === 'conc' && x.p.rank >= 1; }) ? '' : '妾媵此刻不在正寝' });
  }
  if (at === 'qinge') {
    a.push({ id: 'shu', n: '读书临帖', d: '自读《列女传》《老子》，临卫夫人帖', fx: '贤名+1 · 心自安', cost: 2, ph: [0, 1, 2], icon: 'mdi:brush' });
    if (lordOn()) a.push({ id: 'n:me', n: '遣婢请郎君', d: '备羹汤，请郎君今夜过正寝；来与不来，全凭他心意', fx: '定今旬夜事 · 郎君自决 · 或得娠', cost: 1, ph: [2, 3], night: true, icon: 'mdi:heart' });
    if (homeKids().some(function (k) { return k.age < 18; })) a.push({ id: 'n:kid', n: '灯下陪儿女', d: '陪膝下儿女温书说话，郎君宿处任其自便', fx: '定今旬夜事 · 诸子亲近+3', cost: 2, ph: [2, 3], night: true, icon: 'mdi:human-female-girl' });
    if (hasSk(S, 'q3b') && lordOn()) a.push({ id: 'qin', n: '抚琴邀月', d: '于廊下抚琴，琴声随风入书斋', fx: '宠+4 · 今旬郎君来正寝之意+10', cost: 2, ph: [2], icon: 'mdi:music-note-outline' });
    if (hasSk(S, 'y2')) a.push({ id: 'zhen', n: '延医诊脉', d: '请医者入正寝诊脉调养', fx: '下次同宿受孕之机+10%' + (S.flags.tiao ? ' · 已调养' : ''), cost: 1, ph: [0, 1, 2], icon: 'mdi:stethoscope', need: S.flags.tiao ? '药力尚在，不必再诊' : '' });
    if (S.me.preg) a.push({ id: 'shou:me', n: '加派心腹守寝阁', d: '饮食汤药皆由心腹经手，生人不得近前', fx: '私库-20 · 三月内多半能识破暗算', cost: 1, ph: [0, 1, 2, 3], icon: 'mdi:shield-account-outline', need: hasSk(S, 'y2') ? '已习安胎之术，自会留心' : (guarded('me') ? '已有人日夜守着' : '') });
    if (lordOn() && (S.me.chong < 25 || S.flags.natalCall)) a.push({ id: 'heli', n: '修书本家，求和离', d: '夫妻情分已尽，求本家出面与夫家议和离；成则此生在夫家的日子就此了结', fx: '本家往来与威望越高越易成 · 成则一生结算', cost: 2, ph: [0, 1, 2], icon: 'mdi:link-variant-off' });
    const C = S.lord.car;
    if (lordOn() && C && C.post === 'wai' && C.suiren === null) {
      a.push({ id: 'sui:1', n: '随郎君赴任' + C.wai, d: '离京随任，夫妻朝夕相守；京中人脉与诸家往来渐疏', fx: '宠逐月+1 · 世家往来渐减 · 可遇地方之事', cost: 1, ph: [0, 1, 2], icon: 'mdi:sail-boat' });
      a.push({ id: 'sui:0', n: '留守建康', d: '留京经营家族与儿女婚事；郎君只身赴任，或带一人随侍', fx: '郎君不在府中 · 宠逐月-1', cost: 1, ph: [0, 1, 2], icon: 'mdi:home-city-outline' });
    }
    if (lordOn() && C) a.push({ id: 'yanke', n: '设宴款待来访官员', d: '备酒席款待郎君的上官与同僚，替他结一位举荐人', fx: '私库-60 · 举荐人+1 · 官眷往来+2', cost: 2, ph: [1, 2], icon: 'mdi:glass-wine', need: S.me.zi >= 60 ? '' : '私库不足' });
    if (lordOn() && C && (C.path === 'wu' || C.post === 'wai')) a.push({ id: 'zizhu', n: C.path === 'wu' ? '资助军粮' : '资助地方赈济', d: C.path === 'wu' ? '以私库购粮犒军，士兵感念主母' : '以私库补郎君任上赈济之用', fx: '私库-100 · ' + (C.path === 'wu' ? '士兵忠诚+8 军功+5' : '民望+5 政绩+1'), cost: 1, ph: [0, 1, 2], icon: 'mdi:sack', need: S.me.zi >= 100 ? '' : '私库不足' });
    if (lordOn() && C && S.flags.jianju !== S.year && S.clans[S.natal] && S.clans[S.natal].rel >= 40) a.push({ id: 'jianju', n: '修书请本家举荐郎君', d: '托' + CLAN_MIN[S.natal][0] + '家阿父阿兄在台城替郎君说话（姻亲之助 ' + carKin(S) + '）', fx: '私库-50 · 本家往来-4 · 本年升迁大增', cost: 1, ph: [0, 1, 2], icon: 'mdi:email-seal-outline', need: S.me.zi >= 50 ? '' : '私库不足' });
    a.push({ id: 'huiqing', n: '在府中设宴遍请诸家', d: '开正堂、请诸家主母女眷赏花饮宴；诸院妾室也要出来见客', fx: '私库-120 · 诸家往来+3 贤名+2 · 郎君结举荐人 · 妾室或借机出风头', cost: 3, ph: [1, 2], icon: 'mdi:silverware-fork-knife', need: S.me.zi >= 120 ? '' : '私库不足一百二十缗' });
    a.push({ id: 'xin', n: '修书回本家', d: '给' + CLAN_MIN[S.natal][0] + '家阿父阿母写一封家书，说说近况', fx: '本家往来+3 · 也可亲往' + CLAN_MIN[S.natal][0] + '氏府与家人叙话', cost: 1, ph: [0, 1, 2], icon: 'mdi:email-outline' });
    a.push({ id: 'yang', n: '延医调养', d: '请医者入正寝诊脉开方，温补调理（女君体魄 ' + meHp() + '）', fx: '私库-40 · 体魄+10', cost: 1, ph: [0, 1, 2], icon: 'mdi:medical-bag', need: S.me.zi >= 40 ? '' : '私库不足四十缗' });
    if (S.me.age >= 55 && homeKids().some(function (k) { return k.father != null; })) a.push({ id: 'dingxing', n: '受孙辈晨昏定省', d: '孙儿孙女排着队来请安，奶声奶气地背新学的诗', fx: '体魄+2 · 其父母亲近+2 · 贤名+1', cost: 1, ph: [0, 3], icon: 'mdi:human-male-child' });
    if (S.me.age >= 60) a.push({ id: 'jiaxun', n: '口授家训', d: '召儿孙齐聚正寝，口授一生持家之道，令长孙笔录成卷', fx: '贤名+3 · 儿女亲近+2 · 每年一次', cost: 2, ph: [1, 2], icon: 'mdi:script-text-outline', need: S.flags.jiaxun === S.year ? '今岁已训' : '' });
    a.push({ id: 'n:none', n: '闭门焚香', d: '掩了院门焚香夜读，不问郎君宿处', fx: '定今旬夜事 · 威望+1', cost: 1, ph: [2, 3], night: true, icon: 'mdi:candle' });
  }
  if (at === 'langyuan' && lordHere && !S.flags.yishuang && !S.flags.vowBroken) {
    const can = concs().length === 0 && S.me.chong >= 65;
    a.push({ id: 'shi', n: '求一生一世一双人', d: '后院清净、两心相契时，请郎君许你此生不再纳妾', fx: '成则立誓：郎君不再纳妾 · 失宠则誓言难守', cost: 2, ph: [2, 3], icon: 'mdi:heart-multiple-outline', need: can ? '' : (concs().length ? '后院尚有妾室，可先在议事厅放妾出府' : '郎君之宠须≥65') });
  }
  if (at === 'langyuan' && lordHere) {
    a.push({ id: 'gy', n: '侍郎君晨起', d: '亲为郎君整冠理衣，送他出门', fx: '郎君之宠+2', cost: 1, ph: [0], icon: 'mdi:tshirt-crew-outline' });
    a.push({ id: 'xs', n: '亲送夜宵', d: '提一盏温酒、两碟果子，叩门相见', fx: '郎君之宠+3 · 若今夜未定，郎君或留', cost: 1, ph: [3], icon: 'mdi:food-variant' });
  }
  if (at === 'yishi') {
    const E = S.estate || {}, G0 = staffOf(S, 'guan'), M0 = staffOf(S, 'mei');
    if (lordOn() && S.lord.car && !S.lord.car.out) a.push({ id: 'qingtuo', n: '收受请托', d: '有人登门求郎君关照，奉上厚礼；收下便是一笔横财，也是一桩把柄（贪墨之记 ' + S.lord.car.tan + '）', fx: '私库+150 · 清望-2 · 贪墨之记+1', cost: 1, ph: [0, 1, 2], icon: 'mdi:cash-lock' });
    a.push({ id: 'tian', n: '置办田庄', d: '在会稽或吴兴添置一处田庄，秋收进项最丰（现有' + (E.tian || 0) + '处）', fx: '私库-300 · 田庄+1', cost: 2, ph: [0, 1], icon: 'mdi:sprout-outline', need: S.me.zi >= 300 ? '' : '私库不足三百缗' });
    a.push({ id: 'pu', n: '盘下铺面', d: '在建康东市盘一间铺面，按月有进项（现有' + (E.pu || 0) + '间）', fx: '私库-250 · 铺面+1', cost: 2, ph: [0, 1], icon: 'mdi:storefront-outline', need: S.me.zi >= 250 ? '' : '私库不足二百五十缗' });
    if (E.debt) a.push({ id: 'huan', n: '偿还家债', d: '尚欠' + E.debt + '缗，每月生息二分', fx: '以私库偿债，至多二百缗', cost: 1, ph: [0, 1], icon: 'mdi:cash-refund', need: S.me.zi >= 20 ? '' : '私库空空' });
    ['ke', 'chang', 'hou'].forEach(function (k) { if (E.liyue !== k) a.push({ id: 'liyue:' + k, n: '月例改为' + { ke: '克扣', chang: '常例', hou: '优厚' }[k], d: { ke: '每月省三十缗，但下人忠诚、诸院怨气逐月恶化', chang: '按旧例发放，不增不减', hou: '每月多支三十缗，下人忠心、诸院和气' }[k], fx: '长期生效', cost: 1, ph: [0, 1], icon: 'mdi:scale-balance' }); });
    if (G0) {
      a.push({ id: 'kao', n: '考问管家' + G0.name, d: '亲核账目，当面盘问（忠诚 ' + G0.zhong + '）', fx: '若有私弊则追回钱款，可撤换管家', cost: 2, ph: [0, 1], icon: 'mdi:account-search-outline' });
      a.push({ id: 'shang:guan', n: '赏管家' + G0.name, d: '赏一匹绢、几句好话，笼络人心', fx: '私库-30 · 忠诚+8', cost: 1, ph: [0, 1, 2], icon: 'mdi:gift-outline', need: S.me.zi >= 30 ? '' : '私库不足' });
    }
    if (M0) a.push({ id: 'shang:mei', n: '打点冰人' + M0.name, d: '请她吃茶，塞个红封（好感 ' + M0.hao + '）', fx: '私库-20 · 冰人好感+10 · 儿女说亲更体面', cost: 1, ph: [0, 1, 2], icon: 'mdi:account-heart-outline', need: S.me.zi >= 20 ? '' : '私库不足' });
    concs().forEach(function (p) {
      if (p.yu === 'jia') a.push({ id: 'jh:' + p.id, n: '接济' + p.call + '娘家', d: p.call + '一心为娘家谋利；遣人送些米粮钱帛过去', fx: '私库-40 · 合其所求，怨渐消', cost: 1, ph: [0, 1], icon: 'mdi:hand-heart-outline', need: S.me.zi >= 40 ? '' : '私库不足' });
      if (p.yu === 'wei' && S.flags.xieli !== p.id) a.push({ id: 'xl:' + p.id, n: '令' + p.call + '协理中馈', d: p.call + '图谋权位；分她一点管家之权，她便替你出力——若她心怀怨怼，也会借机中饱私囊', fx: '威望-3 · 合其所求', cost: 1, ph: [0, 1], icon: 'mdi:key-chain' });
    });
    concs().forEach(function (p) {
      a.push({ id: 'fang:' + p.id, n: '放' + p.call + '出府', d: '备一份嫁资，放她出府改适或归宗；' + (p.yuan < 40 ? '她或许乐意' : '她未必肯走'), fx: '私库-80 · 郎君或不悦 · 威望须≥45', cost: 2, ph: [0, 1], icon: 'mdi:door-open', need: S.me.wei >= 45 ? '' : '威望不足四十五，压不住' });
    });
    a.push({ id: 'guan', n: '召管事回话', d: '听各处管事报账回事，当面裁断', fx: '威望+3 私库+15', cost: 2, ph: [0, 1], icon: 'mdi:clipboard-text-outline' });
    a.push({ id: 'zuyi', n: '召集族中议事', d: '请族老与诸房子弟会议家事，定下规矩', fx: '威望+2 贤名+2' + (S.jia.alive !== false ? ' 阿家+2' : ''), cost: 3, ph: [1], icon: 'mdi:account-group' });
    if (concs().length) a.push({ id: 'ding', n: '定诸院月例', d: '当众核定各院月例，厚薄由你', fx: '威望+2 诸妾怨+2 私库+20', cost: 2, ph: [0, 1], icon: 'mdi:scale-balance' });
  }
  if (at === 'kufang') a.push({ id: 'zhong', n: '理中馈', d: S.flags.lostKey ? '库钥暂在别人手中，只能调阅账簿副本' : '亲点库房出入，核婢仆名籍与月例', fx: S.flags.lostKey ? '威望+1' : '威望+3 私库+' + (hasSk(S, 'z1') ? 50 : 25), cost: hasSk(S, 'z4') ? 2 : 3, ph: [0, 1], icon: 'mdi:abacus' });
  if (at === 'jiashu') {
    teachable().forEach(function (k) {
      const own = k.raise === 'me';
      a.push({ id: 'jiao:' + k.id, n: '亲教' + k.name, d: '志趣' + k.trait + ' · ' + (own ? '以' + WAYS[k.way].n + '之道' : momName(k.raise) + '所养，嫡母代课'), fx: own ? WAYS[k.way].d : '以礼法课之 · 贤名+3 其母怨+4', cost: 3, ph: [0, 1], icon: k.sex === '男' ? 'mdi:book-education-outline' : 'mdi:needle' });
    });
  }
  if (at === 'bishe' && alive('song')) a.push({ id: 'cha', n: '遣心腹婢暗查用度', d: '婢舍消息最灵，令心腹查西院、水阁月例去向', fx: '威望+3 宋氏怨+4 得线索', cost: 2, ph: [0, 1, 2], icon: 'mdi:magnify' });
  S.people.forEach(function (p) {
    if (p.status !== 'gone' && p.preg && p.home === at) a.push({ id: 'shou:' + p.id, n: '遣嬷嬷照看' + p.call, d: p.call + pregText(p.preg) + '，遣稳妥的老嬷嬷看着她的饮食', fx: '私库-20 ' + p.call + '怨-4 · 三月内多半能识破暗算', cost: 1, ph: [0, 1, 2], icon: 'mdi:shield-account-outline', need: guarded(p.id) ? '已有人照看' : '' });
  });
  const ra = routeOf(S.route) && routeOf(S.route).act;
  if (ra && at === ra.at) a.push({ id: ra.id, n: ra.n + '（' + routeOf(S.route).name + '）', d: ra.d, fx: ra.fx, cost: ra.cost, ph: ra.ph, icon: ra.icon });
  if (at === 'zhongting') a.push({ id: 'xun', n: '巡行诸院', d: '查各院洒扫门户、仆婢勤惰', fx: '威望+2', cost: 1, ph: [0, 1, 2], icon: 'mdi:walk' });
  if (at === 'shuzhai' && lordHere) {
    if (S.lord.car) {
      a.push({ id: 'ming', n: '劝郎君结交名士', d: '设清谈之会，请名士品题郎君', fx: '私库-40 · 清望+3', cost: 2, ph: [1, 2], icon: 'mdi:account-tie-voice-outline', need: S.me.zi >= 40 ? '' : '私库不足' });
      a.push({ id: 'qinz', n: '劝郎君勤于政务', d: '替郎君誊录文书、理清案牍', fx: '才干+2', cost: 2, ph: [0, 1], icon: 'mdi:file-document-edit-outline' });
      if (S.lord.car.susp >= 15) a.push({ id: 'tuibing', n: '劝郎君急流勇退', d: (S.lord.car.path === 'wu' ? '兵权太重，台城已生疑心；劝他主动交出部曲' : '外戚之势太盛；劝他辞让要职、避嫌自守'), fx: '圣眷+10 · 功绩-20', cost: 2, ph: [1, 2, 3], icon: 'mdi:shield-off-outline' });
    }
    a.push({ id: 'mo', n: '为郎君研墨', d: '陪郎君展卷，听他说些庄老玄言', fx: '郎君之宠+3', cost: 2, ph: [1, 2, 3], icon: 'mdi:fountain-pen-tip' });
    homeKids().filter(function (k) { return k.father == null && k.age >= 3; }).forEach(function (k) {
      a.push({ id: 'yin:' + k.id, n: '引' + k.name + '见郎君', d: '带' + k.name + '到书斋，背书问安，让郎君多看这孩子一眼（' + paName(paOf(k)) + '）', fx: '郎君之爱+4~7 · 不论嫡庶', cost: 1, ph: [1, 2], icon: 'mdi:human-male-child' });
    });
    concs().forEach(function (p) {
      a.push({ id: 'n:' + p.id, n: '劝郎君往' + p.call + '处', d: '以女君之体劝其雨露均沾；郎君未必肯听', fx: '定今旬夜事 · ' + p.call + '怨-3 贤名+2', cost: 1, ph: [2, 3], night: true, icon: 'mdi:flower-outline' });
    });
  }
  const cz = LOCS[at].clan;
  if (cz) {
    const far = MAPS[LOCS[at].map].only, natal = cz === S.natal, nm = CLAN_MIN[cz][0] + '氏';
    if (natal) a.push({ id: 'yan', n: '过本家叙谈', d: '携礼回本家，与叔母姊妹叙门第之谊', fx: '私库-40 威望+4 本家往来+3', cost: 3, ph: [0, 1, 2], icon: 'mdi:glass-wine' });
    const inv = (S.invites || []).find(function (v) { return v.c === cz && !v.done; });
    if (inv) a.push({ id: 'fy:' + cz, n: '赴' + nm + inv.n, d: inv.d + '（请帖本月有效）', fx: '私库-' + inv.li + ' · 席上之事难料：联句、斗富、相看儿女、结交官眷，也可能有人当众给你难堪', cost: 3, ph: [1, 2], icon: 'mdi:party-popper', need: S.me.zi >= inv.li ? '' : '贺礼不足' + inv.li + '缗' });
    if (!natal) a.push({ id: 'bai:' + cz, n: '投帖拜访' + nm, d: (far ? '远道登门，' : '') + '携礼拜见' + nm + '主母，叙两家之谊', fx: '私库-' + (far ? 60 : 30) + ' 威望+' + (far ? 3 : 1) + ' ' + nm + '往来+' + (far ? 10 : 5), cost: 2, ph: [0, 1, 2], icon: 'mdi:card-account-mail-outline' });
  }
  if (LOCS[at].palace) a.push({ id: 'chao', n: '入宫朝见太后', d: '以命妇之礼拜见褚太后，陈说家中儿女', fx: '威望+5 贤名+2', cost: 3, ph: [0, 1], icon: 'mdi:crown-outline' });
  if (LOCS[at].royal) a.push({ id: 'ye:' + at, n: '拜谒王妃', d: '携礼拜见' + LOCS[at].royal + '王妃，叙宗室与本家之谊', fx: '私库-50 威望+3 郎君之宠+2', cost: 2, ph: [0, 1, 2], icon: 'mdi:chess-queen' });
  if (at === 'qingxi') a.push({ id: 'qx', n: '赴青溪游宴', d: '与诸家女眷曲水流觞，联句赏花', fx: '贤名+1 诸家往来+2 私库-20', cost: 3, ph: [1], icon: 'mdi:glass-cocktail' });
  if (at === 'citang') a.push({ id: 'mx:ji', n: '洒扫祠堂，上香祭祖', d: '亲自为列祖上香，替郎君与儿女祈福', fx: '贤名+2 · 阿家+1', cost: 1, ph: [0, 1], icon: 'mdi:candle' });
  if (at === 'majiu') a.push({ id: 'mx:che', n: '吩咐备车', d: '让马夫备好牛车，出府时有个说辞', fx: '本旬出府阿家不怪', cost: 1, ph: [0, 1, 2], icon: 'mdi:carriage', need: S.walk.che ? '车已备好' : '' });
  if (at === 'houyuan') a.push({ id: 'mx:yuan', n: '带孩子们在后园游玩', d: '放纸鸢、荡秋千，难得的闲时光', fx: '诸幼儿亲近+2', cost: 2, ph: [1, 2], icon: 'mdi:kite' });
  if (at === 'changgan') a.push({ id: 'sz', n: '长干施粥', d: '设棚施粥，周济坊中贫户', fx: '贤名+3 私库-30', cost: 2, ph: [0, 1], icon: 'mdi:pot-steam-outline' });
  if (at === 'zhuque') a.push({ id: 'feng', n: '桥头听风闻', d: '遣婢在朱雀航茶肆打听朝野近事', fx: '威望+1 · 知时局', cost: 1, ph: [1, 2], icon: 'mdi:ear-hearing' });
  if (at === 'xinting') a.push({ id: 'xt', n: '新亭送别', d: '为出镇的世交子弟江亭饯行', fx: '威望+2 一家往来+3', cost: 2, ph: [0, 1], icon: 'mdi:ferry' });
  if (at === 'waguansi') a.push({ id: 'xiang', n: '进香礼佛', d: '在殿前拈香，为阿家与儿女祈福', fx: '贤名+2 私库-10', cost: 2, ph: [0, 1], icon: 'mdi:hands-pray' });
  if (at === 'qinglou') {
    if (lordOn() && S.flags.lordLou && S.turn - S.flags.lordLou <= 3) a.push({ id: 'lou:xun', n: '去楼里把郎君接回', d: '郎君宿在青楼未归；女眷亲往，是给他台阶，也是打他的脸', fx: '宠高则郎君赧然而归（宠+、威望+），宠低则当众翻脸（宠−、贤名−）', cost: 2, ph: [0, 1, 2, 3], icon: 'mdi:account-arrow-left-outline' });
    const LO = lou(), su = LO.su;
    a.push({ id: 'lou:bao', n: '向鸨母花三娘打听', d: '花三娘迎来送往二十年，建康城里哪家的事她不知道（好感 ' + LO.bao.hao + '）', fx: '私库-40 · 得某人秘事或诸家动静 · 好感越高消息越准', cost: 1, ph: [1, 2, 3], icon: 'mdi:account-tie-woman', need: S.me.zi >= 40 ? '' : '私库不足' });
    if (su.stage === 1 && !su.gone) {
      a.push({ id: 'lou:su', n: su.met ? '再访沈素娥' : '会一会沈素娥', d: '郎君心上的那个人。去看看她是怎样的女子', fx: '探其心意 · 其对你好感随你威望贤名而定', cost: 2, ph: [1, 2], icon: 'mdi:account-music' });
      if (su.met) {
        if (!S.flags.yishuang && su.hao >= 40) a.push({ id: 'lou:su:in', n: '许沈素娥入府', d: '由你出面替她赎身，做个顺水人情', fx: '私库-200 · 宠+8 · 素娥入府，念你成全', cost: 2, ph: [1, 2], icon: 'mdi:home-heart', need: S.me.zi >= 200 ? '' : '私库不足' });
        a.push({ id: 'lou:su:go', n: '赠金请她离开建康', d: '给她一笔钱，请她远走他乡', fx: '私库-200 · 素娥离去 · 郎君若知道则宠大降', cost: 2, ph: [1, 2], icon: 'mdi:ferry', need: S.me.zi >= 200 ? '' : '私库不足' });
        if (!su.friend && su.hao >= 55) a.push({ id: 'lou:su:you', n: '与沈素娥结为知交', d: '她并非贪恋富贵之人；与其为敌，不如为友', fx: '郎君留宿青楼减半 · 她会劝郎君回家 · 宠逐月+1', cost: 2, ph: [1, 2], icon: 'mdi:handshake-outline' });
      }
    }
    a.push({ id: 'lou:ting', n: '易男装入楼听曲', d: '换一身男装混进雅座，听歌伎与恩客闲谈——各家秘事，此处最灵', fx: '或得世家秘闻、或识破妾室底细 · 若被认出则贤名大损', cost: 2, ph: [2, 3], icon: 'mdi:drama-masks' });
    a.push({ id: 'lou:shu', n: '为一位歌伎赎身放良', d: '有个被鸨母逼着接客的小娘子，跪在廊下求你', fx: '私库-150 · 贤名+5 · 或得一位知恩图报的耳目', cost: 2, ph: [1, 2], icon: 'mdi:lock-open-variant-outline', need: S.me.zi >= 150 ? '' : '私库不足一百五十缗' });
    if (lordOn() && !S.flags.yishuang && concs().length < 6) a.push({ id: 'lou:na', n: '替郎君赎一位名伎入府', d: '郎君常来听她的曲。你替他赎身迎入府中，她便是承你之情的人', fx: '私库-220 · 宠+6 · 新妾入府（感念女君）', cost: 2, ph: [1, 2], icon: 'mdi:account-music-outline', need: S.me.zi >= 220 ? '' : '私库不足二百二十缗' });
  }
  if (at === 'yahang') {
    const A = auction();
    A.lots.forEach(function (lot, i) {
      if (lot.sold) return;
      a.push({ id: 'pm:' + i + ':1', n: '竞拍' + lot.n + '（稳出价）', d: lot.d + ' · 底价' + lot.base + '缗，' + CLAN_MIN[lot.rival][0] + '家管事也盯着', fx: '出价' + Math.round(lot.base * 1.2) + '缗 · 约五成可得', cost: 1, ph: [0, 1], icon: 'mdi:gavel', need: S.me.zi >= Math.round(lot.base * 1.2) ? '' : '私库不足' });
      a.push({ id: 'pm:' + i + ':2', n: '竞拍' + lot.n + '（志在必得）', d: '当众加价压过' + CLAN_MIN[lot.rival][0] + '家，难免结下梁子', fx: '出价' + Math.round(lot.base * 1.8) + '缗 · 九成可得 · ' + CLAN_MIN[lot.rival][0] + '家往来-3', cost: 1, ph: [0, 1], icon: 'mdi:gavel', need: S.me.zi >= Math.round(lot.base * 1.8) ? '' : '私库不足' });
    });
    if (!A.lots.some(function (l) { return !l.sold; })) a.push({ id: 'pm:none', n: '本月拍品已尽', d: '下月朔日再开市', fx: '—', cost: 1, ph: [0], icon: 'mdi:gavel', need: '本月拍品已尽，下月再来' });
  }
  if (at === 'dongshi') a.push({ id: 'mai', n: '置办绢帛', d: '采买吴绫蜀锦，分赏各院', fx: '私库-30 诸妾怨-2', cost: 2, ph: [1], icon: 'mdi:shopping-outline' });
  if (at === 'taoyedu') a.push({ id: 'you', n: '泛舟秦淮', d: '雇一叶小舟顺流看柳，散一散心', fx: '贤名-1 · 心自宽', cost: 2, ph: [1, 2], icon: 'mdi:rowing' });
  staffActs(hs).forEach(function (o) { a.push(o); });
  a.forEach(function (o) {
    let why = o.need || '';
    if (!why && o.ph && o.ph.indexOf(ph) < 0) why = '须' + o.ph.map(function (i) { return PH[i]; }).join('/') + '时';
    if (!why && o.night && w.ye) why = '今旬夜事已定';
    if (!why && !o.night && o.id !== 'ev' && w.did[o.id]) why = '本旬已行';
    if (!why && o.cost > w.left) why = '时辰不足';
    if (!why && S.ended) why = '一生已尽';
    o.why = why;
  });
  return a;
}
function doAct(id) {
  if (T) { toast('正与' + T.a.n + '叙话，请先告退'); return; }
  const o = actsHere().find(function (x) { return x.id === id; });
  if (!o || o.why) return;
  if (id === 'ev') { location.href = 'event.html'; return; }
  if (id === 'ye:book') { location.href = 'estate.html'; return; }
  const stamp = shiNow(), res = [];
  if (o.night) {
    S.walk.ye = id.slice(2);
    const p = P(S, S.walk.ye);
    if (S.walk.ye === 'me') res.push('你遣婢往书斋传话，请郎君今夜过正寝。');
    else if (S.walk.ye === 'kid') res.push('今夜留在正寝，陪儿女灯下温书。');
    else if (S.walk.ye === 'none') res.push('你吩咐掩了院门，今夜焚香独坐。');
    else if (p) res.push('你劝郎君今夜往' + p.call + '处去。郎君含笑不语。');
  } else {
    S.walk.did[id] = true;
    if (id === 'ye:xun') { const ya = yeAsset(S.walk.at); ya.cond = Math.min(100, ya.cond + 5); ya.mgr.loyal = Math.min(100, ya.mgr.loyal + 3); res.push('你亲至' + ya.name + '，' + ya.mgr.name + '捧着账簿一一回话，底下人见女君亲来，做事也勤谨了几分（屋舍+5 管事忠心+3）。'); } else if (id.indexOf('sf:') === 0) staffDo(id, res); else if (id.indexOf('mx:') === 0) mudDo(id, res); else dayAct(id, res);
    if ((id === 'li' || id.indexOf('yishi') === 0) && S.mud && S.mud.wear === 'ziyi') { S.me.wei = clamp(S.me.wei + 1); res.push('一身绛紫礼服，阶下众人愈发敛容（威望+1）。'); }
  }
  S.walk.left -= o.cost;
  nightCheck();
  const sg = skGain(S, id, o.cost);
  if (sg) { res.push('<span class="text-dai">' + sg + '</span>'); toast(sg); }
  res.forEach(function (x) { walkLog(stamp, x); });
  saveGame(S);
  renderAll();
  checkEnd();
}

/* ===== 渲染：舆图 · 时辰 · 所在 ===== */
let TAB = 'place';
const TAB_CLS = 'px-3 py-1.5 rounded-[3px] flex items-center gap-1';
/* 「院落」页签：总览状态下回到所在院落，否则仅切换页签 */
function placeTab() { setTab('place'); renderPlace(); }
function setTab(t) {
  // 郎君、囊箧以弹窗呈现
  if (t === 'lord' || t === 'bag') { const m = document.getElementById(t + 'Mask'); m.classList.remove('hidden'); m.classList.add('flex'); return; }
  TAB = t;
  ['place'].forEach(function (k) {
    const p = document.getElementById('pane-' + k);
    if (!p) return;
    p.classList.toggle('hidden', k !== t);
    document.getElementById('tab-' + k).className = TAB_CLS + (k === t ? ' bg-ink text-paper-light' : ' hover:bg-ink/10');
  });
}
function openMask(id) { const m = document.getElementById(id); if (id === 'bagMask') renderBag(); if (id === 'lordMask') renderLordPane(); m.classList.remove('hidden'); m.classList.add('flex'); }
function closeMask(id) { const m = document.getElementById(id); m.classList.add('hidden'); m.classList.remove('flex'); }
function renderAiPill() {
  const c = aiCfg();
  document.getElementById('aiPill').innerHTML = aiReady(c)
    ? '<a href="home.html#ai" title="叙话使用真实 AI；点此修改配置" class="text-[12px] px-2 py-1 rounded-[3px] bg-dai/15 text-dai flex items-center gap-1"><iconify-icon icon="mdi:robot-outline"></iconify-icon>墨灵 AI · ' + String(c.model).slice(0, 22) + '</a>'
    : '<a href="home.html#ai" title="点此前往启卷页配置 AI" class="text-[12px] px-2 py-1 rounded-[3px] bg-zhu/10 text-zhu flex items-center gap-1"><iconify-icon icon="mdi:robot-off-outline"></iconify-icon>AI 未配置 · 叙话为模拟</a>';
}
function renderClock() {
  // 时辰栏由 React 公共组件 ClockBar 渲染；以本页内存中的行程为准
  window.__wuyi.clock({ date: dateStr(S), left: S.walk.left });
}
/* ===== 府中舆图：查看全府（选中院落）与执行当前行动（所在地）合一 ===== */
/* SEL：选中的院落；null 即「后宅 · 全府总览」。
 * 状态写入地址（?sel= / ?view=all），从人物详情、位份册等页面返回时恢复原上下文。 */
const Q0 = new URLSearchParams(location.search);
// 主界面即所在场景；舆图另以弹窗查看
let SEL = LOCS[Q0.get('sel')] ? Q0.get('sel') : S.walk.at;
/* 院落详情以弹窗呈现：点地点打开，关闭即回全府总览 */
let PLACE_OPEN = SEL !== null;
function closePlace() {
  // 自舆图点开的院落卡：合上后回到舆图
  const mp = document.getElementById('mapPop'), back = mp && !mp.classList.contains('hidden');
  showOverview();
  if (back) openMap();
}
/* 府中舆图弹窗 */
function openMap() {
  if (T) { toast('正与' + T.a.n + '叙话，请先告退'); return; }
  VIEW = LOCS[S.walk.at].map;
  const m = document.getElementById('mapPop'); m.classList.remove('hidden'); m.classList.add('flex');
  renderMap();
}
function closeMap() { const m = document.getElementById('mapPop'); if (m) { m.classList.add('hidden'); m.classList.remove('flex'); } }
/* 当前展开的舆图分卷：总览 → 府中；行动定位 → 选中地点所在分卷 */
let VIEW = SEL === null ? 'fu' : LOCS[SEL].map;
function setMapView(m) { if (MAPS[m]) { VIEW = m; renderMap(); } }
function keepCtx() {
  try { history.replaceState(null, '', 'schedule.html' + (SEL === null ? '?view=all' : (SEL !== S.walk.at ? '?sel=' + SEL : ''))); } catch (e) {}
}
function selPlace(id) {
  if (!LOCS[id]) return;
  SEL = id;
  PLACE_OPEN = true;
  VIEW = LOCS[id].map;
  if (id === S.walk.at) closeMap();
  keepCtx();
  renderMap();
  renderPlace();
}
/* 回后宅：进入全府总览，不定位到某个地点 */
/* 舆图志：全部分卷、地点、规则与人物，皆由舆图数据生成 */
function showAtlas(open) {
  const m = document.getElementById('atlasMask');
  if (open === false) { m.classList.add('hidden'); m.classList.remove('flex'); return; }
  const r = route('zhengyuan');
  const tag = function (x, c) { return '<span class="text-[10.5px] px-1 rounded-[2px] ' + c + '">' + x + '</span>'; };
  document.getElementById('atlasBody').innerHTML = Object.keys(MAPS).map(function (mk) {
    const M = MAPS[mk], ids = Object.keys(LOCS).filter(function (k) { return LOCS[k].map === mk; });
    return '<section class="mb-5"><div class="flex items-center gap-2 border-b border-dashed border-ink/20 pb-1"><iconify-icon icon="' + M.icon + '" class="text-[20px] text-zhu"></iconify-icon><b class="font-kai text-[20px]">' + M.name + '</b><span class="text-[12px] text-ink-400">' + M.cap + ' · ' + ids.length + '处</span>' + (M.only ? tag('唯可拜访世家', 'bg-zhu/10 text-zhu ml-auto') : '') + '</div>' +
      '<p class="mt-1.5 text-[13px] text-ink-600 leading-relaxed">' + M.desc + '</p><div class="mt-2 grid grid-cols-2 gap-1.5">' + ids.map(function (id) {
        const L = LOCS[id], ppl = NPCS.filter(function (x) { return x.at === id; }).map(npcName), d = r.d[id];
        const kind = L.palace ? tag('内廷', 'bg-jin/20 text-jin') : L.royal ? tag('宗室', 'bg-jin/20 text-jin') : L.clan ? tag(L.clan === S.natal ? '本家' : '世家', 'bg-dai/15 text-dai') : (mk === 'fu' ? '' : tag('城中', 'bg-ink/10 text-ink-600'));
        return '<button onclick="showAtlas(false);selPlace(\'' + id + '\')" class="text-left p-2 rounded-[3px] border border-ink/10 bg-paper/60 hover:border-zhu">' +
          '<span class="flex items-center gap-1"><iconify-icon icon="' + L.icon + '" class="text-zhu"></iconify-icon><b class="font-kai text-[15px]">' + L.name + '</b>' + kind + '<span class="ml-auto text-[10.5px] text-ink-400">' + (isFinite(d) ? '距正寝' + cn(d) + '时' : '') + '</span></span>' +
          '<span class="block text-[11.5px] text-ink-600 leading-snug mt-0.5">' + L.sub + (L.block ? ' · <span class="text-zhu">' + L.block + '</span>' : '') + '</span>' +
          (ppl.length ? '<span class="block text-[11px] text-dai mt-0.5">可叙话：' + ppl.join('、') + '</span>' : '') + '</button>';
      }).join('') + '</div></section>';
  }).join('') + '<section class="text-[12px] text-ink-600 leading-relaxed border-t border-dashed border-ink/20 pt-3"><b class="text-ink">规则</b><br>· 每旬十二时辰，旬初自寝阁出发；酉时府中来催、亥时坊门闭、子时犯夜；移步按最短路程耗时，跨卷须经府门、新亭等出口。<br>· 首次出府阿家之意-2；台城外朝、石头城女眷不得入；崇德宫须威望≥60。<br>· 吴郡、会稽唯可投帖拜访世家：远道拜访往来+10、威望+3；建康城中拜访往来+5。<br>· 与世家主母叙话影响两家往来；与太后、王妃叙话增威望与郎君体面。<br>· 世家往来每月回落一点（本家回落至60，余家至45），须常走动；世交送节礼、通好替郎君说话，嫌隙则生流言、或上门问罪。</section>';
  m.classList.remove('hidden'); m.classList.add('flex');
}
function showOverview(closeResult) {
  if (closeResult) { const m = document.getElementById('resultMask'); m.classList.add('hidden'); m.classList.remove('flex'); }
  // 「回府中」即回到所在场景
  SEL = S.walk.at;
  PLACE_OPEN = true;
  VIEW = LOCS[S.walk.at].map;
  closeMap();
  if (TAB !== 'place') setTab('place');
  keepCtx();
  renderMap();
  renderPlace();
}
function overviewHtml() {
  const w = S.walk, ei = evInfo();
  const ids = Object.keys(LOCS).filter(function (id) { return !LOCS[id].out; });
  let h = '<div class="' + CARD + '"><div class="flex items-center gap-2"><iconify-icon icon="mdi:home-group" class="text-[22px] text-zhu"></iconify-icon><b class="font-kai text-[22px]">后宅 · 全府总览</b>' +
    '<button onclick="selPlace(\'' + w.at + '\')" class="ml-auto text-[12px] text-ink-400 hover:text-zhu flex items-center gap-1"><iconify-icon icon="mdi:crosshairs-gps"></iconify-icon>回所在 · ' + LOCS[w.at].name + '</button></div>' +
    '<p class="mt-1 text-[12px] text-ink-600">诸院人物与当日在办一览。点院落查看详情；须亲至方可叙话行事。</p></div>';
  h += '<div class="' + CARD + ' !p-1.5">' + ids.map(function (id) {
    const L = LOCS[id], rs = residents(id), ms = matters(id), now = here(id), on = id === w.at, evHere = ei && ei.m.loc === id;
    return '<button onclick="selPlace(\'' + id + '\')" class="w-full text-left p-2 rounded-[3px] hover:bg-ink/5 flex gap-2">' +
      '<iconify-icon icon="' + L.icon + '" class="mt-[2px] text-[18px] ' + (on ? 'text-jin' : 'text-zhu') + '"></iconify-icon>' +
      '<span class="flex-1 min-w-0"><span class="flex items-center gap-1.5"><b class="font-kai text-[16px]">' + L.name + '</b><span class="text-[11px] text-ink-400">' + L.sub + '</span>' +
      (on ? '<span class="text-[10.5px] px-1 rounded-[2px] bg-ink text-paper-light">女君在此</span>' : '') +
      (evHere ? '<span class="text-[10.5px] px-1 rounded-[2px] ' + (ei.pend ? 'bg-zhu text-paper-light' : 'border border-zhu text-zhu') + '">有事</span>' : '') +
      '<span class="ml-auto text-[11px] text-dai">' + (now.length ? '此刻' + now.length + '人' : '') + '</span></span>' +
      (rs.length ? '<span class="block text-[12px] text-ink-600 truncate">常驻：' + rs.map(function (r) { return r.n; }).join('、') + '</span>' : '') +
      (ms.length ? '<span class="block text-[11.5px] text-ink-400 truncate">' + ms[0] + '</span>' : '') + '</span></button>';
  }).join('') + '</div>';
  h += '<div class="' + CARD + '"><p class="text-[12px] text-ink-400 tracking-widest flex items-center gap-1"><iconify-icon icon="mdi:bullhorn-variant-outline"></iconify-icon>宅中风闻</p><ul class="mt-1 text-[12px] leading-relaxed text-ink-600">' +
    ((S.log || []).slice(0, 6).map(function (l) { return '<li><span class="text-ink-400">' + l.t + '</span> ' + l.x + '</li>'; }).join('') || '<li>宅中尚无风闻。</li>') + '</ul></div>';
  return h;
}
/* 院落常驻（原后宅「此间人物」） */
function residents(cid) {
  const r = [];
  if (cid === 'beitang' && S.jia.alive !== false) r.push({ n: S.jia.name + '太夫人', t: '阿家', c: 'bg-jin' });
  if (cid === 'qinge') r.push({ n: meName(S), t: '女君', c: 'bg-zhu' });
  if (cid === 'langyuan' && lordOn()) r.push({ n: S.lord.name, t: '郎君', c: 'bg-ink' });
  if (cid === 'shuzhai' && lordOn()) r.push({ n: S.lord.name, t: '郎君', c: 'bg-ink' });
  S.people.forEach(function (p) { if (p.home === cid && p.status !== 'gone') r.push({ n: p.call, t: RANKS[p.rank], c: p.status === 'yuan' ? 'bg-zhu-light' : 'bg-dai' }); });
  homeKids().forEach(function (k) { if (kidHome(k) === cid) r.push({ n: k.name, t: k.title, c: 'bg-ink-400' }); });
  return r;
}
/* 院落当日在办（原后宅） */
function matters(cid) {
  const song = P(S, 'song'), tao = P(S, 'tao'), ying = P(S, 'ying'), man = P(S, 'man');
  const m = [];
  if (cid === 'beitang' && S.jia.alive === false) {
    m.push('阿家已逝，北堂设灵位，女君晨昏一炷香');
  } else if (cid === 'beitang') {
    m.push(S.me.jia >= 55 ? '阿家晨起诵经，命人留女君共进朝食' : '阿家晨起诵经，女君定省未至，侍婢已问了两回');
    if (K(S, 'hu')) m.push('阿虎每日辰时来北堂问安，阿家常赐果饵');
  }
  if (cid === 'zhengyuan') {
    m.push('受妾媵晨省：诸妾辰初列于阶下');
    const homeK = S.kids.filter(function (k) { return k.alive !== false && !k.away && k.raise === 'me'; });
    m.push(homeK.length ? homeK.slice(0, 2).map(function (k) { return k.name + (k.age < 6 ? '在乳母怀中咿呀学语' : (k.sex === '女' ? '学针黹' : '临《急就章》')); }).join('，') : '正寝膝下尚空，东耳房的乳母之室犹自空置');
    if (S.flags.huWithMe) m.push('阿虎已移入正寝，由嫡母亲自教养');
  }
  if (cid === 'qinge') {
    m.push(S.flags.lastNight === '郎君宿于正寝' ? '昨夜郎君宿在此处，枕边还留着他的麈尾' : '妆台前灯花结了两回，侍婢说是喜兆');
    if (S.me.preg) m.push('女君' + pregText(S.me.preg) + '，帐中添了安神的香' + (guarded('me') ? '；心腹日夜守在门外' : ''));
  }
  if (cid === 'langyuan') m.push(lordOn() ? '侍童在廊下煮茶，郎君的鹤氅挂在檐下' : '郎君已逝，寝院闭锁，只留老仆洒扫');
  if (cid === 'yishi') m.push('管事们候在廊下，账簿堆了半案' + (S.flags.lostKey ? '；只是库钥不在你手，回话的人眼神闪烁' : ''));
  if (cid === 'shuzhai' && !lordOn()) {
    m.push('郎君已逝，书斋尘封，唯余旧日麈尾挂在壁上');
  } else if (cid === 'shuzhai') {
    m.push('郎君' + (S.lord.hobby || '与名士清谈'));
    m.push('昨夜当夕：' + (S.flags.lastNight || '郎君独宿书斋'));
  }
  if (cid === 'xiyuan' && song) {
    m.push(song.yuan >= 60 ? '宋氏闭门不出，西院灯火至三更' : (K(S, 'hu') ? '宋氏督阿虎习字，遣婢送羹往书斋' : '宋氏遣婢送羹往书斋，又往北堂为阿家捶腿'));
    if (S.flags.songBan) m.push('宋氏禁足中，月例减半');
  }
  if (cid === 'shuige' && tao) m.push(tao.preg ? '桃叶养胎，医者每三日一诊脉' : '桃叶调筝唱《桃叶歌》，郎君昨日赐锦一端');
  if (cid === 'dongxiang' && ying) {
    m.push(ying.yuan >= 50 ? '阿蕖写家书三封，皆封缄未发' : '阿蕖临王右军帖，手稿堆满几案');
    if (S.flags.yingAlly) m.push(K(S, 'heng') ? '阿蕖午后往正寝教阿蘅书法' : '阿蕖午后往正寝，与女君同理家事');
  }
  if (cid === 'bishe') {
    if (man && man.status === 'gone') m.push('阿蛮已遣往会稽庄园，婢舍少了一人');
    else if (man && man.rank >= 1) m.push('阿蛮已得幸为御婢，众婢私语不休');
    else if (man) m.push('阿蛮浣衣至午，宋氏又遣人来唤');
    m.push('本月婢仆名籍待女君点检');
  }
  if (LOCS[cid] && LOCS[cid].palace) m.push(S.me.wei >= 60 ? '女君已有命妇之望，可入宫朝见' : '女君威望' + S.me.wei + '，须≥60方得入宫');
  if (LOCS[cid] && LOCS[cid].royal) m.push(LOCS[cid].royal + '府邸 · 宗室门第，拜谒可增郎君体面');
  const cz = LOCS[cid] && LOCS[cid].clan;
  if (cz) {
    const r = S.clans[cz] ? S.clans[cz].rel : 45;
    m.push((cz === S.natal ? '本家 · ' : '') + '两家往来 ' + r + '（' + (r >= 70 ? '亲厚' : r >= 55 ? '和睦' : r >= 40 ? '寻常' : '疏远') + '）');
    if (MAPS[LOCS[cid].map].only) m.push('远在' + MAPS[LOCS[cid].map].name + '，此行唯可投帖拜访');
  }
  if (cid === 'kufang') {
    m.push(S.flags.lostKey ? '库房钥匙暂在宋氏手中，女君须候阿家发还' : '库钥在女君手。本月绢帛米粮出入待核');
  }
  if (cid === 'jiashu') {
    const pupils = homeKids().filter(function (k) { return k.sex === '男' && k.age >= 6 && k.age < 16; });
    m.push(pupils.length ? '塾师虞先生授《孝经》《论语》，' + pupils.map(function (k) { return k.name; }).join('、') + '同席' : '家塾尚无学童，塾师虞先生暂为郎君校书');
  }
  return m;
}
function renderOvBtn() {
  const b = document.getElementById('btnOverview');
  if (b) b.className = 'shrink-0 px-2.5 py-1 rounded-[3px] border text-[13px] flex items-center gap-1 ' + (SEL === null ? 'bg-ink text-paper-light border-ink' : 'border-ink/30 hover:bg-ink/10');
}
/* 宅事所在：已发（待决）或风声已起（下一桩） */
function evInfo() {
  const id = pickEvent(S), m = id ? metaOf(id) : null;
  return m ? { m: m, pend: !!S.pending } : null;
}
const MAP_BG = {
  fu: '<rect x="3" y="2.5" width="86" height="95" fill="rgba(246,239,223,0.55)" stroke="#4a4236" stroke-width="2" stroke-dasharray="7 3" vector-effect="non-scaling-stroke"/>',
  jk: '<path d="M0 70 C 20 60, 40 72, 60 66 S 90 50, 100 56" stroke="rgba(63,90,86,0.2)" stroke-width="16" fill="none" vector-effect="non-scaling-stroke"/>' +
    '<path d="M0 8 C 5 40, 2 70, 6 100" stroke="rgba(63,90,86,0.25)" stroke-width="26" fill="none" vector-effect="non-scaling-stroke"/>' +
    '<rect x="38" y="2" width="28" height="20" fill="none" stroke="#a89a80" stroke-width="1.5" vector-effect="non-scaling-stroke"/>',
  wu: '<path d="M0 80 C 25 70, 50 85, 75 72 S 95 60, 100 64" stroke="rgba(63,90,86,0.2)" stroke-width="14" fill="none" vector-effect="non-scaling-stroke"/><ellipse cx="80" cy="22" rx="16" ry="10" fill="rgba(63,90,86,0.12)"/>',
  ye: '<path d="M0 50 C 25 44, 50 56, 75 48 S 95 40, 100 44" stroke="rgba(63,90,86,0.15)" stroke-width="10" fill="none" vector-effect="non-scaling-stroke"/>',
  kj: '<path d="M0 30 L 12 12 L 22 24 L 34 6 L 48 22 L 60 10 L 72 20 L 86 4 L 100 18" stroke="rgba(74,66,54,0.25)" stroke-width="2" fill="none" vector-effect="non-scaling-stroke"/>' +
    '<path d="M100 40 C 80 50, 70 45, 55 70 S 30 90, 0 88" stroke="rgba(63,90,86,0.2)" stroke-width="12" fill="none" vector-effect="non-scaling-stroke"/>'
};
function renderMap() {
  const w = S.walk, r = route(w.at), ei = evInfo();
  const inV = function (id) { return LOCS[id].map === VIEW; };
  const local = EDGES.filter(function (e) { return inV(e[0]) && inV(e[1]); });
  const seen = {};
  const cross = EDGES.filter(function (e) { return inV(e[0]) !== inV(e[1]); }).map(function (e) { return inV(e[0]) ? e : [e[1], e[0], e[2]]; })
    .filter(function (e) { const k = e[0] + '>' + LOCS[e[1]].map; if (seen[k]) return false; seen[k] = 1; return true; });
  // 跨卷出口：画在本卷地点旁，点击即切到相邻分卷并选中对方地点
  const gi = {};
  cross.forEach(function (e) { const k = e[0] + '>' + LOCS[e[1]].map; if (!(k in gi)) gi[k] = Object.keys(gi).filter(function (x) { return x.indexOf(e[0] + '>') === 0; }).length; });
  const gate = function (e) { const a = LOCS[e[0]], n = gi[e[0] + '>' + LOCS[e[1]].map]; return { x: Math.min(90, Math.max(10, a.x + (a.x > 60 ? -6 : 14))), y: Math.max(4, Math.min(96, a.y + (a.y > 80 ? -9 : 9) - n * 7)) }; };
  let h = '<div class="absolute left-2 top-2 z-10 flex gap-1">' + Object.keys(MAPS).map(function (m) {
    const here = LOCS[w.at].map === m;
    return '<button onclick="setMapView(\'' + m + '\')" class="px-2 py-[3px] rounded-[3px] border text-[12px] flex items-center gap-1 ' + (m === VIEW ? 'bg-ink text-paper-light border-ink' : 'bg-paper-light/90 border-ink/25 hover:border-zhu') + '"><iconify-icon icon="' + MAPS[m].icon + '"></iconify-icon>' + MAPS[m].name + (here ? '<span class="w-1.5 h-1.5 rounded-full bg-zhu"></span>' : '') + '</button>';
  }).join('') + '</div>' +
    '<svg class="absolute inset-0 w-full h-full" viewBox="0 0 100 100" preserveAspectRatio="none">' + MAP_BG[VIEW] +
    local.map(function (e) {
      const a = LOCS[e[0]], b = LOCS[e[1]];
      return '<line x1="' + a.x + '" y1="' + a.y + '" x2="' + b.x + '" y2="' + b.y + '" stroke="' + (e[2] > 1 ? '#a8843f' : '#7a6f5e') + '" stroke-width="' + (e[2] > 1 ? 2 : 1.5) + '"' + (e[2] > 1 ? ' stroke-dasharray="5 4"' : '') + ' vector-effect="non-scaling-stroke"/>';
    }).join('') +
    cross.map(function (e) { const a = LOCS[e[0]], g = gate(e); return '<line x1="' + a.x + '" y1="' + a.y + '" x2="' + g.x + '" y2="' + g.y + '" stroke="#a8843f" stroke-width="1.5" stroke-dasharray="2 3" vector-effect="non-scaling-stroke"/>'; }).join('') + '</svg>' +
    '<div class="absolute right-[2%] bottom-[1%] text-[11px] tracking-[0.3em] text-dai font-kai">' + (VIEW === 'fu' ? CLAN_MIN[S.house][1] + CLAN_MIN[S.house][0] + '氏' : '') + MAPS[VIEW].cap + '</div>' +
    (MAPS[VIEW].only ? '<div class="absolute left-1/2 top-[8%] -translate-x-1/2 text-[12px] text-ink-400 tracking-widest">此地唯可拜访世家</div>' : '');
  local.forEach(function (e) {
    if (e[2] < 2) return;
    const a = LOCS[e[0]], b = LOCS[e[1]];
    h += '<span class="absolute -translate-x-1/2 -translate-y-1/2 px-1 rounded-[2px] bg-paper-light/90 text-[10px] text-jin border border-jin/40" style="left:' + ((a.x + b.x) / 2) + '%;top:' + ((a.y + b.y) / 2) + '%">' + cn(e[2]) + '时</span>';
  });
  cross.forEach(function (e) {
    const B = LOCS[e[1]], g = gate(e), cost = r.d[e[1]];
    h += '<button onclick="selPlace(\'' + e[1] + '\')" title="往' + MAPS[B.map].name + ' · ' + B.name + '（路程' + cn(e[2]) + '时）" style="left:' + g.x + '%;top:' + g.y + '%" class="absolute -translate-x-1/2 -translate-y-1/2 px-1.5 py-[2px] rounded-[2px] bg-paper-light/95 border border-dashed border-jin text-[11px] text-jin hover:bg-jin hover:text-paper-light flex items-center gap-1 whitespace-nowrap">' + MAPS[B.map].name + ' · ' + B.name + (isFinite(cost) && cost ? ' ' + cn(cost) + '时' : '') + '<iconify-icon icon="mdi:arrow-right"></iconify-icon></button>';
  });
  Object.keys(LOCS).filter(inV).forEach(function (id) {    const L = LOCS[id], on = id === w.at, sel = id === SEL && !on, ps = here(id), cost = r.d[id];
    const reach = !L.block && cost <= w.left;
    const cls = on ? 'bg-ink text-paper-light border-ink ring-4 ring-zhu/40' : (sel ? 'bg-paper-light border-zhu ring-2 ring-zhu shadow-md' : (L.block ? 'bg-paper-dark/80 border-ink/20 text-ink-400' : (reach ? 'bg-paper-light/95 border-ink/30 hover:border-zhu hover:shadow-md' : 'bg-paper-light/60 border-ink/15 text-ink-400')));
    const tag = on ? '在此' : (L.block ? '不可入' : (isFinite(cost) ? cn(cost) + '时' : ''));
    const names = ps.map(function (x) { return x.n; });
    const evHere = ei && ei.m.loc === id;
    h += '<button onclick="selPlace(\'' + id + '\')" ondblclick="moveTo(\'' + id + '\')" title="' + L.name + ' · ' + L.sub + '（点击查看，双击前往）" style="left:' + L.x + '%;top:' + L.y + '%" class="absolute -translate-x-1/2 -translate-y-1/2 w-[100px] px-1.5 py-1 rounded-[3px] border shadow-sm text-left transition ' + cls + '">' +
      (evHere ? '<span title="' + ei.m.name + (ei.pend ? ' · 已发待决' : ' · 风声已起') + '" class="absolute -top-2.5 -right-2.5 px-1.5 py-[1px] rounded-[2px] text-[10.5px] rotate-6 shadow ' + (ei.pend ? 'bg-zhu text-paper-light animate-pulse' : 'bg-paper-light text-zhu border border-zhu') + '">有事</span>' : '') +
      '<span class="flex items-center gap-1"><iconify-icon icon="' + L.icon + '" class="text-[15px] ' + (on ? 'text-jin' : 'text-zhu') + '"></iconify-icon><b class="font-kai text-[15px] leading-none">' + L.name + '</b><span class="ml-auto text-[10px] ' + (on ? 'text-jin' : 'text-ink-400') + '">' + tag + '</span></span>' +
      '<span class="block mt-[2px] text-[10.5px] leading-tight truncate ' + (on ? 'text-paper-dark' : (names.length ? 'text-dai' : 'text-ink-400')) + '">' + (names.length ? names.slice(0, 3).join('·') + (names.length > 3 ? '等' + names.length + '人' : '') : L.sub) + '</span></button>';
  });
  document.getElementById('map').innerHTML = h;
}
function avaChar(n) { return n.charAt(0) === '阿' && n.length > 1 ? n.charAt(1) : n.charAt(0); }
function relHint(a) {
  if (a.kind === 'conc') return ' · 宠' + a.p.chong + ' 怨' + a.p.yuan;
  if (a.kind === 'jia') return ' · 阿家之意' + S.me.jia;
  if (a.kind === 'lord') return ' · 女君之宠' + S.me.chong;
  if (a.kind === 'kid') return ' · 亲近' + a.k.bond;
  if (a.kind === 'staff') return ' · 忠' + a.x.zhong;
  return '';
}
const CARD = 'p-3 rounded-[4px] bg-paper-light/80 border border-ink/10';
function omenHtml() {
  const ei = evInfo();
  if (!ei) return '';
  const L = LOCS[ei.m.loc], at = ei.m.loc === S.walk.at;
  const go = !L ? '' : (ei.pend
    ? (at ? '<a href="event.html" class="shrink-0 px-3 py-1.5 bg-zhu rounded-[3px] text-[12px]">前往处置</a>' : '<button onclick="selPlace(\'' + ei.m.loc + '\')" class="shrink-0 px-3 py-1.5 bg-zhu rounded-[3px] text-[12px]">看' + L.name + '</button>')
    : '<button onclick="selPlace(\'' + ei.m.loc + '\')" class="shrink-0 px-3 py-1.5 border border-paper-light/40 rounded-[3px] text-[12px]">看' + L.name + '</button>');
  return '<div class="relative overflow-hidden p-3 rounded-[4px] bg-ink text-paper-light flex items-center gap-3">' +
    '<iconify-icon icon="mdi:alert-decagram-outline" class="text-[22px] ' + (ei.pend ? 'text-zhu-light' : 'text-jin') + '"></iconify-icon>' +
    '<div class="flex-1 min-w-0"><p class="text-[11px] tracking-[0.25em] text-paper-dark/70">' + (ei.pend ? '宅事已发 · 待女君处置' : '墨灵卜兆 · 下一桩宅事') + '</p>' +
    '<p class="font-kai text-[18px] leading-tight truncate">' + ei.m.name + '<span class="ml-2 text-[11px] font-song text-paper-dark/80">' + ei.m.who + (L ? ' · ' + L.name : '') + '</span></p></div>' + go + '</div>';
}
function infoHtml(id, isHere) {
  const L = LOCS[id], ms = matters(id), rs = residents(id), ei = evInfo();
  let h = '';
  if (ms.length) h += '<p class="text-[12px] text-ink-400 tracking-widest">当日在办</p><ul class="mt-1 space-y-1 text-[13px] leading-relaxed">' + ms.map(function (x) { return '<li class="flex gap-2"><span class="mt-[7px] w-1.5 h-1.5 rounded-full bg-zhu shrink-0"></span><span>' + linkNames(x) + '</span></li>'; }).join('') + '</ul>';
  if (rs.length) h += '<p class="mt-2 text-[12px] text-ink-400 tracking-widest">院中常驻</p><div class="mt-1 flex flex-wrap gap-1.5">' + rs.map(function (r) {
    return '<a href="roster.html" class="inline-flex items-center gap-1 pr-2 rounded-full bg-paper/70 border border-ink/10 text-[12px] hover:border-zhu"><span class="w-5 h-5 rounded-full ' + r.c + ' text-paper-light grid place-items-center font-kai text-[11px]">' + avaChar(r.n) + '</span>' + r.n + '<span class="text-ink-400">' + r.t + '</span></a>';
  }).join('') + '</div>';
  if (ei && ei.m.loc === id) h += '<div class="mt-2 p-2.5 rounded-[3px] ' + (ei.pend ? 'bg-zhu text-paper-light' : 'bg-zhu/10 text-zhu border border-zhu/30') + ' text-[13px] flex items-center gap-2"><iconify-icon icon="mdi:alert-decagram-outline" class="text-[18px]"></iconify-icon><span class="flex-1"><b>' + ei.m.name + '</b> · ' + ei.m.who + '<span class="block text-[11px] opacity-80">' + (ei.pend ? (isHere ? '已发，可于下方「可行之事」处置' : '已发，须亲至' + L.name + '处置') : '风声已起，结旬后或将发作') + '</span></span></div>';
  return h ? '<div class="' + CARD + '">' + h + '</div>' : '';
}
function renderPlace() {
  const w = S.walk;
  let h = omenHtml();
  document.getElementById('pane-place').innerHTML = h + overviewHtml();
  const pm = document.getElementById('placeMask');
  const sv = document.getElementById('sceneView');
  if (SEL === null || !PLACE_OPEN || SEL !== w.at) { sv.classList.add('hidden'); sv.classList.remove('flex'); document.documentElement.classList.remove('in-scene'); }
  if (SEL === null || !PLACE_OPEN) { pm.classList.add('hidden'); pm.classList.remove('flex'); renderOvBtn(); return; }
  if (SEL === w.at) { pm.classList.add('hidden'); pm.classList.remove('flex'); renderScene(); return; }
  pm.classList.remove('hidden'); pm.classList.add('flex');
  h = '';
  if (!LOCS[SEL]) SEL = w.at;
  renderOvBtn();
  if (SEL !== w.at) {
    /* 查看他处：院落信息 + 此刻人物 + 前往 */
    const L = LOCS[SEL], r = route(w.at), cost = r.d[SEL], hs = here(SEL);
    const why = S.ended ? '一生已尽' : (T ? '正在叙话' : (L.block ? L.block : (!isFinite(cost) ? '无路可通' : (cost > w.left ? '本旬只余' + cn(w.left) + '个时辰' : ''))));
    h += '<div class="' + CARD + '"><div class="flex items-center gap-2"><iconify-icon icon="' + L.icon + '" class="text-[22px] text-zhu"></iconify-icon><b class="font-kai text-[22px]">' + L.name + '</b><span class="text-[12px] text-ink-400">' + L.sub + '</span>' +
      '<button onclick="selPlace(\'' + w.at + '\')" class="ml-auto text-[12px] text-ink-400 hover:text-zhu flex items-center gap-1"><iconify-icon icon="mdi:crosshairs-gps"></iconify-icon>回所在 · ' + LOCS[w.at].name + '</button></div>' +
      '<p class="mt-1 text-[13px] leading-relaxed text-ink-600">' + L.desc + '</p>' +
      '<button onclick="moveTo(\'' + SEL + '\')" ' + (why ? 'disabled ' : '') + 'class="mt-2 w-full py-2 rounded-[3px] bg-ink text-paper-light text-[14px] flex items-center justify-center gap-1.5 hover:bg-ink-800 disabled:opacity-40"><iconify-icon icon="mdi:walk"></iconify-icon>前往' + L.name + (isFinite(cost) && !L.block ? ' · 耗' + cn(cost) + '时辰' : '') + '</button>' +
      (why ? '<p class="mt-1 text-[11px] text-zhu text-center">' + why + '</p>' : '') + '</div>';
    h += infoHtml(SEL, false);
    h += '<div class="' + CARD + '"><p class="text-[12px] text-ink-400 tracking-widest">此刻在此 · 须亲往方可叙话</p>' + (hs.length ? hs.map(function (a) {
      return '<div class="mt-2 flex items-center gap-2"><span class="w-8 h-8 rounded-full ' + a.c + ' text-paper-light grid place-items-center font-kai text-[15px] shrink-0">' + avaChar(a.n) + '</span><div class="flex-1 min-w-0"><p class="text-[14px]"><b>' + a.n + '</b> <span class="text-[11px] text-ink-400">' + a.t + '</span></p><p class="text-[12px] text-ink-600 truncate">' + a.w.doing + relHint(a) + '</p></div></div>';
    }).join('') : '<p class="mt-1 text-[13px] text-ink-600">此刻四下无人。</p>') + '</div>';
    document.getElementById('placeBody').innerHTML = h;
    return;
  }
  const L = LOCS[w.at], ph = phase(), hs = here(w.at);
  const scene = w.left ? ['晨光熹微，廊下仆婢正洒扫。', '日影正中，院中一片蝉声。', '暮色四合，各院次第掌灯。', '夜漏渐深，更鼓自坊间传来。'][ph] : '本旬十二时辰已尽。';
  h += '<div class="' + CARD + '">' +
    '<div class="flex items-center gap-2"><iconify-icon icon="' + L.icon + '" class="text-[22px] text-zhu"></iconify-icon><b class="font-kai text-[22px]">' + L.name + '</b><span class="text-[12px] text-ink-400">' + L.sub + '</span><span class="ml-auto text-[11px] px-1.5 py-[1px] rounded-[2px] bg-ink text-paper-light">女君在此</span></div>' +
    '<p class="mt-1 text-[13px] leading-relaxed text-ink-600">' + (w.left ? roomText(w.at) : L.desc + scene) + '<span class="ml-1 text-[11px] text-ink-400">（' + SEASON[S.month] + ' · ' + weather() + '）</span></p>' +
    '</div>';
  h += consoleHtml();
  h += mudThingsHtml(w.at);
  h += '<div class="' + CARD + '"><p class="text-[12px] text-ink-400 tracking-widest">此间人物</p>' + (hs.length ? hs.map(function (a) {
    const dis = a.w.sleep || w.left < 1 || S.ended;
    return '<div class="mt-2 flex items-center gap-2"><span class="w-9 h-9 rounded-full ' + a.c + ' text-paper-light grid place-items-center font-kai text-[16px] shrink-0">' + avaChar(a.n) + '</span>' +
      '<div class="flex-1 min-w-0"><p class="text-[14px]"><b onclick="showWho(\'' + a.key + '\')" class="cursor-pointer hover:text-zhu">' + a.n + '</b> <span class="text-[11px] text-ink-400">' + a.t + '</span></p><p class="text-[12px] text-ink-600 truncate">' + a.w.doing + relHint(a) + '</p></div>' +
      '<button onclick="openTalk(\'' + a.key + '\')" ' + (dis ? 'disabled ' : '') + 'class="px-3 py-1.5 rounded-[3px] bg-dai text-paper-light text-[13px] flex items-center gap-1 disabled:opacity-40 shrink-0"><iconify-icon icon="mdi:chat-outline"></iconify-icon>' + (a.w.sleep ? '已安寝' : '叙话 · 一时辰') + '</button></div>';
  }).join('') : '<p class="mt-1 text-[13px] text-ink-600">此刻四下无人，唯闻风过廊檐。</p>') + '</div>';
  const acts = actsHere();
  h += '<div class="' + CARD + '"><p class="text-[12px] text-ink-400 tracking-widest">可行之事' + (w.ye ? ' · <span class="text-dai">今旬夜事：' + nightName(w.ye) + '</span>' : '') + '</p>' + (acts.length ? acts.map(function (o) {
    return '<button onclick="doAct(\'' + o.id + '\')" ' + (o.why ? 'disabled ' : '') + 'class="mt-2 w-full text-left p-2.5 rounded-[3px] border transition disabled:opacity-50 ' + (o.hot ? 'bg-zhu text-paper-light border-zhu' : 'bg-paper/60 border-ink/15 hover:border-ink/50') + '">' +
      '<span class="flex items-center gap-2"><iconify-icon icon="' + o.icon + '" class="text-[18px] ' + (o.hot ? 'text-paper-light' : 'text-zhu') + '"></iconify-icon><b class="text-[14px]">' + o.n + '</b><span class="ml-auto text-[11px] px-1.5 py-[1px] rounded-[2px] ' + (o.hot ? 'bg-paper-light/20' : 'bg-ink/10') + '">' + (o.cost ? '耗' + cn(o.cost) + '时辰' : '不耗时') + '</span></span>' +
      '<span class="block text-[12px] mt-1 leading-snug ' + (o.hot ? '' : 'text-ink-600') + '">' + o.d + '</span>' +
      '<span class="block text-[11px] mt-1 ' + (o.hot ? '' : 'text-dai') + '">' + o.fx + (o.why ? ' <span class="text-zhu">· ' + o.why + '</span>' : '') + '</span></button>';
  }).join('') : '<p class="mt-1 text-[13px] text-ink-600">此处无事可做，可与人叙话，或往别处去。</p>') + '</div>';
  h += infoHtml(w.at, true);
  h += restHtml();
  document.getElementById('placeBody').innerHTML = h;
  scrollOut();
}
function renderLog() {
  // 行迹已移入位份册「女君详情」
  if (!document.getElementById('pane-log')) return;
  const w = S.walk;
  const QS = S.quests || [];
  document.getElementById('pane-log').innerHTML = (QS.length ? '<div class="p-3 rounded-[4px] bg-paper-light/80 border border-dai/40"><p class="text-[12px] text-dai tracking-widest flex items-center gap-1"><iconify-icon icon="mdi:script-text-outline"></iconify-icon>托付 · ' + QS.length + ' 桩</p><ul class="mt-2 space-y-2 text-[12px] leading-relaxed">' + QS.map(function (q) { return '<li><b class="text-ink font-kai text-[14px]">' + q.t + '</b><span class="text-ink-400"> · ' + q.g + ' · 余' + cn(Math.max(0, q.due - S.turn)) + '旬</span><br><span class="text-ink-600">' + q.d + '</span></li>'; }).join('') + '</ul></div>' : '') + '<div class="p-3 rounded-[4px] bg-paper-light/80 border border-ink/10"><p class="text-[12px] text-ink-400 tracking-widest">本旬行迹 · ' + dateStr(S) + '</p>' +
    (w.res.length ? '<ul class="mt-2 space-y-1.5 text-[13px] leading-relaxed">' + w.res.map(function (x) { return '<li class="flex gap-2"><span class="shrink-0 w-9 text-[12px] text-zhu font-kai">' + x.s + '时</span><span>' + linkNames(x.x) + '</span></li>'; }).join('') + '</ul>' : '<p class="mt-2 text-[13px] text-ink-600">本旬尚未出行。点舆图上的院落查看，点「前往」或出口即可移步。</p>') + '</div>' +
    '<div class="p-3 rounded-[4px] bg-paper-light/60 border border-dashed border-ink/20"><p class="text-[12px] text-ink-400 tracking-widest">往旬摘记</p><ul class="mt-2 space-y-1 text-[12px] text-ink-600">' + (S.log || []).slice(0, 8).map(function (l) { return '<li><span class="text-ink-400">' + l.t + '</span> ' + l.x + '</li>'; }).join('') + '</ul></div>';
}
/* 闲度与结旬只在女君房中（寝阁）安排；身在远处、时辰已不够回府时，可就此归府早歇 */
function restHtml() {
  const w = S.walk, lock = !!(S.pending || S.ended), dis = lock ? ' disabled' : '';
  const warn = isOut() && usedShi() >= 5 ? '<p class="mb-2 px-3 py-2 rounded-[3px] border border-dashed border-zhu/60 text-[12px] text-zhu flex items-center gap-1.5"><iconify-icon icon="mdi:weather-night"></iconify-icon>' + (usedShi() >= 9 ? '已犯夜禁，速速回府' : (usedShi() >= 8 ? '亥时坊门将闭，城中不得再游走，只能回府' : '天色将晚：酉时府中来催，亥时坊门闭，子时犯夜')) + '</p>' : '';
  const back = route(w.at).d.qinge;
  if (w.at !== 'qinge' && back <= w.left) return warn + '<p class="text-[12px] text-ink-400 text-center flex items-center justify-center gap-1"><iconify-icon icon="mdi:bed-outline"></iconify-icon>闲度时日、早歇结旬，须回寝阁安排（回程' + cn(back) + '时）</p>';
  const b = 'px-3 py-2 rounded-[3px] text-[13px] disabled:opacity-40 ';
  return warn + '<div class="' + CARD + '"><p class="text-[12px] text-ink-400 tracking-widest flex items-center gap-1"><iconify-icon icon="mdi:bed-outline"></iconify-icon>' + (w.at === 'qinge' ? '寝阁 · 安排日子' : '时辰不足回府') + '</p>' +
    (S.pending ? '<p class="mt-1 text-[12px] text-zhu">宅事待决于' + pendPlace() + '，须先处置。</p>' : '') +
    '<div class="mt-2 flex gap-2">' + (w.at === 'qinge'
      ? '<button' + dis + ' onclick="skipTime(9)" title="按惯常日子过一季；遇家事待决即停" class="' + b + 'border border-ink/30 hover:bg-ink/10">闲度一季</button><button' + dis + ' onclick="skipTime(36)" title="按惯常日子过一年；遇家事待决即停" class="' + b + 'border border-ink/30 hover:bg-ink/10">闲度一年</button>' : '') +
    '<button' + dis + ' onclick="endXun()" class="' + b + 'flex-1 bg-zhu text-paper-light tracking-[0.15em] hover:bg-zhu-light">' + (w.at === 'qinge' ? (w.left ? '早歇 · 结旬' : '结 旬') : '归府早歇 · 结旬') + '</button></div></div>';
}
/* 所在与时辰：写入顶栏右侧 */
function renderBar() {
  const w = S.walk, el = document.getElementById('hdrStatus');
  if (!el) return;
  if (S.ended) {
    el.innerHTML = '<span class="text-jin">' + meName(S) + '一生已尽</span><a href="chronicle.html" class="px-3 py-1 bg-jin text-paper-light rounded-[3px]">终章 · 传家</a>';
    return;
  }
  el.innerHTML = '<iconify-icon icon="mdi:map-marker-radius-outline" class="text-[18px] text-zhu"></iconify-icon>' +
    '<span class="leading-tight"><span class="block">身在<b>' + LOCS[w.at].name + '</b> · ' + (w.left ? '今' + shiNow() + '时' : '旬尽') + '</span><span class="block text-ink-400">夜事：' + nightName(w.ye) + '</span></span>' +
    (S.pending ? '<a href="event.html" class="px-3 py-1 bg-zhu text-paper-light rounded-[3px]">先处置宅事 · ' + pendPlace() + '</a>' : '');
}
function renderAll() {
  // 新的一旬：选中回到女君所在
  if (renderAll.turn !== S.turn) { if (renderAll.turn !== undefined && SEL !== null) { SEL = S.walk.at; VIEW = LOCS[SEL].map; keepCtx(); } renderAll.turn = S.turn; }
  scan();
  renderTop(S);
  renderAiPill();
  renderClock();
  renderMap();
  renderPlace();
  renderLog();
  renderBar();
  renderKids();
  renderBag();
  renderLordPane();
}

/* ===== 叙话：与所在地人物对谈（AI 或模拟） ===== */
let T = null;
const POS_W = ['谢', '辛苦', '体恤', '赏', '关照', '照料', '念', '姊妹', '妹妹', '放心', '安心', '莫怕', '保重', '喜', '慰', '劳', '孝', '请教', '好'];
const NEG_W = ['罚', '跪', '放肆', '逐', '贱', '不许', '不可', '规矩', '大胆', '闭嘴', '责', '杖', '卖', '滚', '本分'];
function moodOf(v) {
  let s = 0;
  POS_W.forEach(function (x) { if (v.indexOf(x) >= 0) s++; });
  NEG_W.forEach(function (x) { if (v.indexOf(x) >= 0) s--; });
  return s > 0 ? 1 : (s < 0 ? -1 : 0);
}
function persona(a) {
  if (a.kind === 'staff') return staffPersona(a);
  if (a.kind === 'jia') return '阿家（婆母）' + S.jia.name + '，' + (S.jia.clan && CLAN_MIN[S.jia.clan] ? CLAN_MIN[S.jia.clan][1] + CLAN_MIN[S.jia.clan][0] + '氏之女，' : '') + '年' + S.jia.age + '，寡居北堂，性' + jiaTrait(S).n + '（' + jiaTrait(S).d + '），盼孙心切。她对女君的满意程度' + S.me.jia + '/100。';
  if (a.kind === 'lord') return '郎君' + S.lord.name + '，字' + S.lord.zi + '，官' + S.lord.office + '，年' + S.lord.age + '，女君之夫，平日' + (S.lord.hobby || '好庄老清谈') + '，性' + lordTrait(S).n + '（' + lordTrait(S).d + '）。他对女君的宠爱' + S.me.chong + '/100。' + (S.flags.lastNight ? '上旬' + S.flags.lastNight + '。' : '');
  if (a.kind === 'conc') {
    const p = a.p;
    return p.name + '，府中称' + p.call + '，位份' + RANKS[p.rank] + '（' + p.role + '），出身' + p.origin + '，年' + p.age + '，住' + (LOCS[p.home] ? LOCS[p.home].name : '府中') + '。性' + concTrait(p).n + '（' + concTrait(p).d + '）。心结：' + p.knot + '。郎君之宠' + p.chong + '/100，对女君之怨' + p.yuan + '/100，野心' + p.ye + '/100' + (p.status === 'yuan' ? '，积怨已深，心怀不满' : '') + (p.preg ? '，' + pregText(p.preg) : '') + '。';
  }
  if (a.kind === 'kid') {
    const k = a.k;
    return k.name + '，' + k.title + '，年' + k.age + '岁，志趣' + k.trait + '，性' + xingOf(k.xing).n + '（' + xingOf(k.xing).d + '），生母' + momName(k.mother) + '，由' + (k.raise === 'me' ? '嫡母女君' : momName(k.raise)) + '教养，与女君亲近' + k.bond + '/100。' + (k.career ? k.career + '。' : '') + (k.spouse ? '已配' + k.spouse + '。' : '') + (k.age < 10 ? '是个孩童，说话稚气。' : '');
  }
  const x = a.npc;
  if (x.persona) return x.persona;
  return {
    npc_aunt: '女君本家（' + CLAN_MIN[S.natal][1] + CLAN_MIN[S.natal][0] + '氏）的从母，年五十余，精明健谈，关心女君在夫家是否站稳脚跟、是否有子，常替本家打探消息。',
    npc_ya: '建康东市的牙婆吴媪，年四十余，专做买卖婢仆、说合妾室、替高门采买的营生，嘴甜势利，消息极灵通。',
    npc_seng: '瓦官寺中一位讲经沙门，年近六旬，通《般若》《维摩》，与建康名士往还，言语温和而含机锋。',
    npc_boat: '秦淮桃叶渡的船娘阿秋，年二十余，爽利泼辣，认得桃叶旧日在渡口卖唱时的姊妹，知道不少渡口往事。'
  }[x.id];
}
function greet(a) {
  if (a.kind === 'staff') return staffGreet(a);
  if (a.kind === 'jia') return phase() === 0 ? '（拨着念珠，抬眼）新妇来得早。坐罢。' : '（放下经卷）新妇来了，可是有事？';
  if (a.kind === 'lord') return a.w.at === 'wuyixiang' ? '（自牛车旁回身，微怔）卿怎么出府来了？' : '（放下麈尾）卿来了。坐。';
  if (a.kind === 'conc') {
    if (a.p.rank === 0) return '（慌忙跪下）婢子见过女君。';
    return a.p.status === 'yuan' ? '（慢慢起身，敛衽一礼）女君怎么得空过来。' : '（忙起身敛衽）妾见过女君。';
  }
  if (a.kind === 'kid') return a.k.age < 10 ? '（扑过来扯住衣袖）阿母！' : (a.k.age >= 18 ? '（长揖）儿见过阿母。' : '（规规矩矩一拜）儿给阿母请安。');
  return a.npc.greet;
}
function quickOf(a) {
  if (a.kind === 'staff') return staffQuick(a);
  if (a.kind === 'jia') return ['阿家近日身子可好？', '新妇想请阿家指点中馈之事。', '阿家可有想吃的？我让庖厨去做。'];
  if (a.kind === 'lord') return ['郎君近日朝中可还顺遂？', '后宅诸事，妾想与郎君商量。', '郎君今夜可得空？'];
  if (a.kind === 'conc') return ['近来院中可还缺些什么？', '入府以来，心里可有什么委屈？', '郎君近日常来你这里么？', '各守本分，莫生事端。'];
  if (a.kind === 'kid') return a.k.age >= 18 ? ['近来仕途家事可还顺心？', '你父亲近日可曾说起你？', '家中弟妹，你多照看些。'] : ['今日读了什么书？', '可有人欺负你？', '你将来想做什么样的人？'];
  return a.npc.quick;
}
function simReply(a, v) {
  let s = moodOf(v);
  const pick = function (x) { return x[Math.floor(Math.random() * x.length)]; };
  let t;
  if (a.kind === 'conc') {
    const p = a.p;
    if (s > 0 && p.status === 'yuan' && Math.random() < 0.5) s = 0;
    t = s > 0 ? pick(['（垂首浅笑）女君这般体恤，' + (p.rank ? '妾' : '婢子') + '都记在心里。', '（眼圈微红）入府以来，难得有人这样同' + (p.rank ? '妾' : '婢子') + '说话。', '（低声）不瞒女君，' + p.knot + '……']) :
      (s < 0 ? pick(['（面色一白）' + (p.rank ? '妾' : '婢子') + '不敢……记下了。', '女君教训的是。（指尖绞着帕子，不再言语）', '（咬唇半晌）出身微贱，自然处处不是。']) :
        pick(['（敛衽）谨听女君吩咐。', '女君所言，' + (p.rank ? '妾' : '婢子') + '回去细细思量。', '（低头拨弄衣带）是，知道了。']));
  } else if (a.kind === 'jia') {
    t = s > 0 ? pick(['（点头）新妇有这份心，我便放心了。', '你是知礼的。中馈之事，多留个心眼。', '（叹口气）我老了，只盼早日见着孙儿成人。']) :
      (s < 0 ? pick(['（沉下脸）新妇这话，不像高门女子说的。', CLAN_MIN[S.house][0] + '家的规矩，你还须多学。']) : pick(['嗯。家中诸事，你自斟酌。', '（捻着念珠）佛前不说闲话，你且坐坐。']));
  } else if (a.kind === 'lord') {
    t = s > 0 ? pick(['（含笑）卿所言甚是，倒比清谈席上那些人通透。', '（执卿之手）家中有卿，我便少操许多心。']) :
      (s < 0 ? pick(['（皱眉）后宅之事，卿何必说与我听。', '（放下书卷）卿今日似有些不快。']) : pick(['嗯……此事容我想想。', '（漫挥麈尾）家事卿做主便是。']));
  } else if (a.kind === 'kid') {
    const small = a.k.age < 12;
    t = s > 0 ? pick(small ? ['（咯咯笑）阿母最好了！', '儿今日背了《孝经》一章，阿母听不听？'] : ['阿母教诲，儿铭记于心。', '（拱手）儿近来读书颇有所得，正欲禀告阿母。']) :
      (s < 0 ? pick(small ? ['（瘪嘴欲哭）儿不敢了……', '（躲到乳母身后）'] : ['（沉默片刻）儿……知错。', '阿母何必如此说。']) : pick(small ? ['嗯……儿知道了。', '（低头踢着衣角）'] : ['儿谨记。', '是。']));
  } else if (a.kind === 'staff') {
    t = staffReply(a, s);
  } else {
    t = pick(a.npc.say);
  }
  const d = a.kind === 'npc' ? Math.max(0, s) : s;
  return t + '\n【心意:' + (d >= 0 ? '+' : '') + d + '】';
}
function parseMood(txt) {
  let s = String(txt).replace(/<think>[\s\S]*?<\/think>/g, '').trim();
  let d = 0;
  const m = s.match(/【\s*心意\s*[:：]\s*([+＋\-－]?)\s*(\d)\s*】/);
  if (m) {
    d = parseInt(m[2], 10) * (m[1] === '-' || m[1] === '－' ? -1 : 1);
    s = s.replace(m[0], '').trim();
  }
  return { t: s.slice(0, 300), d: Math.max(-3, Math.min(3, d || 0)) };
}
function talkSystem() {
  return aiPrompt({ a: T.a, at: T.loc, u: T.u, task: '与女君当面叙话。叙话开头你已说过：“' + T.lines[0].t + '”。接着回应女君的话。' });
}
function talkMessages() {
  const msgs = [{ role: 'system', content: talkSystem() }];
  T.lines.slice(1).forEach(function (l) {
    if (l.r === 'me') msgs.push({ role: 'user', content: l.t });
    else if (l.r === 'npc') msgs.push({ role: 'assistant', content: l.t });
  });
  return msgs;
}
/* 叙话对象的（隐藏）性格与身份 */
function xingOfActor(a) {
  if (a.kind === 'lord') return lordTrait(S);
  if (a.kind === 'jia') return jiaTrait(S);
  if (a.kind === 'conc') return concTrait(a.p);
  if (a.kind === 'kid') return xingOf(a.k.xing);
  if (a.kind === 'staff') return xingOf(a.x.xing);
  return xingOf(a.npc && a.npc.xing);
}
function roleOf(a) { return a.kind === 'lord' ? 'lord' : (a.kind === 'conc' ? 'conc' : (a.kind === 'kid' ? 'kid' : 'elder')); }
function openTalk(key) {
  if (T) { toast('正与' + T.a.n + '叙话，请先告退'); return; }
  scan();
  const a = ALL.find(function (x) { return x.key === key; });
  if (!a || a.w.at !== S.walk.at || a.w.sleep || S.ended) return;
  if (S.walk.left < 1) { toast('时辰已尽，无暇叙话'); return; }
  T = { a: a, stamp: shiNow(), u: usedShi(), loc: S.walk.at, lines: [], delta: 0, n: 0, max: 6, busy: false, aiUsed: false };
  S.walk.left -= 1;
  S.walk.talks = (S.walk.talks || 0) + 1;
  saveGame(S);
  T.lines.push({ r: 'npc', t: greet(a) });
  const ava = document.getElementById('tkAva');
  ava.className = 'w-11 h-11 rounded-full grid place-items-center font-kai text-[20px] text-paper-light shrink-0 ' + a.c;
  ava.textContent = avaChar(a.n);
  document.getElementById('tkName').textContent = a.n + ' · ' + a.t;
  document.getElementById('tkSub').textContent = LOCS[T.loc].name + ' · ' + T.stamp + '时 · ' + a.w.doing;
  document.getElementById('tkInfo').textContent = hideXing(persona(a)) + '【印象】' + impression(S, a.key, xingOfActor(a), roleOf(a)) + '。';
  document.getElementById('tkQuick').innerHTML = quickOf(a).map(function (q) {
    return '<button type="button" onclick="document.getElementById(\'tkIn\').value=this.textContent;document.getElementById(\'tkIn\').focus()" class="px-2 py-[3px] rounded-[2px] border border-ink/20 text-[12px] text-ink-600 hover:border-zhu hover:text-zhu">' + q + '</button>';
  }).join('');
  document.getElementById('talkMask').classList.remove('hidden');
  document.getElementById('talkMask').classList.add('flex');
  renderTalk();
  renderAll();
  document.getElementById('tkIn').value = '';
  document.getElementById('tkIn').focus();
}
function renderTalk() {
  if (!T) return;
  const ready = aiReady(), c = aiCfg();
  const mode = document.getElementById('tkMode');
  mode.className = 'ml-auto text-[12px] px-2 py-1 rounded-[3px] flex items-center gap-1 shrink-0 ' + (ready ? 'bg-dai text-paper-light' : 'bg-paper-light/15 text-paper-dark');
  mode.innerHTML = ready ? '<iconify-icon icon="mdi:robot-outline"></iconify-icon>墨灵 AI · ' + String(c.model).slice(0, 18) : '<iconify-icon icon="mdi:robot-off-outline"></iconify-icon>模拟应答';
  const box = document.getElementById('tkBox');
  box.innerHTML = T.lines.map(function (l) {
    const safe = String(l.t).replace(/</g, '&lt;').replace(/\n/g, '<br>');
    if (l.r === 'sys') return '<p class="text-center text-[12px] text-zhu">' + safe + '</p>';
    if (l.r === 'me') return '<div class="flex justify-end"><div class="max-w-[70%] px-3 py-2 rounded-[4px] bg-zhu/10 border border-zhu/25 text-[14px] leading-relaxed"><p class="text-[11px] text-zhu mb-0.5">女君</p>' + safe + '</div></div>';
    return '<div class="flex gap-2"><span class="w-8 h-8 rounded-full ' + T.a.c + ' text-paper-light grid place-items-center font-kai text-[14px] shrink-0">' + avaChar(T.a.n) + '</span><div class="max-w-[74%] px-3 py-2 rounded-[4px] bg-paper border border-ink/15 text-[14px] leading-relaxed font-kai"><p class="text-[11px] text-ink-400 mb-0.5 font-song">' + T.a.n + (l.mode ? ' · ' + (l.mode === 'ai' ? '墨灵 AI' : '模拟') : '') + (l.d ? ' · <span class="' + (l.d > 0 ? 'text-dai' : 'text-zhu') + '">心意' + (l.d > 0 ? '+' : '') + l.d + '</span>' : '') + '</p>' + safe + '</div></div>';
  }).join('') + (T.busy ? '<p class="text-[12px] text-ink-400 animate-pulse">（' + T.a.n + '思量中……）</p>' : '');
  box.scrollTop = box.scrollHeight;
  document.getElementById('tkSend').disabled = T.busy || T.n >= T.max;
  document.getElementById('tkIn').disabled = T.n >= T.max;
  document.getElementById('tkHint').textContent = '尚可言 ' + (T.max - T.n) + ' 句 · 本次心意累计 ' + (T.delta > 0 ? '+' : '') + T.delta + (ready ? ' · 由墨灵 AI 应答，失败时自动改用模拟' : ' · 未配置 AI，使用内置模拟应答（可于启卷页「配置墨灵 AI」）') + ' · 告退时结算人情并记入纪事';
}
function sendTalk(e) {
  e.preventDefault();
  if (!T || T.busy || T.n >= T.max) return false;
  const inp = document.getElementById('tkIn');
  const v = inp.value.trim();
  if (!v) return false;
  inp.value = '';
  talkSay(v);
  return false;
}
function talkSay(v) {
  if (!T || T.busy || T.n >= T.max || !v) return;
  const cur = T;
  cur.lines.push({ r: 'me', t: v });
  cur.n++;
  cur.busy = true;
  renderTalk();
  const done = function (txt, mode, err) {
    if (T !== cur) return;
    const p = parseAI(txt);
    cur.delta += p.d;
    cur.lines.push({ r: 'npc', t: p.t, mode: mode, d: p.d });
    if (err) cur.lines.push({ r: 'sys', t: 'AI 调用失败（' + err + '），本句已改用模拟应答。' });
    if (mode === 'ai') cur.aiUsed = true;
    cur.busy = false;
    if (cur.n >= cur.max) cur.lines.push({ r: 'sys', t: '天色已移，' + cur.a.n + '欠身示意——此番叙话将尽，请告退。' });
    renderTalk();
  };
  if (aiReady()) {
    aiChat(talkMessages()).then(function (txt) { done(txt, 'ai'); }, function (er) { done(simReply(cur.a, v), 'sim', er.message); });
  } else {
    setTimeout(function () { done(simReply(cur.a, v), 'sim'); }, 450);
  }
}
function applyMood(a, d) {
  if (!d) return '心意未动。';
  const sg = function (v) { return (v > 0 ? '+' : '') + v; };
  const xm = function (x) { return d > 0 ? x.t : (2 - x.t); };
  if (a.kind === 'jia') { const g = Math.round(d * 2 * xm(jiaTrait(S))); S.me.jia = clamp(S.me.jia + g); return '阿家之意' + sg(g) + '。'; }
  if (a.kind === 'lord') { const gd = Math.round(d * 2 * xm(lordTrait(S))) + (d > 0 && hasSk(S, 'q3a') ? 2 : 0); S.me.chong = clamp(S.me.chong + gd); if (d > 0) { const sk = skGain(S, 'mo', 1); if (sk) toast(sk); } return '郎君之宠' + sg(gd) + '。' + (gd > d * 2 ? '（解语花）' : ''); }
  if (a.kind === 'conc') { const g = Math.round(d * 2 * xm(concTrait(a.p))); a.p.yuan = clamp(a.p.yuan - g); return a.p.call + '之怨' + sg(-g) + '。'; }
  if (a.kind === 'kid') { const g = Math.round(d * 2 * xm(xingOf(a.k.xing))); a.k.bond = clamp(a.k.bond + g); return a.k.name + '亲近' + sg(g) + '。'; }
  if (a.kind === 'staff') { const g = Math.round(d * 2 * xm(xingOf(a.x.xing))); a.x.zhong = Math.max(0, Math.min(100, a.x.zhong + g)); a.x.hao = Math.max(0, Math.min(100, a.x.hao + g)); if (d > 0 && a.x.zhong >= 80 && !knowSecret(S, 's_' + a.x.id) && Math.random() < 0.3) { S.flags['sec_s_' + a.x.id] = true; return a.n + '忠心与好感' + sg(g) + '。她终于吐露了心事：' + a.x.sec + '。'; } return a.n + '忠心与好感' + sg(g) + '。'; }
  if (a.npc && a.npc.effect === 'natal' && S.clans[S.natal]) {
    const g = Math.round(d * 2 * (a.npc.mul || 1));
    S.clans[S.natal].rel = clamp(S.clans[S.natal].rel + g);
    let extra = '';
    if (d > 0 && a.key === 'npc_fu') { S.me.wei = clamp(S.me.wei + 1); extra = ' 威望+1（本家撑腰）'; }
    if (d > 0 && a.key === 'npc_mu') { S.me.xian = clamp(S.me.xian + 1); extra = ' 贤名+1（阿母教诲）'; }
    if (d > 0 && a.key === 'npc_xiong' && lordOn()) { S.me.chong = clamp(S.me.chong + 1); extra = ' 宠+1（阿兄与郎君同朝相善）'; }
    if (d > 0 && a.key === 'npc_sheng') { S.me.ren = clamp((S.me.ren || 50) + 1); extra = ' 人际+1（心安）'; }
    return '本家亲' + (g >= 0 ? '+' : '') + g + '。' + extra;
  }
  if (a.key === 'npc_aunt' && S.clans[S.natal]) { S.clans[S.natal].rel = clamp(S.clans[S.natal].rel + d); return '本家亲' + sg(d) + '。'; }
  const ef = a.npc && a.npc.effect;
  if (ef === 'clan' && d) { const c = a.npc.clan; if (!S.clans[c]) S.clans[c] = { rel: 45 }; const g = Math.round(d * 2 * (d > 0 ? matronMul(c) : 1)); S.clans[c].rel = clamp(S.clans[c].rel + g); return CLAN_MIN[c][0] + '氏往来' + sg(g) + '。'; }
  if (ef === 'wei' && d > 0) { S.me.wei = clamp(S.me.wei + d); return '威望' + sg(d) + '。'; }
  if (ef === 'chong' && d > 0) { S.me.chong = clamp(S.me.chong + 1); S.me.wei = clamp(S.me.wei + 1); return '郎君之宠+1 威望+1。'; }
  if (ef === 'xian' && d > 0) { S.me.xian = clamp(S.me.xian + 1); return '贤名+1。'; }
  if (a.key === 'npc_seng' && d > 0) { S.me.xian = clamp(S.me.xian + 1); return '贤名+1。'; }
  return '萍水之交，心意' + sg(d) + '。';
}
function closeTalk() {
  if (!T) return;
  const cur = T;
  T = null;
  const a = cur.a;
  if (cur.n > 0) {
    const d = Math.max(-4, Math.min(4, cur.delta));
    const fx = applyMood(a, d);
    const mine = cur.lines.filter(function (l) { return l.r === 'me'; }).map(function (l) { return l.t; });
    const theirs = cur.lines.filter(function (l) { return l.r === 'npc'; }).map(function (l) { return l.t.replace(/（[^）]*）/g, ''); });
    const last = theirs[theirs.length - 1] || '';
    const sum = '于' + LOCS[cur.loc].name + '与' + a.n + '叙话' + cn(cur.n) + '句' + (cur.aiUsed ? '（墨灵 AI）' : '') + '：女君言“' + mine[0].slice(0, 18) + (mine[0].length > 18 ? '…' : '') + '”，' + a.n + '答“' + last.slice(0, 22) + (last.length > 22 ? '…' : '') + '”。' + fx;
    walkLog(cur.stamp, sum);
    addLog(S, sum.slice(0, 48));
    if (d) chronAdd(S, sum, '人情');
    const mem = S.talkMem[a.key] || [];
    mem.push({ t: dateStr(S), x: '女君说“' + mine.join('／').slice(0, 60) + '”，你答“' + last.slice(0, 50) + '”（心意' + (d > 0 ? '+' : '') + d + '）' });
    S.talkMem[a.key] = mem.slice(-4);
    const up = knowGain(S, a.key, cur.n >= 4 ? 2 : 1);
    if (up) {
      const im = impression(S, a.key, xingOfActor(a), roleOf(a));
      const lvN = ['', '初识', '渐知', '看透'][up];
      walkLog(cur.stamp, '<span class="text-dai">【识人 · ' + lvN + '】相处日久，你对' + a.n + '有了几分了解：' + im + '。</span>');
      chronAdd(S, '识人 · ' + a.n + '（' + lvN + '）：' + im + '。', '识人');
      toast('识人 · ' + lvN + '：对' + a.n + '有了新的印象');
    }
  } else {
    walkLog(cur.stamp, '往见' + a.n + '，相对片刻即退。');
  }
  document.getElementById('talkMask').classList.add('hidden');
  document.getElementById('talkMask').classList.remove('flex');
  saveGame(S);
  renderAll();
  checkEnd();
}
function setWay(id, w) {
  const k = K(S, id);
  if (!k || k.raise !== 'me' || !WAYS[w]) return;
  k.way = w;
  saveGame(S);
  renderAll();
}
function renderKids() {
  document.getElementById('askCnt').textContent = S.asks.length ? S.asks.length + ' 桩待决' : '';
}

/* ===== 养育 ===== */
function teach(k, way, sc) {
  const t = k.trait;
  const g = { jing: 0, tan: 0, shu: 0, yi: 0, bond: 0 };
  if (way === 'yan') { g.jing = 5; g.shu = 4; g.tan = 2; g.yi = 1; g.bond = t === '倔强' ? -5 : -2; }
  else if (way === 'kuan') { g.jing = 2; g.tan = 2; g.shu = 2; g.yi = 2; g.bond = 5; }
  else if (way === 'fang') {
    const key = { '疏放': 'tan', '孤高': 'tan', '敏慧': 'jing', '温婉': 'shu', '多情': 'shu', '沉静': 'jing', '好武': 'yi', '善谋': 'tan', '憨直': 'yi', '倔强': 'yi' }[t] || 'tan';
    g[key] = 7; g.bond = 3;
  } else { g.yi = 5; g.jing = 3; g.shu = 2; g.tan = 1; g.bond = 1; }
  const mul = (t === '敏慧' ? 1.3 : (t === '憨直' ? 0.8 : 1)) * (sc || 1);
  const cap = 25 + k.age * 4.5 + (t === '敏慧' ? 10 : 0);
  ['jing', 'tan', 'shu', 'yi'].forEach(function (x) {
    const f = Math.max(0.1, 1 - k[x] / cap);
    k[x] = clamp(k[x] + g[x] * mul * f);
  });
  k.bond = clamp(k.bond + g.bond * (sc || 1));
}
function teachLine(k, own) {
  if (!own) return '你召' + k.name + '至正寝同课，' + momName(k.raise) + '在门外立了许久。';
  if (k.way === 'yan') return k.name + '被你罚抄了三遍《孝经》，眼圈红红，字却工整了许多。';
  if (k.way === 'kuan') return k.name + '伏在你膝上背书，背错了也只是笑。';
  if (k.way === 'fang') return k.name + '整日在园中' + (k.trait === '好武' ? '舞剑骑射' : (k.trait === '疏放' ? '看云听泉' : '自寻其乐')) + '，偶有一二妙语惊人。';
  return k.name + '随你习揖让进退之礼，举止渐有' + CLAN_MIN[S.house][0] + '家风范。';
}

/* ===== 孕中风险与宅斗 =====
 * 每旬：初孕与临盆前后各有小产之虞；后宅中怨深（≥55）且有野心（≥45）之人，会暗中对有娠者下手——
 * 恨你的（怨≥60）冲着女君，争宠的冲着与自己宠爱相当或更得宠的妾室；背后爱动手脚的性情更易出手。
 * 有人守护（加派心腹 / 遣嬷嬷照看 / 习得「安胎之术」护女君）则多半能识破。 */
function guarded(id) { const g = (S.flags.guard || {})[id]; return (g && g >= S.turn) || (id === 'me' && hasSk(S, 'y2')); }
function miscarry(id, res, why) {
  const isMe = id === 'me', p = isMe ? null : P(S, id), nm = isMe ? '女君' : p.call;
  if (isMe) { S.me.preg = 0; S.me.wei = clamp(S.me.wei - 3); if (S.jia.alive !== false) S.me.jia = clamp(S.me.jia - 4); }
  else { p.preg = 0; adj(p, 'yuan', 10); }
  res.push('<span class="text-zhu">' + nm + why + '，小产了。' + (isMe ? '阿家在北堂念了一夜的经。（威望-3 阿家-4）' : '') + '</span>');
  chronAdd(S, nm + why + '，小产。', '家');
}
function pregRisk(res) {
  const preg = [];
  if (S.me.preg) preg.push('me');
  S.people.forEach(function (p) { if (p.status !== 'gone' && p.preg) preg.push(p.id); });
  preg.forEach(function (id) {
    const n = id === 'me' ? S.me.preg : P(S, id).preg;
    const nat = n <= 9 ? 0.006 : (n <= 18 ? 0.002 : 0.004);
    if (Math.random() < nat * (guarded(id) ? 0.5 : 1)) { miscarry(id, res, '胎气不固'); return; }
    const foes = concs().filter(function (x) {
      if (x.id === id || x.preg || S.flags['ally_' + x.id] || x.yuan < 55 || x.ye < 45) return false;
      if (id === 'me') return x.yuan >= 60;
      const v = P(S, id);
      return v && v.chong >= x.chong - 5;
    });
    for (let i = 0; i < foes.length; i++) {
      const f = foes[i];
      if (Math.random() >= 0.012 * concTrait(f).sl * (n <= 9 ? 1.5 : 1)) continue;
      const foiled = guarded(id) && Math.random() < 0.8;
      if (!foiled) miscarry(id, res, '误食了掺了红花的汤药');
      else res.push('<span class="text-jin">守在' + (id === 'me' ? '寝阁' : P(S, id).call + '处') + '的人截下了一碗来路不明的安胎药。</span>');
      if (!S.pending) { S.pending = 'zhai_an'; S.flags.evCtx = { victim: id, suspect: f.id, foiled: foiled }; }
      return;
    }
  });
}

/* ===== 郎君之意与天命 ===== */
function lordNight(sug) {
  if (!lordOn() || lordAway()) return null;
  const LTq = lordTrait(S);
  if (sug !== 'me' && Math.random() < (LTq.n === '风流' ? 0.18 : (LTq.cc >= 1.1 ? 0.08 : 0.03)) * (S.flags.yishuang ? 0.3 : 1) * (S.lou && S.lou.su.friend ? 0.5 : 1)) { S.flags.lordLou = S.turn; return 'lou'; }
  const L = S.lord;
  const look = function (age) { return age > 35 ? 0.6 : 1; };
  const meLook = hasSk(S, 'q4') ? 1 : look(S.me.age);
  const LT = lordTrait(S);
  const meW = LT.me + Math.max(5, S.me.chong) * meLook + (sug === 'me' ? 20 + (hasSk(S, 'q2') ? 15 : 0) : 0) + (S.flags.qinXun === S.turn ? 10 : 0) + (S.mud && S.mud.wear === 'yuebai' ? 5 : 0) + (S.mud && S.mud.wear === 'hong' ? (LT.n === '风流' ? 8 : 2) : 0);
  const cands = [{ id: 'me', w: meW * (S.me.preg ? 0.4 : 1) }];
  concs().forEach(function (p) { cands.push({ id: p.id, w: (p.preg ? 0.4 : 1) * Math.max(3, p.chong) * look(p.age) * LT.cc + (sug === p.id ? (hasSk(S, 'j3a') ? 45 : 22) : 0) }); });
  cands.push({ id: 'study', w: (Math.max(5, 18 + LT.st) + Math.max(0, L.age - 40)) * (hasSk(S, 'q4') ? 0.5 : 1) });
  let tot = 0;
  cands.forEach(function (c) { tot += c.w; });
  let r = Math.random() * tot;
  for (let i = 0; i < cands.length; i++) {
    r -= cands[i].w;
    if (r <= 0) return cands[i].id;
  }
  return 'study';
}
function tryPreg(wid, res) {
  if (S.lord.age >= 66) return;
  if (wid === 'me') {
    if (S.me.preg || S.me.age > (hasSk(S, 'y4') ? 50 : 44)) return;
    const rate = 0.14 + (hasSk(S, 'y1') ? 0.04 : 0) + (hasSk(S, 'y3a') ? 0.06 : 0) + (hasSk(S, 'y4') ? 0.04 : 0) + (S.flags.tiao ? 0.1 : 0);
    S.flags.tiao = false;
    if (Math.random() < rate) { S.me.preg = 1; if (S.jia.alive !== false) S.me.jia = clamp(S.me.jia + 5); res.push('<span class="text-zhu">数日后医者诊脉：女君有娠了。' + (S.jia.alive !== false ? '阿家喜得在佛前多上了三炷香（阿家+5）。' : '') + '十月之后便要临盆，前三月须格外小心。</span>'); }
    return;
  }
  const p = P(S, wid);
  if (!p || p.preg || p.age > 42) return;
  if (Math.random() < 0.12 * (p.status === 'yuan' ? 0.5 : 1) * (p.yuan >= 60 ? 0.8 : 1)) { p.preg = 1; res.push('<span class="text-zhu">婢女来报：' + p.call + '有娠了。</span>'); }
}
function newName(sex) {
  const used = S.kids.map(function (k) { return k.name; });
  const pool = (sex === '男' ? BOY_N : GIRL_N).filter(function (n) { return used.indexOf(n) < 0; });
  return pool.length ? pickOne(pool) : (sex === '男' ? '阿郎' : '阿娘') + cn((S.kids.length % 90) + 1);
}
function birth(motherId, fatherKid) {
  // 生男生女，听天由命
  const zhang = !!fatherKid && diEldest(S) === fatherKid && !S.kids.some(function (x) { return x.father === fatherKid.id; });
  const sex = Math.random() < 0.5 ? '男' : '女';
  const boy = sex === '男';
  const di = fatherKid ? true : motherId === 'me';
  const fid = fatherKid ? fatherKid.id : null;
  const same = S.kids.filter(function (k) { return (k.father || null) === fid && k.sex === sex && (fatherKid ? true : !!k.di === di); }).length;
  const title = zhang ? (boy ? '嫡长孙' : '嫡长孙女') : fatherKid ? ORD[Math.min(same, 9)] + (boy ? '孙' : '孙女') : (di ? '嫡' : '庶') + ORD[Math.min(same, 9)] + (boy ? '子' : '女');
  let raise = motherId;
  if (fatherKid) raise = 'in:' + fatherKid.id;
  if (motherId === 'tao' && S.flags.taoGuard && !S.flags.taoGuardUsed) { raise = 'me'; S.flags.taoGuardUsed = true; }
  const k = fillKid(S, { id: 'k' + S.turn + '_' + Math.floor(Math.random() * 1000), name: newName(sex), sex: sex, di: di, mother: motherId, raise: raise, age: 0, jing: 0, tan: 0, shu: 0, yi: 5, title: title, father: fid, gen: fatherKid ? (fatherKid.gen || 1) + 1 : (S.gen || 1) });
  if (raise === 'me') k.bond = 60;
  if (zhang) k.zhang = true;
  k.hp = rndI(45, 95);
  // 郎君之爱：初生时随其母当下得宠与否而起，不论嫡庶
  const mc = motherId === 'me' ? S.me.chong : (P(S, motherId) ? P(S, motherId).chong : 40);
  if (!fatherKid) k.pa = clamp(30 + Math.round(mc * 0.3) + Math.floor(Math.random() * 10));
  k.xing = pickOne(XING_N);
  S.kids.push(k);
  return k;
}

/* ===== 生产之险与女君体魄 ===== */
function meHp() { if (S.me.hp == null) S.me.hp = 80; return S.me.hp; }
/** 临盆：返回 'ok' 平安 | 'weak' 产后血崩得救 | 'dead' 产母不治 | 'still' 胎死腹中 */
function labor(id) {
  const isMe = id === 'me', p = isMe ? null : P(S, id);
  const age = isMe ? S.me.age : ((p && p.age) || 22);
  let r = 0.05 + (age >= 35 ? 0.05 : 0) + (age >= 40 ? 0.08 : 0) + (age < 17 ? 0.04 : 0);
  if (isMe && meHp() < 50) r += 0.06;
  if (guarded(id)) r -= 0.03;
  const ru = staffOf(S, 'ru');
  if (ru && ru.zhong >= 50) r -= 0.02;
  r = Math.max(0.02, r);
  const x = Math.random();
  return x < r * 0.3 ? 'dead' : (x < r * 0.65 ? 'weak' : (x < r ? 'still' : 'ok'));
}
/** 女君身故（难产、病逝等早逝）：一生就此落款 */
function meDie(x, out) {
  S.ended = true;
  S.flags.earlyDeath = x;
  chronAdd(S, x, '终');
  out.push('<span class="text-zhu">' + x + '</span>');
}
/** 成年子孙之死：时疫、战阵、产厄、老病 */
function adultRisk(k, out) {
  if (k.alive === false || k.age < 16) return;
  const cause = [];
  cause.push([0.004, '染时疫病故']);
  if (k.track === 'jun') cause.push([0.03, '随军北伐，殁于阵前']);
  if (k.sex === '女' && k.spouse && k.age <= 40) cause.push([0.012, '于夫家临盆难产，不治']);
  if (k.age >= 50) cause.push([(k.age - 45) / 300, '老病而终']);
  const c = cause.find(function (c) { return Math.random() < c[0]; });
  if (!c) return;
  k.alive = false;
  const x = k.title + k.name + c[1] + '，年' + cn(k.age) + '。';
  life(k, c[1] + '。', '丧');
  chronAdd(S, x, '丧');
  out.push('<span class="text-zhu">' + x + '白发人送黑发人，正寝的灯一夜未熄。</span>');
  const own = k.mother === 'me' || k.raise === 'me';
  S.me.hp = clamp(meHp() - (own ? 12 : 5) - ((k.bond || 0) >= 60 ? 6 : 0));
  if (own) S.me.wei = clamp(S.me.wei - 3);
  if (k.mother !== 'me' && P(S, k.mother) && P(S, k.mother).status !== 'gone') adj(P(S, k.mother), 'yuan', 8);
  if (S.flags.heir === k.id) delete S.flags.heir;
}
/** 晚年家事：卧病、遗嘱、交钥、诸媳争位——皆交女君亲断 */
function oldAge(out) {
  const m = S.me;
  const has = function (kind) { return S.asks.some(function (a) { return a.kind === kind; }); };
  if (meHp() < 40 && !has('bing')) {
    pushAsk({ kind: 'bing' });
    out.push('女君入冬染疾，缠绵病榻，府中上下都放轻了脚步。');
  }
  if (m.age < 55) return;
  const kids = S.kids.filter(function (k) { return k.alive !== false && k.father == null; });
  const sons = kids.filter(function (k) { return k.sex === '男' && k.wife && !k.away; }).sort(function (a, b) { return b.age - a.age; });
  if (m.age >= 58 && sons.length >= 2 && !S.flags.zhuMu && !has('xifu') && Math.random() < 0.35) {
    pushAsk({ kind: 'xifu', kid: sons[0].id, kid2: sons[1].id });
    out.push(sons[0].wife.name + '与' + sons[1].wife.name + '暗中较劲，都盯着将来主中馈的位子。');
  }
  if (m.age >= 62 && sons.length && !S.flags.keyHanded && !S.flags.lostKey && !has('jiaoyao') && Math.random() < 0.4) {
    pushAsk({ kind: 'jiaoyao' });
    out.push('族中尊长委婉提起：女君年事渐高，库钥是否该交给下一辈了。');
  }
  if (m.age >= 60 && kids.length && !S.flags.will && !has('yizhu') && (meHp() < 55 || m.age >= 66 || Math.random() < 0.25)) {
    pushAsk({ kind: 'yizhu' });
    out.push('女君自觉精神不比往年，想趁清醒，把身后之事交代明白。');
  }
}

/* ===== 一旬 ===== */
function adj(p, k, v) { if (!p) return; if (k === 'yuan' && v > 0) v = v * concTrait(p).y; p[k] = clamp(p[k] + v); }
function dayAct(id, res) {
  const m = S.me;
  const ra = routeOf(S.route) && routeOf(S.route).act;
  if (ra && id === ra.id) { ra.run(S, res); return; }
  const hk = homeKids();
  if (id === 'xing') {
    m.jia = clamp(m.jia + Math.round(6 * jiaTrait(S).t)); m.xian = clamp(m.xian + 2);
    const kk = hk.length ? pickOne(hk) : null;
    res.push('晨省北堂，阿家留你共进朝食' + (kk ? '，说起“' + kk.name + '近日又长高了”。' : '。'));
  }
  if (id === 'ji') { m.xian = clamp(m.xian + 2); res.push('北堂灵前一炷清香，你替阿家诵完一卷经。'); }
  if (id === 'li') {
    m.wei = clamp(m.wei + 5);
    concs().forEach(function (p) { if (p.rank >= 2) adj(p, 'yuan', hasSk(S, 'z2') ? 1 : 3); });
    res.push('妾媵依次拜于阶下：' + concs().map(function (p) { return p.call; }).join('、') + '，各守其位。');
  }
  if (id === 'zhong') {
    if (S.flags.lostKey) { m.wei = clamp(m.wei + 1); res.push('库钥尚不在你手中，你只得调阅账簿副本。'); }
    else { const zz = hasSk(S, 'z1') ? 50 : 25; m.wei = clamp(m.wei + 3); m.zi += zz; res.push('核毕库房：绢帛米粮出入相符，省下' + (zz === 50 ? '五十' : '二十五') + '缗。'); }
  }
  if (id.indexOf('jiao:') === 0) {
    const k = K(S, id.slice(5));
    if (k) {
      const own = k.raise === 'me';
      teach(k, own ? k.way : 'li', hasSk(S, 'y3b') ? 0.9 : 0.6);
      if (!own) { adj(P(S, k.raise), 'yuan', 4); m.xian = clamp(m.xian + 3); }
      res.push(teachLine(k, own));
    }
  }
  if (id.indexOf('sui:') === 0) {
    const C = S.lord.car;
    if (C) {
      C.suiren = id === 'sui:1';
      if (C.suiren) res.push('你收拾箱笼，随郎君乘船赴' + C.wai + '。家中诸事，暂托管家与阿家。');
      else { const top = concs().slice().sort(function (a, b) { return b.chong - a.chong; })[0]; C.took = top ? top.id : null; res.push('你留守建康。' + (top ? '郎君带了' + top.call + '随侍赴任，' + top.call + '临行前来正寝辞行，眉梢藏不住得意。' : '郎君只身赴任，临行前握着你的手说了许久。')); }
    }
  }
  if (id === 'yanke' && m.zi >= 60 && S.lord.car) { m.zi -= 60; S.lord.car.jian = Math.min(3, S.lord.car.jian + 1); Object.keys(S.clans).forEach(function (k) { S.clans[k].rel = clamp(S.clans[k].rel + 2); }); res.push('席上觥筹交错，郎君的上官酒酣时拍着他的肩说：“令正贤惠，君之福也。”（举荐人+1）'); }
  if (id === 'zizhu' && m.zi >= 100 && S.lord.car) { const C = S.lord.car; m.zi -= 100; if (C.path === 'wu') { C.bing = clamp(C.bing + 8); C.gong += 5; S.flags.junliang = S.year; res.push('一百缗换成的粮车出了城门，军中传说女君亲点粮草（士兵忠诚+8，军功+5）。'); } else { C.qing = clamp(C.qing + 5); C.zj++; res.push('你的私房化成了' + C.wai + '的粥棚，郎君来信说百姓称你作“夫人”（民望+5，政绩+1）。'); } }
  if (id === 'jianju' && m.zi >= 50) { m.zi -= 50; S.flags.jianju = S.year; if (S.clans[S.natal]) S.clans[S.natal].rel = clamp(S.clans[S.natal].rel - 4); res.push('本家回信：“已托故旧在吏部为妹夫说项。”（本年升迁之望大增）'); }
  if (id === 'ming' && m.zi >= 40 && S.lord.car) { m.zi -= 40; S.lord.car.qing = clamp(S.lord.car.qing + 3); res.push('清谈之会上，一位名士品题郎君“神姿高彻，有林下风”，此语三日传遍建康（清望+3）。'); }
  if (id === 'qinz' && S.lord.car) { S.lord.car.cai = clamp(S.lord.car.cai + 2); res.push('你替郎君理清一摞积压的案牍，他看罢笑道：“卿若为男子，当为尚书郎。”（才干+2）'); }
  if (id === 'tuibing' && S.lord.car) { const C = S.lord.car; C.juan = clamp(C.juan + 10); C.gong = Math.max(0, C.gong - 20); C.susp = 0; res.push('郎君沉吟良久，终于上表' + (C.path === 'wu' ? '交还部曲' : '辞让要职') + '。诏书温言嘉许，台城的眼睛从府门前移开了（圣眷+10）。'); }
  if (id === 'qingtuo' && S.lord.car) { m.zi += 150; S.lord.car.tan++; S.lord.car.qing = clamp(S.lord.car.qing - 2); res.push('来人放下礼匣便走。匣中是一百五十缗的金饼，压在最底下的，是一张写着名字的帖子。'); }
  if (id === 'lou:xun' && S.flags.lordLou) {
    S.flags.lordLou = 0;
    if (m.chong >= 50 || Math.random() < m.wei / 150) { m.chong = clamp(m.chong + 2); m.wei = clamp(m.wei + 3); res.push('你的牛车停在楼下，只遣婢女上去递了一句话。不多时，郎君整着衣冠下楼，红着脸钻进车里，一路无言（宠+2，威望+3）。'); }
    else { m.chong = clamp(m.chong - 4); m.xian = clamp(m.xian - 2); res.push('你亲自上楼。满座宾客哄笑，郎君摔了酒杯：“妇人也敢来管我！”此事三日传遍乌衣巷（宠-4，贤名-2）。'); }
  }
  if (id === 'lou:bao' && m.zi >= 40) {
    const LO = lou(); m.zi -= 40; LO.bao.hao = clamp(LO.bao.hao + 5);
    const cand = S.people.filter(function (p) { return p.status !== 'gone' && p.sec && !knowSecret(S, p.id); }).map(function (p) { return { id: p.id, n: p.call, sec: p.sec }; })
      .concat((S.staff || []).filter(function (x) { return !knowSecret(S, x.id); }).map(function (x) { return { id: x.id, n: STAFF_ROLE[x.id] + x.name, sec: x.sec }; }));
    if (cand.length && Math.random() < 0.3 + LO.bao.hao / 150) { const c = pickOne(cand); S.flags['sec_' + c.id] = true; res.push('花三娘收了钱，凑到你耳边：“' + c.n + '啊……' + c.sec + '。”（得其把柄）'); }
    else if (Math.random() < 0.5) { S.flags.warned = true; res.push('花三娘压低声音：“有人在打听府上的事，女君留神。”（下一次暗算更易识破）'); }
    else { const c = pickOne(Object.keys(S.clans)); res.push('花三娘说，' + CLAN_MIN[c][0] + '家郎君近来常在楼里一掷千金，' + (S.clans[c].rel < 40 ? '还说了些对府上不敬的话。' : '席间倒常夸府上郎君。') + '（' + CLAN_MIN[c][0] + '家往来 ' + S.clans[c].rel + '）'); }
  }
  if (id === 'lou:su') {
    const su = lou().su, first = !su.met; su.met = true;
    const g = Math.round((m.xian - 40) / 6 + (m.wei - 40) / 10 + rndI(-3, 8));
    su.hao = clamp(su.hao + g);
    res.push(first ? '听雨舫上，沈素娥焚香抚琴，见你进来并不惊慌，只停了弦：“夫人终于来了。”她说话不卑不亢，' + (su.hao >= 50 ? '倒像是早就想见你一面。' : '眼里却有几分戒备。') + '（素娥好感 ' + su.hao + '）' : '你又去了听雨舫。素娥为你烹了一盏茶，说起她幼年随父流落江南的旧事。（素娥好感 ' + su.hao + '）');
  }
  if (id === 'lou:su:in' && m.zi >= 200) {
    const su = lou().su; m.zi -= 200; su.stage = 3; m.chong = clamp(m.chong + 8);
    addConc({ name: '沈素娥', call: '素娥', origin: '秦淮名伎，女君为之赎身', chong: 72, yuan: 5, ye: 25, knot: '女君成全了她与郎君，她记着这份情', yu: 'an' });
    chronAdd(S, '女君为秦淮名伎沈素娥赎身，迎入府中。', '家');
    res.push('你把素娥的身契交给郎君。郎君看着你，半晌才说：“卿之量，非我所及。”素娥入府那日，先来正寝磕了头（宠+8）。');
  }
  if (id === 'lou:su:go' && m.zi >= 200) {
    const su = lou().su; m.zi -= 200; su.gone = true; su.stage = 4;
    if (Math.random() < 0.4) { m.chong = clamp(m.chong - 10); res.push('素娥收下钱，连夜坐船走了。可没过几日，郎君还是知道了是谁送走了她——他整整一月没进正寝（宠-10）。'); }
    else res.push('素娥看着那包金子，笑了笑：“夫人比我想的狠，也比我想的体面。”第二日，听雨舫换了新的歌伎。');
  }
  if (id === 'lou:su:you') {
    const su = lou().su; su.friend = true;
    res.push('你与素娥对坐到深夜。临别时她说：“郎君再来，我便劝他早些回府——家里有人等他。”');
  }
  if (id === 'lou:ting') {
    S.flags.louTing = S.turn;
    if (Math.random() < (0.25 - (m.ren || 50) / 400) * (S.mud && S.mud.wear === 'nan' ? 0.3 : 1)) { m.xian = clamp(m.xian - 6); res.push('<span class="text-zhu">一位相熟的王孙认出了你，当场笑出声来。次日满城都在说某家女君女扮男装逛青楼（贤名-6）。</span>'); }
    else {
      const qs = S.people.filter(function (p) { return p.status !== 'gone' && p.sec && !knowSecret(S, p.id); });
      if (qs.length && Math.random() < 0.5) { const q = pickOne(qs); S.flags['sec_' + q.id] = true; res.push('<span class="text-dai">邻座一个老鸨醉后多话，竟说起' + q.call + '的旧事：' + q.sec + '。（得其把柄）</span>'); }
      else { const c = pickOne(Object.keys(S.clans)); S.clans[c].rel = clamp(S.clans[c].rel + 3); if (S.lord.car) S.lord.car.jian = Math.min(3, S.lord.car.jian + 1); res.push('你听得' + CLAN_MIN[c][0] + '家郎君在楼中醉言朝中人事，回府后转告郎君，郎君借此结交上了一位贵人（举荐人+1）。'); }
    }
  }
  if (id === 'lou:shu' && m.zi >= 150) {
    m.zi -= 150; m.xian = clamp(m.xian + 5);
    const nm = pickOne(['小怜', '阿柳', '云英', '若兰', '秋娘']);
    if (Math.random() < 0.5) { S.people.push({ id: 'lou' + S.turn, name: nm, call: nm, rank: 0, role: '婢 · 赎身入府', origin: '秦淮歌楼', chong: 0, yuan: 0, ye: 10, xing: pickOne(XING_N), knot: '女君救她出火坑，此身此命皆是女君的', home: 'bishe', status: 'ok', age: 16, yu: 'an', sec: '仍与楼中姐妹往来，消息极灵' }); S.flags.warned = true; res.push('你为' + nm + '赎了身。她不肯走，执意入府做了你的贴身婢女——秦淮的消息，从此源源不断送进正寝（贤名+5）。'); }
    else res.push('你为' + nm + '赎了身，又给了她回乡的盘缠。她在渡口朝你的车磕了三个头（贤名+5）。');
  }
  if (id === 'lou:na' && m.zi >= 220) {
    m.zi -= 220; m.chong = clamp(m.chong + 6); m.xian = clamp(m.xian + 1);
    const nm = pickOne(['绿珠', '莫愁', '桃根', '碧玉', '团扇'].filter(function (n) { return !S.people.some(function (p) { return p.call === n; }); }).concat(['新人']));
    addConc({ name: nm, call: nm, origin: '秦淮名伎，女君为之赎身', yuan: 0, ye: rndI(15, 45), chong: 66, knot: '女君赎她出风尘，她记着这份情' });
    chronAdd(S, '女君为秦淮名伎' + nm + '赎身，迎入府中侍奉郎君。', '家');
    res.push('你把' + nm + '的身契交到郎君手里。郎君怔了半晌，握住你的手：“卿……”后面的话没说出来（宠+6）。');
  }
  if (id.indexOf('pm:') === 0) {
    const pr = id.split(':'), A = auction(), lot = A.lots[+pr[1]], hard = pr[2] === '2';
    const price = Math.round(lot.base * (hard ? 1.8 : 1.2));
    if (lot && !lot.sold && m.zi >= price) {
      lot.sold = true;
      if (Math.random() < (hard ? 0.9 : 0.5)) {
        m.zi -= price; if (hard) S.clans[lot.rival].rel = clamp(S.clans[lot.rival].rel - 3); m.wei = clamp(m.wei + 2);
        res.push('一锤落定，' + lot.n + '归了你（私库-' + price + '）。' + lotFx(lot));
      } else { S.clans[lot.rival].rel = clamp(S.clans[lot.rival].rel + 1); res.push(CLAN_MIN[lot.rival][0] + '家管事又加了一口价，' + lot.n + '被他们拍走了。'); }
    }
  }
  if (id.indexOf('fy:') === 0) {
    const c = id.slice(3), inv = (S.invites || []).find(function (v) { return v.c === c && !v.done; });
    if (inv && m.zi >= inv.li) { inv.done = true; S.flags.fyT = S.turn; m.zi -= inv.li; res.push(banquet(c)); }
  }
  if (id === 'huiqing' && m.zi >= 120) {
    m.zi -= 120; m.xian = clamp(m.xian + 2); Object.keys(S.clans).forEach(function (k) { S.clans[k].rel = clamp(S.clans[k].rel + 3); });
    if (S.lord.car) S.lord.car.jian = Math.min(3, S.lord.car.jian + 1);
    const show = concs().slice().sort(function (a, b) { return b.ye - a.ye; })[0];
    let t = '正堂开宴，诸家主母女眷云集，赏花联句直到掌灯（诸家往来+3，贤名+2，举荐人+1）。';
    if (show && show.ye >= 55 && Math.random() < 0.5) { t += show.call + '借献舞抢尽风头，席上有主母低声问：“这位是府上哪位？”你笑而不答，心里记下了（' + show.call + '宠+5，威望-2）。'; show.chong = clamp(show.chong + 5); m.wei = clamp(m.wei - 2); }
    res.push(t);
  }
  if (id === 'tian' && m.zi >= 300) { m.zi -= 300; S.estate.tian++; m.wei = clamp(m.wei + 2); res.push('你在会稽添置了一处田庄，地契收进了正寝的匣子（私库-300，田庄+1）。'); }
  if (id === 'pu' && m.zi >= 250) { m.zi -= 250; S.estate.pu++; res.push('东市一间铺面换了东家，掌柜来正寝磕了头（私库-250，铺面+1）。'); }
  if (id === 'huan') { const v = Math.min(200, m.zi, S.estate.debt); m.zi -= v; S.estate.debt -= v; m.wei = clamp(m.wei + 1); res.push('你拿出私房还了' + v + '缗家债' + (S.estate.debt ? '，尚欠' + S.estate.debt + '缗。' : '，家债就此清偿！') + (S.estate.debt ? '' : '阿家听说，半晌没说出话来。')); if (!S.estate.debt && S.jia.alive !== false) m.jia = clamp(m.jia + 6); }
  if (id.indexOf('liyue:') === 0) { S.estate.liyue = id.slice(6); res.push('自下月起，各院月例' + { ke: '一律减等发放。婢女们领钱时，脸色都不大好看。', chang: '照旧例发放。', hou: '从优发放。各院都说女君宽厚。' }[S.estate.liyue]); }
  if (id === 'kao') {
    const g = staffOf(S, 'guan');
    if (g && g.zhong < 45) {
      const back = rndI(80, 200); m.zi += back; m.wei = clamp(m.wei + 5);
      S.flags.sec_guan = true;
      const old = g.name; g.name = pickOne(['陈顺', '赵谨', '冯良', '何敬', '林朴'].filter(function (n) { return n !== old; })); g.zhong = rndI(55, 70); g.hao = 55; g.sec = pickOne(SECRETS.guan); g.xing = pickOne(XING_N);
      chronAdd(S, '女君查出管家' + old + '中饱私囊，追回' + back + '缗，逐出府去，另委' + g.name + '为管家。', '家');
      res.push('你一笔一笔盘问下去，' + old + '终于跪下认了：' + '“小人一时糊涂……”追回' + back + '缗，当即逐出，改委' + g.name + '为管家（威望+5）。');
    } else if (g) { g.zhong = clamp(g.zhong - 4); m.wei = clamp(m.wei + 1); res.push('账目清清楚楚，' + g.name + '答话滴水不漏，只是退下时神色有些委屈（忠诚-4）。'); }
  }
  if (id.indexOf('shang:') === 0) { const st = staffOf(S, id.slice(6)); if (st) { m.zi = Math.max(0, m.zi - (st.id === 'mei' ? 20 : 30)); if (st.id === 'mei') { st.hao = clamp(st.hao + 10); S.flags.meiBad = false; } else st.zhong = clamp(st.zhong + 8); res.push(STAFF_ROLE[st.id] + st.name + '接了赏，连声道谢。'); } }
  if (id.indexOf('jh:') === 0) { const p = P(S, id.slice(3)); if (p) { m.zi = Math.max(0, m.zi - 40); S.flags['jiaHelp_' + p.id] = S.turn; adj(p, 'yuan', -8); res.push('你遣人往' + p.call + '娘家送了米粮钱帛。' + p.call + '来正寝谢恩时，眼圈都红了（其怨-8）。'); } }
  if (id.indexOf('xl:') === 0) { const p = P(S, id.slice(3)); if (p) { S.flags.xieli = p.id; m.wei = clamp(m.wei - 3); adj(p, 'yuan', -10); res.push('你当众宣布由' + p.call + '协理中馈。她接过对牌时，腰杆挺得笔直（其怨-10，威望-3）。'); } }
  if (id === 'heli') {
    const nr = S.clans[S.natal] ? S.clans[S.natal].rel : 50;
    if (Math.random() < 0.3 + (nr - 50) / 80 + (m.wei - 40) / 200 + (S.flags.natalCall ? 0.25 : 0) + (window.__wuyiDowry ? window.__wuyiDowry.heliBonus(S) : 0)) {
      S.flags.heli = S.year; S.ended = true;
      const x = '女君与郎君' + S.lord.name + '义绝和离，携嫁资归' + CLAN_MIN[S.natal][0] + '氏。' + (S.dowry && window.__wuyiDowry ? window.__wuyiDowry.heliText(S) : (S.estate && (S.estate.tian + S.estate.pu >= 4 || m.zi >= 800) ? '手中田庄铺面俱在，自此另立门户。' : ''));
      chronAdd(S, x, '终'); res.push('<span class="text-zhu">' + x + '</span>');
    } else { m.chong = clamp(m.chong - 5); if (S.clans[S.natal]) S.clans[S.natal].rel = clamp(S.clans[S.natal].rel - 6); res.push('本家回信只有一句：“既嫁从夫，休要胡闹。”信不知怎的落到郎君手里，他看你的眼神更冷了（宠-5）。'); }
  }
  if (id.indexOf('fang:') === 0) {
    const p = P(S, id.slice(5));
    if (p && m.wei >= 45) {
      const hasKid = S.kids.some(function (k) { return k.mother === p.id && k.alive !== false && !k.away; });
      const willing = p.yuan < 40 || concTrait(p).n === '淡泊' || (p.knot || '').indexOf('非其所愿') >= 0 || (p.knot || '').indexOf('修道') >= 0;
      if (!willing && (hasKid || (p.ye >= 60 && Math.random() < 0.6))) { adj(p, 'yuan', 15); m.chong = clamp(m.chong - 3); res.push(p.call + (hasKid ? '抱着孩子跪在郎君门外哭了一夜' : '寻死觅活不肯出府') + '，郎君不忍，此事只得作罢（' + p.call + '怨+15，宠-3）。'); }
      else {
        p.status = 'gone'; p.fate = '放出改适'; m.zi = Math.max(0, m.zi - 80); m.xian = clamp(m.xian + (willing ? 3 : -2));
        if (lordOn()) m.chong = clamp(m.chong - (lordTrait(S).n === '风流' ? 6 : (willing ? 1 : 3)));
        const x = p.call + (willing ? '含泪拜别，领了嫁资出府，听说后来嫁了个本分人家。' : '被送出府时一步三回头，郎君在廊下站了许久。');
        chronAdd(S, x, '家'); res.push(x + '（私库-80）');
      }
    }
  }
  if (id === 'shi') {
    const LT = lordTrait(S);
    const p = 0.45 + (m.chong - 65) / 60 + (LT.me || 0) / 40 - Math.max(0, LT.nq || 0) * 0.08 + (S.jia.alive === false || m.jia >= 55 ? 0.05 : -0.05);
    if (concs().length === 0 && m.chong >= 65 && Math.random() < p) {
      S.flags.yishuang = S.year; m.chong = clamp(m.chong + 6);
      const x = '郎君执女君之手，于月下立誓：此生唯卿一人，再不纳妾。——一生一世一双人。';
      chronAdd(S, x, '盟'); res.push('<span class="text-zhu">' + x + '</span>');
    } else { m.chong = clamp(m.chong - 2); res.push('郎君笑着把你揽进怀里：“傻话。”却始终没有应下（宠-2）。待情意再深些，或可再提。'); }
  }
  if (id.indexOf('yin:') === 0) {
    const k = K(S, id.slice(4));
    if (k) {
      const g = 4 + Math.floor(Math.random() * 4) + (kidAvg(k) >= 50 ? 1 : 0);
      k.pa = clamp(paOf(k) + g); k.bond = clamp(k.bond + 1);
      if (k.raise !== 'me') adj(P(S, k.raise), 'yuan', -3);
      res.push('你引' + k.name + '到书斋背了一段书，郎君' + (paOf(k) >= 60 ? '抚其顶大笑，命人取来自己幼时的砚台相赠' : '点点头，问了几句功课') + '。（郎君之爱+' + g + '，今为' + paName(paOf(k)) + '）' + (k.raise !== 'me' ? momName(k.raise) + '听说了，对你心存感激。' : ''));
    }
  }
  if (id.indexOf('bai:') === 0) {
    const c = id.slice(4), far = MAPS[LOCS[S.walk.at].map].only;
    if (!S.clans[c]) S.clans[c] = { rel: 45 };
    m.zi = Math.max(0, m.zi - (far ? 60 : 30)); m.wei = clamp(m.wei + (far ? 3 : 1));
    const mt = matron(c), gain = Math.round(((far ? 10 : 5) + (hasSk(S, 'j2') ? 3 : 0)) * matronMul(c));
    S.clans[c].rel = clamp(S.clans[c].rel + gain);
    res.push((far ? '你远道至' + MAPS[LOCS[S.walk.at].map].name + '，' : '你') + '投帖拜见' + CLAN_MIN[c][1] + CLAN_MIN[c][0] + '氏主母' + mt.name + '（往来+' + gain + '），' + (S.clans[c].rel >= 60 ? '主母亲迎至堂上，留饭方散。' : '主母以礼相待，茶过三巡而别。') + '（往来' + S.clans[c].rel + '）');
  }
  if (id === 'chao') { if (S.lord.car) S.lord.car.juan = clamp(S.lord.car.juan + 3); m.wei = clamp(m.wei + 5); m.xian = clamp(m.xian + 2); res.push('你随宫人入崇德宫，于帘前拜见褚太后。太后问起府中儿女，赐宫花一对。'); }
  if (id.indexOf('ye:') === 0) { const L = LOCS[id.slice(3)]; m.zi = Math.max(0, m.zi - 50); m.wei = clamp(m.wei + 3); m.chong = clamp(m.chong + 2); res.push('你拜谒' + L.royal + '王妃，王妃留你品茗。郎君听闻，颇觉面上有光。'); }
  if (id === 'qx') { m.xian = clamp(m.xian + 1); m.zi = Math.max(0, m.zi - 20); Object.keys(S.clans || {}).forEach(function (c) { S.clans[c].rel = clamp(S.clans[c].rel + 2); }); res.push('青溪曲水，诸家女眷联句流觞，你一句“春水绿波”引得满座称善。'); }
  if (id === 'sz') { S.flags.szT = S.turn; m.xian = clamp(m.xian + 3 + (hasSk(S, 'y3b') ? 2 : 0)); m.zi = Math.max(0, m.zi - 30); res.push('长干里设棚施粥半日，坊中老妪拉着婢女的手念了许久的佛。'); }
  if (id === 'feng') { m.wei = clamp(m.wei + 1 + (hasSk(S, 'j1') ? 1 : 0)); res.push('婢女回报：' + pickOne(['台城近日议北伐，桓氏府中车马不绝。', '会稽内史将换人，诸家都在走动。', '吴郡顾、陆两家又议婚了。', '有高门郎君在秦淮画舫一掷百金。']) ); }
  if (id === 'xt') { m.wei = clamp(m.wei + 2); const cs = Object.keys(S.clans || {}); if (cs.length) { const c = pickOne(cs); S.clans[c].rel = clamp(S.clans[c].rel + 3); res.push('新亭江风猎猎，你为' + CLAN_MIN[c][0] + '氏子弟饯行，折柳相赠。'); } else res.push('新亭江风猎猎，你折柳送别世交子弟。'); }
  if (id === 'shu') { m.xian = clamp(m.xian + 1); res.push('你临了半日卫夫人帖，窗外芭蕉叶落了一片。'); }
  if (id === 'yan') {
    m.zi = Math.max(0, m.zi - 40); m.wei = clamp(m.wei + 4);
    if (S.clans[S.natal]) S.clans[S.natal].rel = clamp(S.clans[S.natal].rel + 3);
    res.push('你携礼过' + CLAN_MIN[S.natal][0] + '家宅中，叔母说起建康近事，你与本家又亲近了几分。');
  }
  if (id === 'cha') {
    m.wei = clamp(m.wei + 3); adj(P(S, 'song'), 'yuan', 4); S.flags.clue = (S.flags.clue || 0) + (hasSk(S, 'j1') ? 2 : 1);
    res.push('心腹婢回报：西院上月领绢比旧例多出十匹，去向不明。（线索 ' + S.flags.clue + '）');
    const cand = S.people.filter(function (p) { return p.status !== 'gone' && p.sec && !knowSecret(S, p.id); }).map(function (p) { return { id: p.id, n: p.call, sec: p.sec }; })
      .concat((S.staff || []).filter(function (x) { return !knowSecret(S, x.id); }).map(function (x) { return { id: x.id, n: STAFF_ROLE[x.id] + x.name, sec: x.sec }; }));
    if (cand.length && Math.random() < 0.45 + (hasSk(S, 'j1') ? 0.15 : 0)) { const c = pickOne(cand); S.flags['sec_' + c.id] = true; res.push('<span class="text-dai">你还得知了一桩秘事：' + c.n + c.sec + '。（握此把柄，此人再难暗算你）</span>'); }
  }
  if (id === 'xun') { m.wei = clamp(m.wei + 2 + (hasSk(S, 'z3a') ? 2 : 0)); res.push('你巡行诸院，见婢舍门槛积灰，当场命管事重新排了洒扫班次。'); }
  if (id === 'mo') { m.chong = clamp(m.chong + (hasSk(S, 'q1') ? 5 : 3)); res.push('你为郎君研墨展卷，他抄了半卷《庄子·逍遥游》，兴起时还念给你听。' + (hasSk(S, 'q1') ? '红袖添香，宠+5。' : '')); }
  if (id.indexOf('shou:') === 0) {
    const who = id.slice(5);
    if (!S.flags.guard) S.flags.guard = {};
    S.flags.guard[who] = S.turn + 9;
    m.zi = Math.max(0, m.zi - 20);
    if (who === 'me') res.push('你把寝阁的饮食汤药都交给了陪嫁的心腹，生人一概不许近前。');
    else { adj(P(S, who), 'yuan', -4); res.push('你遣了一位稳妥的老嬷嬷去照看' + P(S, who).call + '，她红着眼谢了恩。'); }
  }
  if (id === 'xin') {
    if (S.clans[S.natal]) S.clans[S.natal].rel = clamp(S.clans[S.natal].rel + 3);
    const F = S.fam || {}, tn = function (k) { return xingOf(F[k]).tone; };
    res.push('你写了一封家书遣人送回本家。' + pickOne([
      '回信是阿母亲笔：' + { warm: '“我儿勿念，天凉添衣。”', mid: '“妾室之事，记得恩威并施。”', cold: '“可有孕信？无子则万事皆空。”' }[tn('mu')],
      '阿父只回了八个字：' + { warm: '“吾女安好，父心甚慰。”', mid: '“两家之好，系于汝身。”', cold: '“谨守妇道，勿坠家声。”' }[tn('fu')],
      '阿兄在信尾添了一句：' + { warm: '“有人欺你，只管告诉阿兄！”', mid: '“替阿兄问妹夫好。”', cold: '“回信太勤，恐夫家见笑。”' }[tn('xiong')]
    ]) + '（本家往来+3）');
  }
  if (id === 'yang') { m.zi = Math.max(0, m.zi - 40); m.hp = clamp(meHp() + 10); res.push('医者三指搭脉，沉吟良久，开了一剂温补的方子。你按时服药，夜里睡得安稳了些。（体魄+10）'); }
  if (id === 'dingxing') {
    m.hp = clamp(meHp() + 2); m.xian = clamp(m.xian + 1);
    homeKids().filter(function (k) { return k.father != null; }).forEach(function (g) { const f = K(S, g.father); if (f) f.bond = clamp((f.bond || 0) + 2); });
    res.push('孙辈们挨个上前请安，最小的那个背错了诗，自己先咯咯笑起来。你也笑了。（体魄+2 贤名+1）');
  }
  if (id === 'jiaxun') {
    S.flags.jiaxun = S.year; m.xian = clamp(m.xian + 3);
    S.kids.forEach(function (k) { if (k.alive !== false && k.father == null) k.bond = clamp((k.bond || 0) + 2); });
    chronAdd(S, '女君口授家训，儿孙笔录成卷，藏于祠堂。', '传家');
    res.push('你把一生持家的分寸一条条说给儿孙听：何时该忍，何时该断，何时该放手。长孙伏案笔录，写满了一卷。（贤名+3）');
  }
  if (id === 'gy') { m.chong = clamp(m.chong + 2); res.push('你为郎君整冠理衣，他低头看你系带，出门前回身说了句「晚些回来」。宠+2。'); }
  if (id === 'xs') { m.chong = clamp(m.chong + 3); if (!S.walk.ye) S.walk.ye = 'me'; res.push('你叩开郎君寝院的门，温酒尚热。他笑着让你进来坐。宠+3' + (S.walk.ye === 'me' ? '，今夜之事便这样定了。' : '。')); }
  if (id === 'guan') { m.wei = clamp(m.wei + 3); m.zi += 15; res.push('议事厅里，管事们依次回话。你隔着屏风一句一句问下去，有个管事额上出了汗。威望+3，私库+15。'); }
  if (id === 'zuyi') { m.wei = clamp(m.wei + 2); m.xian = clamp(m.xian + 2); if (S.jia.alive !== false) m.jia = clamp(m.jia + 2); res.push('族老与诸房子弟齐聚议事厅，你在屏后陈说家规，族老抚须称是。'); }
  if (id === 'ding') { m.wei = clamp(m.wei + 2); m.zi += 20; concs().forEach(function (p) { adj(p, 'yuan', 2); }); res.push('你当众核定诸院月例，各院婢女回去报信，几处院里便有了低语声。'); }
  if (id === 'qin') { m.chong = clamp(m.chong + 4); S.flags.qinXun = S.turn; res.push('你在廊下抚了一曲，琴声随晚风飘进书斋。宠+4。'); }
  if (id === 'zhen') { S.flags.tiao = true; res.push('医者诊罢，开了温养之方：「女君气血渐足。」'); }
  if (id === 'xiang') { m.xian = clamp(m.xian + 2 + (hasSk(S, 'y3b') ? 2 : 0)); m.zi = Math.max(0, m.zi - 10); res.push('瓦官寺钟声里拈香三炷，为阿家与儿女祈福，布施十缗。'); }
  if (id === 'mai') {
    m.zi = Math.max(0, m.zi - 30);
    concs().forEach(function (p) { adj(p, 'yuan', -2); });
    res.push('东市置办吴绫数匹，回府分赏各院，诸妾面上都有了笑意。');
  }
  if (id === 'you') { m.xian = clamp(m.xian - 1); res.push('你在桃叶渡雇了一叶小舟，看两岸垂柳与画舫，心头松快了许多；只是坊间难免有人说高门女眷游冶。'); }
}
function runXun(pl) {
  const res = [];
  const m = S.me;
  const hk = homeKids();
  if (pl.chen) dayAct(pl.chen, res);
  if (pl.zhou) dayAct(pl.zhou, res);
  // 夜
  let sug = null;
  if (pl.ye === 'me') sug = 'me';
  else if (pl.ye && P(S, pl.ye)) {
    sug = pl.ye;
    adj(P(S, pl.ye), 'yuan', hasSk(S, 'j3a') ? -6 : -3); m.xian = clamp(m.xian + 2);
  }
  if (pl.ye === 'kid') { hk.forEach(function (k) { if (k.age < 18) k.bond = clamp(k.bond + 3); }); res.push('灯下陪儿女温书说话，' + hk.filter(function (k) { return k.age < 18; }).map(function (k) { return k.name; }).slice(0, 4).join('、') + '围坐身侧。'); }
  if (pl.ye === 'none') m.wei = clamp(m.wei + 1);
  const go = lordNight(sug);
  if (go === null) {
    if (pl.ye !== 'kid') res.push('长夜寂寂，唯有更漏。');
  } else if (go === 'me') {
    m.chong = clamp(m.chong + (sug === 'me' ? 6 : 3) + (hasSk(S, 'q4') ? 2 : 0));
    S.flags.lastNight = '郎君宿于正寝';
    res.push(sug === 'me' ? '郎君应邀过正寝。' : '你未曾相请，郎君却自己踱进了正寝。');
    S.flags.shiqin = { t: S.turn, sug: sug === 'me' };
    tryPreg('me', res);
  } else if (go === 'lou') {
    S.flags.lastNight = '郎君夜宿秦淮青楼';
    m.chong = clamp(m.chong - 1);
    suTick(res);
    res.push('郎君随几位同僚去了秦淮，一夜未归。门吏说，是在' + pickOne(['月华楼', '听雨舫', '玉笙楼']) + '听曲。（可往秦淮青楼寻他）');
  } else if (go === 'study') {
    S.flags.lastNight = '郎君独宿书斋';
    res.push(sug ? '你的话郎君听了，却仍独宿书斋，挑灯读《老子》。' : '郎君独宿书斋，挑灯读《老子》。');
  } else {
    const p = P(S, go);
    adj(p, 'chong', 5);
    S.flags.lastNight = '郎君宿于' + p.call + '处';
    if (sug && sug !== go) res.push('你劝郎君往' + (sug === 'me' ? '正寝' : P(S, sug).call + '处') + '，他却径往' + p.call + '处宿下。此乃郎君心意，非你所能强。');
    else res.push('郎君宿于' + p.call + '处。');
    tryPreg(go, res);
    if (p.rank >= 1 && !S.flags.shiqin && Math.random() < 0.5) S.flags.shiqin = { t: S.turn, qie: go };
  }
  if (sug === 'me' && go !== 'me' && go !== null) S.flags.shiqin = { t: S.turn, wait: true, go: go };
  if (go !== null && go !== 'lou') {
    concs().forEach(function (p) { if (p.id !== go) adj(p, 'chong', -1); });
    if (go !== 'me') m.chong = clamp(m.chong - 1);
  }
  // 自然成长（各依其教养之道）
  hk.forEach(function (k) { if (k.age < 18 && Math.random() < 0.3) teach(k, k.way, 0.5); });
  if (K(S, 'hu') && K(S, 'hu').raise === 'song' && alive('song') && Math.random() < 0.3) { const hu = K(S, 'hu'); hu.jing = clamp(hu.jing + 1); }
  // 孕育：生男生女由天
  pregRisk(res);
  if (m.preg) {
    m.preg++;
    if (m.preg === 10) res.push('<span class="text-dai">女君怀胎已满三月，医者说胎象坐稳了。</span>');
    if (m.preg === 19) res.push('<span class="text-dai">女君有娠七月，腹已隆起。阿家吩咐：此后莫要再出府走动。</span>');
    if (m.preg > PREG_FULL) {
      m.preg = 0;
      const lr = labor('me');
      if (lr === 'still') {
        m.hp = clamp(meHp() - 12); m.wei = clamp(m.wei - 2);
        res.push('<span class="text-zhu">女君临盆，苦熬一日一夜，产下的却是个已无声息的孩子。稳婆用襁褓裹了抱出去，没敢让你多看。（体魄-12）</span>');
        chronAdd(S, '女君临盆，胎死腹中。', '丧');
      } else {
        const k = birth('me', null);
        m.wei = clamp(m.wei + 8 + (hasSk(S, 'y2') ? 4 : 0)); m.jia = clamp(m.jia + 6);
        m.hp = clamp(meHp() - (lr === 'weak' ? 30 : 6));
        res.push('<span class="text-zhu">女君分娩，诞下' + k.title + k.name + '，看来是个' + k.trait + '的孩子。' +
          (lr === 'weak' ? '产后血崩，医者施针灌药整夜，才把你从鬼门关拉回来，元气大伤。（体魄-30）' : (lr === 'dead' ? '' : '母子平安。')) + '</span>');
        life(k, '生于正寝，生母女君' + meName(S) + '。', '生');
        if (lr === 'dead') {
          k.motherLost = true;
          meDie(meName(S) + '产后血崩不止，于正寝撒手人寰，年' + m.age + '。襁褓中的' + k.name + '还未睁眼看过阿母。', res);
        }
      }
    }
  }
  S.people.forEach(function (p) {
    if (p.status === 'gone' || !p.preg) return;
    p.preg++;
    if (p.preg > PREG_FULL) {
      p.preg = 0;
      const lr = labor(p.id);
      if (lr === 'still') {
        adj(p, 'yuan', 6);
        res.push('<span class="text-zhu">' + p.call + '临盆，孩子落地便没了气息。她抱着空襁褓哭了半夜。</span>');
        chronAdd(S, p.call + '临盆，胎死腹中。', '丧');
        return;
      }
      const k = birth(p.id, null);
      adj(p, 'chong', 10);
      if (lr === 'dead') {
        p.status = 'gone'; p.fate = '难产';
        k.raise = 'me'; k.bond = 50;
        const x = p.call + '临盆血崩，诞下' + k.title + k.name + '后便断了气，年' + (p.age || 22) + '。孩子无母，抱到正寝由女君抚养。';
        res.push('<span class="text-zhu">' + x + '</span>');
        chronAdd(S, x, '丧');
        life(k, '生于' + p.call + '处，生母难产而亡，自襁褓归嫡母抚养。', '生');
        return;
      }
      res.push('<span class="text-zhu">' + p.call + '临盆，诞下' + k.title + k.name + (k.raise === 'me' ? '，依前约归嫡母教养' : '') + (lr === 'weak' ? '。产后血崩，好歹救了回来' : '') + '。</span>');
      life(k, '生于' + p.call + '处' + (k.raise === 'me' ? '，依前约归嫡母教养' : '') + '。', '生');
    }
  });
  questXun(res);
  // 技艺 · 旬终之效
  if (hasSk(S, 'z3a')) m.wei = clamp(m.wei + 1);
  if (hasSk(S, 'z3b')) m.zi += 15;
  if (hasSk(S, 'j3b')) concs().forEach(function (p) { adj(p, 'yuan', -1); });
  if (hasSk(S, 'z4') && m.wei < 25) m.wei = 25;
  // 时序
  S.turn++;
  S.xun++;
  let monthEnd = false;
  if (S.xun > 2) {
    S.xun = 0; S.month++; monthEnd = true;
    if (S.month > 12) {
      S.month = 1; S.year++;
      skState(S).wu++; res.push('<span class="text-dai">【技艺】新岁有悟，悟性+1。</span>');
      yearTick().forEach(function (x) { res.push('<span class="text-dai">【岁事】' + x + '</span>'); });
    }
  }
  if (monthEnd) {
    const ivm = invitesMonth();
    if (ivm) res.push('<span class="text-ink-600"><b>【宴请】</b>' + ivm + '</span>');
    const es = estateMonth();
    if (es) res.push('<span class="text-ink-600"><b>【家业】</b>' + es + '</span>');
    desireMonth();
    waiMonth();
    { const qo = []; suMonth(qo); questMonth(qo); qo.forEach(function (x) { res.push(x); }); }
    const rq = renqing();
    if (rq) res.push(rq);
    const cl = clanMonth();
    if (cl) res.push('<span class="text-ink-600"><b>【世家】</b>' + cl + '</span>');
    const fe = festival();
    if (fe) res.push('<span class="text-jin"><b>【节令 · ' + fe.n + '】</b>' + fe.x + '</span>');
    const rc = rankCheck(S);
    if (rc.length) res.push('<span class="text-ink"><b>【月终考课】</b>' + rc.join('；') + '</span>');
    else res.push('<b class="text-ink">【月终考课】</b>诸院位份无升降。');
    S.promoReady = true;
  }
  return { res: res, monthEnd: monthEnd };
}

/* ===== 世家往来：人情如水，不走动便淡；交好有回报，交恶有麻烦 =====
 * 每月终：往来向常态回落 1（本家常态 60，余家 45）；世交（≥80）送节礼、通好（≥60）偶有提携，嫌隙（<35）偶有流言。 */
function clanMonth() {
  const out = [];
  Object.keys(S.clans || {}).forEach(function (c) {
    const o = S.clans[c], base = c === S.natal ? 60 : 45;
    if (o.rel > base) o.rel--; else if (o.rel < base && Math.random() < 0.3) o.rel++;
    const nm = CLAN_MIN[c][0] + '氏';
    if (o.rel >= 80 && Math.random() < 0.35) { S.me.zi += 30; out.push(nm + '以世交之谊送来节礼（私库+30）'); }
    else if (o.rel >= 60 && Math.random() < 0.15) { if (lordOn()) S.me.chong = clamp(S.me.chong + 2); S.me.wei = clamp(S.me.wei + 1); out.push(nm + '在清议中替郎君说了好话（宠+2 威望+1）'); }
    else if (o.rel < 35 && Math.random() < 0.3) { S.me.xian = clamp(S.me.xian - 2); out.push(nm + '女眷在宴上议论' + CLAN_MIN[S.house][0] + '家后宅（贤名-2）'); }
  });
  return out.length ? out.join('；') + '。' : '';
}

/* ===== 人情：府中人人对女君各有好感；好感低又有心机者会暗中出手，好感高者会相助、报信 =====
 * 好感：妾媵=100-怨，阿家=阿家之意，郎君=宠，子女=亲近，媳妇=100-怨，世家=往来。心机取其性情 sl。 */
function rqActors() {
  const a = [];
  S.people.forEach(function (p) { if (p.status !== 'gone') a.push({ kind: 'qie', o: p, n: p.call, hao: 100 - p.yuan, sl: concTrait(p).sl * (0.5 + (p.ye || 30) / 100) * ({ an: 0.3, kid: 1.2, wei: 1.2 }[p.yu] || 1) }); });
  if (S.jia.alive !== false) a.push({ kind: 'jia', n: '阿家', hao: S.me.jia, sl: jiaTrait(S).sl * 0.7 });
  if (lordOn()) a.push({ kind: 'lord', n: '郎君', hao: S.me.chong, sl: lordTrait(S).sl * 0.5 });
  S.kids.forEach(function (k) {
    if (k.alive === false || k.away || k.father != null) return;
    if (k.age >= 12) a.push({ kind: 'kid', o: k, n: k.name, hao: k.bond, sl: k.trait === '倔强' ? 1 : 0.6 });
    if (k.wife) a.push({ kind: 'wife', o: k, n: k.name + '之妻' + k.wife.name, hao: 100 - (k.wife.yuan || 20), sl: 0.9 });
  });
  (S.staff || []).forEach(function (x) { a.push({ kind: 'staff', o: x, n: STAFF_ROLE[x.id] + x.name, hao: Math.round((x.zhong + x.hao) / 2), sl: x.id === 'guan' ? 1.2 : (x.id === 'pei' ? 0.3 : 0.8) }); });
  if (S.gong && S.gong.alive !== false) a.push({ kind: 'gong', n: '阿舅', hao: S.gong.hao, sl: 0.5 });
  Object.keys(S.clans || {}).forEach(function (c) { a.push({ kind: 'clan', c: c, n: CLAN_MIN[c][0] + '氏', hao: S.clans[c].rel, sl: 0.6 }); });
  return a;
}
function harm(x) {
  const m = S.me, nm = x.n;
  // 识破：人缘、威望、心腹报信与技艺皆可防
  const pei = staffOf(S, 'pei');
  const sid = x.o && x.o.id ? x.o.id : null;
  if (sid && knowSecret(S, sid)) { m.wei = clamp(m.wei + 2); return '<span class="text-dai">' + nm + '本想对女君下手，可她的把柄捏在你手里——你只淡淡提了一句，她便白了脸，再不敢妄动。</span>'; }
  const foil = (m.ren || 50) / 250 + (m.wei - 40) / 300 + (hasSk(S, 'j1') ? 0.1 : 0) + (S.flags.warned ? 0.45 : 0) + (pei && pei.zhong >= 60 ? 0.12 : 0);
  if (Math.random() < foil) {
    S.flags.warned = false; m.wei = clamp(m.wei + 3);
    if (x.kind === 'qie') adj(x.o, 'chong', -4);
    return '<span class="text-dai">' + nm + '暗中算计女君，' + (foil > 0.5 ? '早有人通风报信，' : '') + '被你当场识破，按下不表，却记在了心里（威望+3）。</span>';
  }
  switch (x.kind) {
    case 'qie': {
      const p = x.o;
      if (m.preg && p.yuan >= 75 && Math.random() < 0.4) { m.preg = 0; m.xian = clamp(m.xian - 2); p.yuan = clamp(p.yuan - 5); return '<span class="text-zhu">女君饮了一碗安胎汤，当夜腹痛如绞——腹中骨肉没能保住。医者说汤里掺了寒凉之药，查到最后，只查到' + nm + '院中一个早已出府的婢女。</span>'; }
      return pickOne([
        function () { if (lordOn()) m.chong = clamp(m.chong - 6); return nm + '在郎君枕边哭诉女君苛待各院，郎君待你冷了几分（宠-6）。'; },
        function () { const z = Math.min(m.zi, 40 + Math.floor(Math.random() * 60)); m.zi -= z; return nm + '买通库房婢女，私库少了' + z + '缗，账上做得天衣无缝。'; },
        function () { if (S.jia.alive !== false) m.jia = clamp(m.jia - 6); return nm + '日日往北堂献殷勤，在阿家面前说你“不贤”（阿家-6）。'; },
        function () { m.xian = clamp(m.xian - 4); return nm + '把正寝里几句气话添油加醋传了出去，坊间都道女君善妒（贤名-4）。'; }
      ])();
    }
    case 'jia':
      if (!S.flags.lostKey && Math.random() < 0.4) { S.flags.lostKey = true; m.wei = clamp(m.wei - 6); return '阿家寻了个由头，收回库钥自管，满府都看在眼里（威望-6）。威望过四十方可再请回。'; }
      if (lordOn() && Math.random() < 0.5) {
        if (S.flags.yishuang) { if (S.me.chong < 55 && Math.random() < 0.5) { breakVow('阿家以“无后为大”相逼，郎君终于点头纳了妾'); addConc({ origin: '阿家娘家远亲之女', knot: '受阿家所托入府，专替北堂盯着正寝' }); return '阿家硬塞进一房远亲为妾，郎君没能再护住当初的誓言。'; } m.jia = clamp(m.jia - 4); return '阿家要为郎君纳妾，郎君当着北堂说：“儿已许她一生一世一双人。”阿家气得摔了茶盏（阿家-4）。'; }
        addConc({ origin: '阿家娘家远亲之女', knot: '受阿家所托入府，专替北堂盯着正寝' }); return '阿家嫌你不贤，做主为郎君纳了自己娘家的远亲为妾。'; }
      m.xian = clamp(m.xian - 3); return '阿家当着族中女眷的面数落你持家无方（贤名-3）。';
    case 'lord':
      m.wei = clamp(m.wei - 4); return '郎君冷落正寝已久，当众驳了你定下的规矩（威望-4）。';
    case 'gong':
      m.wei = clamp(m.wei - 4); return '阿舅在家宴上当众训斥你“妇道不修”，满座噤声（威望-4）。';
    case 'staff': {
      const st = x.o;
      if (st.id === 'guan') { const z = Math.min(m.zi, rndI(60, 160)); m.zi -= z; return '管家' + st.name + '做了假账，私库凭空少了' + z + '缗；你察觉时，账簿上已是天衣无缝。'; }
      if (st.id === 'ru') { const k = homeKids().filter(function (k) { return k.age < 8; })[0]; if (k) { k.hp = clamp((k.hp || 70) - 15); return '乳母' + st.name + '照看不经心，' + k.name + '夜里受了风寒，病了半月（健康-15）。'; } m.xian = clamp(m.xian - 2); return '乳母' + st.name + '在外头嚼舌根，说正寝刻薄下人（贤名-2）。'; }
      if (st.id === 'mei') { S.flags.meiBad = true; return '冰人' + st.name + '收了别家的钱，往后说亲恐怕要偏着人家。'; }
      m.xian = clamp(m.xian - 2); return STAFF_ROLE[st.id] + st.name + '把正寝的私话透给了外人（贤名-2）。';
    }
    case 'kid':
      if (lordOn()) m.chong = clamp(m.chong - 3);
      x.o.pa = clamp(paOf(x.o) + 2);
      return nm + '与你积怨已深，跑到郎君跟前告了你一状（宠-3）。';
    case 'wife':
      m.xian = clamp(m.xian - 3); concs().forEach(function (p) { adj(p, 'yuan', 2); });
      return nm + '在各院之间搬弄是非，说婆母偏心（贤名-3，诸妾怨+2）。';
    case 'clan': {
      const k = homeKids().find(function (k) { return !k.spouse && k.age >= 13; });
      if (k && Math.random() < 0.5) { k.bond = clamp(k.bond - 2); return nm + '与你家交恶，暗中坏了' + k.name + '的一门好亲事。'; }
      if (lordOn()) m.chong = clamp(m.chong - 3); m.wei = clamp(m.wei - 3); return nm + '指使门生上书弹劾郎君，郎君回府后怪你得罪了人（宠-3 威望-3）。';
    }
  }
  return '';
}
function kindness(x) {
  const m = S.me, nm = x.n;
  if (Math.random() < 0.4 && !S.flags.warned) { S.flags.warned = true; return nm + '悄悄遣人来说：“府中有人对女君不怀好意，女君当心。”（下一次暗算更易识破）'; }
  switch (x.kind) {
    case 'qie': m.xian = clamp(m.xian + 2); return nm + '亲手缝了一领夹衣送到正寝（贤名+2）。';
    case 'jia': m.wei = clamp(m.wei + 3); return '阿家当着族人夸你“持家有方”（威望+3）。';
    case 'lord': m.zi += 50; return '郎君从外头得了一匣明珠，带回来先给了你（私库+50）。';
    case 'gong': m.zi += 80; return '阿舅私下把一处庄子的地契交给你：“这个家，往后要靠你。”（私库+80）';
    case 'staff': {
      const st = x.o;
      if (st.id === 'guan') { m.zi += 40; return '管家' + st.name + '清出一笔旧欠，悉数交回库中（私库+40）。'; }
      if (st.id === 'ru') { homeKids().forEach(function (k) { if (k.age < 8) k.hp = clamp((k.hp || 70) + 8); }); return '乳母' + st.name + '日夜照看，孩子们都养得壮实（年幼子女健康+8）。'; }
      if (st.id === 'mei') { S.flags.meiGood = true; S.flags.meiBad = false; return '冰人' + st.name + '悄悄透话：有一门好亲事，下回议婚时先紧着府上。'; }
      S.flags.warned = true; return '陪嫁婢' + st.name + '夜里来报：“各院近来走动得勤，女君留心。”（下一次暗算更易识破）';
    }
    case 'kid': m.xian = clamp(m.xian + 2); return nm + '在外人面前处处维护你，人都说女君教子有方（贤名+2）。';
    case 'wife': m.jia = clamp(m.jia + 2); return nm + '晨昏定省、侍奉汤药，从无懈怠。';
    case 'clan': m.wei = clamp(m.wei + 2); return nm + '主母在宴上力挺你，诸家女眷都给了几分面子（威望+2）。';
  }
  return '';
}
/* ===== 青楼人物：鸨母花三娘（消息掮客）、名伎沈素娥（郎君的红颜知己，一条分段剧情） ===== */
function lou() {
  if (!S.lou) S.lou = { bao: { hao: 30 }, su: { stage: 0, lv: 0, hao: 30, met: false, friend: false, gone: false } };
  return S.lou;
}
function suTick(res) {
  const su = lou().su;
  if (su.gone || su.stage >= 3) return;
  su.lv++;
  if (su.stage === 0 && su.lv >= 2) { su.stage = 1; res.push('<span class="text-zhu">婢女悄悄说：郎君近来去秦淮，总是点同一个人——听雨舫的沈素娥，能诗善琴，人称“江左第一枝”。</span>'); }
}
/** 月终：素娥之事若一味放任，郎君会自己把人接进府 */
function suMonth(out) {
  const su = lou().su;
  if (su.gone || su.stage !== 1 || !lordOn()) return;
  if (su.friend) { S.me.chong = clamp(S.me.chong + 1); return; }
  if (su.lv >= 6) {
    su.stage = 3;
    if (S.flags.yishuang) { breakVow('郎君为秦淮沈素娥赎身，接入府中'); }
    addConc({ name: '沈素娥', call: '素娥', origin: '秦淮名伎，郎君亲自赎身', chong: 78, yuan: 45, ye: 65, knot: '郎君亲迎她入府，女君从未正眼看过她', yu: 'wei' });
    const x = '郎君为秦淮名伎沈素娥赎了身，一乘小轿从侧门抬进府来，事先未与女君说一个字。';
    chronAdd(S, x, '家'); out.push('<span class="text-zhu">' + x + '</span>');
  }
}
/* ===== 随机任务：每月可能有人托事，限期内办成有赏，误期有罚 ===== */
const QUEST_GEN = [
  function () { const c = pickOne(Object.keys(S.clans)); return { k: 'clan', c: c, base: S.clans[c].rel, t: CLAN_MIN[c][0] + '家主母寿辰', g: '阿家', d: CLAN_MIN[c][0] + '家主母寿辰将至，阿家嘱你备礼走动，使两家往来增进八分', due: 9 }; },
  function () { const n = 150 + rndI(0, 4) * 50; return { k: 'zi', n: n, t: '修缮家庙', g: '阿家', d: '家庙梁柱朽坏，阿家要你筹足' + n + '缗修缮（期满自私库支取）', due: 9 }; },
  function () { const k = pickOne(teachable().filter(function (x) { return x.raise === 'me'; })); if (!k) return null; const v = Math.min(95, Math.round(k.jing + 12)); return { k: 'kid', kid: k.id, v: v, t: k.name + '的功课', g: '塾师', d: '塾师说' + k.name + '经学尚浅，半年内须使其经学达到' + v, due: 18 }; },
  function () { if (!S.lord.car || !lordOn()) return null; const v = S.lord.car.qing + 6; return { k: 'qing', v: v, t: '名士品题', g: '郎君', d: '郎君想得名士品题，三月内使其' + CAR_PATH[S.lord.car.path].qing + '达到' + v, due: 9 }; },
  function () { const p = concs().filter(function (x) { return x.yuan >= 45; }).sort(function (a, b) { return b.yuan - a.yuan; })[0]; if (!p) return null; const v = Math.max(10, p.yuan - 15); return { k: 'calm', pid: p.id, v: v, t: '化解' + p.call + '心结', g: '阿家', d: p.call + '与你积怨日深，阿家怕闹出事来；三月内使其怨气降到' + v + '以下', due: 9 }; },
  function () { if (!lordOn()) return null; return { k: 'art', t: '郎君的心事', g: '郎君', d: '郎君念叨想要一件古物——去东市牙行拍下一件字画、古帖或古琴', due: 9 }; },
  function () { return { k: 'ting', t: '花三娘的托付', g: '鸨母花三娘', d: '花三娘托人带话：楼里有人散布你家谣言，请女君亲往秦淮青楼听一回曲，替她认一认人', due: 6 }; },
  function () { return { k: 'fy', t: '诸家走动', g: '阿家', d: '阿家说你近来少出门，本季须赴一次世家宴请', due: 9 }; },
  function () { const g0 = staffOf(S, 'guan'); if (!g0 || g0.zhong >= 60) return null; return { k: 'guan', t: '管家不安分', g: '陪嫁婢', d: '陪嫁婢说管家' + g0.name + '近来鬼祟；两月内使其忠诚达到60，或将他撤换', due: 6, nm: g0.name }; },
  function () { if (!S.estate || S.estate.debt < 200) return null; return { k: 'debt', base: S.estate.debt, t: '债主催逼', g: '管家', d: '债主上门催逼，三月内须偿还至少二百缗家债', due: 9 }; },
  function () { return { k: 'sz', t: '长干里失火', g: '坊中父老', d: '长干里夜里失火，数十户无家可归；去长干施粥一次', due: 6 }; }
];
function questOk(q) {
  switch (q.k) {
    case 'clan': return S.clans[q.c] && S.clans[q.c].rel >= q.base + 8;
    case 'zi': return S.me.zi >= q.n;
    case 'kid': { const k = K(S, q.kid); return k && k.jing >= q.v; }
    case 'qing': return S.lord.car && S.lord.car.qing >= q.v;
    case 'calm': { const p = P(S, q.pid); return !p || p.status === 'gone' || p.yuan <= q.v; }
    case 'art': return (S.flags.artT || 0) >= q.from;
    case 'ting': return (S.flags.louTing || 0) >= q.from;
    case 'fy': return (S.flags.fyT || 0) >= q.from;
    case 'guan': { const g0 = staffOf(S, 'guan'); return !g0 || g0.zhong >= 60 || g0.name !== q.nm; }
    case 'debt': return S.estate && S.estate.debt <= q.base - 200;
    case 'sz': return (S.flags.szT || 0) >= q.from;
  }
  return false;
}
function questReward(q) {
  const m = S.me;
  switch (q.g) {
    case '阿家': if (q.k === 'zi') m.zi -= q.n; if (S.jia.alive !== false) m.jia = clamp(m.jia + 8); m.xian = clamp(m.xian + 3); return '阿家之意+8 贤名+3';
    case '郎君': m.chong = clamp(m.chong + 6); return '郎君之宠+6';
    case '塾师': { const k = K(S, q.kid); if (k) k.bond = clamp(k.bond + 6); m.wei = clamp(m.wei + 3); return '亲近+6 威望+3'; }
    case '鸨母花三娘': lou().bao.hao = clamp(lou().bao.hao + 20); S.flags.warned = true; return '花三娘好感+20，下次暗算更易识破';
    case '陪嫁婢': m.wei = clamp(m.wei + 4); return '威望+4';
    case '管家': m.wei = clamp(m.wei + 3); return '威望+3';
    default: m.xian = clamp(m.xian + 5); return '贤名+5';
  }
}
function questFail(q) {
  const m = S.me;
  switch (q.g) {
    case '阿家': if (S.jia.alive !== false) m.jia = clamp(m.jia - 6); if (q.k === 'calm' && P(S, q.pid)) adj(P(S, q.pid), 'yuan', 8); return '阿家之意-6';
    case '郎君': m.chong = clamp(m.chong - 3); return '郎君之宠-3';
    case '塾师': m.wei = clamp(m.wei - 2); return '威望-2';
    case '鸨母花三娘': lou().bao.hao = clamp(lou().bao.hao - 10); m.xian = clamp(m.xian - 2); return '谣言越传越凶，贤名-2';
    case '管家': if (S.estate) S.estate.debt += 60; m.wei = clamp(m.wei - 4); return '债主闹上门，威望-4，债又添六十缗';
    default: m.wei = clamp(m.wei - 2); return '威望-2';
  }
}
function questMonth(out) {
  if (!S.quests) S.quests = [];
  if (S.quests.length < 3 && Math.random() < 0.5) {
    const used = S.quests.map(function (q) { return q.k; });
    const gens = QUEST_GEN.slice().sort(function () { return Math.random() - 0.5; });
    for (let i = 0; i < gens.length; i++) {
      const q = gens[i]();
      if (q && used.indexOf(q.k) < 0) { q.from = S.turn; q.due = S.turn + q.due; q.id = 'q' + S.turn + q.k; S.quests.push(q); out.push('<span class="text-dai"><b>【托付】</b>' + q.g + '：' + q.d + '（限' + cn(Math.round((q.due - S.turn) / 3)) + '月）</span>'); break; }
    }
  }
}
function questXun(res) {
  if (!S.quests || !S.quests.length) return;
  S.quests = S.quests.filter(function (q) {
    if (questOk(q)) { const r = questReward(q); chronAdd(S, '办成「' + q.t + '」。', '托付'); res.push('<span class="text-dai"><b>【托付已成】</b>' + q.t + '——' + r + '。</span>'); return false; }
    if (S.turn > q.due) { const r = questFail(q); res.push('<span class="text-zhu"><b>【托付误期】</b>' + q.t + '——' + r + '。</span>'); return false; }
    return true;
  });
}
/* ===== 牙行拍卖：每月朔日一换拍品，诸家管事同场竞价 ===== */
const LOTS = [
  { k: 'hua', n: '顾恺之《女史图》摹本', d: '虎头笔意，郎君必爱', base: 120 },
  { k: 'tie', n: '王右军《快雪帖》旧拓', d: '赠人可结一家之好', base: 160 },
  { k: 'tian', n: '吴兴良田地契', d: '田庄一处，秋收可观', base: 260 },
  { k: 'pu', n: '东市铺面契书', d: '铺面一间，月有进项', base: 220 },
  { k: 'yao', n: '辽东老参与麝香', d: '可保儿女康健', base: 90 },
  { k: 'zhu', n: '南海明珠一斛', d: '佩之赴宴，满座生辉', base: 110 },
  { k: 'qin', n: '嵇中散旧藏古琴', d: '琴声入书斋，郎君必来', base: 140 },
  { k: 'jing', n: '西域琉璃佛像', d: '供于北堂，阿家欢喜', base: 100 }
];
function auction() {
  const key = S.year * 12 + S.month;
  if (!S.auction || S.auction.key !== key) {
    const pool = LOTS.slice().sort(function () { return Math.random() - 0.5; }).slice(0, 3);
    S.auction = { key: key, lots: pool.map(function (l) { return Object.assign({}, l, { rival: pickOne(Object.keys(S.clans)), sold: false }); }) };
  }
  return S.auction;
}
function lotFx(lot) {
  const m = S.me;
  switch (lot.k) {
    case 'hua': S.flags.artT = S.turn; m.chong = clamp(m.chong + 6); return '你把画献给郎君，他在书斋里对着看了一整夜（宠+6）。';
    case 'tie': { S.flags.artT = S.turn; const c = pickOne(Object.keys(S.clans)); S.clans[c].rel = clamp(S.clans[c].rel + 15); return '你把帖子转赠' + CLAN_MIN[c][0] + '家主母，她爱不释手（往来+15）。'; }
    case 'tian': S.estate.tian++; return '田庄+1。';
    case 'pu': S.estate.pu++; return '铺面+1。';
    case 'yao': homeKids().forEach(function (k) { k.hp = clamp((k.hp || 70) + 15); }); return '儿女们服了补药，气色都好了（健康+15）。';
    case 'zhu': m.wei = clamp(m.wei + 4); m.xian = clamp(m.xian + 1); return '下回赴宴，诸家女眷都盯着你的珠串看（威望+4）。';
    case 'qin': S.flags.artT = S.turn; m.chong = clamp(m.chong + 4); m.xian = clamp(m.xian + 2); return '你在廊下抚琴，郎君循声而来（宠+4，贤名+2）。';
    case 'jing': if (S.jia.alive !== false) m.jia = clamp(m.jia + 8); return '佛像供进北堂，阿家念了一下午的经（阿家+8）。';
  }
  return '';
}
/* ===== 世家宴请：每月诸家发帖，赴宴须亲往其府；不去便是失礼 ===== */
const YAN_KIND = [
  { n: '赏花宴', d: '主母于别馆设宴赏花，诸家女眷皆至' }, { n: '满月宴', d: '府上小郎君满月，请吃汤饼' },
  { n: '寿宴', d: '为家中老夫人祝寿，宾客盈门' }, { n: '清谈雅集', d: '名士清谈、女眷联句，最见才学' },
  { n: '斗富宴', d: '主人家新得奇珍，请诸家来看，席间少不得比较' }, { n: '相看宴', d: '名为赏春，实为替家中儿女相看亲事' }
];
function invitesMonth() {
  const out = [];
  (S.invites || []).forEach(function (v) { if (!v.done && S.clans[v.c]) { S.clans[v.c].rel = clamp(S.clans[v.c].rel - 3); out.push(CLAN_MIN[v.c][0] + '家' + v.n + '你没去，人家记下了（往来-3）'); } });
  S.invites = [];
  Object.keys(S.clans).forEach(function (c) {
    const r = S.clans[c].rel;
    if (Math.random() < (r >= 60 ? 0.28 : (r >= 35 ? 0.15 : 0.05))) {
      const k = pickOne(YAN_KIND);
      S.invites.push({ c: c, n: k.n, d: k.d, li: r >= 60 ? 40 : 60 });
      out.push('<b>' + CLAN_MIN[c][0] + '家</b>送来请帖：' + k.n);
    }
  });
  return out.length ? out.join('；') + '。（请帖本月有效，须亲往其府）' : '';
}
function banquet(c) {
  const m = S.me, nm = CLAN_MIN[c][0] + '家', inv = { n: '' }, r = S.clans[c].rel;
  S.clans[c].rel = clamp(r + 6);
  const foes = Object.keys(S.clans).filter(function (k) { return k !== c && S.clans[k].rel < 30; });
  const kids = homeKids().filter(function (k) { return !k.spouse && k.age >= 13 && k.father == null; });
  const scenes = [
    function () { if (m.xian >= 55 || Math.random() < 0.4) { m.xian = clamp(m.xian + 3); return '席间联句，你一句“风定池莲自在香”满座称善（贤名+3）。'; } m.xian = clamp(m.xian - 1); return '席间联句，你一时语塞，被人抢了话头（贤名-1）。'; },
    function () { if (m.zi >= 300) { m.wei = clamp(m.wei + 3); return '诸家女眷暗暗比较首饰衣料，你一身吴绫压过了众人（威望+3）。'; } m.wei = clamp(m.wei - 2); return '诸家女眷比首饰，你袖中只一支旧钗，有人掩口而笑（威望-2）。'; },
    function () { if (S.lord.car) S.lord.car.jian = Math.min(3, S.lord.car.jian + 1); return '你与' + nm + '主母说起两家郎君的仕途，她答应在夫君面前提一句（举荐人+1）。'; }
  ];
  if (kids.length) scenes.push(function () { const k = pickOne(kids); if (!k.heart && Math.random() < 0.5) { k.heart = { clan: c, low: false, who: nm + pickOne(['二', '三', '四', '五']) + (k.sex === '男' ? '娘' : '郎') }; k.heartKnown = true; return '你带去的' + k.name + '与' + k.heart.who + '隔着屏风对了一首诗，回府路上，' + k.name + '一直望着车窗外。'; } k.bond = clamp(k.bond + 3); return nm + '主母拉着' + k.name + '的手看了又看，席后托人递话，有意结亲。'; });
  if (foes.length) scenes.push(function () { const f = pickOne(foes); m.xian = clamp(m.xian - 2); if (m.wei >= 55) { m.wei = clamp(m.wei + 3); return CLAN_MIN[f][0] + '家主母当众讥讽你家后宅不宁；你不疾不徐地回了一句，满座皆笑，她红了脸（威望+3）。'; } return CLAN_MIN[f][0] + '家主母当众讥讽你家后宅不宁，你一时竟答不上来（贤名-2）。'; });
  const t = pickOne(scenes)();
  return '你携礼赴' + nm + '之宴（往来+6）。' + t;
}
/* ===== 妾室所求：得之则安，失之则怨 ===== */
function desireMonth() {
  concs().concat(S.people.filter(function (p) { return p.status !== 'gone' && p.rank === 0 && !p.extra; })).forEach(function (p) {
    let ok = null;
    const myKids = S.kids.filter(function (k) { return k.mother === p.id && k.alive !== false && !k.away; });
    if (p.yu === 'chong') ok = p.chong >= 50;
    else if (p.yu === 'kid') ok = myKids.length ? myKids.every(function (k) { return k.raise === p.id && paOf(k) >= 40 && k.stance !== 'ya'; }) : (p.preg ? true : null);
    else if (p.yu === 'jia') ok = !!(S.flags['jiaHelp_' + p.id] && S.turn - S.flags['jiaHelp_' + p.id] <= 9);
    else if (p.yu === 'an') ok = true;
    else if (p.yu === 'wei') ok = p.rank >= 3 || S.flags.xieli === p.id;
    if (ok === true) p.yuan = clamp(p.yuan - 2);
    else if (ok === false) adj(p, 'yuan', p.yu === 'kid' ? 4 : 2);
  });
}
/* ===== 家业：田庄、铺面、月例、家债，每月一结 ===== */
function estateMonth() {
  const e = S.estate, m = S.me, out = [];
  if (!e) return '';
  const harvest = S.month === 9 || S.month === 10;
  let inc = 0, dw = null;
  // 嫁妆产业系统接管田庄铺面进项（见 src/app/estate.ts）；不可用时沿用原算法
  if (window.__wuyiDowry) { dw = window.__wuyiDowry.month(S); inc = dw.inc; }
  else {
    for (let i = 0; i < e.tian; i++) inc += harvest ? rndI(55, 100) : rndI(8, 22);
    for (let i = 0; i < e.pu; i++) inc += rndI(10, 45);
  }
  const C = lordOn() && S.lord.car;
  if (C && !C.out && !C.cap) inc += (10 - carLadder(C)[C.rank][1]) * 10 + (C.post === 'wai' ? 20 : 0); // 郎君俸禄
  const g = staffOf(S, 'guan');
  let skim = 0;
  if (g && g.zhong < 40) { skim = Math.round(inc * 0.35); inc -= skim; }
  if (S.flags.xieli && P(S, S.flags.xieli) && P(S, S.flags.xieli).yuan >= 60) { const t = Math.round(inc * 0.2); inc -= t; skim += t; }
  if (e.liyue === 'ke') { inc += 30; (S.staff || []).forEach(function (x) { x.zhong = clamp(x.zhong - 2); }); concs().forEach(function (p) { adj(p, 'yuan', 2); }); }
  if (e.liyue === 'hou') { inc -= 30; (S.staff || []).forEach(function (x) { x.zhong = clamp(x.zhong + 2); }); concs().forEach(function (p) { adj(p, 'yuan', -2); }); }
  m.zi = Math.max(0, m.zi + inc);
  out.push((dw ? '' : (harvest ? '秋收入仓，' : '')) + '田庄铺面本月进项' + inc + '缗' + (e.liyue === 'ke' ? '（克扣月例省下三十缗，下人与诸院颇有怨言）' : (e.liyue === 'hou' ? '（月例优厚，多支三十缗）' : '')));
  if (skim && Math.random() < 0.4) out.push('账上似乎有些对不上');
  if (dw && dw.text) out.push(dw.text);
  if (e.debt > 0) {
    const it = Math.ceil(e.debt * 0.02); e.debt += it;
    out.push('家债生息' + it + '缗，尚欠' + e.debt + '缗');
    if (e.debt >= 1500 && !S.flags.debtCrisis) {
      S.flags.debtCrisis = true; m.wei = clamp(m.wei - 8); if (S.jia.alive !== false) m.jia = clamp(m.jia - 6); if (lordOn()) m.chong = clamp(m.chong - 4);
      chronAdd(S, '债主登门讨债，在府门外吵嚷半日，满城皆知。', '家');
      out.push('<span class="text-zhu">债主登门讨债，府中颜面扫地（威望-8）</span>');
    }
  } else if (S.flags.debtCrisis) S.flags.debtCrisis = false;
  return out.join('；') + '。';
}
/* ===== 郎君仕途：每岁综合判定 =====
 * 升迁 ≈ 门第 + 举荐(姻亲) + 清望 + 功绩 + 圣眷 + 时局 − 党争 − 贪墨 − 兵权之忌 − 外戚之忌 − 本家失势；且受中正品评所限（军功可破格） */
function lordDie(why) {
  S.lord.alive = false;
  const sons = S.kids.filter(function (k) { return k.sex === '男' && k.alive !== false && k.father == null; }).sort(function (a, b) { return heirScore(S, b) - heirScore(S, a); });
  const h = sons[0];
  if (h) S.flags.heir = h.id;
  const x = '郎君' + S.lord.name + why + '，年' + S.lord.age + '。' + (h ? '族中议定，' + h.title + h.name + '承嗣为家主。' : '膝下无男嗣，族中议从宗族过继。') + '你自此称未亡人，仍主中馈。';
  chronAdd(S, x, '丧');
  return x;
}
function carUp(out, jump) {
  const c = S.lord.car, m = S.me;
  m.wei = clamp(m.wei + 4); m.zi += 20 + c.rank * 15;
  Object.keys(S.clans).forEach(function (k) { S.clans[k].rel = clamp(S.clans[k].rel + 2); });
  concs().forEach(function (p) { p.ye = clamp((p.ye || 30) + 3); adj(p, 'yuan', 1); });
  (S.staff || []).forEach(function (x) { x.zhong = clamp(x.zhong + 2); });
  const x = '郎君' + (jump ? '破格' : '') + '迁' + S.lord.office + '（' + cn(carPinOf(c.rank)) + '品）。' + (c.rank >= 5 ? '府邸扩建，添了一进院落与十数名仆役；' : '') + '月俸与赏赐俱增，官眷往来日密，女君出入，诸家女眷都要先起身让座。后宅诸院，也各自打起了算盘。';
  chronAdd(S, x, '仕'); out.push('<span class="text-jin">【仕途】' + x + '（威望+4）</span>');
  if (c.rank >= 5 && !S.flags.yishuang && concs().length < 6 && Math.random() < 0.3) {
    addConc({ origin: '同僚为贺郎君高升所赠', chong: 64, knot: '入府便知自己是一份贺礼，只想抓住些什么' });
    out.push('同僚为贺郎君高升，送来一位色艺双绝的美人，郎君收下了。');
  }
}
function carDown(out, why, hard) {
  const m = S.me, c = S.lord.car;
  const z = Math.min(m.zi, hard ? 200 : 80); m.zi -= z;
  concs().forEach(function (p) { adj(p, 'yuan', 4); });
  if (S.jia.alive !== false) m.jia = clamp(m.jia - 5);
  m.wei = clamp(m.wei - 3);
  let x = '郎君' + why + '。家中用度骤紧，各院月例减等、诸妾争抢用度，私库贴补' + z + '缗；阿家在北堂叹气，说是新妇命硬。';
  if (hard && c.tan && S.estate && S.estate.pu > 0) { S.estate.pu--; x += '御史查到府上产业，一间铺面被籍没。'; }
  if (hard && S.clans[S.natal] && S.clans[S.natal].rel >= 55 && Math.random() < 0.5) { S.flags.natalCall = S.year; x += '本家来信，问你可愿归宁——话里话外，是要接你回去。'; }
  chronAdd(S, x, '仕'); out.push('<span class="text-zhu">【仕途】' + x + '</span>');
}
function careerYear(out) {
  if (!lordOn() || !S.lord.car) return;
  const L0 = S.lord, c = L0.car, m = S.me, P0 = CAR_PATH[c.path];
  c.jian = Math.max(0, c.jian - 1);
  if (c.cap > 0) {
    c.cap--;
    if (c.cap) { out.push('<span class="text-zhu">【仕途】郎君仍陷于敌营，音信时断时续。</span>'); return; }
    c.juan = clamp(c.juan - 8); c.qing = clamp(c.qing + 4);
    const x = '郎君自敌营辗转逃归，形容枯槁，入门时你几乎认不出他。'; chronAdd(S, x, '仕'); out.push('<span class="text-jin">【仕途】' + x + '</span>'); m.chong = clamp(m.chong + 8); return;
  }
  if (c.out > 0) { c.out--; if (c.out) return; c.rank = Math.max(0, c.rank - 2); carSetOffice(S); const x = '郎君蒙恩起复，补' + L0.office + '。'; chronAdd(S, x, '仕'); out.push('<span class="text-jin">【仕途】' + x + '</span>'); return; }
  // 一岁之功
  if (c.path === 'wu') {
    if (Math.random() < 0.45) {
      const r = Math.random();
      if (r < 0.03 + (L0.age > 50 ? 0.02 : 0) + c.hurt * 0.01) { S.flags.lordWar = true; out.push('<span class="text-zhu">【仕途】' + lordDie('随军北伐，战死于淮北') + '</span>'); return; }
      if (r < 0.08) { c.cap = rndI(1, 3); c.fail++; const x = '郎君兵败被俘，陷于敌营，生死未卜。'; chronAdd(S, x, '仕'); out.push('<span class="text-zhu">【仕途】' + x + '</span>'); m.wei = clamp(m.wei - 4); return; }
      if (r < 0.2) { c.hurt++; c.gong += 6; out.push('<span class="text-zhu">【仕途】郎君阵前负伤，抬回府时血透重甲。你守了他三夜。</span>'); m.chong = clamp(m.chong + 4); }
      else if (r < 0.25 + (c.bing < 40 ? 0.1 : 0) && c.rank >= 2) { c.rank--; c.fail++; c.bing = clamp(c.bing - 10); c.juan = clamp(c.juan - 10); carSetOffice(S); carDown(out, '麾下兵变，被劾治军无方，降为' + L0.office, false); }
      else { const g = rndI(10, 22) + Math.round(c.cai / 20); c.gong += g; c.zhan++; c.bing = clamp(c.bing + 3); out.push('<span class="text-jin">【仕途】郎君斩获有功，军中声望日隆（军功+' + g + '）。</span>'); }
    }
    c.bing = clamp(c.bing + (S.flags.junliang === S.year ? 0 : -2));
  } else {
    const g = Math.round(c.cai / 15 + Math.random() * 6); c.gong += g;
    if (c.path === 'di' && Math.random() < 0.3 + c.cai / 250) { c.zj++; c.qing = clamp(c.qing + 3); out.push('【仕途】郎君' + pickOne(['兴修陂塘，灌田千顷', '清理积案，狱无冤滞', '劝课农桑，岁入大增', '招抚流民，编户齐民']) + '，记政绩一项（民望+3）。'); }
    if (c.path === 'wen' && c.rank >= 4 && Math.random() < 0.25) { c.dang++; out.push('<span class="text-zhu">【仕途】台城党争又起，郎君被人目为某派，记党争一次。</span>'); }
  }
  // 外任地方：灾荒、豪族、叛乱
  if (c.post === 'wai' && Math.random() < 0.45) {
    const ev = pickOne(['zai', 'hao', 'luan']);
    const help = c.suiren === true ? '你随任在侧，' : '';
    if (ev === 'zai') { if (m.zi >= 80) { m.zi -= 80; c.qing = clamp(c.qing + 6); c.zj++; out.push('【外任】' + c.wai + '大水，' + help + '你拿出私房八十缗助郎君赈济，百姓称颂（民望+6，政绩+1）。'); } else { c.qing = clamp(c.qing - 4); c.fail++; out.push('【外任】' + c.wai + '大水，赈济不力，流民塞道（民望-4，记失败一次）。'); } }
    else if (ev === 'hao') { if (c.tan < 3 && Math.random() < (c.suiren === true ? 0.3 : 0.55)) { m.zi += 120; c.tan++; out.push('【外任】' + c.wai + '豪族送来厚礼求郎君通融，郎君收下了（私库+120，贪腐+1）。'); } else { c.qing = clamp(c.qing + 3); out.push('【外任】' + help + '郎君拒了' + c.wai + '豪族的厚礼，豪族怀恨，却也敬他三分（民望+3）。'); } }
    else { c.gong += 8; if (c.path === 'wu') c.zhan++; else c.zj++; out.push('【外任】' + c.wai + '有山越作乱，郎君发兵平定（' + P0.gong + '+8）。'); }
  }
  // 政治风险
  const kin = carKin(S);
  c.susp = Math.round((c.path === 'wu' && c.rank >= 5 ? (c.rank - 4) * 7 : 0) + (kin >= 65 && c.rank >= 5 ? (kin - 60) / 2 : 0));
  const sc = carScore(S), req = carReq(S), reqOk = req.every(function (r) { return r[1]; });
  const top = c.rank >= 8, v = sc.v;
  let res = '留任';
  if (v >= 80) res = reqOk && !top && Math.random() < 0.85 ? 'up' : '留任';
  else if (v >= 60) res = reqOk && !top && Math.random() < 0.45 ? 'up' : (Math.random() < 0.5 ? 'ping' : '留任');
  else if (v >= 40) res = Math.random() < 0.3 ? 'fang' : '留任';
  else res = c.tan > 0 && Math.random() < 0.5 ? 'cha' : (Math.random() < 0.55 ? 'down' : '留任');
  if (res === 'up') {
    const jump = c.path === 'wu' && v >= 90 && c.rank < 7 && Math.random() < 0.4;
    c.rank += jump ? 2 : 1; c.nm = rndI(0, 5); c.gong = Math.round(c.gong * 0.5); c.zj = Math.max(0, c.zj - 2); c.zhan = 0;
    if (c.path === 'wen' && c.post === 'wai' && Math.random() < 0.6) { c.post = 'jing'; c.wai = ''; c.suiren = null; }
    carSetOffice(S); carUp(out, jump);
  } else if (res === 'ping') { c.nm = (c.nm || 0) + 1; carSetOffice(S); out.push('【仕途】郎君平调为' + L0.office + '，品秩如旧。'); }
  else if (res === 'fang' && c.path === 'wen' && c.post !== 'wai') { c.post = 'wai'; c.wai = pickOne(CAR_WAI); c.suiren = null; carSetOffice(S); out.push('<span class="text-zhu">【仕途】郎君考课平平，外放' + c.wai + '。随任还是留守建康，须你在正寝拿主意。</span>'); }
  else if (res === 'down' && c.rank > 0) { c.rank--; c.nm = 0; if (c.dang >= 2) S.flags.dangFall = true; carSetOffice(S); carDown(out, (c.dang >= 2 ? '卷入党争，' : '考课居下，') + '左迁' + L0.office, false); }
  else if (res === 'cha') {
    c.out = rndI(2, 4); S.flags.chaojia = c.tan >= 4; c.qing = clamp(c.qing - 20); carSetOffice(S);
    if (S.flags.chaojia && S.estate) { S.estate.tian = Math.floor(S.estate.tian / 2); S.estate.pu = Math.floor(S.estate.pu / 2); }
    carDown(out, S.flags.chaojia ? '贪墨败露，籍没家产，免官待罪' : '被劾受贿，有司立案调查，免官家居', true); c.tan = 0;
  } else if (!reqOk && v >= 60 && !top) out.push('【仕途】郎君考课颇佳，惜未合迁转之格（' + req.filter(function (r) { return !r[1]; }).map(function (r) { return r[0]; }).join('、') + '）。');
  if (c.post === 'wai' && c.suiren === null && res !== 'fang') out.push('<span class="text-zhu">郎君任职在外（' + L0.office + '），随任还是留守建康，须你在正寝拿主意。</span>');
  if (c.susp >= 15 && Math.random() < c.susp / 80) {
    c.juan = clamp(c.juan - 12); S.flags.carSusp = true;
    if (c.path === 'wu' && c.rank > 0) { c.rank--; carSetOffice(S); }
    out.push('<span class="text-zhu">【仕途】' + (c.path === 'wu' ? '郎君兵权日重，台城生疑，诏书一下，夺其部曲，改授' + L0.office + '。' : '外戚之势太盛，宫中已有猜忌，郎君数度请见不得。') + '（圣眷-12）</span>');
  }
  c.best = Math.max(c.best || 0, c.rank);
}
/** 外任之月：随任则夫妻相守、京中人脉渐疏；留京则郎君不在、带去的人得宠 */
function waiMonth() {
  const c = S.lord.car;
  if (!lordOn() || !c || c.post !== 'wai') return;
  if (c.suiren === true) { S.me.chong = clamp(S.me.chong + 1); Object.keys(S.clans).forEach(function (k) { if (Math.random() < 0.5) S.clans[k].rel = clamp(S.clans[k].rel - 1); }); homeKids().forEach(function (k) { if (k.age >= 6 && k.age < 18 && Math.random() < 0.3) { const st = pickOne(['jing', 'tan', 'shu']); k[st] = clamp(k[st] - 1); } }); }
  else if (c.suiren === false) {
    S.me.chong = clamp(S.me.chong - 1); const p = P(S, c.took); if (p && p.status !== 'gone') p.chong = clamp(p.chong + 1);
    if (!S.flags.yishuang && concs().length < 6 && Math.random() < 0.04) { addConc({ origin: c.wai + '地方豪族所献', chong: 62, knot: '是' + c.wai + '豪族安在郎君身边的人' }); chronAdd(S, '郎君在' + c.wai + '任上，收了地方豪族所献的女子。', '家'); }
  }
}
function lordAway() { const c = S.lord.car; return !!(c && (c.cap > 0 || (c.post === 'wai' && c.suiren !== true))); }
function breakVow(why) {
  S.flags.yishuang = false; S.flags.vowBroken = true; S.me.chong = clamp(S.me.chong - 5);
  chronAdd(S, '一生一世一双人之誓，终是破了：' + why + '。', '盟');
}
function addConc(o) {
  const nm = pickOne(['碧玉', '绿珠', '团扇', '莫愁', '采薇', '令姜', '阿纤', '翠娥', '明月', '素素'].filter(function (n) { return !S.people.some(function (p) { return p.call === n; }); }).concat(['新人']));
  S.people.push(Object.assign({ id: 'np' + S.turn + '_' + Math.floor(Math.random() * 100), name: nm, call: nm, rank: 2, role: '侍妾 · 新纳', chong: 55, yuan: 40, ye: 50, xing: pickOne(XING_N), home: pickOne(['shuige', 'dongxiang', 'xiyuan']), status: 'ok', age: 17 }, o));
}
function renqing() {
  const out = [], all = rqActors();
  // 害人：好感越低、心机越重越可能出手；每月至多一桩
  const bad = all.filter(function (x) { return x.hao < 35; }).map(function (x) { return { x: x, w: (35 - x.hao) * x.sl }; });
  const bw = bad.reduce(function (a, b) { return a + b.w; }, 0);
  if (bw > 0 && Math.random() < Math.min(0.55, bw / 120)) {
    let r = Math.random() * bw;
    const who = bad.find(function (b) { r -= b.w; return r <= 0; }) || bad[0];
    const t = harm(who.x); if (t) out.push(t);
  }
  // 相助：好感高者自有回报
  const good = all.filter(function (x) { return x.hao >= 70; });
  if (good.length && Math.random() < 0.25 + good.length * 0.03) { const t = kindness(pickOne(good)); if (t) out.push(t); }
  if (!out.length) return '';
  chronAdd(S, strip(out.join('')), '人情');
  return '<span class="text-ink"><b>【人情】</b>' + out.join('；') + '</span>';
}

/* ===== 节令：每至月初，若逢节则有家中故事 ===== */
const SEASON = ['', '孟春', '仲春', '季春', '孟夏', '仲夏', '季夏', '孟秋', '仲秋', '季秋', '孟冬', '仲冬', '季冬'];
function festival() {
  const m = S.me, jiaOn = S.jia.alive !== false, kids = homeKids();
  switch (S.month) {
    case 1: m.zi = Math.max(0, m.zi - 30); if (jiaOn) m.jia = clamp(m.jia + 3); concs().forEach(function (p) { adj(p, 'yuan', -2); });
      return { n: '元日', x: '合家于北堂拜岁，饮椒柏酒。你给各院赏了压岁钱（私库-30），阿家受了头一杯' + (jiaOn ? '（阿家+3）' : '') + '，诸妾怨-2。' };
    case 3: m.xian = clamp(m.xian + 2); if (lordOn()) m.chong = clamp(m.chong + 2);
      return { n: '上巳', x: '三月三日，阖府往青溪修禊。郎君与名士临水赋诗，回头见你折了一枝柳，也笑了（贤名+2' + (lordOn() ? ' 宠+2' : '') + '）。' };
    case 5: kids.forEach(function (k) { if (k.age < 18) k.bond = clamp(k.bond + 3); });
      return { n: '端午', x: '门上悬艾，你亲手为儿女系五彩续命缕' + (kids.length ? '（儿女亲近+3）' : '，膝下尚空，便系在了婢女腕上') + '。' };
    case 7: if (lordOn() && m.chong >= 50) { m.chong = clamp(m.chong + 4); return { n: '七夕', x: '乞巧之夜，郎君难得留在院中，陪你看牵牛织女隔河相望（宠+4）。' }; }
      m.xian = clamp(m.xian + 1); return { n: '七夕', x: '乞巧之夜，诸院女眷穿针于月下。郎君不知宿在何处，你独坐到月沉（贤名+1）。' };
    case 8: m.wei = clamp(m.wei + 2); return { n: '中秋', x: '八月望日，家宴赏月。你安排席次周全，长幼各得其所（威望+2）。' };
    case 9: if (jiaOn) m.jia = clamp(m.jia + 2); return { n: '重阳', x: '九月九日，扶阿家登府后小山，佩茱萸、饮菊花酒' + (jiaOn ? '（阿家+2）' : '') + '。' };
    case 12: m.zi = Math.max(0, m.zi - 40); m.wei = clamp(m.wei + 3); return { n: '腊日', x: '腊日祭祖，岁终犒赏仆婢（私库-40），阖府上下都道女君宽厚（威望+3）。' };
  }
  return null;
}

/* ===== 一年：世事变迁（皆由天时与各人自主，非数值惩罚） ===== */
function proposals(k) {
  const M0 = staffOf(S, 'mei');
  const q = kidAvg(k) + (k.di ? 10 : 0) + S.me.xian * 0.2 + (paOf(k) - 45) * 0.25 + (M0 ? (M0.hao - 50) * 0.15 : 0) + (S.flags.meiGood ? 10 : 0) - (S.flags.meiBad ? 10 : 0);
  S.flags.meiGood = false;
  const qc = S.lord.car && lordOn() ? S.lord.car.rank * 2 : 0;
  const cs = Object.keys(S.clans).map(function (c) { return { c: c, v: S.clans[c].rel + Math.random() * 30 }; }).sort(function (a, b) { return b.v - a.v; });
  const opts = [];
  cs.slice(0, q + qc >= 50 ? 3 : 2).forEach(function (x) {
    if (S.clans[x.c].rel < 20) return;
    let who = CLAN_MIN[x.c][0] + '家' + pickOne(['二', '三', '四', '五', '六', '七']) + (k.sex === '男' ? '娘' : '郎');
    if (k.heart && k.heart.clan === x.c) who = k.heart.who;
    opts.push({ clan: x.c, who: who, note: q >= 55 ? '门第相当，对方遣冰人亲来' : '对方家中次房，冰人语气平平' });
  });
  if (!opts.length) opts.push({ clan: null, who: k.sex === '男' ? '丹阳纪氏之女' : '吴兴沈氏之子', note: '次等士族，门第稍逊' });
  return opts;
}
function pushAsk(a) {
  a.id = 'a' + S.turn + '_' + Math.floor(Math.random() * 10000);
  a.y = S.year;
  S.asks.push(a);
}
function autoAsk(a, out) {
  const k = K(S, a.kid);
  if (a.kind === 'marry' && k && !k.spouse) {
    const r = marryKid(k, a.opts[0], lordOn() ? 'lord' : 'elder');
    out.push((lordOn() ? '女君迟迟未决，郎君自作主张。' : '女君迟迟未决，族中尊长出面。') + r.t);
  } else if (a.kind === 'career' && k && !k.career) {
    out.push('无人替' + k.name + '筹划，' + careerKid(k, 'free'));
  } else if (a.kind === 'quarrel') {
    const b = K(S, a.kid2);
    if (k) k.bond = clamp(k.bond - 3);
    if (b) b.bond = clamp(b.bond - 3);
    out.push((k ? k.name : '') + '与' + (b ? b.name : '') + '之争久无人断，彼此生了隔阂。');
  } else if (a.kind === 'clan' && S.clans[a.clan]) {
    S.clans[a.clan].rel = clamp(S.clans[a.clan].rel - 6);
    out.push(clanLabel(a.clan) + '所托迟迟无回音，渐渐冷了心。');
  } else if (a.kind === 'bing') {
    S.me.hp = clamp(meHp() - 5);
    out.push('女君的病拖了许久，无人拿主意，又重了几分。');
  } else if (a.kind === 'xifu') {
    S.flags.zhuMu = 'fen';
    out.push('诸媳之争无人裁断，各自拉拢婢仆，府里分成了几派。');
  } else if (a.kind === 'jiaoyao') {
    S.flags.keyHanded = true; S.me.wei = clamp(S.me.wei - 6);
    out.push('族中尊长做主，库钥交到了下一辈手里。（威望-6）');
  }
}
function kidYear(k, out) {
  if (k.alive === false) return;
  if (k.wife) k.wife.age = (k.wife.age || 16) + 1;
  if (k.age === 6 && !k.away) life(k, k.sex === '男' ? '入家塾开蒙，从塾师受《孝经》。' : '始习书算女红，读《诗》与《列女传》。', '子孙');
  // 心上人：各人自主，女君不得而知、不得而定
  if (!k.spouse && !k.heart && k.age >= 13 && Math.random() < 0.18) {
    const low = Math.random() < 0.15;
    if (low) k.heart = { clan: null, low: true, who: k.sex === '男' ? pickOne(['府中婢女青梅', '秦淮歌女子夜', '邻里寒门之女']) : pickOne(['寒门书生', '北府军中小校', '塾师之子']) };
    else {
      const c = pickOne(Object.keys(S.clans));
      k.heart = { clan: c, low: false, who: CLAN_MIN[c][0] + '家' + pickOne(['二', '三', '四', '五', '六', '七']) + (k.sex === '男' ? '娘' : '郎') };
    }
    k.heartKnown = k.bond >= 55;
    if (k.heartKnown) { pushAsk({ kind: 'heart', kid: k.id }); out.push(k.name + '红着脸来正寝，欲言又止。'); }
  }
  // 婚议
  const mAge = k.sex === '男' ? 17 : 14;
  if (!k.spouse && k.age >= mAge && k.age <= 40 && (!k.waitTo || k.age >= k.waitTo) && !hasAsk(k.id, 'marry')) {
    pushAsk({ kind: 'marry', kid: k.id, opts: proposals(k) });
    out.push('冰人登门，为' + k.name + '议婚。');
  }
  // 前程
  if (k.sex === '男' && k.age >= 18 && !k.career && !hasAsk(k.id, 'career')) {
    pushAsk({ kind: 'career', kid: k.id });
    out.push(k.name + '年已十八，州中正将评品第，前程待议。');
  }
  // 生育
  // 生育：男女听天由命；生得多少，看夫妇相得、性情与两家光景
  const fMul = ({ '相得': 1.3, '相敬': 1, '怨偶': 0.45 }[k.marr] || 1) * ({ '多情': 1.15, '孤高': 0.7, '沉静': 0.85 }[k.trait] || 1) *
    (k.wife && k.wife.yuan >= 50 ? 0.7 : 1) * (k.sex === '女' && k.spouse && S.clans && Object.keys(S.clans).some(function (c) { return k.spouse.indexOf(CLAN_MIN[c][0] + '氏') >= 0 && S.clans[c].rel < 35; }) ? 0.7 : 1);
  if (k.spouse && k.age <= 42 && (k.issue || 0) < 6 && Math.random() < 0.28 * fMul) {
    k.issue = (k.issue || 0) + 1;
    if (k.sex === '男' && !k.away) {
      const g = birth('in:' + k.id, k);
      out.push(k.name + '之妻' + k.wife.name + '诞下' + g.title + g.name + '。');
      life(g, '生于' + k.name + '房中，祖母' + meName(S) + '抱于膝上。', '生');
    } else if (k.sex === '女') {
      const x = '在夫家诞下一' + (Math.random() < 0.5 ? '子' : '女') + '，遣人送来红蛋。';
      life(k, x, '生');
      out.push('远嫁的' + k.name + x);
    }
  }
  // 仕途起落
  if (k.career && Math.random() < 0.22) {
    const ladder = OFF[k.track];
    if (ladder) {
      const r = Math.random();
      const up = 0.35 + (kidAvg(k) - 45) / 120 + (S.me.xian - 50) / 300;
      if (r < up && k.office < ladder.length - 1) {
        k.office++; k.career = '现任' + ladder[k.office];
        life(k, '迁' + ladder[k.office] + '。', '仕'); out.push(k.name + '迁' + ladder[k.office] + '。');
      } else if (r > 0.9 && k.office > 0) {
        k.office--; k.career = '左迁' + ladder[k.office];
        const x = pickOne(['坐事免官，旋又起用为', '为人所劾，左迁']) + ladder[k.office] + '。';
        life(k, x, '仕'); out.push(k.name + x);
      }
    } else {
      const lines = { yin: ['名士品题其“风神清令，有林下之风”', '雪夜泛舟访友，兴尽而返', '撰《东山记》一卷，传抄于建康'], fo: ['于会稽山寺讲《维摩诘经》，听者如堵', '与名僧论“即色游玄”，彻夜不倦'], zhuang: ['庄园岁入丰稔，奉私库四十缗', '修治陂塘，乡里称便'] }[k.track];
      if (lines) {
        const x = pickOne(lines);
        if (x.indexOf('四十缗') >= 0) S.me.zi += 40;
        life(k, x + '。', '仕'); out.push(k.name + x + '。');
      }
    }
  }
  // 婚姻冷暖
  if (k.spouse && Math.random() < 0.1) {
    if (k.marr === '怨偶' && Math.random() < 0.3) {
      const x = '与' + k.spouse + '离绝' + (k.sex === '女' ? '，携婢归宁本家' : '，新妇归其母家') + '。';
      life(k, x, '婚'); out.push(k.name + x);
      k.spouse = null; k.marr = null; k.wife = null; k.away = false; k.divorced = true; k.waitTo = k.age + 1;
    } else if (k.marr === '相得') {
      const x = k.sex === '女' ? '在夫家称贤，渐掌夫家中馈。' : '与妻子赌书泼茶，传为美谈。';
      life(k, x, '婚'); out.push(k.name + x);
    } else if (k.wife && k.wife.yuan >= 50) {
      out.push(k.name + '之妻' + k.wife.name + '晨省日疏，似对女君心存芥蒂。');
    }
  }
}
function yearTick() {
  const out = [];
  const m = S.me;
  m.age++;
  if (lordOn()) S.lord.age++;
  if (S.jia.alive !== false) S.jia.age = (S.jia.age || 52) + 1;
  S.people.forEach(function (p) { if (p.status !== 'gone') p.age = (p.age || 22) + 1; });
  S.kids.forEach(function (k) { if (k.alive !== false) k.age++; });
  // 郎君岁末分赐：资源厚薄只看郎君之爱，不分嫡庶
  if (lordOn()) {
    const mine = homeKids().filter(function (k) { return k.father == null; });
    mine.forEach(function (k) {
      const mom = k.mother === 'me' ? S.me.chong : (P(S, k.mother) ? P(S, k.mother).chong : 30);
      k.pa = clamp(paOf(k) + (mom >= 60 ? 1 : (mom < 25 ? -1 : 0)) - (paOf(k) > 55 ? 1 : 0));
      if (k.age >= 18) return;
      const g = paOf(k) >= 75 ? 3 : (paOf(k) >= 55 ? 2 : (paOf(k) >= 35 ? 1 : 0));
      for (let i = 0; i < g; i++) { const st = pickOne(['jing', 'tan', 'shu', 'yi']); k[st] = clamp(k[st] + 2); }
    });
    const young = mine.filter(function (k) { return k.age < 18; }).sort(function (a, b) { return paOf(b) - paOf(a); });
    if (young.length) out.push('郎君岁末分赐诸子女：' + young[0].name + '最得父心' + (young.length > 1 && paOf(young[young.length - 1]) < 35 ? '，' + young[young.length - 1].name + '几无所得' : '') + '（资源依郎君之爱分配，不论嫡庶）。');
  }
  // 逾期家事，由旁人作主
  S.asks = S.asks.filter(function (a) {
    if (S.year - a.y >= 2) { autoAsk(a, out); return false; }
    return true;
  });
  // 尊长与旧人：自然老去
  if (S.jia.alive !== false && S.jia.age >= 66 && Math.random() < (S.jia.age - 62) / 40) {
    S.jia.alive = false;
    const x = '阿家' + S.jia.name + '太夫人寿终于北堂，享年' + S.jia.age + '。北堂自此空寂，后宅大小事尽归女君。';
    chronAdd(S, x, '丧'); out.push(x);
    m.wei = clamp(m.wei + 6);
    if (S.flags.lostKey) S.flags.lostKey = false;
  }
  if (lordOn() && S.lord.age >= 60 && Math.random() < (S.lord.age - 56) / 50) {
    S.lord.alive = false;
    const sons = S.kids.filter(function (k) { return k.sex === '男' && k.alive !== false && k.father == null; }).sort(function (a, b) { return heirScore(S, b) - heirScore(S, a); });
    const h = sons[0];
    if (h) S.flags.heir = h.id;
    const x = '郎君' + S.lord.name + '卒，年' + S.lord.age + '。' + (h ? '族中议定，' + h.title + h.name + '承嗣为家主。' : '膝下无男嗣，族中议从宗族过继。') + '你自此称未亡人，仍主中馈。';
    chronAdd(S, x, '丧'); out.push(x);
  }
  S.people.forEach(function (p) {
    if (p.status === 'gone') return;
    if (p.age >= 62 && Math.random() < (p.age - 58) / 45) {
      p.status = 'gone'; p.fate = '卒';
      const x = p.call + '病逝于' + ({ dongxiang: '东厢', xiyuan: '西院', shuige: '水阁', bishe: '婢舍' }[p.home] || '府中') + '，年' + p.age + '。';
      chronAdd(S, x, '丧'); out.push(x);
      return;
    }
    // 旁人自有心思
    if (p.yuan >= 70 && Math.random() < 0.35 * concTrait(p).sl && lordOn()) { m.chong = clamp(m.chong - 5); out.push(p.call + '在郎君面前说了女君几句闲话，郎君待你淡了些。'); }
    else if (p.yuan <= 20 && Math.random() < 0.25) { m.xian = clamp(m.xian + 2); out.push(p.call + '亲手缝了一领夹衣送到正寝。'); }
  });
  // 郎君自有其意
  if (lordOn() && !S.flags.yishuang && S.lord.age < 52 && concs().length < 5 && S.me.chong < 30 && Math.random() < 0.15) {
    const nm = pickOne(['碧玉', '绿珠', '团扇', '莫愁', '采薇', '令姜', '阿纤', '翠娥', '明月', '素素'].filter(function (n) { return !S.people.some(function (p) { return p.call === n; }); }).concat(['新人']));
    const org = pickOne(['建康市井良家', '吴郡乐户', '会稽庄户之女', '北来流民之女']);
    S.people.push({ id: 'np' + S.turn, name: nm, call: nm, rank: 2, role: '侍妾 · 郎君新纳', origin: org, chong: 60, yuan: 25, ye: 20 + Math.floor(Math.random() * 50), xing: pickOne(XING_N), knot: pickOne(['初入高门，事事战兢', '自恃新宠，未将旧人放在眼里', '心中另有所念，入府非其所愿']), home: pickOne(['shuige', 'dongxiang', 'xiyuan']), status: 'ok', age: 17 });
    const x = '郎君与女君久疏，自外纳' + org + nm + '为侍妾，竟未与女君商量（宠爱过低时，郎君不再问你的意思）。';
    chronAdd(S, x, '家'); out.push(x);
  }
  careerYear(out);
  // 阿舅
  if (S.gong && S.gong.alive !== false) {
    S.gong.age++;
    if (S.gong.age >= 64 && Math.random() < (S.gong.age - 60) / 40) { S.gong.alive = false; const x = '阿舅' + S.gong.name + '卒，年' + S.gong.age + '。'; chronAdd(S, x, '丧'); out.push(x); }
  }
  // 子嗣康健：乳母、亲养、护持皆有影响；体弱者或夭
  S.kids.forEach(function (k) {
    adultRisk(k, out);
    if (k.alive === false || k.away) return;
    if (k.teacher && S.year <= k.teacher && k.age < 18) { ['jing', 'tan', 'shu'].forEach(function (st) { k[st] = clamp(k[st] + 3); }); }
    if (k.age >= 12) return;
    const ru = staffOf(S, 'ru');
    let d = rndI(-6, 6) + (k.raise === 'me' ? 2 : 0) + (k.stance === 'hu' ? 3 : 0) + (k.stance === 'ya' ? -2 : 0);
    if (k.nurse && ru) d += ru.zhong >= 50 ? 4 : -8;
    k.hp = clamp((k.hp || 70) + d);
    if (k.hp < 25 && Math.random() < 0.3) {
      k.alive = false;
      const x = k.title + k.name + '染病夭折，年方' + cn(Math.max(1, k.age)) + '岁。';
      chronAdd(S, x, '丧'); out.push('<span class="text-zhu">' + x + '</span>');
      if (k.mother === 'me' || k.raise === 'me') { m.wei = clamp(m.wei - 5); if (lordOn()) m.chong = clamp(m.chong - 3); }
      if (k.mother !== 'me' && P(S, k.mother)) adj(P(S, k.mother), 'yuan', k.raise === 'me' ? 30 : 10);
    }
  });
  // 一双人之誓：情淡则誓轻
  if (S.flags.yishuang && lordOn() && S.me.chong < 35 && Math.random() < 0.5) {
    breakVow('夫妻情淡，郎君从外头带回一位' + pickOne(['歌伎', '良家女', '同僚所赠的美人']));
    addConc({ origin: '郎君自外带回', knot: '入府时便知自己破了主母的誓约，处处小心' });
    out.push('<span class="text-zhu">郎君与女君情意日淡，当年“一生一世一双人”的誓言，终是破了。</span>');
  }
  // 子孙各有其生
  S.kids.slice().forEach(function (k) { kidYear(k, out); });
  // 手足之争、世家来往
  const hs = homeKids().filter(function (k) { return k.age >= 10 && k.father == null; });
  if (hs.length >= 2 && Math.random() < 0.3 && !S.asks.some(function (a) { return a.kind === 'quarrel'; })) {
    const a = pickOne(hs), b = pickOne(hs.filter(function (x) { return x !== a; }));
    pushAsk({ kind: 'quarrel', kid: a.id, kid2: b.id, topic: pickOne(['争家塾上座', '争一方王右军旧帖', '争郎君赏下的一匹青骢马', '因下人口角，互不相让']) });
    out.push(a.name + '与' + b.name + '起了争执。');
  }
  if (Math.random() < 0.35 && !S.asks.some(function (a) { return a.kind === 'clan'; })) {
    const c = pickOne(Object.keys(S.clans));
    pushAsk({ kind: 'clan', clan: c, topic: pickOne(['遭御史弹劾，求女君在郎君与亲旧间斡旋', '庄园遭水，遣人来借粮米', '与本家争会稽田界，遣人来议', '族中子弟犯事，求府上隐护']) });
    out.push(clanLabel(c) + '遣人登门，有事相托。');
  }
  // 女君体魄：年岁、心境、家资皆有影响；病重不治则早逝
  const maxYuan = S.people.reduce(function (a, p) { return p.status === 'gone' ? a : Math.max(a, p.yuan || 0); }, 0);
  m.hp = clamp(meHp() + rndI(-4, 4) + (m.age >= 50 ? -2 : 0) + (m.age >= 65 ? -3 : 0) + (m.zi >= 300 ? 1 : 0) + (maxYuan >= 80 ? -2 : 0));
  if (m.hp < 15 && Math.random() < 0.4) meDie(meName(S) + '久病不起，药石无灵，于正寝病逝，年' + m.age + '。', out);
  if (!S.ended) oldAge(out);
  // 寿终：六十至一百之间，依纪事、女君属性与儿孙状况综合而定
  if (!S.ended && m.age >= lifeSpan(S)) {
    S.ended = true;
    const grand = S.kids.filter(function (k) { return k.alive !== false && k.father != null; }).length;
    const x = meName(S) + (m.age >= 100 ? '寿至期颐，于正寝安然长逝。' : (m.age >= 85 ? '以耄耋之年，于正寝安然长逝，享年' + m.age + '。' : (m.age >= 70 ? '于正寝寿终，享年' + m.age + '。' : '积劳成疾，卒于正寝，年' + m.age + '。'))) +
      (grand ? '膝下孙辈' + cn(grand) + '人环侍。' : '') + '一生所养儿孙、所结恩怨，尽录于家族纪事。';
    chronAdd(S, x, '终'); out.push(x);
  }
  return out;
}

/* ===== 结旬与闲度 ===== */
/* 主线剧情照常推进；随机宅事只在月终由概率引擎掷骰（见 core.js rollRandEvent），未命中则本月无事 */
function nextPending(monthEnd) {
  if (hasPendingEvent(S)) return pickEvent(S);
  return monthEnd ? rollRandEvent(S) : null;
}
function showResult(list, monthEnd, head) {
  document.getElementById('resDate').textContent = head;
  document.getElementById('resList').innerHTML = (list.length ? list : ['岁月静好，无甚大事。']).map(function (x) {
    return '<li class="flex gap-2"><span class="mt-[8px] w-1.5 h-1.5 rounded-full bg-ink shrink-0"></span><span>' + x + '</span></li>';
  }).join('');
  const meta = S.pending ? metaOf(S.pending) : null;
  document.getElementById('resEv').innerHTML = meta
    ? '<span class="text-ink-400">宅事已发：</span><b class="text-zhu font-kai text-[16px]">' + meta.name + '</b><span class="text-ink-400"> · ' + meta.who + '</span>'
    : '<span class="text-ink-400">' + (S.ended ? '一生已尽。' : '宅中暂安。') + (S.asks.length ? '家事待决 <b class="text-zhu">' + S.asks.length + '</b> 桩' : '') + '</span>';
  document.getElementById('resGoEv').classList.toggle('hidden', !meta);
  document.getElementById('resAsk').classList.toggle('hidden', !(S.asks.length || S.ended));
  document.getElementById('resPromo').classList.toggle('hidden', !monthEnd || S.ended);
  document.getElementById('resPromo').classList.toggle('inline-flex', monthEnd && !S.ended);
  document.getElementById('resultMask').classList.remove('hidden');
  document.getElementById('resultMask').classList.add('flex');
  if (SEL !== null) { SEL = S.walk.at; VIEW = LOCS[SEL].map; keepCtx(); }
  renderAll();
  aiXunNote(list);
}
/* 墨灵旬记：接入 AI 时，把本旬流水账写成一段有人情味的小记（只叙事，不改数值） */
function aiXunNote(list) {
  if (!aiReady() || !list.length) return;
  const ul = document.getElementById('resList');
  const li = document.createElement('li');
  li.className = 'mt-3 pt-3 border-t border-dashed border-ink/20 text-[13px] text-ink-600 font-kai leading-relaxed';
  li.textContent = '墨灵执笔中……';
  ul.appendChild(li);
  const L = lordTrait(S), J = jiaTrait(S);
  const who = ['郎君' + S.lord.name + '性' + L.n + '（' + L.d + '）', '阿家性' + J.n].concat(concs().map(function (p) { return p.call + '性' + concTrait(p).n + '，宠' + p.chong + '怨' + p.yuan; })).join('；');
  aiChat([
    { role: 'system', content: '你是东晋高门宅斗游戏的史笔「墨灵」。把女君这一旬的流水账写成一段100字以内的旬记，像女君夜里写下的私记，有心事、有伏笔；只可依据所给事实，不得新增数值或重大事件；人物性格只能借言行流露，不可写出性格名。' },
    { role: 'user', content: '人物：' + who + '\n本旬：\n' + list.slice(0, 18).map(strip).join('\n') }
  ], { max: 260 }).then(function (t) { li.innerHTML = '<b class="text-zhu">墨灵旬记</b>　' + String(t).trim().slice(0, 200); }, function () { li.remove(); });
}
function endXun() {
  clearTimeout(endTimer);
  if (T) return;
  if (S.pending) { toast('宅事未决：须先往' + pendPlace() + '处置'); return; }
  if (S.ended) return;
  const w = S.walk;
  const day = w.res.map(function (x) { return '<b class="text-zhu font-kai">' + x.s + '时</b> ' + x.x; });
  if (w.left > 0) day.push('<b class="text-zhu font-kai">早歇</b> 余' + cn(w.left) + '个时辰未用，早早歇下。');
  let ye = w.ye;
  if (isOut()) {
    if (ye === 'me' && lordOn()) {
      S.me.chong = clamp(S.me.chong - 4);
      day.push('<span class="text-zhu">你遣婢请了郎君，自己却未归。郎君到寝阁扑了个空，在灯下坐了半晌，拂袖而去（宠-4）。</span>');
      ye = null;
    } else if (ye === 'kid') {
      day.push('<span class="text-zhu">儿女在灯下等你温书，等到睡着也没等来。</span>');
      ye = null;
    }
    if (!w.late) { S.me.xian = clamp(S.me.xian - 2); day.push('<span class="text-zhu">本旬夜宿府外，宗族中颇有闲话（贤名-2）。</span>'); }
  }
  const r = runXun({ chen: null, zhou: null, ye: ye });
  if (!S.ended) S.pending = S.pending || nextPending(r.monthEnd);
  addLog(S, strip(w.res.length ? w.res[w.res.length - 1].x : (r.res[0] || '一旬过去。')).slice(0, 48));
  S.walk = newWalk();
  saveGame(S);
  showResult(day.concat(r.res), r.monthEnd, '进入 ' + dateStr(S) + ' · ' + SEASON[S.month]);
  renderAll();
  if (S.flags.shiqin) { const sq = S.flags.shiqin; delete S.flags.shiqin; saveGame(S); openShiqin(sq); }
}
function autoPlan(i) {
  const t = teachable().filter(function (k) { return k.raise === 'me'; });
  return {
    chen: S.flags.lostKey ? (S.jia.alive !== false ? 'xing' : 'ji') : 'zhong',
    zhou: t.length ? 'jiao:' + t[i % t.length].id : 'shu',
    ye: homeKids().some(function (k) { return k.age < 18; }) ? 'kid' : 'none'
  };
}
function skipTime(n) {
  if (S.pending || S.ended) return;
  const before = S.asks.length;
  const keep = [];
  let monthEnd = false, i = 0;
  while (i < n) {
    const r = runXun(autoPlan(i));
    i++;
    if (r.monthEnd) monthEnd = true;
    r.res.forEach(function (x) { if (x.indexOf('<span') === 0) keep.push(x); });
    if (S.ended || S.asks.length > before || S.pending) break;
  }
  addLog(S, '岁月流转，闲度' + cn(i) + '旬。');
  S.walk = newWalk();
  saveGame(S);
  showResult(keep.slice(-40), monthEnd, '闲度' + cn(i) + '旬 · 进入 ' + dateStr(S) + (S.asks.length > before ? ' · 有家事待决' : ''));
  renderAll();
}

/* ===== 踏勘（仿 MUD）：所在之物可察看、拾取；行囊赠物；衣箱更衣；郎君专页；侍寝剧情 ===== */
if (!S.mud) S.mud = { bag: {}, own: ['su', 'ziyi'], wear: 'su', know: {} };
if (!S.mud.eq) { S.mud.eq = { fa: 'muzan', zhuang: 'sumian', xie: 'bulv', pei: '' }; ['muzan', 'sumian', 'bulv', 'fengchai'].forEach(function (k) { if (S.mud.own.indexOf(k) < 0) S.mud.own.push(k); }); }
/* 物品：tag 决定受赠者喜恶 */
const ITEMS = {
  chai: { n: '本家旧钗', icon: 'mdi:diamond-stone', tag: 'jin', d: '本家带来的一支金钗，样式已旧，却是阿母亲手插在你鬓上的。' },
  ziteng: { n: '一串紫藤', icon: 'mdi:flower-outline', tag: 'hua', d: '中庭新折的紫藤，香气清浅，插瓶可养三五日。' },
  shiliu: { n: '西院石榴', icon: 'mdi:fruit-cherries', tag: 'shi', d: '老石榴树上结的果子，籽多，俗谓宜子。' },
  lianzi: { n: '新剥莲子', icon: 'mdi:seed-outline', tag: 'shi', d: '水阁池中的莲蓬，剥出一捧莲子，清心去火。' },
  mo: { n: '松烟墨', icon: 'mdi:brush', tag: 'mo', d: '库中旧藏的易水松烟墨，研开有淡淡松香。' },
  tan: { n: '一束檀香', icon: 'mdi:candle', tag: 'xiang', d: '库房里收着的檀香，供佛焚读皆宜。' },
  jing: { n: '《维摩诘经》写本', icon: 'mdi:book-open-page-variant-outline', tag: 'xuan', d: '瓦官寺沙门所赠的经卷，字迹端谨。' },
  nang: { n: '蜀锦香囊', icon: 'mdi:bag-personal-outline', tag: 'xiang', d: '东市买的蜀锦香囊，内填苏合香。', price: 30 },
  bi: { n: '宣城紫毫', icon: 'mdi:fountain-pen-tip', tag: 'mo', d: '宣城诸葛氏所制紫毫笔，书家珍之。', price: 40 },
  yupei: { n: '和田玉佩', icon: 'mdi:circle-double', tag: 'jin', d: '温润如脂的玉佩，雕作双鱼。', price: 80 },
  gong: { n: '雕漆角弓', icon: 'mdi:bow-arrow', tag: 'wu', d: '荆州匠人所制角弓，弓背髹朱漆。', price: 60 },
  qupu: { n: '新声曲谱', icon: 'mdi:music-clef-treble', tag: 'yue', d: '秦淮新出的吴声曲谱，抄得工整。', price: 25 },
  yanzhi: { n: '红蓝胭脂', icon: 'mdi:lipstick', tag: 'hua', d: '以红蓝花汁所制的胭脂，色若朝霞。', price: 20 },
  cha: { n: '一包新茶', icon: 'mdi:tea-outline', tag: 'shi', d: '武昌新贡的茶饼，碾开有兰香。' },
  meihua: { n: '一枝腊梅', icon: 'mdi:flower', tag: 'hua', d: '后园折的腊梅，插在胆瓶里满室生香。' },
  qingmei: { n: '一兜青梅', icon: 'mdi:fruit-grapes-outline', tag: 'shi', d: '后园摘的青梅，酸得人眯眼，煮酒正好。' },
  shu: { n: '一卷旧书', icon: 'mdi:book-outline', tag: 'xuan', d: '从书斋借出的一卷《世说》旧抄本，页边有郎君的批注。' },
  jiu: { n: '一坛桂花酒', icon: 'mdi:glass-wine', tag: 'shi', d: '郎君寝院里存的桂花酒，封泥未动。' },
  juan: { n: '一匹吴绫', icon: 'mdi:texture-box', tag: 'bu', d: '库中吴绫，薄如蝉翼。取用须记入出库账。' },
  liu: { n: '一枝新柳', icon: 'mdi:leaf', tag: 'hua', d: '桃叶渡口折的柳枝。折柳赠人，有留别之意。' },
  tang: { n: '一包饧糖', icon: 'mdi:candy-outline', tag: 'shi', d: '长干里担子上买的麦芽饧糖，孩子们最爱。', price: 2 },
  nang2: { n: '亲绣香囊', icon: 'mdi:bag-personal-outline', tag: 'xiang', d: '你亲手绣的香囊，针脚细密，内填艾叶。' }
};
/* 衣箱 */
const SLOTS = [['yi', '衣裳', 'mdi:hanger'], ['fa', '发饰', 'mdi:hair-dryer-outline'], ['zhuang', '妆容', 'mdi:lipstick'], ['xie', '鞋履', 'mdi:shoe-heel'], ['pei', '配饰', 'mdi:necklace']];
const OUTFITS = {
  su: { n: '素纱襦裙', d: '家常衣裳，素净得体。', fx: '无' },
  ziyi: { n: '绛紫大袖衫', d: '女君的礼服，金线缘边，压得住场面。', fx: '受晨省、议事时威望额外+1；郎君觉得太端着' },
  yuebai: { n: '月白广袖', d: '月白纱罗，广袖如云，灯下尤显清雅。', fx: '郎君夜来之意+5；侍寝时郎君心喜', price: 50 },
  hong: { n: '石榴红裙', d: '石榴红的六幅罗裙，艳而不俗。', fx: '风流郎君大喜；端方阿家看不惯', price: 60 },
  nan: { n: '男装幞头', d: '一身青衫幞头，扮作少年郎。', fx: '易装入青楼听曲时不易被认出', price: 30 },
  zhezhi: { n: '缥色曲裾', d: '缥青深衣，绕襟三重，古意盎然。', fx: '清谈雅集时添几分名士气', price: 45 },
  /* 发饰 */
  muzan: { slot: 'fa', n: '乌木簪', d: '一支素乌木簪，绾髻利落。', fx: '无' },
  buyao: { slot: 'fa', n: '金步摇', d: '金枝缀珠，行步则摇。', fx: '宴饮时颇为显眼', price: 40 },
  huadian: { slot: 'fa', n: '簪花', d: '时令鲜花簪于鬓边。', fx: '郎君觉得娇俏', price: 3 },
  fengchai: { slot: 'fa', n: '累丝凤钗', d: '陪嫁之物，母亲亲手为你插上。', fx: '思及母家，心下稍安', src: '陪嫁' },
  /* 妆容 */
  sumian: { slot: 'zhuang', n: '素面', d: '洗尽铅华，不施粉黛。', fx: '无' },
  emei: { slot: 'zhuang', n: '远山黛', d: '眉如远山，淡扫蛾眉。', fx: '郎君多看一眼', price: 8 },
  meihua: { slot: 'zhuang', n: '梅花妆', d: '额间点一朵五瓣梅花钿。', fx: '新奇别致，惹人注目', price: 12 },
  tizhuang: { slot: 'zhuang', n: '啼妆', d: '薄拭目下，若含泪痕。', fx: '楚楚可怜；端方阿家不喜', price: 10 },
  /* 鞋履 */
  bulv: { slot: 'xie', n: '布履', d: '软底布履，行走无声。', fx: '无' },
  tuoxie: { slot: 'xie', n: '高齿木屐', d: '名士所好的木屐，登山去前齿。', fx: '出游时步履轻健', price: 15 },
  tougai: { slot: 'xie', n: '重台履', d: '鞋头高翘，缀以锦绣。', fx: '礼服相配，端庄有度', price: 25 },
  /* 配饰 */
  yupei: { slot: 'pei', n: '玉组佩', d: '行则鸣佩，环珮叮当。', fx: '威仪自生', price: 55 },
  tuanshan: { slot: 'pei', n: '纨扇', d: '素绢团扇，可遮半面。', fx: '夏日清凉', price: 6 },
  xiangnang: { slot: 'pei', n: '随身香囊', d: '内盛苏合香，暗香盈袖。', fx: '郎君近身时心喜', price: 10 },
  zhuyao: { slot: 'pei', n: '郎君所赠玉环', d: '郎君亲手系在你腰间的一枚羊脂玉环。', fx: '见之如见郎君', src: '郎君所赠' },
  yuguan: { slot: 'pei', n: '御赐金钿', d: '宫中所赐，内造之物。', fx: '人前极有体面', src: '特殊赏赐' }
};
function oSlot(k) { return (OUTFITS[k] && OUTFITS[k].slot) || 'yi'; }
function grantOutfit(k) { if (OUTFITS[k] && S.mud.own.indexOf(k) < 0) { S.mud.own.push(k); return true; } return false; }
/* 郎君所好：随夫家门风而定 */
const LORD_LIKE = { wang: 'mo', xie: 'xuan', yu: 'mo', huan: 'wu', xi: 'xiang', gu: 'yue', lu: 'mo', yu2: 'xuan' };
const TAG_N = { bu: '布帛', jin: '金玉', hua: '花草脂粉', shi: '果蔬吃食', mo: '笔墨', xiang: '香', xuan: '经卷玄言', wu: '弓马', yue: '音律' };
const TOPIC = { mo: '论右军笔法', xuan: '清谈《庄子》', wu: '说荆州兵事', xiang: '论《黄庭》养生', yue: '听你唱一支吴歌' };
function lordLike() { return LORD_LIKE[S.house] || 'xuan'; }
function lordHate() { const n = lordTrait(S).n; return (n === '端方' || n === '清旷' || n === '淡泊' || n === '疏淡') ? 'jin' : (n === '豪爽' ? 'xiang' : 'hua'); }
/* 所在之物：look 察看；take 拾取（每旬一次）；know 察看后识得郎君一桩心意 */
const THINGS = {
  qinge: [
    { id: 'jing', n: '铜镜', look: '镜面磨得极亮。镜中人眉目尚带稚气，鬓边却已梳成了妇人髻。', act: '对镜理妆', fx: function () { return '你对镜细细描了眉。今日着' + OUTFITS[S.mud.wear].n + '，倒也相宜。'; } },
    { id: 'chai', n: '旧钗匣', look: '匣里几支本家带来的钗，最底下一支金钗用红绳缠着。', take: 'chai', once: true },
    { id: 'qin', n: '帐后之琴', look: '一张桐木琴，龙池里刻着本家堂号。弦有些松了。', act: '调弦试音', fx: function () { return '你调好琴弦，随手拨了一段《幽兰》，琴声出了窗。'; } },
    { id: 'xiang', n: '衣箱', look: '两口樟木衣箱，是你更衣之处。', open: 'bag' }
  ],
  shuzhai: [
    { id: 'jian', n: '案上残笺', look: function () { return '笺上是郎君未写完的句子，旁边批着几个小字。看得出他近来最爱' + TAG_N[lordLike()] + '。'; }, know: 'like' },
    { id: 'zhu', n: '麈尾', look: '白玉柄的麈尾，清谈时执在手中。柄上磨得温润。' }
  ],
  langyuan: [
    { id: 'an', n: '案头杂物', look: function () { return '侍童收拾案头时嘀咕：“郎君最厌人送' + TAG_N[lordHate()] + '，上回有人送了，原样退回去了。”'; }, know: 'hate' },
    { id: 'chang', n: '鹤氅', look: '檐下挂着一领鹤氅，袖口有一处脱线。' }
  ],
  zhongting: [
    { id: 'teng', n: '紫藤架', look: function () { return S.month >= 3 && S.month <= 5 ? '紫藤开得正盛，一嘟噜一嘟噜垂下来。' : '紫藤架上只剩老藤，花期在暮春。'; }, take: 'ziteng', every: 3, cond: function () { return S.month >= 3 && S.month <= 5; }, no: '花期未到（暮春三至五月）' },
    { id: 'jing2', n: '古井', look: '井栏上有绳痕。仆婢说，前朝有个侍妾投过这口井。' }
  ],
  xiyuan: [{ id: 'shu', n: '老石榴树', look: function () { return S.month >= 7 && S.month <= 9 ? '树下落了几个熟透的石榴，院里的婢女远远看着你。' : '石榴树' + (S.month <= 6 ? '才开花，果子还早。' : '叶子落尽了。'); }, take: 'shiliu', every: 3, cond: function () { return S.month >= 7 && S.month <= 9; }, no: '石榴秋天才熟（七至九月）' }],
  shuige: [{ id: 'lian', n: '池中莲蓬', look: function () { return S.month >= 6 && S.month <= 8 ? '池里莲蓬低垂，赤鲤在叶下游。' : '池中只剩残荷。'; }, take: 'lianzi', every: 3, cond: function () { return S.month >= 6 && S.month <= 8; }, no: '莲蓬夏末才有（六至八月）' }],
  kufang: [
    { id: 'mo', n: '笔墨架', look: '库中收着几锭旧墨，都登在册上。取一锭须记入出库账。', take: 'mo', every: 6, need: function () { return S.flags.lostKey ? '钥匙已被阿家收回，库房取不得' : ''; } },
    { id: 'tan', n: '香料柜', look: '檀、沉、苏合各有一格，钥匙在你手里。每月取用有定数。', take: 'tan', every: 3, need: function () { return S.flags.lostKey ? '钥匙已被阿家收回，库房取不得' : ''; } },
    { id: 'zhang', n: '账簿', look: function () { return '翻开账簿：私库现存' + S.me.zi + '缗。管事的字迹工整，可有几笔采买价钱高得蹊跷。'; } }
  ],
  beitang: [{ id: 'kan', n: '佛龛', look: '长明灯下供着一尊鎏金弥勒。阿家每日在此诵经，龛前蒲团磨得发亮。' }],
  waguansi: [{ id: 'jing3', n: '经案', look: '沙门见你虔诚，将一卷写经相赠。写经费工，一季才得一卷。', take: 'jing', every: 9 }],
  zhengyuan: [
    { id: 'ping', n: '堂上屏风', look: '一架云母屏风，画的是《列女图》。妾媵晨省时便跪在屏风前的阶下。' },
    { id: 'ta', n: '女君坐榻', look: function () { return '坐榻上铺着' + (S.me.wei >= 60 ? '新换的紫貂褥子，管事们回话时连头也不敢抬。' : '半旧的锦褥。管事们回话时，偶尔会偷眼打量你。'); } }
  ],
  bishe: [
    { id: 'zao', n: '灶台', look: '灶上煨着一锅粥，几个小婢围着说闲话，见你来了忙散开。', act: '听婢女闲话', fx: function () { const cs = concs(); if (!cs.length) return '婢女们说的都是些柴米琐事。'; const p = pickOne(cs); return '你在窗下听了一阵：' + p.call + (p.chong >= 60 ? '近来常被郎君召去书斋伺候笔墨。' : (p.status === 'yuan' ? '这几日常常一个人掉眼泪。' : '院里的婢女嫌她赏钱给得少。')); } },
    { id: 'zaojiao', n: '皂角盆', look: '一盆泡着皂角的衣裳，上头搭着一条男子的汗巾。' }
  ],
  jiashu: [
    { id: 'zi', n: '廊下习字', look: function () { const ks = homeKids().filter(function (k) { return k.age >= 5 && k.age < 18; }); return ks.length ? '廊下挂着' + ks.map(function (k) { return k.name; }).join('、') + '的习字，' + pickOne(ks).name + '那张写得最好，塾师用朱笔圈了。' : '廊下挂着塾师自己临的帖，还没有学童的字。'; } },
    { id: 'jie', n: '戒尺', look: '塾师案头一柄戒尺，磨得油亮。' }
  ],
  yishi: [{ id: 'ce', n: '名籍簿', look: function () { return '府中婢仆名籍一册：妾媵' + concs().length + '人，儿女' + homeKids().length + '人。翻到最后一页，墨迹还新。'; } }],
  fumen: [{ id: 'li', n: '门吏', look: function () { return '门吏躬身道：“女君。”又低声补一句：“' + (S.flags.lastNight ? '昨夜' + S.flags.lastNight + '。' : '近来府中安静。') + '”'; } }],
  taoyedu: [{ id: 'chuan', n: '画舫', look: '画舫上有人唱《桃叶歌》：“桃叶复桃叶，渡江不用楫。”', act: '听一支曲', fx: function () { return '你在柳荫下听完一支曲，心也宽了些。'; } }],
  qinglou: [{ id: 'deng', n: '楼前灯笼', look: '红纱灯笼一串串挂到檐下，门口的龟奴见你是女眷，神色古怪。' }],
  houyuan: [{ id: 'mei', n: '老梅', look: function () { return (S.month >= 10 || S.month <= 2) ? '梅花开了，暗香浮动。' : '梅树只剩枝叶，树下落着几颗青梅。'; } }, { id: 'qq', n: '秋千', look: '秋千绳上磨得发亮，是孩子们常来的地方。', act: '荡一回秋千', fx: function () { return '你荡了几下，裙角飞起来，像回到了出嫁前。'; } }],
  citang: [{ id: 'pu', n: '族谱', look: function () { return CLAN_MIN[S.house][0] + '氏族谱。翻到最后一页，郎君名下记着：' + (S.kids.length ? S.kids.map(function (k) { return k.name + '（' + (k.di ? '嫡' : '庶') + '）'; }).join('、') : '尚无子嗣') + '。'; } }, { id: 'pai', n: '神主牌位', look: '最上面是渡江的始祖，往下一代代排开。阿舅的牌位还很新。' }],
  majiu: [{ id: 'ma', n: '青骢马', look: function () { return lordCar() && lordCar().path === 'wu' ? '郎君常骑它往军府去，马鞍上还挂着弓袋。' : '郎君偶尔骑它出城踏青，平日只是养着。'; } }, { id: 'fu', n: '马夫', look: '马夫是个闷葫芦，见你来了只是躬身。' }],
  jiaomen: [{ id: 'lao', n: '老苍头', look: '门房老苍头耳背，打着盹。从这里出去，北堂多半不会知道——除非运气不好。' }],
  dongshi: [{ id: 'si', n: '绸缎铺与杂货摊', look: '吴绫蜀锦、湖笔香料、胭脂衣裳，样样都有，只是要钱。', open: 'shop' }]
};
/* 拿取的再生周期（以旬计）：默认一月；once 一生一次；季节与钥匙等条件见 cond / need */
function takeState(at, t) {
  if (!t.take) return 'none';
  if (t.once && S.mud.bag['once_' + t.id]) return '已取过了';
  if (t.cond && !t.cond()) return t.no || '此时没有';
  if (t.need) { const n = t.need(); if (n) return n; }
  const g = (S.mud.got || {})[at + t.id], every = t.every || 3;
  if (!t.once && g != null && S.turn - g < every) { const left = every - (S.turn - g); return '已取 · ' + (left >= 3 ? '约' + cn(Math.ceil(left / 3)) + '月' : cn(left) + '旬') + '后再有'; }
  if ((S.mud.bag[t.take] || 0) >= 3) return '行囊里已有三件，带不下了';
  if (t.cost && S.me.zi < t.cost) return '私库不足';
  return '';
}
function wGot() { if (!S.walk.got) S.walk.got = {}; return S.walk.got; }
function thingLook(t) { return typeof t.look === 'function' ? t.look() : t.look; }
function mudThingsHtml(at) {
  const ts = thingsAt(at);
  if (!ts.length) return '';
  return '<div class="' + CARD + '"><p class="text-[12px] text-ink-400 tracking-widest">此间之物 · 点物察看</p><div class="mt-2 flex flex-wrap gap-1.5">' + ts.map(function (t) {
    return '<button onclick="mudLook(\'' + at + '\',\'' + t.id + '\')" class="px-2.5 py-1 rounded-[3px] border border-ink/20 bg-paper/60 text-[13px] hover:border-zhu hover:text-zhu flex items-center gap-1"><iconify-icon icon="mdi:magnify" class="text-[14px]"></iconify-icon>' + t.n + '</button>';
  }).join('') + '</div><div id="mudLookBox"></div></div>';
}
function mudLook(at, id) {
  const t = thingsAt(at).find(function (x) { return x.id === id; });
  if (!t) return;
  if (t.open) { setTab('bag'); renderBag(t.open); return; }
  if (t.know && !S.mud.know[t.know]) { S.mud.know[t.know] = true; saveGame(S); toast('识得郎君一桩心意，可在「郎君」页查看'); renderLordPane(); }
  const got = wGot(), taken = t.take && (t.once ? S.mud.bag['once_' + t.id] : got[at + t.id]);
  let btn = '';
  if (t.take) btn += '<button ' + (taken ? 'disabled ' : '') + 'onclick="mudTake(\'' + at + '\',\'' + t.id + '\')" class="px-3 py-1 rounded-[3px] bg-dai text-paper-light text-[12px] disabled:opacity-40">' + (taken ? '已取' : '拿取 · ' + ITEMS[t.take].n) + '</button>';
  if (t.act) btn += '<button ' + (got[at + t.id] ? 'disabled ' : '') + 'onclick="mudAct(\'' + at + '\',\'' + t.id + '\')" class="px-3 py-1 rounded-[3px] border border-ink/30 text-[12px] disabled:opacity-40">' + t.act + '</button>';
  if (!document.getElementById('mudLookBox')) return;
  document.getElementById('mudLookBox').innerHTML = '<div class="mt-2 p-2.5 rounded-[3px] bg-paper/80 border-l-2 border-zhu text-[13px] leading-relaxed"><b class="font-kai">' + t.n + '</b>：' + thingLook(t) + (btn ? '<div class="mt-2 flex gap-2">' + btn + '</div>' : '') + '</div>';
}
function mudTake(at, id) {
  const t = thingsAt(at).find(function (x) { return x.id === id; });
  if (!t || takeState(at, t)) return;
  if (t.once) S.mud.bag['once_' + t.id] = 1;
  S.mud.got = S.mud.got || {}; S.mud.got[at + t.id] = S.turn;
  if (t.cost) S.me.zi -= t.cost;
  S.mud.bag[t.take] = (S.mud.bag[t.take] || 0) + 1;
  const extra = t.pen ? t.pen() : '';
  walkLog(shiNow(), '在' + LOCS[at].name + (t.cost ? '花' + t.cost + '缗买了' : '取了') + ITEMS[t.take].n + '，收入行囊。' + extra);
  saveGame(S); renderTop(S); toast('得「' + ITEMS[t.take].n + '」'); renderLog(); renderBag();
}
function mudAct(at, id) {
  const t = thingsAt(at).find(function (x) { return x.id === id; });
  if (!t || !t.act || wGot()[at + t.id]) return;
  wGot()[at + t.id] = 1;
  const x = t.fx();
  if (id === 'qin' && lordOn()) { S.flags.qinXun = S.turn; }
  walkLog(shiNow(), x + (id === 'qin' && lordOn() ? '（今旬郎君夜来之意略增）' : ''));
  if (t.make) { S.mud.bag[t.make] = Math.min(3, (S.mud.bag[t.make] || 0) + 1); renderBag(); }
  saveGame(S); renderTop(S); toast(strip(x).slice(0, 24)); renderLog();
}
function bagItems() { return Object.keys(S.mud.bag).filter(function (k) { return ITEMS[k] && S.mud.bag[k] > 0; }); }
/* 赠物：受赠者在此且未安寝；喜好不同效果不同 */
function giftTargets() { return here(S.walk.at).filter(function (a) { return a.kind !== 'npc' && !a.w.sleep; }); }
function giveItem(key, it) {
  const a = ALL.find(function (x) { return x.key === key; }), I = ITEMS[it];
  if (!a || !I || !S.mud.bag[it] || S.walk.at !== a.w.at) return;
  S.mud.bag[it]--;
  let msg = '';
  if (a.kind === 'lord') {
    const like = I.tag === lordLike(), hate = I.tag === lordHate();
    const d = like ? 6 : (hate ? -3 : 2);
    S.me.chong = clamp(S.me.chong + d);
    if (like) S.mud.know.like = true; if (hate) S.mud.know.hate = true;
    if (like && S.me.chong >= 70 && grantOutfit('zhuyao')) msg = '郎君接过' + I.n + '，沉吟片刻，解下腰间玉环系在你身上：“此物伴我多年，赠卿。”（宠+' + d + ' · 得玉环）'; else
    msg = like ? '郎君接过' + I.n + '，眼睛一亮，把玩良久：“卿倒知我。”（宠+' + d + '）' : (hate ? '郎君瞥了一眼' + I.n + '，淡淡道：“搁着罢。”（宠' + d + '）' : '郎君含笑收下' + I.n + '。（宠+' + d + '）');
  } else if (a.kind === 'jia') {
    const d = I.tag === 'xiang' || I.tag === 'xuan' ? 5 : (I.tag === 'shi' ? 3 : 1);
    S.me.jia = clamp(S.me.jia + d);
    msg = '阿家收下' + I.n + (d >= 5 ? '，难得露了笑：“新妇有心。”' : '，点了点头。') + '（阿家+' + d + '）';
  } else if (a.kind === 'conc') {
    adj(a.p, 'yuan', I.tag === 'hua' || I.tag === 'jin' ? -6 : -3);
    msg = a.n + '受宠若惊地接过' + I.n + '，敛衽谢恩。（其怨渐消）';
  } else if (a.kind === 'staff') {
    a.x.zhong = Math.min(100, a.x.zhong + 4); a.x.hao = Math.min(100, a.x.hao + 6);
    msg = a.n + '受宠若惊，捧着' + I.n + '连连叩谢。（忠+4 · 好感+6）';
  } else if (a.kind === 'kid') {
    a.k.bond = clamp(a.k.bond + (I.tag === 'shi' ? 5 : 3));
    msg = a.n + '捧着' + I.n + '欢喜不尽。（亲近+' + (I.tag === 'shi' ? 5 : 3) + '）';
  }
  walkLog(shiNow(), msg);
  saveGame(S); toast(strip(msg)); renderTop(S); renderAll();
}
function wearOn(id) {
  if (S.walk.at !== 'qinge') { toast('须回寝阁方可更衣'); return; }
  if (S.mud.own.indexOf(id) < 0) return;
  const sl = oSlot(id);
  if (sl === 'yi') S.mud.wear = id; else S.mud.eq[sl] = S.mud.eq[sl] === id ? '' : id;
  if (sl !== 'yi' && !S.mud.eq[sl]) { walkLog(shiNow(), '你卸下了' + OUTFITS[id].n + '。'); saveGame(S); toast('卸下' + OUTFITS[id].n); renderBag(); renderLog(); renderPlace(); return; }
  walkLog(shiNow(), '你在寝阁换上了' + OUTFITS[id].n + '。');
  saveGame(S); toast('换上' + OUTFITS[id].n); renderBag(); renderLog(); renderPlace();
}
function buy(kind, id) {
  if (S.walk.at !== 'dongshi') return;
  const o = kind === 'o' ? OUTFITS[id] : ITEMS[id];
  if (S.me.zi < o.price) { toast('私库不足'); return; }
  S.me.zi -= o.price;
  if (kind === 'o') S.mud.own.push(id); else S.mud.bag[id] = (S.mud.bag[id] || 0) + 1;
  walkLog(shiNow(), '在东市花' + o.price + '缗置办了' + o.n + '。');
  saveGame(S); toast('购得' + o.n); renderTop(S); renderBag('shop'); renderLog();
}
let BAGV = 'bag';
function renderBag(v) {
  if (v) BAGV = v;
  const el = document.getElementById('pane-bag');
  if (!el) return;
  const at = S.walk.at, tg = giftTargets(), b = 'px-2.5 py-1 rounded-[3px] text-[12px] ';
  const seg = function (k, n) { return '<button onclick="renderBag(\'' + k + '\')" class="' + b + (BAGV === k ? 'bg-ink text-paper-light' : 'border border-ink/25 hover:bg-ink/10') + '">' + n + '</button>'; };
  let h = '<div class="flex gap-1.5">' + seg('bag', '行囊') + seg('wear', '衣箱') + (at === 'dongshi' ? seg('shop', '东市采买') : '') + '<span class="ml-auto text-[12px] text-ink-400 self-center">身着 · <b class="text-ink">' + OUTFITS[S.mud.wear].n + '</b></span></div>';
  if (BAGV === 'shop' && at !== 'dongshi') BAGV = 'bag';
  if (BAGV === 'bag') {
    const its = bagItems();
    h += '<div class="' + CARD + '">' + (tg.length ? '<p class="text-[12px] text-ink-400">此间可受赠者：' + tg.map(function (a) { return a.n; }).join('、') + '</p>' : '<p class="text-[12px] text-ink-400">此间无人可赠。行至有人之处，方可赠物。</p>') +
      (its.length ? its.map(function (k) {
        const I = ITEMS[k];
        return '<div class="mt-2 p-2 rounded-[3px] bg-paper/60 border border-ink/10"><div class="flex items-center gap-2"><iconify-icon icon="' + I.icon + '" class="text-[18px] text-zhu"></iconify-icon><b class="text-[14px]">' + I.n + '</b><span class="text-[11px] text-ink-400">×' + S.mud.bag[k] + ' · ' + TAG_N[I.tag] + '</span></div><p class="mt-0.5 text-[12px] text-ink-600">' + I.d + '</p>' +
          (tg.length ? '<div class="mt-1.5 flex flex-wrap gap-1">' + tg.map(function (a) { return '<button onclick="giveItem(\'' + a.key + '\',\'' + k + '\')" class="' + b + 'bg-dai text-paper-light">赠' + a.n + '</button>'; }).join('') + '</div>' : '') + '</div>';
      }).join('') : '<p class="mt-2 text-[13px] text-ink-600">行囊空空。各院之物可察看拿取，东市亦可采买。</p>') + '</div>';
  } else if (BAGV === 'wear') {
    h += '<div class="' + CARD + '"><p class="text-[12px] text-ink-400">' + (at === 'qinge' ? '在寝阁，可随意更衣理妆。' : '须回寝阁方可更衣理妆。') + '</p>' + SLOTS.map(function (sl) {
      const ks = S.mud.own.filter(function (k) { return OUTFITS[k] && oSlot(k) === sl[0]; });
      if (!ks.length) return '';
      return '<p class="mt-3 text-[12px] font-bold text-ink-600 flex items-center gap-1"><iconify-icon icon="' + sl[2] + '"></iconify-icon>' + sl[1] + '</p>' + ks.map(function (k) {
        const O = OUTFITS[k], on = sl[0] === 'yi' ? S.mud.wear === k : S.mud.eq[sl[0]] === k;
        return '<div class="mt-1.5 p-2 rounded-[3px] border ' + (on ? 'border-zhu bg-zhu/5' : 'border-ink/10 bg-paper/60') + ' flex items-center gap-2"><span class="flex-1 min-w-0"><b class="text-[14px]">' + O.n + '</b>' + (O.src ? ' <span class="text-[10px] px-1 rounded-[2px] border border-jin/60 text-jin">' + O.src + '</span>' : '') + ' <span class="text-[12px] text-ink-600">' + O.d + '</span><span class="block text-[11px] text-dai">' + O.fx + '</span></span>' +
          (on && sl[0] === 'yi' ? '<span class="text-[12px] text-zhu shrink-0">身着</span>' : '<button ' + (at !== 'qinge' ? 'disabled ' : '') + 'onclick="wearOn(\'' + k + '\')" class="' + b + (on ? 'border border-zhu text-zhu' : 'bg-ink text-paper-light') + ' disabled:opacity-40 shrink-0">' + (on ? '卸下' : (sl[0] === 'yi' ? '更衣' : '佩戴')) + '</button>') + '</div>';
      }).join('');
    }).join('') + '<p class="mt-3 text-[11px] text-ink-400">东市可置办更多衣饰；亦有些物件，须机缘方能得之。</p></div>';
  } else {
    const row = function (kind, k, O) { const own = kind === 'o' && S.mud.own.indexOf(k) >= 0; return '<div class="mt-2 flex items-center gap-2 text-[13px]"><b class="flex-1">' + O.n + ' <span class="text-[11px] text-ink-400 font-normal">' + (O.fx || O.d) + '</span></b><button ' + (own || S.me.zi < O.price ? 'disabled ' : '') + 'onclick="buy(\'' + kind + '\',\'' + k + '\')" class="' + b + 'bg-zhu text-paper-light disabled:opacity-40 shrink-0">' + (own ? '已有' : O.price + '缗') + '</button></div>'; };
    h += '<div class="' + CARD + '"><p class="text-[12px] text-ink-400">私库 ' + S.me.zi + ' 缗</p>' + Object.keys(OUTFITS).filter(function (k) { return OUTFITS[k].price; }).map(function (k) { return row('o', k, OUTFITS[k]); }).join('') +
      '<div class="my-2 border-t border-dashed border-ink/20"></div>' + Object.keys(ITEMS).filter(function (k) { return ITEMS[k].price; }).map(function (k) { return row('i', k, ITEMS[k]); }).join('') + '</div>';
  }
  el.innerHTML = h;
}
/* 郎君专页：性情、喜恶（需察知）、此刻去处、近夜宿处 */
function renderLordPane() {
  const el = document.getElementById('pane-lord');
  if (!el) return;
  if (!lordOn()) { el.innerHTML = '<div class="' + CARD + '"><p class="text-[13px] text-ink-600">郎君已逝。灯下只余他留下的那柄麈尾。</p></div>'; return; }
  const L = S.lord, LT = lordTrait(S), a = ALL.find(function (x) { return x.kind === 'lord'; }), K = S.mud.know;
  const where = a && a.w ? LOCS[a.w.at] : null, same = a && a.w && a.w.at === S.walk.at;
  const c = S.me.chong, mood = c >= 75 ? '情深意笃' : (c >= 50 ? '相敬如宾' : (c >= 25 ? '淡淡的' : '形同陌路'));
  const row = function (k, v) { return '<div class="flex gap-3 py-1 border-b border-dashed border-ink/10 text-[13px]"><span class="w-16 shrink-0 text-ink-400">' + k + '</span><span class="flex-1">' + v + '</span></div>'; };
  el.innerHTML = '<div class="' + CARD + '"><div class="flex items-center gap-3"><span class="w-14 h-14 rounded-full bg-ink text-paper-light grid place-items-center font-kai text-[26px]">' + avaChar(L.name) + '</span><div><p class="font-kai text-[24px] leading-tight">' + L.name + ' <span class="text-[13px] text-ink-400">字' + L.zi + '</span></p><p class="text-[12px] text-ink-600">' + L.office + ' · 年' + L.age + '</p></div>' +
    '<span class="ml-auto text-right"><span class="block text-[11px] text-ink-400">夫妻之情</span><b class="font-kai text-[18px] text-zhu">' + mood + '</b></span></div>' +
    '<div class="mt-2 h-1.5 rounded-full bg-ink/10 overflow-hidden"><div class="h-full bg-zhu" style="width:' + c + '%"></div></div></div>' +
    '<div class="' + CARD + '">' + row('性情', LT.n + ' · ' + LT.d) + row('雅好', L.hobby || '好庄老清谈') +
    row('所喜', K.like ? TAG_N[lordLike()] + '<span class="text-ink-400"> · 可与他' + TOPIC[lordLike()] + '</span>' : '<span class="text-ink-400">尚未察知——或可去书斋看看他案上的笺</span>') +
    row('所厌', K.hate ? TAG_N[lordHate()] : '<span class="text-ink-400">尚未察知——郎君寝院的侍童嘴碎</span>') +
    row('近夜', S.flags.lastNight || '—') + row('今旬夜事', nightName(S.walk.ye)) + '</div>' +
    '<div class="' + CARD + '"><p class="text-[12px] text-ink-400 tracking-widest">此刻</p><p class="mt-1 text-[13px]">' + (a && a.w ? '郎君在<b>' + where.name + '</b>，' + a.w.doing : '郎君不在府中。') + '</p><div class="mt-2 flex gap-2">' +
    (same ? '<button onclick="openTalk(\'lord\')" class="px-3 py-1.5 rounded-[3px] bg-dai text-paper-light text-[13px] flex items-center gap-1"><iconify-icon icon="mdi:chat-outline"></iconify-icon>与郎君叙话</button>' : (where ? '<button onclick="selPlace(\'' + a.w.at + '\')" class="px-3 py-1.5 rounded-[3px] bg-ink text-paper-light text-[13px] flex items-center gap-1"><iconify-icon icon="mdi:walk"></iconify-icon>去' + where.name + '寻他</button>' : '')) +
    '<span class="self-center text-[11px] text-ink-400">夜来与否，可在寝阁「遣婢请郎君」；应邀则有侍寝之夜。</span></div></div>';
}
/* ===== 妾媵院落：按住在此处的人动态生成物件；位份、宠怨、有娠各有分支 ===== */
function concThings(at) {
  const out = [];
  S.people.filter(function (p) { return p.status !== 'gone' && p.home === at; }).forEach(function (p) {
    const c = p.call, pre = 'c_' + p.id + '_';
    if (p.rank === 0) {
      out.push({ id: pre + 'pu', n: c + '的铺盖', look: '一卷粗布铺盖，枕边压着' + (p.yuan >= 50 ? '一截磨尖的竹篾，不知做什么用的。' : '几枚铜钱，用红线串着——是她攒下的身价钱。') });
      out.push({ id: pre + 'shang', n: '赏' + c + '几文钱', act: '赏钱 · 私库-5', look: c + '正在廊下浆洗，手冻得通红。', fx: function () { S.me.zi = Math.max(0, S.me.zi - 5); adj(p, 'yuan', -4); return c + '接了钱，扑通跪下磕了个头。（其怨-4）'; } });
      return;
    }
    out.push({ id: pre + 'zhuang', n: c + '的妆台', look: function () {
      if (p.status === 'yuan') return '妆台上的铜镜反扣着，胭脂盒落了一层灰。' + c + '近来不大打扮了——心里怕是有怨。（心结：' + p.knot + '）';
      if (p.chong >= 60) return '妆台上摆着一支新的玉簪，侍婢小声说是郎君前日赏的。' + c + '正得宠。';
      if (p.chong < 25) return '妆奁里只有几样旧首饰，有一支已经当掉了，只剩个空匣子。郎君许久没来过了。';
      return '妆台收拾得干干净净，一盒香粉，一面小镜，样样不越位份。';
    } });
    out.push({ id: pre + 'zhen', n: '针黹笸箩', act: '夸她针线', look: '笸箩里是一双没绣完的' + (p.preg ? '虎头小鞋' : '男子鞋面，针脚细密') + '。', fx: function () { adj(p, 'yuan', -3); return '你拿起鞋面看了看，夸她手巧。' + c + '红了脸，低头道：“女君谬赞。”（其怨-3）'; } });
    if (p.preg) out.push({ id: pre + 'yao', n: '安胎药罐', act: '验看药渣', look: '炉上煨着一罐安胎药，药气苦涩。', fx: function () {
      if (Math.random() < 0.2) { S.flags.guard = S.flags.guard || {}; S.flags.guard[p.id] = S.turn + 9; adj(p, 'yuan', -10); S.me.xian = clamp(S.me.xian + 3); return '<span class="text-zhu">你捻起药渣细看——里头竟多了一味红花！你当即命人换了药，另遣心腹看守。' + c + '跪地泣谢。（三月内护其胎，贤名+3）</span>'; }
      return '药渣里是寻常的当归、白术、黄芩。并无异样。';
    } });
    out.push({ id: pre + 'xiang', n: '箱笼', act: '命人搜检箱笼', look: '墙角两口箱笼上了锁。', fx: function () {
      adj(p, 'yuan', 8);
      let x = '你命嬷嬷当着' + c + '的面开箱搜检。' + c + '脸色煞白，咬着唇不说话。（其怨+8）';
      if (p.sec && !knowSecret(S, p.id) && Math.random() < 0.6) { S.flags['sec_' + p.id] = true; x += '<span class="text-dai">箱底翻出一包旧物——' + p.sec + '。（得其把柄）</span>'; }
      else x += '翻了个底朝天，什么也没找到。';
      if (p.chong >= 60 && lordOn()) { S.me.chong = clamp(S.me.chong - 3); x += '<span class="text-zhu">当晚郎君便知道了，看你的眼神淡了几分（宠-3）。</span>'; }
      return x;
    } });
  });
  return out;
}

/* 补充物件：每处至少三四样，可看、可拿（有周期与条件）、可做 */
const THINGS_MORE = {
  qinge: [
    { id: 'lian', n: '妆奁', look: '妆奁里胭脂、黛石、花钿一应俱全，是出嫁时本家备的。', take: 'yanzhi', every: 6 },
    { id: 'ping', n: '窗下胆瓶', look: function () { return '胆瓶里插着' + (S.month <= 3 ? '几枝迎春' : S.month <= 6 ? '一枝芍药' : S.month <= 9 ? '几茎桂花' : '一枝腊梅') + '，是婢女早上换的。'; } },
    { id: 'xiu', n: '针线匣', act: '绣一只香囊', look: '针线匣里丝线五色俱全，还有半幅没绣完的花样。', make: 'nang2', fx: function () { return '你在灯下绣成一只香囊，内填艾叶，可以送人。（得「亲绣香囊」）'; } }
  ],
  zhengyuan: [
    { id: 'cha', n: '茶案', look: '茶案上一套越窑青瓷，茶饼收在锡罐里。', take: 'cha', every: 3 },
    { id: 'lu', n: '博山炉', look: '博山炉里焚着百和香，烟从山峦间袅袅升起。' }
  ],
  beitang: [
    { id: 'yao', n: '药罐', look: function () { return '阿家的药罐还温着。' + (S.jia.age >= 60 ? '这两年她的咳疾越发重了。' : '是调理脾胃的方子。'); } },
    { id: 'guo', n: '佛前供果', look: '佛前供着时鲜果子。', take: 'shiliu', every: 3, pen: function () { if (S.jia.alive !== false && here('beitang').some(function (a) { return a.kind === 'jia' && !a.w.sleep; })) { S.me.jia = clamp(S.me.jia - 3); return '阿家看见你拿供果，脸色一沉（阿家-3）。'; } return '没人看见。'; } },
    { id: 'zhu', n: '念珠', look: '一串菩提念珠挂在榻边，珠子被摩挲得发亮。' }
  ],
  shuzhai: [
    { id: 'shujia', n: '书架', look: '满架书卷，《庄子》《世说》《毛诗》，有几卷页边写满郎君的批注。', take: 'shu', every: 6, pen: function () { if (here('shuzhai').some(function (a) { return a.kind === 'lord'; })) { S.me.chong = clamp(S.me.chong + 1); return '郎君笑道：“卿也看这个？拿去罢。”（宠+1）'; } return '你留了张字条，说借去看几日。'; } },
    { id: 'yan', n: '端砚', look: '一方紫端砚，砚池里的墨还没干。' },
    { id: 'zhuchuang', n: '月洞窗', look: '窗外一丛修竹，风过时沙沙作响。' }
  ],
  langyuan: [
    { id: 'jiu', n: '酒瓮', look: '墙角两瓮桂花酒，是郎君去年秋天亲手封的。', take: 'jiu', every: 9, pen: function () { return '侍童欲言又止。'; } },
    { id: 'ta', n: '郎君卧榻', look: function () { return '榻上的锦衾叠得整齐。' + (S.flags.lastNight ? '侍童说，' + S.flags.lastNight + '。' : ''); } }
  ],
  yishi: [
    { id: 'suan', n: '算筹', look: '案上一把象牙算筹，管事每旬在此回话。' },
    { id: 'du', n: '案牍', look: function () { const E = S.estate || {}; return '翻开田庄文书：田庄' + (E.tian || 1) + '处，铺面' + (E.pu || 1) + '间' + (E.debt ? '，外欠' + E.debt + '缗' : '') + '。'; } }
  ],
  dongxiang: [{ id: 'ji', n: '织机', look: '窗下一架织机，梭子还卡在经线中间。', act: '织一段布', fx: function () { S.me.xian = clamp(S.me.xian + 1); return '你坐下织了一段，手艺没生疏。（贤名+1）'; } }],
  xiyuan: [{ id: 'liang', n: '廊下晾衣', look: '廊下晾着几件旧衣，袖口都细细补过。' }],
  shuige: [
    { id: 'li', n: '池中赤鲤', look: '几尾赤鲤在水里游，见人影便聚过来讨食。', act: '喂鱼', fx: function () { return '你撒了一把饵，赤鲤翻起一片红浪。'; } },
    { id: 'lan', n: '栏杆', look: '水阁栏杆上刻着几行小字，是谁的诗，已经看不清了。' }
  ],
  zhongting: [{ id: 'deng', n: '石凳', look: '紫藤下一对石凳，常有婢女在此偷闲说话。' }],
  kufang: [
    { id: 'juan', n: '绢帛架', look: '架上码着吴绫蜀锦，每一匹都登在出库账上。', take: 'juan', every: 3, need: function () { return S.flags.lostKey ? '钥匙已被阿家收回，库房取不得' : ''; }, pen: function () { const g = staffOf(S, 'guan'); return g ? g.name + '在账上记了一笔。' : ''; } },
    { id: 'mi', n: '米仓', look: function () { const E = S.estate || {}; return '米仓' + ((E.tian || 1) >= 2 ? '堆得满满的，够府里吃到明年。' : '只剩半仓，管事说今年庄上收成平平。'); } }
  ],
  jiashu: [{ id: 'xiang', n: '书箱', look: '书箱里是孩子们的《急就章》和《孝经》，有一本被撕了半页。' }],
  bishe: [{ id: 'tan', n: '腌菜坛', look: '一排腌菜坛，盖子上压着石头。婢女们说今冬的菜比去年咸。' }],
  houyuan: [
    { id: 'lamei', n: '腊梅', look: '腊梅只在冬日开花。', take: 'meihua', every: 3, cond: function () { return S.month >= 11 || S.month <= 1; }, no: '腊梅冬日才开（十一月至正月）' },
    { id: 'qmei', n: '青梅树', look: '梅树下落着青梅。', take: 'qingmei', every: 3, cond: function () { return S.month >= 4 && S.month <= 6; }, no: '青梅初夏才结（四至六月）' },
    { id: 'jia', n: '假山', look: '太湖石假山，山洞里能藏下两三个孩子。' }
  ],
  citang: [{ id: 'gong', n: '香案供品', look: '香案上供着三牲与时鲜，祭品不可擅动。' }],
  majiu: [{ id: 'cao', n: '草料堆', look: '草料堆得很高，马夫说冬天的料要提前备。' }, { id: 'an', n: '马鞍', look: '一副雕花马鞍挂在墙上，是郎君的。' }],
  jiaomen: [{ id: 'xiang', n: '后巷', look: '门外是条窄巷，卖花担子和收破烂的常从这里过。' }],
  taoyedu: [{ id: 'liushu', n: '渡口柳树', look: '渡口一排垂柳，送别的人都在这里折柳。', take: 'liu', every: 3, cond: function () { return S.month >= 2 && S.month <= 9; }, no: '柳条冬日枯了' }],
  changgan: [{ id: 'tangdan', n: '饧糖担子', look: '巷口的饧糖担子，孩子们围着不肯走。', take: 'tang', every: 1, cost: 2 }],
  waguansi: [{ id: 'qian', n: '签筒', act: '求一支签', look: '殿前一只签筒，香客们排着队摇签。', fx: function () { return '你摇出一支签：' + pickOne(['上上签——“春风得意马蹄疾”。', '中签——“守得云开见月明”。', '下签——“风波未定，宜静不宜动”。', '中上签——“子孙满堂，福寿绵长”。']); } }],
  zhuque: [{ id: 'chasi', n: '桥头茶肆', look: '茶肆里的人在议论朝中谁升了官、谁又被弹劾。' }],
  wuyixiang: [{ id: 'menmen', n: '朱门', look: '两侧朱门相对，门前的石狮被摸得发亮。' }],
  qingxi: [{ id: 'qushui', n: '曲水', look: '曲水流觞的石渠，上巳节时名士们在此饮酒赋诗。' }],
  xinting: [{ id: 'ting', n: '江亭', look: '江亭里题满了送别诗，有一首是王右军的。' }]
};
Object.keys(THINGS_MORE).forEach(function (k) { THINGS[k] = (THINGS[k] || []).concat(THINGS_MORE[k]); });
function thingsAt(at) { return (THINGS[at] || []).concat(concThings(at)); }

/* ===== 下人：作息、叙话、差遣 ===== */
const STAFF_DESC = { guan: '府中管家，掌外院、田庄与账目，每旬在议事厅回话', pei: '女君从本家带来的陪嫁婢，自小服侍，最是贴心', ru: '府中乳母，带过郎君幼时，如今照看府中幼儿', mei: '当年说合这门亲事的冰人，常出入各家后宅，消息灵通' };
function staffWhere(a) {
  const x = a.x, ph = phase(), r = rnd(a.key), w = S.walk;
  if (x.id === 'guan') {
    if (ph === 3) return { at: 'bishe', doing: '已歇下', sleep: true };
    if (ph === 0) return { at: 'yishi', doing: '在议事厅候女君回话' };
    if (ph === 1) return r < 0.5 ? { at: 'kufang', doing: '在库房清点出入' } : { at: 'fumen', doing: '在府门查验进出货物' };
    return { at: 'yishi', doing: '誊写今日账目' };
  }
  if (x.id === 'pei') {
    /* 陪嫁婢随侍女君：女君在府中何处，她便在何处；出府则留守寝阁 */
    if (!LOCS[w.at].out) return { at: w.at, doing: '随侍在女君身侧' };
    return { at: 'qinge', doing: '在寝阁收拾衣箱，等女君回府' };
  }
  if (x.id === 'ru') {
    const small = homeKids().filter(function (k) { return k.age < 12; });
    if (ph === 3) return { at: small.length ? kidHome(small[0]) : 'bishe', doing: small.length ? '守着孩子们睡下' : '已歇下', sleep: !small.length };
    if (!small.length) return { at: 'bishe', doing: '闲来做些针线' };
    if (ph <= 1 && small.some(function (k) { return k.age >= 5; })) return { at: 'jiashu', doing: '在家塾廊下看着孩子们' };
    return { at: kidHome(small[0]), doing: '哄着' + small[0].name + '玩耍' };
  }
  if (x.id === 'mei') {
    if (ph === 0 || ph === 3) return null;
    return r < 0.5 ? { at: 'dongshi', doing: '在东市与牙婆说话' } : { at: 'wuyixiang', doing: '从某家后门出来，袖中揣着庚帖' };
  }
  return null;
}
function staffPersona(a) {
  const x = a.x, X = xingOf(x.xing);
  return x.name + '，' + STAFF_ROLE[x.id] + '，' + STAFF_DESC[x.id] + '。性' + X.n + '（' + X.d + '）。对女君忠心' + x.zhong + '/100，好感' + x.hao + '/100。' + (x.zhong < 45 ? '心里另有打算，未必与女君一条心。' : '') + '她心中藏着一件事：' + x.sec + '（除非女君十分得她信任，否则绝不吐露）。说话要合下人身份，自称“奴婢”或“老奴”。';
}
function staffGreet(a) { return { guan: '（躬身）女君。可是有吩咐？', pei: '（笑着上前）女君，奴婢在呢。', ru: '（福了福）女君来了。孩子们都好着呢。', mei: '（满脸堆笑）哎哟，女君！老身正说要去府上请安呢。' }[a.x.id]; }
function staffQuick(a) {
  return {
    guan: ['近来账上可有什么不妥？', '庄上今年收成如何？', '府中哪处开销最大？'],
    pei: ['府里近来有什么闲话？', '你跟着我，可受委屈了？', '替我留意各院的动静。'],
    ru: ['孩子们近来可好？', '郎君小时候是什么样子？', '各院的孩子，你都照看着么？'],
    mei: ['近来哪家在议亲？', '你说合过的亲事里，哪家最好？', '替我留意几户好人家。']
  }[a.x.id];
}
function staffReply(a, s) {
  const pick = function (x) { return x[Math.floor(Math.random() * x.length)]; };
  if (s > 0) return pick(['（眼圈一红）女君待奴婢这样好，奴婢没齿难忘。', '女君放心，奴婢心里有数。', '（压低声音）女君既信得过，奴婢便多留个心。']);
  if (s < 0) return pick(['（扑通跪下）奴婢不敢，奴婢知错了。', '（垂着头）是……奴婢记下了。']);
  return pick(['是，奴婢听女君的。', '（应声）女君说的是。']);
}
/* 差遣：各人能办的事不同，效果看忠心 */
function staffActs(hs) {
  const out = [];
  hs.filter(function (a) { return a.kind === 'staff' && !a.w.sleep; }).forEach(function (a) {
    const x = a.x, low = x.zhong < 45;
    if (x.id === 'pei') out.push({ id: 'sf:pei:tan', n: '遣' + x.name + '打探各院动静', d: '陪嫁婢最贴心，忠心越高探得越准', fx: '或得某人秘事 · 忠' + x.zhong, cost: 1, ph: [0, 1, 2], icon: 'mdi:ear-hearing' });
    if (x.id === 'guan') {
      out.push({ id: 'sf:guan:zhang', n: '命' + x.name + '呈上账簿细查', d: '亲自对账，看有无亏空', fx: '威望+ · 忠心低者或查出亏空', cost: 2, ph: [0, 1, 2], icon: 'mdi:book-open-variant' });
      out.push({ id: 'sf:guan:shang', n: '赏' + x.name + '一月俸', d: '笼络管家，账目上他自会尽心', fx: '私库-20 · 忠+8', cost: 0, icon: 'mdi:cash', need: S.me.zi >= 20 ? '' : '私库不足' });
    }
    if (x.id === 'ru') out.push({ id: 'sf:ru:kid', n: '问' + x.name + '孩子们的近况', d: '乳母日日守着孩子，最知冷暖', fx: '诸幼儿亲近+2 · 知其性情', cost: 1, ph: [0, 1, 2], icon: 'mdi:baby-face-outline' });
    if (x.id === 'mei') out.push({ id: 'sf:mei:ting', n: '托' + x.name + '打听各家议亲', d: '冰人走街串巷，各家婚事她最先知道', fx: '私库-10 · 一家往来+3', cost: 1, ph: [1, 2], icon: 'mdi:account-heart', need: S.me.zi >= 10 ? '' : '私库不足' });
    if (low) out.forEach(function (o) { if (o.id.indexOf('sf:' + x.id) === 0) o.d += '（此人忠心不足，恐走漏风声）'; });
  });
  return out;
}
function staffDo(id, res) {
  const pr = id.split(':'), x = (S.staff || []).find(function (y) { return y.id === pr[1]; });
  if (!x) return;
  const leak = x.zhong < 45 && Math.random() < 0.4;
  if (pr[2] === 'tan') {
    const qs = S.people.filter(function (p) { return p.status !== 'gone' && p.sec && !knowSecret(S, p.id); });
    if (!leak && qs.length && Math.random() < 0.25 + x.zhong / 200) { const q = pickOne(qs); S.flags['sec_' + q.id] = true; res.push('<span class="text-dai">' + x.name + '回来悄悄说：' + q.call + '……' + q.sec + '。（得其把柄）</span>'); }
    else res.push(x.name + '打探了一圈，只听到些鸡毛蒜皮。');
    if (leak) { concs().forEach(function (p) { adj(p, 'yuan', 2); }); res.push('<span class="text-zhu">不知谁走漏了风声，各院都知道女君在打听她们（诸妾怨+2）。</span>'); }
  } else if (pr[2] === 'zhang') {
    S.me.wei = clamp(S.me.wei + 2);
    if (x.zhong < 55 && Math.random() < 0.6) { const g = 10 + Math.floor(Math.random() * 30); S.me.zi += g; x.zhong = Math.max(0, x.zhong - 6); res.push('<span class="text-dai">账上果然有' + g + '缗对不上。' + x.name + '跪地认罚，如数补回。（威望+2 · 私库+' + g + ' · 其忠-6）</span>'); }
    else { x.zhong = Math.min(100, x.zhong + 2); res.push('你逐笔核过，账目清楚。' + x.name + '松了口气。（威望+2 · 其忠+2）'); }
  } else if (pr[2] === 'shang') {
    S.me.zi -= 20; x.zhong = Math.min(100, x.zhong + 8); x.hao = Math.min(100, x.hao + 5);
    res.push('你赏了' + x.name + '一月俸钱。（私库-20 · 其忠+8）');
  } else if (pr[2] === 'kid') {
    const ks = homeKids().filter(function (k) { return k.age < 12; });
    ks.forEach(function (k) { k.bond = clamp(k.bond + 2); });
    res.push(ks.length ? x.name + '细细说了' + ks.map(function (k) { return k.name + (xingOf(k.xing).tone === 'warm' ? '爱笑' : (xingOf(k.xing).tone === 'cold' ? '性子倔' : '乖巧')); }).join('，') + '。（诸幼儿亲近+2）' : x.name + '说府里如今没有要她照看的小孩子了。');
  } else if (pr[2] === 'ting') {
    S.me.zi -= 10;
    const cs = Object.keys(S.clans || {}).filter(function (c) { return c !== S.natal; });
    if (cs.length) { const c = pickOne(cs); S.clans[c].rel = clamp(S.clans[c].rel + 3); res.push(x.name + '说' + CLAN_MIN[c][0] + '家正替子弟相看人家，你托她带了份礼去。（私库-10 · ' + CLAN_MIN[c][0] + '家往来+3）'); }
  }
}

/* 文中人名一律可点：按名长优先匹配，只替换标签外的文字 */
function linkNames(html) {
  if (!ALL || !ALL.length) scan();
  const ps = ALL.filter(function (a) { return a.n && a.n.length >= 2 && a.kind !== 'npc'; }).sort(function (a, b) { return b.n.length - a.n.length; });
  if (!ps.length) return html;
  const map = {}; ps.forEach(function (a) { if (!map[a.n]) map[a.n] = a.key; });
  const re = new RegExp(Object.keys(map).map(function (n) { return n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); }).join('|'), 'g');
  let inA = 0;
  return String(html).split(/(<[^>]+>)/).map(function (seg) {
    if (seg.charAt(0) === '<') { if (/^<a[\s>]/.test(seg)) inA++; else if (/^<\/a>/.test(seg)) inA = Math.max(0, inA - 1); return seg; }
    return inA ? seg : seg.replace(re, function (m) { return pLink(map[m], m); });
  }).join('');
}
/* ===== 可点开的人名与家族：弹出简要档案 ===== */
function pLink(key, label) { return '<a onclick="showWho(\'' + key + '\')" class="cursor-pointer text-dai underline decoration-dotted underline-offset-2 hover:text-zhu">' + label + '</a>'; }
function cLink(c, label) { return '<a onclick="showClan(\'' + c + '\')" class="cursor-pointer text-dai underline decoration-dotted underline-offset-2 hover:text-zhu">' + label + '</a>'; }
function linkify(txt, a) {
  let t = txt;
  const swap = function (name, html) { if (name && t.indexOf(name) >= 0 && html) t = t.split(name).join(html); };
  if (a.c && CLAN_MIN[a.c]) { swap(CLAN_MIN[a.c][1] + CLAN_MIN[a.c][0] + '氏', cLink(a.c, CLAN_MIN[a.c][1] + CLAN_MIN[a.c][0] + '氏')); }
  if (a.b) swap(a.b.call, pLink(a.b.id, a.b.call));
  if (a.sib) swap(a.sib.name, pLink('kid:' + a.sib.id, a.sib.name));
  if (a.ru) swap(a.ru.name, pLink('s:ru', a.ru.name));
  if (a.key && a.n) swap(a.n, pLink(a.key, a.n));
  if (a.kind !== 'lord' && lordOn()) swap(S.lord.name, pLink('lord', S.lord.name));
  return t;
}
function popEl() {
  let m = document.getElementById('whoMask');
  if (!m) { m = document.createElement('div'); m.id = 'whoMask'; m.className = 'hidden absolute inset-0 z-[60] bg-ink/40 items-center justify-center'; m.onclick = function (e) { if (e.target === m) popClose(); }; document.getElementById('talkMask').parentNode.appendChild(m); }
  return m;
}
function popClose() { const m = popEl(); m.classList.add('hidden'); m.classList.remove('flex'); }
function popShow(head, sub, rows, note, link, ava, color) {
  const m = popEl();
  m.innerHTML = '<div class="w-[440px] rounded-[4px] bg-paper-light border border-ink/25 shadow-2xl overflow-hidden"><div class="px-5 py-3 bg-ink text-paper-light flex items-center gap-3"><span class="w-11 h-11 rounded-full ' + color + ' grid place-items-center font-kai text-[20px]">' + ava + '</span><div class="min-w-0"><p class="font-kai text-[20px] leading-tight">' + head + '</p><p class="text-[12px] opacity-75 truncate">' + sub + '</p></div><button onclick="popClose()" class="ml-auto text-[20px] opacity-70 hover:opacity-100"><iconify-icon icon="mdi:close"></iconify-icon></button></div>' +
    '<div class="px-5 py-3">' + rows.map(function (r) { return '<div class="flex gap-3 py-1 border-b border-dashed border-ink/10 text-[13px]"><span class="w-16 shrink-0 text-ink-400">' + r[0] + '</span><span class="flex-1">' + r[1] + '</span></div>'; }).join('') +
    (note ? '<p class="mt-2 text-[12px] leading-relaxed text-ink-600">' + note + '</p>' : '') + '</div>' +
    '<div class="px-5 pb-4 flex justify-end"><a href="' + link + '" class="px-3 py-1.5 rounded-[3px] bg-ink text-paper-light text-[13px] flex items-center gap-1"><iconify-icon icon="mdi:card-account-details-outline"></iconify-icon>完整档案</a></div></div>';
  m.classList.remove('hidden'); m.classList.add('flex');
}
function showWho(key) {
  scan();
  const a = ALL.find(function (x) { return x.key === key; }) || (key.indexOf('kid:') === 0 ? { key: key, kind: 'kid', k: K(S, key.slice(4)), n: (K(S, key.slice(4)) || {}).name, t: '' } : null);
  if (!a) return;
  const X = traitOfA(a), lv = knowLv(S, a.key), where = a.w ? LOCS[a.w.at].name + ' · ' + a.w.doing : '不在府中';
  const known = lv >= 2 ? X.n : '相处尚浅，未知';
  let rows = [['此刻', where], ['性情', known]], note = '', link = 'roster.html', color = a.c || 'bg-ink';
  if (a.kind === 'lord') { rows = rows.concat([['官职', lordCar() ? carRankName(S) : S.lord.office], ['年岁', S.lord.age + ''], ['待你', S.me.chong + ' / 100']]); link = 'roster.html?id=lord'; }
  else if (a.kind === 'jia') { rows = rows.concat([['出身', S.jia.clan && CLAN_MIN[S.jia.clan] ? cLink(S.jia.clan, CLAN_MIN[S.jia.clan][1] + CLAN_MIN[S.jia.clan][0] + '氏') : '—'], ['待你', S.me.jia + ' / 100']]); link = 'roster.html?id=jia'; }
  else if (a.kind === 'conc') { const p = a.p; rows = rows.concat([['位份', RANKS[p.rank]], ['出身', p.origin || '—'], ['郎君之宠', p.chong + ''], ['对你好感', (100 - p.yuan) + ''], ['身孕', p.preg ? '有娠' : '无']]); note = '心结：' + p.knot + (knowSecret(S, p.id) ? '<br><span class="text-zhu">秘密：' + p.sec + '</span>' : ''); link = 'roster.html?id=' + p.id; }
  else if (a.kind === 'kid') { const k = a.k; rows = rows.concat([['身份', (k.di ? '嫡出' : '庶出') + ' · ' + k.age + '岁'], ['生母', momName(k.mother)], ['亲近', k.bond + '']]); link = 'roster.html?id=k:' + k.id; color = k.di ? 'bg-zhu' : 'bg-ink-400'; }
  else if (a.kind === 'staff') { const x = a.x; rows = rows.concat([['职司', STAFF_ROLE[x.id]], ['忠心', x.zhong + ''], ['好感', x.hao + '']]); note = STAFF_DESC[x.id] + '。'; link = 'roster.html?id=s:' + x.id; color = 'bg-ink-600'; }
  else if (a.kind === 'npc') { note = persona(a); link = 'roster.html'; }
  popShow(a.n, a.t || '', rows, note, link, avaChar(a.n || '?'), color);
}
function showClan(c) {
  const N = CLAN_MIN[c]; if (!N) return;
  const r = S.clans && S.clans[c] ? S.clans[c].rel : 0, mt = matron(c), L = LOCS['cz_' + c];
  const lv = r >= 70 ? '通家之好' : (r >= 50 ? '时相往来' : (r >= 30 ? '点头之交' : '面和心远'));
  popShow(N[1] + N[0] + '氏', (CLAN_MEN[c] >= 80 ? '侨姓甲族' : (CLAN_MEN[c] >= 65 ? '一等士族' : '次等士族')) + ' · 门第 ' + (CLAN_MEN[c] || '—'),
    [['主母', mt.name], ['往来', r + ' · ' + lv], ['与你', c === S.natal ? '本家' : (c === S.jia.clan ? '阿家本家' : '世家相识')], ['府第', L ? L.name + '（' + MAPS[L.map].name + '）' : '—']],
    L ? L.desc : '', 'clan.html?c=' + c, N[0], 'bg-dai');
}

/* ===== 场景视图：身处之地以“背景 + 立绘 + 物件 + 旁白框”呈现，取代弹窗 ===== */
const SCENE_BG = {
  qinge: 'boudoir', dongxiang: 'boudoir', xiyuan: 'boudoir', langyuan: 'boudoir',
  zhengyuan: 'hall', beitang: 'hall', yishi: 'hall', citang: 'hall',
  shuzhai: 'study', jiashu: 'study',
  zhongting: 'garden', houyuan: 'garden', shuige: 'garden',
  bishe: 'yard', kufang: 'yard', majiu: 'yard', jiaomen: 'yard', fumen: 'yard'
};
function sceneBg(at) { return '/images/scenes/' + (SCENE_BG[at] || (LOCS[at].out ? 'street' : 'garden')) + '.jpg'; }
let SCN = { focus: null, pick: null };
function isMale(a) { return a.kind === 'lord' || (a.kind === 'kid' && a.k.sex === '男') || (a.kind === 'staff' && a.x.id === 'guan') || (a.kind === 'npc' && /僧|沙门|郎|翁|王/.test(a.t + a.n)); }
const ROBE = { 'bg-ink': '#2b2520', 'bg-jin': '#a8843f', 'bg-dai': '#3f5a56', 'bg-zhu': '#a3352b', 'bg-zhu-light': '#c0574a', 'bg-ink-400': '#7a6f5e', 'bg-ink-600': '#4f463b', 'bg-ink-200': '#b9ae9c' };
function figureHtml(a, on) {
  const small = a.kind === 'kid' && a.k.age < 12, sc = small ? 0.72 : 1, male = isMale(a), robe = ROBE[a.c] || '#4f463b', slp = a.w.sleep;
  const hair = male
    ? '<div class="absolute left-1/2 -translate-x-1/2 top-[4px] w-[30px] h-[22px] rounded-t-[6px] bg-[#1f1b16]"></div>' + (a.kind === 'lord' ? '<div class="absolute left-1/2 -translate-x-1/2 top-[0px] w-[40px] h-[8px] rounded-[2px] bg-[#a8843f]"></div>' : '')
    : '<div class="absolute left-1/2 -translate-x-1/2 -top-[6px] w-[38px] h-[30px] rounded-full bg-[#1f1b16]"></div><div class="absolute left-[calc(50%+14px)] top-[2px] w-[8px] h-[22px] rounded-full bg-[#a8843f] rotate-[25deg]"></div>';
  return '<button onclick="scnPick(\'' + a.key + '\')" class="group relative shrink-0 flex flex-col items-center transition ' + (slp ? 'opacity-55 grayscale' : '') + '" style="width:' + (120 * sc) + 'px">' +
    '<div class="relative" style="width:' + (120 * sc) + 'px;height:' + (290 * sc) + 'px">' +
      '<div class="absolute inset-x-0 bottom-0 origin-bottom transition ' + (on ? 'drop-shadow-[0_0_18px_rgba(240,220,170,0.85)] -translate-y-1' : 'group-hover:-translate-y-1') + '" style="transform:scale(' + sc + ');transform-origin:bottom center;width:120px;height:290px">' +
        '<div class="absolute left-1/2 -translate-x-1/2 bottom-0 w-[112px] h-[210px] rounded-t-[56px] border border-black/20" style="background:linear-gradient(180deg,' + robe + ' 0%,' + robe + 'dd 70%,' + robe + 'aa 100%)"></div>' +
        '<div class="absolute left-1/2 -translate-x-1/2 bottom-[150px] w-0 h-0 border-x-[20px] border-x-transparent border-t-[46px] border-t-[#efe5cc]/85"></div>' +
        '<div class="absolute left-1/2 -translate-x-1/2 bottom-[84px] w-[104px] h-[10px] ' + (male ? 'bg-[#1f1b16]/70' : 'bg-[#a8843f]/85') + '"></div>' +
        '<div class="absolute left-1/2 -translate-x-1/2 bottom-[196px] w-[52px] h-[66px]">' + hair +
          '<div class="absolute left-1/2 -translate-x-1/2 top-[12px] w-[46px] h-[54px] rounded-[45%] bg-[#f1e4cc] border border-black/10 grid place-items-center font-kai text-[22px] text-[#4f463b]">' + avaChar(a.n) + '</div>' +
        '</div>' +
      '</div>' +
      (slp ? '<span class="absolute top-2 right-0 text-[11px] px-1 rounded-[2px] bg-ink/70 text-paper-light">已安寝</span>' : '') +
    '</div>' +
    '<span class="mt-1 px-2 py-[2px] rounded-[2px] text-[12px] whitespace-nowrap ' + (on ? 'bg-zhu text-paper-light' : 'bg-paper-light/90 text-ink border border-ink/20') + '"><b class="font-kai text-[14px]">' + a.n + '</b> <span class="opacity-70">' + a.t + '</span></span></button>';
}
/* 物件热点：按序落在画面几个固定位置 */
const HOT = [[14, 30], [70, 24], [40, 18], [86, 40], [24, 52], [58, 44], [8, 62], [78, 60]];
function scnPick(key) { SCN.pick = SCN.pick === key ? null : key; SCN.focus = null; renderPlace(); }
function scnThing(id) { SCN.focus = id; SCN.pick = null; const t = thingsAt(S.walk.at).find(function (x) { return x.id === id; }); if (t && t.open) { if (t.open === 'bag') openMask('bagMask'); renderBag(t.open); return; } if (t && t.know && !S.mud.know[t.know]) { S.mud.know[t.know] = true; saveGame(S); toast('识得郎君一桩心意'); } renderPlace(); }
function scnClose() { SCN.focus = null; SCN.pick = null; renderPlace(); }
function sceneTint() {
  const ph = phase(), wx = weather();
  let t = ['linear-gradient(180deg,rgba(255,240,210,0.10),rgba(255,240,210,0))', 'linear-gradient(180deg,rgba(255,250,235,0),rgba(0,0,0,0))', 'linear-gradient(180deg,rgba(150,70,30,0.28),rgba(60,30,20,0.35))', 'linear-gradient(180deg,rgba(10,16,40,0.62),rgba(5,8,20,0.7))'][ph];
  let fx = '';
  if (/雨/.test(wx)) fx = 'repeating-linear-gradient(105deg,rgba(255,255,255,0.10) 0 1px,transparent 1px 9px)';
  else if (/雪/.test(wx)) fx = 'radial-gradient(circle,rgba(255,255,255,0.75) 1px,transparent 1.6px)';
  return '<div class="absolute inset-0 pointer-events-none" style="background:' + t + '"></div>' + (fx ? '<div class="absolute inset-0 pointer-events-none" style="background:' + fx + ';background-size:' + (/雪/.test(wx) ? '26px 26px' : 'auto') + '"></div>' : '');
}
function renderScene() {
  const el = document.getElementById('sceneView'), w = S.walk, at = w.at, L = LOCS[at], hs = here(at), ts = thingsAt(at), acts = actsHere();
  el.classList.remove('hidden'); el.classList.add('flex');
  document.documentElement.classList.add('in-scene');
  const pk = SCN.pick ? hs.find(function (a) { return a.key === SCN.pick; }) : null;
  const ft = SCN.focus ? ts.find(function (t) { return t.id === SCN.focus; }) : null;
  /* 顶栏 */
  let h = '<img src="' + sceneBg(at) + '" alt="' + L.name + '" class="absolute inset-0 w-full h-full object-cover">' + sceneTint() +
    '<div class="absolute inset-x-0 top-0 h-28 bg-gradient-to-b from-ink/70 to-transparent pointer-events-none"></div>' +
    '<div class="relative z-10 shrink-0 flex items-start gap-3 px-5 pt-4 text-paper-light">' +
      '<div><p class="flex items-center gap-2"><iconify-icon icon="' + L.icon + '" class="text-[24px] text-jin"></iconify-icon><b class="font-kai text-[32px] leading-none tracking-[0.15em]">' + L.name + '</b><span class="text-[13px] opacity-80">' + L.sub + '</span></p>' +
      '<p class="mt-1 text-[12px] opacity-75">' + dateStr(S) + ' · ' + SEASON[S.month] + ' · ' + weather() + ' · ' + (w.left ? shiNow() + '时' : '旬尽') + ' · 余' + cn(w.left) + '时辰' + (w.ye ? ' · 夜事：' + nightName(w.ye) : '') + '</p></div>' +
      '<div class="ml-auto mr-[52px] flex gap-1.5">' +
        '<button onclick="openMap()" class="px-3 py-1.5 rounded-[3px] bg-zhu text-paper-light text-[13px] flex items-center gap-1 hover:bg-zhu-light"><iconify-icon icon="mdi:map-outline"></iconify-icon>舆图</button>' +
      '</div></div>';
  /* 物件热点 */
  h += '<div class="absolute inset-0 z-20 pointer-events-none">' + ts.slice(0, HOT.length).map(function (t, i) {
    const on = SCN.focus === t.id;
    return '<button onclick="scnThing(\'' + t.id + '\')" style="left:' + HOT[i][0] + '%;top:' + HOT[i][1] + '%" class="pointer-events-auto absolute -translate-x-1/2 -translate-y-1/2 flex items-center gap-1 pl-1 pr-2 py-[3px] rounded-full text-[12px] backdrop-blur-sm transition ' + (on ? 'bg-zhu text-paper-light' : 'bg-paper-light/80 text-ink border border-ink/20 hover:bg-paper-light') + '"><span class="w-5 h-5 rounded-full grid place-items-center ' + (on ? 'bg-paper-light/25' : 'bg-zhu/15 text-zhu') + '"><iconify-icon icon="' + (t.take ? 'mdi:hand-back-left-outline' : (t.act ? 'mdi:gesture-tap' : 'mdi:magnify')) + '"></iconify-icon></span>' + t.n + '</button>';
  }).join('') + '</div>';
  /* 主体：立绘 + 右栏 */
  h += '<div class="relative z-10 flex-1 min-h-0 flex gap-3 px-5 pb-3">' +
    '<div class="flex-1 min-w-0 flex flex-col justify-end">' +
      (pk ? personMenu(pk) : '') +
      '<div class="flex items-end gap-2 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">' + (hs.length ? hs.map(function (a) { return figureHtml(a, SCN.pick === a.key); }).join('') : '') + '</div>' +
    '</div>' +
    '<div class="w-[270px] shrink-0 flex flex-col gap-2 min-h-0 pt-2">' +
      '<div class="rounded-[4px] bg-paper-light/90 backdrop-blur-sm border border-ink/15 p-2 flex flex-col min-h-0 flex-1"><p class="px-1 text-[11px] text-ink-400 tracking-widest">可行之事</p><div class="mt-1 flex-1 min-h-0 overflow-y-auto space-y-1.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">' +
        (acts.length ? acts.map(function (o) {
          return '<button onclick="doAct(\'' + o.id + '\')" ' + (o.why ? 'disabled ' : '') + 'title="' + strip(o.d) + '" class="w-full text-left px-2 py-1.5 rounded-[3px] border disabled:opacity-45 ' + (o.hot ? 'bg-zhu text-paper-light border-zhu' : 'bg-paper/70 border-ink/15 hover:border-zhu') + '"><span class="flex items-center gap-1.5"><iconify-icon icon="' + o.icon + '" class="text-[15px] ' + (o.hot ? '' : 'text-zhu') + '"></iconify-icon><b class="text-[13px] truncate flex-1">' + o.n + '</b><span class="text-[10.5px] opacity-70 shrink-0">' + (o.cost ? cn(o.cost) + '时' : '—') + '</span></span><span class="block text-[11px] mt-0.5 truncate ' + (o.hot ? '' : 'text-dai') + '">' + (o.why ? '<span class="text-zhu">' + o.why + '</span>' : o.fx) + '</span></button>';
        }).join('') : '<p class="px-1 text-[12px] text-ink-600">此处无事可做。</p>') +
      '</div></div>' +
      '<div class="rounded-[4px] bg-paper-light/90 backdrop-blur-sm border border-ink/15 p-2 shrink-0"><p class="px-1 text-[11px] text-ink-400 tracking-widest">往别处去</p><div class="mt-1 flex flex-wrap gap-1">' + G[at].map(function (e) {
        const dis = e[1] > w.left || S.ended || T || LOCS[e[0]].block;
        return '<button onclick="moveTo(\'' + e[0] + '\')" ' + (dis ? 'disabled ' : '') + 'class="px-2 py-1 rounded-[3px] bg-ink/85 text-paper-light text-[12px] hover:bg-zhu disabled:opacity-40 flex items-center gap-1"><iconify-icon icon="' + LOCS[e[0]].icon + '"></iconify-icon>' + LOCS[e[0]].name + '<span class="opacity-60">' + cn(e[1]) + '时</span></button>';
      }).join('') + '</div></div>' +
      sceneRest() +
    '</div></div>';
  /* 旁白框 */
  h += '<div class="relative z-10 shrink-0 mx-5 mb-4 rounded-[4px] bg-paper-light/95 backdrop-blur-sm border border-ink/25 shadow-[0_-4px_18px_rgba(0,0,0,0.25)]">' +
    '<span class="absolute -top-3 left-4 px-3 py-[2px] rounded-[2px] bg-ink text-paper-light font-kai text-[14px]">' + (ft ? ft.n : (pk ? pk.n : '旁白')) + '</span>' +
    (ft || pk ? '<button onclick="scnClose()" class="absolute top-1.5 right-2 text-ink-400 hover:text-zhu"><iconify-icon icon="mdi:close"></iconify-icon></button>' : '') +
    '<div class="px-5 pt-4 pb-3 max-h-[150px] overflow-y-auto text-[14px] leading-[1.85] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden" id="scnText">' + (ft ? thingBox(ft) : (pk ? personText(pk) : narration())) + '</div></div>';
  el.innerHTML = h;
  const st = document.getElementById('scnText'); if (st && !ft && !pk) st.scrollTop = st.scrollHeight;
}
function narration() {
  const w = S.walk, at = w.at;
  const recent = MLOG.slice(-5).filter(function (l) { return l.x.indexOf('<b class="font-kai">') !== 0 && l.x.indexOf('› ') !== 0; });
  return '<p class="text-ink-600">' + (w.left ? roomText(at) : LOCS[at].desc + '本旬十二时辰已尽。') + '</p>' + recent.map(function (l) { return '<p class="' + l.c + '">' + linkNames(l.x) + '</p>'; }).join('');
}
function thingBox(t) {
  const at = S.walk.at, got = wGot(), ts = takeState(at, t);
  let b = '';
  if (t.take) b += '<button ' + (ts ? 'disabled ' : '') + 'onclick="mudTake(\'' + at + '\',\'' + t.id + '\');renderPlace()" class="px-3 py-1 rounded-[3px] bg-dai text-paper-light text-[13px] disabled:opacity-40 flex items-center gap-1"><iconify-icon icon="mdi:hand-back-left-outline"></iconify-icon>' + (t.cost ? '买下 · ' + t.cost + '缗 · ' : '拿取 · ') + ITEMS[t.take].n + '</button>' + (ts ? '<span class="self-center text-[12px] text-zhu">' + ts + '</span>' : '');
  if (t.act) b += '<button ' + (got[at + t.id] ? 'disabled ' : '') + 'onclick="mudAct(\'' + at + '\',\'' + t.id + '\');renderPlace()" class="px-3 py-1 rounded-[3px] border border-ink/30 text-[13px] disabled:opacity-40 flex items-center gap-1"><iconify-icon icon="mdi:gesture-tap"></iconify-icon>' + t.act + (got[at + t.id] ? '（本旬已做）' : '') + '</button>';
  return '<p>' + thingLook(t) + '</p>' + (b ? '<div class="mt-2 flex gap-2">' + b + '</div>' : '');
}
function personText(a) {
  const X = traitOfA(a), lv = knowLv(S, a.key);
  return '<p>' + a.n + (a.w.sleep ? '已经睡下了。' : '正' + a.w.doing.replace(/^正/, '') + '。') + (lv >= 2 ? '看上去' + X.d + '。' : '') + '<span class="text-dai">' + relHint(a).replace(' · ', '　') + '</span></p>';
}
function personMenu(a) {
  const w = S.walk, dis = a.w.sleep || w.left < 1 || S.ended, its = a.kind === 'npc' ? [] : bagItems();
  return '<div class="mb-2 self-start max-w-full rounded-[4px] bg-paper-light/95 backdrop-blur-sm border border-ink/20 shadow-lg p-2 flex flex-wrap items-center gap-1.5">' +
    '<button onclick="openTalk(\'' + a.key + '\')" ' + (dis ? 'disabled ' : '') + 'class="px-3 py-1.5 rounded-[3px] bg-dai text-paper-light text-[13px] flex items-center gap-1 disabled:opacity-40"><iconify-icon icon="mdi:chat-outline"></iconify-icon>' + (a.w.sleep ? '已安寝' : '叙话 · 一时辰') + '</button>' +
    '<button onclick="showWho(\'' + a.key + '\')" class="px-3 py-1.5 rounded-[3px] border border-ink/30 text-[13px] flex items-center gap-1"><iconify-icon icon="mdi:card-account-details-outline"></iconify-icon>档案</button>' +
    (!a.w.sleep && its.length ? '<span class="ml-1 text-[12px] text-ink-400">赠：</span>' + its.map(function (k) { return '<button onclick="giveItem(\'' + a.key + '\',\'' + k + '\')" class="px-2 py-1 rounded-[3px] bg-paper border border-ink/20 text-[12px] hover:border-zhu flex items-center gap-1"><iconify-icon icon="' + ITEMS[k].icon + '" class="text-zhu"></iconify-icon>' + ITEMS[k].n + '</button>'; }).join('') : '') +
    '</div>';
}
function sceneRest() {
  const w = S.walk, lock = !!(S.pending || S.ended);
  const back = route(w.at).d.qinge;
  if (w.at !== 'qinge' && back <= w.left) return '';
  const b = 'flex-1 px-2 py-1.5 rounded-[3px] text-[12px] disabled:opacity-40 ';
  return '<div class="rounded-[4px] bg-paper-light/90 backdrop-blur-sm border border-ink/15 p-2 shrink-0">' + (S.pending ? '<p class="text-[11px] text-zhu mb-1">宅事待决于' + pendPlace() + '</p>' : '') + '<div class="flex gap-1">' +
    (w.at === 'qinge' ? '<button ' + (lock ? 'disabled ' : '') + 'onclick="skipTime(9)" class="' + b + 'border border-ink/30">闲度一季</button>' : '') +
    '<button ' + (lock ? 'disabled ' : '') + 'onclick="endXun()" class="' + b + 'bg-zhu text-paper-light">' + (w.at === 'qinge' ? (w.left ? '早歇 · 结旬' : '结旬') : '归府 · 结旬') + '</button></div></div>';
}

/* ===== MUD 内核：天时、动态房间描述、进出提示、命令行 ===== */
/* 天气每旬一定（同旬内各处一致），随季节取 */
function weather() {
  const m = S.month || 1, h = rHash('wx' + S.turn) % 100;
  const sp = m <= 3, su = m >= 4 && m <= 6, au = m >= 7 && m <= 9;
  if (sp) return h < 35 ? '细雨' : (h < 50 ? '春阴' : '晴');
  if (su) return h < 25 ? '骤雨' : (h < 40 ? '闷热' : '晴');
  if (au) return h < 20 ? '秋雨' : (h < 35 ? '起风' : '晴');
  return h < 25 ? '落雪' : (h < 45 ? '霜寒' : '晴');
}
function seasonLine(out) {
  const m = S.month || 1, wx = weather(), ph = phase();
  const sea = m <= 3 ? (out ? '街边柳色新绿' : '檐角新燕衔泥') : (m <= 6 ? (out ? '日头晒得石板发烫' : '院中蝉声聒噪') : (m <= 9 ? (out ? '道旁梧桐叶落' : '阶前落了一层桂花') : (out ? '行人都裹紧了袍子' : '廊下炭盆已经生起')));
  const wl = { '细雨': '细雨沾湿了青砖', '春阴': '天色阴阴的', '骤雨': '一阵骤雨刚过，檐溜还在滴', '闷热': '一丝风也没有', '秋雨': '秋雨淅淅沥沥', '起风': '风卷着落叶打旋', '落雪': '雪片无声地落着', '霜寒': '瓦上一层白霜', '晴': ['晨光熹微', '日色正好', '夕阳斜照', '月色清冷'][ph] }[wx];
  return wl + '，' + sea + '。';
}
function doingLine(hs) {
  if (!hs.length) return '四下无人。';
  return hs.map(function (a) { return a.n + (a.w.sleep ? '已经睡下了' : '正' + a.w.doing.replace(/^正/, '')); }).join('；') + '。';
}
function roomText(at) {
  const L = LOCS[at], hs = here(at), ts = thingsAt(at);
  return L.desc + seasonLine(L.out) + '<br><span class="text-ink">' + doingLine(hs) + '</span>' +
    (ts.length ? '<br><span class="text-ink-400">此处可见：' + ts.map(function (t) { return t.n; }).join('、') + '。</span>' : '');
}
/* 进出提示：移步前后比对，谁在此、谁刚走 */
let PREV_AT = {};
function snapPos() { PREV_AT = {}; ALL.forEach(function (a) { PREV_AT[a.key] = a.w.at; }); }
function arriveLines(at, from) {
  const out = [];
  here(at).forEach(function (a) {
    if (a.kind === 'staff' && a.x.id === 'pei') { out.push(a.n + '跟在你身后进来。'); return; }
    if (PREV_AT[a.key] && PREV_AT[a.key] !== at && LOCS[PREV_AT[a.key]]) out.push(a.n + '恰从' + LOCS[PREV_AT[a.key]].name + '过来，' + (a.w.sleep ? '已歇下了。' : '正' + a.w.doing.replace(/^正/, '') + '。'));
    else if (!a.w.sleep) out.push(a.n + tn(a, '见你进来，忙起身相迎。', '抬眼看见你，欠了欠身。', '只略略抬了抬眼。'));
  });
  ALL.forEach(function (a) { if (PREV_AT[a.key] === from && a.w.at !== from && a.w.at !== at && a.kind !== 'npc' && !(a.kind === 'staff' && a.x.id === 'pei')) out.push('（身后，' + a.n + '往' + LOCS[a.w.at].name + '去了。）'); });
  return out;
}
const AMBIENT = {
  fu: ['远处传来婢女的笑声，又很快静了。', '一只猫从墙头跃下，倏地不见了。', '廊下的铁马叮当作响。', '庖厨那边飘来炊饭的香气。', '不知哪个院里有人在念经。', '一阵风过，竹影摇乱了窗纸。'],
  jk: ['牛车辘辘驶过，车帷里传出清谈之声。', '货郎摇着拨浪鼓从巷口走过。', '远处寺钟响了三下。', '几个士子说笑着从你身边经过。', '秦淮河上隐隐有丝竹声。'],
  wu: ['吴侬软语从墙内传出来。', '河上的乌篷船吱呀摇过。'],
  kj: ['山间雾气漫上来，打湿了衣袖。', '镜湖上有渔人唱歌。']
};
/* 命令行输出 */
let MLOG = [];
function mout(x, cls) { MLOG.push({ x: x, c: cls || '' }); if (MLOG.length > 40) MLOG.shift(); }
function consoleHtml() {
  return '<div class="' + CARD + ' !p-0 overflow-hidden"><div class="px-3 py-1.5 flex items-center gap-2 border-b border-dashed border-ink/15 text-[12px] text-ink-400"><iconify-icon icon="mdi:console-line"></iconify-icon><span class="tracking-widest">踏勘</span><span class="ml-auto">输入「帮助」看可用之令</span></div>' +
    '<div id="mudOut" class="max-h-[168px] overflow-y-auto px-3 py-2 text-[13px] leading-[1.75] space-y-0.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">' +
    (MLOG.length ? MLOG.map(function (l) { return '<p class="' + l.c + '">' + l.x + '</p>'; }).join('') : '<p class="text-ink-400">（看 · 走 东 · 拿 紫藤 · 给 莲子 阿蕖 · 叙 郎君 · 穿 月白广袖 · 囊）</p>') + '</div>' +
    '<form onsubmit="return mudCmd(event)" class="flex border-t border-ink/10"><span class="pl-3 grid place-items-center text-zhu font-kai">›</span><input id="mudIn" autocomplete="off" maxlength="60" placeholder="看 / 东 / 拿 物 / 给 物 人 / 叙 人 / 做 事" class="flex-1 min-w-0 px-2 py-2 bg-transparent text-[13px] outline-none"><button class="px-3 text-[12px] text-zhu">行</button></form></div>';
}
function scrollOut() { const o = document.getElementById('mudOut'); if (o) o.scrollTop = o.scrollHeight; }
function findPerson(q) { const hs = here(S.walk.at); return hs.find(function (a) { return a.n === q || a.t === q || (q && a.n.indexOf(q) >= 0); }); }
function findThing(q) { return thingsAt(S.walk.at).find(function (t) { return t.n === q || (q && (t.n.indexOf(q) >= 0 || (t.take && ITEMS[t.take].n.indexOf(q) >= 0))); }); }
function findItem(q) { return bagItems().find(function (k) { return ITEMS[k].n.indexOf(q) >= 0 || q.indexOf(ITEMS[k].n) >= 0; }); }
const DIRS = ['东北', '东南', '西北', '西南', '东', '西', '南', '北'];
function mudCmd(e) {
  if (e && e.preventDefault) e.preventDefault();
  const el = document.getElementById('mudIn'), raw = el ? el.value.trim() : '';
  if (!raw) return false;
  el.value = '';
  mout('› ' + raw, 'text-zhu font-kai');
  const w = S.walk, at = w.at, parts = raw.split(/\s+/), c = parts[0].toLowerCase(), arg = parts.slice(1).join(' ');
  const say = function (x, cls) { mout(x, cls); };
  if (/^(帮助|help|\?)$/.test(c)) {
    say('看 / l [物或人]：察看此处、某物、某人<br>东 西 南 北 东北…：按出口移步；去 [地名]：前往<br>拿 [物]　用 [物]　给 [物] [人]　穿 [衣]<br>叙 [人]：叙话　做 [事]：行可行之事　囊 / i：行囊　人 / who：此处人物　出口：看出口', 'text-ink-600');
  } else if (/^(看|l|look|察看)$/.test(c)) {
    if (!arg) say('<b class="font-kai">' + LOCS[at].name + '</b>　' + roomText(at) + '<br><span class="text-ink-400">出口：' + G[at].map(function (x) { return dirOf(at, x[0]) + ' · ' + LOCS[x[0]].name; }).join('　') + '</span>');
    else {
      const p = findPerson(arg), t = findThing(arg);
      if (p) { const X = traitOfA(p), lv = knowLv(S, p.key); say(pLink(p.key, p.n) + '（' + p.t + '）' + (p.w.sleep ? '已经睡下了。' : '正' + p.w.doing.replace(/^正/, '') + '。') + (lv >= 2 ? '看上去' + X.d + '。' : '你与' + (p.kind === 'staff' ? '她' : 'ta') + '相处尚浅，看不出性情。') + relHint(p).replace(' · ', '　')); }
      else if (t) { say('<b>' + t.n + '</b>：' + thingLook(t)); if (t.know && !S.mud.know[t.know]) { S.mud.know[t.know] = true; saveGame(S); say('（识得郎君一桩心意）', 'text-dai'); } }
      else say('这里没有「' + arg + '」。', 'text-ink-400');
    }
  } else if (DIRS.indexOf(c) >= 0 || /^(去|走|go)$/.test(c)) {
    const want = DIRS.indexOf(c) >= 0 ? c : arg;
    const ex = G[at].find(function (x) { return dirOf(at, x[0]) === want; }) || G[at].find(function (x) { return LOCS[x[0]].name === want; });
    if (ex) { moveTo(ex[0]); return false; }
    const far = Object.keys(LOCS).find(function (k) { return LOCS[k].name === want; });
    if (far) { moveTo(far); return false; }
    say('那个方向没有路。', 'text-ink-400');
  } else if (/^(出口|exits)$/.test(c)) {
    say(G[at].map(function (x) { return dirOf(at, x[0]) + ' · ' + LOCS[x[0]].name + '（' + cn(x[1]) + '时）'; }).join('　'));
  } else if (/^(拿|取|get)$/.test(c)) {
    const t = findThing(arg);
    if (!t || !t.take) say('没有可拿的「' + arg + '」。', 'text-ink-400');
    else { const why = takeState(at, t); if (why) say(why + '。', 'text-ink-400'); else { mudTake(at, t.id); say('你拿了' + ITEMS[t.take].n + '。', 'text-dai'); } }
  } else if (/^(用|use)$/.test(c)) {
    const t = findThing(arg);
    if (!t || !t.act) say('「' + arg + '」没什么可做的。', 'text-ink-400');
    else if (wGot()[at + t.id]) say('本旬已经做过了。', 'text-ink-400');
    else { mudAct(at, t.id); say(t.act + '。', 'text-dai'); }
  } else if (/^(给|赠|give)$/.test(c)) {
    const it = findItem(parts[1] || ''), p = findPerson(parts.slice(2).join(' '));
    if (!it) say('行囊里没有「' + (parts[1] || '') + '」。', 'text-ink-400');
    else if (!p || p.kind === 'npc' || p.w.sleep) say('此处没有可受赠的「' + parts.slice(2).join(' ') + '」。', 'text-ink-400');
    else { giveItem(p.key, it); say('你把' + ITEMS[it].n + '给了' + p.n + '。', 'text-dai'); }
  } else if (/^(穿|换|wear)$/.test(c)) {
    const k = Object.keys(OUTFITS).find(function (o) { return OUTFITS[o].n.indexOf(arg) >= 0; });
    if (!k || S.mud.own.indexOf(k) < 0) say('衣箱里没有「' + arg + '」。', 'text-ink-400'); else wearOn(k);
  } else if (/^(叙|说|talk)$/.test(c)) {
    const p = findPerson(arg);
    if (!p) say('此处没有「' + arg + '」。', 'text-ink-400'); else if (p.w.sleep) say(p.n + '已经睡下了。', 'text-ink-400'); else { openTalk(p.key); return false; }
  } else if (/^(做|行|do)$/.test(c)) {
    const o = actsHere().find(function (x) { return x.n.indexOf(arg) >= 0; });
    if (!o) say('此处不能「' + arg + '」。可行之事：' + actsHere().map(function (x) { return x.n; }).join('、'), 'text-ink-400');
    else if (o.why) say(o.n + '：' + o.why, 'text-zhu');
    else { doAct(o.id); return false; }
  } else if (/^(囊|i|inv)$/.test(c)) {
    const its = bagItems();
    say('身着' + OUTFITS[S.mud.wear].n + '。行囊：' + (its.length ? its.map(function (k) { return ITEMS[k].n + '×' + S.mud.bag[k]; }).join('、') : '空空如也') + '。私库' + S.me.zi + '缗。');
  } else if (/^(人|who)$/.test(c)) {
    say(doingLine(here(at)));
  } else say('你想了想，不知如何「' + raw + '」。输入「帮助」看可用之令。', 'text-ink-400');
  renderPlace();
  return false;
}
/* 新院落的事务 */
function mudDo(id, res) {
  if (id === 'mx:ji') { S.me.xian = clamp(S.me.xian + 2); if (S.jia.alive !== false) S.me.jia = clamp(S.me.jia + 1); res.push('你在祠堂洒扫、上香，向' + CLAN_MIN[S.house][0] + '氏列祖行礼。（贤名+2' + (S.jia.alive !== false ? ' · 阿家+1' : '') + '）'); }
  else if (id === 'mx:che') { S.walk.che = true; res.push('你吩咐马夫备好牛车。今旬出府，阿家那边便说是去寺里进香。（本旬出府阿家不怪）'); }
  else if (id === 'mx:yuan') { const ks = homeKids().filter(function (k) { return k.age < 14; }); ks.forEach(function (k) { k.bond = clamp(k.bond + 2); }); res.push(ks.length ? '你带着' + ks.map(function (k) { return k.name; }).slice(0, 3).join('、') + '在后园放纸鸢，笑声隔墙都听得见。（诸儿女亲近+2）' : '你独自在后园走了一圈，看了一会儿池中的游鱼。'); }
}

/* ===== 通用人物事件：按身份、性情、状态从在场者中随机挑人触发，不写死某人 ===== */
function traitOfA(a) {
  if (a.kind === 'conc') return concTrait(a.p);
  if (a.kind === 'jia') return jiaTrait(S);
  if (a.kind === 'lord') return lordTrait(S);
  if (a.kind === 'kid') return xingOf(a.k.xing);
  if (a.kind === 'staff') return xingOf(a.x.xing);
  return XING[10];
}
/* 按性情基调取文：warm / mid / cold */
function tn(a, w, m, c) { const t = traitOfA(a).tone; return t === 'warm' ? w : (t === 'cold' ? c : m); }
/* 通用好恶：正数为亲近 */
function relAdd(a, v) {
  if (a.kind === 'conc') adj(a.p, 'yuan', -v);
  else if (a.kind === 'kid') a.k.bond = clamp(a.k.bond + v);
  else if (a.kind === 'jia') S.me.jia = clamp(S.me.jia + v);
  else if (a.kind === 'lord') S.me.chong = clamp(S.me.chong + v);
  else if (a.kind === 'staff') a.x.zhong = Math.max(0, Math.min(100, a.x.zhong + v));
  return v;
}
function sgn(v) { return (v >= 0 ? '+' : '') + v; }
function meAdd(k, v) { S.me[k] = k === 'zi' ? Math.max(0, S.me[k] + v) : clamp(S.me[k] + v); return v; }
/* 下人各有当值之处：管家在议事厅、库房、府门；陪嫁婢随侍正寝、寝阁；乳母在家塾与寝阁（须有幼儿）；冰人不常驻府中 */
const STAFF_AT = { guan: ['yishi', 'kufang', 'fumen'], pei: ['qinge', 'zhengyuan'], ru: ['jiashu', 'qinge', 'zhengyuan'], mei: [] };
function staffActors(at) { return (S.staff || []).filter(function (x) { return (STAFF_AT[x.id] || []).indexOf(at) >= 0 && (x.id !== 'ru' || homeKids().some(function (k) { return k.age < 12; })); }).map(function (x) { return { key: 's:' + x.id, kind: 'staff', n: x.name, t: STAFF_ROLE[x.id], x: x }; }); }
function lordCar() { const c = S.lord.car; return c && !(c.out > 0) ? c : null; }
function otherConc(a) { const o = concs().filter(function (p) { return p.id !== a.p.id; }); return o.length ? pickOne(o) : null; }
const IN_HOUSE = function (at) { return !LOCS[at].out; };
const GEV = [
  /* —— 妾媵 —— */
  { id: 'c_dian', who: 'conc', w: 3, c: function (a) { return a.p.rank >= 1 && a.p.yuan < 60; },
    t: function (a) { return a.n + '捧着一只食盒迎上来，' + tn(a, '笑盈盈道：“妾学着做了些莲子糕，女君尝尝？”', '欠身道：“妾手拙，做了些点心，聊表心意。”', '神色淡淡：“院里多做了些，给女君送来。”'); },
    ch: [
      { n: '当面尝一块，夸她手巧', f: function (a) { return '你尝了一块，夸了两句。' + a.n + '眉眼都松了。（其好感' + sgn(relAdd(a, 4)) + '）'; } },
      { n: '收下，回赏一支簪子', z: 5, f: function (a) { meAdd('zi', -5); relAdd(a, 3); return '你命人回赏一支银簪。' + a.n + '谢了恩。（私库-5 · 好感+3）'; } },
      { n: '收下，转手赏给婢女', f: function (a) { meAdd('wei', 1); relAdd(a, -4); return '你随手赏给了身边的婢女。' + a.n + '的笑僵在脸上。（威望+1 · 好感-4）'; } }
    ] },
  { id: 'c_su', who: 'conc', w: 3, c: function (a) { return a.p.yuan >= 35; },
    t: function (a) { return a.n + tn(a, '红着眼圈来见你：“女君，妾院里这月的炭……少了一半。”', '来回话，话里有话：“这月的月例，管事说库里紧，妾也不好多问。”', '冷冷道：“妾院里的月例又短了。妾不敢说什么，只请女君知道。”'); },
    ch: [
      { n: '当场传管事来查', f: function (a) { meAdd('xian', 1); relAdd(a, 6); const g = (S.staff || []).find(function (x) { return x.id === 'guan'; }); if (g) g.zhong = Math.max(0, g.zhong - 4); return '你传了管事来对账，果然有人克扣。' + a.n + '叩首称谢。（贤名+1 · 其好感+6 · 管家忠-4）'; } },
      { n: '从私库补上，不声张', z: 15, f: function (a) { meAdd('zi', -15); relAdd(a, 4); return '你从私库拨了钱补上。（私库-15 · 其好感+4）'; } },
      { n: '斥她多事', f: function (a) { meAdd('wei', 1); relAdd(a, -6); return '“后宅用度自有定例，轮不到你来指点。”' + a.n + '咬着唇退下了。（威望+1 · 其好感-6）'; } }
    ] },
  { id: 'c_yao', who: 'conc', w: 2, c: function (a) { return a.p.chong >= 55 && traitOfA(a).tone !== 'warm'; },
    t: function (a) { return a.n + '扶着婢女的手慢慢走来，腕上一只新镯子，' + tn(a, '', '有意无意地抬手理了理鬓发：“郎君昨儿赏的，妾说太贵重，郎君偏不许退。”', '见了你只略福了福：“妾身子乏，女君恕罪。”'); },
    ch: [
      { n: '笑着夸镯子好看', f: function (a) { meAdd('xian', 1); meAdd('wei', -1); return '你笑道：“郎君眼光好。”' + a.n + '反倒愣住了。（贤名+1 · 威望-1）'; } },
      { n: '敲打：位份尊卑不可忘', f: function (a) { meAdd('wei', 2); relAdd(a, -6); return '你淡淡道：“得宠是福气，礼数却不能忘。”阶下众人都低了头。（威望+2 · 其好感-6）'; } },
      { n: '视若无睹，径自走开', f: function (a) { return '你没看她一眼，径自走了。' + a.n + '的手还举在半空。'; } }
    ] },
  { id: 'c_bing', who: 'conc', w: 2, c: function () { return true; },
    t: function (a) { return a.n + '的婢女慌慌张张跑来：“女君，我家' + a.n + '夜里发热，到这会儿还没退……”'; },
    ch: [
      { n: '请医者来，亲自去看', z: 15, f: function (a) { meAdd('zi', -15); meAdd('xian', 2); relAdd(a, 8); return '你请了医者，又亲去床前看了一回。' + a.n + tn(a, '拉着你的袖子哭了。', '低声道谢，眼神复杂。', '别过脸去，半晌才说了声谢。') + '（私库-15 · 贤名+2 · 其好感+8）'; } },
      { n: '遣人送一副药去', f: function (a) { relAdd(a, 3); return '你命婢女送了一副药去。（其好感+3）'; } },
      { n: '吩咐“照例请大夫便是”', f: function (a) { relAdd(a, -3); return '你照例吩咐了一句，便去忙别的了。（其好感-3）'; } }
    ] },
  { id: 'c_zheng', who: 'conc', w: 2, c: function (a) { return !!otherConc(a); },
    t: function (a) { const b = otherConc(a); a.b = b; return '廊下吵了起来。' + a.n + '与' + b.call + '为一匹新绢争执不下，' + tn(a, a.n + '急得掉泪', a.n + '句句带刺', a.n + '冷笑不语') + '，见你来了，两人都跪下。'; },
    ch: [
      { n: '各罚月例，绢收入库', f: function (a) { meAdd('wei', 2); relAdd(a, -3); if (a.b) adj(a.b, 'yuan', 3); return '“为一匹绢失了体统，各罚一月月例。”两人都不敢再出声。（威望+2 · 两人怨+3）'; } },
      { n: '判给' + '先开口的那位', f: function (a) { relAdd(a, 5); if (a.b) adj(a.b, 'yuan', 6); return '你把绢判给了' + a.n + '。' + (a.b ? a.b.call : '另一位') + '一言不发地走了。（' + a.n + '好感+5 · 另一位怨+6）'; } },
      { n: '各赏一匹，息事宁人', z: 20, f: function (a) { meAdd('zi', -20); meAdd('wei', -1); relAdd(a, 3); if (a.b) adj(a.b, 'yuan', -3); return '你命人再取一匹来，两人各得一匹。（私库-20 · 威望-1 · 两人好感+3）'; } }
    ] },
  { id: 'c_qiu', who: 'conc', w: 2, c: function (a) { return a.p.rank >= 1 && !/无宗族|家生|籍属|歌伎|歌楼/.test(a.p.origin || ''); },
    t: function (a) { return a.n + '跪下道：“妾娘家' + pickOne(['阿母病重', '幼弟要进学', '遭了水灾']) + '，妾想求女君允一笔钱捎回去……”' + tn(a, '说着便哽咽了。', '', '语气虽低，脊背却挺得笔直。'); },
    ch: [
      { n: '准了，从私库出二十缗', z: 20, f: function (a) { meAdd('zi', -20); meAdd('xian', 1); relAdd(a, 8); return '你允了。' + a.n + '连磕了三个头。（私库-20 · 贤名+1 · 其好感+8）'; } },
      { n: '准她自己的月例捎回', f: function (a) { relAdd(a, 2); return '“用你自己的月例，我准了。”（其好感+2）'; } },
      { n: '不准：府中银钱不得私出', f: function (a) { meAdd('wei', 1); relAdd(a, -5); return '你没有允。（威望+1 · 其好感-5）'; } }
    ] },
  { id: 'c_huai', who: 'conc', w: 3, c: function (a) { return !!a.p.preg; },
    t: function (a) { return a.n + '扶着肚子，' + tn(a, '怯怯地拉住你：“女君，妾夜里总梦见有人往药里下东西……”', '压低声音：“女君，妾有身子的事，院里有人不大高兴。”', '直直看着你：“女君，妾的孩子若有个万一，妾不会善罢甘休。”'); },
    ch: [
      { n: '许她：遣心腹嬷嬷守着', f: function (a) { S.flags.guard = S.flags.guard || {}; S.flags.guard[a.p.id] = S.turn + 6; meAdd('xian', 2); relAdd(a, 8); return '你当即拨了一个心腹嬷嬷过去。（两月内护胎 · 贤名+2 · 其好感+8）'; } },
      { n: '劝她安心养胎', f: function (a) { relAdd(a, 2); return '你温言劝了几句。（其好感+2）'; } },
      { n: '“疑神疑鬼，成何体统”', f: function (a) { relAdd(a, -7); return a.n + '没再说话。（其好感-7）'; } }
    ] },
  { id: 'c_qi', who: 'conc', w: 2, c: function (a) { return a.p.chong < 30 && a.p.rank >= 1 && lordOn(); },
    t: function (a) { return '你撞见' + a.n + '独自在廊下抹泪。' + tn(a, '她慌忙起身：“妾失仪了。”', '她别过脸：“风迷了眼。”', '她见是你，泪也不擦，只冷冷看着。'); },
    ch: [
      { n: '答应在郎君面前替她说句话', f: function (a) { adj(a.p, 'chong', 5); relAdd(a, 8); meAdd('chong', -1); return '当夜你在郎君面前提了她一句。（其宠+5 · 好感+8 · 你的宠-1）'; } },
      { n: '赏她一身新衣', z: 10, f: function (a) { meAdd('zi', -10); relAdd(a, 4); return '（私库-10 · 其好感+4）'; } },
      { n: '装作没看见', f: function () { return '你转身走了。'; } }
    ] },
  /* —— 子女 —— */
  { id: 'k_da', who: 'kid', w: 3, c: function (a) { return a.k.age >= 6 && a.k.age < 16 && homeKids().some(function (k) { return k.id !== a.k.id && Math.abs(k.age - a.k.age) <= 4 && k.age >= 5; }); },
    t: function (a) { const sb = pickOne(homeKids().filter(function (k) { return k.id !== a.k.id && Math.abs(k.age - a.k.age) <= 4 && k.age >= 5; })); a.sib = sb; return a.n + '脸上带着一道抓痕跑来，' + tn(a, '扑进你怀里哭：“是' + sb.name + '先抢我的竹马！”', '梗着脖子：“儿没错，是' + sb.name + '先动手。”', '一声不吭，只把袖子往下拉了拉。乳母悄悄说，是和' + sb.name + '打的。'); },
    ch: [
      { n: '叫来两个孩子，问明缘由', f: function (a) { if (a.sib) a.sib.bond = clamp(a.sib.bond + 2); return '你把' + (a.sib ? a.sib.name : '两人') + '也叫来，问清了来龙去脉，各打五十，又让他们互相作揖。（' + a.n + '亲近' + sgn(relAdd(a, 3)) + (a.sib ? ' · ' + a.sib.name + '亲近+2' : '') + '）'; } },
      { n: '罚抄《孝经》三遍', f: function (a) { a.k.jing = clamp(a.k.jing + 2); relAdd(a, -2); return '（经学+2 · 亲近-2）'; } },
      { n: '护短，罚另一个', f: function (a) { meAdd('xian', -1); if (a.sib) a.sib.bond = clamp(a.sib.bond - 4); return '你罚了' + (a.sib ? a.sib.name : '另一个') + '。（' + a.n + '亲近' + sgn(relAdd(a, 5)) + ' · ' + (a.sib ? a.sib.name : '') + '亲近-4 · 贤名-1）'; } }
    ] },
  { id: 'k_zi', who: 'kid', w: 3, c: function (a) { return a.k.age >= 5 && a.k.age < 13; },
    t: function (a) { return a.n + '举着一张纸跑来：“阿母看，儿今日写的字！”' + tn(a, '', '说完又有些不好意思。', '递过来后便站得远远的。'); },
    ch: [
      { n: '夸她写得好，贴在妆台边', f: function (a) { return '（亲近' + sgn(relAdd(a, 4)) + '）'; } },
      { n: '握着手指点笔法', f: function (a) { a.k.shu = clamp(a.k.shu + 3); relAdd(a, 1); return '（书法+3 · 亲近+1）'; } },
      { n: '“字还歪着，回去重写”', f: function (a) { a.k.shu = clamp(a.k.shu + 1); relAdd(a, -3); return '（书法+1 · 亲近-3）'; } }
    ] },
  { id: 'k_mu', who: 'kid', w: 2, c: function (a) { return a.k.mother !== 'me' && a.k.age >= 7; },
    t: function (a) { return a.n + '扯着你的袖子，小声问：“阿母，' + momName(a.k.mother) + '为什么不许儿叫她阿母？”'; },
    ch: [
      { n: '照实说：她是你生母', f: function (a) { return '你说了实话。' + a.n + '似懂非懂地点点头。（亲近' + sgn(relAdd(a, 3)) + '）'; } },
      { n: '“礼法如此，你只有一个嫡母”', f: function (a) { meAdd('wei', 1); return '（威望+1 · 亲近' + sgn(relAdd(a, -2)) + '）'; } },
      { n: '岔开话：带她去吃糖', f: function (a) { return '（亲近' + sgn(relAdd(a, 1)) + '）'; } }
    ] },
  { id: 'k_re', who: 'kid', w: 2, c: function (a) { return a.k.age < 12; },
    t: function (a) { const r = (S.staff || []).find(function (x) { return x.id === 'ru'; }); a.ru = r; return (r ? '乳母' + r.name : '婢女') + '来报：' + a.n + '午后发起热来，饭也不肯吃。'; },
    ch: [
      { n: '亲自守着，喂药擦身', f: function (a) { return '你守了一下午，热总算退了。（亲近' + sgn(relAdd(a, 6)) + '）'; } },
      { n: '请医者来看', z: 10, f: function (a) { meAdd('zi', -10); return '（私库-10 · 亲近' + sgn(relAdd(a, 3)) + '）'; } },
      { n: '交给乳母照料', f: function (a) { return '（亲近' + sgn(relAdd(a, -1)) + '）'; } }
    ] },
  /* —— 阿家 —— */
  { id: 'j_kao', who: 'jia', w: 2, c: function () { return true; },
    t: function (a) { return '阿家' + tn(a, '笑着招手：“新妇来，陪我说说话。', '放下念珠：“新妇，我问你，', '眼皮也不抬：“新妇，') + '《女诫》里“敬慎”一章，是怎么说的？”'; },
    ch: [
      { n: '一字一句背出来', f: function (a) { const ok = S.me.xian >= 45; return ok ? '你背得一字不差。阿家点了点头。（阿家' + sgn(relAdd(a, 3)) + '）' : '你背到一半卡住了。阿家叹了口气。（阿家' + sgn(relAdd(a, -2)) + '）'; } },
      { n: '坦言记不全，请阿家指点', f: function (a) { return '阿家' + tn(a, '笑着讲了一遍。', '讲了一遍，语气平平。', '冷笑一声：“读书人家的女儿。”') + '（阿家' + sgn(relAdd(a, traitOfA(a).tone === 'cold' ? -2 : 2)) + '）'; } },
      { n: '借机说起家中账目', f: function (a) { meAdd('wei', 1); return '你转而回禀了家中账目。阿家听着，没再追问。（威望+1）'; } }
    ] },
  { id: 'j_sun', who: 'jia', w: 2, c: function () { return S.turn >= 6 && lordOn() && !S.kids.some(function (k) { return k.alive !== false && k.sex === '男'; }); },
    t: function (a) { return '阿家' + tn(a, '握着你的手叹气：“我这把年纪，只盼能抱上孙儿。”', '话里有话：“隔壁庾家的新妇，进门一年就添了丁。”', '冷冷道：“入门这些时日，肚子还没动静？”'); },
    ch: [
      { n: '应承：已请医调养', f: function (a) { S.flags.tiao = true; return '（阿家' + sgn(relAdd(a, 2)) + ' · 下次同宿易孕）'; } },
      { n: '主动提为郎君添人', f: function (a) { meAdd('xian', 3); meAdd('chong', -1); S.flags.naHint = S.turn; return '阿家脸色缓了：“新妇贤惠。”此后三月内，郎君纳新人之事多半会提上来。（阿家' + sgn(relAdd(a, 4)) + ' · 贤名+3 · 宠-1）'; } },
      { n: '“子嗣之事，非妾一人可定”', f: function (a) { meAdd('wei', 1); return '（阿家' + sgn(relAdd(a, -5)) + ' · 威望+1）'; } }
    ] },
  /* —— 郎君 —— */
  { id: 'l_shi', who: 'lord', w: 3, c: function () { return true; },
    t: function (a) { return S.lord.name + tn(a, '远远看见你便笑了，吟道：“', '负手而立，忽而吟道：“', '瞥了你一眼，随口道：“') + pickOne(['山不在高，有松则清', '春水碧于天', '桃叶复桃叶', '池塘生春草']) + '——卿可能对一句？”'; },
    ch: [
      { n: '对上一句', f: function (a) { const ok = lordLike() === 'mo' || lordLike() === 'xuan' || S.me.xian >= 55; return ok ? '你对了一句，他抚掌大笑。（宠' + sgn(relAdd(a, 4)) + '）' : '你对得勉强，他客气地点点头。（宠' + sgn(relAdd(a, 1)) + '）'; } },
      { n: '笑而不答', f: function (a) { return '你只抿嘴一笑。他也笑了。（宠' + sgn(relAdd(a, 1)) + '）'; } },
      { n: '“郎君有闲吟诗，不如早些回房”', f: function (a) { S.me.jia = clamp(S.me.jia + 1); return '（宠' + sgn(relAdd(a, -1)) + ' · 阿家+1）'; } }
    ] },
  { id: 'l_nu', who: 'lord', w: 2, c: function () { return true; },
    t: function (a) { const c = lordCar(), o = c ? S.lord.office : '赋闲在家'; return S.lord.name + '面色阴沉，' + tn(a, '一进门便叹气：“' + (c ? '今日在' + o + '任上受了一肚子气。' : '免官在家，连门生都不来了。') + '”', (c ? '把笏板往案上一摔' : '把书卷往案上一摔') + '，一言不发。', '冷冷对侍童道：“都出去。”'); },
    ch: [
      { n: '温言宽慰，奉上热茶', f: function (a) { return '他慢慢缓了过来。（宠' + sgn(relAdd(a, traitOfA(a).tone === 'cold' ? 1 : 3)) + '）'; } },
      { n: '退出去，让他静一静', f: function (a) { return '你悄悄退了出去。（宠' + sgn(relAdd(a, traitOfA(a).tone === 'cold' ? 2 : 0)) + '）'; } },
      { n: '劝他：忍一时之气', f: function (a) { meAdd('xian', 1); const w = traitOfA(a).tone === 'warm'; return (w ? '他听进去了。' : '“妇人懂什么！”') + '（宠' + sgn(relAdd(a, w ? 2 : -2)) + ' · 贤名+1）'; } }
    ] },
  /* 郎君至少六品（rank≥3）才有可荐之缺；所荐之职比他低三阶，品越高、荐的越体面 */
  { id: 'l_jian', who: 'lord', w: 2, c: function () { const c = lordCar(); return !!(c && c.rank >= 3); },
    t: function (a) { const c = lordCar(), st = CAR_PATH[c.path].steps, lv = Math.max(0, c.rank - 3); a.lv = lv; a.pos = st[lv][0]; return S.lord.name + '（' + carRankName(S) + '）随口问你：“我手下缺一个' + a.pos + '（' + cn(carPinOf(lv)) + '品），卿看哪家子弟合适？”'; },
    ch: [
      { n: '荐本家兄长' , f: function (a) { const g = 2 + a.lv * 2; if (S.clans[S.natal]) S.clans[S.natal].rel = clamp(S.clans[S.natal].rel + g); const c = lordCar(); if (c) c.susp = (c.susp || 0) + 2; return '他沉吟着应了，让' + CLAN_MIN[S.natal][0] + ((S.fam && S.fam.xn) || '玄') + '补了' + a.pos + '。（本家往来+' + g + ' · 宠' + sgn(relAdd(a, -1)) + ' · 朝中议其任人唯亲+2）'; } },
      { n: '荐阿家的亲眷', f: function (a) { const g = 1 + a.lv; S.me.jia = clamp(S.me.jia + g); if (S.jia.clan && S.clans[S.jia.clan]) S.clans[S.jia.clan].rel = clamp(S.clans[S.jia.clan].rel + g); return '阿家娘家一个侄儿补了' + a.pos + '。（阿家+' + g + ' · 宠' + sgn(relAdd(a, 1)) + '）'; } },
      { n: '“朝中之事，妾不敢妄言”', f: function (a) { meAdd('xian', 1); return '（贤名+1 · 宠' + sgn(relAdd(a, 1)) + '）'; } }
    ] },
  /* —— 下人（府中议事厅、库房、正寝、婢舍） —— */
  { id: 's_zhang', who: 'staff', w: 2, at: ['yishi', 'kufang'], c: function (a) { return a.x.id === 'guan' && a.x.zhong < 60; },
    t: function (a) { return '你翻看账簿，' + a.n + '在一旁垂手侍立。有一笔采买，价钱比市价高了三成。'; },
    ch: [
      { n: '当众追查', f: function (a) { meAdd('wei', 3); meAdd('zi', 15); relAdd(a, -8); return a.n + '额上冒汗，认了罚。（威望+3 · 追回15缗 · 其忠-8）'; } },
      { n: '私下敲打一句', f: function (a) { meAdd('wei', 1); relAdd(a, 4); return '“下不为例。”' + a.n + '连连称是。（威望+1 · 其忠+4）'; } },
      { n: '睁一只眼闭一只眼', z: 10, f: function (a) { meAdd('zi', -10); relAdd(a, 2); return '（私库-10 · 其忠+2）'; } }
    ] },
  { id: 's_feng', who: 'staff', w: 2, at: ['zhengyuan', 'qinge', 'bishe'], c: function (a) { return a.x.id === 'pei' || a.x.id === 'ru'; },
    t: function (a) { return a.n + '凑近了低声道：“女君，奴婢听说一件事，不知当讲不当讲……”'; },
    ch: [
      { n: '“讲。”', f: function (a) {
        const qs = S.people.filter(function (p) { return p.status !== 'gone' && p.sec && !knowSecret(S, p.id); });
        if (qs.length && Math.random() < 0.4) { const q = pickOne(qs); S.flags['sec_' + q.id] = true; return '<span class="text-dai">' + a.n + '说起' + q.call + '的旧事：' + q.sec + '。（得其把柄）</span>'; }
        return a.n + '说了些院里的闲话，没什么要紧的。';
      } },
      { n: '斥她搬弄口舌', f: function (a) { meAdd('wei', 1); relAdd(a, -3); return '（威望+1 · 其忠-3）'; } }
    ] },
  { id: 's_qiu', who: 'staff', w: 2, at: ['zhengyuan', 'qinge', 'yishi', 'bishe', 'kufang'], c: function () { return true; },
    t: function (a) { return a.n + '跪下道：“奴婢家里' + pickOne(['老娘病了', '儿子要娶妇', '屋子塌了半边']) + '，求女君开恩……”'; },
    ch: [
      { n: '赏钱十五缗', z: 15, f: function (a) { meAdd('zi', -15); return '（私库-15 · 其忠' + sgn(relAdd(a, 7)) + '）'; } },
      { n: '准她告假三日', f: function (a) { return '（其忠' + sgn(relAdd(a, 3)) + '）'; } },
      { n: '不准', f: function (a) { return '（其忠' + sgn(relAdd(a, -4)) + '）'; } }
    ] },
  /* —— 城中偶遇 —— */
  { id: 'o_nv', who: 'out', w: 2, c: function () { return true; },
    t: function () { return '街角有个衣衫褴褛的小女孩，跪在路边，身前插着草标。'; },
    ch: [
      { n: '买下她带回府做婢', z: 10, f: function () {
        meAdd('zi', -10); meAdd('xian', 3);
        const nm = pickOne(['小丫', '阿草', '阿芹', '招娣', '阿苗', '阿杏'].filter(function (n) { return !S.people.some(function (p) { return p.call === n; }); }).concat(['阿荠']));
        S.people.push({ id: 'jie' + S.turn + '_' + Math.floor(Math.random() * 100), name: nm, call: nm, rank: 0, role: '婢 · 女君街头所买', origin: '建康城中流民之女', chong: 0, yuan: 5, ye: 10, xing: pickOne(XING_N), home: 'bishe', status: 'ok', age: 10 + Math.floor(Math.random() * 4), knot: '女君把她从街头领回来，她认定这条命是女君的', sec: pickOne(SECRETS.qie), yu: 'an' });
        return '你买下了她，取名' + nm + '，交给婢舍安置。她已登入名籍，在位份册可见。（私库-10 · 贤名+3 · 新婢入府）';
      } },
      { n: '给她几个钱', z: 2, f: function () { meAdd('zi', -2); meAdd('xian', 1); return '（私库-2 · 贤名+1）'; } },
      { n: '上车离去', f: function () { return '车帘落下，那双眼睛还在帘外。'; } }
    ] },
  { id: 'o_fu', who: 'out', w: 3, c: function () { return Object.keys(S.clans || {}).length > 1; },
    t: function (a) { const ks = Object.keys(S.clans).filter(function (c) { return c !== S.natal; }); a.c = pickOne(ks); return '你遇见了' + CLAN_MIN[a.c][1] + CLAN_MIN[a.c][0] + '氏的主母，她的牛车正停在路旁。'; },
    ch: [
      { n: '下车寒暄', f: function (a) { S.clans[a.c].rel = clamp(S.clans[a.c].rel + 3); return '（' + CLAN_MIN[a.c][0] + '家往来+3）'; } },
      { n: '与她论一论新出的诗', f: function (a) { const ok = S.me.xian >= 55; S.clans[a.c].rel = clamp(S.clans[a.c].rel + (ok ? 6 : 1)); return ok ? '她对你另眼相看。（' + CLAN_MIN[a.c][0] + '家往来+6）' : '她客气地笑了笑。（往来+1）'; } },
      { n: '向她打听朝中风声', f: function (a) { meAdd('wei', 1); const c = lordCar(); if (c && S.clans[a.c].rel >= 50) { c.jian = Math.min(3, (c.jian || 0) + 1); return '她透露了几句台中人事，你转告郎君，替他多结了一位举荐人。（威望+1 · 郎君举荐+1）'; } return '她只说了些不咸不淡的话——交情还不够。（威望+1）'; } }
    ] },
  { id: 'o_qie', who: 'out', w: 1, at: ['dongshi', 'changgan', 'zhuque'], c: function () { return true; },
    t: function () { return '人群一挤，婢女忽然惊叫——你的钱袋不见了，一个少年正往巷子里钻。'; },
    ch: [
      { n: '喝令随从去追', f: function () { meAdd('wei', 1); return '随从追回了钱袋，那少年跪地求饶。（威望+1）'; } },
      { n: '算了，破财消灾', z: 15, f: function () { meAdd('zi', -15); return '（私库-15）'; } }
    ] },
  /* —— 通用：背后闲话（妾或下人，心有怨者） —— */
  { id: 'g_xian', who: 'any', w: 2, c: function (a) { return (a.kind === 'conc' && a.p.yuan >= 50) || (a.kind === 'staff' && a.x.zhong < 45); },
    t: function (a) { return '你转过回廊，正听见' + a.n + '在跟人说：“女君呀，' + pickOne(['不过是仗着门第', '进门这么久也没个动静', '管家倒是精明，可惜不得郎君的心']) + '……”'; },
    ch: [
      { n: '当面揭穿', f: function (a) { meAdd('wei', 2); return a.n + '吓得跪下。（威望+2 · 其好感' + sgn(relAdd(a, -5)) + '）'; } },
      { n: '装作没听见', f: function () { meAdd('xian', 1); return '（贤名+1）'; } },
      { n: '事后单独找她说话', f: function (a) { return '你没提那句话，只问她近来缺什么。她反倒不安起来。（其好感' + sgn(relAdd(a, 4)) + '）'; } }
    ] }
];
let GE = null;
function geTry(at) {
  const w = S.walk;
  if (S.ended || S.pending || T || (w.ge || 0) >= 2 || Math.random() > 0.25) return;
  let pool = here(at).filter(function (a) { return !a.w.sleep && a.kind !== 'npc'; });
  const cand = [];
  GEV.forEach(function (e) {
    if (e.at && e.at.indexOf(at) < 0) return;
    if (e.who === 'out') { if (LOCS[at].out && e.c({})) cand.push({ e: e, a: { kind: 'out', n: '' } }); return; }
    pool.forEach(function (a) { if ((e.who === 'any' || e.who === a.kind) && e.c(a)) cand.push({ e: e, a: a }); });
  });
  if (!cand.length) return;
  let tot = 0; cand.forEach(function (c) { tot += c.e.w; });
  let r = Math.random() * tot, pick = cand[0];
  for (let i = 0; i < cand.length; i++) { r -= cand[i].e.w; if (r <= 0) { pick = cand[i]; break; } }
  w.ge = (w.ge || 0) + 1;
  GE = { e: pick.e, a: pick.a, txt: linkify(pick.e.t(pick.a), pick.a), res: null };
  shqEl().classList.remove('hidden'); shqEl().classList.add('flex');
  geRender();
}
function gePick(i) {
  if (!GE || GE.res) return;
  if (GE.e.ch[i].z && S.me.zi < GE.e.ch[i].z) { toast('私库不足'); return; }
  GE.res = linkify(GE.e.ch[i].f(GE.a), GE.a);
  geDone();
}
function geDone() {
  if (GE.a && GE.a.key) memPush(GE.a.key, strip(GE.txt).slice(0, 34) + '——' + strip(GE.res).slice(0, 34));
  walkLog(shiNow(), strip(GE.txt).slice(0, 40) + '…… ' + GE.res);
  saveGame(S); renderTop(S); geRender();
}
function geFree(e) {
  if (e && e.preventDefault) e.preventDefault();
  const el = document.getElementById('geIn'), v = el ? el.value.trim().slice(0, 120) : '';
  if (!v || !GE || GE.res || GE.busy) return false;
  GE.busy = true; GE.said = v; geRender();
  const cur = GE;
  const fin = function (txt) {
    if (GE !== cur) return;
    const p = parseAI(txt);
    GE.busy = false;
    if (GE.a.kind !== 'out') relAdd(GE.a, p.d * 2);
    GE.res = '你道：“' + v + '”<br>' + p.t + (GE.a.kind !== 'out' && p.d ? '（' + (GE.a.kind === 'lord' ? '宠' : (GE.a.kind === 'jia' ? '阿家' : '好感')) + sgn(p.d * 2) + '）' : '');
    geDone();
  };
  if (aiReady() && GE.a.kind !== 'out' && GE.a.kind !== 'staff') {
    const sys = aiPrompt({ a: GE.a, task: '眼前发生了这件事：' + strip(GE.txt) + ' 女君对你说了一句话，回应她。' });
    aiChat([{ role: 'system', content: sys }, { role: 'user', content: v }], { max: 300 }).then(fin, function () { fin(geSim(v)); });
  } else setTimeout(function () { fin(geSim(v)); }, 350);
  return false;
}
function geSim(v) {
  let sc = 0;
  POS_W.forEach(function (w) { if (v.indexOf(w) >= 0) sc++; });
  NEG_W.forEach(function (w) { if (v.indexOf(w) >= 0) sc--; });
  const d = Math.max(-2, Math.min(2, sc)), a = GE.a;
  const who = a.kind === 'out' ? '对方' : a.n;
  return (d > 0 ? tn(a, '（' + who + '眼眶一热）', '（' + who + '怔了怔，低头应是）', '（' + who + '神色稍缓）') : (d < 0 ? '（' + who + '脸色变了，不再说话）' : '（' + who + '应了一声）')) + '\n【心意：' + sgn(d) + '】';
}
function geRender() {
  const G = GE, a = G.a;
  const head = a.kind === 'out' ? LOCS[S.walk.at].name + ' · 偶遇' : a.n + ' · ' + (a.t || '');
  shqEl().innerHTML = '<div class="w-[600px] max-h-[88%] flex flex-col rounded-[4px] overflow-hidden shadow-2xl border border-ink/30 bg-paper-light">' +
    '<div class="px-6 py-3 bg-ink text-paper-light flex items-center gap-3"><iconify-icon icon="mdi:feather" class="text-[22px] text-jin"></iconify-icon><p class="font-kai text-[21px]">' + head + '</p>' + (a.kind !== 'out' && a.kind !== 'npc' ? '<span class="ml-auto text-[11px] px-1.5 py-[1px] rounded-[2px] border border-jin/50 text-jin">性' + traitOfA(a).n + '</span>' : '') + '</div>' +
    '<div class="px-7 py-5 font-kai text-[17px] leading-[1.9] text-ink">' + G.txt + (G.res ? '<p class="mt-3 pt-3 border-t border-dashed border-ink/20 text-[15px] text-ink-600">' + G.res + '</p>' : '') + '</div>' +
    '<div class="px-6 pb-5 flex flex-col gap-2">' + (G.res ? '<button onclick="geClose()" class="py-2.5 rounded-[3px] bg-zhu text-paper-light text-[14px] tracking-[0.2em]">知道了</button>' :
      (G.busy ? '<p class="text-[14px] text-ink-600">你道：“' + G.said + '”……</p>' : G.e.ch.map(function (c, i) { const poor = c.z && S.me.zi < c.z; return '<button ' + (poor ? 'disabled ' : '') + 'onclick="gePick(' + i + ')" class="text-left px-4 py-2.5 rounded-[3px] border border-ink/20 hover:border-zhu hover:bg-zhu/5 text-[14px] disabled:opacity-40 flex"><span class="flex-1">' + c.n + '</span>' + (c.z ? '<span class="text-[12px] ' + (poor ? 'text-zhu' : 'text-ink-400') + '">' + c.z + '缗' + (poor ? ' · 私库不足' : '') + '</span>' : '') + '</button>'; }).join('') +
        '<form onsubmit="return geFree(event)" class="flex gap-2 mt-1"><input id="geIn" maxlength="120" autocomplete="off" placeholder="或自拟一言" class="flex-1 min-w-0 px-3 py-2 bg-paper border border-ink/25 rounded-[3px] text-[14px] outline-none focus:border-zhu"><button class="px-5 py-2 bg-zhu text-paper-light rounded-[3px] text-[14px]">言</button></form>')) + '</div></div>';
}
function geClose() { shqEl().classList.add('hidden'); shqEl().classList.remove('flex'); GE = null; renderAll(); }

/* ===== 侍寝：郎君夜宿正寝时的专属剧情 ===== */
let SQ = null;
function shqEl() {
  let m = document.getElementById('shqMask');
  if (!m) {
    m = document.createElement('div');
    m.id = 'shqMask';
    m.className = 'hidden absolute inset-0 z-50 bg-ink/75 items-center justify-center';
    document.getElementById('talkMask').parentNode.appendChild(m);
  }
  return m;
}
/* 分支：wait 请而不至 · preg 女君有娠 · cold 情薄 · warm 情深 · drunk 醉归 · normal */
function openShiqin(info) {
  const LT = lordTrait(S), c = S.me.chong;
  let v = 'normal';
  if (info.qie && P(S, info.qie)) v = 'qie';
  else if (info.wait) v = 'wait';
  else if (S.me.preg) v = 'preg';
  else if (c < 25 || (LT.tone === 'cold' && c < 40)) v = 'cold';
  else if ((LT.n === '风流' || LT.n === '豪爽') && Math.random() < 0.25) v = 'drunk';
  else if (c >= 75) v = 'warm';
  SQ = { step: 0, sug: info.sug, go: info.go, qie: info.qie, v: v, d: 0, log: [] };
  shqEl().classList.remove('hidden'); shqEl().classList.add('flex');
  shqRender();
}
function goName(go) { if (go === 'study') return '书斋'; if (go === 'lou') return '秦淮'; const p = P(S, go); return p ? p.call + '处' : '别处'; }
function shqSteps() { return SQ.v === 'wait' || SQ.v === 'qie' ? 2 : 3; }
function shqChoices() {
  const like = lordLike(), hasKid = homeKids().some(function (k) { return k.mother === 'me'; }), v = SQ.v, s = SQ.step;
  if (v === 'qie') {
    if (s === 0) return [{ n: '赏她一匹吴绫，温言抚慰', k: 'q_ci' }, { n: '不冷不热受了礼', k: 'q_jing' }, { n: '当众训诫：侍奉郎君当守本分', k: 'q_xun' }];
    return [{ n: '留她说话，问问郎君昨夜说了什么', k: 'q_an' }, { n: '让她退下', k: 'q_qu' }];
  }
  if (v === 'wait') {
    if (s === 0) return [
      { n: '换了衣裳，亲去' + goName(SQ.go) + '看看', k: 'w_go' },
      { n: '命人撤了羹汤，焚香独坐', k: 'w_sit' },
      { n: '遣婢送一碗羹汤过去，什么也不说', k: 'w_tang' }
    ];
    return [{ n: '次日如常，只字不提', k: 'w_calm' }, { n: '晨省时当众敲打几句', k: 'w_qiao' }, { n: '去北堂向阿家诉一诉委屈', k: 'w_jia' }];
  }
  if (s === 0) {
    if (v === 'preg') return [{ n: '请他摸一摸胎动', k: 'p_mo' }, { n: '一起给孩子拟个小名', k: 'p_ming' }, { n: '劝他今夜去别院歇着', k: 'p_quan' }];
    if (v === 'drunk') return [{ n: '亲手煮醒酒汤，服侍他躺下', k: 'd_tang' }, { n: '问他今夜在谁家吃的酒', k: 'd_wen' }, { n: '由婢女服侍，自己先睡', k: 'd_shui' }];
    if (v === 'cold') return [{ n: '陪他' + TOPIC[like], k: 'like' }, { n: '默默替他铺床，不多言语', k: 'c_mo' }, { n: '索性把话说开：郎君待妾为何这般冷淡', k: 'c_kai' }];
    return [{ n: '陪他' + TOPIC[like], k: 'like' }, { n: '奉一盏茶，静听他说朝中事', k: 'ting' }, { n: '抚琴一曲', k: 'qin' }, { n: hasKid ? '说起儿女近来的功课' : '低声说起阿家盼孙之意', k: 'kid' }];
  }
  if (s === 1) {
    if (v === 'preg') return [{ n: '靠在他肩上，说说怀胎的辛苦', k: 'p_ku' }, { n: '托他照应：若妾有不测，孩子交给谁', k: 'p_tuo' }];
    if (v === 'warm') return [{ n: '求他一句话：此生不负', k: 'h_shi' }, { n: '依偎着他，问他心里可有烦难', k: 'xin' }, { n: '吹熄灯烛', k: 'deng' }];
    return [{ n: '依偎着他，问他心里可有烦难', k: 'xin' }, { n: '替他解下发冠，不言不语', k: 'jing' }, { n: '吹熄灯烛', k: 'deng' }];
  }
  return [{ n: '亲为郎君整冠送出门', k: 'guan' }, { n: '趁他心情好，替本家子弟求个差事', k: 'qiu' }, { n: '替院里的' + (concs().length ? '姊妹' : '婢仆') + '讨个恩典', k: 'en' }, { n: '佯睡，听他轻手轻脚出门', k: 'shui' }];
}
function shqText() {
  const L = S.lord, O = S.mud.wear, LT = lordTrait(S), v = SQ.v, s = SQ.step;
  if (v === 'qie') {
    const q = P(S, SQ.qie), X = concTrait(q);
    if (s === 0) return '次日辰时，正寝受晨省。<br><br>' + q.call + '来得最晚，' + (q.chong >= 60 ? '鬓边一支新簪子，是郎君昨夜赏的。她跪下时，那簪子上的珠子晃了晃。' : '眼下还带着倦色，跪得规规矩矩。') + '<br><br>阶下几个人都偷眼看你。' + (X.tone === 'cold' ? q.call + '垂着眼，看不出神情。' : (X.n === '机巧' || X.n === '风流' ? q.call + '嘴角似笑非笑。' : q.call + '有些不安。'));
    if (s === 1) return SQ.log[0] + '<br><br>众人散去，' + q.call + '还跪在原处等你示下。';
    return SQ.log[1] + '<br><br><span class="text-dai">此事：' + (SQ.d >= 0 ? '宠+' + SQ.d : '宠' + SQ.d) + '</span>';
  }
  if (v === 'wait') {
    if (s === 0) return '戌时，羹汤热了两回。<br><br>侍婢去前头打听了回来，低着头道：“郎君……今夜往' + goName(SQ.go) + '去了。”<br><br>灯芯结了个花。你身上那件' + OUTFITS[O].n + '，是特意换的。';
    if (s === 1) return SQ.log[0] + '<br><br>一夜无眠。天亮时，院中各处都已知道昨夜的事。';
    return SQ.log[1] + '<br><br><span class="text-dai">此夜：' + (SQ.d >= 0 ? '宠+' + SQ.d : '宠' + SQ.d) + '</span>';
  }
  if (s === 0) {
    if (v === 'preg') return '郎君来时，你正倚着隐囊歇息。他忙按住你不让起身，在榻边坐下，目光落在你隆起的腹上。<br><br>“今日可好些？医者怎么说？”';
    if (v === 'drunk') return '亥时，院门被拍得山响。郎君被两个侍童架着进来，一身酒气，衣襟上还沾着不知谁家的熏香。<br><br>他摸索着坐下，含混地唤你的名字。';
    if (v === 'cold') return '郎君进门，看了一眼收拾好的床帐，淡淡道：“阿家说我许久未来，今夜便来坐坐。”<br><br>他在案前坐下，拿起一卷书，并不看你。灯下两人隔着三尺远。';
    const look = O === 'yuebai' ? '他进门时一怔，目光在你月白的广袖上停了许久。' : (O === 'hong' ? (LT.n === '风流' ? '他一见那条石榴红裙便笑了：“今夜倒像个新妇。”' : '他看了一眼你的红裙，没说什么。') : (O === 'ziyi' ? '他看你还穿着礼服，失笑道：“卿在自己房里也这般端着？”' : '他换了家常衣裳，带着一身夜气进来。'));
    return '戌时。侍婢在廊下挂起灯，' + (SQ.sug ? '郎君果然应了你的邀，' : '你未曾相请，郎君却自己来了，') + '脚步声在门外停了停。<br><br>' + look + (v === 'warm' ? '他一进门便握住你的手：“手怎么这样凉。”' : '') + '<br><br>' + L.name + '在榻边坐下，接过你递来的手炉。灯花噼啪一响。';
  }
  if (s === 1) return SQ.log[0] + '<br><br>' + (v === 'preg' ? '他没走，和衣躺在你身侧，一只手搭在你腹上。' : (v === 'drunk' ? '后半夜，他醒了，怔怔地看着帐顶。' : '夜漏渐深，侍婢掩了门退下。帐上的影子挨得近了。'));
  if (s === 2) return SQ.log[1] + '<br><br>……<br><br>五更鼓响，窗纸泛白。' + (v === 'cold' ? '他已起身，背对着你系衣带。' : '他已醒了，正撑着头看你。');
  return SQ.log[2] + '<br><br><span class="text-dai">此夜情分：' + (SQ.d >= 0 ? '宠+' + SQ.d : '宠' + SQ.d) + '</span>';
}
const SHQ_FX = {
  like: function () { S.mud.know.like = true; return [SQ.v === 'cold' ? 3 : 4, '说到' + TAG_N[lordLike()] + '，他话也多了，' + (SQ.v === 'cold' ? '放下书卷看了你一眼：“卿也懂这个？”' : '眼里有了光：“不想卿也懂这个。”')]; },
  ting: function () { return [lordTrait(S).tone === 'cold' ? 3 : 1, '他说起铨选上的掣肘，你只静静听着，偶尔续一盏茶。他说完长出一口气。']; },
  qin: function () { return [lordLike() === 'yue' ? 4 : 2, '你抱琴弹了一曲《幽兰》。他闭目听着，手指在膝上轻轻叩拍。']; },
  kid: function () { S.me.jia = clamp(S.me.jia + 1); return [1, '他听你说着，神色柔和下来：“家中之事，有卿操持，我是放心的。”']; },
  xin: function () { const c = lordTrait(S).tone === 'cold'; return [c ? 0 : 3, c ? '他沉默片刻，只道：“外头的事，卿不必知道。”' : '他握着你的手，断断续续说了许多从不对人讲的话。']; },
  jing: function () { return [2, '你替他拔下簪子，散开发髻。他捉住你的手，低低唤了一声你的小字。']; },
  deng: function () { S.flags.tiao = true; return [1, '你起身吹熄了灯。黑暗里，他的呼吸近在耳畔。']; },
  guan: function () { return [2, '你替他系好冠缨，抚平衣襟。他临出门回头看了你一眼，嘴角带笑。']; },
  qiu: function () { if (S.me.chong + SQ.d >= 60) { S.me.wei = clamp(S.me.wei + 3); return [-1, '他沉吟片刻：“也罢，我去吏部打声招呼。”（威望+3）只是语气淡了些。']; } return [-4, '他脸色一沉：“原来卿是为此。”起身更衣，再没多说一句。']; },
  en: function () { const cs = concs(); if (cs.length) { cs.forEach(function (p) { adj(p, 'yuan', -3); }); S.me.xian = clamp(S.me.xian + 2); return [0, '你说各院姊妹针黹辛苦，求郎君赏些绢帛。他笑道：“卿倒贤惠。”（诸妾怨-3 · 贤名+2）']; } S.me.xian = clamp(S.me.xian + 1); return [1, '你替婢仆讨了一月的赏钱。他点头应了。（贤名+1）']; },
  shui: function () { return [0, '他替你掖好被角，轻手轻脚地走了。枕边留着他的余温。']; },
  /* 冷淡 */
  c_mo: function () { return [2, '你一言不发地铺好床，又在他手边添了一盏灯。他翻书的手停了停。']; },
  c_kai: function () { if (lordTrait(S).t >= 1.2) return [5, '他放下书，良久叹道：“是我这些日子疏忽了卿。”']; return [-3, '他皱眉道：“卿这是在怨我？”拂袖起身，到外间睡了。']; },
  /* 情深 */
  h_shi: function () { if (S.mud.know.vow) return [1, '他笑着刮你的鼻子：“说过多少回了，还要听。”']; S.mud.know.vow = true; return [4, '他沉默片刻，郑重道：“此生不负卿。”你把这句话藏在心里很久很久。']; },
  /* 有娠 */
  p_mo: function () { return [3, '孩子正好踢了一脚。郎君吓了一跳，随即笑出声来，像个少年。']; },
  p_ming: function () { S.me.jia = clamp(S.me.jia + 1); return [2, '你们挑了半夜的名字，他说男孩叫阿麟，女孩叫阿蓁。']; },
  p_quan: function () { S.me.xian = clamp(S.me.xian + 3); concs().forEach(function (p) { adj(p, 'yuan', -2); }); return [1, '你劝他去别院歇着，免得诸院说闲话。他看了你一会儿：“卿真是贤妻。”（贤名+3）']; },
  p_ku: function () { return [2, '他听着，一下一下拍着你的背，直到你睡着。']; },
  p_tuo: function () { S.flags.guard = S.flags.guard || {}; S.flags.guard.me = S.turn + 6; return [2, '他握紧你的手：“说什么傻话。”次日便调了两个稳妥的老嬷嬷来守寝阁。（两月内有人护胎）']; },
  /* 醉归 */
  d_tang: function () { return [3, '你一勺一勺喂他喝了醒酒汤。他迷迷糊糊攥着你的袖子：“还是家里好。”']; },
  d_wen: function () { if (S.flags.lordLou && S.turn - S.flags.lordLou <= 3) return [-2, '他含糊说是在秦淮。你闻着那陌生的熏香，心里一凉。']; return [0, '“在' + pickOne(['王家', '谢家', '庾家']) + '……说的都是北伐的事。”他说完便睡着了。']; },
  d_shui: function () { return [-1, '你吩咐婢女伺候，自己背过身去睡了。半夜听见他吐了一地。']; },
  q_ci: function () { const q = P(S, SQ.qie); adj(q, 'yuan', -5); S.me.xian = clamp(S.me.xian + 1); S.me.zi = Math.max(0, S.me.zi - 10); return [1, '你命人取一匹吴绫赏她：“伺候郎君辛苦。”' + q.call + '愣了愣，叩首谢恩。阶下众人都说女君大度。（其怨-5 · 贤名+1 · 私库-10）']; },
  q_jing: function () { S.me.wei = clamp(S.me.wei + 1); return [0, '你淡淡受了她的礼，只说了一句“起来罢”，转头便与管事说起账目。（威望+1）']; },
  q_xun: function () { const q = P(S, SQ.qie); adj(q, 'yuan', 7); S.me.wei = clamp(S.me.wei + 2); return [q.chong >= 60 ? -2 : 0, '你当众道：“侍奉郎君，当守本分。”' + q.call + '脸色发白，伏地不语。（威望+2 · 其怨+7）' + (q.chong >= 60 ? '这话没过晌午就传到了郎君耳中。' : '')]; },
  q_an: function () {
    const q = P(S, SQ.qie);
    if (q.yuan < 50) { S.mud.know.like = true; return [0, q.call + '迟疑片刻，低声道：“郎君说……近来最爱' + TAG_N[lordLike()] + '，又说女君持家辛苦。”']; }
    adj(q, 'yuan', 3); return [0, q.call + '只道：“郎君倦了，早早便歇下，并没说什么。”说罢垂下眼去。（其怨+3）'];
  },
  q_qu: function () { return [0, '你摆了摆手。' + P(S, SQ.qie).call + '退了出去，廊下的脚步声渐渐远了。']; },
  /* 请而不至 */
  w_go: function () {
    const g = SQ.go, p = P(S, g);
    if (g === 'study') return [2, '你提着灯去了书斋。他见你来，怔了怔，放下笔：“这么晚了……卿先回去，我这就来。”他终究没来，可第二日送来了一盒糕点。'];
    if (p) { adj(p, 'yuan', 6); S.me.wei = clamp(S.me.wei - 1); return [-2, '你站在' + p.call + '院外，听见里头的笑声。终究没有进去。第二日满院都知道女君夜里来过。（' + p.call + '怨+6 · 威望-1）']; }
    return [0, '你走到院门口，又折了回来。'];
  },
  w_sit: function () { S.me.wei = clamp(S.me.wei + 1); return [0, '你命人撤了羹汤，焚一炉香，抄了半夜的经。（威望+1）']; },
  w_tang: function () { return [2, '羹汤送去了。听说郎君喝完，沉默了好一会儿。']; },
  w_calm: function () { S.me.xian = clamp(S.me.xian + 2); return [1, '你照常理事，脸上看不出半点异样。阿家听说了，难得夸了一句。（贤名+2）']; },
  w_qiao: function () { const p = P(S, SQ.go); if (p) { adj(p, 'yuan', 8); S.me.wei = clamp(S.me.wei + 3); return [-2, '晨省时你说了几句“恃宠而骄”的话，' + p.call + '跪在阶下不敢抬头。（威望+3 · 其怨+8）']; } S.me.wei = clamp(S.me.wei + 1); return [0, '你敲打了几句院中规矩，众人噤声。（威望+1）']; },
  w_jia: function () { if (S.jia.alive !== false) { S.me.jia = clamp(S.me.jia + (jiaTrait(S).tone === 'warm' ? 3 : -2)); return [jiaTrait(S).tone === 'warm' ? 2 : -1, jiaTrait(S).tone === 'warm' ? '阿家拍着你的手，当晚便把郎君叫去训了一顿。' : '阿家淡淡道：“男人家的事，新妇该大度些。”']; } return [0, '北堂空空，你在阿家灵前坐了一会儿。']; }
};
function shqPick(k) { if (SQ.busy) return; shqAdvance(SHQ_FX[k](), true); }
function shqAdvance(r, outfit) {
  const LT = lordTrait(S), O = S.mud.wear;
  let d = r[0];
  if (outfit && SQ.step === 0 && SQ.v !== 'wait' && SQ.v !== 'preg' && SQ.v !== 'qie') { if (O === 'yuebai') d += 2; if (O === 'hong') d += LT.n === '风流' ? 3 : 0; if (O === 'ziyi') d -= 1; }
  SQ.d += d; SQ.log.push(r[1]); SQ.step++;
  if (SQ.step === shqSteps()) {
    S.me.chong = clamp(S.me.chong + SQ.d);
    if (SQ.v !== 'wait' && SQ.d >= 8) S.me.wei = clamp(S.me.wei + 1);
    memPush(SQ.v === 'qie' ? SQ.qie : 'lord', (SQ.v === 'qie' ? '承宠次日晨省：' : SQ.v === 'wait' ? '女君相请而你未至：' : '夜宿女君寝阁：') + strip(SQ.log[SQ.log.length - 1] || '').slice(0, 50));
    addLog(S, SQ.v === 'qie' ? '晨省处置承宠之妾' : SQ.v === 'wait' ? '请郎君不至，独守空房' : '郎君宿于正寝，' + (SQ.d >= 6 ? '夫妻缱绻' : (SQ.d >= 0 ? '一夜相安' : '不欢而散')));
    SQ.step = 3;
    saveGame(S); renderTop(S);
  }
  shqRender();
}

/* 自拟一言：每一幕都可自己说话，AI 应答（未配置则模拟），按其心意计宠 */
function shqFree(e) {
  if (e && e.preventDefault) e.preventDefault();
  const el = document.getElementById('shqIn'), v = el ? el.value.trim().slice(0, 120) : '';
  if (!v || !SQ || SQ.busy) return false;
  SQ.busy = true; SQ.said = v; shqRender();
  const cur = SQ, wait = SQ.v === 'wait';
  const fin = function (txt) {
    if (SQ !== cur) return;
    const p = parseAI(txt);
    SQ.busy = false; SQ.said = '';
    shqAdvance([p.d, '你轻声道：“' + v + '”<br>' + p.t], false);
  };
  if (aiReady()) {
    const qp = SQ.v === 'qie' ? P(S, SQ.qie) : null;
    scan();
    const lordA = ALL.find(function (x) { return x.kind === 'lord'; }) || { key: 'lord', kind: 'lord', n: S.lord.name };
    const conA = qp ? (ALL.find(function (x) { return x.key === qp.id; }) || { key: qp.id, kind: 'conc', n: qp.call, p: qp }) : null;
    const sys = qp ? aiPrompt({ a: conA, at: 'zhengyuan', task: '昨夜郎君宿在你处，今晨你到正寝向女君晨省。回应女君这句话。mood 表示郎君对女君观感的变化。' })
      : wait ? aiPrompt({ a: null, at: 'qinge', task: '女君请郎君来正寝，郎君却去了' + goName(SQ.go) + '。女君独自在房中说了一句话（自语或对侍婢说）。写1-3句随后的情形或侍婢的反应，郎君不在场。mood 恒为 0 或 -1。' })
      : aiPrompt({ a: lordA, at: 'qinge', task: '夜里你在女君寝阁（情境：' + ({ normal: '寻常', warm: '情深', cold: '情薄', preg: '女君有娠', drunk: '你醉归' })[SQ.v] + '）。前情：' + strip(shqText()).slice(-160) + '。回应女君这句话。' });
    aiChat([{ role: 'system', content: sys }, { role: 'user', content: v }], { max: 300 }).then(fin, function () { fin(shqSim(v)); });
  } else setTimeout(function () { fin(shqSim(v)); }, 400);
  return false;
}
function shqSim(v) {
  let sc = 0;
  POS_W.forEach(function (w) { if (v.indexOf(w) >= 0) sc++; });
  NEG_W.forEach(function (w) { if (v.indexOf(w) >= 0) sc--; });
  if (/郎君|卿|想|念|陪|暖|累/.test(v)) sc++;
  if (/妾|她|宋|别院|纳/.test(v) && SQ.v !== 'wait' && SQ.v !== 'qie') sc--;
  if (SQ.v === 'qie') return (sc >= 0 ? '（她低头应了，神色松了些）“妾记下了。”' : '（她咬着唇，叩首不语）') + '\n【心意：+0】';
  const d = Math.max(-2, Math.min(3, sc));
  if (SQ.v === 'wait') return (d >= 0 ? '侍婢听了，默默替你添了一盏灯。窗外更鼓一声一声。' : '侍婢吓得跪下，不敢接话。') + '\n【心意：' + (d >= 0 ? '+0' : '-1') + '】';
  const t = d >= 2 ? '（他怔了怔，握住你的手）“卿今夜……倒叫我意外。”' : (d >= 0 ? '（他点点头，没多说什么，神色却缓了些）' : '（他眉头微皱，别过脸去）“夜深了，歇罢。”');
  return t + '\n【心意：' + (d >= 0 ? '+' : '') + d + '】';
}
function shqRender() {
  const done = SQ.step >= 3, wait = SQ.v === 'wait';
  const tt = SQ.v === 'qie' ? ['晨省', '留话', '了结'][Math.min(SQ.step, 2)] : wait ? ['空等', '次日', '此夜'][Math.min(SQ.step, 2)] : ['掌灯', '帐中', '晨起', '此夜'][SQ.step];
  const tag = { normal: '', warm: '情深', cold: '情薄', preg: '有娠', drunk: '醉归', wait: '请而不至', qie: SQ.qie && P(S, SQ.qie) ? P(S, SQ.qie).call + '承宠次日' : '' }[SQ.v];
  shqEl().innerHTML = '<div class="w-[620px] max-h-[88%] flex flex-col rounded-[4px] overflow-hidden shadow-2xl border border-jin/30 bg-[#1e1814] text-paper-light">' +
    '<div class="px-6 py-3 flex items-center gap-3 border-b border-paper-light/10"><iconify-icon icon="' + (wait ? 'mdi:weather-night' : 'mdi:candle') + '" class="text-[22px] text-jin"></iconify-icon><p class="font-kai text-[22px]">' + (wait ? '空闺' : '侍寝') + ' · ' + tt + '</p>' + (tag ? '<span class="text-[11px] px-1.5 py-[1px] rounded-[2px] border border-jin/50 text-jin">' + tag + '</span>' : '') + '<span class="ml-auto text-[12px] opacity-60">' + S.lord.name + ' · ' + OUTFITS[S.mud.wear].n + '</span></div>' +
    '<div class="flex-1 overflow-y-auto px-7 py-6 font-kai text-[17px] leading-[1.9] opacity-95">' + (done && shqSteps() === 2 ? SQ.log[1] + '<br><br><span class="text-dai">' + (SQ.v === 'qie' ? '此事' : '此夜') + '：' + (SQ.d >= 0 ? '宠+' + SQ.d : '宠' + SQ.d) + '</span>' : shqText()) + '</div>' +
    '<div class="px-6 pb-5 flex flex-col gap-2">' + (done ? '<button onclick="closeShiqin()" class="py-2.5 rounded-[3px] bg-zhu text-paper-light text-[14px] tracking-[0.2em]">天 明</button>' :
      (SQ.busy ? '<p class="px-1 py-2 text-[14px] opacity-80">你轻声道：“' + SQ.said + '”……</p>' : shqChoices().map(function (c) { return '<button onclick="shqPick(\'' + c.k + '\')" class="text-left px-4 py-2.5 rounded-[3px] border border-paper-light/20 hover:border-jin hover:bg-paper-light/5 text-[14px]">' + c.n + '</button>'; }).join('') +
      '<form onsubmit="return shqFree(event)" class="flex gap-2 mt-1"><input id="shqIn" maxlength="120" autocomplete="off" placeholder="' + (SQ.v === 'wait' ? '或自言自语，如：罢了，替我卸妆。' : '或自拟一言，如：郎君近来清减了。') + '" class="flex-1 min-w-0 px-3 py-2 bg-paper-light/10 border border-paper-light/25 rounded-[3px] text-[14px] text-paper-light placeholder:text-paper-light/40 outline-none focus:border-jin"><button class="px-5 py-2 bg-jin/80 text-ink rounded-[3px] text-[14px]">言</button></form>' +
      '<p class="text-[11px] opacity-50">' + (aiReady() ? '由 AI 扮演郎君回应' : '未配置 AI，按言辞模拟回应') + '</p>')) + '</div></div>';
}
function closeShiqin() { shqEl().classList.add('hidden'); shqEl().classList.remove('flex'); SQ = null; renderAll(); }


renderAll();
saveGame(S);
