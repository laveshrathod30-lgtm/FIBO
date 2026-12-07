/* =====================================================
   trading.js - SHARED PRACTICE TRADE LIFECYCLE
   Manual and bot positions use one source of truth.
   ===================================================== */

function lastPrice(id) {
  const d = botData[id] || [];
  return Number(d[d.length - 1]) || Number(BOTS.find(b => b.id === id)?.base) || 0;
}
function posPnl(p) {
  const px = lastPrice(p.id) || Number(p.entry) || 0;
  return +(((p.side === 'BUY' ? px - p.entry : p.entry - px) * (MULT[p.id] || 1) * (Number(p.lots) || 1))).toFixed(2);
}
function money(v) {
  return (v < 0 ? '-' : '') + '$' + Math.abs(Number(v) || 0).toLocaleString('en-US', {minimumFractionDigits:2, maximumFractionDigits:2});
}

// One trade record format for manual and automated paper trades.
function openTrade(id, side, options = {}) {
  if (!BOTS.some(b => b.id === id) || !['BUY','SELL'].includes(side)) return null;
  const isBot = options.source === 'bot';
  const p = {
    uid: posId++, id, side,
    lots: Number(options.lots ?? (isBot ? 1 : lots)) || 1,
    entry: lastPrice(id),
    sl: isBot ? 0 : Math.max(0, Number(options.sl ?? slAmt) || 0),
    tp: isBot ? 0 : Math.max(0, Number(options.tp ?? tpAmt) || 0),
    stopLossPct: isBot ? Math.max(0, Number(options.stopLossPct) || 0) : 0,
    takeProfitPct: isBot ? Math.max(0, Number(options.takeProfitPct) || 0) : 0,
    source: isBot ? 'bot' : 'manual',
    strategyId: isBot ? options.strategyId : null,
    strategyName: isBot ? (options.strategyName || 'Paper bot') : 'Manual trade',
    openedAt: new Date().toISOString()
  };
  positions.push(p);
  refreshAccount();
  saveAccount();
  return p;
}

function closeTrade(uid, reason = 'Manual close', exitPrice = null) {
  const i = positions.findIndex(p => String(p.uid) === String(uid));
  if (i < 0) return false;
  const p = positions[i];
  const exit = Number(exitPrice) || lastPrice(p.id);
  const pnl = +(((p.side === 'BUY' ? exit - p.entry : p.entry - exit) * (MULT[p.id] || 1) * (Number(p.lots) || 1))).toFixed(2);
  account.balance = +(Number(account.balance || 0) + pnl).toFixed(2);
  tradeLog.unshift({...p, exit, pnl, reason, closedAt:new Date().toISOString(), status:'closed'});
  // Keep the full trade history. Do not truncate it to the last few trades.
  positions.splice(i, 1);
  refreshAccount();
  saveAccount();
  return true;
}

// Manual exits use the user's USD P/L thresholds. Bot exits use strategy percentage rules.
// A zero threshold means disabled; it never means an immediate exit.
function checkPositions(id) {
  [...positions].filter(p => p.id === id).forEach(p => {
    const pnl = posPnl(p);
    const px = lastPrice(id);
    const movePct = p.entry ? ((p.side === 'BUY' ? px-p.entry : p.entry-px) / p.entry) * 100 : 0;
    if (p.source === 'bot') {
      if (p.stopLossPct > 0 && movePct <= -p.stopLossPct) closeTrade(p.uid, 'Bot stop loss');
      else if (p.takeProfitPct > 0 && movePct >= p.takeProfitPct) closeTrade(p.uid, 'Bot take profit');
    } else {
      if (p.sl > 0 && pnl <= -p.sl) closeTrade(p.uid, 'Stop loss');
      else if (p.tp > 0 && pnl >= p.tp) closeTrade(p.uid, 'Take profit');
    }
  });
}

