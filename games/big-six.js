(function () {
  var M = window.CasinoMath;
  var F = window.VEFloor;
  var SPOTS = [
    { id: 1, label: '$1  1:1' },
    { id: 2, label: '$2  2:1' },
    { id: 5, label: '$5  5:1' },
    { id: 10, label: '$10  10:1' },
    { id: 20, label: '$20  20:1' },
    { id: 'joker', label: 'JOKER 40:1' },
    { id: 'logo', label: 'VEGAS STAR 40:1' }
  ];

  VE.register({
    id: 'big-six',
    name: 'Big Six',
    note: 'Money wheel · Joker 40:1',
    available: true,
    order: 30,
    fresh: function () { return F.freshBase({ bets: {}, lastBets: {} }); },
    normalize: function (st) { return F.normalizeBase(st, function (s) { s.bets = s.bets || {}; }); },
    mount: function (api) {
      var slot = api.gs();
      var busy = false;
      function canLeave() { return !slot.round && !slot.handpay && !busy; }
      function total() {
        return SPOTS.reduce(function (a, s) { return a + (slot.bets[s.id] || 0); }, 0);
      }
      function body() {
        var html = '<div class="floor-status" id="floorStatus"></div>';
        html += '<div class="rules-strip">54 stops · $1×24 · $2×15 · $5×7 · $10×4 · $20×2 · Joker · Vegas Star</div>';
        html += '<div class="sixwheel" id="sixwheel"></div>';
        html += '<div class="hand-lab" id="sixLand">' + (slot.lastLand != null ? String(M.BIG_SIX[slot.lastLand]).toUpperCase() : 'SPIN THE WHEEL') + '</div>';
        html += '<div class="game-acts">' + SPOTS.map(function (s) {
          return F.spotBtn('six-spot', s.id, s.label, slot.bets[s.id] || 0);
        }).join('') + '</div>';
        return html;
      }
      function actions() {
        return F.rackHtml(slot.chip)
          + '<div class="felt-acts"><button type="button" class="btn" data-act="six-clear">CLEAR</button>'
          + '<button type="button" class="btn" data-act="six-rebet">REBET</button>'
          + '<button type="button" class="btn gold" data-act="six-spin">SPIN</button></div>';
      }
      function render() {
        if (!F.$('floorBody')) return;
        F.paintMeters(api, slot, total(), slot.lastWin);
        F.$('floorBody').className = 'floor-body felt-red';
        F.$('floorBody').innerHTML = body();
        F.setActions(actions());
        bindTable();
        var st = F.$('floorStatus');
        if (st) st.textContent = slot.round ? 'WHEEL SPINNING' : 'PLACE A BET';
      }
      function prepareCashOut() {
        if (!slot.round) return;
        var index = slot.round.index;
        var pay = 0;
        var locked = slot.lastBets || slot.bets;
        SPOTS.forEach(function (s) { pay += M.bigSixPay(s.id, index, locked[s.id] || 0); });
        slot.lastLand = index;
        slot.round = null;
        busy = false;
        F.settle(api, slot, pay, 'Big Six ' + M.BIG_SIX[index]);
        render();
      }

      function spin() {
        if (busy || slot.round || slot.handpay) return;
        var wager = total();
        if (wager < 100) { api.toast('Minimum bet is $1.00'); return; }
        var msg = F.takeBet(api, slot, wager);
        if (msg) { api.toast(msg); return; }
        busy = true;
        slot.lastBets = Object.assign({}, slot.bets);
        var index = M.spinBigSix();
        slot.round = { index: index, wagered: wager };
        api.save(); render();
        var ticks = api.FAST ? 2 : 16;
        var i = 0;
        var spinMs = F.pace(api, 'wheel');
        var tick = function () {
          if (i++ < ticks) { F.sndWheel(api); api.wait(Math.round(spinMs / ticks)).then(tick); return; }
          var pay = 0;
          var locked = slot.lastBets || slot.bets;
          var wagered = slot.round && slot.round.wagered != null ? slot.round.wagered : total();
          SPOTS.forEach(function (s) { pay += M.bigSixPay(s.id, index, locked[s.id] || 0); });
          slot.lastLand = index;
          slot.round = null;
          busy = false;
          var land = String(M.BIG_SIX[index]).toUpperCase();
          F.finishRound(api, slot, {
            payout: pay,
            wagered: wagered,
            title: pay > wagered ? land + ' — PAID ' + api.money(pay) : (pay > 0 ? land + ' — ' + api.money(pay) : land + ' — HOUSE WINS'),
            detail: 'Wheel stopped on ' + land,
            note: 'Big Six ' + M.BIG_SIX[index]
          }, render);
          var st = F.$('floorStatus');
          if (st) st.textContent = land + ' · ' + api.money(pay);
        };
        tick();
      }

      function spotId(id) { return id === 'joker' || id === 'logo' || id === 'star' ? (id === 'star' ? 'logo' : id) : +id; }
      function placeSpot(id, cents) {
        if (slot.round) return;
        id = spotId(id);
        var add = F.clampAdd(cents || slot.chip, slot.machine - total(), F.SPOT_MAX, slot.bets[id] || 0, F.TABLE_MAX, total());
        if (!add) return;
        slot.bets[id] = (slot.bets[id] || 0) + add;
        F.sndChip(api); api.save(); render();
      }
      function removeSpot(id) {
        if (slot.round) return;
        slot.bets[spotId(id)] = 0;
        F.sndChip(api); api.save(); render();
      }
      function moveSpot(from, to) {
        if (slot.round) return;
        from = spotId(from); to = spotId(to);
        var n = slot.bets[from] || 0;
        if (!n || from === to) return;
        slot.bets[from] = 0;
        var fit = F.clampAdd(n, n, F.SPOT_MAX, slot.bets[to] || 0, F.TABLE_MAX, total());
        slot.bets[to] = (slot.bets[to] || 0) + fit;
        if (fit < n) slot.bets[from] = n - fit;
        F.sndChip(api); api.save(); render();
      }
      function bindTable() {
        F.bindChips({
          kind: 'spots',
          canBet: function () { return !slot.round && !slot.handpay; },
          chip: function () { return slot.chip; },
          place: placeSpot,
          move: moveSpot,
          remove: removeSpot
        });
      }

      F.$('stage').innerHTML = F.chrome('BIG SIX');
      render();
      if (slot.handpay) F.openHandpay(api, slot, render);
      return {
        handleAct: function (act, el) {
          if (act === 'chip') { slot.chip = +el.dataset.cents; render(); return true; }
          if (act === 'six-spot') { placeSpot(el.dataset.id, slot.chip); return true; }
          if (act === 'six-clear') { if (!slot.round) { slot.bets = {}; api.save(); render(); } return true; }
          if (act === 'six-rebet') {
            if (!slot.round) {
              slot.bets = {};
              var last = slot.lastBets || {};
              SPOTS.forEach(function (s) { if (last[s.id]) placeSpot(s.id, last[s.id]); });
              api.save(); render();
            }
            return true;
          }
          if (act === 'six-spin') { spin(); return true; }
          if (act === 'help') {
            api.openSheet('<h2>BIG SIX</h2><p>Classic money wheel with 54 stops. Bet $1, $2, $5, $10, $20, Joker, or Vegas Star. Matching spots pay 1:1 through 20:1. Joker and Vegas Star pay 40:1. Drag chips onto a spot, move a stack, or drag it off the felt to pick it up.</p>' + F.helpFoot(api));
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
