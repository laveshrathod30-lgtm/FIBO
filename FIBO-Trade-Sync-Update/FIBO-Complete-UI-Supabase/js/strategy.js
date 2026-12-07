/* =====================================================
   strategy.js - STRATEGY ENGINE
   Six rule families, backtesting and paper bots on the current price stream
   ===================================================== */

// ── STRATEGY ENGINE ─────────────────────────────────────
const TYPES = [
  {id:'rsi', name:'RSI reversal', lvl:'Beginner', d:'Momentum oscillator strategy. Look for stretched conditions, then confirm with market structure.'},
  {id:'ema', name:'EMA crossover', lvl:'Beginner', d:'Trend-following system using a fast and a slow exponential moving average.'},
  {id:'fib', name:'Fibonacci pullback', lvl:'Intermediate', d:'Wait for a pullback into a Fibonacci retracement zone in the direction of the prior swing.'},
  {id:'macd', name:'MACD momentum', lvl:'Intermediate', d:'Use the MACD line and signal line crossover to identify momentum shifts.'},
  {id:'bollinger', name:'Bollinger Band reversion', lvl:'Intermediate', d:'Test whether price returns toward its moving average after reaching an outer volatility band.'},
  {id:'breakout', name:'Range breakout', lvl:'Advanced', d:'Look for a close beyond the recent range high or low. False breakouts are common.'}
];
const card = 'background:#0f172a;border:1px solid #1e293b;border-radius:12px;padding:16px;';
let runners = {};
function newDraft() { return {step:0, type:null, market:'gold', name:'', rsiBuy:30, rsiSell:70, fast:5, slow:20, bbPeriod:20, breakoutLookback:20, sl:0.4, tp:0.8, res:null}; }
let draft = newDraft();
function ema(a, n) { const k = 2 / (n + 1); let e = a[0]; for (let i = 1; i < a.length; i++) e = a[i] * k + e * (1 - k); return e; }
function mean(a) { return a.reduce((x,y)=>x+y,0) / (a.length || 1); }
function macdLine(a) { return a.map((_,i) => i < 26 ? null : ema(a.slice(0,i+1),12) - ema(a.slice(0,i+1),26)).filter(x=>x!==null); }
function signal(st, a, id) {
  if (a.length < 30) return null;
  const last = a[a.length - 1], prev = a[a.length - 2];
  if (st.type === 'rsi') { const r = calcRSI(a); return r < (st.rsiBuy ?? 30) ? 'BUY' : r > (st.rsiSell ?? 70) ? 'SELL' : null; }
  if (st.type === 'ema') {
    const b = a.slice(0, -1), f1 = ema(a, st.fast || 5), s1 = ema(a, st.slow || 20), f0 = ema(b, st.fast || 5), s0 = ema(b, st.slow || 20);
    return f0 <= s0 && f1 > s1 ? 'BUY' : f0 >= s0 && f1 < s1 ? 'SELL' : null;
  }
  if (st.type === 'macd') {
    const m = macdLine(a); if (m.length < 12) return null;
    const sig = ema(m,9), prevM = m[m.length-2], prevSig = ema(m.slice(0,-1),9);
    return prevM <= prevSig && m[m.length-1] > sig ? 'BUY' : prevM >= prevSig && m[m.length-1] < sig ? 'SELL' : null;
  }
  if (st.type === 'bollinger') {
    const n=st.bbPeriod||20, band=w=>{const m=mean(w),sd=Math.sqrt(mean(w.map(x=>(x-m)**2)));return {lo:m-2*sd,hi:m+2*sd};};
    const now=band(a.slice(-n)), before=band(a.slice(-(n+1),-1));
    return prev < before.lo && last >= now.lo ? 'BUY' : prev > before.hi && last <= now.hi ? 'SELL' : null;
  }
  if (st.type === 'breakout') {
    const n=st.breakoutLookback||20, prior=a.slice(-(n+2),-2), range=a.slice(-(n+1),-1);
    if(prior.length<n||range.length<n)return null;
    const priorHigh=Math.max(...prior),priorLow=Math.min(...prior),rangeHigh=Math.max(...range),rangeLow=Math.min(...range);
    return prev<=priorHigh && last>rangeHigh ? 'BUY' : prev>=priorLow && last<rangeLow ? 'SELL' : null;
  }
  const f = id ? fibOf(a.slice(-40), id) : fibOf(a.slice(-40)); if (!f) return null;
  const depth = depthOf(f, last); return depth >= 0.5 && depth <= 0.65 ? (f.up ? 'BUY' : 'SELL') : null;
}
function explain(st) {
  const ex = ` Practice exit levels: +${st.tp}% take profit and -${st.sl}% stop loss.`;
  if (st.type === 'rsi') return `Buy when RSI is below ${st.rsiBuy ?? 30}; sell when RSI is above ${st.rsiSell ?? 70}. RSI can stay extreme during strong trends, so confirmation matters.` + ex;
  if (st.type === 'ema') return `Buy when the ${st.fast}-period EMA crosses above the ${st.slow}-period EMA; sell on the reverse cross. Crossovers lag price.` + ex;
  if (st.type === 'macd') return 'Buy on a bullish MACD crossover and sell on a bearish crossover. The standard calculation uses 12/26 EMAs with a 9-period signal line. Sideways markets can create false signals.' + ex;
  if (st.type === 'bollinger') return `Test a close outside the ${st.bbPeriod || 20}-period Bollinger Bands as a possible mean-reversion setup. A band touch alone is not a reversal signal.` + ex;
  if (st.type === 'breakout') return `Buy above the previous ${st.breakoutLookback || 20}-bar high or sell below its low. Breakouts should be checked for candle close and retest.` + ex;
  return 'Identify a clear swing high and low. In an uptrend, watch the 50–61.8% pullback for bullish confirmation; reverse the logic in a downtrend.' + ex;
}
function pushTrade(id, side, pnl) {
  if (!botTrades[id]) botTrades[id] = [];
  botTrades[id].unshift({type:side,pnl});
  botTrades[id] = botTrades[id].slice(0,20);
}

