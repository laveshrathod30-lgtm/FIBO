/* =====================================================
   FIBO AUTHENTICATION
   Supabase email/password login, registration and logout.
   Replace the two configuration values below.
   ===================================================== */

const FIBO_SUPABASE_URL = "https://cttptoijhofyglbslpqm.supabase.co";
const FIBO_SUPABASE_PUBLISHABLE_KEY = "sb_publishable_DP_kG5gCKo1if4rMdZwlnw_d_qqAh11";

if (!window.supabase) {
  throw new Error("Supabase library did not load. Check your internet connection and index.html script tag.");
}

if (FIBO_SUPABASE_URL.includes("PASTE_") || FIBO_SUPABASE_PUBLISHABLE_KEY.includes("PASTE_")) {
  console.warn("FIBO: Add your Supabase Project URL and Publishable key in js/auth.js.");
}

const fiboDb = window.supabase.createClient(
  FIBO_SUPABASE_URL,
  FIBO_SUPABASE_PUBLISHABLE_KEY
);

let fiboUser = null;
let fiboAppStarted = false;
let fiboAppStarting = false;
let fiboCloudSaveTimer = null;
let fiboCloudSyncReady = false;
let authPage = "login";

function showAuthMessage(message, type = "info") {
  const el = document.getElementById("authMessage");
  if (!el) {
    alert(message);
    return;
  }
  el.textContent = message;
  el.className = `auth-message ${type}`;
}

async function initFiboAuth() {
  // Listen for session changes (login, logout, email confirmation).
  fiboDb.auth.onAuthStateChange((_event, session) => {
    fiboUser = session?.user || null;
    // Defer work out of the Supabase auth callback to avoid blocking its internal lock.
    setTimeout(() => {
      if (fiboUser) startFiboApp();
      else stopFiboApp();
    }, 0);
  });

  // Restore a session when the user refreshes or returns to FIBO.
  const { data, error } = await fiboDb.auth.getSession();
  if (error) {
    console.error("FIBO session error:", error.message);
    renderLogin();
    return;
  }

  fiboUser = data.session?.user || null;
  if (fiboUser) startFiboApp();
  else renderLogin();
}

async function fiboRegister(name, email, password) {
  name = (name || "").trim();
  email = (email || "").trim();

  if (!name || !email || !password) {
    showAuthMessage("Please fill in your name, email and password.", "error");
    return;
  }
  if (password.length < 8) {
    showAuthMessage("Use a password with at least 8 characters.", "error");
    return;
  }

  const submit = document.getElementById("authSubmit");
  if (submit) { submit.disabled = true; submit.textContent = "Creating account..."; }

  const { data, error } = await fiboDb.auth.signUp({
    email,
    password,
    options: { data: { full_name: name } }
  });

  if (submit) { submit.disabled = false; submit.textContent = "Create account"; }

  if (error) {
    showAuthMessage(error.message, "error");
    return;
  }

  if (data.session) {
    fiboUser = data.user;
    startFiboApp();
  } else {
    showAuthMessage("Account created. Check your email and confirm your address, then log in.", "success");
    authPage = "login";
    renderLogin();
    showAuthMessage("Account created. Check your email and confirm your address, then log in.", "success");
  }
}

async function fiboLogin(email, password) {
  email = (email || "").trim();
  if (!email || !password) {
    showAuthMessage("Enter your email address and password.", "error");
    return;
  }

  const submit = document.getElementById("authSubmit");
  if (submit) { submit.disabled = true; submit.textContent = "Logging in..."; }

  const { data, error } = await fiboDb.auth.signInWithPassword({ email, password });

  if (submit) { submit.disabled = false; submit.textContent = "Login"; }
  if (error) {
    showAuthMessage(error.message, "error");
    return;
  }

  fiboUser = data.user;
  startFiboApp();
}

async function fiboLogout() {
  try { await flushFiboCloudSave(); }
  catch (e) {
    const proceed = confirm('The latest FIBO data could not be synced to the cloud. Log out anyway?');
    if (!proceed) return;
  }
  const { error } = await fiboDb.auth.signOut();
  if (error) {
    alert("Logout failed: " + error.message);
    return;
  }
  fiboUser = null;
  stopFiboApp();
}

async function fiboForgotPassword(email) {
  email = (email || "").trim();
  if (!email) {
    showAuthMessage("Enter your registered email address first.", "error");
    return;
  }

  const { error } = await fiboDb.auth.resetPasswordForEmail(email, {
    redirectTo: window.location.origin + window.location.pathname
  });
  if (error) showAuthMessage(error.message, "error");
  else showAuthMessage("Password reset email sent. Check your inbox.", "success");
}

