/* ==========================================================
   FIBO TERMINAL — separate market workspace
   Candles/prices use Binance public market data with a clear
   simulated fallback. All orders are virtual practice orders.
   ========================================================== */
let terminalMarket = 'gold';
let terminalPositionTab = 'open';
let terminalHistoryFilter = 'all';
let terminalSearch = '';
let terminalChartInstance = null;
let terminalCandleSeries = null;
let terminalFibLines = [];
let terminalResizeObserver = null;
let terminalPending = [];

function marketLongName(id) {
  return ({gold:'Gold · PAX Gold proxy',forex:'Euro / US Dollar proxy',crypto:'Bitcoin · USDT'})[id] || id;
}
function marketFeedInfo(id) {
  return ({gold:'Binance PAXGUSDT · gold-backed token proxy',forex:'Binance EURUSDT · indicative EUR/USD proxy',crypto:'Binance BTCUSDT · spot market'})[id] || 'Market data';
}
function marketDisplaySymbol(id) {
  return ({gold:'XAUUSD',forex:'EURUSD',crypto:'BTCUSD'})[id] || id.toUpperCase();
}
function terminalPrice(id) {
  const bot = BOTS.find(x => x.id === id);
  return bot ? fmtPrice(bot, lastPrice(id) || bot.base) : '—';
}
function terminalOpen(id) {
  terminalMarket = BOTS.some(b => b.id === id) ? id : 'gold';
  currentScreen = 'terminal';
  terminalPositionTab = 'open';
  render();
  loadTerminalCandles(terminalMarket);
}
function terminalBack() { currentScreen = 'trade'; render(); }
function terminalSelect(id) {
  if (!BOTS.some(b => b.id === id)) return;
  terminalMarket = id;
  render();
  loadTerminalCandles(id);
}
function terminalSetTab(tab) { terminalPositionTab = tab; updateTerminalPositions(); }
function terminalSetHistoryFilter(filter) { terminalHistoryFilter = filter; updateTerminalPositions(); }
function terminalSetSearch(value) {
  terminalSearch = value || '';
  const q = terminalSearch.toLowerCase();
  document.querySelectorAll('.terminal-watch-row').forEach(row => {
    row.style.display = row.dataset.search.includes(q) ? 'grid' : 'none';
  });
}
function terminalSetLots(value) {
  const n = Math.max(0.01, Math.min(100, Number(value) || 0.01));
  lots = Math.round(n * 100) / 100;
  const el = document.getElementById('terminalLots'); if (el) el.value = lots;
  saveAccount();
}
function terminalNudgeLots(delta) {
  terminalSetLots((Number(document.getElementById('terminalLots')?.value) || lots) + delta);
}
function terminalPlace(side) {
  const lotEl = document.getElementById('terminalLots');
  const slEl = document.getElementById('terminalSL');
  const tpEl = document.getElementById('terminalTP');
  terminalSetLots(lotEl?.value || lots);
  slAmt = Math.max(0, Number(slEl?.value) || 0);
  tpAmt = Math.max(0, Number(tpEl?.value) || 0);
  openTrade(terminalMarket, side);
  saveAccount();
  terminalPositionTab = 'open';
  updateTerminalPositions();
  updateTerminalStats();
  const msg = document.getElementById('terminalToast');
  if (msg) { msg.textContent = `${side} ${marketDisplaySymbol(terminalMarket)} practice order opened`; msg.classList.add('show'); setTimeout(() => msg.classList.remove('show'), 2400); }
}
function terminalClose(uid) {
  closeTrade(Number(uid), 'Manual close');
  updateTerminalPositions(); updateTerminalStats();
}
function terminalReset() {
  if (!confirm('Reset the FIBO practice account to $10,000 and close all open positions?')) return;
  resetAccount(); terminalPositionTab = 'open';
  render();
}
function terminalToggleFib() { showFib = !showFib; render(); }
async function terminalChangeTimeframe(tf) {
  timeframe = tf;
  saveAccount();
  const label = document.getElementById('terminalChartStatus');
  if (label) label.textContent = 'Loading ' + tf + ' candles…';
  await loadTerminalCandles(terminalMarket, tf);
  render();
}
async function loadTerminalCandles(id, tf = timeframe) {
  const symbol = SYMS[id];
  if (!symbol) return;
  try {
    const response = await fetch(API + 'klines?symbol=' + encodeURIComponent(symbol) + '&interval=' + encodeURIComponent(tf) + '&limit=160');
    if (!response.ok) throw new Error('Market data request failed');
    const rows = await response.json();
    if (!Array.isArray(rows) || rows.length < 20) throw new Error('Not enough candles returned');
    candles[id] = rows.map(k => ({time:Math.floor(k[0]/1000),open:+k[1],high:+k[2],low:+k[3],close:+k[4]}));
    botData[id] = candles[id].slice(-50).map(c => c.close);
    const bot = BOTS.find(b => b.id === id);
    bot.base = botData[id][botData[id].length - 1];
    live[id] = {...(live[id] || {}), price:bot.base, t:Date.now()};
    if (currentScreen === 'terminal' && terminalMarket === id) {
      mountTerminalChart(); updateTerminalHeader();
    }
  } catch (error) {
    if (!candles[id] || !candles[id].length) seedCandles(id);
    const status = document.getElementById('terminalChartStatus');
    if (status) status.textContent = 'SIMULATED FALLBACK · live feed unavailable';
    if (currentScreen === 'terminal' && terminalMarket === id) mountTerminalChart();
  }
}
function disposeTerminalChart() {
  charts = {};
  if (terminalResizeObserver) { try { terminalResizeObserver.disconnect(); } catch (_) {} terminalResizeObserver = null; }
  if (terminalChartInstance) {
    try { terminalChartInstance.remove(); } catch (_) {}
  }
  terminalChartInstance = null; terminalCandleSeries = null; terminalFibLines = [];
}
function mountTerminalChart() {
  const el = document.getElementById('terminalChart');
  if (!el) return;
  disposeTerminalChart();
  if (!window.LightweightCharts) {
    el.innerHTML = '<div class="chart-warning">Candlestick chart library is unavailable. Reconnect to the internet and refresh.</div>';
    return;
  }
  const cs = candles[terminalMarket] || [];
  if (!cs.length) { el.innerHTML = '<div class="terminal-chart-loading">Loading candles…</div>'; return; }
  terminalChartInstance = LightweightCharts.createChart(el, {
    width:el.clientWidth, height:el.clientHeight,
    layout:{background:{type:'solid',color:'#080d17'},textColor:'#9aa8bd',fontFamily:'Inter,system-ui,sans-serif'},
    grid:{vertLines:{color:'#172131'},horzLines:{color:'#172131'}},
    rightPriceScale:{borderColor:'#273449'},
    timeScale:{borderColor:'#273449',timeVisible:true,secondsVisible:false},
    crosshair:{mode:1},
    handleScroll:true,handleScale:true
  });
  terminalCandleSeries = terminalChartInstance.addCandlestickSeries({
    upColor:'#16c784',downColor:'#ea3943',borderUpColor:'#16c784',borderDownColor:'#ea3943',wickUpColor:'#16c784',wickDownColor:'#ea3943'
  });
  terminalCandleSeries.setData(cs);
  charts[terminalMarket] = {ch:terminalChartInstance, sr:terminalCandleSeries, lines:[]};
  terminalChartInstance.timeScale().fitContent();
  if (showFib) terminalDrawFib();
  terminalResizeObserver = new ResizeObserver(entries => {
    if (!terminalChartInstance || !entries[0]) return;
    const r=entries[0].contentRect; terminalChartInstance.applyOptions({width:Math.max(300,r.width),height:Math.max(260,r.height)});
  });
  terminalResizeObserver.observe(el);
  const status = document.getElementById('terminalChartStatus');
  if (status) status.textContent = live[terminalMarket] ? 'LIVE MARKET DATA' : 'SIMULATED MARKET DATA';
}
function terminalDrawFib() {
  if (!terminalCandleSeries) return;
  terminalFibLines.forEach(line => { try { terminalCandleSeries.removePriceLine(line); } catch (_) {} });
  terminalFibLines=[];
  const f = fibOf(botData[terminalMarket] || [], terminalMarket);
  if (!f || !showFib) return;
  f.levels.forEach(level => {
    const golden = level.r === 0.5 || level.r === 0.618;
    terminalFibLines.push(terminalCandleSeries.createPriceLine({
      price:level.price,color:golden?'#f3b83f':'#65758b',lineWidth:golden?2:1,lineStyle:2,
      axisLabelVisible:true,title:(level.r*100).toFixed(1).replace('.0','')+'%'
    }));
  });
}
function renderTerminal() {
  const bot = BOTS.find(b => b.id === terminalMarket) || BOTS[0];
  const last = lastPrice(bot.id) || bot.base;
  const rsi = calcRSI(botData[bot.id] || []);
  const sig = getSignal(rsi);
  const fib = fibSignal(botData[bot.id] || [], bot.id);
  const marketRows = BOTS.filter(b => (b.pair + marketLongName(b.id)).toLowerCase().includes(terminalSearch.toLowerCase())).map(b => `
    <button class="terminal-watch-row ${b.id===terminalMarket?'active':''}" data-search="${(b.pair+' '+marketLongName(b.id)).toLowerCase()}" onclick="terminalSelect('${b.id}')">
      <span class="watch-icon" style="--market-accent:${b.color}">${b.icon}</span><span class="watch-name"><b>${b.pair}</b><small>${marketLongName(b.id)}</small></span>
      <span class="watch-price" id="terminal_watch_${b.id}">${terminalPrice(b.id)}</span>
    </button>`).join('');
  const open = positions.filter(p=>p.id===terminalMarket).reduce((sum,p)=>sum+posPnl(p),0);
  return `
  <main class="terminal-shell">
    <header class="terminal-topbar">
      <div class="terminal-brand"><span class="terminal-brand-mark">F</span><b>FIBO</b><small>TRADING TERMINAL</small></div>
      <nav class="terminal-nav"><button onclick="terminalBack()">Markets</button><button onclick="go('learn')">Learn</button><button onclick="go('create')">Create</button><button onclick="go('automate')">Automate</button></nav>
      <div class="terminal-user"><span class="terminal-connection"><i></i> Workspace</span><span class="terminal-email">${(fiboUser?.email || 'Trader').replace(/</g,'&lt;')}</span><button onclick="fiboLogout()">Logout</button></div>
    </header>
    <div class="terminal-main-grid">
      <aside class="terminal-watchlist">
        <div class="terminal-panel-heading"><b>Market Watch</b><span>3 symbols</span></div>
        <div class="terminal-search"><input type="search" placeholder="Search markets" oninput="terminalSetSearch(this.value)" value="${terminalSearch.replace(/"/g,'&quot;')}"></div>
        <div class="terminal-watch-columns"><span>SYMBOL</span><span>LAST PRICE</span></div>
        <div class="terminal-watch-list">${marketRows || '<div class="terminal-empty">No matching market</div>'}</div>
        <div class="terminal-watch-note">Prices supplied by public Binance market data. Gold and forex are indicative proxies.</div>
      </aside>
      <section class="terminal-center">
        <div class="terminal-instrument-head">
          <div><div class="terminal-instrument-name"><span class="instrument-icon" style="--market-accent:${bot.color}">${bot.icon}</span><div><b>${marketDisplaySymbol(bot.id)}</b><small>${marketLongName(bot.id)}</small></div><span class="terminal-market-badge" id="terminalDataBadge">${live[bot.id]?'LIVE':'SIMULATED'}</span></div>
          <div class="terminal-price-line"><strong id="terminalCurrentPrice">${fmtPrice(bot,last)}</strong><span id="terminalSignal" style="color:${sig.color}">${sig.label}</span><span class="terminal-rsi">RSI ${rsi}</span></div></div>
          <button class="terminal-back-mobile" onclick="terminalBack()">← Markets</button>
        </div>
        <div class="terminal-chart-toolbar">
          <div class="terminal-timeframes">${Object.keys(TIMEFRAMES).map(tf=>`<button class="${tf===timeframe?'active':''}" onclick="terminalChangeTimeframe('${tf}')">${tf.toUpperCase()}</button>`).join('')}</div>
          <button class="terminal-fib-toggle ${showFib?'active':''}" onclick="terminalToggleFib()">⌁ Fibonacci ${showFib?'ON':'OFF'}</button>
          <span id="terminalChartStatus">${live[bot.id]?'LIVE MARKET DATA':'SIMULATED MARKET DATA'}</span>
        </div>
        <div class="terminal-chart-area"><div id="terminalChart"></div></div>
        <div class="terminal-chart-foot"><span>FIBO chart workspace</span><span>${marketFeedInfo(bot.id)}</span></div>
        <section class="terminal-positions">
          <div class="terminal-position-tabs">
            <button class="${terminalPositionTab==='open'?'active':''}" onclick="terminalSetTab('open')">Open <b>${positions.length}</b></button>
            <button class="${terminalPositionTab==='pending'?'active':''}" onclick="terminalSetTab('pending')">Pending <b>${terminalPending.length}</b></button>
            <button class="${terminalPositionTab==='closed'?'active':''}" onclick="terminalSetTab('closed')">Closed <b>${tradeLog.length}</b></button>
            <span class="terminal-position-caption">Practice orders · ${marketDisplaySymbol(bot.id)}</span>
          </div>
          <div class="terminal-position-table" id="terminalPositionTable">${terminalPositionsHTML()}</div>
        </section>
      </section>
      <aside class="terminal-order-panel">
        <div class="terminal-panel-heading"><b>New Order</b><span class="terminal-demo-tag">DEMO</span></div>
        <div class="terminal-order-symbol"><span class="instrument-icon" style="--market-accent:${bot.color}">${bot.icon}</span><div><b>${marketDisplaySymbol(bot.id)}</b><small>${marketLongName(bot.id)}</small></div></div>
        <div class="terminal-quote-grid"><div><small>BID / SELL</small><b class="sell-price" id="terminalSellPrice">${fmtPrice(bot,last)}</b></div><div><small>ASK / BUY</small><b class="buy-price" id="terminalBuyPrice">${fmtPrice(bot,last)}</b></div></div>
        <label class="terminal-field-label" for="terminalLots">Volume <span>Lots</span></label>
        <div class="terminal-volume-control"><button onclick="terminalNudgeLots(-0.01)">−</button><input id="terminalLots" type="number" min="0.01" max="100" step="0.01" value="${lots}" onchange="terminalSetLots(this.value)"><button onclick="terminalNudgeLots(0.01)">+</button></div>
        <label class="terminal-field-label" for="terminalSL">Stop loss <span>USD P/L</span></label><input class="terminal-risk-input" id="terminalSL" type="number" min="0" step="1" value="${slAmt}" placeholder="0 = disabled">
        <label class="terminal-field-label" for="terminalTP">Take profit <span>USD P/L</span></label><input class="terminal-risk-input" id="terminalTP" type="number" min="0" step="1" value="${tpAmt}" placeholder="0 = disabled">
        <div class="terminal-order-actions"><button class="terminal-sell-button" onclick="terminalPlace('SELL')"><small>SELL</small><b id="terminalSellButtonPrice">${fmtPrice(bot,last)}</b></button><button class="terminal-buy-button" onclick="terminalPlace('BUY')"><small>BUY</small><b id="terminalBuyButtonPrice">${fmtPrice(bot,last)}</b></button></div>
        <div class="terminal-order-hint">Orders use the displayed practice price. SL/TP are virtual USD P/L exits; set 0 to disable them.</div>
        <div class="terminal-mini-stats"><div><span>RSI</span><b>${rsi}</b></div><div><span>Fibonacci</span><b style="color:${fib.color}">${fib.label.includes('Golden zone')?'Golden zone':'Tracking'}</b></div></div>
        <button class="terminal-reset-button" onclick="terminalReset()">Reset practice account</button>
      </aside>
    </div>
    <footer class="terminal-account-bar" id="terminalAccountBar">${terminalStatsHTML()}</footer>
    <div id="terminalToast" class="terminal-toast" role="status"></div>
  </main>`;
}
function terminalPositionsHTML() {
  if (terminalPositionTab === 'pending') return terminalPending.length ? terminalPending.map(p=>`<div class="terminal-position-row"><span>${p.side} ${marketDisplaySymbol(p.id)}</span><span>Pending @ ${p.price}</span></div>`).join('') : '<div class="terminal-empty">No pending orders.</div>';
  if (terminalPositionTab === 'closed') {
    const filteredHistory=tradeLog.filter(p=>terminalHistoryFilter==='all' || (terminalHistoryFilter==='bot' ? p.source==='bot' : p.source!=='bot'));
    const rows=filteredHistory.map(p=>{
      const bot=BOTS.find(b=>b.id===p.id)||{pair:p.id};
      const source=p.source==='bot'?`BOT · ${p.strategyName||'Strategy'}`:'MANUAL';
      const when=p.closedAt?new Date(p.closedAt).toLocaleString():'—';
      return `<div class="terminal-position-row"><span><b>${p.side}</b> ${marketDisplaySymbol(p.id)}<small style="display:block;color:#94a3b8">${source} · ${p.reason||'Closed'}</small></span><span>${p.lots} lots</span><span>${fmtPrice(bot,p.entry)} → ${fmtPrice(bot,p.exit)}<small style="display:block;color:#94a3b8">${when}</small></span><b class="${p.pnl>=0?'positive':'negative'}">${p.pnl>=0?'+':''}${money(p.pnl)}</b></div>`;
    }).join('');
    const filters=`<div style="display:flex;gap:6px;padding:8px 0 10px;flex-wrap:wrap"><button class="btn" style="padding:5px 10px;font-size:11px" onclick="terminalSetHistoryFilter('all')">All (${tradeLog.length})</button><button class="btn" style="padding:5px 10px;font-size:11px" onclick="terminalSetHistoryFilter('manual')">Manual (${tradeLog.filter(p=>p.source!=='bot').length})</button><button class="btn" style="padding:5px 10px;font-size:11px" onclick="terminalSetHistoryFilter('bot')">Bots (${tradeLog.filter(p=>p.source==='bot').length})</button></div>`;
    return filters + (rows || '<div class="terminal-empty">No trades in this filter.</div>');
  }
  const rows=positions.map(p=>{
    const pnl=posPnl(p), source=p.source==='bot'?`BOT · ${p.strategyName||'Strategy'}`:'MANUAL';
    return `<div class="terminal-position-row"><span><b class="${p.side==='BUY'?'positive':'negative'}">${p.side}</b> ${marketDisplaySymbol(p.id)}<small style="display:block;color:#94a3b8">${source}</small></span><span>${p.lots} lots</span><span>Entry ${Number(p.entry).toFixed(p.id==='forex'?4:2)}</span><b class="${pnl>=0?'positive':'negative'}">${pnl>=0?'+':''}${money(pnl)}</b><button onclick="terminalClose(${p.uid})">Close</button></div>`;
  }).join('');
  return rows || '<div class="terminal-empty">No open positions. Use the order panel to place a practice trade.</div>';
}
function terminalStatsHTML() {
  const floating=positions.reduce((a,p)=>a+posPnl(p),0), equity=account.balance+floating;
  return `<div><small>BALANCE</small><b>${money(account.balance)}</b></div><div><small>EQUITY</small><b>${money(equity)}</b></div><div><small>FREE MARGIN</small><b>${money(equity)}</b></div><div><small>OPEN P/L</small><b class="${floating>=0?'positive':'negative'}">${floating>=0?'+':''}${money(floating)}</b></div><div><small>CLOSED P/L</small><b class="${account.balance>=10000?'positive':'negative'}">${money(account.balance-10000)}</b></div>`;
}
function updateTerminalPositions() {
  const el=document.getElementById('terminalPositionTable'); if(el) el.innerHTML=terminalPositionsHTML();
  document.querySelectorAll('.terminal-position-tabs button').forEach(b=>b.classList.toggle('active',b.textContent.toLowerCase().startsWith(terminalPositionTab)));
}
function updateTerminalStats() { const el=document.getElementById('terminalAccountBar'); if(el) el.innerHTML=terminalStatsHTML(); }
function updateTerminalHeader() {
  const b=BOTS.find(x=>x.id===terminalMarket); if(!b)return;
  const price=terminalPrice(terminalMarket);
  ['terminalCurrentPrice','terminalSellPrice','terminalBuyPrice','terminalSellButtonPrice','terminalBuyButtonPrice'].forEach(id=>{const el=document.getElementById(id);if(el)el.textContent=price;});
  const watch=document.getElementById('terminal_watch_'+terminalMarket);if(watch)watch.textContent=price;
  const badge=document.getElementById('terminalDataBadge');if(badge)badge.textContent=live[terminalMarket]?'LIVE':'SIMULATED';
  const rsi=calcRSI(botData[terminalMarket]||[]),sig=getSignal(rsi),sigEl=document.getElementById('terminalSignal');
  if(sigEl){sigEl.textContent=sig.label;sigEl.style.color=sig.color;}
}
function refreshTerminalUI(id) {
  if(currentScreen!=='terminal')return;
  const b=BOTS.find(x=>x.id===id); if(!b)return;
  const price=terminalPrice(id);
  const watch=document.getElementById('terminal_watch_'+id);if(watch)watch.textContent=price;
  if(id===terminalMarket){
    updateTerminalHeader(); updateTerminalStats();
    if(terminalCandleSeries && candles[id]?.length){
      const last=candles[id][candles[id].length-1];
      try { terminalCandleSeries.update(last); } catch(_) {}
    }
    updateTerminalPositions();
  }
}
