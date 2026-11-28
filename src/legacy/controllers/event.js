const S = loadSave();
const ME = meName(S), LORD = S.lord.name, JIA = S.jia.name;
function adj(p, k, v) { if (!p) return; if (k === 'yuan' && v > 0) v = v * concTrait(p).y; p[k] = clamp(p[k] + v); }
function m(k, v) { S.me[k] = k === 'zi' ? Math.max(0, S.me[k] + v) : clamp(S.me[k] + v); }
const GIRL1 = S.kids.find(function (k) { return k.sex === '女' && k.alive !== false && !k.away && k.father == null && k.age >= 4; });

/* 角色立绘配置 */
const CAST = {
  me: { n: ME, t: '女君', c: 'bg-zhu', ch: CLAN_MIN[S.natal][0] },
  lord: { n: LORD, t: '郎君', c: 'bg-ink', ch: LORD.charAt(1) },
  jia: { n: JIA + '太夫人', t: '阿家', c: 'bg-jin', ch: '家' },
  song: { n: '宋氏', t: '良妾', c: 'bg-dai', ch: '宋' },
  tao: { n: '桃叶', t: '侍妾', c: 'bg-dai', ch: '桃' },
  ying: { n: '阿蕖', t: '媵', c: 'bg-dai', ch: '蕖' },
  man: { n: '阿蛮', t: '婢', c: 'bg-ink-400', ch: '蛮' },
  hu: { n: '阿虎', t: '庶长子', c: 'bg-ink-400', ch: '虎' },
  bi: { n: '侍婢青雀', t: '女君心腹', c: 'bg-ink-400', ch: '雀' },
  sys: { n: '旁白', t: '', c: '', ch: '' }
};
['song', 'tao', 'ying', 'man'].forEach(function (id) { const p = P(S, id); if (p && CAST[id]) { CAST[id].n = p.call; CAST[id].ch = p.call.charAt(p.call.length > 1 && /氏$/.test(p.call) ? 0 : p.call.length - 1); } });
const X1 = P(S, 'x1');
if (X1) CAST.x1 = { n: X1.call, t: X1.role.split(' · ')[0], c: 'bg-ink-400', ch: X1.call.charAt(0) };
else CAST.x1 = CAST.bi;
const XN = CAST.x1.n;
/* 随机宅事的当场人物 */
const CTX = S.flags.evCtx || {};
const CC = CTX.clan && CLAN_MIN[CTX.clan] ? CTX.clan : Object.keys(S.clans || {})[0];
const CCN = CC ? CLAN_MIN[CC][1] + CLAN_MIN[CC][0] + '氏' : '世家';
CAST.guest = { n: (CC ? CLAN_MIN[CC][0] : '') + '家来使', t: '世家', c: 'bg-jin', ch: CC ? CLAN_MIN[CC][0] : '使' };
const QA = P(S, CTX.a), QB = P(S, CTX.b);
if (QA) CAST.qa = { n: QA.call, t: RANKS[QA.rank], c: 'bg-dai', ch: QA.call.charAt(QA.call.length - 1) };
if (QB) CAST.qb = { n: QB.call, t: RANKS[QB.rank], c: 'bg-dai', ch: QB.call.charAt(QB.call.length - 1) };
const KD = CTX.kid ? K(S, CTX.kid) : null;
if (KD) CAST.kd = { n: KD.name, t: KD.title || '嫡子', c: 'bg-ink-400', ch: KD.name.charAt(KD.name.length - 1) };
const GUAN = (S.staff || []).find(function (x) { return x.id === 'guan'; });
CAST.guan = { n: GUAN ? GUAN.name : '管家', t: '管家', c: 'bg-ink-400', ch: GUAN ? GUAN.name.charAt(0) : '管' };
const JIA_ON = S.jia.alive !== false;
const XIN = CTX.name || '新人', XORG = CTX.origin || '建康市井良家';
function rel(c, v) { if (!c) return; if (!S.clans[c]) S.clans[c] = { rel: 45 }; S.clans[c].rel = clamp(S.clans[c].rel + v); }
function relOf(c) { return c && S.clans[c] ? S.clans[c].rel : 45; }
function newConc(name, origin, o) {
  const p = Object.assign({ id: 'np' + S.turn + '_' + Math.floor(Math.random() * 100), name: name, call: name, rank: 2, role: '侍妾 · 郎君新纳', origin: origin, chong: 58, yuan: 20, ye: 30 + Math.floor(Math.random() * 40), knot: '初入高门，事事战兢', xing: XING_N[Math.floor(Math.random() * XING_N.length)], home: ['shuige', 'dongxiang', 'xiyuan'][Math.floor(Math.random() * 3)], status: 'ok', age: 17 }, o || {});
  S.people.push(p);
  chronAdd(S, '郎君纳' + origin + p.call + '为' + RANKS[p.rank] + '。', '家');
  return p;
}
function ren() { return S.me.ren || 0; }
function allConc(k, v) { S.people.forEach(function (p) { if (p.status !== 'gone' && p.rank >= 1) adj(p, k, v); }); }
function allClan(v) { Object.keys(S.clans || {}).forEach(function (c) { S.clans[c].rel = clamp(S.clans[c].rel + v); }); }

