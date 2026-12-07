/* =====================================================
   charts.js - CHARTS AND FIBONACCI
   Candlestick charts, timeframes, Fibonacci levels, fallback line chart
   ===================================================== */

// ── CANDLESTICK CHARTS (TradingView Lightweight Charts) ──
const candles = {}; let charts = {};
const TIMEFRAMES = {'1m':60, '5m':300, '15m':900, '1h':3600, '4h':14400};   // name -> seconds per candle

// Called when a timeframe button is pressed: download candles of that size, then redraw
async function changeTimeframe(tf) {
  timeframe = tf;
  await Promise.all(BOTS.map(async b => {
    try {
      const j = await (await fetch(API + 'klines?symbol=' + SYMS[b.id] + '&interval=' + tf + '&limit=100')).json();
      candles[b.id] = j.map(k => ({time: Math.floor(k[0] / 1000), open: +k[1], high: +k[2], low: +k[3], close: +k[4]}));
    } catch (e) { seedCandles(b.id); }   // offline: build practice candles instead
  }));
  render();
}
function depthOf(f, last) { return f.up ? (f.high - last) / (f.high - f.low) : (last - f.low) / (f.high - f.low); }
// Fibonacci levels from candles: find the highest high and lowest low, then mark 23.6%, 38.2%, 50%, 61.8%, 78.6% of that move
function calcFibC(cs) {
  let hi = 0, lo = 0;
  cs.forEach((c, i) => { if (c.high >= cs[hi].high) hi = i; if (c.low <= cs[lo].low) lo = i; });
  const high = cs[hi].high, low = cs[lo].low, range = high - low; if (range <= 0) return null;
  const up = lo < hi;
  return {high, low, up, levels: [0, 0.236, 0.382, 0.5, 0.618, 0.786, 1].map(r => ({r, price: up ? high - range * r : low + range * r}))};
}
function fibOf(data, id) { return id && candles[id] && candles[id].length >= 20 ? calcFibC(candles[id].slice(-50)) : calcFib(data); }
function seedCandles(id) {
  const d = botData[id], step = TIMEFRAMES[timeframe], now = Math.floor(Date.now() / 1000 / step) * step;
  candles[id] = d.map((c, i) => { const o = i ? d[i - 1] : c, w = Math.abs(c - o) * 0.6; return {time: now - (d.length - 1 - i) * step, open: o, high: Math.max(o, c) + w * Math.random(), low: Math.min(o, c) - w * Math.random(), close: c}; });
}
function pushCandle(id, price) {
  const cs = candles[id]; if (!cs) return;
  const step = TIMEFRAMES[timeframe], t = Math.floor(Date.now() / 1000 / step) * step, l = cs[cs.length - 1];
  if (l.time === t) { l.high = Math.max(l.high, price); l.low = Math.min(l.low, price); l.close = price; }
  else { cs.push({time: t, open: l.close, high: Math.max(l.close, price), low: Math.min(l.close, price), close: price}); if (cs.length > 150) cs.shift(); }
  if (charts[id]) charts[id].sr.update(cs[cs.length - 1]);
}
function drawFibLines(id) {
  const c = charts[id]; if (!c) return;
  c.lines.forEach(l => c.sr.removePriceLine(l)); c.lines = [];
  const f = showFib ? fibOf(botData[id], id) : null;
  if (f) f.levels.forEach(l => { const g = l.r === 0.5 || l.r === 0.618; c.lines.push(c.sr.createPriceLine({price: l.price, color: g ? '#f5b93a' : '#64748b', lineWidth: 1, lineStyle: 2, axisLabelVisible: true, title: (l.r * 100).toFixed(1).replace('.0', '') + '%'})); });
  positions.filter(p => p.id === id).forEach(p => c.lines.push(c.sr.createPriceLine({price: p.entry, color: p.side === 'BUY' ? '#4ade80' : '#f87171', lineWidth: 1, lineStyle: 0, axisLabelVisible: true, title: p.side + ' ' + p.lots})));
}
function mountChart(bot) {
  const el = document.getElementById('lw_' + bot.id), cv = document.getElementById('chart_' + bot.id);
  // If the chart library did not load, say so on screen instead of silently showing only a line
  if (el && !window.LightweightCharts) {
    el.style.display = 'block';
    el.innerHTML = '<div class="chart-warning">Candlestick library not loaded. Check that chart-library.js is in the same folder as index.html, then refresh with Ctrl+Shift+R.</div>';
  }
  if (!el || !window.LightweightCharts || !candles[bot.id]) { drawChart('chart_' + bot.id, botData[bot.id] || [], bot.color, showFib); return; }
  el.style.display = 'block'; if (cv) cv.style.display = 'none';
  const ch = LightweightCharts.createChart(el, {height: 250, autoSize: true, layout: {background: {color: '#0b1220'}, textColor: '#94a3b8'}, grid: {vertLines: {color: '#131c2c'}, horzLines: {color: '#131c2c'}}, rightPriceScale: {borderColor: '#1e293b'}, timeScale: {borderColor: '#1e293b', timeVisible: true, secondsVisible: false}});
  const sr = ch.addCandlestickSeries({upColor: '#22c55e', downColor: '#ef4444', borderVisible: false, wickUpColor: '#22c55e', wickDownColor: '#ef4444'});
  sr.setData(candles[bot.id]); ch.timeScale().fitContent();
  charts[bot.id] = {ch, sr, lines: []}; drawFibLines(bot.id);
}


