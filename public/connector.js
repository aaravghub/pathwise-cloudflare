/** Pathwise Cloudflare connector. The saved sign-in is an HttpOnly cookie that this script cannot read. */
(() => {
  'use strict';
  let credentials = null;
  // COOKIE_KEY only remembers that a sign-in cookie exists. OLD_KEY held the sealed sign-in itself before 2026-12-28;
  // the first request that uses it moves it into the cookie and deletes it here.
  const COOKIE_KEY = 'pathwise:cookie-session', OLD_KEY = 'pathwise:session', LOGOUT_KEY = 'pathwise:logout-pending';
  // Only the server can delete an HttpOnly cookie, so a sign-out made offline is retried on the next load.
  let loggingOut = Promise.resolve();
  const serverLogout = () => loggingOut = fetch('/api/logout', { method: 'POST', keepalive: true })
    .then(r => { if (r.ok) localStorage.removeItem(LOGOUT_KEY); }).catch(() => {});
  const dropSession = () => {
    credentials = null;
    try { localStorage.removeItem(OLD_KEY); localStorage.removeItem(COOKIE_KEY); localStorage.setItem(LOGOUT_KEY, '1'); } catch (_) {}
    serverLogout();
  };
  let lastFingerprint = '';
  const j = async (p, o) => {
    const r = await fetch(p, o);
    const d = await r.json().catch(() => ({}));
    if (!r.ok) { const e = new Error(d.error || 'Request failed (' + r.status + ')'); e.status = r.status; e.debug = d.debug; throw e; }
    if (d.saved) {
      if (!credentials && p !== '/api/login') dropSession();   // signed out while this was in flight: its cookie must go too
      else useCookie();
    }
    return d;
  };
  const useCookie = () => {
    localStorage.setItem(COOKIE_KEY, '1'); localStorage.removeItem(OLD_KEY);
    if (credentials) credentials = { web: true };
  };
  const post = (p, b) => j(p, {
    method: 'POST', headers: { 'content-type': 'application/json' },
    body: JSON.stringify(b || {})
  });
  const note = msg => {
    let n = document.getElementById('pw-msg');
    const row = document.querySelector('button[data-act="login"]')?.parentElement;
    if (!n && row) { n = document.createElement('p'); n.id = 'pw-msg'; n.className = 'mu'; n.setAttribute('role', 'alert'); row.after(n); }
    if (n) n.textContent = msg;
  };
  // Sign-in is one long request, so the stages advance on a clock (labelled as typical, never as measured progress).
  const LOAD_STEPS = [[0,'Signing in to Genesis'],[4,'Reading your gradebook, MP1 to MP4'],[10,'Pulling assignments for each class'],[22,'Matching your A and B day schedule']];
  let loadTimer = null;
  // The overlay carries its own styles so it renders the same whatever stylesheet the page loaded
  // (a page opened mid-deploy can pair an old index.html with this script; the old ::before wash then hid everything).
  const LOAD_CSS = `#pw-login-loading::before,#pw-login-loading::after{content:none!important;display:none!important}
#pw-login-loading{position:fixed;inset:0;z-index:9999;color:var(--ink,#eef2f0);font-family:var(--font,system-ui,sans-serif);display:grid;place-items:center;padding:24px;background:var(--bg,#0b0f0d);animation:pw-fade .3s ease both}
.pw-load-inner{width:min(520px,100%)}
.pw-load-path{width:132px;height:132px;display:block;margin:0 0 18px -10px;overflow:visible}
.pw-load-path path{fill:none;stroke-width:3.2;stroke-linecap:round}
.pw-load-path .track{stroke:var(--line,rgba(127,127,127,.3))}
.pw-load-path .draw{stroke:var(--acc-text,#2f9e74);stroke-dasharray:1;stroke-dashoffset:1;animation:pw-draw 2.6s cubic-bezier(.6,0,.3,1) infinite}
.pw-load-path .goal{fill:var(--acc-text,#2f9e74);transform-origin:56px 39px;animation:pw-goal 2.6s ease infinite}
@keyframes pw-draw{0%{stroke-dashoffset:1}55%,80%{stroke-dashoffset:0}100%{stroke-dashoffset:-1}}
@keyframes pw-goal{0%,45%{transform:scale(.4);opacity:.3}60%,85%{transform:scale(1.25);opacity:1}100%{transform:scale(.4);opacity:.3}}
#pw-login-loading h1{font:400 clamp(34px,5vw,48px)/1.05 var(--serif,Georgia,serif);letter-spacing:-.01em;margin:0 0 10px}
.pw-load-sub{margin:0 0 26px;color:var(--mute,#7d8783);font-size:15px;max-width:44ch}
.pw-load-steps{list-style:none;margin:0;padding:0;display:grid;gap:2px}
.pw-load-steps li{position:relative;padding:11px 0 11px 30px;color:var(--mute,#7d8783);font-size:15px;border-top:1px solid var(--rule,rgba(127,127,127,.18));transition:color .3s ease}
.pw-load-steps li::before{content:"";position:absolute;left:4px;top:50%;width:10px;height:10px;margin-top:-5px;border-radius:50%;border:1.5px solid var(--line,rgba(127,127,127,.3));transition:background-color .3s ease,border-color .3s ease}
.pw-load-steps li.now{color:var(--ink,#eef2f0);font-weight:500}
.pw-load-steps li.now::before{border-color:var(--acc-text,#2f9e74);animation:pw-blink 1.2s ease-in-out infinite}
.pw-load-steps li.done{color:var(--ink,#eef2f0)}
.pw-load-steps li.done::before{background:var(--acc-text,#2f9e74);border-color:var(--acc-text,#2f9e74)}
.pw-load-time{margin:18px 0 0;font-size:13px;color:var(--mute,#7d8783);font-variant-numeric:tabular-nums}
`;
  function showLoginLoading() {
    let overlay = document.getElementById('pw-login-loading');
    if (!overlay) {
      overlay = document.createElement('div');
      overlay.id = 'pw-login-loading';
      overlay.setAttribute('role', 'status');
      overlay.setAttribute('aria-live', 'polite');
      overlay.innerHTML = '<div class="pw-load-inner"><svg class="pw-load-path" viewBox="0 0 64 64" aria-hidden="true"><path class="track" d="M8 46c12 0 10-21 23-21s9 14 25 14"/><path class="draw" pathLength="1" d="M8 46c12 0 10-21 23-21s9 14 25 14"/><circle class="goal" cx="56" cy="39" r="3.2"/></svg>'
        + '<h1>Getting your school day ready</h1><p class="pw-load-sub">Pathwise is reading Genesis for you. Your schedule and grades show first; assignments keep loading after that.</p>'
        + '<ol class="pw-load-steps">' + LOAD_STEPS.map(([,t]) => '<li>' + t + '</li>').join('') + '</ol>'
        + '<p class="pw-load-time"><span id="pw-load-status-text">Connecting to Genesis…</span> · <span id="pw-load-secs">0 s</span></p></div>';
      if (!document.getElementById('pw-load-css')) { const st = document.createElement('style'); st.id = 'pw-load-css'; st.textContent = LOAD_CSS; document.head.appendChild(st); }
      document.body.appendChild(overlay);
      const t0 = Date.now(), items = overlay.querySelectorAll('.pw-load-steps li');
      const tick = () => { const s = (Date.now() - t0) / 1000; let cur = 0; LOAD_STEPS.forEach(([at], i) => { if (s >= at) cur = i; });
        items.forEach((li, i) => { li.className = i < cur ? 'done' : i === cur ? 'now' : ''; });
        const el = document.getElementById('pw-load-secs'); if (el) el.textContent = Math.floor(s) + ' s'; };
      tick(); loadTimer = setInterval(tick, 500);
    }
    document.body.style.overflow = 'hidden';
    const b = document.querySelector('button[data-act="login"]');
    if (b) b.disabled = true;
  }
  function hideLoginLoading() {
    const overlay = document.getElementById('pw-login-loading');
    if (overlay) overlay.remove();
    clearInterval(loadTimer); loadTimer = null;
    document.body.style.overflow = '';
    const b = document.querySelector('button[data-act="login"]');
    if (b) b.disabled = false;
  }
  const toast = (msg, ms = 7000) => {
    let t = document.getElementById('pw-toast');
    if (!t) { t = document.createElement('div'); t.id = 'pw-toast'; t.setAttribute('role', 'status');
      document.body.appendChild(t); }
    t.textContent = msg; t.hidden = false; clearTimeout(t._h); t._h = setTimeout(() => (t.hidden = true), ms);
  };
  function gradeFingerprint(d) {
    const list = xs => (xs || []).map(k => ({ n:k.n, g:k.g, cats:(k.cats || []).map(c => ({ n:c.n, items:(c.items || []).filter(i => !i.h).map(i => [i.n,i.s,i.m]) })) }));
    return JSON.stringify({ courses:list(d.courses), markingPeriods:Object.fromEntries(Object.entries(d.markingPeriods || {}).map(([mp,c])=>[mp,list(c)])) });
  }
  function notifyChanged() {
    if (localStorage.getItem('pathwise:alerts') !== '1' || !('Notification' in window) || Notification.permission !== 'granted') return;
    const n = new Notification('Pathwise: grades changed', { body:'Genesis has new or updated grade information. Open Pathwise to review it.' });
    n.onclick = () => { window.focus(); n.close(); };
  }
  const PERSONAL_KEYS = ['notes','done','myClubs','schoolCourses','targets','goal','w','day','clock','tourDone','customColleges','collegeStatus','clubStatus','personalEvents','show','q','st','cw','wi','markingPeriod','currentMp','gpaScope'];
  let cloudReady = false, suppressCloudSave = false, cloudTimer = 0, cloudSaveBusy = false, cloudSaveAgain = false;
  const personalSnapshot = () => {
    const data = {};
    for (const key of PERSONAL_KEYS) if (typeof S !== 'undefined' && Object.prototype.hasOwnProperty.call(S, key)) data[key] = S[key];
    data.theme = localStorage.getItem('pathwise:theme') || 'light';
    data.accent = localStorage.getItem('pathwise:accent') || '';
    return data;
  };
  function applyPersonalData(data) {
    if (!data || typeof data !== 'object') return;
    suppressCloudSave = true;
    for (const key of PERSONAL_KEYS) if (Object.prototype.hasOwnProperty.call(data, key)) S[key] = data[key];
    if (typeof data.theme === 'string' && ['light','dark'].includes(data.theme)) {
      localStorage.setItem('pathwise:theme', data.theme);
      document.documentElement.dataset.theme = data.theme;
    }
    if (typeof data.accent === 'string' && /^#[0-9a-f]{6}$/i.test(data.accent)) {
      localStorage.setItem('pathwise:accent', data.accent);
      if (typeof applyAccent === 'function') applyAccent(data.accent, false);
    }
    suppressCloudSave = false;
  }
  async function savePersonalData() {
    if (!credentials || !S.auth || !cloudReady || suppressCloudSave) return;
    if (cloudSaveBusy) { cloudSaveAgain = true; return; }
    cloudSaveBusy = true;
    try {
      await post('/api/student-data', { ...credentials, action: 'save', data: personalSnapshot() });
    } catch (e) {
      console.warn('[Pathwise] Could not sync personal data:', e.message);
      toast('Your changes are saved on this device, but cloud sync failed. ' + e.message, 9000);
    } finally {
      cloudSaveBusy = false;
      if (cloudSaveAgain) { cloudSaveAgain = false; savePersonalData(); }
    }
  }
  function schedulePersonalSave() {
    if (!cloudReady || suppressCloudSave || !credentials || !S.auth) return;
    clearTimeout(cloudTimer);
    cloudTimer = setTimeout(savePersonalData, 900);
  }
  window.addEventListener('pathwise:state-saved', schedulePersonalSave);
  async function loadPersonalData() {
    if (!credentials) return null;
    const result = await post('/api/student-data', { ...credentials, action: 'load' });
    return result.data || null;
  }
  function adopt(d) {
    const identityChanged = !d.accountKey || !S.accountKey || S.accountKey !== d.accountKey;
    if (identityChanged) {
      S.notes = { goals:'', free:'', hw:[], join:[] }; S.done=[]; S.myClubs=[]; S.schoolCourses=[]; S.targets=[];
      S.goal='eng'; S.w={AP:1,Honors:0.5,CP:0}; S.day='A'; S.clock=''; S.tourDone=0;
    }
    const savedPeriods = !identityChanged ? { ...(S.markingPeriods || {}) } : {};
    if (!identityChanged && S.markingPeriod && S.courses) savedPeriods[S.markingPeriod] = S.courses;
    // Merge per period: keep targets and hand-added grades, and keep saved assignments for periods Genesis sent grades-only.
    // Genesis shows the due date, not when a score was posted. Stamp each score with the sync that first saw it
    // (or saw it change), so Newest grades can list a just-entered score for an old test first. First sync: no stamps.
    const known = Object.keys(savedPeriods).length > 0, now = Date.now();
    const stamp = (k, o) => { if (!known || !o || !(o.cats || []).some(c => (c.items || []).length)) return; (k.cats || []).forEach(c => { const oc = o && (o.cats || []).find(x => x.n === c.n);
      (c.items || []).forEach(i => { if (i.h) return; const p = oc && oc.items.find(x => !x.h && (i.id ? x.id === i.id : x.n === i.n));
        if (!p) i.seen = now; else if (+(p.os ?? p.s) !== +i.s || +(p.om ?? p.m) !== +i.m) i.seen = now; else if (p.seen) i.seen = p.seen; }); }); };
    const hydrate = (incoming, prev) => { const old = new Map((prev || []).map(k => [k.n,k])); return (incoming || []).map(raw => {
      const k = structuredClone(raw), o = old.get(k.n); k.target = o && Number.isFinite(+o.target) ? +o.target : 90; stamp(k, o);
      if (o && o.mp && o.mp === k.mp && !(k.cats || []).length && (o.cats || []).length) k.cats = structuredClone(o.cats);   // same period only
      else if (o) (k.cats || []).forEach(c => { const oc=(o.cats||[]).find(x=>x.n===c.n); if(oc) c.items.push(...oc.items.filter(i=>i.h)); });
      return k;
    }); };
    S.markingPeriods = { ...savedPeriods };
    Object.entries(d.markingPeriods || {}).forEach(([mp,courses]) => { S.markingPeriods[mp]=hydrate(courses, savedPeriods[mp]); });
    // Genesis picks the period to show (the latest one with grades); a fresh sync follows it.
    S.markingPeriod = d.markingPeriod && S.markingPeriods[d.markingPeriod] ? d.markingPeriod : (S.markingPeriod && S.markingPeriods[S.markingPeriod] ? S.markingPeriod : Object.keys(S.markingPeriods).sort().pop() || 'MP1');
    S.currentMp = d.currentMarkingPeriod || S.markingPeriod;
    S.courses = S.markingPeriods[S.markingPeriod] || hydrate(d.courses || [], savedPeriods[S.markingPeriod]);
    S.markingPeriods[S.markingPeriod] = S.courses;
    S.schedule = Array.isArray(d.schedule) ? d.schedule : []; if (d.school !== S.district) S.school = clubSchoolFor(d.school || 'sb'); S.district = d.school || 'sb'; S.demo=0; S.auth=1; S.open=null;
    if (d.accountKey) S.accountKey=d.accountKey;
    if (d.name) S.name=d.name; else if (identityChanged) S.name='Genesis Student';
    if (Number(d.grade)>=9 && Number(d.grade)<=12) S.grade=Number(d.grade); else if (identityChanged) S.grade=0;
    save(); render();
    if (window.pathwiseMaybeTour) setTimeout(window.pathwiseMaybeTour, 250);
  }
  async function syncFromGenesis({ manual = false } = {}) {
    if (!credentials) throw new Error('Sign in again to sync.');
    const d = await post('/api/sync', credentials); const nextFingerprint = gradeFingerprint(d);
    const changed = !!lastFingerprint && nextFingerprint !== lastFingerprint;
    const personalBefore = cloudReady ? personalSnapshot() : null;
    adopt(d);
    if (personalBefore) applyPersonalData(personalBefore);
    lastFingerprint = nextFingerprint;
    localStorage.setItem('pathwise:lastSync', String(Date.now())); syncUI();
    if (changed) notifyChanged();
    if (manual) toast(d.scheduleWarning ? 'Sync finished. Schedule warning: ' + d.scheduleWarning : 'Grades and schedule synced with Genesis.');
    return d;
  }  // The sync button lives in the header markup and stays visible whenever someone is signed in.
  // Without credentials in memory (demo, page reload, expired session) it offers sign-in instead of vanishing.
  let syncBusy = false;
  const syncTime = () => { const t = +localStorage.getItem('pathwise:lastSync'); return t ? new Date(t).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }) : ''; };
  function syncUI() {
    const b = document.getElementById('pw-sync'), when = document.getElementById('pw-sync-when');
    if (!b || typeof S === 'undefined') return;
    b.hidden = !S.auth;
    if (when) when.textContent = S.auth && credentials && syncTime() ? 'Synced ' + syncTime() : '';
    if (syncBusy) return;
    b.classList.toggle('idle', !credentials);
    b.querySelector('.sync-t').textContent = credentials ? 'Sync now' : 'Sign in to sync';
    b.title = credentials ? 'Pull the latest grades and schedule from Genesis' : 'Sign in with Genesis to sync live grades';
  }
  window.pathwiseSyncUI = syncUI;
  document.addEventListener('click', async e => {
    const b = e.target.closest('#pw-sync'); if (!b || syncBusy) return;
    if (!credentials) { dropSession(); S.auth = 0; save(); render(); document.getElementById('gu')?.focus(); return; }
    syncBusy = true; b.disabled = true; b.classList.add('busy'); b.querySelector('.sync-t').textContent = 'Syncing…';
    try { await syncFromGenesis({ manual: true }); }
    catch (err) {
      if (err.status === 401) { dropSession(); toast('Genesis sign-in expired or was rejected. Sign in again to sync.'); }
      else toast('Sync failed: ' + err.message);
    }
    syncBusy = false; b.disabled = false; b.classList.remove('busy'); syncUI();
  });
  // After a quick sign-in: fetch assignments and past periods, then swap them in without closing what's open.
  async function loadDetails() {
    window.pwLoadingDetail = 1; syncBusy = true; syncUI(); render();
    try {
      const d = await post('/api/sync', { ...credentials, full: true }); const personalBefore = cloudReady ? personalSnapshot() : null;
      // what the student is looking at by the time the data arrives
      const keepTab = TAB, keepOpen = S.open != null && S.courses[S.open] ? S.courses[S.open].n : null, keepMp = S.markingPeriod;
      window.pwLoadingDetail = 0; adopt(d); if (personalBefore) applyPersonalData(personalBefore);
      if (keepMp && S.markingPeriods[keepMp] && keepMp !== S.markingPeriod) { S.markingPeriods[S.markingPeriod] = S.courses; S.markingPeriod = keepMp; S.courses = S.markingPeriods[keepMp]; }
      TAB = keepTab; if (keepOpen) { const i = S.courses.findIndex(k => k.n === keepOpen); S.open = i >= 0 ? i : null; }
      lastFingerprint = gradeFingerprint(d); localStorage.setItem('pathwise:lastSync', String(Date.now()));
      toast('Assignments loaded. Grades auto-sync every 10 minutes while this tab stays open.');
    } catch (e) { window.pwLoadingDetail = 0; toast('Signed in, but assignments did not load: ' + e.message + '. Use Sync now to retry.', 9000); }
    finally { syncBusy = false; syncUI(); render(); }
  }
  // Settings → Connect a watch. Only a saved sign-in can approve a watch.
  // Settings → Delete my saved data. Stops cloud saving for this sign-in so the next keystroke doesn't re-upload it.
  window.pwDeleteSaved = () => credentials ? post('/api/student-data', { ...credentials, action: 'delete' }).then(r => { cloudReady = false; return r; }) : Promise.reject(new Error('Sign in with Genesis again first.'));
  window.pwApprovePair = code => credentials && credentials.web ? post('/api/pair', { ...credentials, action: 'approve', code }) : Promise.reject(new Error('Sign in with Genesis again, then connect the watch.'));
  async function attemptLogin() {
    const u = document.getElementById('gu'), p = document.getElementById('gp');
    const user = u && u.value.trim(), pass = p && p.value;
    if (!user || !pass) { note('Enter your Genesis username and password.'); (user ? p : u)?.focus(); return; }
    const school = window.pwDistrict ? window.pwDistrict() : 'sb';
    if (!school) { note("Pick your district from the list, or paste your district's Genesis login address."); document.getElementById('gs')?.focus(); return; }
    showLoginLoading();
    const status = document.getElementById('pw-load-status-text');
    try {
      if (status) status.textContent = 'Connecting to Genesis…';
      // Quick sign-in: this period's grades and the schedule. Assignments and past periods load right after, in the background.
      await loggingOut;   // a late sign-out must not delete the cookie this sign-in is about to set
      const d = await post('/api/login', { user, pass, school, quick: true });
      const pre = d.personal; delete d.personal;
      if (status) status.textContent = 'Loading your saved Pathwise notes and homework…';
      credentials = d.saved ? { web: true } : { user, pass, school };
      localStorage.removeItem(LOGOUT_KEY);
      if (!d.saved) { localStorage.removeItem(COOKIE_KEY); localStorage.removeItem(OLD_KEY); }
      localStorage.setItem('pathwise:signed-in', '1'); // the landing page sends real users straight to /app
      if (!d.saved) setTimeout(() => toast('Signed in, but the server could not create a saved sign-in, so a reload will ask you to sign in again.', 9000), 800);
      localStorage.setItem('pathwise:lastSync', String(Date.now())); cloudReady = false; lastFingerprint = gradeFingerprint(d); p.value = '';
      let savedPersonal = null, personalLoaded = false;
      try { savedPersonal = pre ? pre.data : await loadPersonalData(); personalLoaded = true; }
      catch (cloudError) { console.warn('[Pathwise] Personal-data load failed:', cloudError.message); }
      adopt(d);
      if (savedPersonal) applyPersonalData(savedPersonal);
      cloudReady = personalLoaded;
      if (cloudReady) {
        save();
        if (!savedPersonal) schedulePersonalSave();
      } else {
        toast('Grades and schedule loaded, but saved notes/homework could not be loaded. Your cloud data was not overwritten. Reload and sign in again to retry.', 10000);
      }
      hideLoginLoading();
      note('');
      if (d.scheduleWarning) toast('Genesis connected, but schedule needs attention: ' + d.scheduleWarning, 8000);
      if (d.quick) loadDetails();
    } catch (err) {
      hideLoginLoading();
      if (err.debug) console.error('Pathwise gradebook parser diagnostics:', err.debug);
      note(err.message + (err.debug ? ' (debug details are in your browser console)' : ''));
      if (p) p.value = ''; credentials = null; lastFingerprint = '';
    }
  }
  document.addEventListener('click', e => {
    const b = e.target.closest('button[data-act="login"]'); if (!b) return;
    e.stopImmediatePropagation(); e.preventDefault();
    if (b.disabled) return;
    attemptLogin();
  }, true);
  document.addEventListener('submit', e => {
    if (e.target?.id !== 'genesis-login-form') return;
    e.preventDefault();
    e.stopImmediatePropagation();
    if (!document.querySelector('button[data-act="login"]')?.disabled) attemptLogin();
  }, true);
  document.addEventListener('keydown', e => {
    if (e.key !== 'Enter') return;
    const target = e.target;
    if (!target || !['gu','gp'].includes(target.id)) return;
    e.preventDefault();
    e.stopPropagation();
    if (!document.querySelector('button[data-act="login"]')?.disabled) attemptLogin();
  }, true);
  setInterval(async () => {
    // The timer exists only while this page is open. Never poll if signed out.
    if (!credentials || !S.auth) return;
    try { await syncFromGenesis(); }
    catch (e) {
      if (e.status === 401) { dropSession(); lastFingerprint = ''; syncUI(); toast('Automatic sync paused. Sign in to Genesis again.'); }
      else console.warn('[Pathwise] Automatic sync failed:', e.message);
    }
  }, 10 * 60 * 1000);
  document.addEventListener('click', e => {
    if (!e.target.closest('button[data-act="logout"]')) return;
    dropSession(); lastFingerprint = ''; cloudReady = false; clearTimeout(cloudTimer);
  }, true);
  // After a reload: pick the saved session back up, restore cloud notes, then refresh grades in the background.
  (async () => {
    if (localStorage.getItem(LOGOUT_KEY)) { serverLogout(); return; }
    const old = localStorage.getItem(OLD_KEY);
    if (!(old || localStorage.getItem(COOKIE_KEY)) || typeof S === 'undefined' || !S.auth || S.demo) return;
    credentials = old ? { session: old, web: true } : { web: true }; syncUI();
    // Drop the saved session only when the server says the token itself is bad or Genesis rejected the password;
    // a slow or flaky Genesis login on reload must not sign you out.
    const dead = e => e.status === 401 && /session is not available|sign in to genesis again|rejected the login/i.test(e.message);
    try { const data = await loadPersonalData(); if (data) applyPersonalData(data); cloudReady = true; save(); render(); }
    catch (e) { if (dead(e)) { dropSession(); syncUI(); toast('Your saved sign-in expired. Sign in to Genesis again to sync.'); return; } console.warn('[Pathwise] Restore: personal data not loaded:', e.message); }
    try { await syncFromGenesis(); } catch (e) { if (dead(e)) { dropSession(); syncUI(); } else console.warn('[Pathwise] Restore sync failed:', e.message); }
  })();
  syncUI();
})();
