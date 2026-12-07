/* =====================================================
   main.js - KEEPS EVERYTHING LIVE AND STARTS THE APP
   Price timers for each bot, then the start-up lines (must load last)
   ===================================================== */

// ── BOT LIVE UPDATES ─────────────────────────────────────
// Starts a timer for each market: new price -> update chart, trades and bots
function startBotUpdates() {
  stopBotUpdates();
  BOTS.forEach(bot => {
    botIntervals[bot.id] = setInterval(() => {
      const data = botData[bot.id];
      if (!data) return;
      const lp = data[data.length - 1];
      const dp = bot.pair === 'EURUSD' ? 4 : 2;
      const L = live[bot.id];
      const np = L && Date.now() - L.t < 12000 ? parseFloat(L.price.toFixed(dp)) : parseFloat(Math.max(lp + (Math.random() - (1 - bot.bias)) * bot.vol * 2, bot.base * 0.85).toFixed(dp));
      data.push(np); pushCandle(bot.id, np);
      if (data.length > 50) data.shift();
      checkPositions(bot.id); refreshAccount(); runLive(bot.id, data);

      // Update DOM directly (no full re-render)
      const priceEl = document.getElementById('price_' + bot.id);
      const chgEl = document.getElementById('chg_' + bot.id);
      const pnlEl = document.getElementById('pnl_' + bot.id);
      const wrEl = document.getElementById('wr_' + bot.id);
      const tradesEl = document.getElementById('trades_' + bot.id);
      if (!priceEl) { if (typeof refreshTerminalUI === 'function') refreshTerminalUI(bot.id); return; }

      const prev = data[data.length - 2] || np;
      const chg = ((np - prev) / prev * 100).toFixed(3);
      priceEl.textContent = fmtPrice(bot, np);
      chgEl.textContent = (chg >= 0 ? '▲' : '▼') + Math.abs(chg) + '%';
      chgEl.style.color = chg >= 0 ? '#4ade80' : '#f87171';

      // Redraw chart
      drawChart('chart_' + bot.id, data, bot.color, showFib); refreshLive(bot);
      if (typeof refreshTerminalUI === 'function') refreshTerminalUI(bot.id);

    }, bot.speed);
  });
}

function stopBotUpdates() {
  Object.values(botIntervals).forEach(clearInterval);
  botIntervals = {};
}


// ── INIT ─────────────────────────────────────────────────
Object.assign(BOTS[0], {name:'Gold RSI Bot', strat:'RSI reversal', tf:'simulated feed', st:{type:'rsi', market:'gold', rsiBuy:35, rsiSell:65, sl:0.4, tp:0.8}});
Object.assign(BOTS[1], {name:'Forex EMA Bot', strat:'EMA crossover', tf:'simulated feed', st:{type:'ema', market:'forex', fast:5, slow:20, sl:0.3, tp:0.6}});
Object.assign(BOTS[2], {name:'Crypto Fibonacci Bot', strat:'Fibonacci pullback', tf:'simulated feed', st:{type:'fib', market:'crypto', sl:1, tp:2}});
BOTS.forEach(initBot);
BOTS.forEach(b => seedCandles(b.id));

// FIBO now checks Supabase authentication before opening the app.
// startBotUpdates() and loadLive() begin only after a successful login.
initFiboAuth();