/* 事件剧本：L=左立绘 R=右立绘 */
const EVENTS = {
  hu_seat: {
    place: '正寝 · 上巳家宴', L: 'me', R: 'song',
    lines: [
      ['sys', '三月三日上巳，修禊既毕，' + JIA + '太夫人命于正寝设家宴。席以长幼列，北面为尊。'],
      ['sys', '婢女正要引阿奴入首席，宋氏却先一步牵着阿虎坐了下去。'],
      ['song', '阿虎痴长阿奴两岁，“兄友弟恭”是圣人之训。太夫人素来疼阿虎，想来也是这个意思。'],
      ['jia', '……都是' + LORD.charAt(0) + '家骨肉，坐哪里不是坐。'],
      ['me', '（满堂皆静，郎君低头饮酒，不置一词。此席一让，便是嫡庶之序一让。）']
    ],
    choices: [
      { tag: '严', t: '依礼正席：“礼重嫡庶，阿奴为宗子，当居上。”', hint: '威望↑ 阿家↓ 宋氏怨↑',
        fx: function () { m('wei', 7); m('jia', -5); adj(P(S, 'song'), 'yuan', 12); adj(K(S, 'nu'), 'yi', 3); return { ok: true, t: '你起身离席，向阿家深深一拜：“儿妇不敢违礼。”言毕亲手牵阿奴坐上首。宋氏面色发白，阿虎茫然起身，阿家拨着念珠不语。嫡庶之序，今日由你立住了。' }; } },
      { tag: '宽', t: '顺阿家之意：“兄弟之间，不必拘礼。”', hint: '阿家↑ 贤名↑ 威望↓ 阿虎之望↑',
        fx: function () { m('jia', 7); m('xian', 3); m('wei', -7); adj(P(S, 'song'), 'chong', 4); S.flags.huAbove = true; return { ok: true, t: '你笑着让婢女添一副席。阿家颔首称“女君宽厚”，宋氏却向阿虎使了个眼色。散席后，满府都在传：“长公子坐了首席。”' }; } },
      { tag: '谋', t: '借势夺子：“阿虎这般懂事，不如移入正寝，由妾亲自教养。”', hint: '需威望≥45；成则阿虎归嫡母教养',
        fx: function () {
          if (!rollOk(S.me.wei, 45)) { m('wei', -5); adj(P(S, 'song'), 'yuan', 8); return { ok: false, t: '阿家淡淡一句“阿虎离不得生母”，便把话头截了。宋氏把阿虎搂得更紧，你这一步落了空。' }; }
          const hu = K(S, 'hu'); hu.raise = 'me'; S.flags.huWithMe = true;
          m('xian', 6); m('wei', 3); adj(P(S, 'song'), 'yuan', 22); adj(P(S, 'song'), 'chong', -6);
          return { ok: true, t: '阿家沉吟良久：“嫡母教养庶子，本是正理。”宋氏跪地叩首，额头碰出了血印，终究不敢违拗。当夜，阿虎的箱笼搬进了正寝东耳房。' };
        } }
    ]
  },
  tao_preg: {
    place: '临池水阁', L: 'me', R: 'tao',
    lines: [
      ['bi', '女君，水阁那边请了医者。说是……桃叶有娠，已两月了。'],
      ['sys', '你至水阁时，桃叶正倚着凭几，见你来，慌忙要起身行礼。'],
      ['tao', '妾……妾不敢瞒女君。只求女君容妾生下这孩儿，妾无宗族可依，这是妾唯一的指望了。'],
      ['song', '（门外传来宋氏的声音）女君，伎家出身也配生' + LORD.charAt(0) + '家的骨血？依妾看，该早作处置。'],
      ['me', '（宋氏要借你的手。桃叶若生子，郎君之宠更盛；可若出了差池，“妒妇”之名便落在你头上。）']
    ],
    choices: [
      { tag: '宽', t: '遣医照料，并许：“生下之后，由我亲自抚养。”', hint: '贤名↑ 桃叶怨↓ 新生子归嫡母',
        fx: function () { const t = P(S, 'tao'); t.preg = 1; S.flags.taoGuard = true; if (!S.flags.guard) S.flags.guard = {}; S.flags.guard.tao = S.turn + 27; adj(t, 'yuan', -10); adj(t, 'chong', 4); m('xian', 7); m('chong', 3); return { ok: true, t: '你命人每三日一诊，又从私库拨出补品。桃叶伏地痛哭，谢女君活命之恩。只是她不知道，这孩子生下来，便要唤你作“母”。' }; } },
      { tag: '严', t: '依规减其月例，令其安心静养，不得出水阁。', hint: '威望↑ 桃叶怨↑ 宠↓',
        fx: function () { const t = P(S, 'tao'); t.preg = 1; adj(t, 'yuan', 15); m('wei', 4); m('chong', -6); return { ok: true, t: '“有娠之人不宜歌舞宴乐，也不宜见风。”你一句话，桃叶便被关进了水阁。郎君去看她时，听她哭了半宿，回来对你冷了三日。' }; } },
      { tag: '谋', t: '将宋氏“早作处置”之言，原样转告郎君。', hint: '宋氏宠↓↓ 宠↑；宋氏结怨',
        fx: function () { const t = P(S, 'tao'); t.preg = 1; const s = P(S, 'song'); adj(s, 'chong', -12); adj(s, 'yuan', 12); m('chong', 3); adj(t, 'yuan', -5); return { ok: true, t: '郎君听罢，拍案而起，当夜便去西院斥了宋氏一顿。你在灯下静静剪着烛花——这一回，干净的是你的手。' }; } }
    ]
  },
  man_favor: {
    place: '婢舍', L: 'me', R: 'man',
    lines: [
      ['sys', '郎君赴王家兰亭雅集归来，大醉。夜里在西院廊下，幸了宋氏的使女阿蛮。'],
      ['song', '这贱婢趁郎君醉了便敢勾引！女君，她是家生婢，名籍在库房，请女君发卖了她！'],
      ['man', '婢子……婢子不敢求什么，只求别卖婢子出府。'],
      ['me', '（婢女得幸，可收为御婢，亦可远遣。阿蛮在宋氏身边多年，知道西院许多事。）']
    ],
    choices: [
      { tag: '谋', t: '收为御婢，拨入正寝使唤：“郎君的人，岂能随意发卖。”', hint: '威望↑ 得西院内情 宋氏宠↓',
        fx: function () { const a = P(S, 'man'); a.rank = 1; adj(a, 'yuan', -20); adj(a, 'chong', 12); S.flags.manMine = true; S.flags.clue = (S.flags.clue || 0) + 1; m('wei', 4); adj(P(S, 'song'), 'chong', -4); adj(P(S, 'song'), 'yuan', 6); return { ok: true, t: '你当众改了阿蛮的名籍，拨到正寝。当夜，阿蛮跪在你脚边，低声说出西院每月私将绢帛送出府去的事。（线索+1）' }; } },
      { tag: '严', t: '遣往会稽庄园：“乱了家规，便不能留在府中。”', hint: '威望↑ 宠↓ 贤名↓',
        fx: function () { const a = P(S, 'man'); a.status = 'gone'; m('wei', 5); m('chong', -5); m('xian', -2); return { ok: true, t: '次日一早，阿蛮随运粮的船去了会稽。郎君酒醒后问了一句，听说是女君的意思，便没再说话。' }; } },
      { tag: '宽', t: '听凭宋氏处置：“是西院的人，你自己管教。”', hint: '宋氏怨↓ 威望↓ 阿蛮怨↑',
        fx: function () { const a = P(S, 'man'); adj(P(S, 'song'), 'yuan', -12); m('wei', -6); adj(a, 'yuan', 25); return { ok: true, t: '宋氏谢了你，转身便将阿蛮锁进柴房。府中人看在眼里：后院的事，女君说了不算。' }; } }
    ]
  },
  zhongkui: {
    place: '库房', L: 'me', R: 'jia',
    lines: [
      ['bi', '女君，年中盘库，少了绢四十匹、钱八十缗。账上写的是“女君支取”。'],
      ['jia', '新妇，' + LORD.charAt(0) + '家的中馈交到你手上' + (S.year > 3 ? cn(Math.min(S.year - 2, 99)) + '年' : '才多少时日') + '，怎么出了这等事？'],
      ['song', '太夫人息怒。女君事忙，一时疏忽也是有的。若女君分身乏术，妾愿替女君分忧。'],
      ['me', '（账是做出来的，栽到了你头上。宋氏要的，是库房钥匙。）']
    ],
    choices: [
      { tag: '严', t: '当众核账，指证宋氏。', hint: '需线索≥1；成则宋氏禁足，失则威望大跌',
        fx: function () {
          if ((S.flags.clue || 0) < 1) { m('wei', -10); m('jia', -6); return { ok: false, t: '你拿不出凭据，宋氏反哭诉女君“血口喷人”。阿家冷冷道：“没有证据，休要攀扯。”你在众婢面前，失了颜面。' }; }
          const s = P(S, 'song'); adj(s, 'chong', -14); adj(s, 'yuan', 15); S.flags.songBan = true; m('wei', 12); m('jia', 4);
          return { ok: true, t: '你命人带上西院出入账与守门仆的口供，一笔一笔对给阿家看：绢帛皆从西院角门送出，落到宋氏兄长手里。阿家脸色铁青，令宋氏禁足三月，月例减半。' };
        } },
      { tag: '宽', t: '自掏私库补足，不再声张。', hint: '私库-120 贤名↑ 威望略降',
        fx: function () { m('zi', -120); m('xian', 6); m('wei', -2); m('jia', 3); return { ok: true, t: '你将自己的陪嫁钱拨入公库，只说“是儿妇疏忽”。阿家叹了口气：“到底是' + CLAN_MIN[S.natal][1] + '出来的女儿，识大体。”宋氏的算盘，暂时落空了。' }; } },
      { tag: '谋', t: '禀请阿家亲自裁断，暂交出钥匙以示清白。', hint: '阿家↑ 威望↓ 钥匙暂失',
        fx: function () { m('jia', 6); m('wei', -12); S.flags.lostKey = true; adj(P(S, 'song'), 'chong', 3); return { ok: true, t: '你双手奉上钥匙：“请阿家查个明白。”阿家接过，却转手交给了宋氏暂管。威望过四十，方可再请回。' }; } }
    ]
  },
  ying_knot: {
    place: '东厢', L: 'me', R: 'ying',
    lines: [
      ['sys', '夜深，东厢灯未熄。你听说阿蕖又在写家书，便亲自过去。'],
      ['ying', '阿姊。我随你嫁来' + (S.year > 3 ? cn(Math.min(S.year - 2, 99)) + '年' : '这些时日') + '，同是' + CLAN_MIN[S.natal][1] + CLAN_MIN[S.natal][0] + '氏的女儿，你是女君，我却连侍妾都不如。郎君来东厢，屈指可数。'],
      ['ying', '本家送我来，是要我帮阿姊。可我什么也帮不上——阿姊，你到底要我做什么？'],
      ['me', '（媵从女君，本为广继嗣、固本家之势。她若离心，本家在这府里便只剩你一人。）']
    ],
    choices: [
      { tag: '宽', t: '许她当夕，并让她' + (GIRL1 ? '协理教养' + GIRL1.name : '协理正寝家事') + '。', hint: '阿蕖宠↑ 怨↓↓ 结为同盟',
        fx: function () { const y = P(S, 'ying'); adj(y, 'chong', 14); adj(y, 'yuan', -25); S.flags.yingAlly = true; m('chong', -3); adj(GIRL1, 'shu', 4); return { ok: true, t: '你握住她的手：“你我姊妹，原该同进同退。”此后，东厢的灯不再整夜亮着。阿蕖每日午后来正寝，' + (GIRL1 ? '教' + GIRL1.name + '临帖。' : '与你同核账目、点检婢仆名籍。') }; } },
      { tag: '严', t: '以宗法训诫：“媵从女君，安分便是帮我。”', hint: '威望↑ 阿蕖怨↑↑',
        fx: function () { const y = P(S, 'ying'); m('wei', 4); adj(y, 'yuan', 18); return { ok: true, t: '阿蕖不再说话，只低头称“是”。她送你到门口，回身时，你听见了极轻的一声冷笑。' }; } },
      { tag: '谋', t: '请本家另为她议婚，体面出府。', hint: '阿蕖离府 贤名↓ 阿家略喜',
        fx: function () { const y = P(S, 'ying'); y.status = 'gone'; m('xian', -3); m('jia', 3); return { ok: true, t: '本家很快回信，为阿蕖议了一门次等士族。临行前，她朝正寝拜了三拜，没有回头。〔考：媵出府改适，东晋未见定制，此为游戏设定〕' }; } }
    ]
  },
  chen_xing: {
    place: '正寝 · 晨省', L: 'me', R: 'tao',
    lines: [
      ['sys', '辰初，妾媵晨省于正寝阶下。宋氏到得最早，桃叶却迟了一刻。'],
      ['song', '桃叶妹妹昨夜伺候郎君辛苦，起迟些也是常情。只是这晨省的规矩，到底是女君定的。'],
      ['tao', '妾……妾知罪。'],
      ['me', '（罚，是立威；不罚，是示宽。可宋氏这句话，罚与不罚，都替她出了气。）']
    ],
    choices: [
      { tag: '严', t: '罚桃叶抄《女诫》十遍。', hint: '威望↑ 桃叶怨↑',
        fx: function () { m('wei', 4); adj(P(S, 'tao'), 'yuan', 8); return { ok: true, t: '桃叶领了罚，回去时眼眶通红。宋氏嘴角压着笑。' }; } },
      { tag: '谋', t: '反责宋氏：“妾媵之间，何时轮到你替我议规矩？”', hint: '威望↑ 宋氏怨↑',
        fx: function () { m('wei', 4); adj(P(S, 'song'), 'yuan', 8); adj(P(S, 'tao'), 'yuan', -4); return { ok: true, t: '宋氏一愣，连忙跪下请罪。桃叶偷偷抬眼看了你一下。' }; } },
      { tag: '宽', t: '两不追究，赐座看茶。', hint: '贤名↑ 威望↓',
        fx: function () { m('xian', 2); m('wei', -3); return { ok: true, t: '你只说了句“天寒，都坐吧”。一团和气，各自心里有数。' }; } }
    ]
  },
  /* ===== 线路事件：开局与中段，处置成败取决于开局所配属性 ===== */
  r_didi_open: {
    place: '北堂 · 家庙告祖', L: 'me', R: 'jia',
    lines: [
      ['sys', '入府第三日，' + JIA + '太夫人率族中长辈于家庙告祖。新妇须当众奉祭，一举一动皆在众目之下。'],
      ['jia', '听闻新妇是' + CLAN_MIN[S.natal][1] + CLAN_MIN[S.natal][0] + '氏嫡长女，礼数想必周全。今日便由你奉笾豆。'],
      ['x1', '（' + XN + '在你身后低声道：女君，族中几位叔母都等着挑错呢。）'],
      ['me', '（嫡女的名分，今日要在' + LORD.charAt(0) + '家祖宗面前重新验一回。）']
    ],
    choices: [
      { tag: '严', t: '依本家古礼，一丝不苟奉祭。', hint: '需贤名≥52；成则威望↑阿家↑，失则阿家↓',
        fx: function () { if (!rollOk(S.me.xian, 52)) { m('jia', -5); m('wei', -2); return { ok: false, t: '你依本家礼数行祭，却与' + LORD.charAt(0) + '家仪注有两处出入。一位叔母当众指了出来，阿家脸色一沉。' }; } m('wei', 5); m('jia', 6); return { ok: true, t: '你进退俯仰，分毫不差。礼毕，族中长辈相顾颔首：“果然是' + CLAN_MIN[S.natal][0] + '家教出来的女儿。”' }; } },
      { tag: '谋', t: '事先请' + XN + '向北堂老仆打听夫家仪注。', hint: '需人际≥50；成则阿家↑↑',
        fx: function () { if (!rollOk(ren(), 50)) { m('jia', -2); return { ok: false, t: '北堂老仆对新来的陪房爱答不理，什么也没打听到。你只得硬着头皮上场，勉强无错。' }; } m('jia', 8); m('xian', 2); return { ok: true, t: XN + '与北堂老仆攀上了同乡，问得清清楚楚。你奉祭时特意依' + LORD.charAt(0) + '家旧仪，阿家看在眼里，暗暗点头。' }; } },
      { tag: '宽', t: '请阿家示下，一切依阿家安排。', hint: '阿家↑ 威望↓',
        fx: function () { m('jia', 5); m('wei', -4); return { ok: true, t: '你恭恭敬敬请阿家示下。阿家满意，族中却有人笑：“嫡长女也不过如此。”' }; } }
    ]
  },
  r_didi_mid: {
    place: '东厢', L: 'me', R: 'ying',
    lines: [
      ['ying', '阿姊，本家来信，说叔母问我在府中可还安好……我只是一个媵，有什么好不好的。'],
      ['sys', '阿蕖把信递给你，信末一行小字：“若得郎君青眼，或可求为良妾，免得一世屈居人下。”'],
      ['me', '（替她求位，是姊妹之情，却也是给自己添一个对手；不求，她心结只会越来越深。）']
    ],
    choices: [
      { tag: '宽', t: '许她：“待你有所出，我亲自向郎君请命。”', hint: '阿蕖怨↓↓ 贤名↑ 宠↓',
        fx: function () { adj(P(S, 'ying'), 'yuan', -18); adj(P(S, 'ying'), 'chong', 6); m('xian', 4); m('chong', -3); return { ok: true, t: '阿蕖扑在你怀里哭了一场。当夜她便去书斋送了一盏羹汤。' }; } },
      { tag: '严', t: '正色道：“嫡庶有分，媵妾有序，此信不必再提。”', hint: '需威望≥55；成则威望↑，阿蕖怨↑',
        fx: function () { if (!rollOk(S.me.wei, 55)) { adj(P(S, 'ying'), 'yuan', 15); m('wei', -2); return { ok: false, t: '你话说得重，底气却不足。阿蕖冷笑：“阿姊在这府里，也未必说得上话。”' }; } adj(P(S, 'ying'), 'yuan', 10); m('wei', 5); return { ok: true, t: '阿蕖垂首应是，不敢再言。只是那封信，她没有还给你。' }; } },
      { tag: '谋', t: '回信本家叔母，请叔母为阿蕖另议良缘、接回本家。', hint: '需人际≥55；成则阿蕖离府，本家往来↑',
        fx: function () { if (!rollOk(ren(), 55)) { adj(P(S, 'ying'), 'yuan', 12); return { ok: false, t: '叔母回信婉拒：“媵既随嫁，岂有接回之理。”信却不知怎的落到了阿蕖手里。' }; } P(S, 'ying').status = 'gone'; if (S.clans[S.natal]) S.clans[S.natal].rel = clamp(S.clans[S.natal].rel + 8); m('xian', 3); return { ok: true, t: '叔母为阿蕖说定了一门寒素士族的亲事。阿蕖临行前向你拜了三拜：“阿姊，我终于是正妻了。”' }; } }
    ]
  },
  r_wu_open: {
    place: '北堂 · 女眷茶会', L: 'me', R: 'jia',
    lines: [
      ['sys', JIA + '太夫人邀诸家女眷品茶。你刚开口应答，便有人以袖掩口而笑。'],
      ['sys', '一位侨姓夫人道：“新妇这吴侬软语，倒像在听采菱曲。”满座轻笑。'],
      ['jia', '（阿家垂目拨茶，不置一词。）'],
      ['me', '（侨吴之隔，便在这一声笑里。）']
    ],
    choices: [
      { tag: '谋', t: '命' + XN + '取本家新绢，分赠在座诸位。', hint: '需私库≥300；私库-120，诸家往来↑ 阿家↑',
        fx: function () { if (S.me.zi < 300) { m('wei', -3); return { ok: false, t: '你吩咐取绢，' + XN + '附耳道库中所剩无几。只得改口，反添了一层尴尬。' }; } m('zi', -120); allClan(5); m('jia', 4); return { ok: true, t: '吴郡新绢光可鉴人，诸家夫人爱不释手。笑声变成了道谢声，阿家也难得露出笑意。' }; } },
      { tag: '严', t: '改用洛下书生咏，诵一段《诗》以答。', hint: '需贤名≥50；成则贤名↑↑ 威望↑',
        fx: function () { if (!rollOk(S.me.xian, 50)) { m('xian', -3); m('jia', -3); return { ok: false, t: '你强学洛音，几处读得生硬，笑声反而更响了。' }; } m('xian', 6); m('wei', 3); return { ok: true, t: '你一开口，竟是纯正的洛下书生咏。满座寂然，那位夫人讪讪住了口。' }; } },
      { tag: '宽', t: '含笑不语，只为诸位添茶。', hint: '阿家↑ 威望↓',
        fx: function () { m('jia', 3); m('wei', -4); return { ok: true, t: '你只是添茶。阿家说了句“新妇温顺”，那笑声却在乌衣巷里传了好几日。' }; } }
    ]
  },
  r_wu_mid: {
    place: '库房', L: 'me', R: 'x1',
    lines: [
      ['x1', '女君，' + LORD.charAt(0) + '家一位族叔遣人来，说要借三百缗修祖坟，指名要从女君的陪嫁里出。'],
      ['sys', '借是名，不还是实。可若不借，“吴人吝啬”的话转眼便会传遍族中。'],
      ['me', '（钱是本家给的底气，也是夫家盯着的肥肉。）']
    ],
    choices: [
      { tag: '宽', t: '如数借出，不立字据。', hint: '需私库≥300；私库-300 阿家↑↑ 贤名↑',
        fx: function () { if (S.me.zi < 300) { m('jia', -4); return { ok: false, t: '你的私库已拿不出三百缗。族叔的人冷着脸回去了。' }; } m('zi', -300); m('jia', 8); m('xian', 4); return { ok: true, t: '三百缗送去，族叔亲自登门道谢。阿家当着众人说：“新妇识大体。”' }; } },
      { tag: '谋', t: '借一百缗，另以庄园工匠代为修坟。', hint: '需人际≥48；私库-100 诸方皆有面子',
        fx: function () { m('zi', -100); if (!rollOk(ren(), 48)) { m('jia', -2); return { ok: false, t: '族叔嫌工匠是吴人，不合侨门规制，只收了钱，话里话外仍有怨意。' }; } m('jia', 5); allClan(2); m('wei', 2); return { ok: true, t: '庄园工匠手艺精熟，祖坟修得整整齐齐。族叔逢人便夸“吴家女会办事”。' }; } },
      { tag: '严', t: '婉拒：“妾之陪嫁，须问过郎君。”', hint: '私库不动 威望↑ 阿家↓',
        fx: function () { m('wei', 3); m('jia', -6); return { ok: true, t: '族叔碰了个软钉子。阿家听说后淡淡道：“吴人到底是吴人。”' }; } }
    ]
  },
  r_ci_open: {
    place: '正寝 · 女眷小宴', L: 'me', R: 'song',
    lines: [
      ['sys', '你初设小宴答谢诸家女眷。席间宋氏奉酒，似是无心道：“听闻女君在荆州时能挽两石弓，妾等今日也想开开眼界。”'],
      ['sys', '一位夫人掩口：“兵家女儿，原是这般养的。”'],
      ['me', '（她们要看的不是弓，是“兵家女”三个字。）']
    ],
    choices: [
      { tag: '严', t: '正色道：“宴有宴礼，妾室不得妄议主母。”当场命宋氏退下。', hint: '需威望≥55；成则威望↑↑ 宋氏怨↑',
        fx: function () { if (!rollOk(S.me.wei, 55)) { m('wei', -4); adj(P(S, 'song'), 'yuan', 4); return { ok: false, t: '宋氏退下前低声说了句“女君好大的军威”，满座窃笑，你反落了下风。' }; } m('wei', 7); adj(P(S, 'song'), 'yuan', 10); return { ok: true, t: '宋氏面红耳赤地退下。诸夫人收了笑，再无人提弓箭二字。' }; } },
      { tag: '谋', t: '笑引《诗》“赳赳武夫，公侯干城”，借题自嘲。', hint: '需贤名≥45；成则贤名↑ 诸家往来↑',
        fx: function () { if (!rollOk(S.me.xian, 45)) { m('xian', -2); return { ok: false, t: '你想引经，一时记岔了句子。夫人们相视一笑，更坐实了“兵家女不读书”。' }; } m('xian', 6); allClan(3); return { ok: true, t: '一句“公侯干城”，把讥讽化成了雅谑。席间转而称你“有林下风气”。' }; } },
      { tag: '宽', t: '真去取了弓来，一箭射落檐下铃铛。', hint: '宠↑ 贤名↓ 阿家↓',
        fx: function () { m('chong', 6); m('xian', -4); m('jia', -4); return { ok: true, t: '铃铛应声而落，满座惊呼。郎君听说后大笑，北堂却传来一句：“成何体统。”' }; } }
    ]
  },
  r_ci_mid: {
    place: '书斋', L: 'me', R: 'lord',
    lines: [
      ['sys', '本家兄长自北府来书：荆州军中缺饷，求' + LORD + '在尚书省疏通一二。'],
      ['lord', '你兄长的事，我不好不帮，也不好全帮。朝中都盯着桓家。你怎么看？'],
      ['me', '（本家与夫家，今日要你站一边。）']
    ],
    choices: [
      { tag: '谋', t: '劝郎君只递一封私信，不经公文。', hint: '需人际≥48；成则宠↑ 本家往来↑',
        fx: function () { if (!rollOk(ren(), 48)) { m('chong', -3); return { ok: false, t: '私信被人截了去，朝中有人参郎君“交通边将”。郎君好几日不来正寝。' }; } m('chong', 5); if (S.clans[S.natal]) S.clans[S.natal].rel = clamp(S.clans[S.natal].rel + 8); return { ok: true, t: '私信递到，军饷有了着落，又不着痕迹。兄长回信，只说“妹夫高义”。' }; } },
      { tag: '严', t: '“郎君为官，当避嫌。此事不必管。”', hint: '贤名↑ 阿家↑ 本家往来↓',
        fx: function () { m('xian', 5); m('jia', 4); if (S.clans[S.natal]) S.clans[S.natal].rel = clamp(S.clans[S.natal].rel - 10); return { ok: true, t: '郎君松了口气。阿家听说后，难得夸你“明大义”。兄长那边，却许久没有来信。' }; } },
      { tag: '宽', t: '自掏私库二百缗，替兄长垫上。', hint: '需私库≥200；私库-200 宠↑ 威望↑',
        fx: function () { if (S.me.zi < 200) { m('wei', -2); return { ok: false, t: '你翻遍私库，凑不足二百缗。只得作罢。' }; } m('zi', -200); m('chong', 3); m('wei', 3); return { ok: true, t: '你把钱交给北府来人。郎君感念你不让他为难，当晚留在了正寝。' }; } }
    ]
  },
  r_shu_open: {
    place: '正寝 · 晨省', L: 'me', R: 'song',
    lines: [
      ['song', '女君莫怪妾多嘴——听闻女君生母也是婢妾出身？那女君该最懂妾等的难处了。'],
      ['sys', '阶下诸人低头不语，有人嘴角却在动。'],
      ['me', '（这一问，问的是你配不配坐在这里。）']
    ],
    choices: [
      { tag: '谋', t: '当晚把这话说与郎君听。', hint: '需宠爱≥50；成则宋氏宠↓ 宠↑',
        fx: function () { if (!rollOk(S.me.chong, 50)) { m('wei', -4); return { ok: false, t: '郎君听罢只道：“她向来口快，你别放在心上。”第二日宋氏比往常更得意。' }; } adj(P(S, 'song'), 'chong', -10); adj(P(S, 'song'), 'yuan', 8); m('chong', 4); m('wei', 3); return { ok: true, t: '郎君沉了脸，第二日亲至西院训斥宋氏：“女君是我' + LORD.charAt(0) + '家正妻，岂容你妄议出身。”' }; } },
      { tag: '宽', t: '温声道：“正因如此，我不会让你们受我当年的委屈。”', hint: '需人际≥55；成则诸妾怨↓↓ 贤名↑',
        fx: function () { if (!rollOk(ren(), 55)) { m('wei', -3); return { ok: false, t: '这话说得真诚，听在旁人耳里却成了示弱。“婢生女”三个字，从此在府里悄悄传开。' }; } allConc('yuan', -10); m('xian', 4); return { ok: true, t: '阶下静了片刻。桃叶先红了眼眶，连宋氏也不好再说什么。' }; } },
      { tag: '严', t: '命宋氏跪下：“出身由天，名分由礼。”', hint: '需威望≥40；成则威望↑ 宋氏怨↑',
        fx: function () { if (!rollOk(S.me.wei, 40)) { adj(P(S, 'song'), 'yuan', 6); m('wei', -5); return { ok: false, t: '宋氏不跪，只福了一福：“妾失言。”你压不住她，众人都看在眼里。' }; } m('wei', 6); adj(P(S, 'song'), 'yuan', 12); return { ok: true, t: '宋氏咬着唇跪了下去。你说的是礼，她恨的却是你。' }; } }
    ]
  },
  r_shu_mid: {
    place: '正寝', L: 'me', R: 'x1',
    lines: [
      ['x1', '女君……本家来人，说姨娘病重，嫡母不肯请医，只说“婢妾命贱”。'],
      ['sys', XN + '跪在地上，泪流满面。'],
      ['me', '（那是你的生母。可你如今是' + LORD.charAt(0) + '家的女君，回去探婢妾，是要被人笑的。）']
    ],
    choices: [
      { tag: '宽', t: '拿私库一百五十缗，遣' + XN + '送医送药。', hint: '需私库≥150；私库-150 贤名↑ 人际↑',
        fx: function () { if (S.me.zi < 150) { m('xian', -2); return { ok: false, t: '你翻遍匣子只凑出几十缗。' + XN + '捧着钱去了，回来时什么也没说。' }; } m('zi', -150); m('xian', 4); S.me.ren = clamp(ren() + 4); return { ok: true, t: '医药送到，姨娘转危为安。她托' + XN + '带回一双亲手纳的鞋。' }; } },
      { tag: '谋', t: '求郎君出面，请本家嫡母“看在' + LORD.charAt(0) + '家面上”。', hint: '需宠爱≥55；成则宠↑ 本家往来↑',
        fx: function () { if (!rollOk(S.me.chong, 55)) { m('chong', -3); return { ok: false, t: '郎君推说公务繁忙，这事便搁下了。' }; } m('chong', 3); if (S.clans[S.natal]) S.clans[S.natal].rel = clamp(S.clans[S.natal].rel + 6); return { ok: true, t: '郎君一封书信，嫡母当日便请了良医。本家从此再不敢轻慢你的生母。' }; } },
      { tag: '严', t: '忍痛不问：“出嫁从夫，本家之事，非我所能过问。”', hint: '阿家↑ 威望↑ 人际↓',
        fx: function () { m('jia', 5); m('wei', 3); S.me.ren = clamp(ren() - 6); return { ok: true, t: '阿家听说后道：“新妇知礼。”那一夜，你房里的灯一直没熄。' }; } }
    ]
  },
  jia_wen: {
    place: '北堂 · 垂问', L: 'me', R: 'jia',
    lines: [
      ['sys', '午后，' + JIA + '太夫人遣人请你过北堂说话。'],
      ['jia', '新妇近来理家如何？府中上下，可还服帖？'],
      ['me', '（阿家问的是家事，看的是人。）']
    ],
    choices: [
      { tag: '严', t: '据实禀报近来整顿之事。', hint: '威望≥50时阿家↑，否则阿家↓',
        fx: function () { if (rollOk(S.me.wei, 50)) { m('jia', 4); m('wei', 1); return { ok: true, t: '阿家听你条分缕析，点头道：“中馈交给你，我是放心的。”' }; } m('jia', -2); return { ok: false, t: '你说得头头是道，阿家却问了一句：“那为何库房的人还在背后议论你？”' }; } },
      { tag: '宽', t: '只说诸人皆好，又陪阿家诵经。', hint: '阿家↑ 贤名↑',
        fx: function () { m('jia', 3); m('xian', 1); return { ok: true, t: '你陪阿家诵完一卷经，阿家留你用了晚膳。' }; } },
      { tag: '谋', t: '借机请阿家示下后宅诸人的旧事。', hint: '人际≥50时得线索，否则阿家↓',
        fx: function () { if (rollOk(ren(), 50)) { S.flags.clue = (S.flags.clue || 0) + 1; m('jia', 1); return { ok: true, t: '阿家难得多说了几句，你从中听出西院旧日的几桩事。（线索+1）' }; } m('jia', -3); return { ok: false, t: '阿家看了你一眼：“新妇倒是打听得勤。”' }; } }
    ]
  },
  na_qie: {
    place: '书斋 · 灯下', L: 'me', R: 'lord',
    lines: [
      ['lord', '（搁下麈尾，似不经意）前日在' + (XORG.indexOf('歌伎') >= 0 ? '同僚宴上' : '城中') + '见一女子，名唤' + XIN + '，' + XORG + '。卿以为……府中可再添一人否？'],
      ['sys', '烛花爆了一声。他说的是商量，眼里却已有了主意。'],
      ['me', '（允，则后宅多一人分宠；拒，则伤他颜面。也许……另有一条路。）']
    ],
    choices: [
      { tag: '宽', t: '含笑应下，亲为操办纳礼。', hint: '新人入府·怨低；贤名↑ 宠↑；诸妾怨↑',
        fx: function () { newConc(XIN, XORG, { yuan: 8, knot: '感念女君成全，愿为女君所用' }); m('xian', 4); m('chong', 4); allConc('yuan', 4); return { ok: true, t: '你亲自择了吉日，备下纳礼。' + XIN + '入府那日，先来正寝叩首。郎君握了握你的手：“卿之量，非常人可及。”只是西院与水阁，灯熄得都晚了些。' }; } },
      { tag: '谋', t: '“外头的人不知根底，不如妾荐一个知根知底的。”', hint: '需人际≥50或威望≥55；成则改纳你的心腹，结为同盟',
        fx: function () { if (!rollOk(ren(), 50) && !rollOk(S.me.wei, 55)) { newConc(XIN, XORG, { yuan: 40, knot: '听闻女君曾想换下自己，心存芥蒂' }); m('chong', -3); return { ok: false, t: '郎君淡淡一笑：“卿的人，自然好。只是我已应了人家。”' + XIN + '还是进了府，入府头一日便听说了这桩事。' }; } const p = newConc('青梧', CLAN_MIN[S.natal][0] + '氏本家陪房之女', { yuan: 0, ye: 15, chong: 50, knot: '受女君之恩入府，一心向着正寝' }); S.flags['ally_' + p.id] = true; m('wei', 3); return { ok: true, t: '你荐了本家陪房之女青梧。她生得清秀，又懂规矩，郎君见了也满意。从此后宅里，多了一双替你看着的眼睛。' }; } },
      { tag: '严', t: '正色劝谏：“郎君正当清望之时，纳伎恐招物议。”', hint: '需宠≥60且阿家≥50；成则作罢 威望↑；败则宠↓↓',
        fx: function () { if (rollOk(S.me.chong, 60) && rollOk(S.me.jia, 50)) { m('wei', 3); m('xian', 2); return { ok: true, t: '郎君沉默良久，终于笑道：“卿说得是。”阿家听说后，赏了你一对玉钏。' }; } newConc(XIN, XORG, { yuan: 45, chong: 66, knot: '知女君曾阻其入府，怀恨在心' }); m('chong', -8); return { ok: false, t: '“我不过知会你一声。”郎君拂袖而起。三日后，' + XIN + '还是从侧门抬了进来，看你的眼神里带着刺。' }; } }
    ]
  },
  clan_yan: {
    place: '正寝 · 来使', L: 'me', R: 'guest',
    lines: [
      ['guest', '我家主母后日于别馆设宴，赏' + ['春兰', '新荷', '秋菊', '腊梅'][Math.floor((S.month - 1) / 3)] + '，特请' + LORD.charAt(0) + '家女君赏光。'],
      ['sys', CCN + '，与府上往来' + relName(relOf(CC)) + '（' + relOf(CC) + '）。席上诸家女眷皆在，一言一行都会传遍乌衣巷。'],
      ['me', '（去，便要备礼、费心；不去，便是失礼。）']
    ],
    choices: [
      { tag: '宽', t: '盛装赴宴，备厚礼。', hint: '私库-60；该家往来+10 诸家+2 贤名↑',
        fx: function () { if (S.me.zi < 60) { rel(CC, 3); m('xian', -1); return { ok: false, t: '私库拮据，礼备得寒酸。席上有人掩口而笑。' }; } m('zi', -60); rel(CC, 10); allClan(2); m('xian', 2); return { ok: true, t: '你携一对越窑青瓷赴宴，席间联句又得了头彩。主母亲送你到二门：“改日定要再来。”' }; } },
      { tag: '谋', t: '赴宴，席间替郎君结交该家子弟。', hint: '需人际≥45；成则往来+6 宠+3 威望+2',
        fx: function () { if (!rollOk(ren(), 45)) { rel(CC, 2); return { ok: false, t: '你几番引话，主母只是含笑不接。宴罢，客客气气地散了。' }; } rel(CC, 6); m('chong', 3); m('wei', 2); return { ok: true, t: '席间你引主母说起她家子弟的仕途，不着痕迹地提了郎君。半月后，' + CCN + '的郎君登门拜访，郎君对你另眼相看。' }; } },
      { tag: '严', t: '以家事繁忙为由，遣人送礼代贺。', hint: '私库-20；往来-4',
        fx: function () { m('zi', -20); rel(CC, -4); return { ok: true, t: '礼送到了，人没到。' + CCN + '主母收了礼，回了一句：“' + LORD.charAt(0) + '家女君真是忙人。”' }; } }
    ]
  },
  clan_xi: {
    place: '议事厅 · 来使', L: 'me', R: 'guest',
    lines: [
      ['sys', CCN + '与府上往来已降至' + relOf(CC) + '。今日来使，面色不善。'],
      ['guest', '我家郎君说了：' + LORD.charAt(0) + '家近来门庭高了，连旧日情分也忘了。前月田界之事，' + LORD.charAt(0) + '家庄头打伤了我家佃户——这笔账，怎么算？'],
      ['me', '（再这样下去，便是世仇。）']
    ],
    choices: [
      { tag: '宽', t: '赔银致歉，亲书一封谢罪帖。', hint: '私库-100；往来+15 威望-2',
        fx: function () { if (S.me.zi < 100) { rel(CC, 4); return { ok: false, t: '你拿不出足够的银钱，只写了一封帖子。来使收下，脸色稍霁。' }; } m('zi', -100); rel(CC, 15); m('wei', -2); return { ok: true, t: '帖子写得恳切，银钱也给得体面。来使走时，已改口称“女君”了。' }; } },
      { tag: '谋', t: '请本家出面调停。', hint: '需本家往来≥60；成则往来+12 本家-4',
        fx: function () { if (!rollOk(relOf(S.natal), 60)) { rel(CC, -3); return { ok: false, t: '本家回信推托，说不便插手。来使冷笑一声去了。' }; } rel(CC, 12); rel(S.natal, -4); return { ok: true, t: CLAN_MIN[S.natal][0] + '家叔父出面摆了一席酒，两家郎君对饮三杯，旧怨暂且揭过。' }; } },
      { tag: '严', t: '“庄头之事自有国法，我' + LORD.charAt(0) + '家不受要挟。”', hint: '威望↑ 往来-10；该家或将记恨',
        fx: function () { m('wei', 4); rel(CC, -10); return { ok: true, t: '来使拂袖而去。府中仆婢都说女君硬气；只是从此乌衣巷口，' + CCN + '的车马再不肯与' + LORD.charAt(0) + '家同道。' }; } }
    ]
  },
  lord_zui: {
    place: '郎君寝院 · 夜', L: 'me', R: 'lord',
    lines: [
      ['sys', '二更，侍童慌慌张张来报：郎君在' + ['会稽王府', '名士雅集', '同僚宴上'][Math.floor(Math.random() * 3)] + '大醉而归，' + (Math.random() < 0.5 ? '清谈时被人驳得哑口无言。' : '听说铨选之事被人抢了先。')],
      ['lord', '（倚在榻上，衣襟散乱）……卿来做什么。来看我笑话？'],
      ['me', '（他此刻最狼狈，也最真。）']
    ],
    choices: [
      { tag: '宽', t: '亲手煮醒酒汤，陪他坐到天明。', hint: '宠+6',
        fx: function () { m('chong', 6); return { ok: true, t: '你什么也没问，只替他拭了脸。天快亮时，他忽然说：“满座宾客，只有卿不笑我。”' }; } },
      { tag: '谋', t: '替他分析朝中局势，出个主意。', hint: '需贤名≥55；成则宠+4 威望+3',
        fx: function () { if (!rollOk(S.me.xian, 55)) { m('chong', -2); return { ok: false, t: '你话才说了一半，他便不耐烦地翻过身去：“妇人懂什么。”' }; } m('chong', 4); m('wei', 3); return { ok: true, t: '你一句“以退为进”，他怔了半晌，忽然抚掌大笑。三日后朝中果然转了风向。' }; } },
      { tag: '严', t: '劝诫：“郎君身系家声，岂可如此。”', hint: '阿家↑ 贤名↑ 宠-4',
        fx: function () { m('jia', 3); m('xian', 2); m('chong', -4); return { ok: true, t: '他睁眼看了你一会儿，挥手让你出去。第二日阿家听说了，夸你“有古人之风”。' }; } }
    ]
  },
  zhai_an: (function () {
    const vMe = CTX.victim === 'me', V = vMe ? null : P(S, CTX.victim), U = P(S, CTX.suspect);
    const vn = vMe ? '女君' : (V ? V.call : '妾室'), un = U ? U.call : '某人', foiled = !!CTX.foiled;
    const guard = function (id, n) { if (!S.flags.guard) S.flags.guard = {}; S.flags.guard[id] = S.turn + n; };
    return {
      place: (vMe ? '寝阁' : '正寝') + ' · 夜审', L: 'me', R: 'bi',
      lines: foiled ? [
        ['bi', '女君，今夜送去' + (vMe ? '寝阁' : vn + '处') + '的安胎药，守着的人闻出了红花的味道！'],
        ['sys', '药碗已经封存。送药的小婢跪在阶下抖成一团，只说是厨下交给她的。'],
        ['bi', '奴婢私下打听过……前两日，' + un + '院里的人往厨下去过。'],
        ['me', '（证据只有半截。动她，还是不动？）']
      ] : [
        ['sys', (vMe ? '你' : vn) + '腹中一阵绞痛，见了红。医者赶到时，已经迟了。'],
        ['bi', '女君……药渣里查出了红花。厨下说，那碗药经过好几个人的手。'],
        ['bi', '有个小婢说，看见' + un + '院里的人在药炉边站过一会儿。'],
        ['me', vMe ? '（那是你的孩子。）' : '（' + vn + '在房里哭得撕心裂肺。阖府的人都在看你这个女君怎么处置。）']
      ],
      choices: [
        { tag: '严', t: '连夜拘审' + un + '院中仆婢，查个水落石出。', hint: '需威望≥55或线索≥2；成则' + un + '宠↓↓ 降位 威望↑；败则冤及无辜 威望↓ 贤名↓',
          fx: function () {
            if (!rollOk(S.me.wei, 55) && (S.flags.clue || 0) < 2) { m('wei', -3); m('xian', -4); if (U) adj(U, 'yuan', 8); return { ok: false, t: '审了一夜，只审出一个替罪的粗使婢女。' + un + '在门外冷笑，府里人都说女君屈打成招。' }; }
            if (U) { adj(U, 'chong', -12); adj(U, 'yuan', 15); U.ye = clamp(U.ye - 10); if (U.rank >= 2 && U.rank < 4) { U.rank--; chronAdd(S, un + '暗算有娠之人，事发，降为' + RANKS[U.rank] + '。', '家'); } }
            m('wei', 5); if (V) adj(V, 'yuan', -12); if (S.flags.clue) S.flags.clue = Math.max(0, S.flags.clue - 2);
            return { ok: true, t: '人证物证俱在。你当着阖府的面，把' + un + '院里的婢女发卖出府' + (U && U.rank < 4 ? '，' + un + '降了位份，禁足思过' : '') + '。从此再没人敢往' + (vMe ? '寝阁' : '有娠之人') + '的药里伸手。' };
          } },
        { tag: '谋', t: '不动声色，将来龙去脉禀明郎君，请他来断。', hint: '需宠≥55或人际≥55；成则郎君亲自处置 宠↑；败则郎君疑你善妒',
          fx: function () {
            if (!rollOk(S.me.chong, 55) && !rollOk(ren(), 55)) { m('chong', -6); return { ok: false, t: '郎君听罢，看了你许久：“后宅之事，卿莫要捕风捉影。”' + (vMe ? '' : '有人在他耳边说，女君自己也不愿' + vn + '生下孩子。') }; }
            if (U) { adj(U, 'chong', -18); adj(U, 'yuan', 10); }
            m('chong', 3); if (V) adj(V, 'yuan', -8);
            return { ok: true, t: '郎君当夜去了' + un + '院里，摔了一只茶盏。此后整整一季，他没再踏进那道门。' };
          } },
        { tag: '宽', t: '按下不表，只加派人手护着' + (vMe ? '自己' : vn) + '。', hint: '贤名↑；派人守护三月；' + un + '不知事泄',
          fx: function () {
            guard(CTX.victim, 9); m('xian', 2); S.flags.clue = (S.flags.clue || 0) + 1;
            if (V && !foiled) adj(V, 'yuan', 8);
            return { ok: true, t: '你把药碗收进匣子，什么也没说，只把' + (vMe ? '寝阁' : vn + '处') + '的人手全换成了自己的心腹。（线索+1，留待来日）' + (V && !foiled ? vn + '却在背后说，女君不肯替她做主。' : '') };
          } }
      ]
    };
  })(),
  qie_zheng: {
    place: '中庭 · 紫藤下', L: 'qa', R: 'qb',
    lines: [
      ['sys', '午后中庭一阵喧哗。' + (QA ? QA.call : '') + '与' + (QB ? QB.call : '') + '为郎君赏下的一匹蜀锦争执起来，婢女们拉都拉不住。'],
      ['qa', '郎君亲口说了给我的！你算什么，也敢来抢？'],
      ['qb', '郎君何曾说过？分明是你趁我不在，从库房里冒领了去！'],
      ['me', '（满院仆婢都在看，看你如何断。）']
    ],
    choices: [
      { tag: '严', t: '各罚月例，蜀锦收归库房。', hint: '威望+4；两人怨+6',
        fx: function () { m('wei', 4); adj(QA, 'yuan', 6); adj(QB, 'yuan', 6); return { ok: true, t: '“为一匹锦在中庭失仪，成何体统。”两人都不敢再言，只是走时，各自狠狠剜了对方一眼——也剜了你一眼。' }; } },
      { tag: '宽', t: '自掏私库再备一匹，一人一匹。', hint: '私库-40；两人怨-6 贤名+2',
        fx: function () { m('zi', -40); adj(QA, 'yuan', -6); adj(QB, 'yuan', -6); m('xian', 2); return { ok: true, t: '一人一匹，谁也不吃亏。两人谢了恩，你却知道，这一匹锦的账，她们迟早还要再算。' }; } },
      { tag: '谋', t: '偏袒其中较得宠的那位，叫另一位记住自己的位置。', hint: '宠者怨-8；另一位怨+12 宠-4；郎君悦',
        fx: function () { const w = (QA && QB && QA.chong >= QB.chong) ? QA : QB, l = w === QA ? QB : QA; adj(w, 'yuan', -8); adj(l, 'yuan', 12); adj(l, 'chong', -4); m('chong', 2); return { ok: true, t: '你把锦判给了' + (w ? w.call : '') + '。郎君听说，赞你“处置得宜”；' + (l ? l.call : '') + '却在房里摔了一只茶盏。' }; } }
    ]
  }
};

