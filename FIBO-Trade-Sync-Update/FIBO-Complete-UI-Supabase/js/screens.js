/* =====================================================
   screens.js - WHAT THE USER SEES
   Start, Menu, Learn, Trade, Create and Automate screens + button actions
   ===================================================== */

// ── RENDER ──────────────────────────────────────────────
// Draws the current screen. Every screen is a function that returns HTML text
function render() {
  const app = document.getElementById('app');
  if (currentScreen === 'start') app.innerHTML = renderStart();
  else if (currentScreen === 'menu') app.innerHTML = renderMenu();
  else if (currentScreen === 'learn') app.innerHTML = renderLearn();
  else if (currentScreen === 'trade') app.innerHTML = renderTrade();
  else if (currentScreen === 'terminal') app.innerHTML = renderTerminal();
  else if (currentScreen === 'create') app.innerHTML = renderCreate();
  else if (currentScreen === 'automate') app.innerHTML = renderAutomate();
  bindEvents();
  if (currentScreen === 'terminal') {
    mountTerminalChart();
  } else {
    disposeTerminalChart();
    if (currentScreen === 'trade') charts = {};
  }
  if (currentScreen !== 'trade' && currentScreen !== 'terminal') charts = {};
  if (currentScreen === 'create' && draft.step === 2 && draft.res) drawChart('bt_chart', draft.res.eq.length > 1 ? draft.res.eq : [10000, 10000], '#22d3ee');
}

function go(screen) {
  currentScreen = screen;
  window.scrollTo(0, 0);
  render();
}


// ── SCREENS ─────────────────────────────────────────────
function renderStart() {
  return `
  <div class="page-center">
    <div style="text-align:center;max-width:420px;animation:fadeUp 0.8s ease;">
      
      <h1 style="font-size:56px;font-weight:900;background:#f59e0b;-webkit-background-clip:text;-webkit-text-fill-color:transparent;margin-bottom:8px;">FIBO</h1>
      <p style="color:#64748b;font-size:15px;margin-bottom:28px;">Learn, practice and automate trading on live market data</p>
      <div style="display:flex;justify-content:center;gap:16px;margin-bottom:28px;">
        ${[['Au','Gold','#f59e0b'],['FX','Forex','#3b82f6'],['₿','Crypto','#f97316']].map(([ic,lb,cl])=>`
        <div>
          <div style="width:60px;height:60px;border-radius:16px;background:${cl}18;border:1.5px solid ${cl}44;display:flex;align-items:center;justify-content:center;font-size:26px;margin:0 auto 6px;">${ic}</div>
          <div style="font-size:11px;color:${cl};font-weight:600;">${lb}</div>
        </div>`).join('')}
      </div>
      <div style="display:grid;grid-template-columns:1fr 1fr 1fr;gap:10px;margin-bottom:32px;">
        ${[['3','Markets'],['6','Strategy types'],['$0','Real money']].map(([v,l])=>`
        <div style="background:rgba(255,255,255,0.03);border:1px solid #1e293b;border-radius:12px;padding:14px 8px;">
          <div style="font-size:24px;font-weight:800;">${v}</div>
          <div style="font-size:11px;color:#475569;">${l}</div>
        </div>`).join('')}
      </div>
      <button class="btn" onclick="go('menu')" style="background:#f59e0b;border-radius:16px;padding:16px 52px;font-size:18px;font-weight:800;color:#020617;letter-spacing:0.5px;">Start</button>
      <p style="color:#64748b;font-size:12px;line-height:1.7;margin-top:18px;">Live market prices, practice money only. Not financial advice.</p>
    </div>
  </div>`;
}

