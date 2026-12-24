(function () {
  var M = window.CasinoMath;
  var F = window.VEFloor;
  var REDS = { 1:1,3:1,5:1,7:1,9:1,12:1,14:1,16:1,18:1,19:1,21:1,23:1,25:1,27:1,30:1,32:1,34:1,36:1 };
  var POCKETS = [0,32,15,19,4,21,2,25,17,34,6,27,13,36,11,30,8,23,10,5,24,16,33,1,20,14,31,9,22,18,29,7,28,12,35,3,26];

  VE.register({
    id: 'cosmic-crash',
    name: 'Cosmic Crash',
    note: 'Vertical wheel · rocket multiplier',
    available: true,
    order: 24.2,
    fresh: function () { return F.freshBase({ bets: [], history: [], undo: [], lastBets: [] }); },
    normalize: function (st) {
      return F.normalizeBase(st, function (s) {
        s.bets = s.bets || []; s.history = s.history || []; s.undo = s.undo || []; s.lastBets = s.lastBets || [];
      });
    },
    mount: function (api) {
      var slot = api.gs();
      var busy = false;
      var climbTimer = 0;
      var climbStart = 0;
      function canLeave() { return !slot.round && !slot.handpay && !busy; }
      function total() { return (slot.bets || []).reduce(function (a, b) { return a + b.amount; }, 0); }
      function color(n) { return M.rouletteColor(n); }
      function stopClimb() { if (climbTimer) { cancelAnimationFrame(climbTimer); climbTimer = 0; } }

      function layout() {
        var html = '<div class="rlay cosmic-lay">';
        html += '<button type="button" class="z" data-act="cc-straight" data-n="0" style="background:#0a7a32">0</button>';
        for (var n = 1; n <= 36; n++) {
          if ((n - 1) % 3 === 0) html += '<span></span>';
          var badge = slot.round && slot.round.multNumber === n ? ' cosmic-hit' : '';
          html += '<button type="button" class="' + badge.trim() + '" data-act="cc-straight" data-n="' + n + '" style="background:' + (REDS[n] ? '#b01018' : '#1a1a1a') + '">' + n
            + (slot.round && slot.round.multNumber === n ? '<i class="cosmic-badge">' + Number(slot.round.multiplier).toFixed(0) + '×</i>' : '')
            + '</button>';
        }
        html += '</div>';
        html += '<div class="game-acts">'
          + '<button type="button" class="btn" data-act="cc-out" data-id="red">RED</button>'
          + '<button type="button" class="btn" data-act="cc-out" data-id="black">BLACK</button>'
          + '<button type="button" class="btn" data-act="cc-out" data-id="even">EVEN</button>'
          + '<button type="button" class="btn" data-act="cc-out" data-id="odd">ODD</button>'
          + '<button type="button" class="btn" data-act="cc-out" data-id="low">1–18</button>'
          + '<button type="button" class="btn" data-act="cc-out" data-id="high">19–36</button>'
          + '<button type="button" class="btn" data-act="cc-dozen" data-n="1">1st 12</button>'
          + '<button type="button" class="btn" data-act="cc-dozen" data-n="2">2nd 12</button>'
          + '<button type="button" class="btn" data-act="cc-dozen" data-n="3">3rd 12</button>'
          + '<button type="button" class="btn" data-act="cc-col" data-n="1">COL 1</button>'
          + '<button type="button" class="btn" data-act="cc-col" data-n="2">COL 2</button>'
          + '<button type="button" class="btn" data-act="cc-col" data-n="3">COL 3</button>'
          + '</div>';
        html += '<div class="game-acts">'
          + '<button type="button" class="btn' + (slot.mode === 'split' ? ' gold' : '') + '" data-act="cc-mode" data-id="split">SPLIT 17:1</button>'
          + '<button type="button" class="btn' + (slot.mode === 'street' ? ' gold' : '') + '" data-act="cc-mode" data-id="street">STREET 11:1</button>'
          + '<button type="button" class="btn' + (slot.mode === 'corner' ? ' gold' : '') + '" data-act="cc-mode" data-id="corner">CORNER 8:1</button>'
          + '<button type="button" class="btn' + (slot.mode === 'six' ? ' gold' : '') + '" data-act="cc-mode" data-id="six">SIX LINE 5:1</button>'
          + '</div>';
        return html;
      }

      function wheelHtml() {
        var phase = slot.round && slot.round.phase;
        var html = '<div class="cosmic-stage">';
        html += '<div class="plinko" id="ccPlinko">';
        for (var r = 0; r < 5; r++) {
          html += '<div class="plinko-row">';
          var cols = r % 2 ? 6 : 5;
          for (var c = 0; c < cols; c++) html += '<i class="peg"></i>';
          html += '</div>';
        }
        html += '<i class="dropball" id="ccBall" hidden></i></div>';
        html += '<div class="vwheel-scene"><div class="vwheel' + (phase === 'drop' || phase === 'land' ? ' spinning' : '') + '" id="ccWheel" style="background:' + wheelPaint() + '"><b class="vhub">VE</b></div><i class="vpointer"></i></div>';
        html += '<div class="rocket-bay' + (phase === 'rocket' ? ' live' : '') + '" id="ccRocketBay">';
        html += '<div class="rocket-ship" id="ccRocket">▲</div>';
        html += '<div class="mult-read" id="ccMult">' + (slot.round && slot.round.multiplier ? Number(slot.round.multiplier).toFixed(2) + '×' : '1.00×') + '</div>';
        html += '</div></div>';
        return html;
      }
      function wheelPaint() {
        var step = 360 / POCKETS.length;
        return 'conic-gradient(' + POCKETS.map(function (p, i) {
          var col = p === 0 ? '#0a7a32' : (REDS[p] ? '#b01018' : '#1a1a1a');
          return col + ' ' + (i * step) + 'deg ' + ((i + 1) * step) + 'deg';
        }).join(',') + ')';
      }

      function body() {
        var phase = slot.round && slot.round.phase;
        var html = '<div class="floor-status" id="floorStatus"></div>';
        html += '<div class="rules-strip">Lock the rocket before it crashes. The locked multiplier lands on one straight-up number. Crash before lock: straights pay 25:1.</div>';
        var stage = wheelHtml();
        var panel = F.rackHtml(slot.chip) + layout()
          + '<div class="felt-acts">'
          + '<button type="button" class="btn" data-act="cc-repeat">REPEAT</button>'
          + '<button type="button" class="btn" data-act="cc-double">2X</button>'
          + '<button type="button" class="btn" data-act="cc-undo">UNDO</button>'
          + '<button type="button" class="btn" data-act="cc-clear">CLEAR</button>'
          + '</div>';
        if (!slot.round) panel += '<button type="button" class="pushroll" data-act="cc-launch">LAUNCH</button>';
        else if (phase === 'rocket') panel += '<button type="button" class="pushroll lock" data-act="cc-lock">LOCK MULTIPLIER</button>';
        else if (phase === 'drop') panel += '<button type="button" class="pushroll" data-act="cc-drop">DROP BALL</button>';
        panel += '<div class="rules-strip">On the layout ' + api.money(total()) + ' · Straight 35:1 unless the cosmic number hits</div>';
        html += F.splitPlay(stage, panel);
        return html;
      }

      function render() {
        if (!F.$('floorBody')) return;
        F.paintMeters(api, slot, slot.round ? slot.round.wagered : total(), slot.lastWin);
        F.$('floorBody').className = 'floor-body cosmic';
        F.$('floorBody').innerHTML = body();
        var st = F.$('floorStatus');
        var phase = slot.round && slot.round.phase;
        if (st) {
          if (phase === 'rocket') st.textContent = 'LOCK THE MULTIPLIER';
          else if (phase === 'drop') st.textContent = slot.round.crashed ? 'ROCKET CRASHED · DROP BALL' : ('LOCKED ' + Number(slot.round.multiplier).toFixed(2) + '× ON ' + slot.round.multNumber + ' · DROP BALL');
          else st.textContent = slot.machine < 100 ? 'INSERT MONEY' : 'PLACE YOUR BETS';
        }
        if (phase === 'rocket') startClimb();
      }

      function addBet(bet) {
        if (slot.round) return;
        slot.undo = slot.undo || [];
        slot.undo.push(JSON.parse(JSON.stringify(slot.bets)));
        slot.bets.push(bet);
        F.sndChip(api);
        api.save(); render();
      }

      function insideFrom(n) {
        n = +n;
        if (slot.mode === 'split') {
          var nums = [n];
          if (n >= 1 && n <= 36) {
            if (n % 3 !== 0) nums.push(n + 1);
            else if (n + 3 <= 36) nums.push(n + 3);
          } else nums = [0, 1];
          addBet({ type: 'split', nums: nums, amount: slot.chip });
          return;
        }
        if (slot.mode === 'street' && n >= 1) {
          var start = n - ((n - 1) % 3);
          addBet({ type: 'street', nums: [start, start + 1, start + 2], amount: slot.chip });
          return;
        }
        if (slot.mode === 'corner' && n >= 1) {
          var a = n, b = n + 1, c = n + 3, d = n + 4;
          if (n % 3 === 0) { a = n - 1; b = n; c = n + 2; d = n + 3; }
          addBet({ type: 'corner', nums: [a, b, c, d].filter(function (x) { return x >= 1 && x <= 36; }), amount: slot.chip });
          return;
        }
        if (slot.mode === 'six' && n >= 1) {
          var s = n - ((n - 1) % 3);
          addBet({ type: 'six', nums: [s, s + 1, s + 2, s + 3, s + 4, s + 5].filter(function (x) { return x <= 36; }), amount: slot.chip });
          return;
        }
        addBet({ type: 'straight', n: n, amount: slot.chip });
      }

      function currentMult() {
        if (!slot.round || slot.round.phase !== 'rocket') return slot.round && slot.round.multiplier || 1;
        var t = (performance.now() - climbStart) / 1000;
        var m = 1 + t * t * 0.55 + t * 0.85;
        return Math.min(M.COSMIC_MAX, Math.floor(m * 100) / 100);
      }

      function startClimb() {
        stopClimb();
        climbStart = performance.now() - ((slot.round.elapsed || 0) * 1000);
        var tick = function () {
          if (!slot.round || slot.round.phase !== 'rocket') return;
          var m = currentMult();
          slot.round.elapsed = (performance.now() - climbStart) / 1000;
          slot.round.liveMult = m;
          var el = F.$('ccMult');
          if (el) el.textContent = m.toFixed(2) + '×';
          var rocket = F.$('ccRocket');
          if (rocket) rocket.style.transform = 'translateY(' + Math.max(-78, -m * 1.4) + 'px)';
          if (m >= slot.round.crashPoint) { crashRocket(); return; }
          climbTimer = requestAnimationFrame(tick);
        };
        if (api.FAST || api.REDUCE) {
          var crash = slot.round.crashPoint;
          if (crash <= 1.05) crashRocket();
          else lockAt(Math.min(crash - 0.01, 8));
          return;
        }
        climbTimer = requestAnimationFrame(tick);
      }

      function crashRocket() {
        if (!slot.round || slot.round.phase !== 'rocket') return;
        stopClimb();
        slot.round.crashed = true;
        slot.round.multiplier = 0;
        slot.round.multNumber = null;
        slot.round.phase = 'drop';
        api.sndMiss();
        api.save();
        render();
      }

      function lockAt(mult) {
        if (!slot.round || slot.round.phase !== 'rocket') return;
        stopClimb();
        var locked = Math.max(1, Math.min(slot.round.crashPoint - 0.01, Number(mult) || currentMult()));
        if (locked >= slot.round.crashPoint) { crashRocket(); return; }
        slot.round.multiplier = Math.floor(locked * 100) / 100;
        slot.round.multNumber = M.cosmicAssignNumber();
        slot.round.crashed = false;
        slot.round.phase = 'drop';
        api.sndHit();
        api.save();
        render();
      }

      function launch() {
        if (busy || slot.round || slot.handpay) return;
        var wager = total();
        if (wager < 100) { api.toast('Minimum launch is $1.00'); return; }
        var msg = F.takeBet(api, slot, wager);
        if (msg) { api.toast(msg); return; }
        busy = true;
        slot.lastBets = JSON.parse(JSON.stringify(slot.bets));
        slot.round = {
          phase: 'rocket',
          wagered: wager,
          crashPoint: M.cosmicCrashPoint(),
          multiplier: 1,
          liveMult: 1,
          elapsed: 0,
          crashed: false,
          multNumber: null
        };
        api.tone(180, 0.3, 'sawtooth', 0.05, 720);
        api.save();
        render();
      }

      function dropBall() {
        if (!slot.round || slot.round.phase !== 'drop') return;
        slot.round.phase = 'land';
        var pocket = M.cosmicPocket();
        slot.round.pocket = pocket;
        api.save();
        render();
        var ball = F.$('ccBall');
        if (ball) ball.hidden = false;
        F.sndWheel(api);
        api.wait(api.FAST ? 20 : 900).then(function () {
          if (!slot.round) { busy = false; return; }
          finishRound(pocket);
        });
      }

      function finishRound(pocket) {
        var opts = {
          crashed: !!slot.round.crashed,
          multiplier: slot.round.multiplier,
          multNumber: slot.round.multNumber
        };
        var settled = M.settleCosmic(slot.lastBets || slot.bets, pocket, opts);
        slot.history = (slot.history || []).concat([pocket]).slice(-40);
        slot.bets = [];
        var note = 'Cosmic ' + pocket + (opts.crashed ? ' crash 25:1' : (' ' + opts.multiplier + '× on ' + opts.multNumber));
        slot.round = null;
        busy = false;
        var kind = F.settle(api, slot, settled.payout, note);
        render();
        var st = F.$('floorStatus');
        if (st) st.textContent = pocket + ' ' + color(pocket).toUpperCase() + ' · ' + api.money(settled.payout);
        if (kind === 'handpay') F.openHandpay(api, slot, render);
      }

      function prepareCashOut() {
        if (!slot.round) return;
        stopClimb();
        if (slot.round.phase === 'rocket') {
          slot.round.crashed = true;
          slot.round.multiplier = 0;
          slot.round.multNumber = null;
        }
        var pocket = slot.round.pocket != null ? slot.round.pocket : M.cosmicPocket();
        finishRound(pocket);
      }

      F.$('stage').innerHTML = F.chrome('COSMIC CRASH');
      render();
      if (slot.handpay) F.openHandpay(api, slot, render);
      if (slot.round && slot.round.phase === 'rocket') startClimb();
      return {
        handleAct: function (act, el) {
          if (act === 'chip') { slot.chip = +el.dataset.cents; F.sndChip(api); render(); return true; }
          if (act === 'cc-straight') { if (!slot.round) insideFrom(el.dataset.n); return true; }
          if (act === 'cc-mode') { slot.mode = slot.mode === el.dataset.id ? '' : el.dataset.id; render(); return true; }
          if (act === 'cc-out') { if (!slot.round) addBet({ type: el.dataset.id, amount: slot.chip }); return true; }
          if (act === 'cc-dozen') { if (!slot.round) addBet({ type: 'dozen', n: +el.dataset.n, amount: slot.chip }); return true; }
          if (act === 'cc-col') { if (!slot.round) addBet({ type: 'column', n: +el.dataset.n, amount: slot.chip }); return true; }
          if (act === 'cc-clear') { if (!slot.round) { slot.bets = []; slot.undo = []; api.save(); render(); } return true; }
          if (act === 'cc-undo') { if (!slot.round && slot.undo && slot.undo.length) slot.bets = slot.undo.pop(); api.save(); render(); return true; }
          if (act === 'cc-double') { if (!slot.round) { slot.bets = (slot.bets || []).map(function (b) { return Object.assign({}, b, { amount: b.amount * 2 }); }); api.save(); render(); } return true; }
          if (act === 'cc-repeat') { if (!slot.round) { slot.bets = JSON.parse(JSON.stringify(slot.lastBets || [])); api.save(); render(); } return true; }
          if (act === 'cc-launch') { launch(); return true; }
          if (act === 'cc-lock') { lockAt(currentMult()); return true; }
          if (act === 'cc-drop') { dropBall(); return true; }
          if (act === 'help') {
            api.openSheet('<h2>COSMIC CRASH</h2><p>Interblock-style vertical-wheel roulette with a rocket multiplier. Place standard roulette bets, then Launch. The rocket climbs from 1.00×. Tap LOCK MULTIPLIER before it crashes. That multiplier is assigned to one straight-up number. DROP BALL sends the ball through the pegs into the vertical wheel. A hit on the cosmic number pays the locked multiplier on straight-up bets. Other bets pay standard odds. If the rocket crashes first, straights pay 25:1.</p>' + F.helpFoot(api));
            return true;
          }
          if (act === 'hp-credit') { F.payHand(api, slot, 'credit', render); return true; }
          if (act === 'hp-ticket') { F.payHand(api, slot, 'ticket', render); return true; }
          if (act === 'hp-cash') { F.payHand(api, slot, 'cash', render); return true; }
          if (act === 'cash') { prepareCashOut(); return false; }
          return false;
        },
        canLeave: canLeave,
        prepareCashOut: prepareCashOut,
        render: render,
        shutdown: function () { stopClimb(); var s = F.$('stage'); if (s) s.innerHTML = ''; }
      };
    }
  });
})();