/* ===== 概率引擎判定的事件：事实（谁有娠、谁染病）已由 core.js rollRandEvent 写定，剧本只管应对 ===== */
EVENTS.qie_yun = {
  place: '正院 · 午后', L: 'me', R: 'qa',
  lines: [
    ['sys', '医者从' + (QA ? QA.call : '') + '院中出来，径直到正院回话：脉象滑利，已有娠一月。'],
    ['qa', '（跪下）妾不敢瞒女君。往后……还望女君垂怜。'],
    ['me', '（满府的眼睛都在看：这一胎，你护是不护。）']
  ],
  choices: [
    { tag: '宽', t: '赐下补品，许她安心养胎。', hint: '贤名+3 · 她怨-8 · 郎君宠+2',
      fx: function () { m('xian', 3); m('chong', 2); adj(QA, 'yuan', -8); return { ok: true, t: '你命库房送去阿胶燕窝，又拨了一个稳妥婆子。郎君听说，当夜来正院坐了许久。' }; } },
    { tag: '谋', t: '接到正院近旁，亲自照看饮食起居。', hint: '威望+2 · 十月内护其平安 · 她怨+6',
      fx: function () { m('wei', 2); adj(QA, 'yuan', 6); if (QA) { const g = S.flags.guard || (S.flags.guard = {}); g[QA.id] = S.turn + 30; } return { ok: true, t: '她搬进了正院东厢。吃穿用度一律过你的眼，旁人再难伸手——她自己，也再难伸手。' }; } },
    { tag: '严', t: '依例而行，不加恩，也不加罚。', hint: '威望+1 · 她怨+10 · 郎君宠-3',
      fx: function () { m('wei', 1); m('chong', -3); adj(QA, 'yuan', 10); return { ok: true, t: '月例照旧，规矩照旧。她谢了恩回去，院门关上，半日没有声响。郎君知道后，什么也没说。' }; } }
  ]
};
EVENTS.di_bing = {
  place: '寝阁 · 夜', L: 'me', R: 'kd',
  lines: [
    ['sys', '入夜，' + (KD ? KD.name : '孩子') + '忽然高热不退，乳母抱着来叩寝阁的门，孩子在怀里烧得直说胡话。'],
    ['kd', '（迷迷糊糊）阿母……冷……'],
    ['me', '（嫡子安危，是你的命，也是这一房的根。）']
  ],
  choices: [
    { tag: '财', t: '连夜重金延请太医署名医。', hint: '私库-80 · 病势大减 · 亲近+5',
      fx: function () { m('zi', -80); if (KD) { KD.hp = Math.min(100, (KD.hp || 50) + 30); KD.bond = clamp((KD.bond || 50) + 5); } return { ok: true, t: '名医天明前到府，三剂汤药下去，热便退了。你守在床边，直到孩子睁眼叫你。' }; } },
    { tag: '宽', t: '衣不解带，日夜亲守。', hint: '贤名+3 · 亲近+10 · 病势渐减',
      fx: function () { m('xian', 3); if (KD) { KD.hp = Math.min(100, (KD.hp || 50) + 15); KD.bond = clamp((KD.bond || 50) + 10); } return { ok: true, t: '七日七夜，你亲手喂药擦身。孩子好起来时瘦了一圈，却再离不得你。府中都说女君慈爱。' }; } },
    { tag: '谋', t: '请沙门诵经祈福，以安阿家之心。', hint: '私库-20 · 阿家+4 · 病势看天意',
      fx: function () { m('zi', -20); if (JIA_ON) m('jia', 4); const ok = Math.random() < 0.55; if (KD) KD.hp = Math.min(100, (KD.hp || 50) + (ok ? 15 : 3)); return { ok: ok, t: ok ? '经声三日不绝，孩子的热竟也渐渐退了。阿家逢人便说佛祖保佑。' : '经念了三日，阿家安心了，孩子却仍时好时坏，一冬都没大好。' }; } }
  ]
};
EVENTS.jia_bing = {
  place: '北堂 · 病榻前', L: 'me', R: 'jia',
  lines: [
    ['sys', '入秋以来' + JIA + '太夫人便咳个不停，这几日竟卧床不起。医者说年高气虚，须好生将养。'],
    ['jia', '（气息微弱）……人老了，不中用了。府里的事，你多担待。'],
    ['me', '（侍疾是孝，也是满族人都在看的一桩事。）']
  ],
  choices: [
    { tag: '宽', t: '亲侍汤药，晨昏不离。', hint: '贤名+6 阿家+10 · 无暇理事，威望-2',
      fx: function () { m('xian', 6); m('jia', 10); m('wei', -2); return { ok: true, t: '你在北堂打了地铺，一月间亲尝汤药。阿家病愈那日，当着族中女眷握着你的手说：“我这新妇，比亲女还亲。”' }; } },
    { tag: '严', t: '排定诸妾轮班侍疾，你总其成。', hint: '威望+3 阿家+3 · 诸妾怨+4',
      fx: function () { m('wei', 3); m('jia', 3); allConc('yuan', 4); return { ok: true, t: '一张轮值单贴在北堂廊下，谁当班、谁误了时辰，一目了然。阿家病中也赞你井井有条，诸妾却暗暗叫苦。' }; } },
    { tag: '财', t: '遍请名医，药材不惜重价。', hint: '私库-60 阿家+5',
      fx: function () { m('zi', -60); m('jia', 5); return { ok: true, t: '人参、鹿茸流水似地送进北堂。阿家渐渐好转，族人说起来，都道女君舍得。' }; } }
  ]
};
EVENTS.nu_dao = {
  place: '库房 · 清点', L: 'me', R: 'guan',
  lines: [
    ['sys', '月中清点库房，少了两匹吴绫、一对银盏。管家查了三日，查到一个洒扫的仆妇头上。'],
    ['guan', '（躬身）赃物从她床下搜出了一半，余下的说是送去了娘家。女君看如何发落？'],
    ['me', '（罚轻了，人人敢伸手；罚重了，人心也会寒。）']
  ],
  choices: [
    { tag: '严', t: '杖责发卖，以儆效尤。', hint: '威望+4 · 下人忠心-2',
      fx: function () { m('wei', 4); (S.staff || []).forEach(function (x) { x.zhong = clamp(x.zhong - 2); }); return { ok: true, t: '仆妇被当众杖了二十，发卖出府。此后库房的门，再没人敢多看一眼。' }; } },
    { tag: '宽', t: '追回赃物，罚俸留用。', hint: '贤名+2 威望-1 · 下人忠心+2',
      fx: function () { m('xian', 2); m('wei', -1); (S.staff || []).forEach(function (x) { x.zhong = clamp(x.zhong + 2); }); return { ok: true, t: '她磕头磕得额上见血。你只罚了半年月钱，下人们私下都说，女君是厚道人。' }; } },
    { tag: '谋', t: '顺藤摸瓜，查她背后可有人指使。', hint: '依威望判：成则追回更多财物（私库+30）威望+3；败则人心惶惶',
      fx: function () { const ok = Math.random() < 0.35 + S.me.wei / 200; if (ok) { m('zi', 30); m('wei', 3); } else m('wei', -2); return { ok: ok, t: ok ? '一审之下，竟牵出库房一个小管事——两人里应外合，偷了已有半年。追回的东西摆了半张案子。' : '查来查去，只查得满府人心惶惶，人人自危，到底没有下文。' }; } }
  ]
};
EVENTS.guan_tan = {
  place: '议事厅 · 对账', L: 'me', R: 'guan',
  lines: [
    ['sys', '你翻着田庄的进项册子，几处数目怎么也对不上：去岁丰年，交上来的粮反比歉年还少。'],
    ['guan', '（额上见汗）庄上……庄上今年虫害，小人一时疏忽，没来得及报给女君。'],
    ['me', '（他在府里多年，根深叶茂。动他，要想清楚。）']
  ],
  choices: [
    { tag: '严', t: '当场撤换，另择忠谨之人。', hint: '威望+3 · 新管家忠心60' + (JIA_ON ? ' · 阿家-3（他是老人）' : ''),
      fx: function () { m('wei', 3); if (JIA_ON) m('jia', -3); if (GUAN) { GUAN.name = ['郑寿', '何贵', '冯安', '陶福'][Math.floor(Math.random() * 4)]; GUAN.zhong = 60; GUAN.hao = 50; } return { ok: true, t: '你把册子往案上一放，当着众管事的面请他交出钥匙。新人上任第一天，账便清清楚楚地送到了正院。' }; } },
    { tag: '谋', t: '点到为止，令其限期补齐。', hint: '管家忠心+15 · 私库+20',
      fx: function () { if (GUAN) GUAN.zhong = clamp(GUAN.zhong + 15); m('zi', 20); return { ok: true, t: '“虫害之事，下月一并补报上来。”他听懂了。十日后，短的粮一石不少地进了仓，他此后对你也格外恭谨。' }; } },
    { tag: '宽', t: '佯作不知，暂且隐忍。', hint: '管家忠心-5 · 中饱照旧',
      fx: function () { if (GUAN) GUAN.zhong = clamp(GUAN.zhong - 5); return { ok: true, t: '你合上册子，只说辛苦。他退下时松了一口气——你知道，这口子开了，便难合上。' }; } }
  ]
};

