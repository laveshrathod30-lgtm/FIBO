/* =====================================================
   market.js - PRICES
   Helper maths (RSI, signals) and live prices from Binance
   ===================================================== */

// ── HELPERS ─────────────────────────────────────────────
function initBot(bot) {
  let p = bot.base;
  const dp = bot.pair === 'EURUSD' ? 4 : 2;
  const data = [];
  for (let i = 40; i >= 0; i--) {
    p = Math.max(p + (Math.random() - 0.5) * bot.vol * 2, bot.base * 0.9);
    data.push(parseFloat(p.toFixed(dp)));
  }
  botData[bot.id] = data;
  botStats[bot.id] = {pnl: 0, wins: 0, losses: 0, total: 0};
  botTrades[bot.id] = [];
}
// RSI: a 0-100 number. Under 30 = price fell a lot (maybe buy), over 70 = rose a lot (maybe sell)
function calcRSI(prices) {
  if (prices.length < 15) return 50;
  const ch = [];
  for (let i = prices.length - 14; i < prices.length; i++) ch.push(prices[i] - prices[i-1]);
  const ag = ch.filter(c=>c>0).reduce((a,b)=>a+b,0)/14;
  const al = ch.filter(c=>c<0).map(c=>-c).reduce((a,b)=>a+b,0)/14;
  return parseFloat((100 - 100/(1+(al===0?100:ag/al))).toFixed(1));
}
function getSignal(rsi) {
  if (rsi < 32) return {label:'STRONG BUY', color:'#4ade80'};
  if (rsi < 42) return {label:'BUY', color:'#86efac'};
  if (rsi > 68) return {label:'STRONG SELL', color:'#ef4444'};
  if (rsi > 58) return {label:'SELL', color:'#fca5a5'};
  return {label:'NEUTRAL', color:'#facc15'};
}
function fmtPrice(bot, p) {
  const dp = bot.pair === 'EURUSD' ? 4 : 2;
  const pfx = bot.pair === 'EURUSD' ? '' : '$';
  return pfx + p.toFixed(dp);
}


// ── LIVE MARKET DATA (Binance public API, no key) ──────
const SYMS = {gold:'PAXGUSDT', forex:'EURUSDT', crypto:'BTCUSDT'}, API = 'https://data-api.binance.vision/api/v3/', live = {};
const bOf = id => BOTS.find(b => b.id === id);
function srcLabel(id) { return live[id] ? 'LIVE · Binance ' + SYMS[id] : 'SIMULATED'; }
function mdText(id) {
  const L = live[id]; if (!L) return 'Simulated prices. The live feed is not connected for this market.';
  const f = v => fmtPrice(bOf(id), v);
  return '24h high ' + f(L.high) + ' · low ' + f(L.low) + ' · change ' + (L.chg >= 0 ? '+' : '') + L.chg.toFixed(2) + '% · volume $' + (L.vol / 1e6).toFixed(1) + 'M';
}
function paintSrc() {
  BOTS.forEach(b => {
    const e = document.getElementById('src_' + b.id), m = document.getElementById('md_' + b.id);
    if (e) { e.textContent = srcLabel(b.id); e.style.color = live[b.id] ? '#4ade80' : '#facc15'; }
    if (m) m.textContent = mdText(b.id);
  });
}
async function pollLive() {
  await Promise.all(BOTS.map(async b => {
    try {
      const j = await (await fetch(API + 'ticker/24hr?symbol=' + SYMS[b.id])).json();
      if (!j.lastPrice) throw 0;
      live[b.id] = {price: +j.lastPrice, high: +j.highPrice, low: +j.lowPrice, chg: +j.priceChangePercent, vol: +j.quoteVolume, t: Date.now()};
    } catch (e) { if (live[b.id] && Date.now() - live[b.id].t > 12000) live[b.id] = null; }
  }));
  paintSrc();
}
async function loadLive() {
  await Promise.all(BOTS.map(async b => {
    try {
      const j = await (await fetch(API + 'klines?symbol=' + SYMS[b.id] + '&interval=1m&limit=100')).json();
      const c = j.map(k => +k[4]); if (c.length < 20) throw 0;
      candles[b.id] = j.map(k => ({time: Math.floor(k[0] / 1000), open: +k[1], high: +k[2], low: +k[3], close: +k[4]}));
      botData[b.id] = c.slice(-50); b.base = c[c.length - 1];
      b.vol = Math.max(2 * c.slice(1).reduce((t, v, i) => t + Math.abs(v - c[i]), 0) / (c.length - 1), b.base * 0.0002);
    } catch (e) {}
  }));
  await pollLive(); render();
}
setInterval(pollLive, 2000);


