(function () {
  var P = window.PokerTablesMath;
  var M = window.CasinoMath;
  var F = window.VEFloor;

  VE.register({
    id: 'ultimate-texas-holdem',
    name: "Ultimate Texas Hold'em",
    note: 'Ante / Blind · 4× 3× 2× 1×',
    available: true,
    order: 33,
    section: 'poker',
    fresh: function () { return F.freshBase({ ante: 0, blind: 0, trips: 0 }); },
    normalize: function (st) { return F.normalizeBase(st); },
    mount: function (api) {
      var slot = api.gs();
      var busy = false;
      var shoe = [];
      function canLeave() { return !slot.round && !slot.handpay && !busy; }
      function dealCard() { if (shoe.length < 12) shoe = M.makeShoe(1); return M.draw(shoe); }
      function tableBet() { return (slot.ante || 0) + (slot.blind || 0) + (slot.trips || 0); }

      function cardsHtml(list, n, hide) {
        var html = '';
        for (var i = 0; i < n; i++) html += F.cardHtml(hide ? null : list[i], 'lg');
        return html;
      }
      function body() {
        var r = slot.round;
        var html = '<div class="floor-status" id="floorStatus"></div>';
        html += '<div class="rules-strip">Blind Straight 1:1 · Flush 3:2 · Full House 3:1 · Quads 10:1 · SF 50:1 · Royal 500:1 · Dealer qualifies pair or better</div>';
        html += '<div class="card-hands"><div class="card-hand"><div class="hand-lab">DEALER</div><div class="hand-row">'
          + (r && r.showDealer ? cardsHtml(r.dealer, 2) : cardsHtml([], 2, true)) + '</div></div>';
        html += '<div class="card-hand"><div class="hand-lab">COMMUNITY</div><div class="hand-row community-row">';
        for (var i = 0; i < 5; i++) html += F.cardHtml(r && i < r.shown ? r.community[i] : null, 'lg');
        html += '</div></div>';
        html += '<div class="card-hand"><div class="hand-lab">PLAYER</div><div class="hand-row">'
          + (r ? cardsHtml(r.player, 2) : cardsHtml([], 2, true)) + '</div></div></div>';
        html += '<div class="side-row"><div class="game-acts">'
          + F.spotBtn('uth-spot', 'ante', 'ANTE · 1:1', slot.ante || 0, 'tcp-spot')
          + F.spotBtn('uth-spot', 'blind', 'BLIND · UP TO 500:1', slot.blind || 0, 'tcp-spot')
          + F.spotBtn('uth-spot', 'trips', 'TRIPS · UP TO 50:1', slot.trips || 0, 'tcp-spot')
          + '</div><button type="button" class="side-info" data-act="uth-info" aria-label="Side bets info">i</button></div>';
        return html;
      }
      function actions() {
        var r = slot.round;
        var html = F.rackHtml(slot.chip)
          + '<div class="felt-acts"><button type="button" class="btn" data-act="uth-clear">CLEAR</button>'
          + '<button type="button" class="btn gold" data-act="uth-deal">DEAL</button></div>';
        if (r && r.phase === 'preflop') {
          html += '<div class="game-acts"><button type="button" class="btn gold" data-act="uth-play" data-x="4">PLAY 4×</button>'
            + '<button type="button" class="btn gold" data-act="uth-play" data-x="3">PLAY 3×</button>'
            + '<button type="button" class="btn" data-act="uth-check">CHECK</button></div>';
        } else if (r && r.phase === 'flop') {
          html += '<div class="game-acts"><button type="button" class="btn gold" data-act="uth-play" data-x="2">PLAY 2×</button>'
            + '<button type="button" class="btn" data-act="uth-check">CHECK</button></div>';
        } else if (r && r.phase === 'river') {
          html += '<div class="game-acts"><button type="button" class="btn gold" data-act="uth-play" data-x="1">PLAY 1×</button>'
            + '<button type="button" class="btn" data-act="uth-fold">FOLD</button></div>';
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
        if (st) st.textContent = !r ? 'PLACE ANTE AND BLIND' : r.phase === 'preflop' ? 'PLAY 4× / 3× OR CHECK' : r.phase === 'flop' ? 'PLAY 2× OR CHECK' : 'PLAY 1× OR FOLD';
      }
      function finish(payout, note, wagered) {
        slot.round = null;
        busy = false;
        F.finishRound(api, slot, { payout: payout, wagered: wagered, title: payout > wagered ? 'PAID ' + api.money(payout) : (payout ? note : 'HOUSE WINS'), detail: note, note: note }, render);
      }
      function settleNow(folded) {
        var r = slot.round;
        r.showDealer = true;
        r.shown = 5;
        var s = P.settleUTH(r.player, r.dealer, r.community, { ante: r.ante, blind: r.blind, trips: r.trips, play: r.play, folded: folded }, 0);
        var wagered = r.ante + r.blind + r.trips + (r.play || 0);
        render();
        finish(s.payout, s.lines.join(' · ') + ' · ' + s.player.label, wagered);
      }
      function deal() {
        if (busy || slot.round || slot.handpay) return;
        if ((slot.ante || 0) < 500) { api.toast('Ante at least $5.00'); return; }
        if ((slot.blind || 0) !== (slot.ante || 0)) { api.toast('Blind must match the ante'); return; }
        var msg = F.takeBet(api, slot, tableBet());
        if (msg) { api.toast(msg); return; }
        shoe = M.makeShoe(1);
        slot.round = {
          player: [dealCard(), dealCard()], dealer: [dealCard(), dealCard()],
          community: [dealCard(), dealCard(), dealCard(), dealCard(), dealCard()],
          ante: slot.ante, blind: slot.blind, trips: slot.trips || 0, play: 0,
          phase: 'preflop', shown: 0, showDealer: false
        };
        F.sndCard(api); api.save(); render();
      }
      function playX(x) {
        var r = slot.round;
        if (!r) return;
        var add = r.ante * x;
        var msg = F.takeBet(api, slot, add);
        if (msg) { api.toast(msg); return; }
        r.play = add;
        settleNow(false);
      }
      function check() {
        var r = slot.round;
        if (!r) return;
        if (r.phase === 'preflop') { r.phase = 'flop'; r.shown = 3; }
        else if (r.phase === 'flop') { r.phase = 'river'; r.shown = 5; }
        api.save(); render();
      }
      function placeSpot(id, cents) {
        if (slot.round) return;
        cents = cents || slot.chip;
        var current = slot[id] || 0;
        var add = F.clampAdd(cents, slot.machine - tableBet(), F.SPOT_MAX, current, F.TABLE_MAX, tableBet());
        if (!add) return;
        slot[id] = current + add;
        if (id === 'ante' && !(slot.blind > 0)) slot.blind = slot.ante;
        F.sndChip(api); api.save(); render();
      }
      function removeSpot(id) { if (slot.round) return; slot[id] = 0; F.sndChip(api); api.save(); render(); }
      function moveSpot(from, to) {
        if (slot.round || from === to) return;
        var n = slot[from] || 0; if (!n) return;
        removeSpot(from); placeSpot(to, n);
      }
      function bindTable() {
        F.bindChips({ kind: 'spots', canBet: function () { return !slot.round && !slot.handpay; }, chip: function () { return slot.chip; }, place: placeSpot, move: moveSpot, remove: removeSpot });
      }
      function prepareCashOut() {
        if (!slot.round) return;
        if (slot.round.phase === 'river') settleNow(true);
        else { slot.round.phase = 'river'; slot.round.shown = 5; settleNow(true); }
      }

      F.$('stage').innerHTML = F.chrome("ULTIMATE TEXAS HOLD'EM");
      render();
      if (slot.handpay) F.openHandpay(api, slot, render);
      return {
        handleAct: function (act, el) {
          if (act === 'chip') { slot.chip = +el.dataset.cents; render(); return true; }
          if (act === 'uth-spot') { placeSpot(el.dataset.id, slot.chip); return true; }
          if (act === 'uth-clear') { slot.ante = 0; slot.blind = 0; slot.trips = 0; render(); return true; }
          if (act === 'uth-deal') { deal(); return true; }
          if (act === 'uth-play') { playX(+el.dataset.x); return true; }
          if (act === 'uth-check') { check(); return true; }
          if (act === 'uth-fold') { settleNow(true); return true; }
          if (act === 'uth-info') {
            api.openSheet('<h2>ULTIMATE TEXAS HOLD\'EM</h2><h3>BLIND</h3><p>Pays only when you beat the dealer with a straight or better. Straight 1:1. Flush 3:2. Full House 3:1. Four of a Kind 10:1. Straight Flush 50:1. Royal Flush 500:1. Otherwise the Blind pushes on a win.</p><h3>TRIPS · UP TO 50:1</h3><p>Royal 50:1. Straight Flush 40:1. Four of a Kind 30:1. Full House 9:1. Flush 7:1. Straight 4:1. Three of a Kind 3:1.</p><div class="acts"><button type="button" class="btn ghost" data-act="close">Close</button></div>');
            return true;
          }
          if (act === 'help') {
            api.openSheet('<h2>ULTIMATE TEXAS HOLD\'EM</h2><p>Bet equal Ante and Blind. Optional Trips. Pre-flop Play 4× or 3×, or Check. After the flop Play 2× or Check. On the river Play 1× or Fold. Dealer needs a pair to qualify. Ante pushes if the dealer does not qualify.</p>' + F.helpFoot(api));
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
