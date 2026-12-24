(function () {
  var M = window.CasinoMath;
  var F = window.VEFloor;
  var UI = window.VERouletteUI;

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

      function fmtMult(m) {
        m = Math.floor(Number(m) || 0);
        return m.toLocaleString('en-US') + '×';
      }
      function liveLabel() {
        if (!slot.round) return '40×';
        if (slot.round.phase === 'rocket') return fmtMult(slot.round.liveMult || slot.round.startMult || 40);
        if (slot.round.crashed) return 'CRASH';
        if (slot.round.multiplier) return fmtMult(slot.round.multiplier);
        return fmtMult(slot.round.startMult || 40);
      }
      function calloutHtml() {
        if (!slot.round) return '';
        if (slot.round.phase === 'rocket') return '<div class="cosmic-call" id="ccCall">ROCKET CLIMBING · LOCK BEFORE IT CRASHES</div>';
        if (slot.round.crashed) return '<div class="cosmic-call crash" id="ccCall">CRASHED! Bonus lost · straight-ups stay 35:1</div>';
        if (slot.round.multNumber != null) {
          return '<div class="cosmic-call lock" id="ccCall">LOCKED ' + fmtMult(slot.round.multiplier) + ' ON #' + slot.round.multNumber + '!</div>';
        }
        return '';
      }

      function wheelHtml() {
        var phase = slot.round && slot.round.phase;
        var html = '<div class="cosmic-stage">';
        html += '<div class="cosmic-mult-xl" id="ccMultBig">' + liveLabel() + '</div>';
        html += calloutHtml();
        html += '<div class="cosmic-hero">';
        html += '<div>';
        html += UI.verticalWheel({
          id: 'ccWheel',
          pockets: UI.EURO,
          spinning: phase === 'drop' || phase === 'land',
          win: slot.lastPocket != null && !slot.round ? slot.lastPocket : (slot.round && slot.round.pocket != null ? slot.round.pocket : ''),
          hub: '',
          pegs: true,
          rocket: true,
          plinkoId: 'ccPlinko',
          ballId: 'ccBall'
        });
        html += '</div>';
        html += '<div class="rocket-bay' + (phase === 'rocket' ? ' live' : '') + (slot.round && slot.round.crashed ? ' crash' : '') + '" id="ccRocketBay">';
        html += '<i class="starfield" aria-hidden="true"></i>';
        html += '<svg class="traj" viewBox="0 0 92 168" aria-hidden="true"><path d="M46 154 C 28 118, 64 86, 46 48 S 30 18, 46 8"/></svg>';
        html += '<div class="rocket-ship" id="ccRocket"><i class="rocket-body"></i></div>';
        html += '<i class="rocket-flame" id="ccFlame"></i>';
        html += '<div class="mult-read" id="ccMult">' + liveLabel() + '</div>';
        html += '</div></div></div>';
        return html;
      }

      function body() {
        var html = '<div class="floor-status" id="floorStatus"></div>';
        html += '<div class="rules-strip">Rocket starts at 40×–50× and climbs. Lock before it crashes. The locked multiplier replaces 35:1 on one straight-up. Crash before lock: the bonus is lost and straights stay 35:1.</div>';
        var stage = wheelHtml();
        var panel = UI.feltHtml({
          bets: slot.round ? (slot.lastBets || slot.bets) : slot.bets,
          european: true,
          prefix: 'cc',
          multNumber: slot.round && slot.round.multNumber,
          multiplier: slot.round && slot.round.multiplier
        }) + '<div class="rules-strip">On the layout ' + api.money(total()) + ' · Straight 35:1 unless the cosmic number hits · Splits and outside bets stay standard</div>';
        html += F.splitPlay(stage, panel);
        return html;
      }

      function actions() {
        var phase = slot.round && slot.round.phase;
        var html = F.rackHtml(slot.chip)
          + '<div class="felt-acts">'
          + '<button type="button" class="btn" data-act="cc-undo">UNDO</button>'
          + '<button type="button" class="btn" data-act="cc-clear">CLEAR</button>'
          + '<button type="button" class="btn" data-act="cc-repeat">REPEAT</button>'
          + '<button type="button" class="btn" data-act="cc-double">2X</button>'
          + '<button type="button" class="btn" data-act="cc-max">MAX BET</button>'
          + '</div>';
        if (!slot.round) html += '<button type="button" class="pushroll" data-act="cc-launch">LAUNCH ROCKET</button>';
        else if (phase === 'rocket') html += '<button type="button" class="pushroll lock" data-act="cc-lock" id="ccLockBtn">LOCK ' + fmtMult(slot.round.liveMult || slot.round.startMult || 40) + '</button>';
        else if (phase === 'drop') html += '<button type="button" class="pushroll" data-act="cc-drop">DROP BALL</button>';
        return html;
      }

      function render() {
        if (!F.$('floorBody')) return;
        F.paintMeters(api, slot, slot.round ? slot.round.wagered : total(), slot.lastWin);
        F.$('floorBody').className = 'floor-body cosmic neon-roulette';
        var cab = F.$('cabinet');
        if (cab) cab.classList.add('neon-cab');
        F.$('floorBody').innerHTML = body();
        F.setActions(actions());
        UI.paintChips(F.$('floorBody'), slot.round ? (slot.lastBets || slot.bets) : slot.bets);
        bindTable();
        var st = F.$('floorStatus');
        var phase = slot.round && slot.round.phase;
        if (st) {
          if (phase === 'rocket') st.textContent = 'LOCK THE MULTIPLIER';
          else if (phase === 'drop') st.textContent = slot.round.crashed ? 'ROCKET CRASHED · DROP BALL' : ('LOCKED ' + fmtMult(slot.round.multiplier) + ' ON ' + slot.round.multNumber + ' · DROP BALL');
          else st.textContent = slot.machine < 100 ? 'INSERT MONEY' : 'PLACE YOUR BETS';
        }
        if (phase === 'rocket') startClimb();
      }

      function addBet(bet) {
        if (slot.round) return;
        var spot = UI.amountForKey(slot.bets, UI.betKey(bet));
        var add = F.clampAdd(bet.amount, slot.machine - total(), F.SPOT_MAX, spot, F.TABLE_MAX, total());
        if (!add) return;
        bet = Object.assign({}, bet, { amount: add });
        slot.undo = slot.undo || [];
        slot.undo.push(JSON.parse(JSON.stringify(slot.bets)));
        slot.bets.push(bet);
        F.sndChip(api);
        api.save(); render();
      }
      function clampLayout(list) {
        var next = [];
        var table = 0;
        (list || []).forEach(function (b) {
          var spot = UI.amountForKey(next, UI.betKey(b));
          var add = F.clampAdd(b.amount, slot.machine - table, F.SPOT_MAX, spot, F.TABLE_MAX, table);
          if (!add) return;
          next.push(Object.assign({}, b, { amount: add }));
          table += add;
        });
        return next;
      }
      function doubleLayout() {
        var next = [];
        var table = total();
        (slot.bets || []).forEach(function (b) {
          var spot = UI.amountForKey(slot.bets, UI.betKey(b));
          var add = F.clampAdd(b.amount, slot.machine - table, F.SPOT_MAX, spot, F.TABLE_MAX, table);
          next.push(Object.assign({}, b, { amount: b.amount + add }));
          table += add;
        });
        return next;
      }
      function placeFelt(bet, cents) {
        if (slot.round || !bet) return;
        addBet(Object.assign({}, bet, { amount: cents || slot.chip }));
      }
      function removeFelt(key) {
        if (slot.round || !key) return;
        slot.undo = slot.undo || [];
        slot.undo.push(JSON.parse(JSON.stringify(slot.bets)));
        slot.bets = UI.removeKey(slot.bets, key);
        F.sndChip(api); api.save(); render();
      }
      function moveFelt(key, bet) {
        if (slot.round || !key || !bet) return;
        var amt = UI.amountForKey(slot.bets, key);
        if (!amt) return;
        slot.undo = slot.undo || [];
        slot.undo.push(JSON.parse(JSON.stringify(slot.bets)));
        slot.bets = UI.removeKey(slot.bets, key);
        slot.bets.push(Object.assign({}, bet, { amount: amt }));
        F.sndChip(api); api.save(); render();
      }
      function bindTable() {
        F.bindChips({
          kind: 'roulette',
          canBet: function () { return !slot.round && !slot.handpay; },
          chip: function () { return slot.chip; },
          place: placeFelt,
          move: moveFelt,
          remove: removeFelt
        });
      }

      function climbSeconds() {
        var t = (performance.now() - climbStart) / 1000;
        return api.FAST ? t * 4.5 : t;
      }
      function currentMult() {
        if (!slot.round || slot.round.phase !== 'rocket') return slot.round && slot.round.multiplier || (slot.round && slot.round.startMult) || 40;
        var t = climbSeconds();
        var start = slot.round.startMult || 40;
        var m = start + t * 12 + t * t * 4.5;
        return Math.min(M.COSMIC_MAX, Math.floor(m));
      }
      function paintClimb(m) {
        var label = fmtMult(m);
        var el = F.$('ccMult');
        var big = F.$('ccMultBig');
        var lock = F.$('ccLockBtn');
        if (el) el.textContent = label;
        if (big) big.textContent = label;
        if (lock) lock.textContent = 'LOCK ' + label;
        var rocket = F.$('ccRocket');
        var bay = F.$('ccRocketBay');
        if (rocket && bay) {
          var travel = Math.max(24, bay.clientHeight - 58);
          var start = (slot.round && slot.round.startMult) || 40;
          var pct = Math.min(1, Math.log(Math.max(start, m) / start) / Math.log(M.COSMIC_MAX / start));
          rocket.style.transform = 'translateY(' + (-travel * pct) + 'px)';
          var flame = F.$('ccFlame');
          if (flame) flame.style.transform = 'translateY(' + (-travel * pct) + 'px)';
          bay.style.setProperty('--climb', String(pct));
        }
      }

      function startClimb() {
        stopClimb();
        if (!slot.round || slot.round.phase !== 'rocket') return;
        climbStart = performance.now() - ((slot.round.elapsed || 0) * 1000) / (api.FAST ? 4.5 : 1);
        var lastTone = 0;
        var tick = function () {
          if (!slot.round || slot.round.phase !== 'rocket') return;
          var m = currentMult();
          slot.round.elapsed = climbSeconds();
          slot.round.liveMult = m;
          paintClimb(m);
          if (m - lastTone >= 4) {
            lastTone = m;
            api.tone(220 + Math.min(680, m * 0.6), 0.05, 'sawtooth', 0.035, 420 + m);
          }
          if (m >= slot.round.crashPoint) { crashRocket(); return; }
          climbTimer = requestAnimationFrame(tick);
        };
        climbTimer = requestAnimationFrame(tick);
      }

      function crashRocket() {
        if (!slot.round || slot.round.phase !== 'rocket') return;
        stopClimb();
        slot.round.crashed = true;
        slot.round.multiplier = 0;
        slot.round.liveMult = slot.round.liveMult || currentMult();
        slot.round.multNumber = null;
        slot.round.phase = 'drop';
        api.sndMiss();
        api.tone(90, 0.28, 'sawtooth', 0.07, 40);
        api.save();
        render();
      }

      function lockAt(mult) {
        if (!slot.round || slot.round.phase !== 'rocket') return;
        stopClimb();
        var locked = Math.max(slot.round.startMult || 40, Math.min(slot.round.crashPoint - 1, Math.floor(Number(mult) || currentMult())));
        if (locked >= slot.round.crashPoint) { crashRocket(); return; }
        slot.round.multiplier = locked;
        slot.round.liveMult = slot.round.multiplier;
        slot.round.multNumber = M.cosmicAssignNumber();
        slot.round.crashed = false;
        slot.round.phase = 'drop';
        api.sndHit();
        api.sndBig();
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
        var startMult = M.cosmicStartMult();
        slot.round = {
          phase: 'rocket',
          wagered: wager,
          crashPoint: M.cosmicCrashPoint(),
          startMult: startMult,
          multiplier: startMult,
          liveMult: startMult,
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
        api.wait(F.pace(api, 'drop')).then(function () {
          if (!slot.round) { busy = false; return; }
          finishRound(pocket);
        });
      }

      function cosmicNote(pocket, opts, bets) {
        var col = color(pocket).toUpperCase();
        var bits = ['Winning pocket ' + pocket + ' ' + col];
        if (opts.crashed) {
          bits.push('Rocket crashed before lock · bonus lost · straight-ups pay 35:1');
        } else if (opts.multNumber != null) {
          var hit = pocketNumEq(opts.multNumber, pocket);
          bits.push('Cosmic number ' + opts.multNumber + ' locked at ' + Math.floor(Number(opts.multiplier) || 0) + '× · ' + (hit ? 'HIT' : 'MISSED'));
          if (hit) bits.push('Straight-up ' + pocket + ' pays ' + Math.floor(Number(opts.multiplier) || 0) + ':1 plus the stake');
          else bits.push('Straight-ups pay standard 35:1 · splits and outside bets stay standard');
        }
        var straight = (bets || []).filter(function (b) { return b.type === 'straight' && pocketNumEq(b.n, pocket); })[0];
        if (straight) bits.push('Straight ' + pocket + ' stake ' + api.money(straight.amount));
        return bits.join(' · ');
      }
      function pocketNumEq(a, b) {
        var na = a === '00' ? 37 : +a;
        var nb = b === '00' ? 37 : +b;
        return na === nb;
      }

      function finishRound(pocket) {
        var opts = {
          crashed: !!slot.round.crashed,
          multiplier: slot.round.multiplier,
          multNumber: slot.round.multNumber
        };
        var bets = slot.lastBets || slot.bets;
        var settled = M.settleCosmic(bets, pocket, opts);
        var wagered = slot.round.wagered || 0;
        slot.history = (slot.history || []).concat([pocket]).slice(-40);
        slot.lastPocket = pocket;
        slot.bets = [];
        var note = cosmicNote(pocket, opts, bets);
        slot.round = null;
        busy = false;
        var col = color(pocket).toUpperCase();
        var net = settled.payout - wagered;
        var title = settled.payout > wagered
          ? '#' + pocket + ' ' + col + ' — PAID ' + api.money(settled.payout)
          : (settled.payout > 0
            ? '#' + pocket + ' ' + col + ' — PAID ' + api.money(settled.payout)
            : '#' + pocket + ' ' + col + ' — HOUSE WINS');
        if (settled.payout > wagered) title += ' · NET +' + api.money(net);
        F.finishRound(api, slot, {
          payout: settled.payout,
          wagered: wagered,
          title: title,
          detail: note,
          note: note
        }, render);
        var st = F.$('floorStatus');
        if (st) st.textContent = pocket + ' ' + col + ' · paid ' + api.money(settled.payout);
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
          if (act === 'cc-straight') { if (!slot.round) addBet({ type: 'straight', n: +el.dataset.n, amount: slot.chip }); return true; }
          if (act === 'cc-out') { if (!slot.round) addBet({ type: el.dataset.id, amount: slot.chip }); return true; }
          if (act === 'cc-dozen') { if (!slot.round) addBet({ type: 'dozen', n: +el.dataset.n, amount: slot.chip }); return true; }
          if (act === 'cc-col') { if (!slot.round) addBet({ type: 'column', n: +el.dataset.n, amount: slot.chip }); return true; }
          if (act === 'cc-clear') { if (!slot.round) { slot.bets = []; slot.undo = []; api.save(); render(); } return true; }
          if (act === 'cc-undo') { if (!slot.round && slot.undo && slot.undo.length) slot.bets = slot.undo.pop(); api.save(); render(); return true; }
          if (act === 'cc-double') { if (!slot.round) { slot.bets = doubleLayout(); api.save(); render(); } return true; }
          if (act === 'cc-max') {
            if (!slot.round) {
              if (!(slot.bets && slot.bets.length)) addBet({ type: 'red', amount: Math.min(F.SPOT_MAX, slot.machine) });
              else {
                var next = [];
                var table = 0;
                slot.bets.forEach(function (b) {
                  var room = Math.min(F.SPOT_MAX, Math.max(0, slot.machine - table), Math.max(0, F.TABLE_MAX - table));
                  var amt = Math.max(b.amount, room);
                  amt = F.clampAdd(amt, slot.machine - table, F.SPOT_MAX, 0, F.TABLE_MAX, table);
                  if (amt) { next.push(Object.assign({}, b, { amount: amt })); table += amt; }
                });
                slot.bets = next;
                api.save(); render();
              }
            }
            return true;
          }
          if (act === 'cc-repeat') { if (!slot.round) { slot.bets = clampLayout(slot.lastBets || []); api.save(); render(); } return true; }
          if (act === 'cc-launch') { launch(); return true; }
          if (act === 'cc-lock') { lockAt(currentMult()); return true; }
          if (act === 'cc-drop') { dropBall(); return true; }
          if (act === 'help') {
            api.openSheet('<h2>COSMIC CRASH</h2><p>Interblock-style vertical-wheel roulette with a rocket multiplier. The rocket starts at a random 40×–50× and climbs through 60×, 100×, 200×, 500×, and on rare hot launches past 1,000×. Lock before it crashes. The locked whole-number multiplier replaces the 35:1 straight-up on one chosen number: a $1 straight-up on a locked 100× pays 100:1 plus the stake. Splits, streets, corners, six-lines, and outside bets stay on standard roulette odds. If the rocket crashes before you lock, the bonus multiplier is lost and every straight-up stays at the standard 35:1.</p>' + F.helpFoot(api));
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
        shutdown: function () { stopClimb(); if (window.VEChipDnd) VEChipDnd.clear(); var cab = F.$('cabinet'); if (cab) cab.classList.remove('neon-cab'); var s = F.$('stage'); if (s) s.innerHTML = ''; }
      };
    }
  });
})();
