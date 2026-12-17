/* Destroyer Strike cabinet. Registered on VE so the lobby can mount it.
   A later game does the same from its own file: VE.register({ id, available, mount }). */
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
      + '<div class="dice"><div class="die red" id="dieL">A</div><div class="die" id="dieN">1</div>'
      + '<div class="msl">MISS<b id="msl">4</b></div></div>'
      + '<div id="banner" class="banner" hidden></div>'
      + '</div>'
      + '<div class="meters">'
      + '<div><span>CREDITS</span><b id="mCred">0</b><small id="mCredDol">$0.00</small></div>'
      + '<div><span>BET</span><b id="mBet">0</b><small id="mBetDol">$0.00</small></div>'
      + '<div><span>WIN</span><b id="mWin">0</b><small id="mWinDol">$0.00</small></div>'
      + '</div></div>'
      + '<div class="deck">'
      + '<button type="button" class="bet" data-act="bet" id="bet"><i class="lamp"></i>BET ONE</button>'
      + '<button type="button" class="play" id="play"><i class="lamp"></i><b id="playL">PLAY</b><small id="playS"></small></button>'
      + '<button type="button" class="max" data-act="max" id="max"><i class="lamp"></i>MAX BET</button>'
      + '<button type="button" class="cash" data-act="cash" id="cash"><i class="lamp"></i><b id="cashL">CASH OUT</b></button>'
      + '<button type="button" class="bill" data-act="bill" id="bill"><i class="lamp"></i>BILL IN</button>'
      + '<button type="button" class="denom" data-act="denom" id="denom"><i class="lamp"></i><b id="denomL">25¢</b></button>'
      + '<button type="button" class="help" data-act="help" id="help"><i class="lamp"></i>HELP</button>'
      + '</div></div>';
  }

  function fresh() {
    return {
      machine: 0, denom: 25, betIdx: 1, round: null, handpay: null,
      lastWin: 0, lastGrid: null, lastShips: null, lastHits: [], lastRolls: []
    };
  }

  function normalize(st) {
    st.machine = num(st.machine);
    st.denom = [1, 5, 25, 100, 500].indexOf(st.denom) === -1 ? 25 : st.denom;
    st.betIdx = Math.max(0, num(st.betIdx) || 0);
    st.lastWin = num(st.lastWin);
    st.lastHits = Array.isArray(st.lastHits) ? st.lastHits : [];
    st.lastRolls = Array.isArray(st.lastRolls) ? st.lastRolls : [];
    if (st.round && (!st.round.grid || !st.round.ships)) st.round = null;
    if (st.round) {
      if (st.round.misses == null) st.round.misses = Math.max(0, num(st.round.missiles));
      if (st.round.extrasBought == null) st.round.extrasBought = 0;
      st.round.extrasBought = Math.max(0, Math.min(M.MAX_EXTRAS, num(st.round.extrasBought)));
      if (st.round.phase === 'deal') st.round.phase = 'firing';
      if (st.round.phase === 'firing' && st.round.misses <= 0) st.round.phase = 'buy';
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
    note: '6×6 fleet · 4 free misses',
    flag: 'OPEN',
    available: true,
    order: 10,
    fresh: fresh,
    normalize: normalize,
    mount: function (api) {
      var slot = api.gs();
      var scriptGrid = null;
      var rollQueue = [];
      var firingLock = false;
      var rapid = false;
      var rapidRunning = false;
      var holdTimer = 0;
      var lastPlayPointer = 0;
      var busy = false;
      var celebrating = false;
      var resolving = false;
      var skipWin = false;
      var diceLock = false;
      var attractTimer = 0;
      var attractTick = 0;
      var winShown = num(slot.lastWin);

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
      function idleStatus() { return slot.machine < minBetCents() ? 'INSERT MONEY' : 'PRESS PLAY'; }
      function canLeave() {
        return !slot.round && !slot.handpay && !celebrating && !busy && !resolving;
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
        var g = (slot.round && slot.round.grid) || slot.lastGrid;
        var ships = (slot.round && slot.round.ships) || slot.lastShips;
        var hits = {};
        var rolls = {};
        ((slot.round && slot.round.hits) || slot.lastHits || []).forEach(function (k) { hits[k] = 1; });
        ((slot.round && slot.round.rolls) || slot.lastRolls || []).forEach(function (k) { rolls[k] = 1; });
        document.querySelectorAll('#board .cell').forEach(function (el) {
          var r = +el.dataset.r, c = +el.dataset.c;
          var id = g ? g[r][c] : null;
          var key = r + ',' + c;
          el.className = 'cell';
          el.style.borderRadius = '';
          if (g && id !== null && id !== undefined) {
            el.classList.add('s' + id);
            el.style.borderRadius = radiusFor(g, r, c, id);
            var ship = ships && ships[id];
            if (ship && ship.hits >= ship.size) el.classList.add('sunk');
            else if (hits[key]) el.classList.add('hit');
          } else if (rolls[key]) el.classList.add('miss');
        });
      }
      function paintLegend() {
        var ships = (slot.round && slot.round.ships) || [{ size: 2, hits: 0 }, { size: 3, hits: 0 }, { size: 3, hits: 0 }, { size: 4, hits: 0 }];
        var tags = ['PT', 'DS', 'CR', 'BB'];
        $('legend').innerHTML = ships.map(function (s, i) {
          var p = '';
          for (var k = 0; k < s.size; k++) p += '<i class="' + (k < s.hits ? 'on' : '') + '"></i>';
          var sunk = slot.round && s.hits >= s.size;
          return '<span class="s' + i + (sunk ? ' sunk' : '') + '">' + tags[i] + p + '</span>';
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
        var idle = canLeave();
        api.paintWallet();
        api.paintMute($('vol'));
        fit($('mCred'), credits().toLocaleString('en-US'));
        $('mCredDol').textContent = api.money(slot.machine);
        fit($('mBet'), bet.toLocaleString('en-US'));
        $('mBetDol').textContent = api.money(bet * slot.denom);
        var winCr = slot.denom ? Math.floor(winShown / slot.denom) : 0;
        fit($('mWin'), winCr.toLocaleString('en-US'));
        $('mWinDol').textContent = api.money(winShown);
        $('denomL').textContent = d.label;
        $('msl').textContent = slot.round ? String(slot.round.misses) : String(M.FREE_MISSES);
        var play = 'PLAY', sub = '', hot = false;
        if (slot.handpay) play = 'LOCK';
        else if (celebrating) play = 'SKIP';
        else if (slot.round && slot.round.phase === 'deal') play = 'DEAL';
        else if (slot.round && slot.round.phase === 'firing') { play = 'FIRE'; sub = 'HOLD'; }
        else if (slot.round && slot.round.phase === 'buy') {
          play = 'BUY MISSILE';
          sub = api.money(slot.round.priceCents || 0);
          hot = true;
        }
        $('playL').textContent = play;
        $('playS').textContent = sub;
        $('play').classList.toggle('hot', hot);
        $('play').dataset.price = hot ? String(slot.round.priceCents || 0) : '';
        $('play').setAttribute('aria-label', hot ? ('Buy missile ' + sub) : play);
        $('cashL').textContent = (slot.round && slot.round.phase === 'buy') ? 'COLLECT' : 'CASH OUT';
        $('bet').disabled = !idle;
        $('max').disabled = !idle;
        $('denom').disabled = !idle;
        var buyOk = slot.round && slot.round.phase === 'buy' && slot.machine >= slot.round.priceCents;
        $('play').disabled = !!(slot.handpay || (slot.round && slot.round.phase === 'deal') || (slot.round && slot.round.phase === 'buy' && !buyOk) || (!slot.round && !celebrating && slot.machine < bet * slot.denom));
        $('cash').disabled = !!(slot.handpay || celebrating || busy || (slot.round ? slot.round.phase !== 'buy' : slot.machine <= 0));
        $('bill').disabled = !!(slot.handpay || celebrating || busy || (slot.round && slot.round.phase === 'firing'));
        $('help').disabled = !!(slot.handpay || busy);
        $('wallet').disabled = !!(slot.handpay || busy);
        $('toLobby').disabled = !canLeave();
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
          banner.innerHTML = '<strong>BUY MISSILE</strong><em>' + api.money(slot.round.priceCents || 0) + '</em>';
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
            : ['DESTROYER STRIKE', 'PRESS PLAY TO FIRE', 'SINK THE FLEET', '4 FREE MISSES'];
          var i = 0;
          var run = function () {
            if ($('cabinet') && $('cabinet').classList.contains('attract')) setStatus(lines[i++ % lines.length]);
          };
          run();
          attractTick = setInterval(run, 1500);
        }, api.FAST ? 20000 : 8000);
      }

      function gridToDeal(grid) {
        if (!grid || grid.length !== 6) return null;
        var counts = [0, 0, 0, 0];
        for (var r = 0; r < 6; r++) {
          if (!grid[r] || grid[r].length !== 6) return null;
          for (var c = 0; c < 6; c++) {
            var id = grid[r][c];
            if (id === null || id === undefined) continue;
            if (id < 0 || id > 3) return null;
            counts[id]++;
          }
        }
        for (var i = 0; i < 4; i++) if (counts[i] !== M.SIZES[i]) return null;
        return {
          grid: grid,
          ships: M.SIZES.map(function (size) { return { size: size, hits: 0 }; })
        };
      }
      function nextCell() {
        if (rollQueue.length) {
          var pair = rollQueue.shift();
          return { r: pair[0] | 0, c: pair[1] | 0 };
        }
        return { r: (Math.random() * 6) | 0, c: (Math.random() * 6) | 0 };
      }

      function beginRound() {
        if (slot.round || slot.handpay || celebrating || busy) return;
        busy = true;
        var bet = betCredits();
        var betCents = bet * slot.denom;
        if (slot.machine < betCents) {
          busy = false;
          setStatus('INSERT MONEY');
          $('bill').classList.add('pulse');
          setTimeout(function () { if ($('bill')) $('bill').classList.remove('pulse'); }, 700);
          render();
          return;
        }
        slot.machine -= betCents;
        api.addWager(betCents);
        winShown = 0;
        slot.lastWin = 0;
        var dealt = null;
        if (scriptGrid) {
          dealt = gridToDeal(scriptGrid);
          scriptGrid = null;
        }
        if (!dealt) dealt = M.dealFleet();
        slot.round = {
          betCredits: bet,
          betCents: betCents,
          misses: M.FREE_MISSES,
          extrasBought: 0,
          grid: dealt.grid,
          ships: dealt.ships,
          hits: [],
          rolls: [],
          phase: 'deal',
          priceCents: 0,
          buySpent: 0
        };
        remember();
        api.save();
        setStatus('DEALING FLEET');
        render();
        if ($('cabinet')) $('cabinet').classList.remove('attract');
        api.wait(280).then(function () {
          if (!slot.round) { busy = false; return; }
          slot.round.phase = 'firing';
          busy = false;
          api.save();
          setStatus('FIRE  ·  4 FREE MISSES');
          render();
        });
      }

      function animateDice(r, c) {
        diceLock = true;
        var L = $('dieL'), N = $('dieN');
        L.classList.add('rolling'); N.classList.add('rolling');
        var steps = api.FAST || api.REDUCE ? 1 : 7;
        var chain = Promise.resolve();
        for (var i = 0; i < steps; i++) {
          (function (i) {
            chain = chain.then(function () {
              L.textContent = 'ABCDEF'[(Math.random() * 6) | 0];
              N.textContent = String(1 + ((Math.random() * 6) | 0));
              api.sndTick();
              return api.wait(28 + i * 16);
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
        if (kind === 'miss') {
          var ring = document.createElement('i');
          ring.className = 'ring';
          ring.style.left = x + 'px'; ring.style.top = y + 'px';
          fx.appendChild(ring);
          ring.animate([{ transform: 'translate(-50%,-50%) scale(1)', opacity: 1 }, { transform: 'translate(-50%,-50%) scale(3.2)', opacity: 0 }], { duration: 420, fill: 'forwards' });
          setTimeout(function () { ring.remove(); }, 440);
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
        b.className = 'banner ' + (title === 'JACKPOT' ? 'jack' : title === 'MEGA WIN' ? 'mega' : 'big');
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
          return api.wait(360).then(function () {
            celebrating = false;
            setStatus(idleStatus());
            render();
          });
        }
        var title = 'WINNER';
        if (sc.jackpot || sc.mult >= 50) title = 'JACKPOT';
        else if (sc.mult >= 15) title = 'MEGA WIN';
        else if (sc.mult >= 5) title = 'BIG WIN';
        showBanner(title, sc.mult + '×   ' + api.money(pay));
        if (title === 'JACKPOT') { api.sndJack(); shake(true); api.buzz([30, 40, 30, 40, 90]); coinShower(22); }
        else if (sc.mult >= 15) { api.sndBig(); shake(true); api.buzz([20, 30, 40]); coinShower(14); }
        else if (sc.mult >= 5) { api.sndBig(); coinShower(8); }
        $('mWin').parentElement.classList.add('bump');
        return countUp(pay, Math.min(2000, 420 + sc.mult * 28)).then(function () {
          winShown = pay;
          slot.lastWin = pay;
          celebrating = false;
          setStatus(title + '  ' + sc.mult + '×');
          render();
          return api.wait(280);
        }).then(function () {
          if ($('banner') && !slot.round) $('banner').hidden = true;
          render();
        });
      }
      function resolveRound() {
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
          openHandpay();
          return Promise.resolve();
        }
        slot.machine += pay;
        api.noteWin(pay);
        api.log('round', pay, note);
        api.save();
        resolving = false;
        busy = false;
        return celebrate(pay, sc);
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
            return Promise.resolve();
          }
        }
        return resolveRound();
      }
      function fireOnce() {
        if (firingLock || !slot.round || slot.round.phase !== 'firing' || slot.round.misses <= 0) return Promise.resolve();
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
          api.tone(640, 0.12, 'sawtooth', api.muted() ? 0 : 0.03, 180);
          return flyTo(cell).then(function () {
            if (!slot.round) return;
            var round = slot.round;
            var key = r + ',' + c;
            var id = round.grid[r][c];
            var already = round.rolls.indexOf(key) !== -1;
            round.rolls.push(key);
            var kind = 'miss', sunkName = '';
            if (id !== null && id !== undefined && round.hits.indexOf(key) === -1) {
              round.hits.push(key);
              var ship = round.ships[id];
              ship.hits++;
              kind = 'hit';
              if (ship.hits >= ship.size) { kind = 'sink'; sunkName = M.NAMES[id]; }
            } else round.misses--;
            var sc = M.score(hitsOf(round.ships));
            remember();
            api.save();
            render();
            impact(cell, kind);
            var spot = 'ABCDEF'[r] + (c + 1);
            if (kind === 'sink') {
              setStatus(sunkName.toUpperCase() + ' SUNK  ' + sc.mult + '×');
              shake(true); api.sndSink(); api.buzz([18, 36, 24, 60]);
            } else if (kind === 'hit') {
              setStatus('HIT ' + spot + '  ' + sc.mult + '×  ' + round.misses + ' LEFT');
              shake(false); api.sndHit(); api.buzz(14);
            } else {
              setStatus((already ? 'DUD ' : 'SPLASH ') + spot + '  ' + sc.mult + '×  ' + round.misses + ' LEFT');
              api.sndMiss();
            }
            var allSunk = round.ships.every(function (s) { return s.hits >= s.size; });
            if (allSunk) return resolveRound();
            if (slot.round && slot.round.misses <= 0) return offerOrFinish(sc);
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
          if (!(rapid && slot.round && slot.round.phase === 'firing' && slot.round.misses > 0)) {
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
        if (slot.round.extrasBought >= M.MAX_EXTRAS) { resolveRound(); return; }
        var cost = slot.round.priceCents;
        if (!(cost > 0)) { resolveRound(); return; }
        if (slot.machine < cost) { setStatus('NOT ENOUGH CREDITS'); return; }
        slot.machine -= cost;
        slot.round.buySpent += cost;
        api.addWager(cost);
        slot.round.extrasBought += 1;
        slot.round.misses = 1;
        slot.round.phase = 'firing';
        api.log('buy', cost, api.money(cost));
        api.save();
        setStatus('MISSILE LOADED');
        api.sndClick();
        render();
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
          api.toast('Ticket printed');
          return;
        }
        api.unlockSheet();
        api.closeTop();
        api.toast(kind === 'credit' ? 'Paid to credits' : 'Cash to pocket');
      }
      function openHelp() {
        var ladders = api.denoms().map(function (d) {
          return '<li><b>' + d.label + '</b> bets ' + d.bets.map(function (b) { return b.toLocaleString('en-US') + ' cr (' + api.money(b * d.c) + ')'; }).join(', ') + '</li>';
        }).join('');
        api.openSheet('<h2>PAYTABLE</h2><p>One bet deals four ships onto a 6×6 sea: Patrol (2), Destroyer (3), Cruiser (3), Battleship (4). You can see the fleet. FIRE rolls a row A–F and a column 1–6.</p>'
          + '<ul><li>You start with 4 free misses. A hit does not use one, and it does not give you another shot.</li>'
          + '<li>A splash, or any cell you already shot, uses one miss.</li>'
          + '<li>Hold FIRE to rapid-fire.</li>'
          + '<li>After the free misses you may buy up to 4 extra missiles, one at a time. A bought missile that hits lets you shoot again. A bought missile that misses is used up.</li>'
          + '<li>The lit price is what the next missile is worth on this board. Collect if you do not want it.</li>'
          + '<li>Clearing the fleet pays at once.</li></ul>'
          + '<h3>PAYS</h3><p>Best award on each ship, then the fleet bonus. Prize = multiplier × bet. Bought missiles are a separate cost and are not returned.</p><ul>'
          + '<li>Patrol sunk: ' + M.PAY.p2 + '×</li>'
          + '<li>Destroyer or Cruiser: 2 hits ' + M.PAY.d2 + '×, sunk ' + M.PAY.d3 + '×</li>'
          + '<li>Battleship: 2 hits ' + M.PAY.b2 + '×, 3 hits ' + M.PAY.b3 + '×, sunk ' + M.PAY.b4 + '×</li>'
          + '<li>Two ships sunk: +' + M.PAY.f2 + '×. Three: +' + M.PAY.f3 + '×.</li>'
          + '<li>All four sunk: +' + M.PAY.f4 + '× fleet jackpot. With the ship pays that is ' + M.clearMult + '×.</li></ul>'
          + '<h3>MISSILE PRICE</h3><p>The price is the expected extra prize from firing that missile until it misses, divided by 0.925, then rounded to the nearest cent. If a multiple of the denomination lands in the 90–95% band, that amount is used. A quiet board is cheap. Two ships that each need one more hit is expensive. You may decline every offer.</p>'
          + '<h3>CREDITS</h3><ul><li>Denomination sets the dollar value of one credit. BET ONE steps up that denom\'s ladder. MAX BET jumps to the largest stake you can cover.</li>' + ladders
          + '<li>BILL IN moves pocket cash onto this machine. CASH OUT prints a ticket. LOBBY leaves the credits here or prints them onto a ticket.</li>'
          + '<li>Tickets insert back into the machine or redeem to pocket at the cashier.</li>'
          + '<li>A single prize of ' + api.money(api.HAND_PAY) + ' or more is a hand pay. The attendant credits it, prints a ticket, or pays your pocket.</li>'
          + '<li>The ATM adds pocket cash for a ' + api.money(api.ATM_FEE) + ' fee. The marker limit is ' + api.money(api.MARKER_LIMIT) + ' at 4%. The same wallet follows you from game to game.</li>'
          + '<li>This is play money stored on this phone. Nothing here is a real wager.</li></ul>'
          + '<div class="acts"><button type="button" class="btn ghost" data-act="close">Close</button></div>');
      }

      function handleAct(act) {
        if (act === 'bet') {
          if (slot.round || slot.handpay || celebrating) return true;
          slot.betIdx = ((slot.betIdx || 0) + 1) % denom().bets.length;
          api.sndClick(); api.save(); render(); return true;
        }
        if (act === 'max') {
          if (slot.round || slot.handpay || celebrating) return true;
          var d = denom();
          var i = d.bets.length - 1;
          var afford = credits();
          while (i > 0 && d.bets[i] > afford) i--;
          slot.betIdx = i; api.sndClick(); api.save(); render(); return true;
        }
        if (act === 'denom') {
          if (slot.round || slot.handpay || celebrating) return true;
          var list = api.denoms();
          var idx = 0;
          for (var k = 0; k < list.length; k++) if (list[k].c === slot.denom) idx = k;
          slot.denom = list[(idx + 1) % list.length].c;
          slot.betIdx = 0; api.sndClick(); api.save(); render(); return true;
        }
        if (act === 'help') { api.sndClick(); openHelp(); return true; }
        if (act === 'cash') {
          if (slot.round && slot.round.phase === 'buy') { resolveRound(); return true; }
          return false;
        }
        if (act === 'hp-credit') { payHand('credit'); return true; }
        if (act === 'hp-ticket') { payHand('ticket'); return true; }
        if (act === 'hp-cash') { payHand('cash'); return true; }
        return false;
      }

      function bindPlay() {
        var play = $('play');
        play.addEventListener('pointerdown', function (e) {
          if (e.button != null && e.button !== 0) return;
          try { play.setPointerCapture(e.pointerId); } catch (err) {}
          clearTimeout(holdTimer);
          if (slot.round && slot.round.phase === 'firing' && !busy) holdTimer = setTimeout(function () { rapid = true; rapidLoop(); }, 380);
        });
        play.addEventListener('pointerup', function () {
          lastPlayPointer = performance.now();
          var was = rapid;
          clearTimeout(holdTimer);
          rapid = false;
          if (!was) onPlayTap();
        });
        play.addEventListener('pointercancel', function () { clearTimeout(holdTimer); rapid = false; });
        play.addEventListener('click', function () { if (performance.now() - lastPlayPointer > 450) onPlayTap(); });
      }

      function readState() {
        var round = slot.round;
        return {
          screen: 'game',
          phase: round ? round.phase : null,
          misses: round ? round.misses : null,
          extras: round ? round.extrasBought : 0,
          priceCents: round ? (round.priceCents || 0) : 0,
          busy: !!busy || !!firingLock,
          celebrating: !!celebrating,
          hits: round ? round.hits.length : 0,
          machine: slot.machine,
          pocket: api.getS().pocket,
          ticketCents: api.ticketSum(),
          debt: api.getS().debt,
          label: $('playL') ? $('playL').textContent : '',
          priceLabel: $('playS') ? $('playS').textContent : '',
          status: $('status') ? $('status').textContent : '',
          cash: $('cashL') ? $('cashL').textContent : ''
        };
      }

      $('stage').innerHTML = cabinetHtml();
      bindPlay();
      buildBoard();
      window.__VE.forceGrid = function (grid) { scriptGrid = grid; };
      window.__VE.queue = function (rolls) { rollQueue = rollQueue.concat(rolls); };
      window.__VE.read = readState;
      render();
      if (slot.handpay) openHandpay();
      else if (slot.round) setStatus(slot.round.phase === 'buy' ? 'BUY A MISSILE OR COLLECT' : 'FIRE');
      else setStatus(idleStatus());
      if (slot.round && slot.round.phase === 'firing' && slot.round.misses <= 0) {
        offerOrFinish(M.score(hitsOf(slot.round.ships)));
      }

      return {
        handleAct: handleAct,
        canLeave: canLeave,
        render: render,
        read: readState,
        shutdown: function () {
          rapid = false;
          clearTimeout(holdTimer);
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
