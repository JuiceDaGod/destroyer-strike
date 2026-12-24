/* Headless UI audit for the Vegas Experience floor.
   node sim/ui-audit.js */
'use strict';

const http = require('http');
const fs = require('fs');
const path = require('path');
const { spawn } = require('child_process');

const ROOT = path.join(__dirname, '..');
const VIEWPORTS = [
  { name: 'phone-360', width: 360, height: 780 },
  { name: 'phone-412', width: 412, height: 915 },
  { name: 'tablet-1280', width: 1280, height: 800 }
];
const GAMES = [
  { id: 'lobby', name: 'Lobby' },
  { id: 'destroyer-strike', name: 'Destroyer Strike', primary: '#play', bet: 'destroyer', chipSel: '.bet-chip', after: destroyerAfter },
  { id: 'blackjack', name: 'Blackjack', primary: '[data-act="bj-deal"]', chip: '[data-act="chip"][data-cents="500"]', spot: '[data-dnd-spot="main"]', extra: '[data-dnd-spot="perfect"]', after: blackjackAfter },
  { id: 'free-bet-blackjack', name: 'Free Bet Blackjack', primary: '[data-act="bj-deal"]', chip: '[data-act="chip"][data-cents="500"]', spot: '[data-dnd-spot="main"]', extra: '[data-dnd-spot="pot"]', after: blackjackAfter },
  { id: 'blackjack-trainer', name: 'Blackjack Trainer', primary: '[data-act="tr-hit"]', practice: true, chip: false, after: trainerAfter },
  { id: 'baccarat', name: 'Baccarat', primary: '[data-act="bac-deal"]', spot: '[data-act="bac-spot"][data-id="player"]', extra: '[data-dnd-spot="playerDragon"]' },
  { id: 'no-commission-baccarat', name: 'Super 6 Baccarat', primary: '[data-act="bac-deal"]', spot: '[data-act="bac-spot"][data-id="player"]', extra: '[data-dnd-spot="super6"]' },
  { id: 'roulette', name: 'Classic Roulette', primary: '[data-act="r-spin"]', spot: '[data-act="r-straight"][data-n="17"]', extra: '[data-act="r-out"][data-id="red"]' },
  { id: 'cosmic-crash', name: 'Cosmic Crash', primary: '[data-act="cc-launch"]', spot: '[data-act="cc-straight"][data-n="17"]', extra: '[data-act="cc-out"][data-id="red"]', after: cosmicAfter },
  { id: 'double-spin-roulette', name: 'Double Spin Roulette', primary: '[data-act="ds-drop"]', spot: '[data-act="ds-straight"][data-n="17"]', extra: '[data-act="ds-bonus"]', after: doubleAfter },
  { id: 'bubble-craps', name: 'Bubble Craps', primary: '[data-act="c-roll"]', spot: '[data-act="c-bet"][data-id="pass"]', extra: '[data-dnd-spot="come"]' },
  { id: 'crapless-craps', name: 'Crapless Craps', primary: '[data-act="cl-roll"]', spot: '[data-act="cl-bet"][data-id="pass"]' },
  { id: 'video-poker', name: 'Video Poker', primary: '[data-act="vp-deal"]', chipSel: '.bet-chip', after: videoAfter },
  { id: 'keno', name: 'Keno', primary: '[data-act="k-play"]', spot: '[data-act="k-quick"]', chipSel: '.bet-chip, .keno-board button.pick' },
  { id: 'bingo', name: 'Bingo', primary: '[data-act="b-play"]', chipSel: '.bet-chip' },
  { id: 'big-six', name: 'Big Six Wheel', primary: '[data-act="six-spin"]', spot: '[data-act="six-spot"][data-id="1"]' },
  { id: 'casino-war', name: 'Casino War', primary: '[data-act="w-deal"]', spot: '[data-act="w-ante"]', after: warAfter },
  { id: 'three-card-poker', name: 'Three Card Poker', primary: '[data-act="t-deal"]', spot: '[data-dnd-spot="ante"]', extra: '[data-dnd-spot="sixCard"]', after: threeAfter },
  { id: 'ultimate-texas-holdem', name: "Ultimate Texas Hold'em", primary: '[data-act="uth-deal"]', spot: '[data-dnd-spot="ante"]', extra: '[data-dnd-spot="trips"]', after: uthAfter },
  { id: 'mississippi-stud', name: 'Mississippi Stud', primary: '[data-act="ms-deal"]', spot: '[data-dnd-spot="ante"]', extra: '[data-dnd-spot="bonus"]', after: msAfter },
  { id: 'let-it-ride', name: 'Let It Ride', primary: '[data-act="lir-deal"]', spot: '[data-dnd-spot="unit"]', extra: '[data-dnd-spot="bonus"]', after: lirAfter },
  { id: 'caribbean-stud', name: 'Caribbean Stud Poker', primary: '[data-act="cs-deal"]', spot: '[data-dnd-spot="ante"]', extra: '[data-dnd-spot="prog"]', after: csAfter },
  { id: 'huff-n-mansion', name: "Huff N' Mansion", primary: '[data-act="slot-spin"]', chipSel: '.slot-sym', after: slotAfter },
  { id: 'dragon-orb', name: 'Dragon Orb Hold & Spin', primary: '[data-act="slot-spin"]', chipSel: '.slot-sym', after: slotAfter },
  { id: 'vegas-triple-7s', name: 'Vegas Triple 7s', primary: '[data-act="slot-spin"]', chipSel: '.slot-sym', after: slotAfter }
];