function renderMenu() {
  const items = [
    {id:'learn',icon:'',label:'Learn',color:'#3b82f6',desc:'41 lessons, videos, examples, practice tasks and quizzes'},
    {id:'trade',icon:'',label:'Trade',color:'#22d3ee',desc:'Practice buy and sell trades on live market charts'},
    {id:'create',icon:'',label:'Create',color:'#a78bfa',desc:'Write a rule, backtest it, save it'},
    {id:'automate',icon:'',label:'Automate',color:'#f97316',desc:'Start, pause and monitor paper-trading strategy bots'},
  ];
  return `
  <div class="page-center">
    <div style="width:100%;max-width:480px;">
      <div class="fibo-userbar">
        <div class="fibo-user-email">Signed in as <strong>${fiboUser?.email || "User"}</strong><small style="display:block;color:${typeof fiboCloudSyncReady!=='undefined'&&fiboCloudSyncReady?'#4ade80':'#fbbf24'};margin-top:3px">${typeof fiboCloudSyncReady!=='undefined'&&fiboCloudSyncReady?'● Cloud sync connected':'● Cloud sync setup required'}</small></div>
        <button class="fibo-logout" onclick="fiboLogout()">Logout</button>
      </div>
      <div style="text-align:center;margin-bottom:32px;">
        
        <h2 style="font-size:28px;font-weight:900;background:#f59e0b;-webkit-background-clip:text;-webkit-text-fill-color:transparent;margin:6px 0 4px;">FIBO</h2>
        <p style="color:#475569;font-size:13px;">What would you like to do?</p>
      </div>
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:14px;">
        ${items.map(it=>`
        <div onclick="go('${it.id}')" style="background:rgba(15,23,42,0.95);border:1.5px solid ${it.color}33;border-radius:18px;padding:24px 16px;cursor:pointer;display:flex;flex-direction:column;gap:12px;transition:all 0.2s;"
          onmouseover="this.style.borderColor='${it.color}';this.style.background='${it.color}12'"
          onmouseout="this.style.borderColor='${it.color}33';this.style.background='rgba(15,23,42,0.95)'">
          
          <div>
            <div style="font-size:18px;font-weight:800;margin-bottom:4px;">${it.label}</div>
            <div style="font-size:12px;color:#64748b;line-height:1.4;">${it.desc}</div>
          </div>
          <div style="color:${it.color};font-size:12px;font-weight:600;">Open →</div>
        </div>`).join('')}
      </div>
    </div>
  </div>`;
}

