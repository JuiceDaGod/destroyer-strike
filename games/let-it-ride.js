(function () {
  var P = window.PokerTablesMath;
  var M = window.CasinoMath;
  var F = window.VEFloor;

  VE.register({
    id: 'let-it-ride',
    name: 'Let It Ride',
    note: 'Pull 1 · Pull 2 · 10s or Better',
    available: true,
    order: 35,
    section: 'poker',
    fresh: function () { return F.freshBase({ unit: 0, bonus: 0 }); },
    normalize: function (st) { return F.normalizeBase(st); },
    mount: function (api) {
      var slot = api.gs();
      var busy = false;
      var shoe = [];
      function canLeave() { return !slot.round && !slot.handpay && !busy; }
      function dealCard() { if (shoe.length < 10) shoe = M.makeShoe(1); return M.draw(shoe); }
      function tableBet() { return (slot.unit || 0) * 3 + (slot.bonus || 0); }

      function body() {
        var r = slot.round;
        var html = '<div class="floor-status" id="floorStatus"></div>';
        html += '<div class="rules-strip">10s or Better 1:1 · Two Pair 2:1 · Trips 3:1 · Straight 5:1 · Flush 8:1 · Full House 11:1 · Quads 50:1 · SF 200:1 · Royal 1,000:1</div>';
        html += '<div class="hand-lab">COMMUNITY</div><div class="hand-row">'
          + F.cardHtml(r && r.shown > 0 ? r.community[0] : null, 'lg')
          + F.cardHtml(r && r.shown > 1 ? r.community[1] : null, 'lg') + '</div>';
        html += '<div class="hand-lab">PLAYER</div><div class="hand-row">'
          + (r ? r.player.map(function (c) { return F.cardHtml(c, 'lg'); }).join('') : F.cardHtml(null, 'lg') + F.cardHtml(null, 'lg') + F.cardHtml(null, 'lg'))
          + '</div>';
        var u = r ? r.unit : (slot.unit || 0);
        html += '<div class="side-row"><div class="game-acts">'
          + F.spotBtn('lir-spot', 'unit', '$ · LET IT RIDE', slot.unit || 0, 'tcp-spot')
          + '<div class="bet-spot' + (r && r.two ? ' on' : '') + '"><span class="spot-lab">2</span>' + F.betChip(r ? r.two : u) + '</div>'
          + '<div class="bet-spot' + (r && r.one ? ' on' : '') + '"><span class="spot-lab">1</span>' + F.betChip(r ? r.one : u) + '</div>'
          + F.spotBtn('lir-spot', 'bonus', '3-CARD BONUS · UP TO 50:1', slot.bonus || 0, 'tcp-spot')
          + '</div><button type="button" class="side-info" data-act="lir-info" aria-label="Side bets info">i</button></div>';
        return html;
      }
      function actions() {
        var r = slot.round;
        var html = F.rackHtml(slot.chip) + '<div class="felt-acts"><button type="button" class="btn" data-act="lir-clear">CLEAR</button>'
          + '<button type="button" class="btn gold" data-act="lir-deal">DEAL</button></div>';
        if (r && r.phase === 'pull1') {
          html += '<div class="game-acts"><button type="button" class="btn" data-act="lir-pull">PULL BACK 1</button>'
            + '<button type="button" class="btn gold" data-act="lir-ride">LET IT RIDE</button></div>';
        } else if (r && r.phase === 'pull2') {
          html += '<div class="game-acts"><button type="button" class="btn" data-act="lir-pull">PULL BACK 2</button>'
            + '<button type="button" class="btn gold" data-act="lir-ride">LET IT RIDE</button></div>';
        }
        return html;
      }
      function render() {
        if (!F.$('floorBody')) return;
        F.paintMeters(api, slot, tableBet(), slot.lastWin);
        F.$('floorBody').className = 'floor-body card-table';
        F.$('floorBody').innerHTML = body();
        F.setActions(actions());
        bindTable();
        var st = F.$('floorStatus');
        var r = slot.round;
        if (st) st.textContent = !r ? 'PLACE THREE EQUAL BETS' : r.phase === 'pull1' ? 'PULL BACK 1 OR LET IT RIDE' : 'PULL BACK 2 OR LET IT RIDE';
      }
      function settle() {
        var r = slot.round;
        r.shown = 2;
        var s = P.settleLetItRide(r.player, r.community, { one: r.one, two: r.two, three: r.three, bonus: r.bonus });
        var wagered = r.one + r.two + r.three + r.bonus;
        slot.round = null; busy = false;
        F.finishRound(api, slot, { payout: s.payout, wagered: wagered, detail: s.lines.join(' · '), note: s.lines.join(' · ') }, render);
      }
      function deal() {
        if (busy || slot.round || slot.handpay) return;
        if ((slot.unit || 0) < 500) { api.toast('Each spot needs at least $5.00'); return; }
        var msg = F.takeBet(api, slot, tableBet());
        if (msg) { api.toast(msg); return; }
        shoe = M.makeShoe(1);
        slot.round = { player: [dealCard(), dealCard(), dealCard()], community: [dealCard(), dealCard()], unit: slot.unit, one: slot.unit, two: slot.unit, three: slot.unit, bonus: slot.bonus || 0, shown: 0, phase: 'pull1' };
        F.sndCard(api); api.save(); render();
      }
      function pull() {
        var r = slot.round;
        if (!r) return;
        if (r.phase === 'pull1') {
          slot.machine += r.one;
          r.one = 0;
          r.shown = 1;
          r.phase = 'pull2';
          api.save(); render();
        } else if (r.phase === 'pull2') {
          slot.machine += r.two;
          r.two = 0;
          settle();
        }
      }
      function ride() {
        var r = slot.round;
        if (!r) return;
        if (r.phase === 'pull1') { r.shown = 1; r.phase = 'pull2'; api.save(); render(); }
        else settle();
      }
      function placeSpot(id, cents) {
        if (slot.round) return;
        var current = slot[id] || 0;
        var add = F.clampAdd(cents || slot.chip, slot.machine - tableBet(), F.SPOT_MAX, current, F.TABLE_MAX, tableBet());
        if (!add) return;
        slot[id] = current + add;
        F.sndChip(api); api.save(); render();
      }
      function removeSpot(id) { if (slot.round) return; slot[id] = 0; render(); }
      function bindTable() {
        F.bindChips({ kind: 'spots', canBet: function () { return !slot.round && !slot.handpay; }, chip: function () { return slot.chip; }, place: placeSpot, move: function (a, b) { var n = slot[a] || 0; removeSpot(a); placeSpot(b, n); }, remove: removeSpot });
      }
      function prepareCashOut() { if (slot.round) settle(); }

      F.$('stage').innerHTML = F.chrome('LET IT RIDE');
      render();
      if (slot.handpay) F.openHandpay(api, slot, render);
      return {
        handleAct: function (act, el) {
          if (act === 'chip') { slot.chip = +el.dataset.cents; render(); return true; }
          if (act === 'lir-spot') { placeSpot(el.dataset.id, slot.chip); return true; }
          if (act === 'lir-clear') { slot.unit = 0; slot.bonus = 0; render(); return true; }
          if (act === 'lir-deal') { deal(); return true; }
          if (act === 'lir-pull') { pull(); return true; }
          if (act === 'lir-ride') { ride(); return true; }
          if (act === 'lir-info') {
            api.openSheet('<h2>3-CARD BONUS</h2><p>Uses your first three cards. Mini Royal 50:1. Straight Flush 40:1. Three of a Kind 30:1. Straight 6:1. Flush 4:1. Pair 1:1.</p><div class="acts"><button type="button" class="btn ghost" data-act="close">Close</button></div>');
            return true;
          }
          if (act === 'help') {
            api.openSheet('<h2>LET IT RIDE</h2><p>Place three equal bets on $, 2, and 1. After the first three cards you may pull back spot 1. After the first community card you may pull back spot 2. Remaining bets pay the Let It Ride paytable from 10s or Better 1:1 to Royal Flush 1,000:1.</p>' + F.helpFoot(api));
            return true;
          }
          if (act === 'hp-credit') { F.payHand(api, slot, 'credit', render); return true; }
          if (act === 'hp-ticket') { F.payHand(api, slot, 'ticket', render); return true; }
          if (act === 'hp-cash') { F.payHand(api, slot, 'cash', render); return true; }
          if (act === 'cash') { prepareCashOut(); return false; }
          return false;
        },
        canLeave: canLeave, prepareCashOut: prepareCashOut, render: render,
        shutdown: function () { if (window.VEChipDnd) VEChipDnd.clear(); var s = F.$('stage'); if (s) s.innerHTML = ''; }
      };
    }
  });
})();