const NATAL_N = CLAN_MIN[S.natal][1] + CLAN_MIN[S.natal][0] + '氏';
const GPN = CTX.gn || '一位从兄';
EVENTS.fen_jia = {
  place: '议事厅 · 族议', L: 'me', R: 'lord',
  lines: [
    ['sys', '几房族叔联名递来一纸文书：' + (JIA_ON ? '' : '太夫人既去，') + '各房人口日繁，请析产分居，各立门户。'],
    ['lord', '（揉着额角）都是骨肉，闹到这一步……卿看如何是好？'],
    ['me', '（分，则家势散；不分，则怨气积。田庄铺面，也都要重新算一遍。）']
  ],
  choices: [
    { tag: '严', t: '力主不分，以宗子之家统摄诸房。', hint: '依威望判：成则威望+6；败则威望-4、族中积怨',
      fx: function () { const ok = Math.random() < 0.3 + S.me.wei / 150; m('wei', ok ? 6 : -4); return { ok: ok, t: ok ? '你搬出祖训，又许诸房年节加赏。族叔们面面相觑，文书到底收了回去。' : '你话说得重了，几位族叔拂袖而去。分家暂且搁下，怨气却在族中传开了。' }; } },
    { tag: '谋', t: '答应分家，但据理多争一份田产。', hint: '田庄+1 · 贤名-3 · 夫家族人侧目',
      fx: function () { if (S.estate) S.estate.tian = (S.estate.tian || 0) + 1; m('xian', -3); chronAdd(S, '夫家析产，诸房分居。宗子一房多得田庄一处。', '家'); return { ok: true, t: '你捧出旧年账册，一笔一笔算给族人听。最后宗子一房多分了一处田庄，族婶们背后说你精明太过。' }; } },
    { tag: '宽', t: '礼让诸房，宗子一房只取其分。', hint: '贤名+5 · 公中负债减半 · 家产略薄',
      fx: function () { m('xian', 5); if (S.estate) { S.estate.debt = Math.floor((S.estate.debt || 0) / 2); if ((S.estate.pu || 0) > 0) S.estate.pu--; } chronAdd(S, '夫家析产，诸房分居。女君礼让，族中称贤。', '家'); return { ok: true, t: '你让出一间铺面，诸房各自分担公中旧债。分家那日，族中长辈都夸宗子娶了个贤妇。' }; } }
  ]
};
EVENTS.qin_zui = {
  place: '正院 · 急信', L: 'me', R: 'sys',
  lines: [
    ['sys', '本家老仆连夜叩门：' + NATAL_N + (CTX.gn ? '的' + GPN : '一位从兄') + '在任上被劾，已下廷尉狱，家中女眷惶惶不可终日。'],
    ['sys', '这几日，郎君下朝回来便闭门不出。府里的人说话，也都压低了声音。'],
    ['me', '（救，可能牵连夫家；不救，便是寒了娘家的心。）']
  ],
  choices: [
    { tag: '财', t: '倾私库打点，托郎君同僚说情。', hint: '私库-150 · 本家往来+12 · 郎君宠-3',
      fx: function () { m('zi', -150); rel(S.natal, 12); m('chong', -3); return { ok: true, t: '钱流水般送了出去。从兄终于免死，左迁边郡。本家来信说永记此恩；郎君却好些天没来正院。' }; } },
    { tag: '严', t: '劝郎君上书避嫌，与此事撇清。', hint: '本家往来-15 · 威望+2 · 郎君宠+2',
      fx: function () { rel(S.natal, -15); m('wei', 2); m('chong', 2); return { ok: true, t: '郎君松了口气，夸你识大体。本家那边，此后年节只回了一封短信。' }; } },
    { tag: '宽', t: '不出面，暗中接济他家妻小。', hint: '私库-50 · 贤名+3 · 本家往来+5',
      fx: function () { m('zi', -50); m('xian', 3); rel(S.natal, 5); return { ok: true, t: '你遣陪嫁婢悄悄送去钱米冬衣。朝中的事你管不了，可那几个孩子，这个冬天没有挨冻。' }; } }
  ]
};