function renderLearn() {
  const done = (() => { try { return JSON.parse(localStorage.getItem('fibo_learning_done') || '[]'); } catch(e) { return []; } })();
  const all = LEARN.reduce((n,t)=>n+t.lessons.length,0), pct = all ? Math.round(done.length/all*100) : 0;
  const videos = [
    {title:'Technical Analysis Complete Course for Beginners (Hindi)',by:'Simple Invest · Hindi',id:'V-MI1j2Riac',desc:'Candlesticks, support/resistance, trends, indicators, risk and trading psychology.'},
    {title:'Learn the Basics of Technical Indicators',by:'ICICI Direct',id:'TMiLPclfjZQ',desc:'RSI, MACD, ADX, Fibonacci, trend and moving averages.'}
  ];
  return `<div class="page fibo-learning-page"><div class="learn-wrap">
    <button class="back-btn" onclick="go('menu')">← Dashboard</button>
    <div class="learn-hero"><span class="fibo-eyebrow">FIBO ACADEMY · START FROM ZERO</span><h1>Learn trading the right way.</h1><p>Follow the modules in order. Learn the concept, see a worked example, complete the task, then practise it in the FIBO terminal.</p>
      <div class="learn-progress"><div><b>${done.length} / ${all}</b><span>lessons completed</span></div><div class="learn-progress-track"><i style="width:${pct}%"></i></div><strong>${pct}%</strong></div>
    </div>
    <div class="learn-path-grid"><div class="learn-path-card"><b>01 · Understand</b><span>Markets, orders, spreads and leverage</span></div><div class="learn-path-card"><b>02 · Read charts</b><span>Candles, trends and market structure</span></div><div class="learn-path-card"><b>03 · Build a method</b><span>Indicators, setups and confirmation</span></div><div class="learn-path-card"><b>04 · Protect capital</b><span>Position sizing, risk and journaling</span></div></div>
    <div class="learn-section-title"><div><span class="fibo-eyebrow">CURRICULUM</span><h2>Complete beginner course</h2></div><span>${LEARN.length} modules</span></div>
    ${LEARN.map((topic,ti)=>`<section class="learn-module"><button class="learn-module-head" onclick="toggleLearn('${topic.id}')"><span class="learn-module-number">${String(ti+1).padStart(2,'0')}</span><span class="learn-module-copy"><b>${topic.title}</b><small>${topic.lessons.length} lessons · ${topic.lessons[0]?.tag || 'Core concepts'}</small></span><span class="learn-module-count">${topic.lessons.filter((l,li)=>done.includes(topic.id+'_'+li)).length}/${topic.lessons.length}</span><span class="learn-chevron">${learnOpen===topic.id?'−':'+'}</span></button>
      ${learnOpen===topic.id?`<div class="learn-lessons">${topic.lessons.map((l,li)=>{const key=topic.id+'_'+li, isDone=done.includes(key);return `<article class="learn-lesson ${isDone?'is-done':''}"><div class="learn-lesson-top"><span class="learn-lesson-index">LESSON ${li+1}</span><span class="learn-tag">${l.tag}</span></div><h3>${l.t}</h3><p>${l.d}</p>${l.example?`<div class="learn-example"><b>Example</b><p>${l.example}</p></div>`:''}${l.task?`<div class="learn-task"><b>Try this</b><p>${l.task}</p></div>`:''}${l.warning?`<div class="learn-warning"><b>Common mistake</b><p>${l.warning}</p></div>`:''}<button class="learn-complete-btn" onclick="toggleLessonDone('${key}')">${isDone?'✓ Completed · Mark incomplete':'Mark lesson complete →'}</button></article>`}).join('')}</div>`:''}</section>`).join('')}
    <section class="learn-video-section"><div class="learn-section-title"><div><span class="fibo-eyebrow">WATCH & LEARN</span><h2>Video classroom</h2></div><span>External videos</span></div><p class="learn-muted">Videos are hosted by their original publishers. If an embed is blocked by your browser, use the Watch on YouTube link.</p><div class="learn-video-grid">${videos.map(v=>`<article class="learn-video-card"><div class="learn-video-frame"><iframe src="https://www.youtube-nocookie.com/embed/${v.id}" title="${v.title}" loading="lazy" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" allowfullscreen></iframe></div><div class="learn-video-copy"><span>${v.by}</span><h3>${v.title}</h3><p>${v.desc}</p><a href="https://www.youtube.com/watch?v=${v.id}" target="_blank" rel="noopener">Watch on YouTube ↗</a></div></article>`).join('')}</div>
      <div class="learn-resource-grid"><a href="https://zerodha.com/varsity/module/technical-analysis/" target="_blank" rel="noopener"><b>Zerodha Varsity</b><span>Free structured reading and video modules for technical analysis</span>Open course ↗</a><a href="https://www.cmegroup.com/education.html" target="_blank" rel="noopener"><b>CME Group Education</b><span>Market mechanics, futures, trade and risk management</span>Open learning ↗</a><a href="https://www.nism.ac.in/" target="_blank" rel="noopener"><b>NISM</b><span>Indian securities-market education and investor learning resources</span>Visit NISM ↗</a></div>
    </section>
    <section class="learn-quiz"><span class="fibo-eyebrow">KNOWLEDGE CHECK</span><h2>Quick beginner check</h2><p>Test the basics before moving to the terminal.</p><div id="learnQuizArea">${renderLearnQuiz()}</div></section>
    <div class="learn-disclaimer">Education only. No indicator or strategy guarantees a profit. Learn on the FIBO practice account first; understand the product, broker, fees and legal rules before considering real-money trading.</div>
  </div></div>`;
}
function renderLearnQuiz(){
 const qs=[['What does the spread represent?',['The broker’s profit guarantee','The difference between bid and ask','The daily high-low range'],1,'Spread is the gap between the price you can sell at (bid) and buy at (ask).'],['What does a stop-loss do?',['Limits planned loss if price moves against you','Guarantees a profitable trade','Predicts the next candle'],0,'A stop-loss is an exit instruction. Gaps, slippage and execution conditions can still affect the actual fill.'],['Does RSI above 70 automatically mean sell?',['Yes, always','No, strong trends can remain overbought','Only on Gold'],1,'Overbought is not a guaranteed reversal. Use context and confirmation.'],['What is risk/reward 1:2?',['Risk twice the possible reward','Potential reward is twice the planned risk','Win rate is 2%'],1,'For each ₹1 of planned risk, the target is ₹2. This does not mean the trade will reach target.'],['What should you do after a losing streak?',['Increase lot size to recover','Remove the stop loss','Pause and review the plan and risk'],2,'Avoid revenge trading. Review execution, drawdown and whether the strategy remains valid.']];
 return `<div class="learn-quiz-list">${qs.map((q,i)=>`<div class="learn-quiz-q"><b>${i+1}. ${q[0]}</b><div>${q[1].map((a,j)=>`<button class="learn-quiz-option" onclick="answerLearnQuiz(${i},${j})">${String.fromCharCode(65+j)}. ${a}</button>`).join('')}</div><p id="quiz_feedback_${i}" class="learn-quiz-feedback"></p></div>`).join('')}</div><button class="learn-quiz-reset" onclick="renderLearnQuizReset()">Reset quiz</button>`;
}
function answerLearnQuiz(i,j){const qs=[1,0,1,1,2],ex=['Spread is the gap between the price you can sell at (bid) and buy at (ask).','A stop-loss is an exit instruction. Gaps, slippage and execution conditions can still affect the actual fill.','Overbought is not a guaranteed reversal. Use context and confirmation.','For each ₹1 of planned risk, the target is ₹2. This does not mean the trade will reach target.','Avoid revenge trading. Review execution, drawdown and whether the strategy remains valid.'];const e=document.getElementById('quiz_feedback_'+i);if(e)e.textContent=(j===qs[i]?'Correct. ':'Not quite. ')+ex[i];}
function renderLearnQuizReset(){const e=document.getElementById('learnQuizArea');if(e)e.innerHTML=renderLearnQuiz();}
function toggleLessonDone(key){let done=[];try{done=JSON.parse(localStorage.getItem('fibo_learning_done')||'[]')}catch(e){};done=done.includes(key)?done.filter(x=>x!==key):[...done,key];localStorage.setItem('fibo_learning_done',JSON.stringify(done));saveAccount();render();}

function renderTrade() {
  return `
  <div class="page fibo-section-page">
    <div class="fibo-section-head">
      <button class="back-btn" onclick="go('menu')">← Dashboard</button>
      <div><span class="fibo-eyebrow">MARKET WORKSPACE</span><h2 class="title">Choose a market</h2>
      <p class="subtitle">Open a dedicated FIBO terminal to analyse candles and place practice orders.</p></div>
    </div>
    <div class="market-selector-grid">
      ${BOTS.map(bot => {
        const last = lastPrice(bot.id) || bot.base;
        const rsi = calcRSI(botData[bot.id] || []);
        const signal = getSignal(rsi);
        const info = marketFeedInfo(bot.id);
        return `<button class="market-select-card" onclick="terminalOpen('${bot.id}')" style="--market-accent:${bot.color}">
          <div class="market-select-top"><span class="market-symbol-icon">${bot.icon}</span><span class="market-live-pill"><i></i>${live[bot.id] ? 'LIVE DATA' : 'SIMULATED'}</span></div>
          <div class="market-select-name">${bot.pair}</div><div class="market-select-full">${marketLongName(bot.id)}</div>
          <div class="market-select-price" id="trade_price_${bot.id}">${fmtPrice(bot,last)}</div>
          <div class="market-select-bottom"><span>RSI ${rsi}</span><b style="color:${signal.color}">${signal.label}</b></div>
          <div class="market-select-source">${info}</div><span class="market-open-link">Open trading terminal ↗</span>
        </button>`;
      }).join('')}
    </div>
    <div class="practice-notice"><b>Practice environment</b><span>All orders use the virtual FIBO balance. No real-money trades are sent.</span></div>
  </div>`;
}

function renderCreate() {
  const d = draft, T = TYPES.find(t => t.id === d.type), labels = ['1. Pick a rule', '2. Set values', '3. Test and save'];
  const bar = `<div style="display:flex;gap:6px;margin-bottom:20px;">${labels.map((l, i) => `<div style="flex:1;font-size:12px;padding:8px 6px;text-align:center;border-radius:8px;color:${i <= d.step ? '#f8fafc' : '#475569'};border:1px solid ${i === d.step ? '#f59e0b' : '#1e293b'};">${l}</div>`).join('')}</div>`;
  const btn = (fn, l, st) => `<button class="btn" onclick="${fn}" style="flex:1;padding:12px;border-radius:10px;font-size:14px;font-weight:700;${st}">${l}</button>`;
  let body = '';
  if (d.step === 0) {
    body = TYPES.map(t => `<div onclick="pickType('${t.id}')" style="${card}margin-bottom:10px;cursor:pointer;border-color:${d.type === t.id ? '#f59e0b' : '#1e293b'};"><div style="font-weight:700;font-size:15px;">${t.name} <span style="font-size:11px;color:#64748b;font-weight:400;">${t.lvl}</span></div><div style="font-size:13px;color:#94a3b8;margin-top:4px;line-height:1.5;">${t.d}</div></div>`).join('');
    if (savedStrategies.length) body += `<div style="margin:22px 0 6px;font-size:12px;color:#64748b;">Saved strategies</div>` + savedStrategies.map((x, i) => `<div style="${card}margin-bottom:6px;padding:10px 14px;display:flex;justify-content:space-between;font-size:13px;"><span>${x.name} · ${BOTS.find(b => b.id === x.market).pair}</span><button class="btn" onclick="delStrat(${i})" style="background:none;color:#f87171;font-size:12px;">Delete</button></div>`).join('');
  }
  if (d.step === 1) {
    const f = (k, l, st) => `<label style="font-size:12px;color:#94a3b8;">${l}<input type="number" step="${st || 1}" value="${d[k]}" oninput="draft.${k}=+this.value" style="margin-top:4px;"/></label>`;
    body = `<div style="${card}"><div style="font-size:12px;color:#94a3b8;margin-bottom:6px;">Market</div><div style="display:flex;gap:8px;margin-bottom:14px;">${BOTS.map(b => `<button class="btn" onclick="draft.market='${b.id}';render()" style="flex:1;padding:9px;border-radius:8px;font-size:13px;font-weight:700;background:${d.market === b.id ? '#f59e0b' : '#1e293b'};color:${d.market === b.id ? '#020617' : '#cbd5e1'};">${b.pair}</button>`).join('')}</div>
      <label style="font-size:12px;color:#94a3b8;">Strategy name<input value="${d.name}" oninput="draft.name=this.value" placeholder="My ${T.name}" style="margin:4px 0 14px;"/></label>
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:12px;">${d.type === 'rsi' ? f('rsiBuy', 'Buy when RSI is below') + f('rsiSell', 'Sell when RSI is above') : d.type === 'ema' ? f('fast', 'Fast EMA period') + f('slow', 'Slow EMA period') : d.type === 'bollinger' ? f('bbPeriod', 'Band period') : d.type === 'breakout' ? f('breakoutLookback', 'Range lookback bars') : ''}${f('tp', 'Take profit (%)', 0.1)}${f('sl', 'Stop loss (%)', 0.1)}</div></div>`;
  }
  if (d.step === 2) {
    const r = d.res, cell = (l, v, c) => `<div class="stat"><div style="font-size:10px;color:#64748b;">${l}</div><div style="font-size:14px;font-weight:700;color:${c};">${v}</div></div>`;
    body = `<div style="${card}margin-bottom:14px;"><div style="font-weight:700;margin-bottom:6px;">${d.name || 'My ' + T.name} · ${BOTS.find(b => b.id === d.market).pair}</div><p style="font-size:13px;color:#94a3b8;line-height:1.6;">${explain(d)}</p></div>
      <div style="font-size:12px;color:#64748b;margin-bottom:6px;">Backtest: ${r.real ? 'last 500 real 1-hour candles from Binance' : '400 random practice candles (could not reach Binance)'}, $10,000 start, 1 lot per trade</div>
      <div style="display:grid;grid-template-columns:repeat(4,1fr);gap:8px;">${cell('Trades', r.n, '#f8fafc')}${cell('Win rate', r.n ? (r.wins / r.n * 100).toFixed(0) + '%' : '—', '#f8fafc')}${cell('Net P&L', (r.net >= 0 ? '+' : '') + money(r.net), r.net >= 0 ? '#4ade80' : '#f87171')}${cell('Max drawdown', money(r.dd), '#facc15')}</div>
      <canvas id="bt_chart" width="600" height="140" style="width:100%;height:140px;margin:12px 0;"></canvas>
      <p style="font-size:12px;color:#64748b;line-height:1.5;">${r.real ? 'This replays your rule on real past prices. Past results do not guarantee future results.' : 'Prices are randomly generated, so the result changes every run.'}</p>`;
  }
  const foot = `<div style="display:flex;gap:10px;margin-top:20px;">${d.step > 0 ? btn('createBack()', 'Back', 'background:#1e293b;color:#cbd5e1;') : ''}${d.step === 2 ? btn('rerun()', 'Run again', 'background:#1e293b;color:#cbd5e1;') : ''}${btn('createNext()', d.step === 2 ? 'Save and open Automate' : 'Continue', 'background:#f59e0b;color:#020617;')}</div>`;
  return shell('Create a strategy', 'Write a rule, test it on past-style data, then let a bot run it.', bar + body + foot);
}
function shell(title, subtitle, content) {
  return `<div class="page fibo-section-page"><div class="fibo-section-head"><button class="back-btn" onclick="go('menu')">← Dashboard</button><div><span class="fibo-eyebrow">FIBO WORKSPACE</span><h2 class="title">${title}</h2><p class="subtitle">${subtitle}</p></div></div><div class="fibo-content-shell">${content}</div></div>`;
}
function autoHTML() {
  const one = (key, name, st, sub, isCustom=false) => {
    const b=BOTS.find(x=>x.id===st.market); if(!b) return '';
    const closed=tradeLog.filter(t=>t.source==='bot' && t.strategyId===key);
    const openPos=positions.find(p=>p.source==='bot' && p.strategyId===key) || null;
    const pnl=closed.reduce((sum,t)=>sum+(Number(t.pnl)||0),0);
    const wins=closed.filter(t=>t.pnl>0).length, total=closed.length;
    const open=openPos?posPnl(openPos):0, on=!!activeBots[key];
    const status=!on?'Paused':openPos?`Paper position: ${openPos.side} · entry ${openPos.entry.toFixed(st.market==='forex'?4:2)} · unrealised ${open>=0?'+':''}${money(open)}`:'Monitoring the selected market for a rule signal';
    const winRate=total?(wins/total*100).toFixed(1)+'%':'—';
    return `<article class="auto-bot-card ${on?'bot-enabled':''}"><div class="auto-bot-top"><div class="auto-bot-ident"><span class="auto-bot-icon" style="--bot-color:${b.color}">${b.icon}</span><div><h3>${name}</h3><p>${b.pair} · ${sub} · ${isCustom?'Custom rule':'Built-in template'}</p></div></div><span class="auto-state ${on?'on':'off'}">${on?'RUNNING':'PAUSED'}</span></div><p class="auto-rule-description">${explain(st)}</p><div class="auto-metrics"><div><small>Closed trades</small><b>${total}</b></div><div><small>Win rate</small><b>${winRate}</b></div><div><small>Realised P&L</small><b class="${pnl>=0?'positive':'negative'}">${pnl>=0?'+':''}${money(pnl)}</b></div><div><small>Open P&L</small><b class="${open>=0?'positive':'negative'}">${open>=0?'+':''}${money(open)}</b></div></div><div class="auto-status-line"><span class="auto-status-dot ${on?'on':''}"></span>${status}</div><div class="auto-bot-actions"><button class="auto-toggle ${on?'pause':'start'}" onclick="toggleBot('${key}')">${on?'Pause bot':'Start paper bot'}</button>${isCustom?`<button class="auto-delete" onclick="deleteStrategyById('${key}')">Delete</button>`:''}</div></article>`;
  };
  const built=BOTS.map(b=>one(b.id,b.name,b.st,b.strat)).join('');
  const custom=savedStrategies.map(x=>one(x.id,x.name,x,(TYPES.find(t=>t.id===x.type)||{name:'Custom'}).name,true)).join('');
  const running=[...BOTS.map(b=>b.id),...savedStrategies.map(x=>x.id)].filter(id=>activeBots[id]).length;
  const history=tradeLog.filter(t=>t.source==='bot').slice(0,20).map(t=>`<div class="terminal-position-row"><span><b>${t.side}</b> ${marketDisplaySymbol(t.id)}</span><span>${t.strategyName||'Paper bot'}</span><span>${new Date(t.closedAt||t.openedAt).toLocaleString()}</span><b class="${t.pnl>=0?'positive':'negative'}">${t.pnl>=0?'+':''}${money(t.pnl)}</b></div>`).join('');
  return `<div class="auto-summary"><div><span>BOT CONTROL CENTRE</span><h3>Paper automation</h3><p>${running} of ${BOTS.length+savedStrategies.length} bots enabled</p></div><div class="auto-global-actions"><button onclick="setAllBots(true)">Start all</button><button onclick="setAllBots(false)">Pause all</button></div></div><div class="auto-risk-note"><b>Practice mode only</b><span>Bot entries are now recorded in the shared FIBO trade ledger. Bots still run only while this browser session is open and use simulated execution.</span></div><div class="auto-subhead"><h3>Built-in strategy bots</h3><span>3 templates</span></div>${built}<div class="auto-subhead"><h3>Your custom strategies</h3><span>${savedStrategies.length} saved</span></div>${custom||`<div class="auto-empty"><b>No custom strategies yet</b><p>Build a rule in Create, run a historical test and save it here.</p><button onclick="go('create')">Create a strategy →</button></div>`}<div class="auto-subhead"><h3>Bot trade history</h3><span>${tradeLog.filter(t=>t.source==='bot').length} closed trades</span></div><div class="terminal-position-table">${history||'<div class="terminal-empty">Bot trades will appear here after a strategy opens and closes a paper position.</div>'}</div><div class="auto-footer-actions"><button onclick="go('create')">＋ Build / edit strategy</button><button onclick="go('learn')">Review strategy lessons</button></div>`;
}
function renderAutomate() { return shell('Automate', 'Configure, start and monitor rule-based paper trading bots.', `<div id="autolist">${autoHTML()}</div><p class="auto-footnote">Trade records and practice-account state sync to your signed-in FIBO account through Supabase after database setup. Bots run only while an app session is active; do not run the same bot on multiple devices simultaneously.</p>`); }
function refreshAuto() { const e=document.getElementById('autolist'); if(e)e.innerHTML=autoHTML(); }
function setAllBots(enabled){BOTS.forEach(b=>activeBots[b.id]=enabled);savedStrategies.forEach(s=>activeBots[s.id]=enabled);saveAccount();render();}
function deleteStrategyById(id){const i=savedStrategies.findIndex(s=>s.id===id);if(i>=0)delStrat(i);}
function resetBotStats(id){delete runners[id];if(BOTS.some(b=>b.id===id))botTrades[id]=[];render();}


