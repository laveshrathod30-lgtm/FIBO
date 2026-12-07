# FIBO Trading Platform — Avishkar Demo

## Run locally
1. Extract this ZIP.
2. Open the extracted `FIBO-Complete-UI-Supabase` folder in VS Code.
3. Start the folder with the Live Server extension from `index.html`.
4. Sign in or create an account using the configured Supabase project.

## Main modules
- Learn: trading concepts, indicators, Fibonacci and risk management.
- Trade: select Gold, Forex or Crypto and open a separate FIBO trading terminal.
- Terminal: market watch, candlestick chart, timeframes, Fibonacci levels, practice order ticket, open/pending/closed tabs and virtual account metrics.
- Create: strategy builder and historical backtest.
- Automate: rule-based practice bots.

## Market data disclosure
The app uses Binance public market data endpoints. BTC uses BTCUSDT. Gold is represented by PAXGUSDT (a gold-backed token price proxy), and the euro market uses EURUSDT (an indicative proxy, not a broker EURUSD feed). These are market-data references, not executable broker quotes. If the network/API is unavailable, the app continues with simulated prices.

## Practice only
Orders are simulated in the browser. No broker connection or real-money execution is included. Practice state is stored locally and can sync to Supabase after the included database SQL setup is completed.


## FIBO Academy and Automation update

- Learn now contains an ordered beginner curriculum covering market basics, charts, price action, indicators, Fibonacci, strategy design, risk management, psychology, macro events and responsible use of FIBO.
- Lessons include worked examples, practice tasks and common mistakes. Completion progress is stored in this browser using LocalStorage.
- The Video Classroom embeds selected third-party YouTube lessons and links to Zerodha Varsity, CME Group Education and NISM resources. Video availability and embeds depend on the original publisher and browser settings.
- The beginner knowledge check provides immediate feedback.
- Automate now has a paper-bot control centre with Start/Pause and Start All/Pause All controls, custom strategy deletion, open/closed paper P&L summaries and rule descriptions.
- Create supports six rule families: RSI, EMA crossover, Fibonacci pullback, MACD, Bollinger Bands and range breakout.
- Bot performance counters are in-memory and reset on a page reload; saved strategy definitions remain in browser LocalStorage. Bots do not send orders to a broker.
- Backtests are simplified educational simulations and do not fully model spread, fees, slippage, funding, liquidity or real execution.

## Trade lifecycle and cloud sync update

- Manual and automated paper trades now share the same `positions` and `tradeLog` ledger. Every trade has a source (`manual` or `bot`), and bot trades also store the strategy ID/name.
- Open counts are calculated from open positions; closed counts are calculated from the full closed-trade history. The history is no longer truncated to the last eight trades.
- Manual stop-loss/take-profit are USD P&L thresholds. Both default to `0` (disabled), so new manual trades do not close automatically unless the user sets an exit threshold. Bot stop-loss/take-profit remain strategy percentage thresholds.
- Closed history can be filtered to All, Manual or Bots. The Automate screen also displays bot trade history.
- To enable cross-device sync, run `SUPABASE-TRADE-SYNC.sql` in the Supabase SQL Editor. Authentication alone does not create this table.
- The app loads the signed-in user's cloud state before starting market/bot timers. Practice account, open positions, closed trade history, saved strategies and bot enabled states are stored in that user's private row under Row Level Security.
- This prototype currently uses a single JSON state row per user. Use one active device at a time; simultaneous editing can cause last-write-wins conflicts. Bots only run while the browser session is open and should not be started on multiple devices at once.
- Supabase cloud sync is for demo/practice records only, not a regulated financial ledger. Do not use it for real-money trading.