// Every bot opens and closes records in the same positions/tradeLog arrays as manual
// trades. This keeps counts, account balance and history consistent.
function runLive(id, data) {
  const list = [
    ...BOTS.map(b => ({key:b.id, st:b.st})),
    ...savedStrategies.map(x => ({key:x.id, st:x}))
  ].filter(x => activeBots[x.key] && x.st && x.st.market === id);

  list.forEach(({key,st}) => {
    const r = runners[key] || (runners[key] = {lastSignal:null});
    if (!r.lastSignal) {
      const previous = tradeLog.find(t => t.source === 'bot' && t.strategyId === key);
      if (previous) r.lastSignal = previous.side;
    }
    const open = positions.find(p => p.source === 'bot' && p.strategyId === key);
    if (open) r.lastSignal = open.side;
    if (!open) {
      const sg = signal(st, data, id);
      // Require a fresh signal transition before re-entering after an exit.
      if (sg && sg !== r.lastSignal) {
        openTrade(id, sg, {
          source:'bot', strategyId:key,
          strategyName:st.name || (TYPES.find(t=>t.id===st.type)?.name) || 'Built-in bot',
          lots:1, stopLossPct:st.sl, takeProfitPct:st.tp
        });
      }
      r.lastSignal = sg || null;
    }

    const closed = tradeLog.filter(t => t.source === 'bot' && t.strategyId === key);
    const openNow = positions.find(p => p.source === 'bot' && p.strategyId === key) || null;
    r.pnl = +closed.reduce((sum,t)=>sum+(Number(t.pnl)||0),0).toFixed(2);
    r.total = closed.length;
    r.wins = closed.filter(t=>t.pnl>0).length;
    r.pos = openNow ? {side:openNow.side,entry:openNow.entry} : null;
  });

  const marketClosed = tradeLog.filter(t => t.source === 'bot' && t.id === id);
  botStats[id] = {
    pnl:+marketClosed.reduce((sum,t)=>sum+(Number(t.pnl)||0),0).toFixed(2),
    wins:marketClosed.filter(t=>t.pnl>0).length,
    total:marketClosed.length,
    losses:marketClosed.filter(t=>t.pnl<=0).length
  };
  botTrades[id] = marketClosed.slice(0,20).map(t=>({type:t.side,pnl:t.pnl,strategyName:t.strategyName}));

  const q = k => document.getElementById(k + '_' + id);
  const S=botStats[id];
  if(q('pnl')) { q('pnl').textContent=(S.pnl>=0?'+':'')+'$'+S.pnl; q('pnl').style.color=S.pnl>=0?'#4ade80':'#f87171'; }
  if(q('wr')) q('wr').textContent=(S.total?(S.wins/S.total*100).toFixed(1):'—')+'%';
  if(q('trades')) q('trades').innerHTML=botTrades[id].map(t=>`<div style="font-size:11px;border-radius:6px;padding:3px 8px;color:${t.pnl>0?'#4ade80':'#f87171'};background:${t.pnl>0?'rgba(74,222,128,.1)':'rgba(248,113,113,.1)'};">${t.type} ${t.strategyName||''} ${t.pnl>0?'+':''}$${t.pnl}</div>`).join('');
  if(currentScreen==='automate' && list.length) refreshAuto();
}

// Get 500 real 1-hour closing prices from Binance. If that fails, make random ones so the app still works.
async function getHistory(st) {
  try {
    const j = await (await fetch(API + 'klines?symbol=' + SYMS[st.market] + '&interval=1h&limit=500')).json();
    const prices = j.map(k => +k[4]); if (prices.length < 100) throw 0;
    return {prices, real: true};
  } catch (e) {
    const b = BOTS.find(x => x.id === st.market); let p = b.base; const prices = [];
    for (let i = 0; i < 400; i++) { p = Math.max(p + (Math.random() - (1 - b.bias)) * b.vol * 2, b.base * 0.85); prices.push(p); }
    return {prices, real: false};
  }
}
// Replay a strategy over past prices and count trades, profit and drawdown
async function backtest(st) {
  const {prices: a, real} = await getHistory(st);
  let pos = null, bal = 10000, peak = 10000, dd = 0, n = 0, wins = 0; const eq = [10000];
  for (let i = 30; i < a.length; i++) {
    const px = a[i];
    if (pos) {
      const m = (pos.s === 'BUY' ? 1 : -1) * (px - pos.e) / pos.e * 100;
      if (m <= -st.sl || m >= st.tp) {
        const pnl = (pos.s === 'BUY' ? px - pos.e : pos.e - px) * MULT[st.market];
        bal += pnl; n++; if (pnl > 0) wins++; pos = null;
        eq.push(+bal.toFixed(2)); peak = Math.max(peak, bal); dd = Math.max(dd, peak - bal);
      }
    } else { const sg = signal(st, a.slice(0, i + 1)); if (sg) pos = {s: sg, e: px}; }
  }
  return {n, wins, net: +(bal - 10000).toFixed(2), dd: +dd.toFixed(2), eq, real};
}