// ── EVENTS / INTERACTIONS ────────────────────────────────
function bindEvents() {}

function toggleLearn(id) {
  learnOpen = learnOpen === id ? null : id;
  render();
}

function pickType(t) { draft.type = t; render(); }
function createBack() { draft.step--; render(); }
async function rerun() { draft.res = await backtest(draft); render(); }
function persist() { try { localStorage.setItem('fibo_strats', JSON.stringify(savedStrategies)); } catch (e) {} saveAccount(); }
async function createNext() {
  if (draft.step === 0 && !draft.type) return;
  if (draft.step === 1) draft.res = await backtest(draft);
  if (draft.step < 2) { draft.step++; render(); return; }
  const T = TYPES.find(t => t.id === draft.type);
  const x = {...draft, id: 's' + Date.now(), name: draft.name || 'My ' + T.name}; delete x.res; delete x.step;
  savedStrategies.push(x); activeBots[x.id] = true; persist(); draft = newDraft(); go('automate');
}
function delStrat(i) { delete activeBots[savedStrategies[i].id]; savedStrategies.splice(i, 1); persist(); render(); }
function toggleBot(id) { activeBots[id] = !activeBots[id]; saveAccount(); render(); }



/* =====================================================
   FIBO LOGIN AND REGISTRATION SCREENS
   ===================================================== */