/* ===== 开场变体：同一桩宅事，每回的起因与说法不同 ===== */
EVENTS.jia_wen.alt = [
  [['sys', '阿家在北堂佛龛前数念珠，见你进来，并不抬眼。'], ['jia', '听说库房上月的账，比往年多出了些。新妇可知是何缘故？'], ['me', '（这是问账，也是问你。）']],
  [['sys', '雨后，阿家遣婢请你去北堂看新开的兰。'], ['jia', '兰是好兰，只是这院子里，杂草也多。新妇以为呢？'], ['me', '（她说的是兰，还是人？）']]
];
EVENTS.lord_zui.alt = [
  [['sys', '三更天，郎君寝院灯火未熄。侍童说郎君从雅集回来便一言不发，独自饮了一壶。'], ['lord', '（不看你）……卿说，人这一辈子，究竟图个什么？'], ['me', '（他心里有事。）']],
  [['sys', '郎君醉倒在书斋门槛上，手里还攥着一卷被人批驳的文章。'], ['lord', '（苦笑）满座高朋……竟无一人懂我。'], ['me', '（扶，还是不扶？说，还是不说？）']]
];
EVENTS.clan_yan.alt = [
  [['guest', CCN + '主母新得了一株' + ['魏紫', '姚黄', '素心兰', '绿萼梅'][Math.floor(Math.random() * 4)] + '，邀诸家女眷同赏。'], ['sys', '请帖上特意写了女君的名字。往来' + relName(relOf(CC)) + '。'], ['me', '（这一宴，赴得好是人情，赴不好是笑柄。）']],
  [['guest', '我家小郎君满月，主母请' + LORD.charAt(0) + '家女君务必赏光吃一杯汤饼。'], ['sys', '满月宴上，诸家都要看谁家礼厚、谁家人到。'], ['me', '（礼要厚到几分，人要去还是不去？）']]
];
EVENTS.qie_zheng.alt = [
  [['sys', (QA ? QA.call : '') + '房里的婢女与' + (QB ? QB.call : '') + '房里的婢女在井边厮打起来，起因是一桶热水。'], ['qa', '我屋里先要的水！'], ['qb', '女君定的规矩，按位次取用，你算老几？'], ['me', '（打的是婢女，争的是主子的脸面。）']],
  [['sys', '郎君赏下一支金步摇，只有一支。'], ['qa', '郎君昨夜在我房里亲口许的。'], ['qb', '（冷笑）郎君许的人多了，难道人人都有？'], ['me', '（郎君惹的事，倒要你来收场。）']]
];
EVENTS.na_qie.alt = [
  [['sys', '阿家把你叫到北堂，屏退左右。'], ['jia', '你入门也有些时日了。' + (S.kids.some(function (k) { return k.sex === '男' && k.father == null; }) ? '' : '膝下至今无子，') + '郎君看中了一个' + XORG + '，叫' + XIN + '。我看着也还本分。'], ['me', '（阿家开了口，便不是商量了。可应法，还能由你来定。）']],
  [['sys', '你从婢女口中得知：郎君近来常往城中一处别馆，那里有个叫' + XIN + '的女子，' + XORG + '。'], ['lord', '（见你神色，放下书卷）卿既已知道，我也不瞒卿。'], ['me', '（是成全，是另荐，还是拦？）']]
];
if (EVENTS.chen_xing) EVENTS.chen_xing.alt = [
  [['sys', '晨省时分，阶下少了一人。半个时辰后，桃叶才鬓发微乱地赶来。'], ['song', '（掩口）妹妹昨夜伺候郎君辛苦，起迟些也是有的。'], ['me', '（一句话，挑了两个人。）']]
];

