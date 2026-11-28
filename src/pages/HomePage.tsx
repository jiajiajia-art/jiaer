import { openSettings } from '../app/settings';
import { LegacyPage } from '../legacy/LegacyPage';
import { hideBroken, legacy } from '../legacy/runtime';
import controller from '../legacy/controllers/home.js?raw';

/** 封面 · 启卷（闺阁、说亲、六礼、入府） */
export default function HomePage() {
  return (
    <LegacyPage page="home" controller={controller} withCore={false} outside={
        <>
        {/* 墨灵 AI 配置弹层 */}
        <div className="hidden fixed inset-0 z-[60] bg-ink/50 items-center justify-center" id="aiModal" onClick={legacy("if(event.target===this)closeAi()")}>
          <div className="w-[560px] max-h-[92vh] overflow-y-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden bg-paper-light border border-ink/30 rounded-[4px] shadow-2xl p-6 text-ink">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-[12px] tracking-[0.4em] text-zhu">墨灵 · 接引</p>
                <h3 className="font-kai text-[26px]">AI 接口配置</h3>
              </div>
              <button className="text-ink-400 hover:text-ink text-[22px]" onClick={legacy("closeAi()")}><iconify-icon icon="mdi:close" /></button>
            </div>
            <p className="text-[12px] text-ink-400 mt-1 leading-relaxed">配置仅保存在本机浏览器（localStorage 键 wuyi_ai_cfg_v1），供舆图人物叙话与宅事自由输入共用；未配置或调用失败时自动回退本地模拟。</p>
            <div className="mt-4 grid grid-cols-[88px_1fr] gap-x-3 gap-y-2.5 items-center text-[14px]">
              <label className="text-ink-400">快捷预设</label>
              <select className="h-9 px-2 bg-white/70 border border-ink/25 rounded-[3px]" id="aiPreset" onChange={legacy("applyPreset(this.value)")}>
                <option value="">— 选择后自动填入地址与模型 —</option>
                <option value="deepseek">DeepSeek（deepseek-chat）</option>
                <option value="openai">OpenAI（gpt-4o-mini）</option>
                <option value="moonshot">月之暗面 Kimi（moonshot-v1-8k）</option>
                <option value="qwen">通义千问 DashScope 兼容模式（qwen-plus）</option>
                <option value="zhipu">智谱 GLM（glm-4-flash）</option>
                <option value="siliconflow">硅基流动（Qwen2.5-7B）</option>
                <option value="ollama">本地 Ollama（qwen2.5:7b）</option>
                <option value="anthropic">Anthropic Claude（Messages 协议）</option>
              </select>
              <label className="text-ink-400">接口协议</label>
              <select className="h-9 px-2 bg-white/70 border border-ink/25 rounded-[3px]" id="aiProto" onChange={legacy("aiPreview()")}>
                <option value="openai">OpenAI 兼容（/chat/completions）</option>
                <option value="anthropic">Anthropic（/v1/messages）</option>
              </select>
              <label className="text-ink-400">接口 URL</label>
              <input className="h-9 px-2 bg-white/70 border border-ink/25 rounded-[3px] font-mono text-[13px]" id="aiUrl" onInput={legacy("aiPreview()")} placeholder="https://api.deepseek.com/v1" type="text" />
              <label className="text-ink-400">模型名</label>
              <input className="h-9 px-2 bg-white/70 border border-ink/25 rounded-[3px] font-mono text-[13px]" id="aiModel" placeholder="deepseek-chat" type="text" />
              <label className="text-ink-400">API 密钥</label>
              <div className="flex gap-2">
                <input className="flex-1 h-9 px-2 bg-white/70 border border-ink/25 rounded-[3px] font-mono text-[13px]" id="aiKey" placeholder="sk-…（本地 Ollama 可留空）" type="password" />
                <button className="px-2 border border-ink/25 rounded-[3px] text-ink-400 hover:text-ink" onClick={legacy("const k=$('aiKey');k.type=k.type==='password'?'text':'password'")} type="button"><iconify-icon icon="mdi:eye-outline" /></button>
              </div>
              <label className="text-ink-400">温度</label>
              <div className="flex items-center gap-3">
                <input className="w-20 h-9 px-2 bg-white/70 border border-ink/25 rounded-[3px]" id="aiTemp" max="2" min="0" step="0.1" type="number" />
                <span className="text-ink-400 text-[13px]">最大字数 token</span>
                <input className="w-20 h-9 px-2 bg-white/70 border border-ink/25 rounded-[3px]" id="aiMax" max="4000" min="50" step="50" type="number" />
                <span className="text-ink-400 text-[13px]">超时(秒)</span>
                <input className="w-16 h-9 px-2 bg-white/70 border border-ink/25 rounded-[3px]" id="aiTimeout" max="120" min="5" step="5" type="number" />
              </div>
              <label className="text-ink-400">启用</label>
              {' '}
              <label className="flex items-center gap-2 text-[13px]">
                <input className="accent-[#a23b2c]" id="aiOn" type="checkbox" />
                启用真实 AI（取消则始终本地模拟）
              </label>
            </div>
            <div className="mt-4 p-3 bg-ink/5 border border-ink/10 rounded-[3px] text-[12px] leading-relaxed">
              <p className="text-ink-400">实际请求</p>
              <p className="font-mono text-ink break-all" id="aiEp">POST</p>
              <p className="font-mono text-ink-400 break-all" id="aiHdr" />
              <p className="font-mono text-ink-400 break-all">
                {"Body: {\"model\",\"messages\":[{\"role\":\"system\"},{\"role\":\"user\"}…],\"temperature\",\"max_tokens\"}"}
              </p>
            </div>
            <p className="mt-3 min-h-[18px]" id="aiMsg" />
            <div className="mt-3 flex items-center gap-3">
              <button className="px-5 py-2 bg-ink text-paper-light rounded-[3px] tracking-[0.2em] hover:bg-ink-800" onClick={legacy("saveAi()")}>保 存</button>
              <button className="px-5 py-2 border border-zhu/60 text-zhu rounded-[3px] tracking-[0.1em] hover:bg-zhu/5" onClick={legacy("testAi()")}>保存并测试连接</button>
              <button className="ml-auto px-4 py-2 text-ink-400 hover:text-zhu text-[13px]" onClick={legacy("clearAi()")}>清除配置</button>
            </div>
          </div>
        </div>
        </>
      }>
      {/* 宣纸与水墨底 */}
      <div className="absolute inset-0 pointer-events-none bg-[radial-gradient(circle_at_12%_18%,rgba(120,95,60,0.18),transparent_42%),radial-gradient(circle_at_88%_82%,rgba(60,50,40,0.16),transparent_48%),radial-gradient(circle_at_60%_40%,rgba(255,250,235,0.6),transparent_60%)]" />
      <svg className="absolute bottom-0 left-0 w-full h-[48%] pointer-events-none" preserveAspectRatio="none" viewBox="0 0 1280 360">
        <defs>
          <filter id="inkBlur"><feGaussianBlur stdDeviation="5" /></filter>
          <linearGradient id="mtA" x1="0" x2="0" y1="0" y2="1">
            <stop offset="0" stopColor="#2b261f" stopOpacity="0.38" />
            <stop offset="1" stopColor="#2b261f" stopOpacity="0" />
          </linearGradient>
          <linearGradient id="mtB" x1="0" x2="0" y1="0" y2="1">
            <stop offset="0" stopColor="#3f5a56" stopOpacity="0.28" />
            <stop offset="1" stopColor="#3f5a56" stopOpacity="0" />
          </linearGradient>
        </defs>
        <path d="M0 220 C90 170 160 120 250 150 C330 175 390 80 500 110 C600 140 660 200 760 170 C860 140 940 60 1050 100 C1150 135 1220 170 1280 160 L1280 360 L0 360 Z" fill="url(#mtB)" filter="url(#inkBlur)" />
        <path d="M0 290 C120 240 210 210 320 245 C420 275 520 200 640 230 C760 260 840 300 960 260 C1070 225 1170 250 1280 270 L1280 360 L0 360 Z" fill="url(#mtA)" filter="url(#inkBlur)" />
      </svg>
      <div className="relative z-10 flex h-full">
        {/* 左：题卷 */}
        <section className="w-[38%] h-full relative flex items-center justify-center">
          <div className="absolute inset-[5%] rounded-[4px] overflow-hidden border border-ink/20 bg-gradient-to-b from-[#e8dcc0] via-[#ddcfae] to-[#cdbb93] shadow-[0_10px_30px_rgba(31,27,22,0.25)]">
            <img alt="Ink wash painting of an Eastern Jin aristocratic mansion by the Qinhuai river with willows, misty mountains and a moored boat" className="absolute inset-0 w-full h-full object-cover opacity-75 mix-blend-multiply" onError={hideBroken} src="https://modao.cc/agent-py/media/generated_images/2026-11-27/e6dcd2ee3d9045948fc8373b963ddac8.jpg" />
            <div className="absolute inset-0 bg-gradient-to-t from-[#efe5cf] via-[#efe5cf]/30 to-transparent" />
            <div className="absolute top-3 left-3 right-3 bottom-3 border border-ink/15 rounded-[2px]" />
            <div className="absolute bottom-6 left-6 text-[12px] text-ink-600 tracking-[0.2em]">建康 · 秦淮北岸 · 乌衣巷</div>
          </div>
          <div className="relative flex flex-row-reverse items-start gap-5">
            <h1 className="font-kai text-[76px] leading-none tracking-[0.25em] text-ink [writing-mode:vertical-rl] drop-shadow-[0_2px_0_rgba(246,239,223,0.8)]">乌衣深院</h1>
            <div className="flex flex-col items-center gap-4 pt-3">
              <span className="w-12 h-12 bg-zhu text-paper-light font-kai text-[18px] leading-[18px] grid place-items-center rounded-[4px] rotate-[-4deg] shadow-md">
                晋
                <br />
                宅
              </span>
              <p className="text-[15px] text-ink-600 tracking-[0.35em] [writing-mode:vertical-rl]">东晋世家 · 后宅录</p>
            </div>
          </div>
        </section>
        {/* 右：流程 */}
        <section className="flex-1 h-full py-9 pr-12 pl-6 flex flex-col min-h-0">
          <ol className="flex items-center gap-2 pr-6 text-[13px] text-ink-400 shrink-0 whitespace-nowrap" id="steps" />
          <div className="relative flex-1 min-h-0 mt-5">
            {/* 步 0：启卷 */}
            <div className="absolute inset-0 flex flex-col" id="step-0">
              <p className="text-[13px] tracking-[0.4em] text-zhu">序 · 建元二年</p>
              <h2 className="font-kai text-[40px] mt-2 leading-tight">江左衣冠，婚宦以门第为重</h2>
              <p className="mt-4 text-[16px] leading-[1.95] text-ink-600 max-w-[640px]">
                永嘉南渡已四十年，北来侨姓与江东吴姓并立朝野。士庶之际，实自天隔——婚姻不出门阀，仕宦不离品第。你生于高门，年方十三，尚居闺中，读书、习琴、随母理家。三载之后及笄，冰人便要登门；那一纸婚书，将定你半生荣辱：入夫家为女君，主中馈，正嫡庶，护子嗣，于深院之中，以礼为刃。
              </p>
              <div className="mt-6 grid grid-cols-4 gap-3 max-w-[780px]">
                <div className="p-4 rounded-[4px] bg-paper-light/80 border border-ink/10">
                  <iconify-icon className="text-[24px] text-zhu" icon="mdi:dice-multiple-outline" />
                  <p className="mt-2 font-semibold">掣门第签</p>
                  <p className="text-[13px] text-ink-400 mt-1 leading-relaxed">本家、夫家皆随机自侨姓、吴姓八家望族</p>
                </div>
                <div className="p-4 rounded-[4px] bg-paper-light/80 border border-ink/10">
                  <iconify-icon className="text-[24px] text-zhu" icon="mdi:flower-tulip-outline" />
                  <p className="mt-2 font-semibold">居闺阁</p>
                  <p className="text-[13px] text-ink-400 mt-1 leading-relaxed">十三岁至及笄，三度抉择习业、雅集与心事，化为入府起点</p>
                </div>
                <div className="p-4 rounded-[4px] bg-paper-light/80 border border-ink/10">
                  <iconify-icon className="text-[24px] text-zhu" icon="mdi:script-text-outline" />
                  <p className="mt-2 font-semibold">行六礼</p>
                  <p className="text-[13px] text-ink-400 mt-1 leading-relaxed">纳采、问名、纳吉、纳征、请期、亲迎</p>
                </div>
                <div className="p-4 rounded-[4px] bg-paper-light/80 border border-ink/10">
                  <iconify-icon className="text-[24px] text-zhu" icon="mdi:shield-crown-outline" />
                  <p className="mt-2 font-semibold">主中馈</p>
                  <p className="text-[13px] text-ink-400 mt-1 leading-relaxed">新妇入府主中馈，子嗣皆在府中降生，养儿育孙至百岁；生男生女、旁人心意皆不由你</p>
                </div>
              </div>
              <div className="mt-auto flex items-center gap-4">
                <button className="px-8 py-3 bg-ink text-paper-light text-[17px] tracking-[0.3em] rounded-[3px] shadow-md hover:bg-ink-800 transition" onClick={legacy("startNew()")}>启 新 卷</button>
                <a className="hidden px-6 py-3 border border-ink/40 text-ink text-[16px] tracking-[0.2em] rounded-[3px] hover:bg-ink/5 transition" href="#/mansion" id="contLink">续前卷 · 回后宅</a>
                <button className="px-5 py-3 border border-ink/40 text-ink text-[15px] tracking-[0.15em] rounded-[3px] hover:bg-ink/5 transition flex items-center gap-1.5" onClick={openSettings}>
                  <iconify-icon icon="mdi:cog-outline" />
                  游戏设置
                </button>
                <button className="px-5 py-3 border border-zhu/60 text-zhu text-[15px] tracking-[0.15em] rounded-[3px] hover:bg-zhu/5 transition flex items-center gap-1.5" onClick={legacy("openAi()")}>
                  <iconify-icon icon="mdi:brain" />
                  墨灵 AI 配置
                </button>
                <span className="text-[12px] text-ink-400 leading-relaxed">
                  AI 叙事引擎「墨灵」推演宅事、驱动舆图人物对话
                  <br />
                  <span id="aiState">未配置 · 将以本地模拟应答</span>
                </span>
              </div>
            </div>
            {/* 步 0.5：主角线路 */}
            <div className="hidden absolute inset-0 flex-col" id="step-r">
              <p className="text-[13px] tracking-[0.4em] text-zhu">其一 · 择定线路</p>
              <h2 className="font-kai text-[34px] mt-1">你将以何种身份入这座深院</h2>
              <p className="mt-1 text-[13px] text-ink-600">线路决定家世、初始身份与属性底数、身边人物、首桩宅事、三关阶段目标与可能的结局。每次启卷，家世、人物与事件次序都会依卷种重新生成。</p>
              <div className="mt-4 grid grid-cols-2 gap-3 flex-1 min-h-0 overflow-y-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden" id="rList" />
            </div>
            {/* 步 1：本家 */}
            <div className="hidden absolute inset-0 flex-col" id="step-1">
              <p className="text-[13px] tracking-[0.4em] text-zhu">其二 · 掣门第签</p>
              <h2 className="font-kai text-[34px] mt-1">你生于何家</h2>
              <div className="mt-4 flex gap-6 flex-1 min-h-0">
                <div className="w-[180px] shrink-0 flex flex-col items-center">
                  <div className="relative w-[160px] h-[160px] rounded-full bg-[radial-gradient(circle,#2b261f_0%,#2b261f_55%,rgba(43,38,31,0.6)_70%,transparent_72%)] grid place-items-center"><span className="font-kai text-[84px] text-paper-light leading-none" id="nSur">王</span></div>
                  <span className="mt-3 px-3 py-1 bg-zhu text-paper-light text-[13px] tracking-[0.3em] rounded-[2px]" id="nTypeSeal">侨姓</span>
                  <p className="mt-2 text-[12px] text-ink-400">
                    {"余签 "}
                    <b className="text-zhu" id="natalLeft">2</b>
                    {" 次"}
                  </p>
                </div>
                <div className="flex-1 min-w-0 bg-paper-light/80 border border-ink/10 rounded-[4px] p-5 overflow-y-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
                  <div className="flex items-baseline gap-3">
                    <p className="font-kai text-[28px]" id="nTitle">琅琊王氏</p>
                    <span className="text-[13px] px-2 py-[2px] border border-jin text-jin rounded-[2px]" id="nTier">甲族</span>
                  </div>
                  <dl className="mt-3 grid grid-cols-[72px_1fr] gap-y-2 text-[14px]">
                    <dt className="text-ink-400">宗族</dt>
                    <dd id="nRoot" />
                    <dt className="text-ink-400">居处</dt>
                    <dd id="nSeat" />
                    <dt className="text-ink-400">家风</dt>
                    <dd id="nFeng" />
                    <dt className="text-ink-400">掌故</dt>
                    <dd className="text-ink-600" id="nNote" />
                  </dl>
                  <div className="mt-4 p-3 border-l-4 border-zhu bg-zhu/5 text-[15px] leading-relaxed" id="nIdent" />
                  <p className="mt-3 text-[12px] text-ink-400 leading-relaxed">侨姓：永嘉之乱后随晋室南渡的北方士族；吴姓：江东本土旧族。二者同为士族，而侨姓居朝廷枢要，吴姓多据乡里庄园。</p>
                </div>
              </div>
              <div className="mt-4 flex gap-3">
                <button className="px-5 py-2.5 border border-ink/40 rounded-[3px] hover:bg-ink/5 flex items-center gap-2" id="btnReNatal" onClick={legacy("rollNatal()")}>
                  <iconify-icon icon="mdi:dice-5-outline" />
                  再掣一签
                </button>
                <button className="px-7 py-2.5 bg-ink text-paper-light rounded-[3px] tracking-[0.2em] hover:bg-ink-800 flex items-center gap-2" onClick={legacy("toAttr()")}>
                  <iconify-icon icon="mdi:tune-variant" />
                  定才 · 分配属性
                </button>
              </div>
            </div>
            {/* 步 1.2：定才（属性自定义） */}
            <div className="hidden absolute inset-0 flex-col" id="step-a">
              <p className="text-[13px] tracking-[0.4em] text-zhu">其三 · 定才</p>
              <div className="flex items-baseline gap-4 mt-1">
                <h2 className="font-kai text-[34px]">分配入府底数</h2>
                <span className="text-[14px] text-ink-600" id="aRoute" />
                <span className="ml-auto text-[14px]">
                  {"余点 "}
                  <b className="text-zhu text-[22px]" id="aPts">0</b>
                </span>
              </div>
              <p className="mt-1 text-[12px] text-ink-400 leading-relaxed">规则：每项最多加 5 点、最多减 3 点；减点退回点数，总点数不可超支。每点折合威望/贤名/宠爱/阿家/人际 3，或私库 40 缗。闺阁岁时与婚配门第还会在此基础上增减。</p>
              <div className="mt-3 flex-1 min-h-0 flex flex-col gap-2 overflow-y-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden" id="aList" />
              <div className="mt-4 flex gap-3">
                <button className="px-5 py-2.5 border border-ink/40 rounded-[3px] hover:bg-ink/5 flex items-center gap-2" onClick={legacy("resetAttr()")}>
                  <iconify-icon icon="mdi:restore" />
                  复原
                </button>
                <button className="px-7 py-2.5 bg-ink text-paper-light rounded-[3px] tracking-[0.2em] hover:bg-ink-800 flex items-center gap-2 disabled:opacity-40" id="btnAttr" onClick={legacy("confirmAttr()")}>
                  <iconify-icon icon="mdi:flower-tulip-outline" />
                  确认 · 入闺阁
                </button>
              </div>
            </div>
            {/* 步 1.5：闺阁岁时 */}
            <div className="hidden absolute inset-0 flex-col" id="step-g">
              <p className="text-[13px] tracking-[0.4em] text-zhu" id="guiAt">其四 · 闺阁岁时</p>
              <h2 className="font-kai text-[34px] mt-1" id="guiHead">女师入府</h2>
              <div className="mt-2 flex items-center gap-2 text-[12px] text-ink-600" id="guiDots" />
              <div className="mt-3 flex-1 min-h-0 flex gap-4">
                <div className="flex-1 min-w-0 bg-paper-light/80 border border-ink/10 rounded-[4px] px-6 py-5 overflow-y-auto overflow-x-hidden [scrollbar-width:none] [&::-webkit-scrollbar]:hidden flex flex-col gap-3" id="guiBox" />
                <div className="w-[200px] shrink-0 bg-ink text-paper-light rounded-[4px] p-4 flex flex-col gap-2 text-[13px]" id="guiStat" />
              </div>
              <div className="mt-4 grid grid-cols-2 gap-3" id="guiOpts" />
              <div className="mt-4 hidden items-center gap-4" id="guiNextRow">
                <button className="px-8 py-2.5 bg-ink text-paper-light rounded-[3px] tracking-[0.2em] hover:bg-ink-800 flex items-center gap-2" onClick={legacy("guiNext()")}>
                  <iconify-icon icon="mdi:feather" />
                  <span id="guiNextText">续 · 又一岁</span>
                </button>
                <p className="text-[12px] text-ink-400 leading-relaxed">闺中所积，将化为入府后女君的威望、贤名与人情起点</p>
              </div>
            </div>
            {/* 步 2：冰人说亲 */}
            <div className="hidden absolute inset-0 flex-col" id="step-2">
              <p className="text-[13px] tracking-[0.4em] text-zhu">其五 · 冰人说亲</p>
              <h2 className="font-kai text-[34px] mt-1">及笄之年，冰人登门议婚</h2>
              <div className="mt-4 grid grid-cols-[1fr_1fr] gap-4 flex-1 min-h-0">
                <div className="bg-paper-light/80 border border-ink/10 rounded-[4px] p-5 flex flex-col min-h-0">
                  <div className="flex items-center gap-4">
                    <div className="w-[72px] h-[72px] rounded-full bg-dai grid place-items-center shrink-0"><span className="font-kai text-[40px] text-paper-light" id="hSur">谢</span></div>
                    <div>
                      <p className="font-kai text-[24px]" id="hTitle">陈郡谢氏</p>
                      <p className="text-[13px] text-ink-400">
                        <span id="hType">侨姓</span>
                        {" · "}
                        <span id="hTier">甲族</span>
                      </p>
                    </div>
                  </div>
                  <p className="mt-3 text-[14px]" id="hRoot" />
                  <p className="mt-1 text-[13px] text-ink-600" id="hFeng" />
                  <div className="mt-4 pt-3 border-t border-dashed border-ink/20 text-[14px] leading-relaxed">
                    <p className="text-ink-400 text-[12px] tracking-widest">所议郎君</p>
                    <p className="mt-1" id="lordInfo" />
                  </div>
                </div>
                <div className="flex flex-col gap-3 min-h-0">
                  <div className="flex-1 bg-ink text-paper-light rounded-[4px] p-5 relative overflow-hidden">
                    <iconify-icon className="absolute top-2 right-3 text-[48px] text-paper/10" icon="mdi:format-quote-open" />
                    <p className="text-[12px] tracking-[0.3em] text-paper-dark/70">冰人之言</p>
                    <p className="mt-2 text-[15px] leading-[1.9] font-kai" id="matchWord" />
                  </div>
                  <div className="bg-paper-light/80 border border-ink/10 rounded-[4px] p-4">
                    <p className="text-[12px] text-ink-400">门户相当</p>
                    <div className="flex items-center gap-3 mt-1">
                      <div className="flex-1 h-2 bg-ink/10 rounded-full overflow-hidden">
                        <div className="h-full bg-zhu rounded-full w-[60%] transition-all duration-700" id="matchBar" />
                      </div>
                      <b className="text-zhu text-[15px]" id="matchVal">中上</b>
                    </div>
                    <p className="mt-2 text-[12px] text-ink-600 leading-relaxed" id="matchNote" />
                  </div>
                </div>
              </div>
              <div className="mt-4 flex gap-3 items-center">
                <button className="px-5 py-2.5 border border-ink/40 rounded-[3px] hover:bg-ink/5 flex items-center gap-2" id="btnReHouse" onClick={legacy("rollHouse()")}>
                  <iconify-icon icon="mdi:account-switch-outline" />
                  {"辞婚另议（余 "}
                  <b id="houseLeft">2</b>
                  {" 次）"}
                </button>
                <button className="px-7 py-2.5 bg-zhu text-paper-light rounded-[3px] tracking-[0.2em] hover:bg-zhu-light" onClick={legacy("toRites()")}>允婚 · 行六礼</button>
              </div>
            </div>
            {/* 步 3：开局剧情 · 六礼于归 */}
            <div className="hidden absolute inset-0 flex-col" id="step-3">
              <p className="text-[13px] tracking-[0.4em] text-zhu" id="storyAt">永和二年 · 春</p>
              <h2 className="font-kai text-[34px] mt-1" id="storyHead">雁至中堂</h2>
              <div className="mt-4 flex-1 min-h-0 bg-paper-light/80 border border-ink/10 rounded-[4px] px-7 py-5 overflow-y-auto overflow-x-hidden [scrollbar-width:none] [&::-webkit-scrollbar]:hidden flex flex-col gap-3" id="storyBox" />
              <div className="mt-4 flex items-center gap-4">
                <button className="px-8 py-2.5 bg-ink text-paper-light rounded-[3px] tracking-[0.2em] hover:bg-ink-800 flex items-center gap-2" id="btnRite" onClick={legacy("nextRite()")}>
                  <iconify-icon icon="mdi:feather" />
                  <span id="btnRiteText">续 读</span>
                </button>
                <p className="text-[12px] text-ink-400 leading-relaxed" id="riteNote" />
              </div>
            </div>
            {/* 步 4：新妇入府 */}
            <div className="hidden absolute inset-0 flex-col" id="step-4">
              <p className="text-[13px] tracking-[0.4em] text-zhu">其七 · 新妇入府</p>
              <h2 className="font-kai text-[34px] mt-1">
                {"永和二年孟冬，你已是 "}
                <span className="text-zhu" id="sumMe">王氏</span>
                {" 女君"}
              </h2>
              <p className="mt-3 text-[15px] leading-[1.9] text-ink-600" id="sumIntro" />
              <div className="mt-4 grid grid-cols-6 gap-2">
                <div className="p-3 rounded-[4px] bg-paper-light/80 border border-ink/10">
                  <p className="text-[12px] text-ink-400">北堂 · 阿家</p>
                  <p className="font-semibold mt-1" id="sumJia">庾氏太夫人</p>
                  <p className="text-[12px] text-ink-600 mt-1 leading-snug">寡居，治家甚严，日日盼抱长孙</p>
                </div>
                <div className="contents" id="sumPeople" />
              </div>
              <p className="mt-3 p-3 rounded-[4px] bg-ink/5 border border-ink/15 text-[13px] leading-relaxed" id="sumRoute" />
              <div className="mt-3 p-3 rounded-[4px] bg-zhu/5 border border-zhu/30 text-[14px] leading-relaxed">
                <b className="text-zhu">子嗣：</b>
                府中子嗣情况复杂，入府后将逐步展开。
              </div>
              <p className="mt-2 text-[13px] text-ink-600 leading-relaxed" id="sumGui" />
              <pre className="mt-2 p-2 text-[11px] whitespace-pre-wrap bg-ink/5 border border-dashed border-ink/30 text-ink-600" id="sumDebug" style={{ display: 'none' }} />
              <div className="mt-auto flex items-center gap-4">
                <a className="px-8 py-3 bg-zhu text-paper-light text-[17px] tracking-[0.3em] rounded-[3px] shadow-md hover:bg-zhu-light flex items-center gap-2" href="#/mansion">
                  <iconify-icon icon="mdi:gate" />
                  入府 · 主中馈
                </a>
                {' '}
                <a className="px-5 py-3 border border-ink/30 text-[14px] rounded-[3px] hover:bg-ink/5 flex items-center gap-1" href="#/chronicle">
                  <iconify-icon icon="mdi:script-text-outline" />
                  家族纪事
                </a>
                {' '}
                
              </div>
            </div>
          </div>
        </section>
      </div>
    </LegacyPage>
  );
}