function setLots(n) { lots = Math.max(0.01, Math.min(100, Number(n) || 1)); saveAccount(); render(); }
function resetAccount() {
  account.balance = 10000; positions = []; tradeLog = []; lots = 1; posId = 1; slAmt = 0; tpAmt = 0;
  saveAccount(); render();
}
function acctHTML() {
  const open = positions.reduce((a,p) => a + posPnl(p), 0), eq = account.balance + open;
  const cell = (l,v,c) => `<div class="stat"><div class="stat-label">${l}</div><div style="font-size:14px;font-weight:800;color:${c};">${v}</div></div>`;
  return `<div style="display:grid;grid-template-columns:1fr 1fr 1fr;gap:8px;margin-bottom:12px;">${cell('Balance',money(account.balance),'#f8fafc')}${cell('Equity',money(eq),'#f8fafc')}${cell('Open P&L',(open>=0?'+':'')+money(open),open>=0?'#4ade80':'#f87171')}</div>`;
}
function posHTML() {
  const fmt = (id,v) => id === 'forex' ? Number(v).toFixed(4) : Number(v).toFixed(2);
  const rows = positions.map(p => {
    const pnl=posPnl(p), c=pnl>=0?'#4ade80':'#f87171', b=BOTS.find(x=>x.id===p.id)||{pair:p.id,color:'#64748b'};
    const source=p.source==='bot'?`BOT · ${p.strategyName||'Strategy'}`:'MANUAL';
    return `<div style="display:flex;align-items:center;justify-content:space-between;gap:8px;background:rgba(15,23,42,.95);border:1px solid ${b.color}44;border-radius:10px;padding:8px 12px;margin-bottom:6px;font-size:12px;"><span><b style="color:${p.side==='BUY'?'#4ade80':'#f87171'}">${p.side}</b> ${b.pair} · ${p.lots} lot · ${source} @ ${fmt(p.id,p.entry)}</span><span style="display:flex;align-items:center;gap:10px;"><b style="color:${c}">${pnl>=0?'+':''}${money(pnl)}</b><button class="btn" onclick="closeTrade(${p.uid},'Manual close')" style="background:#1e293b;color:#f8fafc;border-radius:8px;padding:5px 10px;font-size:11px;font-weight:700;">Close</button></span></div>`;
  }).join('');
  const hist=tradeLog.slice(0,30).map(h=>{
    const b=BOTS.find(x=>x.id===h.id)||{pair:h.id};
    const src=h.source==='bot'?`BOT · ${h.strategyName||'Strategy'}`:'MANUAL';
    return `<div style="font-size:11px;border-radius:7px;padding:6px 9px;color:${h.pnl>=0?'#4ade80':'#f87171'};background:${h.pnl>=0?'rgba(74,222,128,.1)':'rgba(248,113,113,.1)'};">${src} · ${h.side} ${b.pair} · ${h.pnl>=0?'+':''}${money(h.pnl)} · ${h.reason||'Closed'}</div>`;
  }).join('');
  return `<div style="font-size:12px;color:#94a3b8;margin-bottom:6px;">Open positions (${positions.length}) · Manual ${positions.filter(p=>p.source!=='bot').length} · Bots ${positions.filter(p=>p.source==='bot').length}</div>${rows||'<div style="font-size:12px;color:#64748b;background:#0f172a;border-radius:10px;padding:10px 12px;margin-bottom:6px;">No open trades.</div>'}<div style="font-size:12px;color:#94a3b8;margin:10px 0 6px;">Recent closed trades (${tradeLog.length} total)</div>${hist||'<div style="font-size:12px;color:#64748b;margin-bottom:12px;">No closed trades yet.</div>'}`;
}
function refreshAccount() {
  // Price ticks update the display/local snapshot only; cloud writes happen on trade/state changes.
  saveAccount(false);
  if (currentScreen === 'terminal' && typeof terminalDrawFib === 'function') terminalDrawFib();
  else BOTS.forEach(b => drawFibLines(b.id));
  const a=document.getElementById('acct'), l=document.getElementById('poslist');
  if(a) a.innerHTML=acctHTML();
  if(l) l.innerHTML=posHTML();
  if(typeof updateTerminalPositions==='function') updateTerminalPositions();
  if(typeof updateTerminalStats==='function') updateTerminalStats();
}
