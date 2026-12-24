/* Destroyer: Naval Strike cabinet. Two dice pick the square. The player places the fleet. */
(function () {
  var M = window.DSMath;

  function num(v) { return Number.isFinite(v) ? v : 0; }
  function $(id) { return document.getElementById(id); }

  function cabinetHtml() {
    return ''
      + '<div id="cabinet">'
      + '<div id="candle" aria-hidden="true"><i></i></div>'
      + '<header class="marquee">'
      + '<div class="bulbs"></div>'
      + '<button id="toLobby" type="button" data-act="lobby">LOBBY</button>'
      + '<h1>DESTROYER STRIKE</h1>'
      + '<button id="vol" type="button" data-act="mute" aria-label="Sound"></button>'
      + '</header>'
      + '<button id="wallet" type="button" data-act="wallet"></button>'
      + '<div class="bezel"><div class="glass" id="glass">'
      + '<div id="status" aria-live="polite"></div>'
      + '<div id="legend"></div>'
      + '<div class="board-wrap"><div class="board" id="board"></div></div>'
      + '<div class="dice-tube" id="diceTube" aria-label="Two dice in a clear tube">'
      + '<div class="tube-glass"></div>'
      + '<div class="die red" id="dieL">A</div><div class="die" id="dieN">1</div>'
      + '<div class="msl">RACK<b id="msl">4</b></div>'
      + '</div>'
      + '<div class="place-bar" id="placeBar">'
      + '<button type="button" class="btn gold" data-act="randomize">RANDOMIZE</button>'
      + '<button type="button" class="btn" data-act="rotate">ROTATE</button>'
      + '</div>'
      + '<div id="banner" class="banner" hidden></div>'
      + '</div>'
      + '<div class="meters">'
      + '<div><span>CREDITS</span><b id="mCred">0</b><small id="mCredDol">$0.00</small></div>'
      + '<div class="ds-bet-meter"><span>BET</span><b id="mBet">0</b><small id="mBetDol">$0.00</small><i class="bet-chip c500" id="dsBetChip">BET</i></div>'
      + '<div><span>WIN</span><b id="mWin">$0.00</b><small id="mWinDol">last pay</small></div>'
      + '</div></div>'
      + '<div class="deck">'
      + '<button type="button" class="bet" data-act="bet" id="bet"><i class="lamp"></i>BET ONE</button>'
      + '<button type="button" class="play" id="play"><i class="lamp"></i><b id="playL">PLAY</b><small id="playS"></small></button>'
      + '<button type="button" class="max" data-act="rapid" id="rapid"><i class="lamp"></i>RAPID</button>'
      + '<button type="button" class="cash" data-act="cash" id="cash"><i class="lamp"></i><b id="cashL">CASH OUT</b></button>'
      + '<button type="button" class="bill" data-act="bill" id="bill"><i class="lamp"></i>BILL IN</button>'
      + '<button type="button" class="denom" data-act="denom" id="denom"><i class="lamp"></i><b id="denomL">25¢</b></button>'
      + '<button type="button" class="help" data-act="help" id="help"><i class="lamp"></i>HELP</button>'
      + '</div></div>';
  }

  function fresh() {
    var dealt = M.dealFleet();
    return {
      machine: 0, denom: 25, betIdx: 1, round: null, handpay: null,
      lastWin: 0, fleet: dealt.fleet, selected: 0,
      lastGrid: dealt.grid, lastShips: null, lastHits: [], lastRolls: []
    };
  }

  function normalize(st) {
    st.machine = num(st.machine);
    st.denom = [1, 5, 25, 100, 500].indexOf(st.denom) === -1 ? 25 : st.denom;
    st.betIdx = Math.max(0, num(st.betIdx) || 0);
    st.lastWin = num(st.lastWin);
    st.lastHits = Array.isArray(st.lastHits) ? st.lastHits : [];
    st.lastRolls = Array.isArray(st.lastRolls) ? st.lastRolls : [];
    if (!M.placedFleet(st.fleet)) {
      st.fleet = (st.lastGrid && M.fleetFromGrid(st.lastGrid)) || M.dealFleet().fleet;
    } else {
      st.fleet = st.fleet.map(function (ship) { return M.clampShip(ship); });
    }
    st.selected = Math.max(0, Math.min(3, num(st.selected) || 0));
    if (st.round && (!st.round.grid || !st.round.ships)) st.round = null;
    if (st.round) {
      if (st.round.missiles == null) st.round.missiles = Math.max(0, num(st.round.misses));
      if (st.round.extrasBought == null) st.round.extrasBought = 0;
      st.round.extrasBought = Math.max(0, Math.min(M.MAX_EXTRAS, num(st.round.extrasBought)));
      if (st.round.phase === 'deal') st.round.phase = 'firing';
      if (st.round.phase === 'firing' && st.round.missiles <= 0) st.round.phase = 'buy';
      if (st.round.phase === 'buy') {
        var hits = st.round.ships.map(function (s) { return s.hits; });
        var left = M.MAX_EXTRAS - st.round.extrasBought;
        var q = left > 0 ? M.quote(hits, num(st.round.betCents), st.denom, left) : { cents: 0 };
        st.round.priceCents = q.cents;
        if (!(q.cents > 0)) st.round.phase = 'firing';
      }
    }
    return st;
  }

  VE.register({
    id: 'destroyer-strike',
    name: 'Destroyer Strike',
    note: 'Place the fleet · two dice',
    flag: 'OPEN',
    available: true,
    order: 10,
    fresh: fresh,
    normalize: normalize,
    mount: function (api) {
      var slot = api.gs();
      var rollQueue = [];
      var firingLock = false;
      var rapid = false;
      var rapidRunning = false;
      var busy = false;
      var celebrating = false;
      var resolving = false;
      var skipWin = false;
      var diceLock = false;
      var attractTimer = 0;
      var attractTick = 0;
      var winShown = num(slot.lastWin);
      var drag = null;

      function denom() {
        var list = api.denoms();
        for (var i = 0; i < list.length; i++) if (list[i].c === slot.denom) return list[i];
        return list[2];
      }
      function betCredits() {
        var d = denom();
        var i = Math.max(0, Math.min(d.bets.length - 1, slot.betIdx || 0));
        return d.bets[i];
      }
      function credits() { return Math.floor(slot.machine / slot.denom); }
      function minBetCents() { return denom().bets[0] * slot.denom; }
      function hitsOf(ships) { return ships.map(function (s) { return s.hits; }); }
      function setStatus(msg) { var el = $('status'); if (el) el.textContent = msg; }
      function idleStatus() {
        if (!M.placedFleet(slot.fleet)) return 'PLACE YOUR FLEET';
        if (M.overlapKeys(slot.fleet).length) return 'Ships overlap — separate them before starting';
        return slot.machine < minBetCents() ? 'INSERT MONEY' : 'PLACE SHIPS · PRESS PLAY';
      }
      function fleetReady() { return M.validFleet(slot.fleet); }
      function placing() { return !slot.round && !slot.handpay && !celebrating; }
      function canLeave() {
        return !slot.handpay && !celebrating && !busy && !resolving && !firingLock;
      }

      function remember() {
        if (!slot.round) return;
        slot.lastGrid = slot.round.grid;
        slot.lastShips = slot.round.ships.map(function (s) { return { size: s.size, hits: s.hits }; });
        slot.lastHits = slot.round.hits.slice();
        slot.lastRolls = slot.round.rolls.slice();
      }
      function radiusFor(g, r, c, id) {
        var u = r > 0 && g[r - 1][c] === id;
        var d = r < 5 && g[r + 1][c] === id;
        var l = c > 0 && g[r][c - 1] === id;
        var rt = c < 5 && g[r][c + 1] === id;
        var R = '7px', Z = '2px';
        return [(u || l) ? Z : R, (u || rt) ? Z : R, (d || rt) ? Z : R, (d || l) ? Z : R].join(' ');
      }
      function currentGrid() {
        if (slot.round) return slot.round.grid;
        return M.paintFleet(slot.fleet);
      }
      function buildBoard() {
        var b = $('board');
        var html = '<i class="co"></i>' + [1, 2, 3, 4, 5, 6].map(function (n) { return '<i class="co">' + n + '</i>'; }).join('');
        for (var r = 0; r < 6; r++) {
          html += '<i class="co">' + 'ABCDEF'[r] + '</i>';
          for (var c = 0; c < 6; c++) html += '<div class="cell" data-r="' + r + '" data-c="' + c + '"></div>';
        }
        b.innerHTML = html;
      }
      function paintBoard() {
        var g = currentGrid();
        var occ = placing() ? M.occupancy(slot.fleet) : null;
        var ships = (slot.round && slot.round.ships) || slot.lastShips;
        var hits = {};
        var rolls = {};
        ((slot.round && slot.round.hits) || slot.lastHits || []).forEach(function (k) { hits[k] = 1; });
        ((slot.round && slot.round.rolls) || slot.lastRolls || []).forEach(function (k) { rolls[k] = 1; });
        document.querySelectorAll('#board .cell').forEach(function (el) {
          var r = +el.dataset.r, c = +el.dataset.c;
          var ids = occ ? occ[r][c] : null;
          var id = ids && ids.length ? ids[ids.length - 1] : (g ? g[r][c] : null);
          var key = r + ',' + c;
          el.className = 'cell';
          el.style.borderRadius = '';
          if (id !== null && id !== undefined) {
            el.classList.add('s' + id);
            el.style.borderRadius = radiusFor(g, r, c, id);
            if (placing() && ids && ids.indexOf(slot.selected) !== -1) el.classList.add('sel');
            if (placing() && ids && ids.length > 1) el.classList.add('overlap');
            var ship = ships && ships[id];
            if (slot.round && ship && ship.hits >= ship.size) el.classList.add('sunk');
            else if (slot.round && hits[key]) el.classList.add('hit');
          } else if (slot.round && rolls[key]) el.classList.add('miss');
        });
      }
      function paintLegend() {
        var ships = (slot.round && slot.round.ships) || [{ size: 2, hits: 0 }, { size: 3, hits: 0 }, { size: 3, hits: 0 }, { size: 4, hits: 0 }];
        var tags = ['PT', 'CR', 'SB', 'BB'];
        $('legend').innerHTML = ships.map(function (s, i) {
          var p = '';
          for (var k = 0; k < s.size; k++) p += '<i class="' + (k < s.hits ? 'on' : '') + '"></i>';
          var sunk = slot.round && s.hits >= s.size;
          return '<span class="s' + i + (sunk ? ' sunk' : '') + (placing() && slot.selected === i ? ' pick' : '') + '" data-act="pick-ship" data-id="' + i + '">' + tags[i] + p + '</span>';
        }).join('');
      }
      function fit(el, text) {
        el.textContent = text;
        el.style.fontSize = text.length > 9 ? '11px' : text.length > 6 ? '14px' : '16px';
      }
      function render() {
        if (!$('play')) return;
        var d = denom();
        var bet = betCredits();
        var idle = placing();
        api.paintWallet();
        api.paintMute();
        fit($('mCred'), credits().toLocaleString('en-US'));
        $('mCredDol').textContent = api.money(slot.machine);
        fit($('mBet'), bet.toLocaleString('en-US'));
        $('mBetDol').textContent = api.money(bet * slot.denom);
        if ($('dsBetChip')) {
          $('dsBetChip').textContent = api.money(bet * slot.denom);
          $('dsBetChip').hidden = !(bet > 0);
        }
        $('mWin').textContent = api.money(winShown);
        $('denomL').textContent = d.label;
        $('msl').textContent = slot.round ? String(slot.round.missiles) : String(M.FREE_MISSILES);
        var play = 'PLAY', sub = '', hot = false;
        if (slot.handpay) play = 'LOCK';
        else if (celebrating) play = 'SKIP';
        else if (slot.round && slot.round.phase === 'firing') { play = 'FIRE'; sub = 'BASH'; }
        else if (slot.round && slot.round.phase === 'buy') {
          play = 'BUY MISSILE';
          sub = api.money(slot.round.priceCents || 0);
          hot = true;
        }
        $('playL').textContent = play;
        $('playS').textContent = sub;
        $('play').classList.toggle('hot', hot);
        $('bet').disabled = !idle;
        $('denom').disabled = !idle;
        var buyOk = slot.round && slot.round.phase === 'buy' && slot.machine >= slot.round.priceCents;
        $('play').disabled = !!(slot.handpay || (slot.round && slot.round.phase === 'buy' && !buyOk) || (!slot.round && !celebrating && (slot.machine < bet * slot.denom || !fleetReady())));
        if (placing()) setStatus(idleStatus());
        $('rapid').disabled = !(slot.round && slot.round.phase === 'firing' && slot.round.missiles > 0 && !slot.handpay);
        $('cash').disabled = !!(slot.handpay || celebrating);
        $('bill').disabled = !!(slot.handpay || celebrating || busy);
        $('help').disabled = !!(slot.handpay || busy);
        $('wallet').disabled = !!(slot.handpay || busy);
        $('toLobby').disabled = !canLeave();
        var bar = $('placeBar');
        if (bar) bar.hidden = !placing();
        var cab = $('cabinet');
        if (cab) cab.classList.toggle('alarm', !!slot.handpay);
        paintLegend();
        paintBoard();
        var banner = $('banner');
        if (celebrating) {
          /* win copy owns the glass */
        } else if (slot.round && slot.round.phase === 'buy') {
          banner.hidden = false;
          banner.className = 'banner offer';
          banner.innerHTML = '<strong>COLLECT ' + api.money(M.score(hitsOf(slot.round.ships)).mult * slot.round.betCents) + '</strong><em>MISSILE ' + api.money(slot.round.priceCents || 0) + '</em>';
        } else banner.hidden = true;
        if (!diceLock && !slot.round && !celebrating && !api.sheetOpen() && !slot.handpay) armAttract();
      }

      function armAttract() {
        var cab = $('cabinet');
        if (!cab) return;
        cab.classList.remove('attract');
        clearTimeout(attractTimer);
        clearInterval(attractTick);
        attractTimer = setTimeout(function () {
          if (!$('cabinet') || slot.round || slot.handpay || api.sheetOpen()) return;
          $('cabinet').classList.add('attract');
          var lines = slot.machine < minBetCents()
            ? ['INSERT MONEY', 'BILL IN TO PLAY', 'DESTROYER STRIKE']
            : ['PLACE YOUR FLEET', 'FIRE ROLLS TWO DICE', 'A HIT RELOADS THE RACK', '564× CLEARS THE FLEET'];
          var i = 0;
          var run = function () {
            if ($('cabinet') && $('cabinet').classList.contains('attract')) setStatus(lines[i++ % lines.length]);
          };
          run();
          attractTick = setInterval(run, 1500);
        }, api.FAST ? 20000 : 8000);
      }

      function nextCell() {
        if (rollQueue.length) {
          var pair = rollQueue.shift();
          return { r: pair[0] | 0, c: pair[1] | 0 };
        }
        return M.rollDice();
      }

      function tryMove(id, r, c, horiz) {
        var ship = slot.fleet[id];
        if (!ship) return false;
        slot.fleet[id] = M.clampShip({ id: ship.id, size: ship.size, r: r, c: c, horiz: horiz });
        slot.lastGrid = M.paintFleet(slot.fleet);
        return true;
      }
      function shipOnCell(r, c) {
        var ids = M.occupancy(slot.fleet)[r][c];
        if (!ids.length) return null;
        if (ids.indexOf(slot.selected) !== -1) return slot.selected;
        return ids[ids.length - 1];
      }

      function beginRound() {
        if (slot.round || slot.handpay || celebrating || busy) return;
        if (!fleetReady()) { setStatus(idleStatus()); return; }
        busy = true;
        var bet = betCredits();
        var betCents = bet * slot.denom;
        if (slot.machine < betCents) {
          var affordable = denom().bets.filter(function (n) { return n * slot.denom <= slot.machine; });
          if (!affordable.length) {
            busy = false;
            setStatus('INSERT MONEY');
            render();
            return;
          }
          slot.betIdx = denom().bets.indexOf(affordable[affordable.length - 1]);
          bet = betCredits();
          betCents = bet * slot.denom;
        }
        slot.machine -= betCents;
        api.addWager(betCents);
        winShown = 0;
        slot.lastWin = 0;
        var grid = M.paintFleet(slot.fleet);
        slot.round = {
          betCredits: bet,
          betCents: betCents,
          missiles: M.FREE_MISSILES,
          extrasBought: 0,
          grid: grid,
          ships: M.SIZES.map(function (size) { return { size: size, hits: 0 }; }),
          hits: [],
          rolls: [],
          phase: 'firing',
          priceCents: 0,
          buySpent: 0
        };
        remember();
        api.save();
        busy = false;
        setStatus('FIRE  ·  4 MISSILES');
        if ($('cabinet')) $('cabinet').classList.remove('attract');
        render();
      }

      function animateDice(r, c) {
        diceLock = true;
        var L = $('dieL'), N = $('dieN');
        L.classList.add('rolling'); N.classList.add('rolling');
        var steps = api.FAST ? 1 : 10;
        var chain = Promise.resolve();
        for (var i = 0; i < steps; i++) {
          (function (i) {
            chain = chain.then(function () {
              L.textContent = 'ABCDEF'[(Math.random() * 6) | 0];
              N.textContent = String(1 + ((Math.random() * 6) | 0));
              api.sndTick();
              return api.wait(70 + i * 12);
            });
          })(i);
        }
        return chain.then(function () {
          L.textContent = 'ABCDEF'[r];
          N.textContent = String(c + 1);
          L.classList.remove('rolling'); N.classList.remove('rolling');
          L.classList.add('land'); N.classList.add('land');
          setTimeout(function () { if (L) { L.classList.remove('land'); N.classList.remove('land'); } }, 220);
          diceLock = false;
        });
      }
      function flyTo(cell) {
        return new Promise(function (res) {
          if (!cell || api.FAST || api.REDUCE) { res(); return; }
          var a = $('dieN').getBoundingClientRect();
          var b = cell.getBoundingClientRect();
          var m = document.createElement('div');
          m.className = 'rocket';
          var x = a.left + a.width / 2, y = a.top + a.height / 2;
          m.style.left = x + 'px'; m.style.top = y + 'px';
          $('fx').appendChild(m);
          var dx = b.left + b.width / 2 - x, dy = b.top + b.height / 2 - y;
          var ang = Math.atan2(dy, dx) * 180 / Math.PI;
          m.animate([
            { transform: 'translate(-50%,-50%) rotate(' + ang + 'deg)' },
            { transform: 'translate(calc(-50% + ' + dx + 'px), calc(-50% + ' + dy + 'px)) rotate(' + ang + 'deg)' }
          ], { duration: 180, easing: 'ease-in', fill: 'forwards' });
          setTimeout(function () { m.remove(); res(); }, 190);
        });
      }
      function impact(cell, kind) {
        if (!cell || api.FAST || api.REDUCE) return;
        var b = cell.getBoundingClientRect();
        var x = b.left + b.width / 2, y = b.top + b.height / 2;
        var fx = $('fx');
        if (!fx || fx.childElementCount > 48) return;
        var n = kind === 'sink' ? 16 : kind === 'hit' ? 9 : 7;
        var colors = kind === 'miss' ? ['#d7f3ff', '#8fd0ea', '#fff'] : ['#fff2c4', '#ffd24a', '#ff5a2a', '#fff'];
        for (var i = 0; i < n; i++) {
          var p = document.createElement('i');
          p.className = 'spark';
          p.style.left = x + 'px'; p.style.top = y + 'px';
          p.style.background = colors[i % colors.length];
          fx.appendChild(p);
          var ang = Math.random() * Math.PI * 2;
          var dist = 16 + Math.random() * (kind === 'sink' ? 54 : 32);
          p.animate([
            { transform: 'translate(-50%,-50%) scale(1)', opacity: 1 },
            { transform: 'translate(calc(-50% + ' + Math.cos(ang) * dist + 'px), calc(-50% + ' + Math.sin(ang) * dist + 'px)) scale(.3)', opacity: 0 }
          ], { duration: kind === 'sink' ? 520 : 380, easing: 'ease-out', fill: 'forwards' });
          setTimeout(function (node) { node.remove(); }, 540, p);
        }
        cell.classList.add('pop');
        setTimeout(function () { cell.classList.remove('pop'); }, 300);
      }
      function shake(big) {
        if (api.FAST || api.REDUCE) return;
        var g = $('glass');
        g.classList.remove('shake', 'shakebig');
        void g.offsetWidth;
        g.classList.add(big ? 'shakebig' : 'shake');
      }
      function coinShower(n) {
        if (api.FAST || api.REDUCE) return;
        var fx = $('fx');
        for (var i = 0; i < n; i++) {
          var c = document.createElement('i');
          c.className = 'coin';
          c.style.left = (20 + Math.random() * (innerWidth - 40)) + 'px';
          c.style.top = '-10px';
          fx.appendChild(c);
          c.animate([{ transform: 'translateY(0)' }, { transform: 'translateY(' + (innerHeight * 0.75) + 'px)' }], { duration: 700 + Math.random() * 400, delay: i * 30, easing: 'ease-in', fill: 'forwards' });
          setTimeout(function (node) { node.remove(); }, 1200, c);
        }
      }
      function showBanner(title, sub) {
        var b = $('banner');
        b.hidden = false;
        b.className = 'banner ' + (title === 'JACKPOT' ? 'jack' : 'big');
        b.innerHTML = '<strong>' + title + '</strong>' + (sub ? '<em>' + sub + '</em>' : '');
      }
      function countUp(cents, ms) {
        if (api.FAST || api.REDUCE || !(ms > 0)) { winShown = cents; render(); return Promise.resolve(); }
        var t0 = performance.now();
        return new Promise(function (resolve) {
          var done = false;
          var finish = function () { if (done) return; done = true; winShown = cents; render(); resolve(); };
          var step = function (now) {
            if (done) return;
            if (skipWin) { finish(); return; }
            var p = Math.min(1, (now - t0) / ms);
            winShown = Math.round(cents * (1 - Math.pow(1 - p, 3)));
            if (Math.random() < 0.45) api.sndCoin();
            render();
            if (p < 1) requestAnimationFrame(step);
            else finish();
          };
          requestAnimationFrame(step);
          setTimeout(finish, ms + 80);
        });
      }
      function celebrate(pay, sc) {
        celebrating = true;
        skipWin = false;
        render();
        if (sc.mult <= 0) {
          winShown = 0;
          setStatus('NO WIN');
          render();
          return api.wait(280).then(function () {
            celebrating = false;
            setStatus(idleStatus());
            render();
          });
        }
        var title = sc.jackpot || sc.mult >= 50 ? 'JACKPOT' : sc.mult >= 15 ? 'MEGA WIN' : sc.mult >= 5 ? 'BIG WIN' : 'WINNER';
        showBanner(title, sc.mult + '×   ' + api.money(pay));
        if (title === 'JACKPOT') { api.sndJack(); shake(true); coinShower(18); }
        else if (sc.mult >= 5) { api.sndBig(); coinShower(8); }
        return countUp(pay, Math.min(1600, 360 + sc.mult * 8)).then(function () {
          winShown = pay;
          slot.lastWin = pay;
          celebrating = false;
          setStatus(title + '  ' + sc.mult + '×');
          render();
        });
      }
      function resolveRound(silent) {
        if (!slot.round || resolving) return Promise.resolve();
        resolving = true;
        rapid = false;
        var round = slot.round;
        var sc = M.score(hitsOf(round.ships));
        var pay = sc.mult * round.betCents;
        remember();
        slot.round = null;
        api.noteRound(pay);
        var note = sc.mult + '× bet ' + api.money(round.betCents) + ' paid ' + api.money(pay);
        if (pay >= api.HAND_PAY) {
          slot.handpay = { cents: pay, mult: sc.mult, lines: sc.lines, jackpot: sc.jackpot, betCents: round.betCents };
          slot.lastWin = pay;
          winShown = pay;
          api.log('handpay', pay, note);
          api.save();
          resolving = false;
          busy = false;
          render();
          if (window.VEFloor) {
            window.VEFloor.announce(api, slot, {
              title: 'PAID ' + api.money(pay),
              detail: sc.mult + '× on ' + api.money(round.betCents) + ' · hand pay ' + api.money(pay) + ' · Total bet ' + api.money(round.betCents) + ' · Total paid ' + api.money(pay),
              payout: pay,
              wagered: round.betCents,
              tone: 'win'
            }, render);
          } else openHandpay();
          return Promise.resolve();
        }
        slot.machine += pay;
        api.noteWin(pay);
        api.log('round', pay, note);
        api.save();
        resolving = false;
        busy = false;
        if (silent) {
          winShown = pay;
          slot.lastWin = pay;
          render();
          return Promise.resolve();
        }
        return celebrate(pay, sc).then(function () {
          if (!window.VEFloor) return;
          window.VEFloor.announce(api, slot, {
            title: pay > 0 ? 'PAID ' + api.money(pay) : 'NO WIN — HOUSE WINS',
            detail: (sc.mult || 0) + '× on ' + api.money(round.betCents) + ' · Total bet ' + api.money(round.betCents) + ' · Total paid ' + api.money(pay) + ' · Net ' + api.money(pay - round.betCents),
            payout: pay,
            wagered: round.betCents,
            tone: pay > 0 ? 'win' : 'lose'
          }, render);
        });
      }
      function offerOrFinish(sc) {
        var round = slot.round;
        if (!round) return Promise.resolve();
        if (round.extrasBought < M.MAX_EXTRAS) {
          var q = M.quote(hitsOf(round.ships), round.betCents, slot.denom, M.MAX_EXTRAS - round.extrasBought);
          if (q.cents > 0) {
            round.phase = 'buy';
            round.priceCents = q.cents;
            api.save();
            setStatus('COLLECT ' + api.money(sc.mult * round.betCents) + '  ·  MISSILE ' + (round.extrasBought + 1) + ' OF ' + M.MAX_EXTRAS);
            render();
            return Promise.resolve();
          }
        }
        return resolveRound();
      }
      function fireOnce() {
        if (firingLock || !slot.round || slot.round.phase !== 'firing' || slot.round.missiles <= 0) return Promise.resolve();
        firingLock = true;
        busy = true;
        var shot = Promise.resolve().then(function () {
          render();
          var pick = nextCell();
          return animateDice(pick.r, pick.c).then(function () { return pick; });
        }).then(function (pick) {
          if (!slot.round) return;
          var r = pick.r, c = pick.c;
          var cell = document.querySelector('#board .cell[data-r="' + r + '"][data-c="' + c + '"]');
          return flyTo(cell).then(function () {
            if (!slot.round) return;
            var round = slot.round;
            var key = r + ',' + c;
            var id = round.grid[r][c];
            var already = round.hits.indexOf(key) !== -1;
            round.rolls.push(key);
            var kind = 'miss', sunkName = '';
            if (id !== null && id !== undefined && !already) {
              round.hits.push(key);
              var ship = round.ships[id];
              ship.hits++;
              kind = 'hit';
              if (ship.hits >= ship.size) { kind = 'sink'; sunkName = M.NAMES[id]; }
            } else round.missiles--;
            var sc = M.score(hitsOf(round.ships));
            remember();
            api.save();
            render();
            impact(cell, kind);
            var spot = 'ABCDEF'[r] + (c + 1);
            if (kind === 'sink') {
              setStatus(sunkName.toUpperCase() + ' SUNK  ' + sc.mult + '×  RACK ' + round.missiles);
              shake(true); api.sndSink();
            } else if (kind === 'hit') {
              setStatus('HIT ' + spot + '  RACK RELOADED  ' + sc.mult + '×');
              shake(false); api.sndHit();
            } else {
              setStatus((already ? 'DUP ' : 'SPLASH ') + spot + '  RACK ' + round.missiles);
              api.sndMiss();
            }
            var allSunk = round.ships.every(function (s) { return s.hits >= s.size; });
            if (allSunk) return resolveRound();
            if (slot.round && slot.round.missiles <= 0) return offerOrFinish(sc);
          });
        }).catch(function (err) {
          window.__fireErr = String(err && err.stack || err);
        }).then(function () {
          firingLock = false;
          busy = false;
          if (!celebrating) render();
        });
        return shot;
      }
      function rapidLoop() {
        if (rapidRunning) return;
        rapidRunning = true;
        var loop = function () {
          if (!(rapid && slot.round && slot.round.phase === 'firing' && slot.round.missiles > 0)) {
            rapidRunning = false;
            rapid = false;
            return;
          }
          if (firingLock) return api.wait(20).then(loop);
          return fireOnce().then(loop);
        };
        loop();
      }
      function onPlayTap() {
        if (celebrating) { skipWin = true; return; }
        if (slot.handpay || busy || resolving) return;
        if (slot.round && slot.round.phase === 'firing') { fireOnce(); return; }
        if (slot.round && slot.round.phase === 'buy') { buyMissile(); return; }
        if (!slot.round) beginRound();
      }
      function buyMissile() {
        if (!slot.round || slot.round.phase !== 'buy' || resolving) return;
        var cost = slot.round.priceCents;
        if (!(cost > 0)) { resolveRound(); return; }
        if (slot.machine < cost) { setStatus('NOT ENOUGH CREDITS'); return; }
        slot.machine -= cost;
        slot.round.buySpent += cost;
        api.addWager(cost);
        slot.round.extrasBought += 1;
        slot.round.missiles = 1;
        slot.round.phase = 'firing';
        api.log('buy', cost, api.money(cost));
        api.save();
        setStatus('MISSILE LOADED');
        api.sndClick();
        render();
      }
      function prepareCashOut() {
        rapid = false;
        if (slot.round) resolveRound(true);
      }

      function openHandpay() {
        if (api.sheetKind() === 'handpay') return;
        api.stopBell();
        var hp = slot.handpay;
        var lines = (hp.lines || []).map(function (l) { return '<li>' + l + '</li>'; }).join('');
        api.openSheet('<div class="hp"><h2>HAND PAY</h2><p>CALL ATTENDANT</p><div class="hp-amt">' + api.money(hp.cents) + '</div><p>' + hp.mult + '× on a ' + api.money(hp.betCents) + ' bet</p>'
          + (lines ? '<ul>' + lines + '</ul>' : '')
          + '<div class="attendant">' + api.attendant() + '<p>That prize locks the machine. I can put it on the credit meter, print a ticket, or hand you the cash.</p></div>'
          + '<div class="acts"><button type="button" class="btn gold" data-act="hp-credit">Credit the machine</button>'
          + '<button type="button" class="btn" data-act="hp-ticket">Print a ticket</button>'
          + '<button type="button" class="btn" data-act="hp-cash">Pay cash to pocket</button></div></div>', { lock: true, kind: 'handpay' });
        api.startBell();
      }
      function payHand(kind) {
        var hp = slot.handpay;
        if (!hp) return;
        var cents = hp.cents;
        if (kind === 'credit') {
          slot.machine += cents;
          api.log('hp-credit', cents, 'Hand pay to credits');
        } else if (kind === 'ticket') {
          var ticket = api.giveTicket(cents, 'handpay');
          api.log('hp-ticket', cents, ticket.id);
          api.sndPrint();
        } else {
          api.getS().pocket += cents;
          api.log('hp-cash', cents, 'Hand pay cash');
        }
        api.noteWin(cents);
        api.noteHandpay(cents);
        slot.handpay = null;
        api.stopBell();
        api.save();
        winShown = cents;
        render();
        if (kind === 'ticket') {
          var last = api.getS().tickets[api.getS().tickets.length - 1];
          api.unlockSheet();
          api.replaceSheet('<h2>HAND PAY TICKET</h2>' + api.voucher(last) + '<div class="acts"><button type="button" class="btn gold" data-act="close">Done</button></div>');
          return;
        }
        api.unlockSheet();
        api.closeTop();
      }
      function openHelp() {
        api.openSheet('<h2>DESTROYER: NAVAL STRIKE</h2><p>Place one 2-square Patrol, two 3-square ships (Cruiser and Submarine), and one 4-square Battleship on the 6×6 sea. Ships may touch. While you rearrange, ships may overlap for a moment; Play stays locked until every ship sits cleanly with no overlap. FIRE rolls the red A–F die and the white 1–6 die. The same square can roll again.</p>'
          + '<ul><li>A battle starts with 4 missiles. A hit on a fresh ship square marks it and reloads that missile.</li>'
          + '<li>Open water, or a square already hit, spends one missile.</li>'
          + '<li>RAPID fires every missile left on the rack.</li>'
          + '<li>When the rack is empty you may collect, or buy up to 4 extra missiles one at a time. A bought hit still reloads the rack.</li>'
          + '<li>The missile price is that missile\'s expected extra prize divided by 0.88.</li></ul>'
          + '<h3>PAYS</h3><ul>'
          + '<li>Patrol sunk: 3×</li>'
          + '<li>Cruiser or Submarine: 2 hits 3×, sunk 10×</li>'
          + '<li>Battleship: 2 hits 3×, 3 hits 4×, sunk 40×</li>'
          + '<li>Two ships sunk: +51×. Three: +251×. All four: +501×.</li>'
          + '<li>Clearing the fleet pays 3+10+10+40+501 = 564×.</li></ul>'
          + '<p>Cash Out stays available during setup, during a battle, and while a missile is offered. A battle in progress is collected first.</p>'
          + '<div class="acts"><button type="button" class="btn ghost" data-act="close">Close</button></div>');
      }

      function handleAct(act, el) {
        if (act === 'bet') {
          if (!placing()) return true;
          var bets = denom().bets;
          var nextIdx = ((slot.betIdx || 0) + 1) % bets.length;
          var guard = 0;
          while (guard++ < bets.length && bets[nextIdx] * slot.denom > slot.machine) nextIdx = (nextIdx + 1) % bets.length;
          if (bets[nextIdx] * slot.denom <= slot.machine) slot.betIdx = nextIdx;
          api.sndClick(); api.save(); render(); return true;
        }
        if (act === 'rapid') {
          if (slot.round && slot.round.phase === 'firing') { rapid = true; rapidLoop(); }
          return true;
        }
        if (act === 'denom') {
          if (!placing()) return true;
          var list = api.denoms();
          var idx = 0;
          for (var k = 0; k < list.length; k++) if (list[k].c === slot.denom) idx = k;
          slot.denom = list[(idx + 1) % list.length].c;
          slot.betIdx = 0; api.sndClick(); api.save(); render(); return true;
        }
        if (act === 'randomize') {
          if (!placing()) return true;
          var dealt = M.dealFleet();
          slot.fleet = dealt.fleet;
          slot.lastGrid = dealt.grid;
          api.sndClick(); api.save(); render(); return true;
        }
        if (act === 'rotate') {
          if (!placing()) return true;
          var ship = slot.fleet[slot.selected];
          tryMove(slot.selected, ship.r, ship.c, !ship.horiz);
          api.save(); render(); return true;
        }
        if (act === 'pick-ship') {
          if (!placing()) return true;
          slot.selected = +el.dataset.id;
          render(); return true;
        }
        if (act === 'help') { api.sndClick(); openHelp(); return true; }
        if (act === 'cash') { prepareCashOut(); return false; }
        if (act === 'hp-credit') { payHand('credit'); return true; }
        if (act === 'hp-ticket') { payHand('ticket'); return true; }
        if (act === 'hp-cash') { payHand('cash'); return true; }
        return false;
      }

      function bindPlay() {
        var play = $('play');
        play.addEventListener('pointerup', function () { onPlayTap(); });
        play.addEventListener('click', function (e) { e.preventDefault(); });
        var banner = $('banner');
        if (banner) {
          banner.addEventListener('pointerup', function () {
            if (slot.round && slot.round.phase === 'buy' && !resolving && !busy) resolveRound();
          });
        }
      }
      function bindBoard() {
        var board = $('board');
        board.addEventListener('pointerdown', function (e) {
          if (!placing()) return;
          var cell = e.target.closest('.cell');
          if (!cell) return;
          var r = +cell.dataset.r, c = +cell.dataset.c;
          var id = shipOnCell(r, c);
          if (id !== null && id !== undefined) slot.selected = id;
          drag = { id: slot.selected, r: r, c: c };
          try { board.setPointerCapture(e.pointerId); } catch (err) {}
        });
        board.addEventListener('pointermove', function (e) {
          if (!drag || !placing()) return;
          var cell = document.elementFromPoint(e.clientX, e.clientY);
          cell = cell && cell.closest && cell.closest('#board .cell');
          if (!cell) return;
          var r = +cell.dataset.r, c = +cell.dataset.c;
          var ship = slot.fleet[drag.id];
          if (tryMove(drag.id, r, c, ship.horiz)) render();
        });
        board.addEventListener('pointerup', function (e) {
          if (!placing()) { drag = null; return; }
          var cell = e.target.closest && e.target.closest('.cell');
          if (cell && drag) {
            var ship = slot.fleet[drag.id];
            tryMove(drag.id, +cell.dataset.r, +cell.dataset.c, ship.horiz);
            api.save();
            render();
          }
          drag = null;
        });
      }

      function readState() {
        var round = slot.round;
        return {
          screen: 'game',
          phase: round ? round.phase : (placing() ? 'place' : null),
          missiles: round ? round.missiles : null,
          extras: round ? round.extrasBought : 0,
          priceCents: round ? (round.priceCents || 0) : 0,
          busy: !!busy || !!firingLock,
          machine: slot.machine,
          pocket: api.getS().pocket,
          label: $('playL') ? $('playL').textContent : '',
          status: $('status') ? $('status').textContent : ''
        };
      }

      $('stage').innerHTML = cabinetHtml();
      bindPlay();
      buildBoard();
      bindBoard();
      window.__VE.forceGrid = function (grid) {
        var fleet = M.fleetFromGrid(grid);
        if (fleet) { slot.fleet = fleet; slot.lastGrid = grid; render(); }
      };
      window.__VE.queue = function (rolls) { rollQueue = rollQueue.concat(rolls); };
      window.__VE.read = readState;
      render();
      if (slot.handpay) openHandpay();
      else if (slot.round) setStatus(slot.round.phase === 'buy' ? 'BUY A MISSILE OR COLLECT' : 'FIRE');
      else setStatus(idleStatus());
      if (slot.round && slot.round.phase === 'firing' && slot.round.missiles <= 0) {
        offerOrFinish(M.score(hitsOf(slot.round.ships)));
      }

      return {
        handleAct: handleAct,
        canLeave: canLeave,
        prepareCashOut: prepareCashOut,
        render: render,
        read: readState,
        shutdown: function () {
          rapid = false;
          clearTimeout(attractTimer);
          clearInterval(attractTick);
          window.__VE.forceGrid = function () {};
          window.__VE.queue = function () {};
          window.__VE.read = api.shellRead;
          var stage = $('stage');
          if (stage) stage.innerHTML = '';
        }
      };
    }
  });
})();