function showLogin() {
  authPage = "login";
  renderLogin();
}

function showRegister() {
  authPage = "register";
  renderLogin();
}

function renderLogin() {
  const app = document.getElementById("app");
  const isRegister = authPage === "register";

  app.innerHTML = `
    <main class="auth-page">
      <section class="auth-card">
        <div class="auth-logo">FIBO</div>
        <p class="auth-tagline">YOUR TRADING. YOUR STRATEGY. YOUR GROWTH.</p>
        <h1>${isRegister ? "Create your account" : "Welcome back"}</h1>
        <p class="auth-description">
          ${isRegister
            ? "Create your personal FIBO account to access your trading workspace."
            : "Log in to continue to your FIBO trading workspace."}
        </p>

        <div id="authMessage" class="auth-message" aria-live="polite"></div>

        ${isRegister ? `
          <label for="authName">Full name</label>
          <input id="authName" type="text" autocomplete="name" placeholder="Enter your full name" />
        ` : ""}

        <label for="authEmail">Email address</label>
        <input id="authEmail" type="email" autocomplete="email" placeholder="you@example.com" />

        <label for="authPassword">Password</label>
        <input id="authPassword" type="password"
          autocomplete="${isRegister ? "new-password" : "current-password"}"
          placeholder="${isRegister ? "At least 8 characters" : "Enter your password"}" />

        ${!isRegister ? `
          <button class="auth-link auth-forgot" type="button" onclick="handleFiboForgotPassword()">Forgot password?</button>
        ` : ""}

        <button id="authSubmit" class="auth-submit" type="button" onclick="handleFiboAuthSubmit()">
          ${isRegister ? "Create account" : "Login"}
        </button>

        <p class="auth-switch">
          ${isRegister
            ? `Already have an account? <button type="button" onclick="showLogin()">Login</button>`
            : `New to FIBO? <button type="button" onclick="showRegister()">Create an account</button>`}
        </p>
        <p class="auth-footer">FIBO · Practice trading only · No real-money orders</p>
      </section>
    </main>
  `;

  // Allow Enter to submit the form.
  const passwordInput = document.getElementById("authPassword");
  if (passwordInput) {
    passwordInput.addEventListener("keydown", event => {
      if (event.key === "Enter") handleFiboAuthSubmit();
    });
  }
}

async function handleFiboAuthSubmit() {
  const email = document.getElementById("authEmail")?.value || "";
  const password = document.getElementById("authPassword")?.value || "";

  if (authPage === "register") {
    const name = document.getElementById("authName")?.value || "";
    await fiboRegister(name, email, password);
  } else {
    await fiboLogin(email, password);
  }
}

async function handleFiboForgotPassword() {
  const email = document.getElementById("authEmail")?.value || "";
  await fiboForgotPassword(email);
}
