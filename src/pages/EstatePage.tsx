import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { Panel } from '../components/Panel';
import {
  KIND, OWN, actsFor, baseOf, catchUp, costOf, doAct, dowryWorth, envOf, grossOf, heirs, load, mIdx, monthOf, resolve, riskOf, takeChest, standing, store,
  type Act, type Asset, type Own, type Save,
} from '../app/estate';

const RISK = [
  { n: '安稳', c: 'text-dai bg-dai/10' },
  { n: '有虞', c: 'text-jin bg-jin/15' },
  { n: '危殆', c: 'text-zhu bg-zhu/10' },
];

/** 产业 · 嫁妆经营 */
export default function EstatePage() {
  const [s, setS] = useState<Save | null>(null);
  const [sel, setSel] = useState<string>('');
  const [tab, setTab] = useState<Own | 'all'>('all');
  const [msg, setMsg] = useState<{ t: string; bad?: boolean } | null>(null);
  const [report, setReport] = useState<string[]>([]);
  const [ask, setAsk] = useState<{ act: Act; a: Asset } | null>(null);
  const [pendHide, setPendHide] = useState(false);
  const [result, setResult] = useState<{ title: string; t: string } | null>(null);
  const [side, setSide] = useState<'ledger' | 'story'>('ledger');

  // 首次进入生成嫁妆；之后补结算到当前月份
  useEffect(() => {
    const g = load();
    if (!g || !g.me) return;
    const r = catchUp(g);
    store(g);
    setS(g);
    setReport(r);
    setSel(g.dowry!.assets[0]?.id || '');
  }, []);

  const mutate = (f: (g: Save) => string) => {
    const g = load();
    if (!g?.dowry) return;
    try {
      const t = f(g);
      store(g);
      setS(g);
      if (t) setMsg({ t });
    } catch (err) {
      setMsg({ t: (err as Error).message, bad: true });
    }
  };

  const list = useMemo(() => (s?.dowry?.assets || []).filter((a) => tab === 'all' || a.own === tab), [s, tab]);
  if (!s?.dowry) {
    return (
      <main className="flex-1 grid place-items-center text-ink-400">
        <div className="text-center">
          <p className="font-kai text-[24px] text-ink">尚未出阁</p>
          <p className="mt-2 text-[13px]">请先在封面开局说亲，嫁妆随身份而定。</p>
          <a href="#/home" className="inline-block mt-4 px-4 py-2 bg-zhu text-paper-light rounded-[3px] text-[14px]">去开局</a>
        </div>
      </main>
    );
  }
  const e = s.dowry;
  const cur = e.assets.find((a) => a.id === sel) || list[0];
  const st = standing(e);
  const fam = e.flags.fam || 0;
  const mine = e.assets.filter((a) => a.own !== 'fu');
  const monthly = mine.reduce((t, a) => t + (a.kind === 'tian' ? 0 : (a.own === 'gong' ? 0.5 : 1) * (grossOf(a) - costOf(a))), 0);
  const nextQ = (3 - (s.month % 3)) % 3;

  const run = (act: Act, a: Asset) => {
    if (act.key === 'tenant' || act.key === 'heir' || act.key === 'sell') return setAsk({ act, a });
    mutate((g) => doAct(g, a.id, act.key));
  };

  return (
    <div className="relative flex-1 min-h-0 flex flex-col">
      <div className="absolute inset-0 pointer-events-none bg-[radial-gradient(circle_at_90%_0%,rgba(168,132,63,0.16),transparent_45%)]" />

      {/* 嫁妆总览 */}
      <section className="relative z-10 shrink-0 mx-4 mt-3 flex items-stretch gap-3">
        <div className="flex items-center gap-3 px-4 py-2.5 rounded-[4px] bg-ink text-paper-light">
          <span className="w-11 h-11 grid place-items-center rounded-[3px] bg-zhu font-kai text-[22px]">{e.tier[0]}</span>
          <div className="leading-tight">
            <p className="font-kai text-[20px]">{e.tier}之妆</p>
            <p className="text-[11px] text-paper-dark max-w-[260px]">{e.tierNote}</p>
          </div>
        </div>
        <Panel className="flex-1 px-4 py-2 flex items-center gap-5 text-[12px]">
          <Stat label="妆奁总值" v={dowryWorth(e)} unit="缗" />
          <Stat label="私库" v={s.me.zi} unit="缗" />
          <Stat label="月入（店铺等）" v={Math.round(monthly)} unit="缗" sign />
          <Stat label="下次田庄结算" v={nextQ === 0 ? '本月' : `${nextQ}月后`} />
          <Stat label="夫家账" v={fam} unit="缗" sign />
          <div className="h-8 w-px bg-ink/15" />
          <Chest k="金银" icon="mdi:gold" n={e.chest.gold} u="缗" act="取五十" on={() => mutate((g) => takeChest(g, 'gold'))} />
          <Chest k="绢帛" icon="mdi:texture-box" n={e.chest.silk} u="匹" act="售十匹" on={() => mutate((g) => takeChest(g, 'silk'))} />
          <Chest k="首饰" icon="mdi:diamond-stone" n={e.chest.jewel} u="件" act="变卖" on={() => mutate((g) => takeChest(g, 'jewel'))} />
          <Chest k="衣料" icon="mdi:tshirt-crew-outline" n={e.chest.cloth} u="匹" act="售十匹" on={() => mutate((g) => takeChest(g, 'cloth'))} />
          <Chest k="陪嫁婢" icon="mdi:account-heart-outline" n={e.chest.maids} u="人" />
        </Panel>
        <div className="w-[170px] px-3 py-2 rounded-[4px] border border-jin/40 bg-jin/10">
          <p className="text-[11px] text-ink-400">后宅底气</p>
          <p className="font-kai text-[20px] text-jin leading-tight">{st.n}</p>
          <p className="text-[11px] text-ink-600">{st.d}</p>
        </div>
      </section>

      <main className="relative z-10 flex-1 min-h-0 flex gap-4 p-4 pt-3">
        {/* 产业簿 */}
        <section className="flex-[1.5] min-w-0 flex flex-col min-h-0">
          <div className="flex items-end gap-3 shrink-0">
            <h2 className="font-kai text-[28px] leading-none">产业簿</h2>
            <p className="text-[12px] text-ink-400">收入 = 基础收益 × 经营能力 × 当前环境</p>
            <div className="ml-auto flex gap-1 text-[12px]">
              {(['all', 'si', 'gong', 'fu'] as const).map((k) => (
                <button key={k} onClick={() => setTab(k)} className={'px-2.5 py-1 rounded-[3px] border ' + (tab === k ? 'bg-ink text-paper-light border-ink' : 'border-ink/20 hover:bg-ink/5')}>
                  {k === 'all' ? '全部' : OWN[k].n}
                </button>
              ))}
            </div>
          </div>
          <Panel className="mt-3 flex-1 min-h-0 overflow-y-auto [scrollbar-width:none]">
            <table className="w-full text-[13px]">
              <thead className="sticky top-0 bg-paper-light text-[11px] text-ink-400 text-left">
                <tr className="border-b border-ink/10">
                  {['产业', '所在地', '当前价值', '本期收入', '管理人', '风险'].map((h) => <th key={h} className="px-3 py-2 font-normal">{h}</th>)}
                </tr>
              </thead>
              <tbody>
                {list.map((a) => {
                  const r = riskOf(a, s);
                  return (
                    <tr key={a.id} onClick={() => setSel(a.id)} className={'cursor-pointer border-b border-dashed border-ink/10 ' + (cur?.id === a.id ? 'bg-jin/15' : 'hover:bg-ink/5')}>
                      <td className="px-3 py-2.5">
                        <div className="flex items-center gap-2">
                          <iconify-icon className="text-[18px] text-jin" icon={KIND[a.kind].icon} />
                          <div>
                            <p className="font-kai text-[16px] leading-tight">{a.name}{a.level > 1 && <span className="text-[11px] text-jin ml-1">扩{a.level - 1}</span>}</p>
                            <p className="text-[10px] flex gap-1 mt-0.5">
                              <span className={'px-1 border rounded-[2px] ' + OWN[a.own].tone}>{OWN[a.own].n}</span>
                              {a.hidden && <span className="px-1 border rounded-[2px] border-ink/30 text-ink-600">暗藏</span>}
                              {a.heir && <span className="px-1 border rounded-[2px] border-dai/40 text-dai">归{a.heir}</span>}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="px-3 text-ink-600">{a.loc}</td>
                      <td className="px-3 tabular-nums">{a.value}</td>
                      <td className={'px-3 tabular-nums ' + (a.last < 0 ? 'text-zhu' : '')}>{a.last ? (a.last > 0 ? '+' : '') + a.last : '—'}<span className="text-[10px] text-ink-400 ml-1">{KIND[a.kind].cycle}</span></td>
                      <td className="px-3 text-ink-600">{a.mgr.name}</td>
                      <td className="px-3"><span className={'px-1.5 py-0.5 rounded-[2px] text-[11px] ' + RISK[r.lv].c}>{RISK[r.lv].n}</span></td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </Panel>
        </section>

        {/* 产业详情与操作 */}
        <section className="flex-1 min-w-0 flex flex-col min-h-0">
          {cur && <Detail a={cur} s={s} onAct={run} />}
        </section>

        {/* 收支账 */}
        <aside className="w-[250px] shrink-0 flex flex-col min-h-0 gap-3">
          <Panel className="flex-1 min-h-0 flex flex-col">
            <div className="px-3 py-2 border-b border-dashed border-ink/20 flex items-center gap-1 text-[13px]">
              {([['ledger', '收支账', 'mdi:book-open-variant'], ['story', '宅事记', 'mdi:script-text-outline']] as const).map(([k, n, ic]) => (
                <button key={k} onClick={() => setSide(k)} className={'flex items-center gap-1 px-2 py-0.5 rounded-[3px] ' + (side === k ? 'bg-ink text-paper-light' : 'hover:bg-ink/5')}>
                  <iconify-icon icon={ic} />
                  <span className="font-kai text-[16px]">{n}</span>
                </button>
              ))}
            </div>
            <ul className="flex-1 min-h-0 overflow-y-auto p-3 space-y-1.5 text-[12px] [scrollbar-width:none]">
              {side === 'ledger'
                ? e.ledger.map((l, i) => (
                    <li key={i} className="flex gap-2">
                      <span className="text-ink-400 w-8 shrink-0">{monthOf(l.m)}月</span>
                      <span className="flex-1 text-ink-600">{l.text}</span>
                      {l.amt !== 0 && <b className={'tabular-nums ' + (l.amt < 0 ? 'text-zhu' : 'text-dai')}>{l.amt > 0 ? '+' : ''}{l.amt}</b>}
                    </li>
                  ))
                : e.story.length
                  ? e.story.map((l, i) => (
                      <li key={i} className="pb-1.5 border-b border-dashed border-ink/10">
                        <p><b className="font-kai text-[14px]">{l.title}</b><span className="text-ink-400 ml-1">{monthOf(l.m)}月</span></p>
                        <p className="text-ink-600 leading-relaxed">{l.text}</p>
                      </li>
                    ))
                  : <li className="text-ink-400">尚无宅事。月终结算后，产业会牵出种种人情是非。</li>}
            </ul>
          </Panel>
          <div className="shrink-0 rounded-[4px] bg-ink text-paper-light p-3 text-[12px] leading-relaxed">
            <p className="font-kai text-[16px] text-jin mb-1">归属之别</p>
            {(Object.keys(OWN) as Own[]).map((k) => <p key={k}><b>{OWN[k].n}</b>：{OWN[k].d}</p>)}
            <p className="mt-1 text-paper-dark">舆图每至月终自动结算：店铺、桑园、宅院每月，田庄每季。夫家账累计亏空，阿家便要动你的嫁妆。</p>
          </div>
        </aside>
      </main>

      {/* 补结算汇报 */}
      {result && (
        <Modal title={result.title} icon="mdi:feather" onClose={() => setResult(null)}>
          <p className="text-[15px] leading-relaxed">{result.t}</p>
        </Modal>
      )}
      {e.pending && pendHide && (
        <button onClick={() => setPendHide(false)} className="absolute right-6 top-3 z-20 px-3 py-1.5 rounded-[3px] bg-zhu text-paper-light text-[13px] flex items-center gap-1 shadow-lg">
          <iconify-icon icon="mdi:seal" />待处置：{e.pending.title}
        </button>
      )}
      {report.length > 0 && (!e.pending || pendHide) && !result && (
        <Modal title="账房回禀" icon="mdi:abacus" onClose={() => setReport([])}>
          <ul className="space-y-1 text-[14px]">{report.map((r) => <li key={r}>{r}</li>)}</ul>
        </Modal>
      )}

      {/* 宅斗联动事件 */}
      {e.pending && !pendHide && (
        <Modal title={e.pending.title} icon="mdi:seal" sub={e.pending.who} onClose={() => setPendHide(true)} closeLabel="容后再议">
          <p className="text-[15px] leading-relaxed whitespace-pre-line">{e.pending.text}</p>
          <p className="mt-2 text-[12px] text-zhu">限 {monthOf(e.pending.due)} 月前处置{e.pending.due - mIdx(s) <= 0 ? '（今月即逾期）' : ''}；逾期：{e.pending.lapse}</p>
          <div className="mt-4 space-y-2">
            {e.pending.choices.map((c) => (
              <button key={c.key} onClick={() => { const title = e.pending!.title; setReport([]); setPendHide(false); mutate((g) => { setResult({ title, t: resolve(g, c.key) }); return ''; }); }} className="w-full text-left px-4 py-2.5 rounded-[3px] border border-ink/20 hover:border-zhu hover:bg-zhu/5">
                <p className="font-kai text-[17px]">{c.label}</p>
                <p className="text-[12px] text-ink-400">{c.hint}</p>
              </button>
            ))}
          </div>
        </Modal>
      )}

      {/* 需二次选择的操作 */}
      {ask && (
        <Modal title={ask.act.label} icon={ask.act.icon} sub={ask.a.name} onClose={() => setAsk(null)}>
          {ask.act.key === 'tenant' && (
            <Opts opts={[['soft', '减租安抚', '贤名+3，本季收成略减'], ['hard', '强收足租', '威望+2，恐激起民变']]} on={(k) => { setAsk(null); mutate((g) => doAct(g, ask.a.id, 'tenant', k)); }} />
          )}
          {ask.act.key === 'heir' && (
            <Opts opts={heirs(s, ask.a).map((k) => [String(k.id), k.name || '儿女', `${k.di ? '嫡' : '庶'}${k.sex === '女' ? '女，作日后陪嫁' : '子'}${k.age ? ' · ' + k.age + '岁' : ''}`])} on={(k) => { setAsk(null); mutate((g) => doAct(g, ask.a.id, 'heir', k)); }} />
          )}
          {ask.act.key === 'sell' && (
            <Opts opts={[['ok', `变卖，得 ${Math.round(ask.a.value * 0.8)} 缗`, '嫁妆减少，威望-2，此后再无此项进益']]} on={() => { setAsk(null); setSel(''); mutate((g) => doAct(g, ask.a.id, 'sell')); }} />
          )}
        </Modal>
      )}

      {msg && (
        <div onAnimationEnd={() => setMsg(null)} className={'absolute left-1/2 bottom-6 -translate-x-1/2 z-40 max-w-[520px] px-5 py-3 rounded-[3px] shadow-2xl text-[14px] animate-[wyfade_3.2s_forwards] ' + (msg.bad ? 'bg-zhu text-paper-light' : 'bg-ink text-paper-light')}>
          {msg.t}
        </div>
      )}
      <style>{'@keyframes wyfade{0%{opacity:0;transform:translate(-50%,8px)}8%,85%{opacity:1;transform:translate(-50%,0)}100%{opacity:0}}'}</style>
    </div>
  );
}

function Detail({ a, s, onAct }: { a: Asset; s: Save; onAct: (x: Act, a: Asset) => void }) {
  const r = riskOf(a, s);
  const gross = grossOf(a), cost = costOf(a);
  return (
    <Panel className="flex-1 min-h-0 overflow-y-auto p-4 [scrollbar-width:none]">
      <div className="flex items-start gap-3">
        <iconify-icon className="text-[30px] text-jin" icon={KIND[a.kind].icon} />
        <div className="flex-1">
          <p className="font-kai text-[24px] leading-tight">{a.name}</p>
          <p className="text-[12px] text-ink-400">{KIND[a.kind].n} · {a.loc} · {OWN[a.own].n}</p>
        </div>
        <span className={'px-2 py-0.5 rounded-[2px] text-[12px] ' + RISK[r.lv].c}>{RISK[r.lv].n}</span>
      </div>
      <p className="mt-2 text-[12px] text-ink-600">{KIND[a.kind].d}{a.from ? ` · 来历：${a.from}` : ''}</p>
      {r.why.length > 0 && <p className="mt-1 text-[12px] text-zhu">隐患：{r.why.join('、')}</p>}

      <div className="mt-3 grid grid-cols-3 gap-2 text-center text-[12px]">
        <Cell k="基础收益" v={baseOf(a)} />
        <Cell k="经营能力" v={'×' + a.mgr.skill} />
        <Cell k="当前环境" v={'×' + envOf(a)} />
      </div>
      <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-1 text-[12px]">
        <Row k="预计毛收" v={`${gross} 缗 / ${KIND[a.kind].cycle.slice(1)}`} />
        <Row k="月钱维护" v={`${cost} 缗`} />
        <Row k="管理人" v={a.mgr.name} />
        <Row k="管事忠心" v={a.mgr.loyal} />
        <Row k="仆役" v={`${a.servants} 人`} />
        <Row k="屋舍完好" v={`${a.cond} / 100`} />
        {a.kind === 'sang' && <Row k="出绢" v={`${a.silk ?? '—'} 匹`} />}
        {a.own === 'gong' && <Row k="分账" v="与郎君各半" />}
      </dl>

      <p className="mt-4 mb-2 font-kai text-[17px]">可执行操作</p>
      <div className="grid grid-cols-2 gap-1.5">
        {actsFor(a, s).map((x) => (
          <button key={x.key} disabled={!!x.off} onClick={() => onAct(x, a)} title={x.off || x.hint}
            className="group text-left px-2.5 py-2 rounded-[3px] border border-ink/15 enabled:hover:border-zhu enabled:hover:bg-zhu/5 disabled:opacity-40 disabled:cursor-not-allowed">
            <p className="flex items-center gap-1.5 text-[13px]">
              <iconify-icon className="text-[16px] text-zhu" icon={x.icon} />
              {x.label}
              {!!x.cost && <span className="ml-auto text-[11px] text-jin">{x.cost}缗</span>}
            </p>
            <p className="text-[11px] text-ink-400 truncate">{x.off || x.hint}</p>
          </button>
        ))}
      </div>
    </Panel>
  );
}

function Stat({ label, v, unit = '', sign }: { label: string; v: number | string; unit?: string; sign?: boolean }) {
  return (
    <div className="leading-tight">
      <p className="text-[11px] text-ink-400">{label}</p>
      <p className="font-kai text-[19px]">{sign && typeof v === 'number' && v > 0 ? '+' : ''}{v}<span className="text-[11px] ml-0.5">{unit}</span></p>
    </div>
  );
}
function Chest({ k, icon, n, u, act, on }: { k: string; icon: string; n: number; u: string; act?: string; on?: () => void }) {
  return (
    <div className="leading-tight">
      <p className="text-[11px] text-ink-400 flex items-center gap-1"><iconify-icon className="text-jin" icon={icon} />{k}</p>
      <p><b className="text-[14px]">{n}</b>{u}{act && <button onClick={on} disabled={n < 1} className="ml-1.5 text-[11px] text-zhu hover:underline disabled:opacity-30">{act}</button>}</p>
    </div>
  );
}
const Cell = ({ k, v }: { k: string; v: string | number }) => (
  <div className="py-1.5 rounded-[3px] bg-ink/5"><p className="text-ink-400 text-[11px]">{k}</p><p className="font-kai text-[18px]">{v}</p></div>
);
const Row = ({ k, v }: { k: string; v: string | number }) => (
  <div className="flex justify-between border-b border-dashed border-ink/10 py-0.5"><dt className="text-ink-400">{k}</dt><dd>{v}</dd></div>
);
function Opts({ opts, on }: { opts: string[][]; on: (k: string) => void }) {
  return (
    <div className="space-y-2">
      {opts.map(([k, l, h]) => (
        <button key={k} onClick={() => on(k)} className="w-full text-left px-4 py-2.5 rounded-[3px] border border-ink/20 hover:border-zhu hover:bg-zhu/5">
          <p className="font-kai text-[17px]">{l}</p><p className="text-[12px] text-ink-400">{h}</p>
        </button>
      ))}
    </div>
  );
}
function Modal({ title, icon, sub, children, onClose, closeLabel = '知道了' }: { title: string; icon: string; sub?: string; children: ReactNode; onClose?: () => void; closeLabel?: string }) {
  return (
    <div className="absolute inset-0 z-30 bg-ink/60 grid place-items-center">
      <div className="w-[500px] max-h-[86%] flex flex-col rounded-[4px] bg-paper-light border border-ink/20 shadow-2xl overflow-hidden">
        <div className="px-6 py-4 bg-ink text-paper-light flex items-center gap-3">
          <iconify-icon className="text-[24px] text-zhu-light" icon={icon} />
          <p className="font-kai text-[22px]">{title}</p>
          {sub && <span className="ml-auto text-[13px] opacity-80">{sub}</span>}
        </div>
        <div className="px-6 py-4 overflow-y-auto">{children}</div>
        {onClose && (
          <div className="px-6 py-3 border-t border-dashed border-ink/20 text-right">
            <button onClick={onClose} className="px-4 py-1.5 border border-ink/30 rounded-[3px] text-[14px]">{closeLabel}</button>
          </div>
        )}
      </div>
    </div>
  );
}