/* ===== 对白引擎 ===== */
let evId = S.pending, ev = null, li = 0, phase = 'lines', after = null, chosen = null, snap = null;

function stand(id, side, active) {
  const c = CAST[id];
  const el = document.getElementById(side === 'L' ? 'standL' : 'standR');
  if (!c || id === 'sys') { el.innerHTML = ''; return; }
  el.className = 'absolute bottom-[150px] z-10 transition-all duration-300 ' + (side === 'L' ? 'left-[8%]' : 'right-[8%]') + (active ? ' opacity-100 scale-100' : ' opacity-55 scale-95 grayscale');
  el.innerHTML = '<div class="relative w-[190px] h-[330px] flex flex-col items-center">' +
    '<div class="w-[86px] h-[86px] rounded-full ' + c.c + ' ring-4 ring-paper-light/60 grid place-items-center font-kai text-[40px] text-paper-light">' + c.ch + '</div>' +
    '<div class="-mt-2 w-[170px] flex-1 rounded-t-[90px] ' + c.c + ' opacity-90 relative overflow-hidden"><div class="absolute inset-x-6 top-4 bottom-0 border-x border-paper-light/30"></div><div class="absolute left-1/2 top-0 -translate-x-1/2 w-[2px] h-full bg-paper-light/25"></div></div>' +
    '<div class="absolute bottom-3 px-3 py-1 bg-paper-light/90 text-ink rounded-[2px] text-[13px] font-kai">' + c.n + (c.t ? ' · ' + c.t : '') + '</div></div>';
}
/* 墨灵 AI 接口：读取启卷页保存的 localStorage['wuyi_ai_cfg_v1']，与日程舆图共用同一实现 */
let aiBusy = false, aiNote = '';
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
function showLine(sp, txt, isAI) {
  const c = CAST[sp] || CAST.sys;
  const nm = document.getElementById('spName');
  nm.textContent = sp === 'sys' ? '旁白' : c.n;
  nm.className = 'absolute -top-4 left-6 px-4 py-1 font-kai text-[18px] tracking-[0.15em] rounded-[2px] ' + (sp === 'me' ? 'bg-zhu text-paper-light' : (sp === 'sys' ? 'bg-ink-400 text-paper-light' : 'bg-ink text-paper-light'));
  document.getElementById('dlgText').textContent = txt;
  const tag = document.getElementById('aiTag');
  tag.classList.toggle('hidden', !isAI);
  tag.classList.toggle('flex', !!isAI);
  if (sp !== 'sys') {
    if (sp === ev.L) { stand(ev.L, 'L', true); stand(ev.R, 'R', false); }
    else { stand(ev.L, 'L', false); stand(sp, 'R', true); }
  }
}
/* ===== 墨灵 AI：每次重写场景、演绎结局；数值结算仍由本地掷骰决定，AI 只管叙事 =====
 * 未配置 AI 或 AI 超时出错时，一律退回本地剧本（剧本本身也有多套随机变体）。 */
