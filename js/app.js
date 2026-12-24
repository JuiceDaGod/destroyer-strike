/* Vegas Experience shell: one wallet, the lobby, and whatever game is seated. */
(function () {
  var KEY = 'vegas-experience-v1';
  var LEGACY = 'destroyer-strike-v1';
  var MAX_CENTS = 99999999999999;
  var ATM_FEE = 599;
  var MARKER_LIMIT = 250000;
  var HAND_PAY = 200000;
  var APP_VERSION = '1.2.0';
  var UPDATE_APK = 'https://github.com/JuiceDaGod/destroyer-strike/releases/latest/download/VegasExperience.apk';
  var DENOMS = [
    { c: 1, label: '1¢', bets: [40, 80, 100, 200, 500, 1000] },
    { c: 5, label: '5¢', bets: [8, 20, 40, 80, 200, 400] },
    { c: 25, label: '25¢', bets: [2, 4, 8, 20, 40, 80] },
    { c: 100, label: '$1', bets: [1, 2, 5, 10, 25, 50] },
    { c: 500, label: '$5', bets: [1, 2, 4, 8, 12, 20] }
  ];
  var BILLS = [100, 500, 1000, 2000, 5000, 10000];
  var FAST = /[?&]fast=1/.test(location.search);
  var REDUCE = matchMedia('(prefers-reduced-motion: reduce)').matches;

  var S;
  var sheets = [];
  var gate = null;
  var seated = null;
  var ctrl = null;
  var pendingSit = null;
  var pendingEnter = null;
  var navIntent = null;
  var bellTimer = 0;
  var toastTimer = 0;
  var lastPointer = 0;
  var actx = null;
  var noiseBuf = null;
  var api;

  function $(id) { return document.getElementById(id); }
  function num(v) { return Number.isFinite(v) ? v : 0; }
  function freshLife() {
    return { bills: 0, ticketsIn: 0, ticketsOut: 0, wagered: 0, won: 0, rounds: 0, biggest: 0, fees: 0, atm: 0, advances: 0, repaid: 0, handpays: 0, netClosed: 0 };
  }
  function defaultState() {
    return {
      v: 2, active: false, startedAt: 0, startingPocket: 0, baseOnHand: 0, baseDebt: 0,
      pocket: 0, debt: 0, mute: false, tickets: [], ticketSeq: 0,
      session: freshLife(), life: freshLife(), log: [], lastSummary: null, games: {}
    };
  }
  function money(cents) {
    cents = Math.round(num(cents));
    var neg = cents < 0;
    var a = Math.abs(cents);
    return (neg ? '-' : '') + '$' + Math.floor(a / 100).toLocaleString('en-US') + '.' + String(a % 100).padStart(2, '0');
  }
  function parseMoney(str) {
    var s = String(str == null ? '' : str).trim().replace(/[$,\s]/g, '');
    if (!/^\d+(\.\d{0,2})?$/.test(s)) return null;
    var cents = Math.round(Number(s) * 100);
    if (!Number.isFinite(cents) || cents < 0 || cents > MAX_CENTS) return null;
    return cents;
  }
  function ticketSum() { return S.tickets.reduce(function (a, t) { return a + t.cents; }, 0); }
  function machinesTotal() {
    var n = 0;
    Object.keys(S.games).forEach(function (id) { n += num(S.games[id] && S.games[id].machine); });
    return n;
  }
  function onHand() { return S.pocket + ticketSum() + machinesTotal(); }
  function sessionNet() {
    return onHand() - num(S.baseOnHand) - num(S.session.atm) - (S.debt - num(S.baseDebt)) - num(S.session.fees);
  }
  function lifeNet() { return num(S.life.netClosed) + (S.active ? sessionNet() : 0); }
  function stamp(t) {
    return new Date(t || Date.now()).toLocaleString('en-US', { month: 'short', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit' });
  }
  function log(type, cents, note) {
    S.log.unshift({ t: Date.now(), type: type, cents: num(cents), note: note || '' });
    if (S.log.length > 200) S.log.length = 200;
  }
  function wait(ms) { return new Promise(function (r) { setTimeout(r, FAST ? Math.min(ms, 12) : ms); }); }
  function toast(msg) {
    var t = $('toast');
    t.textContent = msg;
    t.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { t.classList.remove('show'); }, 1600);
  }
  function ensureGame(id) {
    var mod = VE.byId(id);
    if (!mod || !mod.fresh) return null;
    if (!S.games[id]) S.games[id] = mod.fresh();
    if (mod.normalize) S.games[id] = mod.normalize(S.games[id]);
    return S.games[id];
  }
  function screenName() {
    if (gate) return 'gate';
    if (seated) return 'game';
    return 'lobby';
  }
  function shellRead() {
    return {
      screen: screenName(),
      phase: null,
      pocket: S.pocket,
      debt: S.debt,
      ticketCents: ticketSum(),
      machine: seated && S.games[seated] ? S.games[seated].machine : 0
    };
  }

  function save() {
    var data = {
      v: 2, active: S.active, startedAt: S.startedAt, startingPocket: S.startingPocket,
      baseOnHand: S.baseOnHand, baseDebt: S.baseDebt, pocket: S.pocket, debt: S.debt, mute: S.mute,
      tickets: S.tickets, ticketSeq: S.ticketSeq, session: S.session, life: S.life,
      log: S.log.slice(0, 200), lastSummary: S.lastSummary, games: S.games
    };
    try { localStorage.setItem(KEY, JSON.stringify(data)); } catch (e) {}
  }
  function adoptWallet(raw) {
    S.active = !!raw.active;
    S.startedAt = num(raw.startedAt);
    S.startingPocket = num(raw.startingPocket);
    S.baseOnHand = num(raw.baseOnHand);
    S.baseDebt = num(raw.baseDebt);
    S.pocket = num(raw.pocket);
    S.debt = num(raw.debt);
    S.mute = !!raw.mute;
    S.ticketSeq = num(raw.ticketSeq);
    S.tickets = Array.isArray(raw.tickets) ? raw.tickets.filter(function (t) { return t && t.id && num(t.cents) > 0; }) : [];
    S.tickets.forEach(function (t) { t.cents = num(t.cents); });
    S.session = Object.assign(freshLife(), raw.session || {});
    S.life = Object.assign(freshLife(), raw.life || {});
    S.log = Array.isArray(raw.log) ? raw.log.slice(0, 200) : [];
    S.lastSummary = raw.lastSummary || null;
  }
  function load() {
    S = defaultState();
    var raw = null;
    try { raw = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (e) { raw = null; }
    if (raw && raw.v === 2) {
      adoptWallet(raw);
      var games = raw.games || {};
      Object.keys(games).forEach(function (id) {
        var mod = VE.byId(id);
        var st = games[id];
        if (mod && mod.normalize) st = mod.normalize(st);
        S.games[id] = st;
      });
      return;
    }
    var legacy = null;
    try { legacy = JSON.parse(localStorage.getItem(LEGACY) || 'null'); } catch (e2) { legacy = null; }
    if (!legacy || typeof legacy !== 'object') return;
    adoptWallet(legacy);
    var mod = VE.byId('destroyer-strike');
    if (mod && mod.fresh) {
      var slot = mod.fresh();
      slot.machine = num(legacy.machine);
      slot.denom = legacy.denom;
      slot.betIdx = legacy.betIdx || 0;
      slot.round = legacy.round || null;
      slot.handpay = legacy.handpay || null;
      slot.lastWin = num(legacy.lastWin);
      slot.lastGrid = legacy.lastGrid || null;
      slot.lastShips = legacy.lastShips || null;
      slot.lastHits = legacy.lastHits || [];
      slot.lastRolls = legacy.lastRolls || [];
      S.games['destroyer-strike'] = mod.normalize ? mod.normalize(slot) : slot;
    }
    save();
  }

  function audio() {
    if (!actx) actx = new (window.AudioContext || window.webkitAudioContext)();
    if (actx.state === 'suspended') actx.resume();
    return actx;
  }
  function tone(freq, dur, type, vol, slide) {
    if (S.mute) return;
    var c = audio();
    var t = c.currentTime;
    var o = c.createOscillator();
    var g = c.createGain();
    o.type = type || 'sine';
    o.frequency.setValueAtTime(freq, t);
    if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(40, slide), t + dur);
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(c.destination);
    o.start(t); o.stop(t + dur + 0.02);
  }
  function noise(dur, vol, freq) {
    if (S.mute) return;
    var c = audio();
    if (!noiseBuf) {
      var len = Math.floor(c.sampleRate * 0.25);
      noiseBuf = c.createBuffer(1, len, c.sampleRate);
      var d = noiseBuf.getChannelData(0);
      for (var i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    }
    var t = c.currentTime;
    var src = c.createBufferSource();
    src.buffer = noiseBuf;
    var f = c.createBiquadFilter();
    f.type = 'bandpass';
    f.frequency.value = freq || 800;
    var g = c.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f); f.connect(g); g.connect(c.destination);
    src.start(t); src.stop(t + dur);
  }
  function sndClick() { tone(520, 0.04, 'square', 0.04); }
  function sndBill() { noise(0.18, 0.08, 300); setTimeout(function () { tone(180, 0.08, 'square', 0.05); }, 160); }
  function sndPrint() { var i = 0; var id = setInterval(function () { noise(0.03, 0.05, 1800); if (++i > 8) clearInterval(id); }, 45); }
  function sndTick() { tone(240 + Math.random() * 80, 0.03, 'square', 0.03); }
  function sndHit() { tone(420, 0.12, 'sawtooth', 0.06, 880); noise(0.1, 0.05, 600); }
  function sndMiss() { noise(0.14, 0.07, 240); tone(140, 0.1, 'sine', 0.04); }
  function sndSink() { [523, 659, 784, 1046].forEach(function (f, i) { setTimeout(function () { tone(f, 0.18, 'triangle', 0.07); }, i * 70); }); }
  function sndCoin() { tone(1600 + Math.random() * 400, 0.04, 'square', 0.03); }
  function sndBig() { [523, 659, 784, 1046, 1318].forEach(function (f, i) { setTimeout(function () { tone(f, 0.2, 'square', 0.05); }, i * 80); }); }
  function sndJack() { sndBig(); setTimeout(sndBig, 400); }
  function sndBell() { tone(880, 0.18, 'square', 0.06); tone(1320, 0.22, 'triangle', 0.04); }
  function buzz(p) { if (S.mute || !navigator.vibrate) return; try { navigator.vibrate(p); } catch (e) {} }
  function handpayOn() { return !!(seated && S.games[seated] && S.games[seated].handpay); }
  function startBell() {
    if (S.mute || bellTimer || !handpayOn()) return;
    var ring = function () { if (!handpayOn() || S.mute) { stopBell(); return; } sndBell(); buzz([80, 40, 80]); };
    ring();
    bellTimer = setInterval(ring, 900);
  }
  function stopBell() { if (bellTimer) clearInterval(bellTimer); bellTimer = null; }
  function muteSvg(on) {
    return on
      ? '<svg viewBox="0 0 24 24"><path d="M4 9h4l5-4v14l-5-4H4zm13 1l4 4m0-4l-4 4" fill="none" stroke="currentColor" stroke-width="2"/></svg>'
      : '<svg viewBox="0 0 24 24"><path d="M4 9h4l5-4v14l-5-4H4zM16 9a4 4 0 010 6" fill="none" stroke="currentColor" stroke-width="2"/></svg>';
  }
  function paintMute() {
    document.querySelectorAll('[data-act="mute"]').forEach(function (node) {
      node.innerHTML = muteSvg(S.mute);
      node.setAttribute('aria-pressed', S.mute ? 'true' : 'false');
    });
  }
  function walletText() {
    var s = 'PKT ' + money(S.pocket) + '  ·  TIX ' + money(ticketSum());
    if (S.debt > 0) s += '  ·  OWE ' + money(S.debt);
    else s += '  ·  #' + (S.active ? S.session.rounds : S.life.rounds);
    return s;
  }
  function paintWallet() {
    var text = walletText();
    ['lobbyWallet', 'wallet'].forEach(function (id) { var el = $(id); if (el) el.textContent = text; });
  }
  function refresh() {
    paintWallet();
    paintMute();
    if (ctrl) ctrl.render();
    else if (!gate) renderLobby();
  }

  function newTicket(cents, kind, game) {
    S.ticketSeq = (S.ticketSeq || 0) + 1;
    var p = function (n) { return String(Math.floor(Math.abs(n)) % 10000).padStart(4, '0'); };
    var id = p(Date.now() / 1000) + '-' + p(S.ticketSeq) + '-' + p(Math.random() * 10000) + '-' + p(Math.random() * 10000);
    return { id: id, cents: cents, at: Date.now(), kind: kind, game: game || '' };
  }
  function gameLabel(id) {
    var mod = VE.byId(id);
    return mod ? mod.name : '';
  }
  function voucher(ticket) {
    var where = ticket.game ? gameLabel(ticket.game) : '';
    return '<div class="ticket"><div class="t-brand">VEGAS EXPERIENCE</div><div class="t-kind">'
      + (ticket.kind === 'handpay' ? 'HAND PAY' : 'CASHOUT') + ' VOUCHER</div>'
      + (where ? '<div class="t-kind">' + where.toUpperCase() + '</div>' : '')
      + '<div class="t-amt">' + money(ticket.cents) + '</div><div class="t-date">' + stamp(ticket.at) + '</div><div class="t-id">' + ticket.id + '</div>'
      + '<div class="t-foot">Play-money ticket<br>Insert in a machine or redeem at the cashier</div></div>';
  }
  function attendant() {
    return '<svg viewBox="0 0 64 78" aria-hidden="true"><circle cx="32" cy="16" r="10" fill="#f1c7a4"/><path d="M18 18c2-10 26-10 28 0" fill="#3a2418"/><rect x="20" y="28" width="24" height="28" rx="6" fill="#1d3d78"/><path d="M24 28h16l-2 10H26z" fill="#f4f7fb"/><rect x="29" y="30" width="6" height="6" fill="#e0b44a"/><rect x="16" y="32" width="8" height="18" rx="3" fill="#16325f"/><rect x="40" y="32" width="8" height="18" rx="3" fill="#16325f"/><rect x="22" y="54" width="8" height="16" fill="#222"/><rect x="34" y="54" width="8" height="16" fill="#222"/></svg>';
  }
  function insertMoneyInto(id, cents, note) {
    ensureGame(id);
    if (cents <= 0) return 'Enter an amount.';
    if (cents > S.pocket) return 'Not enough pocket cash.';
    if (S.games[id].machine > MAX_CENTS - cents) return 'The meter cannot hold that much.';
    S.pocket -= cents;
    S.games[id].machine += cents;
    S.session.bills += cents;
    S.life.bills += cents;
    log('bill-in', cents, note || 'Bill');
    save();
    return '';
  }
  function cashOut(cents) {
    if (!seated) return null;
    var slot = S.games[seated];
    if (cents <= 0 || cents > slot.machine) return null;
    slot.machine -= cents;
    var ticket = newTicket(cents, 'cashout', seated);
    S.tickets.push(ticket);
    S.session.ticketsOut += cents;
    S.life.ticketsOut += cents;
    log('ticket-out', cents, ticket.id);
    save();
    sndPrint();
    return ticket;
  }
  function insertTicket(id) {
    if (!seated) return;
    var i = S.tickets.findIndex(function (t) { return t.id === id; });
    if (i < 0) return;
    var t = S.tickets.splice(i, 1)[0];
    S.games[seated].machine += t.cents;
    S.session.ticketsIn += t.cents;
    S.life.ticketsIn += t.cents;
    log('ticket-in', t.cents, t.id);
    save();
    sndBill();
  }
  function redeemTicket(id) {
    var i = S.tickets.findIndex(function (t) { return t.id === id; });
    if (i < 0) return;
    var t = S.tickets.splice(i, 1)[0];
    S.pocket += t.cents;
    log('redeem', t.cents, t.id);
    save();
    sndBill();
  }
  function atm(cents) {
    if (cents <= 0) return 'Enter an amount.';
    if (S.pocket > MAX_CENTS - cents) return 'Pocket cannot hold that much.';
    S.pocket += cents;
    S.session.atm += cents;
    S.life.atm += cents;
    S.session.fees += ATM_FEE;
    S.life.fees += ATM_FEE;
    log('atm', cents, 'Dispensed ' + money(cents) + ' · fee ' + money(ATM_FEE));
    save();
    sndBill();
    return '';
  }
  function advance(cents) {
    if (cents <= 0) return 'Enter an amount.';
    if (S.debt + cents > MARKER_LIMIT) return 'That is over the ' + money(MARKER_LIMIT) + ' marker limit.';
    var fee = Math.max(1, Math.round(cents * 0.04));
    S.pocket += cents;
    S.debt += cents;
    S.session.advances += cents;
    S.life.advances += cents;
    S.session.fees += fee;
    S.life.fees += fee;
    log('advance', cents, 'Received ' + money(cents) + ' · fee ' + money(fee));
    save();
    sndBill();
    return '';
  }
  function repay(cents) {
    cents = Math.min(cents, S.pocket, S.debt);
    if (cents <= 0) return 'Nothing to repay from pocket.';
    S.pocket -= cents;
    S.debt -= cents;
    S.session.repaid += cents;
    S.life.repaid += cents;
    log('repay', cents, 'From pocket');
    save();
    return '';
  }
  function repayTicket(id) {
    var i = S.tickets.findIndex(function (t) { return t.id === id; });
    if (i < 0 || S.debt <= 0) return;
    var t = S.tickets[i];
    var use = Math.min(t.cents, S.debt);
    S.debt -= use;
    S.session.repaid += use;
    S.life.repaid += use;
    t.cents -= use;
    if (t.cents <= 0) S.tickets.splice(i, 1);
    log('repay', use, 'From ticket ' + t.id);
    save();
  }

  function showSheet() {
    var ov = $('overlay');
    if (!sheets.length) { ov.hidden = true; $('sheet').innerHTML = ''; return; }
    ov.hidden = false;
    $('sheet').innerHTML = sheets[sheets.length - 1].html;
  }
  function openSheet(html, opts) {
    sheets.push({ html: html, lock: !!(opts && opts.lock), kind: opts && opts.kind });
    showSheet();
    history.pushState({ ve: (opts && opts.lock) ? 'lock' : 'sheet' }, '');
  }
  function replaceSheet(html) {
    if (!sheets.length) return openSheet(html);
    sheets[sheets.length - 1].html = html;
    showSheet();
  }
  function closeTop() {
    if (!sheets.length) return;
    var ve = history.state && history.state.ve;
    if (ve === 'sheet' || ve === 'lock') history.back();
    else { sheets.pop(); showSheet(); }
  }
  function unlockSheet() {
    if (!sheets.length) return;
    sheets[sheets.length - 1].lock = false;
    sheets[sheets.length - 1].kind = '';
  }
  function err(msg) {
    var e = $('sheet-err') || $('gate-err');
    if (e) e.textContent = msg || '';
  }
  function fieldHtml(id, placeholder) {
    return '<input class="field" id="' + id + '" inputmode="decimal" autocomplete="off" placeholder="' + placeholder + '">';
  }
  function billsHtml(act) {
    return '<div class="bills">' + BILLS.map(function (c) {
      var disabled = (c > S.pocket && act !== 'atm-pick' && act !== 'adv-pick' && act !== 'sit-bill') ? ' disabled' : '';
      if (act === 'sit-bill' && c > S.pocket) disabled = ' disabled';
      return '<button type="button" class="btn" data-act="' + act + '" data-cents="' + c + '"' + disabled + '>' + money(c) + '</button>';
    }).join('') + '</div>';
  }

  function paintGate() {
    var g = $('gate');
    g.hidden = false;
    $('lobby').hidden = true;
    $('stage').hidden = true;
    var carried = [];
    VE.all().forEach(function (mod) {
      var st = S.games[mod.id];
      if (st && st.machine > 0) carried.push(money(st.machine) + ' still credited on ' + mod.name);
    });
    if (ticketSum() > 0) carried.push(money(ticketSum()) + ' in tickets');
    if (S.debt > 0) carried.push(money(S.debt) + ' marker still owed');
    var last = '';
    if (S.lastSummary) last = 'Last session you walked in with ' + money(S.lastSummary.walkedIn) + ' and walked out with ' + money(S.lastSummary.walkedOut) + '.';
    g.innerHTML = '<div class="marquee"><div class="bulbs"></div><div class="logo">VEGAS EXPERIENCE</div><div class="tag">PLAY MONEY · THIS PHONE ONLY</div></div>'
      + '<form class="gate-card" id="gform"><h2>How much cash do you have in your pocket?</h2>'
      + (carried.length ? '<p class="hint">' + carried.join(' · ') + '</p>' : '')
      + (last ? '<p class="hint">' + last + '</p>' : '')
      + '<input id="amt" inputmode="decimal" autocomplete="off" enterkeyhint="done" aria-label="Pocket cash" placeholder="0.00">'
      + '<p class="err" id="gate-err"></p><button class="btn gold" id="gate-go" type="submit">Continue</button></form>';
    $('gform').addEventListener('submit', function (e) { e.preventDefault(); onPocket(); });
  }
  function onPocket() {
    var cents = parseMoney($('amt').value);
    if (cents === null) { err('Enter an amount, like 100 or 0.'); return; }
    S.active = true;
    S.startedAt = Date.now();
    S.startingPocket = cents;
    S.pocket = cents;
    S.session = freshLife();
    S.baseDebt = S.debt;
    S.baseOnHand = onHand();
    log('session-start', cents, 'Pocket declared');
    save();
    gate = null;
    showLobby();
    history.replaceState({ ve: 'lobby' }, '');
  }
  function emblem(id) {
    var art = {
      'destroyer-strike': '<svg viewBox="0 0 64 64"><circle cx="32" cy="32" r="22" fill="none" stroke="#7ad7ff" stroke-width="2"/><circle cx="32" cy="32" r="12" fill="none" stroke="#7ad7ff" stroke-width="1.4"/><path d="M32 8v48M8 32h48" stroke="#b8f0ff" stroke-width="1.2"/><circle cx="40" cy="24" r="3" fill="#ffe7a0"/></svg>',
      blackjack: '<svg viewBox="0 0 64 64"><rect x="14" y="12" width="24" height="34" rx="3" fill="#f7f1e4" stroke="#c9a24a"/><rect x="26" y="18" width="24" height="34" rx="3" fill="#fff" stroke="#c9a24a"/><text x="38" y="40" text-anchor="middle" font-size="16" fill="#b01018">A</text></svg>',
      'free-bet-blackjack': '<svg viewBox="0 0 64 64"><rect x="16" y="14" width="32" height="38" rx="4" fill="#f7f1e4" stroke="#e0b44a"/><text x="32" y="38" text-anchor="middle" font-size="14" fill="#1a1208">21</text></svg>',
      'blackjack-trainer': '<svg viewBox="0 0 64 64"><path d="M12 18h28v30H12z" fill="#f4e2b0" stroke="#c9a24a"/><path d="M40 18l12 6v30l-12-6z" fill="#e0b44a"/><path d="M18 26h16M18 32h16M18 38h12" stroke="#6a4a18" stroke-width="1.6"/></svg>',
      baccarat: '<svg viewBox="0 0 64 64"><rect x="12" y="16" width="18" height="28" rx="2" fill="#f7f1e4"/><rect x="34" y="16" width="18" height="28" rx="2" fill="#f7f1e4"/><text x="21" y="35" text-anchor="middle" font-size="12" fill="#1d4ed8">P</text><text x="43" y="35" text-anchor="middle" font-size="12" fill="#b01018">B</text></svg>',
      'no-commission-baccarat': '<svg viewBox="0 0 64 64"><rect x="18" y="12" width="28" height="40" rx="3" fill="#f7f1e4" stroke="#e0b44a"/><text x="32" y="38" text-anchor="middle" font-size="18" fill="#b01018">6</text></svg>',
      roulette: '<svg viewBox="0 0 64 64"><circle cx="32" cy="32" r="22" fill="#3a2410" stroke="#e0b44a" stroke-width="3"/><circle cx="32" cy="32" r="14" fill="#0a7a32"/><circle cx="32" cy="32" r="6" fill="#c9a24a"/><circle cx="46" cy="22" r="3" fill="#fff"/></svg>',
      'cosmic-crash': '<svg viewBox="0 0 64 64"><path d="M32 8l8 22h-6v18h-4V30h-6z" fill="#ffe7a0"/><path d="M28 50c2 6 6 6 8 0" fill="#ff6a20"/><circle cx="18" cy="18" r="1.4" fill="#fff"/><circle cx="48" cy="14" r="1.2" fill="#fff"/><circle cx="50" cy="36" r="1" fill="#b8f0ff"/></svg>',
      'double-spin-roulette': '<svg viewBox="0 0 64 64"><circle cx="32" cy="32" r="22" fill="#1a1008" stroke="#e0b44a" stroke-width="3"/><circle cx="32" cy="32" r="12" fill="none" stroke="#ffe7a0" stroke-width="2"/><circle cx="32" cy="32" r="5" fill="#d4a017"/></svg>',
      'bubble-craps': '<svg viewBox="0 0 64 64"><ellipse cx="32" cy="34" rx="22" ry="16" fill="rgba(180,230,255,.18)" stroke="#b8e4ff" stroke-width="2"/><rect x="18" y="26" width="12" height="12" rx="2" fill="#c5161d"/><rect x="34" y="28" width="12" height="12" rx="2" fill="#f4f1ea"/></svg>',
      'crapless-craps': '<svg viewBox="0 0 64 64"><ellipse cx="32" cy="34" rx="22" ry="16" fill="rgba(180,230,255,.18)" stroke="#e0b44a" stroke-width="2"/><rect x="20" y="27" width="11" height="11" rx="2" fill="#c5161d"/><rect x="34" y="27" width="11" height="11" rx="2" fill="#f4f1ea"/><circle cx="46" cy="18" r="6" fill="#f4f1ea" stroke="#1a1208"/><text x="46" y="21" text-anchor="middle" font-size="7" fill="#1a1208">ON</text></svg>',
      'video-poker': '<svg viewBox="0 0 64 64"><rect x="10" y="16" width="44" height="32" rx="4" fill="#0a1840" stroke="#e0b44a"/><rect x="16" y="22" width="10" height="16" rx="1" fill="#f7f1e4"/><rect x="28" y="22" width="10" height="16" rx="1" fill="#f7f1e4"/><rect x="40" y="22" width="10" height="16" rx="1" fill="#f7f1e4"/></svg>',
      keno: '<svg viewBox="0 0 64 64"><rect x="12" y="14" width="40" height="36" rx="4" fill="#10183a" stroke="#e0b44a"/><circle cx="24" cy="28" r="4" fill="#e0b44a"/><circle cx="40" cy="28" r="4" fill="#2450a0"/><circle cx="24" cy="40" r="4" fill="#2450a0"/><circle cx="40" cy="40" r="4" fill="#e0b44a"/></svg>',
      bingo: '<svg viewBox="0 0 64 64"><rect x="14" y="12" width="36" height="40" rx="3" fill="#0a2040" stroke="#e0b44a"/><text x="32" y="28" text-anchor="middle" font-size="8" fill="#ffe7a0">BINGO</text><circle cx="24" cy="40" r="4" fill="#e0b44a"/><circle cx="40" cy="40" r="4" fill="#e0b44a"/></svg>',
      'big-six': '<svg viewBox="0 0 64 64"><circle cx="32" cy="32" r="22" fill="#7a1824" stroke="#e0b44a" stroke-width="3"/><path d="M32 32 L32 12 A20 20 0 0 1 50 40 Z" fill="#e0b44a"/><circle cx="32" cy="32" r="5" fill="#fff6c8"/></svg>',
      'casino-war': '<svg viewBox="0 0 64 64"><rect x="10" y="18" width="20" height="28" rx="2" fill="#f7f1e4"/><rect x="34" y="18" width="20" height="28" rx="2" fill="#f7f1e4"/><text x="20" y="36" text-anchor="middle" font-size="12" fill="#1a1208">K</text><text x="44" y="36" text-anchor="middle" font-size="12" fill="#b01018">A</text></svg>',
      'three-card-poker': '<svg viewBox="0 0 64 64"><rect x="8" y="20" width="16" height="24" rx="2" fill="#f7f1e4"/><rect x="24" y="16" width="16" height="24" rx="2" fill="#fff"/><rect x="40" y="20" width="16" height="24" rx="2" fill="#f7f1e4"/></svg>',
      'ultimate-texas-holdem': '<svg viewBox="0 0 64 64"><rect x="10" y="22" width="14" height="22" rx="2" fill="#f7f1e4"/><rect x="26" y="18" width="14" height="22" rx="2" fill="#fff"/><rect x="42" y="22" width="14" height="22" rx="2" fill="#f7f1e4"/><text x="32" y="54" text-anchor="middle" font-size="8" fill="#ffe7a0">UTH</text></svg>',
      'mississippi-stud': '<svg viewBox="0 0 64 64"><rect x="18" y="14" width="28" height="36" rx="3" fill="#f7f1e4"/><text x="32" y="38" text-anchor="middle" font-size="14" fill="#b01018">MS</text></svg>',
      'let-it-ride': '<svg viewBox="0 0 64 64"><circle cx="20" cy="32" r="10" fill="#e0b44a"/><circle cx="32" cy="32" r="10" fill="#c8962a"/><circle cx="44" cy="32" r="10" fill="#8a6410"/></svg>',
      'caribbean-stud': '<svg viewBox="0 0 64 64"><rect x="14" y="16" width="36" height="32" rx="4" fill="#0a3a48" stroke="#e0b44a"/><text x="32" y="38" text-anchor="middle" font-size="12" fill="#ffe7a0">CS</text></svg>',
      'huff-n-mansion': '<svg viewBox="0 0 64 64"><path d="M12 40 L32 16 L52 40 Z" fill="#e0b44a"/><rect x="20" y="40" width="24" height="12" fill="#b01018"/></svg>',
      'dragon-orb': '<svg viewBox="0 0 64 64"><circle cx="32" cy="32" r="16" fill="#e0a020"/><circle cx="32" cy="32" r="8" fill="#fff6c8"/></svg>',
      'vegas-triple-7s': '<svg viewBox="0 0 64 64"><rect x="8" y="18" width="14" height="28" rx="2" fill="#f7f1e4"/><rect x="25" y="18" width="14" height="28" rx="2" fill="#f7f1e4"/><rect x="42" y="18" width="14" height="28" rx="2" fill="#f7f1e4"/><text x="32" y="38" text-anchor="middle" font-size="12" fill="#b01018">7</text></svg>'
    };
    return '<span class="emblem" aria-hidden="true">' + (art[id] || art.roulette) + '</span>';
  }
  function renderLobby() {
    paintWallet();
    paintMute();
    var floor = $('floor');
    if (!floor) return;
    var sections = [
      { id: 'floor', title: 'CASINO FLOOR' },
      { id: 'poker', title: 'POKER' },
      { id: 'slots', title: 'SLOTS' }
    ];
    function tileHtml(mod) {
      var st = S.games[mod.id];
      if (!mod.available) {
        return '<div class="tile soon" data-game="' + mod.id + '" aria-disabled="true">'
          + emblem(mod.id)
          + '<span class="name">' + mod.name + '</span>'
          + (mod.note ? '<span class="note">' + mod.note + '</span>' : '')
          + '<span class="flag">COMING SOON</span></div>';
      }
      if (mod.practice) {
        return '<button type="button" class="tile live practice" data-game="' + mod.id + '">'
          + '<i class="bulbs"></i>'
          + emblem(mod.id)
          + '<span class="name">' + mod.name + '</span>'
          + '<span class="note">' + (mod.note || '') + '</span>'
          + '<span class="bal">No wallet · no credits</span>'
          + '<span class="flag">PRACTICE · NO MONEY</span></button>';
      }
      var bal = st && st.machine > 0 ? money(st.machine) + ' credits' : 'Credits empty';
      var flag = st && (st.round || st.handpay) ? 'ROUND IN PLAY' : 'OPEN';
      return '<button type="button" class="tile live" data-game="' + mod.id + '">'
        + '<i class="bulbs"></i>'
        + emblem(mod.id)
        + '<span class="name">' + mod.name + '</span>'
        + '<span class="note">' + (mod.note || '') + '</span>'
        + '<span class="bal">' + bal + '</span>'
        + '<span class="flag">' + flag + '</span></button>';
    }
    floor.innerHTML = sections.map(function (sec) {
      var mods = VE.all().filter(function (mod) { return (mod.section || 'floor') === sec.id; });
      if (!mods.length) return '';
      return '<div class="lobby-sec">' + sec.title + '</div>' + mods.map(tileHtml).join('');
    }).join('');
  }
  function showLobby() {
    if (window.VEChipDnd) VEChipDnd.clear();
    if (ctrl) { ctrl.shutdown(); ctrl = null; }
    seated = null;
    gate = null;
    $('gate').hidden = true;
    $('gate').innerHTML = '';
    $('stage').hidden = true;
    $('lobby').hidden = false;
    renderLobby();
  }
  function enterGame(id, opts) {
    var mod = VE.byId(id);
    if (!mod || !mod.available || !mod.mount) return;
    ensureGame(id);
    if (ctrl) ctrl.shutdown();
    seated = id;
    gate = null;
    $('gate').hidden = true;
    $('gate').innerHTML = '';
    $('lobby').hidden = true;
    $('stage').hidden = false;
    if (opts && opts.resume) history.replaceState({ ve: 'game', id: id }, '');
    else if (!history.state || history.state.ve !== 'game') history.pushState({ ve: 'game', id: id }, '');
    ctrl = mod.mount(api);
  }
  function onTile(id) {
    var mod = VE.byId(id);
    if (!mod || !mod.available) return;
    sndClick();
    if (mod.practice) { enterGame(id); return; }
    ensureGame(id);
    var st = S.games[id];
    if (st.round || st.handpay || st.machine > 0) enterGame(id);
    else openSit(id);
  }
  function openSit(id) {
    pendingSit = id;
    var mod = VE.byId(id);
    var bills = S.pocket > 0 ? billsHtml('sit-bill') : '<p class="hint">Your pockets are empty. Sit down and use the ATM if you want cash.</p>';
    openSheet('<h2>HOW MUCH GOES INTO ' + mod.name.toUpperCase() + '?</h2>'
      + '<p class="hint">Pocket ' + money(S.pocket) + '. The rest stays on you. You can insert more later.</p>'
      + bills
      + fieldHtml('sit-amt', 'Custom amount')
      + '<p class="err" id="sheet-err"></p>'
      + '<div class="acts"><button type="button" class="btn gold" data-act="sit-custom">Insert this amount</button>'
      + '<button type="button" class="btn ghost" data-act="sit-skip">Don\'t insert yet</button></div>');
  }
  function beginSit(cents) {
    if (cents > S.pocket) { err('That is more than you have in pocket.'); return; }
    if (cents > 0) {
      var msg = insertMoneyInto(pendingSit, cents, 'Opening bill');
      if (msg) { err(msg); return; }
      sndBill();
    }
    var id = pendingSit;
    sheets.pop();
    showSheet();
    if (history.state && (history.state.ve === 'sheet' || history.state.ve === 'lock')) {
      navIntent = 'enter';
      pendingEnter = id;
      history.back();
    } else enterGame(id);
  }
  function anyLockedRound() {
    return VE.all().some(function (mod) {
      if (mod.practice) return false;
      var st = S.games[mod.id];
      return st && (st.round || st.handpay);
    });
  }
  function settleSeat() {
    if (ctrl && ctrl.prepareCashOut) ctrl.prepareCashOut();
  }
  function requestLeave() {
    if (!seated || !ctrl) { showLobby(); return; }
    if (VE.byId(seated) && VE.byId(seated).practice) { finishLeave(); return; }
    settleSeat();
    if (S.games[seated] && S.games[seated].handpay) { refresh(); return; }
    if (!ctrl.canLeave()) { toast('Finish this round'); return; }
    if (S.games[seated].machine > 0) openLeave();
    else finishLeave();
  }
  function openLeave() {
    var mod = VE.byId(seated);
    var bal = S.games[seated].machine;
    openSheet('<h2>LEAVE ' + mod.name.toUpperCase() + '</h2>'
      + '<p class="hint">Credits on this machine ' + money(bal) + '.</p>'
      + '<div class="acts"><button type="button" class="btn gold" data-act="leave-ticket">Print a ticket for ' + money(bal) + '</button>'
      + '<button type="button" class="btn" data-act="leave-credits">Leave the credits on the machine</button>'
      + '<button type="button" class="btn ghost" data-act="close">Keep playing</button></div>');
  }
  function finishLeave() {
    sheets = [];
    showSheet();
    if (ctrl) ctrl.shutdown();
    ctrl = null;
    seated = null;
    showLobby();
    if (history.state && history.state.ve !== 'lobby') {
      navIntent = 'to-lobby';
      history.back();
    } else history.replaceState({ ve: 'lobby' }, '');
  }
  function leaveTicket() {
    var t = cashOut(S.games[seated].machine);
    if (!t) return;
    replaceSheet('<h2>TICKET OUT</h2>' + voucher(t) + '<div class="acts"><button type="button" class="btn gold" data-act="leave-done">To the lobby</button></div>');
    refresh();
  }

  function openCash() {
    if (!seated || S.games[seated].machine <= 0) return;
    openSheet('<h2>CASH OUT</h2><p class="hint">Available ' + money(S.games[seated].machine) + '</p>' + fieldHtml('cash-amt', 'Custom amount')
      + '<p class="err" id="sheet-err"></p><div class="acts"><button type="button" class="btn gold" data-act="cash-all">Ticket for ' + money(S.games[seated].machine) + '</button>'
      + '<button type="button" class="btn" data-act="cash-go">Print custom ticket</button><button type="button" class="btn ghost" data-act="close">Close</button></div>');
  }
  function showVoucher(ticket) {
    replaceSheet('<h2>TICKET OUT</h2>' + voucher(ticket) + '<div class="acts"><button type="button" class="btn gold" data-act="close">Done</button></div>');
    refresh();
  }
  function openBill() {
    if (!seated) return;
    var tix = S.tickets.map(function (t) {
      return '<div class="row"><span>' + t.id + '</span><b>' + money(t.cents) + '</b></div><button type="button" class="btn" data-act="tix-in" data-id="' + t.id + '">Insert this ticket</button>';
    }).join('');
    var html = '<h2>BILL ACCEPTOR</h2><p class="hint">Pocket ' + money(S.pocket) + ' · machine ' + money(S.games[seated].machine) + '</p>'
      + billsHtml('bill-amt') + fieldHtml('bill-amt', 'Custom amount') + '<p class="err" id="sheet-err"></p>'
      + '<button type="button" class="btn gold" data-act="bill-custom">Insert amount</button>'
      + (S.tickets.length ? '<h3>HELD TICKETS</h3>' + tix : '<p class="hint">No tickets in your wallet.</p>')
      + '<div class="acts"><button type="button" class="btn ghost" data-act="close">Close</button></div>';
    if (sheets.length && sheets[sheets.length - 1].html.indexOf('BILL ACCEPTOR') !== -1) replaceSheet(html);
    else openSheet(html);
  }
  function openService() {
    var machine = seated && S.games[seated] ? S.games[seated].machine : machinesTotal();
    openSheet('<h2>WALLET</h2><div class="row"><span>Pocket</span><b>' + money(S.pocket) + '</b></div>'
      + '<div class="row"><span>Tickets</span><b>' + money(ticketSum()) + '</b></div>'
      + '<div class="row"><span>' + (seated ? 'This machine' : 'Credits on machines') + '</span><b>' + money(machine) + '</b></div>'
      + '<div class="row"><span>Marker owed</span><b>' + money(S.debt) + '</b></div>'
      + '<div class="row"><span>Rounds</span><b>' + (S.active ? S.session.rounds : S.life.rounds) + '</b></div>'
      + '<div class="row"><span>Biggest win</span><b>' + money(S.active ? S.session.biggest : S.life.biggest) + '</b></div>'
      + '<div class="acts"><button type="button" class="btn" data-act="books">Bookkeeping</button>'
      + '<button type="button" class="btn" data-act="kiosk">Cashier / tickets</button>'
      + '<button type="button" class="btn" data-act="atm">ATM</button>'
      + '<button type="button" class="btn" data-act="marker">Marker / cash advance</button>'
      + '<button type="button" class="btn" data-act="end"' + (anyLockedRound() ? ' disabled' : '') + '>End session</button>'
      + (seated ? '<button type="button" class="btn" data-act="lobby">Back to the lobby</button>' : '')
      + '<button type="button" class="btn ghost" data-act="share">Share</button>'
      + '<button type="button" class="btn ghost" data-act="update-app">Update App · v' + APP_VERSION + '</button>'
      + '<button type="button" class="btn ghost" data-act="close">Close</button></div>');
  }
  function booksHtml(which) {
    var life = which === 'life';
    var bag = life ? S.life : S.session;
    var net = life ? lifeNet() : (S.active ? sessionNet() : (S.lastSummary ? S.lastSummary.net : 0));
    var rows = [
      ['Bills inserted', bag.bills], ['Tickets inserted', bag.ticketsIn], ['Tickets printed', bag.ticketsOut],
      ['Wagered', bag.wagered], ['Won', bag.won], ['ATM added', bag.atm], ['Marker advances', bag.advances],
      ['Marker repaid', bag.repaid], ['Fees', bag.fees], ['Hand pays', bag.handpays]
    ];
    var machines = VE.all().filter(function (m) { return m.available && S.games[m.id]; }).map(function (m) {
      return '<div class="row"><span>' + m.name + '</span><b>' + money(S.games[m.id].machine) + '</b></div>';
    }).join('');
    return '<h2>ACCOUNTING</h2><div class="acts row2"><button type="button" class="btn' + (life ? '' : ' gold') + '" data-act="books">Session</button>'
      + '<button type="button" class="btn' + (life ? ' gold' : '') + '" data-act="books-life">Lifetime</button></div>'
      + (S.active ? '<p class="hint">Walked in with ' + money(S.startingPocket) + ' in pocket. On hand now ' + money(onHand()) + '.</p>' : '')
      + '<div class="row"><span>Pocket</span><b>' + money(S.pocket) + '</b></div>'
      + '<div class="row"><span>Tickets</span><b>' + money(ticketSum()) + '</b></div>'
      + machines
      + '<div class="row"><span>On hand</span><b>' + money(onHand()) + '</b></div>'
      + '<div class="row"><span>Marker owed</span><b>' + money(S.debt) + '</b></div>'
      + rows.map(function (r) { return '<div class="row"><span>' + r[0] + '</span><b>' + money(r[1]) + '</b></div>'; }).join('')
      + '<div class="row"><span>Rounds</span><b>' + bag.rounds + '</b></div>'
      + '<div class="row"><span>Biggest win</span><b>' + money(bag.biggest) + '</b></div>'
      + '<div class="row"><span>Net</span><b>' + money(net) + '</b></div>'
      + '<p class="hint">Net = on hand − starting on hand − ATM added − marker change − fees. Play money only. The same wallet covers every game.</p>'
      + '<h3>LOG</h3><div class="log">' + S.log.slice(0, 40).map(function (e) {
        return '<div><span>' + stamp(e.t) + ' ' + e.type + (e.note ? ' · ' + e.note : '') + '</span><b>' + money(e.cents) + '</b></div>';
      }).join('') + '</div>'
      + '<div class="acts"><button type="button" class="btn ghost" data-act="close">Close</button></div>';
  }
  function openBooks(which) {
    var html = booksHtml(which || 'session');
    if (sheets.length && /ACCOUNTING/.test(sheets[sheets.length - 1].html)) replaceSheet(html);
    else openSheet(html);
  }
  function openKiosk() {
    var body = S.tickets.length
      ? S.tickets.map(function (t) {
        return '<div class="row"><span>' + (t.kind === 'handpay' ? 'HAND PAY ' : '') + t.id + '</span><b>' + money(t.cents) + '</b></div>'
          + '<div class="acts row2"><button type="button" class="btn" data-act="redeem" data-id="' + t.id + '">To pocket</button>'
          + (seated ? '<button type="button" class="btn" data-act="tix-in" data-id="' + t.id + '">Insert</button>' : '')
          + (S.debt ? '<button type="button" class="btn" data-act="tix-pay" data-id="' + t.id + '">Pay marker</button>' : '')
          + '</div>';
      }).join('')
      : '<p class="hint">No tickets to redeem.</p>';
    var html = '<h2>CASHIER</h2><p class="hint">Redeem a ticket to pocket cash, insert it into the machine you are at, or put it toward the marker.</p>' + body
      + '<div class="acts"><button type="button" class="btn ghost" data-act="close">Close</button></div>';
    if (sheets.length && /CASHIER/.test(sheets[sheets.length - 1].html)) replaceSheet(html);
    else openSheet(html);
  }
  function openATM() {
    var html = '<h2>CASINO ATM</h2><p class="hint">Withdraw any amount to your pocket. Fee ' + money(ATM_FEE) + ' per withdrawal, shown here and in the ledger. The fee is not taken out of the cash dispensed.</p>'
      + '<p class="hint">Pocket now ' + money(S.pocket) + '</p>' + billsHtml('atm-pick')
      + fieldHtml('atm-amt', 'Custom amount') + '<p class="err" id="sheet-err"></p>'
      + '<div class="acts"><button type="button" class="btn gold" data-act="atm-custom">Review withdrawal</button><button type="button" class="btn ghost" data-act="close">Close</button></div>';
    if (sheets.length && sheets[sheets.length - 1].html.indexOf('CASINO ATM') !== -1) replaceSheet(html);
    else openSheet(html);
  }
  function confirmATM(cents) {
    if (cents == null || cents <= 0) { err('Enter an amount.'); return; }
    replaceSheet('<h2>CASINO ATM</h2><div class="row"><span>Dispense to pocket</span><b>' + money(cents) + '</b></div>'
      + '<div class="row"><span>ATM fee</span><b>' + money(ATM_FEE) + '</b></div>'
      + '<p class="hint">You receive the full ' + money(cents) + '. The ' + money(ATM_FEE) + ' fee is recorded and counts against your net.</p>'
      + '<div class="acts"><button type="button" class="btn gold" data-act="atm-yes" data-cents="' + cents + '">Dispense cash</button>'
      + '<button type="button" class="btn ghost" data-act="atm">Back</button></div>');
  }
  function openMarker() {
    var room = Math.max(0, MARKER_LIMIT - S.debt);
    var tix = S.tickets.map(function (t) {
      return '<button type="button" class="btn" data-act="tix-pay" data-id="' + t.id + '">Apply ' + t.id + ' (' + money(t.cents) + ')</button>';
    }).join('');
    var html = '<h2>MARKER</h2><p class="hint">Casino cash advance. Limit ' + money(MARKER_LIMIT) + '. Available ' + money(room) + '. Fee 4%, recorded in the ledger. You receive the full advance in pocket and owe the principal.</p>'
      + '<div class="row"><span>Owed now</span><b>' + money(S.debt) + '</b></div>'
      + '<div class="row"><span>Pocket</span><b>' + money(S.pocket) + '</b></div>'
      + billsHtml('adv-pick') + fieldHtml('adv-amt', 'Custom advance') + '<p class="err" id="sheet-err"></p>'
      + '<button type="button" class="btn gold" data-act="adv-custom">Review advance</button>'
      + (S.debt > 0 ? '<h3>REPAY</h3>' + fieldHtml('repay-amt', 'Amount from pocket') + '<div class="acts row2"><button type="button" class="btn" data-act="repay">Repay</button><button type="button" class="btn" data-act="repay-all">Repay all you can</button></div>' + tix : '')
      + '<div class="acts"><button type="button" class="btn ghost" data-act="close">Close</button></div>';
    if (sheets.length && /<h2>(SIGN )?MARKER<\/h2>/.test(sheets[sheets.length - 1].html)) replaceSheet(html);
    else openSheet(html);
  }
  function confirmAdv(cents) {
    if (cents == null || cents <= 0) { err('Enter an amount.'); return; }
    var room = MARKER_LIMIT - S.debt;
    if (cents > room) { err('Available marker is ' + money(room) + '.'); return; }
    var fee = Math.max(1, Math.round(cents * 0.04));
    replaceSheet('<h2>SIGN MARKER</h2><div class="row"><span>Advance to pocket</span><b>' + money(cents) + '</b></div>'
      + '<div class="row"><span>Fee 4%</span><b>' + money(fee) + '</b></div>'
      + '<div class="row"><span>Principal you will owe</span><b>' + money(S.debt + cents) + '</b></div>'
      + '<p class="hint">The fee is recorded immediately. Repay the principal from pocket cash or a ticket whenever you want.</p>'
      + '<div class="acts"><button type="button" class="btn gold" data-act="adv-yes" data-cents="' + cents + '">Sign marker</button>'
      + '<button type="button" class="btn ghost" data-act="marker">Back</button></div>');
  }
  function openEnd() {
    if (anyLockedRound()) { toast('Finish the round first'); return; }
    var net = S.active ? sessionNet() : 0;
    openSheet('<h2>END SESSION</h2><p>Walked in with ' + money(S.startingPocket) + ' in pocket, walking out with ' + money(onHand()) + ' on hand.</p>'
      + '<div class="row"><span>Pocket</span><b>' + money(S.pocket) + '</b></div>'
      + '<div class="row"><span>Tickets</span><b>' + money(ticketSum()) + '</b></div>'
      + '<div class="row"><span>Left on machines</span><b>' + money(machinesTotal()) + '</b></div>'
      + '<div class="row"><span>Marker still owed</span><b>' + money(S.debt) + '</b></div>'
      + '<div class="row"><span>Fees this session</span><b>' + money(S.session.fees) + '</b></div>'
      + '<div class="row"><span>Rounds</span><b>' + S.session.rounds + '</b></div>'
      + '<div class="row"><span>Biggest win</span><b>' + money(S.session.biggest) + '</b></div>'
      + '<div class="row"><span>Session net</span><b>' + money(net) + '</b></div>'
      + '<p class="hint">Tickets, machine credits, and any unpaid marker carry to the next session.</p>'
      + '<div class="acts"><button type="button" class="btn gold" data-act="end-yes">End session</button><button type="button" class="btn ghost" data-act="close">Keep playing</button></div>');
  }
  function finishEnd() {
    var summary = {
      at: Date.now(), startedAt: S.startedAt, walkedIn: S.startingPocket, walkedOut: onHand(),
      pocket: S.pocket, tickets: ticketSum(), machine: machinesTotal(), debt: S.debt,
      fees: S.session.fees, atm: S.session.atm, net: sessionNet(), rounds: S.session.rounds, biggest: S.session.biggest
    };
    S.life.netClosed = num(S.life.netClosed) + summary.net;
    S.lastSummary = summary;
    S.active = false;
    log('session-end', summary.net, 'Walked out ' + money(summary.walkedOut));
    save();
    sheets = [];
    showSheet();
    stopBell();
    if (ctrl) { ctrl.shutdown(); ctrl = null; }
    seated = null;
    gate = 'pocket';
    paintGate();
    history.pushState({ ve: 'pocket' }, '');
  }
  function updateStatus(msg) { toast(msg); }
  window.__VEUpdateStatus = updateStatus;
  function updateApp() {
    updateStatus('Checking for the latest Vegas Experience…');
    if (window.VegasNative && typeof window.VegasNative.downloadAndInstallUpdate === 'function') {
      try {
        window.VegasNative.downloadAndInstallUpdate(UPDATE_APK);
      } catch (err) {
        updateStatus('Could not start the Android update.');
      }
      return;
    }
    var refresh = Promise.resolve();
    if (navigator.serviceWorker && navigator.serviceWorker.getRegistration) {
      refresh = navigator.serviceWorker.getRegistration().then(function (reg) {
        return reg ? reg.update() : null;
      }).catch(function () {});
    }
    refresh.then(function () {
      updateStatus('Opening the latest Vegas Experience APK…');
      window.open(UPDATE_APK, '_blank');
    });
  }
  function share() {
    var url = new URL('./', location.href).href;
    var data = { title: 'Vegas Experience', text: 'Vegas Experience, a play-money casino floor.', url: url };
    if (navigator.share) {
      navigator.share(data).catch(function (e) { if (!e || e.name !== 'AbortError') copyLink(url); });
      return;
    }
    copyLink(url);
  }
  function copyLink(url) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(url).then(function () { toast('Link copied'); }, function () { showLink(url); });
    } else showLink(url);
  }
  function showLink(url) {
    openSheet('<h2>SHARE</h2><p class="hint">Copy this link.</p><input class="field" id="share-url" readonly value="' + url + '"><div class="acts"><button type="button" class="btn ghost" data-act="close">Close</button></div>');
    var input = $('share-url');
    if (input) { input.focus(); input.select(); }
  }

  function runAct(act, el) {
    if (act === 'result-ok') {
      if (sheets.length) {
        sheets.pop();
        showSheet();
      }
      if (history.state && history.state.ve === 'lock') {
        history.replaceState(seated ? { ve: 'game', id: seated } : { ve: 'lobby' }, '');
      }
      if (seated && S.games[seated]) S.games[seated].resultOpen = false;
      if (ctrl) ctrl.render();
      if (seated && S.games[seated] && S.games[seated].handpay && window.VEFloor) {
        window.VEFloor.openHandpay(api, S.games[seated], function () { if (ctrl) ctrl.render(); });
      }
      return;
    }
    if (ctrl && ctrl.handleAct(act, el)) return;
    var cents = el && el.dataset.cents ? +el.dataset.cents : 0;
    var id = el && el.dataset.id;
    if (act === 'close') { closeTop(); return; }
    if (act === 'mute') {
      S.mute = !S.mute;
      if (S.mute) { stopBell(); if (navigator.vibrate) try { navigator.vibrate(0); } catch (err) {} }
      save(); refresh(); return;
    }
    if (act === 'wallet') { sndClick(); openService(); return; }
    if (act === 'lobby') { requestLeave(); return; }
    if (act === 'cash') {
      if (!seated || !S.games[seated]) return;
      settleSeat();
      refresh();
      if (S.games[seated].handpay) return;
      if (S.games[seated].machine <= 0) { toast('No credits to cash out'); return; }
      sndClick(); openCash(); return;
    }
    if (act === 'bill') { if (!seated) return; sndClick(); openBill(); return; }
    if (act === 'books') { openBooks('session'); return; }
    if (act === 'books-life') { openBooks('life'); return; }
    if (act === 'kiosk') { openKiosk(); return; }
    if (act === 'atm') { openATM(); return; }
    if (act === 'marker') { openMarker(); return; }
    if (act === 'end') { openEnd(); return; }
    if (act === 'end-yes') { finishEnd(); return; }
    if (act === 'share') { share(); return; }
    if (act === 'update-app') { updateApp(); return; }
    if (act === 'sit-bill') { beginSit(cents); return; }
    if (act === 'sit-custom') {
      var custom = parseMoney($('sit-amt') && $('sit-amt').value);
      if (custom === null) { err('Enter an amount.'); return; }
      beginSit(custom); return;
    }
    if (act === 'sit-skip') { beginSit(0); return; }
    if (act === 'bill-amt') {
      var msg = insertMoneyInto(seated, cents, 'Bill');
      if (msg) err(msg); else { sndBill(); toast('Bill accepted'); closeTop(); refresh(); }
      return;
    }
    if (act === 'bill-custom') {
      var v = parseMoney($('bill-amt') && $('bill-amt').value);
      if (v === null) { err('Enter an amount.'); return; }
      var msg2 = insertMoneyInto(seated, v, 'Bill');
      if (msg2) err(msg2); else { sndBill(); toast('Bill accepted'); closeTop(); refresh(); }
      return;
    }
    if (act === 'cash-all') { var t = cashOut(S.games[seated].machine); if (t) showVoucher(t); return; }
    if (act === 'cash-go') {
      var amt = parseMoney($('cash-amt') && $('cash-amt').value);
      if (amt === null) { err('Enter an amount.'); return; }
      if (amt > S.games[seated].machine) { err('That is more than the machine holds.'); return; }
      var printed = cashOut(amt); if (printed) showVoucher(printed); return;
    }
    if (act === 'tix-in') { insertTicket(id); toast('Ticket inserted'); refresh(); if (sheets.length) { if (/CASHIER/.test(sheets[sheets.length - 1].html)) openKiosk(); else openBill(); } return; }
    if (act === 'redeem') { redeemTicket(id); toast('Redeemed to pocket'); refresh(); openKiosk(); return; }
    if (act === 'tix-pay') { repayTicket(id); toast('Applied to marker'); refresh(); openMarker(); return; }
    if (act === 'atm-pick') { confirmATM(cents); return; }
    if (act === 'atm-custom') { confirmATM(parseMoney($('atm-amt') && $('atm-amt').value)); return; }
    if (act === 'atm-yes') { var am = atm(cents); if (am) toast(am); else { toast('Dispensed ' + money(cents)); refresh(); openATM(); } return; }
    if (act === 'adv-pick') { confirmAdv(cents); return; }
    if (act === 'adv-custom') { confirmAdv(parseMoney($('adv-amt') && $('adv-amt').value)); return; }
    if (act === 'adv-yes') { var ad = advance(cents); if (ad) toast(ad); else { toast('Advance ' + money(cents)); refresh(); openMarker(); } return; }
    if (act === 'repay') {
      var rv = parseMoney($('repay-amt') && $('repay-amt').value);
      var rm = repay(rv == null ? 0 : rv);
      if (rm) err(rm); else { toast('Marker reduced'); refresh(); openMarker(); }
      return;
    }
    if (act === 'repay-all') {
      var ra = repay(Math.min(S.pocket, S.debt));
      if (ra) err(ra); else { toast('Marker reduced'); refresh(); openMarker(); }
      return;
    }
    if (act === 'leave-ticket') { leaveTicket(); return; }
    if (act === 'leave-credits') { toast('Credits stay on the machine'); finishLeave(); return; }
    if (act === 'leave-done') { finishLeave(); return; }
  }

  function resumeId() {
    var found = null;
    VE.all().forEach(function (mod) {
      if (mod.practice) return;
      var st = S.games[mod.id];
      if (st && (st.handpay || (st.round && st.round.phase))) found = mod.id;
    });
    return found;
  }

  function makeApi() {
    return {
      getS: function () { return S; },
      gs: function () { return S.games[seated]; },
      save: save,
      money: money,
      num: num,
      stamp: stamp,
      toast: toast,
      log: log,
      wait: wait,
      FAST: FAST,
      REDUCE: REDUCE,
      tone: tone,
      sndClick: sndClick,
      sndBill: sndBill,
      sndPrint: sndPrint,
      sndTick: sndTick,
      sndHit: sndHit,
      sndMiss: sndMiss,
      sndSink: sndSink,
      sndCoin: sndCoin,
      sndBig: sndBig,
      sndJack: sndJack,
      sndBell: sndBell,
      buzz: buzz,
      startBell: startBell,
      stopBell: stopBell,
      paintWallet: paintWallet,
      paintMute: paintMute,
      walletText: walletText,
      ticketSum: ticketSum,
      muted: function () { return S.mute; },
      screen: screenName,
      shellRead: shellRead,
      denoms: function () { return DENOMS; },
      HAND_PAY: HAND_PAY,
      ATM_FEE: ATM_FEE,
      MARKER_LIMIT: MARKER_LIMIT,
      attendant: attendant,
      voucher: voucher,
      openSheet: openSheet,
      replaceSheet: replaceSheet,
      closeTop: closeTop,
      unlockSheet: unlockSheet,
      sheetOpen: function () { return sheets.length > 0; },
      sheetKind: function () { return sheets.length ? sheets[sheets.length - 1].kind : ''; },
      giveTicket: function (cents, kind) {
        var t = newTicket(cents, kind, seated);
        S.tickets.push(t);
        S.session.ticketsOut += cents;
        S.life.ticketsOut += cents;
        return t;
      },
      addWager: function (cents) { S.session.wagered += cents; S.life.wagered += cents; },
      noteWin: function (cents) { S.session.won += cents; S.life.won += cents; },
      noteHandpay: function (cents) { S.session.handpays += cents; S.life.handpays += cents; },
      noteRound: function (pay) {
        S.session.rounds++;
        S.life.rounds++;
        if (pay > num(S.session.biggest)) S.session.biggest = pay;
        if (pay > num(S.life.biggest)) S.life.biggest = pay;
      },
      goLobby: requestLeave
    };
  }

  function bind() {
    document.addEventListener('pointerdown', function () {
      if (!S.mute) { try { audio(); } catch (e) {} }
      if (handpayOn()) startBell();
    }, { passive: true });
    document.addEventListener('pointerup', function (e) {
      lastPointer = performance.now();
      var tile = e.target.closest && e.target.closest('[data-game]');
      if (tile && !(e.target.closest('[data-act]'))) { onTile(tile.dataset.game); return; }
      if (window.VEChipDnd && VEChipDnd.takeConsumed()) return;
      var b = e.target.closest && e.target.closest('[data-act]');
      if (!b || b.disabled) return;
      runAct(b.dataset.act, b);
    });
    document.addEventListener('click', function (e) {
      if (performance.now() - lastPointer < 450) return;
      if (window.VEChipDnd && VEChipDnd.takeConsumed()) return;
      var tile = e.target.closest && e.target.closest('[data-game]');
      if (tile && !(e.target.closest('[data-act]'))) { onTile(tile.dataset.game); return; }
      var b = e.target.closest && e.target.closest('[data-act]');
      if (!b || b.disabled) return;
      runAct(b.dataset.act, b);
    });
    $('overlay').addEventListener('pointerup', function (e) {
      if (e.target.id !== 'overlay') return;
      if (!sheets.length || sheets[sheets.length - 1].lock || handpayOn()) return;
      closeTop();
    });
    document.addEventListener('touchmove', function (e) {
      var node = e.target;
      while (node && node !== document.documentElement) {
        if (node.scrollHeight > node.clientHeight + 1 || node.scrollWidth > node.clientWidth + 1) {
          var st = window.getComputedStyle(node);
          var oy = st.overflowY;
          var ox = st.overflowX;
          if (oy === 'auto' || oy === 'scroll' || ox === 'auto' || ox === 'scroll') return;
        }
        node = node.parentElement;
      }
    }, { passive: true });
    document.addEventListener('selectstart', function (e) { if (!e.target.closest('input, textarea')) e.preventDefault(); });
    document.addEventListener('contextmenu', function (e) { e.preventDefault(); });
    window.addEventListener('popstate', function () {
      if (navIntent === 'to-lobby') {
        if (history.state && history.state.ve !== 'lobby') { history.back(); return; }
        navIntent = null;
        showLobby();
        return;
      }
      if (navIntent === 'enter') {
        navIntent = null;
        enterGame(pendingEnter);
        return;
      }
      if (!S.active) {
        gate = 'pocket';
        paintGate();
        history.pushState({ ve: 'pocket' }, '');
        return;
      }
      var locked = (sheets.length && sheets[sheets.length - 1].lock) || handpayOn();
      if (locked) { history.pushState({ ve: 'lock' }, ''); return; }
      if (sheets.length) {
        sheets.pop();
        showSheet();
        if (ctrl) ctrl.render();
        return;
      }
      if (!seated) return;
      if (VE.byId(seated) && VE.byId(seated).practice) {
        if (ctrl) ctrl.shutdown();
        ctrl = null;
        seated = null;
        showLobby();
        if (!history.state || history.state.ve !== 'lobby') history.pushState({ ve: 'lobby' }, '');
        return;
      }
      settleSeat();
      if (S.games[seated] && S.games[seated].handpay) { refresh(); return; }
      if (ctrl && !ctrl.canLeave()) {
        history.pushState({ ve: 'game', id: seated }, '');
        toast('Finish this round');
        return;
      }
      if (ctrl && S.games[seated] && S.games[seated].machine > 0) {
        history.pushState({ ve: 'game', id: seated }, '');
        openLeave();
        return;
      }
      if (ctrl) ctrl.shutdown();
      ctrl = null;
      seated = null;
      showLobby();
      if (!history.state || history.state.ve !== 'lobby') history.pushState({ ve: 'lobby' }, '');
    });
  }

  function boot() {
    load();
    api = makeApi();
    window.__VE = window.__VE || {};
    window.__VE.read = shellRead;
    window.__VE.forceGrid = function () {};
    window.__VE.queue = function () {};
    bind();
    var go = function () {
      $('splash').hidden = true;
      if (!S.active) {
        gate = 'pocket';
        paintGate();
        history.replaceState({ ve: 'pocket' }, '');
        return;
      }
      var resume = resumeId();
      if (resume) enterGame(resume, { resume: true });
      else {
        showLobby();
        history.replaceState({ ve: 'lobby' }, '');
      }
    };
    if (FAST) go(); else setTimeout(go, 700);
    if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(function () {});
  }
  boot();
})();
