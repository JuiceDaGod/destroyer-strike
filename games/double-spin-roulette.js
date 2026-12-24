(function () {
  var M = window.CasinoMath;
  var F = window.VEFloor;
  var UI = window.VERouletteUI;

  VE.register({
    id: 'double-spin-roulette',
    name: 'Double Spin Roulette',
    note: 'Vertical wheel · bonus double spin',
    available: true,
    order: 24.4,
    fresh: function () { return F.freshBase({ bets: [], history: [], undo: [], lastBets: [] }); },
    normalize: function (st) {
      return F.normalizeBase(st, function (s) {
        s.bets = s.bets || []; s.history = s.history || []; s.undo = s.undo || []; s.lastBets = s.lastBets || [];
      });
    },
    mount: function (api) {
      var slot = api.gs();
      var busy = false;
      function canLeave() { return !slot.round && !slot.handpay && !busy; }
      function total() { return (slot.bets || []).reduce(function (a, b) { return a + b.amount; }, 0); }
      function color(n) { return M.doubleSpinColor(n); }

      function stageHtml() {
        var phase = slot.round && slot.round.phase;
        var html = '<div class="cosmic-stage">';
        html += '<div class="plinko" id="dsPlinko">';
        for (var r = 0; r < 5; r++) {
          html += '<div class="plinko-row">';
          var cols = r % 2 ? 6 : 5;
          for (var c = 0; c < cols; c++) html += '<i class="peg"></i>';
          html += '</div>';
        }
        html += '<i class="dropball" id="dsBall" hidden></i></div>';
        if (phase === 'bonus' || phase === 'bonus-land') {
          html += UI.verticalWheel({
            dual: true,
            pockets: UI.DOUBLE,
            spinning: true,
            win: slot.round && slot.round.inner != null ? (slot.round.inner + ' / ' + slot.round.outer) : 'BONUS'
          });
        } else {
          html += UI.verticalWheel({
            id: 'dsWheel',
            pockets: UI.DOUBLE,
            spinning: phase === 'drop' || phase === 'land',
            win: slot.lastPocket != null && !slot.round ? slot.lastPocket : '',
            hub: 'VE'
          });
        }
        html += '</div>';
        return html;
      }

      function body() {
        var html = '<div class="floor-status" id="floorStatus"></div>';
        html += '<div class="rules-strip">American wheel plus a wide yellow BONUS pocket. BONUS pays 11:1 and awards a free double spin on two rings.</div>';
        var panel = UI.feltHtml({
          bets: slot.round ? (slot.lastBets || slot.bets) : slot.bets,
          european: false,
          bonus: true,
          prefix: 'ds'
        }) + '<div class="rules-strip">On the layout ' + api.money(total()) + ' · Bonus pocket is 50% wider · Double hit pays double</div>';
        html += F.splitPlay(stageHtml(), panel);
        return html;
      }

      function actions() {
        var html = F.rackHtml(slot.chip)
          + '<div class="felt-acts">'
          + '<button type="button" class="btn" data-act="ds-undo">UNDO</button>'
          + '<button type="button" class="btn" data-act="ds-clear">CLEAR</button>'
          + '<button type="button" class="btn" data-act="ds-repeat">REPEAT</button>'
          + '<button type="button" class="btn" data-act="ds-double">2X</button>'
          + '</div>';
        if (!slot.round) html += '<button type="button" class="pushroll" data-act="ds-drop">DROP BALL</button>';
        else if (slot.round.phase === 'bonus') html += '<button type="button" class="pushroll" data-act="ds-bonus-drop">DOUBLE SPIN</button>';
        return html;
      }

      function render() {
        if (!F.$('floorBody')) return;
        F.paintMeters(api, slot, slot.round ? slot.round.wagered : total(), slot.lastWin);
        F.$('floorBody').className = 'floor-body gilded';
        F.$('floorBody').innerHTML = body();
        F.setActions(actions());
        UI.paintChips(F.$('floorBody'), slot.round ? (slot.lastBets || slot.bets) : slot.bets);
        bindTable();
        var st = F.$('floorStatus');
        var phase = slot.round && slot.round.phase;
        if (st) {
          if (phase === 'bonus') st.textContent = 'BONUS · FREE DOUBLE SPIN';
          else if (phase === 'drop' || phase === 'land') st.textContent = 'BALL DROPPING';
          else st.textContent = slot.machine < 100 ? 'INSERT MONEY' : 'PLACE YOUR BETS';
        }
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

      function dropBall() {
        if (busy || slot.round || slot.handpay) return;
        var wager = total();
        if (wager < 100) { api.toast('Minimum spin is $1.00'); return; }
        var msg = F.takeBet(api, slot, wager);
        if (msg) { api.toast(msg); return; }
        busy = true;
        slot.lastBets = JSON.parse(JSON.stringify(slot.bets));
        var pocket = M.doubleSpinPocket();
        slot.round = { phase: 'land', pocket: pocket, wagered: wager, bonusPay: 0 };
        api.save(); render();
        var ball = F.$('dsBall');
        if (ball) ball.hidden = false;
        F.sndWheel(api);
        api.wait(F.pace(api, 'drop')).then(function () {
          if (!slot.round) { busy = false; return; }
          afterFirst(pocket);
        });
      }

      function afterFirst(pocket) {
        slot.history = (slot.history || []).concat([pocket]).slice(-40);
        if (pocket === 'BONUS') {
          var bonusPay = 0;
          (slot.lastBets || []).forEach(function (b) { bonusPay += M.doubleSpinPays(b, 'BONUS'); });
          slot.round.phase = 'bonus';
          slot.round.bonusPay = bonusPay;
          api.sndBig();
          api.save();
          render();
          var st = F.$('floorStatus');
          if (st) st.textContent = 'BONUS · ' + api.money(bonusPay) + ' · FREE DOUBLE SPIN';
          if (api.FAST) bonusDrop();
          return;
        }
        finishRound(M.settleDoubleSpin(slot.lastBets || slot.bets, pocket).payout, 'Double Spin ' + pocket);
      }

      function bonusDrop() {
        if (!slot.round || slot.round.phase !== 'bonus') return;
        slot.round.phase = 'bonus-land';
        var inner = M.doubleSpinPocket();
        var outer = M.doubleSpinPocket();
        slot.round.inner = inner;
        slot.round.outer = outer;
        api.save(); render();
        F.sndWheel(api);
        api.wait(F.pace(api, 'wheel')).then(function () {
          if (!slot.round) { busy = false; return; }
          var rest = (slot.lastBets || []).filter(function (b) { return b.type !== 'bonus'; });
          var ring = M.settleDoubleSpinBonus(rest, inner, outer);
          var pay = (slot.round.bonusPay || 0) + ring.payout;
          slot.history = (slot.history || []).concat([inner, outer]).slice(-40);
          finishRound(pay, 'Double Spin bonus ' + inner + '/' + outer);
        });
      }

      function finishRound(payout, note) {
        var wagered = slot.round ? slot.round.wagered : 0;
        slot.lastPocket = (slot.round && (slot.round.pocket || slot.round.inner)) || slot.lastPocket;
        slot.bets = [];
        slot.round = null;
        busy = false;
        var title = payout > wagered ? 'PAID ' + api.money(payout) : (payout > 0 ? note + ' — ' + api.money(payout) : note + ' — HOUSE WINS');
        F.finishRound(api, slot, {
          payout: payout,
          wagered: wagered,
          title: title,
          detail: note,
          note: note
        }, render);
        var st = F.$('floorStatus');
        if (st) st.textContent = note + ' · ' + api.money(payout);
      }

      function prepareCashOut() {
        if (!slot.round) return;
        if (slot.round.phase === 'bonus' || slot.round.phase === 'bonus-land') {
          var inner = slot.round.inner != null ? slot.round.inner : M.doubleSpinPocket();
          var outer = slot.round.outer != null ? slot.round.outer : M.doubleSpinPocket();
          var rest = (slot.lastBets || []).filter(function (b) { return b.type !== 'bonus'; });
          var ring = M.settleDoubleSpinBonus(rest, inner, outer);
          finishRound((slot.round.bonusPay || 0) + ring.payout, 'Double Spin cash-out bonus');
          return;
        }
        var pocket = slot.round.pocket;
        if (pocket === 'BONUS') {
          var bonusPay = slot.round.bonusPay || 0;
          var inner2 = M.doubleSpinPocket();
          var outer2 = M.doubleSpinPocket();
          var rest2 = (slot.lastBets || []).filter(function (b) { return b.type !== 'bonus'; });
          finishRound(bonusPay + M.settleDoubleSpinBonus(rest2, inner2, outer2).payout, 'Double Spin cash-out');
          return;
        }
        finishRound(M.settleDoubleSpin(slot.lastBets || slot.bets, pocket).payout, 'Double Spin ' + pocket);
      }

      F.$('stage').innerHTML = F.chrome('DOUBLE SPIN');
      render();
      if (slot.handpay) F.openHandpay(api, slot, render);
      return {
        handleAct: function (act, el) {
          if (act === 'chip') { slot.chip = +el.dataset.cents; F.sndChip(api); render(); return true; }
          if (act === 'ds-straight') { if (!slot.round) addBet({ type: 'straight', n: el.dataset.n === '00' ? '00' : +el.dataset.n, amount: slot.chip }); return true; }
          if (act === 'ds-bonus') { if (!slot.round) addBet({ type: 'bonus', amount: slot.chip }); return true; }
          if (act === 'ds-out') { if (!slot.round) addBet({ type: el.dataset.id, amount: slot.chip }); return true; }
          if (act === 'ds-dozen') { if (!slot.round) addBet({ type: 'dozen', n: +el.dataset.n, amount: slot.chip }); return true; }
          if (act === 'ds-col') { if (!slot.round) addBet({ type: 'column', n: +el.dataset.n, amount: slot.chip }); return true; }
          if (act === 'ds-clear') { if (!slot.round) { slot.bets = []; slot.undo = []; api.save(); render(); } return true; }
          if (act === 'ds-undo') { if (!slot.round && slot.undo && slot.undo.length) slot.bets = slot.undo.pop(); api.save(); render(); return true; }
          if (act === 'ds-double') { if (!slot.round) { slot.bets = doubleLayout(); api.save(); render(); } return true; }
          if (act === 'ds-repeat') { if (!slot.round) { slot.bets = clampLayout(slot.lastBets || []); api.save(); render(); } return true; }
          if (act === 'ds-drop') { dropBall(); return true; }
          if (act === 'ds-bonus-drop') { bonusDrop(); return true; }
          if (act === 'help') {
            api.openSheet('<h2>DOUBLE SPIN ROULETTE</h2><p>Vertical gravity wheel with 0, 00, 1–36, and a yellow BONUS pocket that is 50% wider. Tap or drag chips onto every inside and outside bet, including splits, streets, corners, six-lines, and the top line. BONUS pays the Bonus bet 11:1 and keeps every live bet standing for a free double spin. One ring pays standard odds, both rings pay double.</p>' + F.helpFoot(api));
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
        shutdown: function () { if (window.VEChipDnd) VEChipDnd.clear(); var s = F.$('stage'); if (s) s.innerHTML = ''; }
      };
    }
  });
})();