function aiWorld() {
  const xs = function (x) { return '性' + x.n + '（' + x.d + '）'; };
  const a = ['女君' + ME + '：威望' + S.me.wei + ' 贤名' + S.me.xian + ' 郎君之宠' + S.me.chong + ' 阿家之意' + S.me.jia + (S.me.preg ? ' ' + pregText(S.me.preg) : '')];
  if (S.lord.alive !== false) a.push('郎君' + LORD + '：' + xs(lordTrait(S)) + '，平日' + (S.lord.hobby || '清谈'));
  if (S.jia.alive !== false) a.push('阿家' + JIA + '：' + xs(jiaTrait(S)));
  S.people.forEach(function (p) { if (p.status !== 'gone' && !p.extra) a.push(p.call + '（' + RANKS[p.rank] + '）：' + xs(concTrait(p)) + '，宠' + p.chong + ' 怨' + p.yuan + (p.preg ? ' ' + pregText(p.preg) : '') + '，心结：' + p.knot); });
  return a.join('\n');
}
/* 概率系统已判定的事实：AI 只能据此演绎，不得另起怀孕、升官、死亡、纳妾等未经判定之事 */
function aiFacts() {
  const r = CTX.roll;
  const f = '\n\n【硬性约束】只演绎本事件；不得新增怀孕、小产、升迁贬谪、疾病、死亡、纳妾、分家、获罪等未经系统判定的事实。';
  return r && r.id === evId ? f + '\n本事件为' + r.tier + '，经概率判定发生（' + r.p + '%）；诱因：' + (r.why.join('、') || '无特别诱因') + '。台词宜自然流露这些诱因。' : f;
}
const AI_SYS = '你是东晋高门宅斗叙事引擎「墨灵」。称谓须合东晋：郎君、阿家、女君、媵、良妾、侍妾、御婢、婢。人物性格是隐藏设定，只能通过言行神态流露，绝不可直接说出性格二字或性格名。文风古雅白话，每句不超过60字。';
function aiScene(done) {
  const speakers = ['sys', 'me', ev.L, ev.R].filter(function (x, i, a) { return x && a.indexOf(x) === i; });
  const names = speakers.map(function (k) { return k + '=' + (k === 'sys' ? '旁白' : (CAST[k] || {}).n); }).join('，');
  const base = ev.lines.map(function (l) { return l[0] + '：' + l[1]; }).join('\n');
  const box = document.getElementById('dlgText');
  if (box) box.textContent = '（墨灵铺陈此景……）';
  aiChat([
    { role: 'system', content: AI_SYS + '请按原剧情走向重新写一遍这场戏的开场，换一种说法与细节，让每次都不一样；必须保留关键事实与人物。只输出 JSON 数组，每项形如 {"who":"说话者代号","text":"台词"}，3到5项，最后一项由 me 以括号写出女君心中所想。可用说话者：' + names + '。' },
    { role: 'user', content: '府中现状：\n' + aiWorld() + '\n\n事件「' + metaOf(evId).name + '」（' + ev.place + '）原剧本：\n' + base + aiFacts() }
  ], { max: 500 }).then(function (out) {
    try {
      const m = out.match(/\[[\s\S]*\]/);
      const arr = JSON.parse(m ? m[0] : out).filter(function (x) { return x && speakers.indexOf(x.who) >= 0 && x.text; }).slice(0, 6);
      if (arr.length >= 2) { ev.lines = arr.map(function (x) { return [x.who, String(x.text)]; }); ev.aiLines = true; }
    } catch (er) {}
    done();
  }, function () { done(); });
}
function aiOutcome(c, res) {
  showLine('sys', '（墨灵推演后事……）', true);
  aiChat([
    { role: 'system', content: AI_SYS + '女君已作出抉择，成败已由天定（掷骰结果给你）。请据此写一段80到140字的后事，包含人物反应与余波，须与给定结果一致，不得改动成败与得失。只输出叙事正文。' },
    { role: 'user', content: '府中现状：\n' + aiWorld() + '\n\n事件「' + metaOf(evId).name + '」\n女君取「' + c.tag + '」：' + c.t + '\n掷骰结果：' + (res.ok ? '成' : '败') + '\n本地结局梗概：' + res.t + aiFacts() }
  ], { max: 320 }).then(function (out) {
    if (phase === 'after') showLine('sys', String(out).trim().slice(0, 220), true);
  }, function () { if (phase === 'after') showLine('sys', res.t); });
}
function start() {
  ev = EVENTS[evId];
  // 剧本变体：原稿与各变体中随机取一套开场
  if (ev.alt && ev.alt.length) { const pool = [ev.lines].concat(ev.alt); ev.lines = pool[Math.floor(Math.random() * pool.length)]; }
  const meta = metaOf(evId);
  document.getElementById('evTitle').textContent = meta.name;
  const pl = document.getElementById('evPlace'), rl = CTX.roll && CTX.roll.id === evId ? CTX.roll : null;
  pl.textContent = ev.place + ' · ' + dateStr(S) + (rl ? ' · ' + rl.tier + ' · 天机' + rl.p + '%' : '');
  pl.title = rl ? '诱因：' + (rl.why.join('、') || '无特别诱因') : '';
  stand(ev.L, 'L', false); stand(ev.R, 'R', false);
  li = 0; phase = 'lines';
  snap = JSON.parse(JSON.stringify(S));
  const go = function () { const l = ev.lines[0]; showLine(l[0], l[1], !!ev.aiLines); };
  if (aiReady()) { phase = 'loading'; aiScene(function () { phase = 'lines'; go(); }); } else go();
}
function advance() {
  if (phase === 'lines') {
    li++;
    if (li < ev.lines.length) { const l = ev.lines[li]; showLine(l[0], l[1]); }
    else { phase = 'choose'; showChoices(); }
  } else if (phase === 'after') {
    finish();
  }
}
/* 从提示里的「威望≥55」之类读出门槛，按当前属性算成算（多个条件取其高，“或”意） */
function oddsHint(h) {
  const K = { 威望: 'wei', 贤名: 'xian', 宠爱: 'chong', 宠: 'chong', 阿家: 'jia', 人际: 'ren' };
  let best = -1;
  String(h).replace(/(威望|贤名|宠爱|宠|阿家|人际)≥(\d+)/g, function (_, k, n) { best = Math.max(best, odds(K[k] === 'ren' ? ren() : S.me[K[k]], +n)); return _; });
  String(h).replace(/本家往来≥(\d+)/g, function (_, n) { best = Math.max(best, odds(relOf(S.natal), +n)); return _; });
  return best < 0 ? '' : ' <b class="' + (best >= 0.6 ? 'text-dai' : (best >= 0.4 ? 'text-jin' : 'text-zhu')) + '">· 成算约' + oddsCn(best) + '</b>';
}
function showChoices() {
  document.getElementById('dlgHint').classList.add('hidden');
  const box = document.getElementById('choiceBox');
  const tagC = { '严': 'bg-zhu', '宽': 'bg-dai', '谋': 'bg-jin' };
  box.innerHTML = ev.choices.map(function (c, i) {
    return '<button onclick="choose(' + i + ')" class="group text-left px-5 py-3 rounded-[3px] bg-paper-light/95 border border-ink/25 hover:border-zhu hover:bg-paper-light shadow-md flex items-center gap-3">' +
      '<span class="w-8 h-8 shrink-0 rounded-full ' + tagC[c.tag] + ' text-paper-light grid place-items-center font-kai">' + c.tag + '</span>' +
      '<span class="flex-1"><span class="block font-kai text-[17px] group-hover:text-zhu">' + c.t + '</span><span class="block text-[12px] text-ink-400 mt-[2px]">' + c.hint + '</span></span></button>';
  }).join('') +
    '<form onsubmit="return freeAnswer(event)" class="mt-1 flex gap-2 p-2 rounded-[3px] bg-ink/85">' +
    '<span class="flex items-center gap-1 text-[12px] text-jin px-2 shrink-0"><iconify-icon icon="mdi:creation-outline"></iconify-icon>自拟应答</span>' +
    '<input id="freeIn" maxlength="60" placeholder="如：嫡庶有别，此事须依家礼……" class="flex-1 min-w-0 px-3 py-2 bg-paper-light text-ink text-[14px] rounded-[2px] outline-none">' +
    '<button class="px-4 py-2 bg-zhu text-paper-light text-[14px] rounded-[2px]">交墨灵</button></form>';
  box.classList.remove('hidden');
  showLine('me', '（女君当如何应对？）');
}
function freeAnswer(e) {
  e.preventDefault();
  const v = document.getElementById('freeIn').value.trim();
  if (!v) return false;
  if (aiBusy) return false;
  if (aiReady()) {
    aiBusy = true;
    const btn = document.querySelector('#choiceBox form button');
    if (btn) { btn.disabled = true; btn.textContent = '墨灵推演中…'; }
    const opts = ev.choices.map(function (c) { return '「' + c.tag + '」' + c.t.replace(/[“”]/g, '') + '（' + c.hint + '）'; }).join('\n');
    const ctx = ev.lines.map(function (l) { return (l[0] === 'sys' ? '旁白' : ((CAST[l[0]] || {}).n || l[0])) + '：' + l[1]; }).join('\n');
    aiChat([
      { role: 'system', content: '你是东晋高门宅斗叙事引擎「墨灵」。称谓须合东晋：郎君、阿家、女君、媵、良妾、侍妾、御婢、婢。玩家是女君（主母）。根据玩家的自拟应答，判断最接近哪种处置取向，并用文言白话相间写一段不超过80字的续写。只输出 JSON：{"tag":"严|宽|谋","story":"续写"}' },
      { role: 'user', content: '事件：' + metaOf(evId).name + '（' + ev.place + '）\n前情：\n' + ctx + '\n可选取向：\n' + opts + '\n女君自拟应答：' + v }
    ], { max: 300 }).then(function (out) {
      aiBusy = false;
      let tag = '', story = '';
      const m = out.match(/\{[\s\S]*\}/);
      try { const j = JSON.parse(m ? m[0] : out); tag = String(j.tag || '').trim(); story = String(j.story || '').trim(); } catch (er) {
        const t = out.match(/[严宽谋]/); tag = t ? t[0] : ''; story = out.replace(/[{}"]/g, '').slice(0, 120);
      }
      let idx = ev.choices.findIndex(function (c) { return c.tag === tag; });
      if (idx < 0) idx = ev.choices.findIndex(function (c) { return c.tag === mockTag(v); });
      choose(idx, v, story || null);
    }, function (er) {
      aiBusy = false;
      aiNote = '墨灵未应（' + er.message.slice(0, 50) + '），已改用本地推演';
      const idx = ev.choices.findIndex(function (c) { return c.tag === mockTag(v); });
      choose(idx, v);
    });
    return false;
  }
  aiNote = '未配置 AI，本地推演（可在启卷页「墨灵 AI 配置」接入）';
  const idx = ev.choices.findIndex(function (c) { return c.tag === mockTag(v); });
  choose(idx, v);
  return false;
}
function mockTag(v) {
  const rules = [
    { tag: '严', k: ['礼', '法', '规', '嫡', '罚', '训', '序', '分', '不可', '不得'] },
    { tag: '宽', k: ['宽', '慈', '和', '让', '饶', '怜', '算了', '无妨', '体恤', '照料'] },
    { tag: '谋', k: ['借', '计', '告', '查', '证', '夺', '教养', '郎君', '阿家', '暗'] }
  ];
  let best = null, bs = 0;
  rules.forEach(function (r) {
    let sc = 0;
    r.k.forEach(function (w) { if (v.indexOf(w) >= 0) sc++; });
    if (sc > bs) { bs = sc; best = r.tag; }
  });
  return best || '宽';
}
/* 世家联动：本桩宅事里两家交情的升降，按六成记到当场那位世家人物的个人好感上，并写入其往来记事 */
function gentryLink() {
  if (!CTX.gp || !CTX.clan || CTX.gpDone === evId) return;
  const r0 = snap.clans && snap.clans[CTX.clan] ? snap.clans[CTX.clan].rel : 45, r1 = S.clans[CTX.clan] ? S.clans[CTX.clan].rel : 45;
  const d = Math.round((r1 - r0) * 0.6) + (after.ok ? 0 : -2);
  const x = dateStr(S) + '·' + metaOf(evId).name + '：女君' + chosen.t.replace(/[“”。]/g, '').slice(0, 16) + (d ? '（' + CTX.gn + '好感' + (d > 0 ? '+' : '') + d + '）' : '');
  const p = gTouch(S, CTX.clan, CTX.gp, d, x);
  if (p && evId === 'qin_zui') { p.sheng = clamp((p.sheng || 0) - 15); p.office = i0(chosen) === 0 ? '左迁边郡' : '系狱待勘'; }
  CTX.gpDone = evId;
}
function i0(c) { return ev.choices.indexOf(c); }
function choose(i, freeText, aiStory) {
  document.getElementById('choiceBox').classList.add('hidden');
  chosen = ev.choices[i];
  after = chosen.fx();
  gentryLink();
  phase = 'after';
  document.getElementById('dlgHint').classList.remove('hidden');
  if (freeText) {
    showLine('me', '“' + freeText + '”');
    const note = aiNote; aiNote = '';
    setTimeout(function () {
      if (aiStory) showLine('sys', aiStory + '（墨灵判为「' + chosen.tag + '」）——' + after.t, true);
      else showLine('sys', (note ? '〔' + note + '〕' : '') + '墨灵解读：此言近于「' + chosen.tag + '」——' + after.t, !note);
    }, 900);
  } else if (aiReady()) {
    aiOutcome(chosen, after);
  } else {
    showLine('sys', after.t);
  }
}
function deltaCell(label, a, b, unit) {
  const d = b - a;
  const col = d > 0 ? 'text-dai' : (d < 0 ? 'text-zhu' : 'text-ink-400');
  return '<div class="p-2 rounded-[3px] bg-paper border border-ink/10"><p class="text-[11px] text-ink-400">' + label + '</p><p class="text-[15px]"><b>' + b + '</b>' + (unit || '') + ' <span class="text-[12px] ' + col + '">' + (d > 0 ? '+' + d : (d < 0 ? d : '±0')) + '</span></p></div>';
}
function finish() {
  const meta = metaOf(evId);
  if (!meta.repeat) S.done[evId] = true;
  S.pending = null;
  const rc = rankCheck(S);
  addLog(S, meta.name + '：' + (after.ok ? '' : '（失手）') + chosen.t.replace(/[“”]/g, '').slice(0, 18) + '…');
  saveGame(S);
  renderTop(S);

  document.getElementById('stName').textContent = meta.name + ' · ' + ev.place;
  document.getElementById('stTag').textContent = (after.ok ? '处置得宜' : '处置失手') + ' · 取「' + chosen.tag + '」';
  document.getElementById('stText').textContent = after.t;
  let cells = deltaCell('威望', snap.me.wei, S.me.wei) + deltaCell('贤名', snap.me.xian, S.me.xian) + deltaCell('女君之宠', snap.me.chong, S.me.chong) + deltaCell('阿家之意', snap.me.jia, S.me.jia) + deltaCell('私库', snap.me.zi, S.me.zi, '缗');
  S.people.forEach(function (p) {
    const o = snap.people.find(function (x) { return x.id === p.id; });
    if (o && (o.chong !== p.chong || o.yuan !== p.yuan)) {
      cells += '<div class="p-2 rounded-[3px] bg-paper border border-ink/10"><p class="text-[11px] text-ink-400">' + p.call + '</p><p class="text-[13px]">宠 ' + p.chong + ' <span class="text-[11px] ' + (p.chong >= o.chong ? 'text-dai' : 'text-zhu') + '">' + (p.chong - o.chong >= 0 ? '+' : '') + (p.chong - o.chong) + '</span> · 怨 ' + p.yuan + ' <span class="text-[11px] ' + (p.yuan > o.yuan ? 'text-zhu' : 'text-dai') + '">' + (p.yuan - o.yuan >= 0 ? '+' : '') + (p.yuan - o.yuan) + '</span></p></div>';
    }
  });
  document.getElementById('stDiff').innerHTML = cells;
  const lines = [];
  S.people.forEach(function (p) {
    const o = snap.people.find(function (x) { return x.id === p.id; });
    if (o && o.rank !== p.rank) lines.push('<li class="flex gap-2"><iconify-icon icon="' + (p.rank > o.rank ? 'mdi:arrow-up-bold' : 'mdi:arrow-down-bold') + '" class="mt-1 ' + (p.rank > o.rank ? 'text-dai' : 'text-zhu') + '"></iconify-icon>' + p.call + '：' + RANKS[o.rank] + ' → <b>' + RANKS[p.rank] + '</b></li>');
    if (o && o.status !== p.status && p.status === 'gone') lines.push('<li class="flex gap-2"><iconify-icon icon="mdi:door-open" class="mt-1 text-ink-400"></iconify-icon>' + p.call + ' 离府，除名于后院</li>');
  });
  const hu = K(S, 'hu'), oh = snap.kids.find(function (k) { return k.id === 'hu'; });
  if (hu && oh && hu.raise !== oh.raise) lines.push('<li class="flex gap-2"><iconify-icon icon="mdi:account-child" class="mt-1 text-zhu"></iconify-icon>阿虎改由嫡母教养，承嗣之望须重新计较</li>');
  rc.forEach(function (x) { lines.push('<li class="flex gap-2"><iconify-icon icon="mdi:seal-variant" class="mt-1 text-zhu"></iconify-icon>' + x + '</li>'); });
  if (!lines.length) lines.push('<li class="text-ink-400">本事未致位份升降。诸人心结已记入位份册。</li>');
  document.getElementById('stRank').innerHTML = lines.join('');
  document.getElementById('settle').classList.remove('hidden');
  document.getElementById('settle').classList.add('flex');
}

renderTop(S);
if (!evId || !EVENTS[evId]) {
  document.getElementById('idle').classList.remove('hidden');
  document.getElementById('idle').classList.add('flex');
  document.getElementById('idleNext').textContent = '墨灵卜兆：' + metaOf(pickEvent(S)).name;
  document.getElementById('dlg').classList.add('hidden');
} else {
  start();
}