// ── FIBONACCI ───────────────────────────────────────────
function calcFib(data) {
  if (data.length < 10) return null;
  let hi = 0, lo = 0;
  data.forEach((v, i) => { if (v >= data[hi]) hi = i; if (v <= data[lo]) lo = i; });
  const high = data[hi], low = data[lo], range = high - low;
  if (range <= 0) return null;
  const up = lo < hi; // low came first: uptrend, so measure the pullback down from the high
  const levels = [0, 0.236, 0.382, 0.5, 0.618, 0.786, 1].map(r => ({r, price: up ? high - range * r : low + range * r}));
  return {high, low, up, levels};
}
function fibDepth(data, f) {
  const last = data[data.length - 1];
  return f.up ? (f.high - last) / (f.high - f.low) : (last - f.low) / (f.high - f.low);
}
// Tells the user if price is in the 50-65% 'golden zone' where Fibonacci traders look for entries
function fibSignal(data, id) {
  const f = fibOf(data, id);
  if (!f) return {label: 'Fibonacci: collecting price data', color: '#64748b'};
  const d = depthOf(f, data[data.length - 1]), pct = (d * 100).toFixed(1);
  if (d >= 0.5 && d <= 0.65) return f.up ? {label: 'Golden zone: BUY setup (' + pct + '% pullback)', color: '#4ade80'} : {label: 'Golden zone: SELL setup (' + pct + '% pullback)', color: '#f87171'};
  if (d > 0.786) return {label: 'Deep pullback (' + pct + '%): trend is weak', color: '#f87171'};
  return {label: 'Pullback ' + pct + '% of the ' + (f.up ? 'up' : 'down') + ' swing', color: '#94a3b8'};
}
function refreshLive(bot) {
  const data = botData[bot.id]; if (!data) return;
  const sig = getSignal(calcRSI(data));
  const se = document.getElementById('sig_' + bot.id);
  if (se) { se.textContent = sig.label; se.style.color = sig.color; se.style.background = sig.color + '18'; se.style.borderColor = sig.color + '44'; }
  const fe = document.getElementById('fib_' + bot.id);
  if (fe) { const fs = fibSignal(data, bot.id); fe.textContent = '' + fs.label; fe.style.color = fs.color; fe.style.display = showFib ? 'block' : 'none'; }
}
function toggleFib() { showFib = !showFib; render(); }
function botMetrics(bot) {
  const risk = ['Risk', bot.risk, bot.risk === 'Low' ? '#4ade80' : bot.risk === 'High' ? '#f87171' : '#facc15'];
  const st = botStats[bot.id];
  if (!st) return [['Target Win Rate', bot.wr, '#a78bfa'], ['Target Return', bot.ret, '#4ade80'], risk];
  return [['Win Rate (live)', st.total ? (st.wins / st.total * 100).toFixed(1) + '%' : '—', '#a78bfa'], ['P&L (live)', (st.pnl >= 0 ? '+' : '') + '$' + st.pnl, st.pnl >= 0 ? '#4ade80' : '#f87171'], risk];
}



// ── CANVAS CHART ────────────────────────────────────────
function drawChart(canvasId, data, color, fib) {
  const canvas = document.getElementById(canvasId);
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  const W = canvas.width, H = canvas.height;
  ctx.clearRect(0, 0, W, H);
  if (data.length < 2) return;
  const min = Math.min(...data) - Math.abs(Math.min(...data)) * 0.001;
  const max = Math.max(...data) + Math.abs(Math.max(...data)) * 0.001;
  const scaleX = W / (data.length - 1);
  const scaleY = (H - 20) / (max - min);
  // Grid
  ctx.strokeStyle = '#1e293b';
  ctx.lineWidth = 1;
  for (let i = 0; i < 4; i++) {
    const y = 10 + (H - 20) * i / 3;
    ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke();
  }
  // Gradient fill
  const grad = ctx.createLinearGradient(0, 0, 0, H);
  grad.addColorStop(0, color + '55');
  grad.addColorStop(1, color + '00');
  ctx.beginPath();
  ctx.moveTo(0, H - (data[0] - min) * scaleY - 10);
  for (let i = 1; i < data.length; i++) {
    ctx.lineTo(i * scaleX, H - (data[i] - min) * scaleY - 10);
  }
  ctx.lineTo((data.length - 1) * scaleX, H);
  ctx.lineTo(0, H);
  ctx.closePath();
  ctx.fillStyle = grad;
  ctx.fill();
  // Line
  ctx.beginPath();
  ctx.strokeStyle = color;
  ctx.lineWidth = 2;
  ctx.moveTo(0, H - (data[0] - min) * scaleY - 10);
  for (let i = 1; i < data.length; i++) {
    ctx.lineTo(i * scaleX, H - (data[i] - min) * scaleY - 10);
  }
  ctx.stroke();
  if (fib) {
    const f = calcFib(data);
    if (f) {
      const yOf = v => H - (v - min) * scaleY - 10;
      const yA = yOf(f.levels[3].price), yB = yOf(f.levels[4].price);
      ctx.fillStyle = 'rgba(245,185,58,0.14)';
      ctx.fillRect(0, Math.min(yA, yB), W, Math.abs(yB - yA));
      ctx.font = '11px system-ui, sans-serif';
      ctx.setLineDash([5, 4]);
      f.levels.forEach(l => {
        const y = yOf(l.price), gold = l.r === 0.5 || l.r === 0.618;
        ctx.strokeStyle = gold ? '#f5b93a' : '#64748b';
        ctx.lineWidth = 1;
        ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke();
        ctx.fillStyle = gold ? '#f5b93a' : '#94a3b8';
        ctx.fillText((l.r * 100).toFixed(1).replace('.0', '') + '%', W - 42, y - 3);
      });
      ctx.setLineDash([]);
    }
  }
}


