(function () {
  var M = window.CasinoMath;
  var F = window.VEFloor;
  var UI = window.VERouletteUI;

  VE.register({
    id: 'roulette',
    name: 'Roulette',
    note: 'American wheel · European toggle',
    available: true,
    order: 24,
    fresh: function () { return F.freshBase({ bets: [], history: [], european: false, undo: [] }); },
    normalize: function (st) { return F.normalizeBase(st, function (s) { s.bets = s.bets || []; s.history = s.history || []; s.undo = s.undo || []; }); },
    mount: function (api) {
      var slot = api.gs();
      var busy = false;
      function canLeave() { return !slot.round && !slot.handpay && !busy; }
      function total() { return (slot.bets || []).reduce(function (a, b) { return a + b.amount; }, 0); }
      function color(n) { return M.rouletteColor(n === '00' ? 37 : n); }
      function pockets() { return slot.european ? UI.EURO : UI.AMERICAN; }

      function hotcold() {
        var h = slot.history || [];
        var counts = {};
        h.forEach(function (p) { counts[p] = (counts[p] || 0) + 1; });
        var keys = Object.keys(counts).sort(function (a, b) { return counts[b] - counts[a]; });
        var hot = keys.slice(0, 4).join(' ') || '—';
        var cold = keys.slice(-4).reverse().join(' ') || '—';
        return '<div class="hotcold">' + h.slice(-12).map(function (p) {
          return '<i class="rnum ' + color(p) + '">' + p + '</i>';
        }).join('') + '</div><div class="rules-strip">HOT ' + hot + ' · COLD ' + cold + '</div>';
      }

      function body() {
        var html = '<div class="floor-status" id="floorStatus"></div>';
        var win = slot.lastPocket != null && !slot.round ? slot.lastPocket : '';
        var stage = UI.flatWheel({ id: 'rwheel', pockets: pockets(), spinning: !!slot.round, win: win })
          + '<div class="hand-lab">' + (slot.european ? 'EUROPEAN SINGLE ZERO' : 'AMERICAN DOUBLE ZERO') + '</div>'
          + hotcold();
        var panel = UI.feltHtml({
          bets: slot.round ? (slot.lastBets || slot.bets) : slot.bets,
          european: slot.european,
          prefix: 'r'
        }) + '<div class="rules-strip">On the layout ' + api.money(total()) + ' · Straight 35:1 · Split 17:1 · Street 11:1 · Corner 8:1 · Six 5:1 · Trio 11:1 · Top Line 6:1</div>';
        html += F.splitPlay(stage, panel);
        return html;
      }

      function actions() {
        return F.rackHtml(slot.chip)
          + '<div class="felt-acts">'
          + '<button type="button" class="btn" data-act="r-undo">UNDO</button>'
          + '<button type="button" class="btn" data-act="r-clear">CLEAR</button>'
          + '<button type="button" class="btn" data-act="r-repeat">REPEAT</button>'
          + '<button type="button" class="btn" data-act="r-double">2X</button>'
          + '</div>'
          + '<button type="button" class="pushroll" data-act="r-spin">SPIN</button>'
          + '<button type="button" class="btn" data-act="r-euro">' + (slot.european ? 'AMERICAN' : 'EUROPEAN') + '</button>';
      }

      function render() {
        if (!F.$('floorBody')) return;
        F.paintMeters(api, slot, total(), slot.lastWin);
        F.$('floorBody').className = 'floor-body neon-roulette';
        var cab = F.$('cabinet');
        if (cab) cab.classList.add('neon-cab');
        F.$('floorBody').innerHTML = body();
        F.setActions(actions());
        UI.paintChips(F.$('floorBody'), slot.round ? (slot.lastBets || slot.bets) : slot.bets);
        bindTable();
        var st = F.$('floorStatus');
        if (st) st.textContent = slot.round ? 'NO MORE BETS' : (slot.machine < 100 ? 'INSERT MONEY' : 'PLACE YOUR BETS');
      }

      function addBet(bet) {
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

      function prepareCashOut() {
        if (!slot.round) return;
        var pocket = slot.round.pocket;
        var settled = M.settleRoulette(slot.lastBets || slot.bets, pocket);
        slot.history = (slot.history || []).concat([pocket]).slice(-40);
        slot.lastPocket = pocket;
        slot.bets = [];
        slot.round = null;
        busy = false;
        F.settle(api, slot, settled.payout, 'Roulette ' + pocket);
        render();
      }

      function spin() {
        if (busy || slot.round || slot.handpay) return;
        var wager = total();
        if (wager < 100) { api.toast('Minimum spin is $1.00'); return; }
        var msg = F.takeBet(api, slot, wager);
        if (msg) { api.toast(msg); return; }
        busy = true;
        slot.lastBets = JSON.parse(JSON.stringify(slot.bets));
        var pocket = M.roulettePocket(slot.european);
        slot.round = { pocket: pocket, wagered: wager };
        api.save(); render();
        var wheel = F.$('rwheel');
        var spinMs = F.pace(api, 'wheel');
        if (wheel && !api.FAST) wheel.animate([{ transform: 'rotate(0deg)' }, { transform: 'rotate(720deg)' }], { duration: spinMs, easing: 'cubic-bezier(.1,.7,.2,1)' });
        var ticks = api.FAST ? 1 : 12;
        var i = 0;
        var tick = function () {
          if (!slot.round) return;
          if (i++ < ticks) { F.sndWheel(api); api.wait(Math.round(spinMs / ticks)).then(tick); return; }
          var settled = M.settleRoulette(slot.lastBets || slot.bets, pocket);
          var wagered = slot.round.wagered;
          slot.history = (slot.history || []).concat([pocket]).slice(-40);
          slot.lastPocket = pocket;
          slot.bets = [];
          slot.round = null;
          busy = false;
          var col = color(pocket).toUpperCase();
          var title = settled.payout > wagered ? '#' + pocket + ' ' + col + ' — PAID ' + api.money(settled.payout) : (settled.payout > 0 ? '#' + pocket + ' ' + col + ' — ' + api.money(settled.payout) + ' BACK' : '#' + pocket + ' ' + col + ' — HOUSE WINS');
          F.finishRound(api, slot, {
            payout: settled.payout,
            wagered: wagered,
            title: title,
            detail: 'Winning number ' + pocket + ' ' + col,
            note: 'Roulette ' + pocket
          }, render);
          var st = F.$('floorStatus');
          if (st) st.textContent = pocket + ' ' + col + ' · ' + api.money(settled.payout);
        };
        tick();
      }

      F.$('stage').innerHTML = F.chrome('ROULETTE');
      render();
      if (slot.handpay) F.openHandpay(api, slot, render);
      return {
        handleAct: function (act, el) {
          if (act === 'chip') { slot.chip = +el.dataset.cents; F.sndChip(api); render(); return true; }
          if (act === 'r-straight') { if (!slot.round) addBet({ type: 'straight', n: el.dataset.n === '00' ? '00' : +el.dataset.n, amount: slot.chip }); return true; }
          if (act === 'r-out') { if (!slot.round) addBet({ type: el.dataset.id, amount: slot.chip }); return true; }
          if (act === 'r-dozen') { if (!slot.round) addBet({ type: 'dozen', n: +el.dataset.n, amount: slot.chip }); return true; }
          if (act === 'r-col') { if (!slot.round) addBet({ type: 'column', n: +el.dataset.n, amount: slot.chip }); return true; }
          if (act === 'r-clear') { if (!slot.round) { slot.bets = []; slot.undo = []; api.save(); render(); } return true; }
          if (act === 'r-undo') { if (!slot.round && slot.undo && slot.undo.length) slot.bets = slot.undo.pop(); api.save(); render(); return true; }
          if (act === 'r-double') { if (!slot.round) { slot.bets = doubleLayout(); api.save(); render(); } return true; }
          if (act === 'r-repeat') { if (!slot.round) { slot.bets = clampLayout(slot.lastBets || []); api.save(); render(); } return true; }
          if (act === 'r-euro') { if (!slot.round) { slot.european = !slot.european; slot.bets = []; api.save(); render(); } return true; }
          if (act === 'r-spin') { spin(); return true; }
          if (act === 'help') {
            api.openSheet('<h2>ROULETTE</h2><p>American double-zero wheel by default, with a European single-zero toggle. Tap or drag a chip onto a number, line, or corner. Straight 35:1, split 17:1, street 11:1, trio 11:1, corner 8:1, top line 6:1, six-line 5:1. Even-money outside bets and 2:1 dozens/columns. Drag a placed chip to move it, or off the felt to pick it up.</p>' + F.helpFoot(api));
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
        shutdown: function () { if (window.VEChipDnd) VEChipDnd.clear(); var cab = F.$('cabinet'); if (cab) cab.classList.remove('neon-cab'); var s = F.$('stage'); if (s) s.innerHTML = ''; }
      };
    }
  });
})();