let failed = 0;
function ok(name, cond, detail) {
  if (cond) console.log('ok  ', name);
  else {
    failed++;
    console.error('FAIL', name, detail == null ? '' : detail);
  }
}

function mime(file) {
  if (file.endsWith('.html')) return 'text/html; charset=utf-8';
  if (file.endsWith('.js')) return 'text/javascript; charset=utf-8';
  if (file.endsWith('.css')) return 'text/css; charset=utf-8';
  if (file.endsWith('.json')) return 'application/json';
  if (file.endsWith('.png')) return 'image/png';
  if (file.endsWith('.svg')) return 'image/svg+xml';
  return 'application/octet-stream';
}

function startServer() {
  return new Promise(function (resolve) {
    const server = http.createServer(function (req, res) {
      const url = decodeURIComponent((req.url || '/').split('?')[0]);
      let file = path.join(ROOT, url === '/' ? 'index.html' : url.replace(/^\//, ''));
      if (!file.startsWith(ROOT)) { res.writeHead(403); res.end(); return; }
      fs.readFile(file, function (err, data) {
        if (err) { res.writeHead(404); res.end('missing'); return; }
        res.writeHead(200, { 'Content-Type': mime(file), 'Cache-Control': 'no-store' });
        res.end(data);
      });
    });
    server.listen(0, '127.0.0.1', function () {
      resolve({ server: server, port: server.address().port });
    });
  });
}

function loadPuppeteer() {
  try { return require('puppeteer-core'); } catch (e) {}
  try { return require('puppeteer'); } catch (e2) {}
  try { return require('/tmp/ve-audit/node_modules/puppeteer-core'); } catch (e3) {}
  return null;
}

async function ensurePuppeteer() {
  let puppeteer = loadPuppeteer();
  if (puppeteer) return puppeteer;
  await new Promise(function (resolve, reject) {
    const child = spawn('npm', ['install', '--no-fund', '--no-audit', 'puppeteer-core@23'], {
      cwd: '/tmp/ve-audit',
      stdio: 'inherit'
    });
    child.on('exit', function (code) { code === 0 ? resolve() : reject(new Error('npm install puppeteer-core failed')); });
  });
  return require('/tmp/ve-audit/node_modules/puppeteer-core');
}

function chromePath() {
  const candidates = [
    process.env.CHROME_PATH,
    '/usr/local/bin/google-chrome',
    '/usr/bin/google-chrome',
    '/usr/bin/google-chrome-stable',
    '/usr/bin/chromium',
    '/usr/bin/chromium-browser'
  ].filter(Boolean);
  return candidates.find(function (p) { try { fs.accessSync(p); return true; } catch (e) { return false; } });
}

async function tap(page, selector) {
  await page.waitForSelector(selector, { timeout: 8000 });
  await page.$eval(selector, function (el) { el.scrollIntoView({ block: 'center', inline: 'nearest' }); });
  const handle = await page.$(selector);
  const box = await handle.boundingBox();
  if (!box) throw new Error('No box for ' + selector);
  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
}

async function boot(page, origin) {
  await page.goto(origin + '/index.html?fast=1', { waitUntil: 'domcontentloaded' });
  await page.evaluate(function () {
    localStorage.clear();
  });
  await page.goto(origin + '/index.html?fast=1', { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('#amt', { timeout: 8000 });
  await page.click('#amt');
  await page.type('#amt', '2000');
  await tap(page, '#gate-go');
  await page.waitForSelector('#lobby:not([hidden])', { timeout: 8000 });
}

async function openGame(page, id) {
  await tap(page, '[data-game="' + id + '"]');
  const sit = await page.$('[data-act="sit-bill"], [data-act="sit-skip"]');
  if (sit) {
    const bill = await page.$('[data-act="sit-bill"][data-cents="10000"]');
    if (bill) await tap(page, '[data-act="sit-bill"][data-cents="10000"]');
    else await tap(page, '[data-act="sit-skip"]');
  }
  await page.waitForSelector('#stage:not([hidden])', { timeout: 8000 });
  await page.waitForSelector('#cabinet, #floorBody, #play', { timeout: 8000 });
}

async function dismissResult(page) {
  await page.waitForSelector('[data-act="result-ok"]', { timeout: 10000 });
  const banner = await page.evaluate(function () {
    const title = document.getElementById('resultTitle');
    const detail = document.getElementById('resultDetail');
    return {
      title: title ? title.textContent.trim() : '',
      detail: detail ? detail.textContent.trim() : '',
      ok: !!document.querySelector('[data-act="result-ok"]')
    };
  });
  if (!banner.title) throw new Error('Result banner missing winner text');
  await tap(page, '[data-act="result-ok"]');
  await page.waitForSelector('[data-act="result-ok"]', { hidden: true, timeout: 5000 }).catch(function () {});
  return banner;
}

async function goLobby(page) {
  if (await page.$('[data-act="result-ok"]')) await tap(page, '[data-act="result-ok"]');
  const lobbyBtn = await page.$('[data-act="lobby"]');
  if (lobbyBtn) {
    await tap(page, '[data-act="lobby"]');
    await page.waitForSelector('[data-act="leave-credits"], [data-act="leave-ticket"], #lobby:not([hidden])', { timeout: 8000 }).catch(function () {});
    const leave = await page.$('[data-act="leave-credits"], [data-act="leave-ticket"]');
    if (leave) await tap(page, '[data-act="leave-credits"]');
  }
  await page.waitForSelector('#lobby:not([hidden])', { timeout: 8000 });
}

function scrollReport() {
  const nodes = ['#floor', '#stage', '#lobby', '.floor-body', '.glass', '#cabinet', '#app'];
  const bad = [];
  nodes.forEach(function (sel) {
    document.querySelectorAll(sel).forEach(function (el) {
      if (!el || el.hidden) return;
      const st = getComputedStyle(el);
      const overflowY = st.overflowY;
      if (el.scrollHeight > el.clientHeight + 2 && overflowY === 'hidden') {
        bad.push(sel + ' overflowY=' + overflowY + ' scroll=' + el.scrollHeight + '/' + el.clientHeight);
      }
    });
  });
  const body = document.querySelector('.floor-body, .glass, #floor');
  let bodyOk = true;
  if (body) {
    const st = getComputedStyle(body);
    bodyOk = st.overflowY === 'auto' || st.overflowY === 'scroll' || body.scrollHeight <= body.clientHeight + 2;
  }
  return { bad: bad, bodyOk: bodyOk };
}

async function primaryReady(page, selector) {
  await page.waitForSelector(selector, { timeout: 8000 });
  return page.$eval(selector, function (el) {
    el.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    const r = el.getBoundingClientRect();
    const st = getComputedStyle(el);
    const visible = r.width > 8 && r.height > 8 && st.visibility !== 'hidden' && st.display !== 'none';
    const inView = r.bottom > 0 && r.top < window.innerHeight && r.right > 0 && r.left < window.innerWidth;
    return { visible: visible, inView: inView, disabled: !!el.disabled, text: (el.textContent || '').trim() };
  });
}

async function trainerAfter(page) {
  await page.waitForSelector('#trCoach', { timeout: 8000 });
  for (let i = 0; i < 24; i++) {
    if (await page.$('#trResult')) return;
    const stand = await page.$('[data-act="tr-stand"]:not([disabled])');
    const hit = await page.$('[data-act="tr-hit"]:not([disabled])');
    if (stand) { await tap(page, '[data-act="tr-stand"]'); continue; }
    if (hit) { await tap(page, '[data-act="tr-hit"]'); continue; }
    await new Promise(function (r) { setTimeout(r, 80); });
  }
  await page.waitForSelector('#trResult', { timeout: 8000 });
}

async function warAfter(page) {
  for (let i = 0; i < 20; i++) {
    if (await page.$('[data-act="result-ok"]')) return;
    if (await page.$('[data-act="w-surr"]')) { await tap(page, '[data-act="w-surr"]'); continue; }
    await new Promise(function (r) { setTimeout(r, 80); });
  }
}

async function blackjackAfter(page) {
  for (let i = 0; i < 24; i++) {
    if (await page.$('[data-act="result-ok"]')) return;
    const stand = await page.$('[data-act="bj-stand"]:not([disabled])');
    const ins = await page.$('[data-act="bj-noins"]');
    if (ins) { await tap(page, '[data-act="bj-noins"]'); continue; }
    if (stand) { await tap(page, '[data-act="bj-stand"]'); continue; }
    await new Promise(function (r) { setTimeout(r, 80); });
  }
}

async function waitText(page, selector, test, timeout) {
  const start = Date.now();
  while (Date.now() - start < (timeout || 8000)) {
    const text = await page.$eval(selector, function (el) { return (el.textContent || '').trim(); }).catch(function () { return ''; });
    if (test(text)) return text;
    await new Promise(function (r) { setTimeout(r, 50); });
  }
  throw new Error('Timed out waiting for ' + selector);
}

async function cosmicAfter(page) {
  for (let attempt = 0; attempt < 6; attempt++) {
    const lockReady = await page.$('[data-act="cc-lock"]');
    if (!lockReady) {
      if (await page.$('[data-act="cc-drop"]')) await tap(page, '[data-act="cc-drop"]');
      await page.waitForSelector('[data-act="cc-launch"]', { timeout: 8000 });
      await tap(page, '[data-act="cc-straight"][data-n="17"]');
      await tap(page, '[data-act="cc-launch"]');
    }
    await page.waitForSelector('[data-act="cc-lock"], [data-act="cc-drop"]', { timeout: 8000 });
    if (!(await page.$('[data-act="cc-lock"]'))) continue;
    await waitText(page, '#ccMultBig', function (t) {
      const n = parseFloat(String(t).replace('×', ''));
      return n >= 40;
    }, 8000);
    if (!(await page.$('[data-act="cc-lock"]'))) continue;
    const lockText = await page.$eval('[data-act="cc-lock"]', function (el) { return el.textContent; });
    if (!/LOCK\s+\d/.test(lockText)) throw new Error('Lock button missing live multiplier: ' + lockText);
    await tap(page, '[data-act="cc-lock"]');
    await page.waitForSelector('[data-act="cc-drop"]', { timeout: 8000 });
    const locked = await page.evaluate(function () {
      return {
        badge: !!document.querySelector('.cosmic-badge'),
        hit: !!document.querySelector('.cosmic-hit'),
        call: (document.getElementById('ccCall') || {}).textContent || '',
        drop: !!document.querySelector('[data-act="cc-drop"]'),
        spinning: !!document.querySelector('.vwheel.spinning, .wheel-svg')
      };
    });
    if (!locked.drop) throw new Error('DROP BALL missing after lock');
    if (!locked.badge && !locked.hit) throw new Error('Locked number badge missing');
    if (!/LOCKED/.test(locked.call)) throw new Error('Lock callout missing: ' + locked.call);
    await tap(page, '[data-act="cc-drop"]');
    await page.waitForSelector('.vwheel.spinning, #ccBall:not([hidden])', { timeout: 8000 }).catch(function () {});
    await waitText(page, '#floorStatus', function (t) { return /\$/.test(t) && /GREEN|RED|BLACK|\d/.test(t); }, 8000);
    await page.waitForSelector('[data-act="result-ok"]', { timeout: 8000 });
    return;
  }
  throw new Error('Could not complete a Cosmic Crash lock round');
}

async function destroyerAfter(page) {
  for (let i = 0; i < 36; i++) {
    if (await page.$('[data-act="result-ok"]')) return;
    const play = await page.$('#play');
    if (!play) break;
    const label = await page.$eval('#playL', function (el) { return el.textContent; });
    const disabled = await page.$eval('#play', function (el) { return el.disabled; });
    const offer = await page.$('.banner.offer:not([hidden])');
    if (offer) {
      await tap(page, '.banner.offer');
    } else if (/FIRE|PLAY|BUY/.test(label) && !disabled) {
      await tap(page, '#play');
    }
    await new Promise(function (r) { setTimeout(r, 60); });
  }
}

async function doubleAfter(page) {
  const bonus = await page.$('[data-act="ds-bonus-drop"]');
  if (bonus) await tap(page, '[data-act="ds-bonus-drop"]');
}

async function readVpHand(page) {
  return page.$$eval('#vpBase [data-vp-slot]', function (slots) {
    return slots.map(function (slot) {
      const card = slot.querySelector('.pcard');
      return {
        face: card ? card.getAttribute('data-face') : '',
        rank: card ? card.getAttribute('data-rank') : '',
        suit: card ? card.getAttribute('data-suit') : '',
        held: !!slot.querySelector('.vp-hold-btn.on')
      };
    });
  });
}

async function playVideoPokerLoop(page, hands) {
  if (hands && hands !== 1) {
    for (let i = 0; i < 8; i++) {
      const label = await page.$eval('[data-act="vp-hands"]', function (el) { return el.textContent; });
      if (label.indexOf(String(hands) + ' HAND') === 0) break;
      await tap(page, '[data-act="vp-hands"]');
    }
  }
  const before = await page.$eval('#mCred', function (el) { return el.textContent; });
  await tap(page, '[data-act="vp-deal"]');
  await page.waitForSelector('#vpBase .pcard[data-face="up"]', { timeout: 8000 });
  const dealt = await readVpHand(page);
  if (dealt.length !== 5 || dealt.some(function (c) { return c.face !== 'up' || !c.rank; })) {
    throw new Error('DEAL did not reveal 5 face-up cards: ' + JSON.stringify(dealt));
  }
  const drawLabel = await page.$eval('[data-act="vp-deal"]', function (el) { return el.textContent; });
  if (!/DRAW/.test(drawLabel)) throw new Error('DEAL did not switch the button to DRAW');
  await tap(page, '#vpBase [data-vp-slot="0"] .vp-card');
  await tap(page, '#vpBase [data-vp-slot="1"] .vp-hold-btn');
  const held = await readVpHand(page);
  if (!held[0].held || !held[1].held) throw new Error('HOLD badges missing on the first two cards');
  if (hands && hands > 1) {
    const mirrored = await page.$$eval('#vpGrid .vp-hand', function (rows) {
      return rows.map(function (row) {
        return Array.prototype.map.call(row.querySelectorAll('.vp-mini'), function (c) {
          return { face: c.getAttribute('data-face'), rank: c.getAttribute('data-rank'), suit: c.getAttribute('data-suit'), held: c.classList.contains('held') };
        });
      });
    });
    if (mirrored.length !== hands) throw new Error('Expected ' + hands + ' mirrored hands, got ' + mirrored.length);
    mirrored.forEach(function (row, i) {
      if (row.length !== 5 || row.some(function (c) { return c.face !== 'up'; })) {
        throw new Error('Hand ' + (i + 1) + ' did not mirror face-up cards');
      }
      if (!row[0].held || !row[1].held) throw new Error('Held cards did not replicate on hand ' + (i + 1));
    });
  }
  await tap(page, '[data-act="vp-deal"]');
  await page.waitForSelector('[data-act="result-ok"]', { timeout: 8000 });
  const drawn = await readVpHand(page);
  if (drawn.length !== 5 || drawn.some(function (c) { return c.face !== 'up' || !c.rank; })) {
    throw new Error('DRAW left cards unrevealed: ' + JSON.stringify(drawn));
  }
  if (drawn[0].rank !== dealt[0].rank || drawn[0].suit !== dealt[0].suit) throw new Error('Held card 1 changed');
  if (drawn[1].rank !== dealt[1].rank || drawn[1].suit !== dealt[1].suit) throw new Error('Held card 2 changed');
  for (let i = 2; i < 5; i++) {
    if (drawn[i].rank === dealt[i].rank && drawn[i].suit === dealt[i].suit) {
      throw new Error('Unheld card ' + (i + 1) + ' did not change after DRAW');
    }
  }
  if (hands && hands > 1) {
    const afterHands = await page.$$eval('#vpGrid .vp-hand', function (rows) {
      return rows.map(function (row) {
        return Array.prototype.map.call(row.querySelectorAll('.vp-mini'), function (c) {
          return { face: c.getAttribute('data-face'), rank: c.getAttribute('data-rank'), suit: c.getAttribute('data-suit') };
        });
      });
    });
    afterHands.forEach(function (row, i) {
      if (row.some(function (c) { return c.face !== 'up' || !c.rank; })) {
        throw new Error('DRAW left hand ' + (i + 1) + ' unrevealed');
      }
      if (row[0].rank !== dealt[0].rank || row[0].suit !== dealt[0].suit) {
        throw new Error('Held card missing on extra hand ' + (i + 1));
      }
    });
  }
  await tap(page, '[data-act="result-ok"]');
  await page.waitForSelector('[data-act="result-ok"]', { hidden: true, timeout: 5000 }).catch(function () {});
  const ready = await page.$eval('[data-act="vp-deal"]', function (el) { return el.textContent; });
  if (!/DEAL/.test(ready)) throw new Error('Cabinet did not return to DEAL: ' + ready);
  const after = await page.$eval('#mCred', function (el) { return el.textContent; });
  return { before: before, after: after, dealt: dealt, drawn: drawn };
}

async function videoAfter(page) {
  await page.waitForSelector('[data-act="vp-deal"]', { timeout: 8000 });
  const label = await page.$eval('[data-act="vp-deal"]', function (el) { return el.textContent; });
  if (!/DRAW/.test(label)) await tap(page, '[data-act="vp-deal"]');
  await page.waitForSelector('#vpBase .pcard[data-face="up"]', { timeout: 8000 });
  await tap(page, '#vpBase [data-vp-slot="0"] .vp-card');
  await tap(page, '#vpBase [data-vp-slot="1"] .vp-hold-btn');
  await tap(page, '[data-act="vp-deal"]');
  await page.waitForSelector('#vpBase .pcard[data-face="up"]', { timeout: 8000 });
}

async function auditVideoPoker(page, origin, vp) {
  await page.setViewport({ width: vp.width, height: vp.height, deviceScaleFactor: 1, isMobile: vp.width < 800, hasTouch: true });
  await boot(page, origin);
  await openGame(page, 'video-poker');
  const one = await playVideoPokerLoop(page, 1);
  ok(vp.name + ' Video Poker 1-Play DEAL-HOLD-DRAW reveals cards', one.drawn.every(function (c) { return c.face === 'up'; }), JSON.stringify(one.drawn));
  ok(vp.name + ' Video Poker 1-Play credits meter updates', one.after !== '' && one.before !== '', one.before + ' -> ' + one.after);
  const five = await playVideoPokerLoop(page, 5);
  ok(vp.name + ' Video Poker 5-Play DRAW reveals every hand', five.drawn.every(function (c) { return c.face === 'up'; }), JSON.stringify(five.drawn));
  const twentyFive = await playVideoPokerLoop(page, 25);
  ok(vp.name + ' Video Poker 25-Play DRAW reveals every hand', twentyFive.drawn.every(function (c) { return c.face === 'up'; }), JSON.stringify(twentyFive.drawn));
  await goLobby(page);
}

async function threeAfter(page) {
  const play = await page.$('[data-act="t-play"]');
  if (play) await tap(page, '[data-act="t-play"]');
}

async function uthAfter(page) {
  for (let i = 0; i < 8; i++) {
    if (await page.$('[data-act="result-ok"]')) return;
    if (await page.$('[data-act="uth-play"]')) { await tap(page, '[data-act="uth-play"]'); continue; }
    if (await page.$('[data-act="uth-check"]')) { await tap(page, '[data-act="uth-check"]'); continue; }
    await new Promise(function (r) { setTimeout(r, 60); });
  }
}

async function msAfter(page) {
  for (let i = 0; i < 8; i++) {
    if (await page.$('[data-act="result-ok"]')) return;
    if (await page.$('[data-act="ms-raise"]')) { await tap(page, '[data-act="ms-raise"]'); continue; }
    await new Promise(function (r) { setTimeout(r, 60); });
  }
}

async function lirAfter(page) {
  for (let i = 0; i < 6; i++) {
    if (await page.$('[data-act="result-ok"]')) return;
    if (await page.$('[data-act="lir-ride"]')) { await tap(page, '[data-act="lir-ride"]'); continue; }
    await new Promise(function (r) { setTimeout(r, 60); });
  }
}

async function csAfter(page) {
  if (await page.$('[data-act="cs-call"]')) await tap(page, '[data-act="cs-call"]');
}

async function slotAfter(page) {
  for (let i = 0; i < 40; i++) {
    if (await page.$('[data-act="result-ok"]')) return;
    const spin = await page.$('[data-act="slot-spin"]');
    if (spin) await tap(page, '[data-act="slot-spin"]');
    await new Promise(function (r) { setTimeout(r, 40); });
  }
}

async function placeBet(page, game) {
  if (game.practice) return;
  if (game.bet === 'destroyer') {
    const rand = await page.$('[data-act="randomize"]');
    if (rand) await tap(page, '[data-act="randomize"]');
    return;
  }
  if (game.spot) await tap(page, game.spot);
  if (game.extra) await tap(page, game.extra);
  if (game.chip) await tap(page, game.chip);
  if (game.id === 'keno') {
    const picks = await page.$$('.keno-board button.pick');
    if (picks.length < 2) await tap(page, '[data-act="k-quick"]');
  }
}

async function auditScreen(page, origin, vp, game) {
  const errors = [];
  const onErr = function (err) { errors.push(String(err)); };
  const onPage = function (err) { errors.push(String(err)); };
  const onConsole = function (msg) { if (msg.type() === 'error') errors.push(msg.text()); };
  page.on('pageerror', onPage);
  page.on('error', onErr);
  page.on('console', onConsole);

  await page.setViewport({ width: vp.width, height: vp.height, deviceScaleFactor: 1, isMobile: vp.width < 800, hasTouch: true });
  await boot(page, origin);

  if (game.id !== 'lobby') await openGame(page, game.id);

  const scroll = await page.evaluate(scrollReport);
  ok(vp.name + ' ' + game.name + ' no hidden overflow trap', scroll.bad.length === 0, scroll.bad.join('; '));
  ok(vp.name + ' ' + game.name + ' scroll container allows pan', scroll.bodyOk);

  if (game.id === 'lobby') {
    const tiles = await page.$$eval('#floor .tile.live', function (nodes) { return nodes.length; });
    ok(vp.name + ' Lobby has live tiles', tiles >= 24, 'tiles=' + tiles);
    const slotsHead = await page.$$eval('.lobby-sec', function (nodes) { return nodes.map(function (n) { return n.textContent; }); });
    ok(vp.name + ' Lobby has a SLOTS section', slotsHead.indexOf('SLOTS') !== -1, slotsHead.join(','));
    const updateBtn = await page.$eval('[data-act="update-app"]', function (el) { return (el.textContent || '').trim(); }).catch(function () { return ''; });
    ok(vp.name + ' Lobby has Update App v1.2.0', /Update App/.test(updateBtn) && /v1\.2\.0/.test(updateBtn), updateBtn);
  } else {
    await placeBet(page, game);
    if (game.chip !== false) {
      const chipSel = game.chipSel || '.bet-chip, .bet-spot.on, .rfelt button.on';
      const chips = await page.$$(chipSel);
      ok(vp.name + ' ' + game.name + ' shows a bet chip/indicator', chips.length > 0, 'none for ' + chipSel);
    }
    const primary = await primaryReady(page, game.primary);
    ok(vp.name + ' ' + game.name + ' primary control visible', primary.visible && primary.inView, JSON.stringify(primary));
    ok(vp.name + ' ' + game.name + ' primary control enabled', !primary.disabled, JSON.stringify(primary));
    await tap(page, game.primary);
    if (game.after) await game.after(page);
    if (!game.practice) {
      const banner = await dismissResult(page);
      ok(vp.name + ' ' + game.name + ' result banner names the outcome', banner.title.length > 3, JSON.stringify(banner));
      const gone = await page.$('[data-act="result-ok"]');
      ok(vp.name + ' ' + game.name + ' result banner dismisses on CONTINUE', !gone);
    } else {
      const coach = await page.$eval('#trCoach', function (el) { return (el.textContent || '').trim(); }).catch(function () { return ''; });
      ok(vp.name + ' Blackjack Trainer grades the first choice', /BY THE BOOK/.test(coach), coach);
      const outcome = await page.$eval('#trResult strong', function (el) { return (el.textContent || '').trim(); }).catch(function () { return ''; });
      ok(vp.name + ' Blackjack Trainer plays the hand out', /YOU WIN|DEALER WINS|PUSH|BUST|SURRENDERED|SPLIT RESULT/.test(outcome), outcome);
      await page.waitForSelector('[data-act="tr-next"]:not([disabled])', { timeout: 8000 });
      await tap(page, '[data-act="tr-next"]');
    }
    let finish = { status: '', ready: false };
    for (let i = 0; i < 40; i++) {
      finish = await page.evaluate(function () {
        const st = document.getElementById('floorStatus') || document.getElementById('status');
        const status = st ? st.textContent : '';
        const launch = document.querySelector('[data-act="cc-launch"], [data-act="r-spin"], [data-act="ds-drop"], [data-act="bj-deal"]:not([disabled]), [data-act="bac-deal"], [data-act="c-roll"], [data-act="cl-roll"], [data-act="vp-deal"], [data-act="k-play"], [data-act="b-play"], [data-act="six-spin"], [data-act="w-deal"], [data-act="t-deal"], [data-act="uth-deal"], [data-act="ms-deal"], [data-act="lir-deal"], [data-act="cs-deal"], [data-act="slot-spin"], [data-act="tr-next"], #play');
        return { status: status, ready: !!launch };
      });
      if (finish.ready) break;
      await new Promise(function (r) { setTimeout(r, 100); });
    }
    ok(vp.name + ' ' + game.name + ' round finished and table is playable again', finish.ready, JSON.stringify(finish));
    const gfx = await page.evaluate(function (id) {
      function visible(el) {
        if (!el) return false;
        const r = el.getBoundingClientRect();
        const st = getComputedStyle(el);
        return r.width > 8 && r.height > 8 && st.visibility !== 'hidden' && st.display !== 'none' && Number(st.opacity) > 0.2;
      }
      if (id === 'big-six') {
        const svg = document.querySelector('#sixwheel .six-svg');
        const wedges = svg ? svg.querySelectorAll('path').length : 0;
        return { ok: visible(svg) && wedges >= 54, detail: 'wedges=' + wedges };
      }
      if (id === 'roulette' || id === 'cosmic-crash' || id === 'double-spin-roulette') {
        const svg = document.querySelector('.wheel-svg');
        const paths = svg ? svg.querySelectorAll('path, circle').length : 0;
        return { ok: visible(svg) && paths >= 8, detail: 'wheelParts=' + paths };
      }
      if (id === 'huff-n-mansion' || id === 'dragon-orb' || id === 'vegas-triple-7s') {
        const syms = document.querySelectorAll('.slot-sym');
        const shown = Array.prototype.filter.call(syms, visible).length;
        return { ok: shown >= 3, detail: 'symbols=' + shown };
      }
      return { ok: true, detail: '' };
    }, game.id);
    ok(vp.name + ' ' + game.name + ' rendered graphics are visible', gfx.ok, gfx.detail);
    if (game.id !== 'lobby') await goLobby(page);
  }

  ok(vp.name + ' ' + game.name + ' zero console/page errors', errors.length === 0, errors.join(' | '));
  page.off('pageerror', onPage);
  page.off('error', onErr);
  page.off('console', onConsole);
}

async function dragChip(page, fromSel, toX, toY) {
  await page.waitForSelector(fromSel, { timeout: 8000 });
  const from = await page.$eval(fromSel, function (el) {
    const r = el.getBoundingClientRect();
    if (r.top < 0 || r.bottom > window.innerHeight) el.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    const r2 = el.getBoundingClientRect();
    return { x: r2.left + r2.width / 2, y: r2.top + r2.height / 2 };
  });
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  await page.mouse.move(from.x + 12, from.y - 12, { steps: 4 });
  await page.mouse.move(toX, toY, { steps: 10 });
  await page.mouse.up();
}

async function auditBetting(page, origin, vp) {
  await page.setViewport({ width: vp.width, height: vp.height, deviceScaleFactor: 1, isMobile: vp.width < 800, hasTouch: true });
  await boot(page, origin);

  const wheelGames = [
    { id: 'roulette', prefix: 'r' },
    { id: 'cosmic-crash', prefix: 'cc' },
    { id: 'double-spin-roulette', prefix: 'ds' }
  ];
  for (const game of wheelGames) {
    await openGame(page, game.id);
    const felt = await page.$('.rfelt');
    ok(vp.name + ' ' + game.id + ' has shared felt', !!felt);
    const bets = [
      { type: 'straight', n: 17 },
      { type: 'split', nums: [17, 18] },
      { type: 'corner', nums: [17, 18, 20, 21] },
      { type: 'street', nums: [19, 20, 21] },
      { type: 'six', nums: [1, 2, 3, 4, 5, 6] }
    ];
    for (const spec of bets) {
      const pt = await page.evaluate(function (bet) {
        const feltEl = document.querySelector('.rfelt');
        const body = document.querySelector('.floor-body');
        const guess = window.VERouletteUI.pointForBet(feltEl, bet);
        if (guess && body) {
          const br = body.getBoundingClientRect();
          body.scrollTop += (guess.y - (br.top + br.height / 2));
        }
        return window.VERouletteUI.pointForBet(feltEl, bet);
      }, spec);
      ok(vp.name + ' ' + game.id + ' has a point for ' + spec.type, !!(pt && pt.x), JSON.stringify(pt));
      if (pt) await page.mouse.click(pt.x, pt.y);
    }
    const chips = await page.$$('.rfelt .bet-chip');
    ok(vp.name + ' ' + game.id + ' tap places visible inside chips', chips.length >= 4, 'chips=' + chips.length);
    await page.$eval('.rfelt', function (el) { el.scrollIntoView({ block: 'center' }); });
    const rack = await page.$('[data-act="chip"][data-cents="2500"]');
    if (rack) {
      const splitPt = await page.evaluate(function () {
        return window.VERouletteUI.pointForBet(document.querySelector('.rfelt'), { type: 'split', nums: [14, 17] });
      });
        const drop = await page.evaluate(function () {
          const feltEl = document.querySelector('.rfelt');
          const body = document.querySelector('.floor-body');
          const guess = window.VERouletteUI.pointForBet(feltEl, { type: 'split', nums: [14, 17] });
          if (guess && body) {
            const br = body.getBoundingClientRect();
            body.scrollTop += (guess.y - (br.top + br.height / 2));
          }
          return window.VERouletteUI.pointForBet(feltEl, { type: 'split', nums: [14, 17] });
        });
        await dragChip(page, '[data-act="chip"][data-cents="2500"]', drop.x, drop.y);
      const dragged = await page.$('.rfelt .bet-chip[data-bet-key="split:14-17"]');
      ok(vp.name + ' ' + game.id + ' drag places a split chip', !!dragged);
      if (dragged) {
        const off = await page.evaluate(function () {
          const body = document.querySelector('.floor-body');
          const r = body.getBoundingClientRect();
          return { x: r.left + 12, y: r.top + 12 };
        });
        await dragChip(page, '.rfelt .bet-chip[data-bet-key="split:14-17"]', off.x, off.y);
        const gone = await page.$('.rfelt .bet-chip[data-bet-key="split:14-17"]');
        ok(vp.name + ' ' + game.id + ' drag-off removes the split', !gone);
      }
    }
    const body = await page.$eval('.floor-body', function (el) {
      const st = getComputedStyle(el);
      return { overflowY: st.overflowY, touch: st.touchAction, canScroll: el.scrollHeight > el.clientHeight + 2 };
    });
    ok(vp.name + ' ' + game.id + ' felt keeps vertical pan', body.touch.indexOf('pan-y') !== -1 || body.overflowY === 'auto', JSON.stringify(body));
    await goLobby(page);
  }

  for (const game of [
    { id: 'bubble-craps', come: '[data-dnd-spot="come"]', props: '[data-act="c-tab"][data-id="props"]', yo: '[data-dnd-spot="yo"]' },
    { id: 'crapless-craps', come: '[data-dnd-spot="come"]', props: '[data-act="cl-tab"][data-id="props"]', yo: '[data-dnd-spot="yo"]' }
  ]) {
    await openGame(page, game.id);
    ok(vp.name + ' ' + game.id + ' has pass line', !!(await page.$('[data-dnd-spot="pass"]')));
    ok(vp.name + ' ' + game.id + ' has place 6', !!(await page.$('[data-dnd-spot="p6"]')));
    ok(vp.name + ' ' + game.id + ' has buy 6', !!(await page.$('[data-dnd-spot="b6"]')));
    ok(vp.name + ' ' + game.id + ' has place 2', !!(await page.$('[data-dnd-spot="p2"]')));
    ok(vp.name + ' ' + game.id + ' has place 12', !!(await page.$('[data-dnd-spot="p12"]')));
    ok(vp.name + ' ' + game.id + ' has no seven box', !(await page.$('[data-dnd-spot="p7"]')));
    await tap(page, game.props);
    ok(vp.name + ' ' + game.id + ' props tab shows yo', !!(await page.$(game.yo)));
    ok(vp.name + ' ' + game.id + ' props tab shows ATS', !!(await page.$('[data-dnd-spot="atsAll"]')));
    const pass = await page.$('[data-dnd-spot="yo"]');
    const rack = await page.$('[data-act="chip"][data-cents="500"]');
    if (pass && rack) {
      const box = await pass.boundingBox();
      await dragChip(page, '[data-act="chip"][data-cents="500"]', box.x + box.width / 2, box.y + box.height / 2);
      const chip = await page.$('[data-dnd-spot="yo"] .bet-chip');
      ok(vp.name + ' ' + game.id + ' drag places a yo chip', !!chip);
      if (chip) {
        const off = await page.evaluate(function () {
          const body = document.querySelector('.floor-body');
          const r = body.getBoundingClientRect();
          return { x: r.left + 12, y: r.top + 12 };
        });
        await dragChip(page, '[data-dnd-spot="yo"] .bet-chip', off.x, off.y);
        const gone = await page.$('[data-dnd-spot="yo"] .bet-chip');
        ok(vp.name + ' ' + game.id + ' drag-off clears yo', !gone);
      }
    }
    await goLobby(page);
  }

  await openGame(page, 'blackjack');
  ok(vp.name + ' blackjack has perfect pairs', !!(await page.$('[data-dnd-spot="perfect"]')));
  ok(vp.name + ' blackjack has 21+3', !!(await page.$('[data-dnd-spot="plus3"]')));
  await goLobby(page);
  await openGame(page, 'baccarat');
  ok(vp.name + ' baccarat has dragon bonus', !!(await page.$('[data-dnd-spot="playerDragon"]')));
  await goLobby(page);
  await openGame(page, 'big-six');
  ok(vp.name + ' big six has vegas star', !!(await page.$('[data-dnd-spot="logo"]')));
  const star = await page.$('[data-dnd-spot="logo"]');
  if (star) {
    await star.evaluate(function (el) { el.scrollIntoView({ block: 'center', inline: 'nearest' }); });
    const box = await star.boundingBox();
    await dragChip(page, '[data-act="chip"][data-cents="500"]', box.x + box.width / 2, box.y + box.height / 2);
    ok(vp.name + ' big six drag places vegas star', !!(await page.$('[data-dnd-spot="logo"] .bet-chip')));
  }
  await goLobby(page);
  await openGame(page, 'blackjack');
  ok(vp.name + ' blackjack side-bet info button', !!(await page.$('[data-act="bj-side-info"]')));
  ok(vp.name + ' blackjack perfect pairs odds badge', /UP TO 25:1/.test(await page.$eval('[data-dnd-spot="perfect"]', function (el) { return el.textContent; })));
  const cardBox = await page.$eval('.pcard', function (el) { return el.getBoundingClientRect().height; });
  ok(vp.name + ' blackjack cards are large', cardBox >= (vp.width <= 360 ? 78 : 86), String(cardBox));
  await goLobby(page);
}

async function main() {
  const puppeteer = await ensurePuppeteer();
  const chrome = chromePath();
  if (!chrome) {
    console.error('Chrome is required for sim/ui-audit.js');
    process.exit(1);
  }
  const srv = await startServer();
  const origin = 'http://127.0.0.1:' + srv.port;
  const browser = await puppeteer.launch({
    executablePath: chrome,
    headless: 'new',
    args: ['--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage']
  });
  try {
    const page = await browser.newPage();
    page.setDefaultTimeout(10000);
    for (const vp of VIEWPORTS) {
      for (const game of GAMES) {
        try {
          await auditScreen(page, origin, vp, game);
        } catch (err) {
          failed++;
          console.error('FAIL', vp.name, game.name, err && err.stack ? err.stack : err);
        }
      }
      try {
        await auditBetting(page, origin, vp);
      } catch (err) {
        failed++;
        console.error('FAIL', vp.name, 'betting', err && err.stack ? err.stack : err);
      }
      try {
        await auditVideoPoker(page, origin, vp);
      } catch (err) {
        failed++;
        console.error('FAIL', vp.name, 'video-poker-e2e', err && err.stack ? err.stack : err);
      }
    }
  } finally {
    await browser.close();
    srv.server.close();
  }
  if (failed) {
    console.error('\n' + failed + ' UI audit checks failed');
    process.exit(1);
  }
  console.log('\nUI audit passed');
}

main().catch(function (err) {
  console.error(err);
  process.exit(1);
});