// Cloud state: one private JSON state document per authenticated Supabase user.
// RLS ensures a user can only read or write their own row.
async function loadFiboCloudState() {
  if (!fiboUser) return;
  fiboCloudSyncReady = false;
  const {data, error} = await fiboDb.from('fibo_user_state')
    .select('state').eq('user_id', fiboUser.id).maybeSingle();

  if (error) {
    console.error('FIBO cloud sync is not configured or failed:', error.message);
    window.fiboCloudSyncMessage = 'Cloud sync is not ready. Run the SQL in SUPABASE-TRADE-SYNC.sql.';
    return; // Keep this browser's local data; do not overwrite it on a failed request.
  }

  if (data?.state) {
    applyAccountSnapshot(data.state);
    try { localStorage.setItem('fibo_strats', JSON.stringify(savedStrategies)); } catch (e) {}
    saveAccount(false);
  } else {
    // Migrate legacy browser-only data once, to the first account that claims it.
    // Never copy one signed-in user's old local data into another user's new account.
    const migratedUser = localStorage.getItem('fibo_legacy_migrated_user');
    const hasLegacy = !!(localStorage.getItem('fibo_account') || localStorage.getItem('fibo_strats') || localStorage.getItem('fibo_learning_done'));
    if (hasLegacy && !migratedUser) {
      localStorage.setItem('fibo_legacy_migrated_user', fiboUser.id);
    } else if (migratedUser !== fiboUser.id) {
      account = {balance:10000}; positions = []; tradeLog = []; lots = 1; posId = 1; slAmt = 0; tpAmt = 0;
      savedStrategies = []; activeBots = {gold:true,forex:true,crypto:true};
      try { localStorage.setItem('fibo_strats','[]'); } catch (e) {}
    }
    const {error: writeError} = await fiboDb.from('fibo_user_state').upsert({
      user_id:fiboUser.id, state:accountSnapshot(), updated_at:new Date().toISOString()
    }, {onConflict:'user_id'});
    if (writeError) {
      console.error('FIBO initial cloud save failed:', writeError.message);
      window.fiboCloudSyncMessage = 'Cloud sync could not save your account. Check the Supabase SQL setup.';
      return;
    }
    saveAccount(false);
  }
  fiboCloudSyncReady = true;
  window.fiboCloudSyncMessage = 'Cloud sync connected';
}

async function flushFiboCloudSave() {
  clearTimeout(fiboCloudSaveTimer);
  if (!fiboUser || !fiboCloudSyncReady) return;
  const userId=fiboUser.id;
  const {error}=await fiboDb.from('fibo_user_state').upsert({
    user_id:userId, state:accountSnapshot(), updated_at:new Date().toISOString()
  }, {onConflict:'user_id'});
  if(error) throw error;
}

function scheduleFiboCloudSave() {
  if (!fiboUser || !fiboCloudSyncReady) return;
  clearTimeout(fiboCloudSaveTimer);
  fiboCloudSaveTimer = setTimeout(async () => {
    if (!fiboUser || !fiboCloudSyncReady) return;
    const userId = fiboUser.id;
    const {error} = await fiboDb.from('fibo_user_state').upsert({
      user_id:userId, state:accountSnapshot(), updated_at:new Date().toISOString()
    }, {onConflict:'user_id'});
    if (error) {
      console.error('FIBO cloud save failed:', error.message);
      window.fiboCloudSyncMessage = 'Cloud sync error: ' + error.message;
    }
  }, 700);
}

async function startFiboApp() {
  if (fiboAppStarted || fiboAppStarting) return;
  fiboAppStarting = true;
  try { await loadFiboCloudState(); }
  catch (e) { console.error('FIBO cloud state load failed:', e); }
  fiboAppStarting = false;
  if (!fiboUser) return;
  fiboAppStarted = true;
  currentScreen = "start";
  render();
  // Load market prices before resuming position checks so stale/demo startup prices
  // cannot instantly trigger exits on positions restored from another device.
  try { await loadLive(); } catch (e) { console.warn('FIBO market data unavailable; demo fallback remains active.', e); }
  if (fiboUser) startBotUpdates();
}

function stopFiboApp() {
  fiboAppStarted = false;
  fiboAppStarting = false;
  fiboCloudSyncReady = false;
  clearTimeout(fiboCloudSaveTimer);
  if (typeof disposeTerminalChart === 'function') disposeTerminalChart();
  if (typeof stopBotUpdates === "function") stopBotUpdates();
  renderLogin();
}
