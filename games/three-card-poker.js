(function () {
  var M = window.CasinoMath;
  var F = window.VEFloor;

  VE.register({
    id: 'three-card-poker',
    name: 'Three Card Poker',
    note: 'Ante / Play · Pair Plus',
    available: true,
    order: 32,
    section: 'poker',
    fresh: function () { return F.freshBase({ ante: 0, pairPlus: 0, sixCard: 0 }); },
    normalize: function (st) { return F.normalizeBase(st); },
    mount: function (api) {
      var slot = api.gs();
      var busy = false;
      var shoe = [];
      function canLeave() { return !slot.round && !slot.handpay && !busy; }
      function dealCard() { if (shoe.length < 12) shoe = M.makeShoe(1); return M.draw(shoe); }

      function body() {
        var r = slot.round;
        var html = '<div class="floor-status" id="floorStatus"></div>';
        html += '<div class="rules-strip">Ante bonus Straight 1:1 · Trips 4:1 · SF 5:1 · Dealer qualifies Q-high · Pair Plus to SF 40:1 · 6-Card Bonus to Royal 1,000:1</div>';
        var stage = '<div class="card-hands"><div class="card-hand"><div class="hand-lab">DEALER</div><div class="hand-row">'
          + (r && r.showDealer ? r.dealer.map(function (c) { return F.cardHtml(c, 'lg'); }).join('') : F.cardHtml(null, 'lg') + F.cardHtml(null, 'lg') + F.cardHtml(null, 'lg'))
          + '</div></div>';
        stage += '<div class="card-hand"><div class="hand-lab">PLAYER' + (r ? ' · ' + M.evalThree(r.player).name : '') + '</div><div class="hand-row">'
          + (r ? r.player.map(function (c) { return F.cardHtml(c, 'lg'); }).join('') : F.cardHtml(null, 'lg') + F.cardHtml(null, 'lg') + F.cardHtml(null, 'lg'))
          + '</div></div></div>';
        var panel = '<div class="side-row"><div class="game-acts">'
          + F.spotBtn('t-spot', 'ante', 'ANTE · 1:1', slot.ante || 0, 'tcp-spot')
          + F.spotBtn('t-spot', 'pairPlus', 'PAIR PLUS · UP TO 40:1', slot.pairPlus || 0, 'tcp-spot')
          + F.spotBtn('t-spot', 'sixCard', '6-CARD BONUS · UP TO 1,000:1', slot.sixCard || 0, 'tcp-spot')
          + '</div><button type="button" class="side-info" data-act="t-side-info" aria-label="Side bets info">i</button></div>';
        html += F.splitPlay(stage, panel);
        return html;
      }
      function actions() {
        var r = slot.round;
        var html = F.rackHtml(slot.chip)
          + '<div class="felt-acts">'
          + '<button type="button" class="btn" data-act="t-ante">ANTE</button>'
          + '<button type="button" class="btn" data-act="t-pp">PAIR PLUS</button>'
          + '<button type="button" class="btn" data-act="t-clear">CLEAR</button>'
          + '<button type="button" class="btn gold" data-act="t-deal">DEAL</button>'
          + '</div>';
        if (r && r.phase === 'decide') {
          html += '<div class="game-acts"><button type="button" class="btn gold" data-act="t-play">PLAY</button>'
            + '<button type="button" class="btn" data-act="t-fold">FOLD</button></div>';
        }
        return html;
      }
      function render() {
        if (!F.$('floorBody')) return;
        F.paintMeters(api, slot, (slot.ante || 0) + (slot.pairPlus || 0) + (slot.sixCard || 0), slot.lastWin);
        F.$('floorBody').className = 'floor-body card-table';
        F.$('floorBody').innerHTML = body();
        F.setActions(actions());
        bindTable();
        var st = F.$('floorStatus');
        if (st) st.textContent = slot.round && slot.round.phase === 'decide' ? 'PLAY OR FOLD' : 'PLACE ANTE';
      }
      function finish(payout, note, played) {
        var r = slot.round || {};
        var wagered = (r.ante || slot.ante || 0) + (r.pairPlus || slot.pairPlus || 0) + (r.sixCard || slot.sixCard || 0) + (played ? (r.ante || 0) : 0);
        slot.round = null;
        busy = false;
        var title = payout > wagered ? 'PAID ' + api.money(payout) : (payout > 0 ? note + ' — PAID ' + api.money(payout) : 'HOUSE WINS');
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
        if (slot.round && slot.round.phase === 'decide') fold();
        else if (slot.round) {
          var r = slot.round;
          var s = M.settleThreeCard(r.player, r.dealer, { ante: r.ante, pairPlus: r.pairPlus, sixCard: r.sixCard }, false);
          finish(s.payout, s.lines.join(' · '), false);
        }
      }

      function deal() {
        if (busy || slot.round || slot.handpay) return;
        if ((slot.ante || 0) < 500 && !(slot.pairPlus > 0) && !(slot.sixCard > 0)) { api.toast('Ante at least $5.00, or play a side bet'); return; }
        if ((slot.ante || 0) > 0 && slot.ante < 500) { api.toast('Minimum ante is $5.00'); return; }
        var wager = (slot.ante || 0) + (slot.pairPlus || 0) + (slot.sixCard || 0);
        var msg = F.takeBet(api, slot, wager);
        if (msg) { api.toast(msg); return; }
        shoe = M.makeShoe(1);
        var player = [dealCard(), dealCard(), dealCard()];
        var dealer = [dealCard(), dealCard(), dealCard()];
        F.sndCard(api);
        slot.round = { player: player, dealer: dealer, ante: slot.ante || 0, pairPlus: slot.pairPlus || 0, sixCard: slot.sixCard || 0, phase: slot.ante ? 'decide' : 'done', showDealer: !slot.ante };
        api.save(); render();
        if (!slot.ante) {
          var s = M.settleThreeCard(player, dealer, { ante: 0, pairPlus: slot.pairPlus || 0, sixCard: slot.sixCard || 0 }, false);
          finish(s.payout, s.lines.join(' · ') || 'Pair Plus', false);
        }
      }
      function play() {
        var r = slot.round;
        if (!r || r.phase !== 'decide') return;
        var msg = F.takeBet(api, slot, r.ante);
        if (msg) { api.toast(msg); return; }
        r.showDealer = true;
        var s = M.settleThreeCard(r.player, r.dealer, { ante: r.ante, pairPlus: r.pairPlus, sixCard: r.sixCard }, true);
        render();
        api.wait(F.pace(api, 'reveal')).then(function () { finish(s.payout, s.lines.join(' · '), true); });
      }
      function fold() {
        var r = slot.round;
        if (!r || r.phase !== 'decide') return;
        r.showDealer = true;
        var s = M.settleThreeCard(r.player, r.dealer, { ante: r.ante, pairPlus: r.pairPlus, sixCard: r.sixCard }, false);
        finish(s.payout, s.lines.join(' · '), false);
      }

      function placeSpot(id, cents) {
        if (slot.round) return;
        cents = cents || slot.chip;
        var table = (slot.ante || 0) + (slot.pairPlus || 0) + (slot.sixCard || 0);
        var current = id === 'ante' ? (slot.ante || 0) : (id === 'sixCard' ? (slot.sixCard || 0) : (slot.pairPlus || 0));
        var add = F.clampAdd(cents, slot.machine - table, F.SPOT_MAX, current, F.TABLE_MAX, table);
        if (!add) return;
        if (id === 'ante') slot.ante = (slot.ante || 0) + add;
        else if (id === 'pairPlus' || id === 'pp') slot.pairPlus = (slot.pairPlus || 0) + add;
        else if (id === 'sixCard') slot.sixCard = (slot.sixCard || 0) + add;
        F.sndChip(api); api.save(); render();
      }
      function removeSpot(id) {
        if (slot.round) return;
        if (id === 'ante') slot.ante = 0;
        else if (id === 'pairPlus' || id === 'pp') slot.pairPlus = 0;
        else if (id === 'sixCard') slot.sixCard = 0;
        F.sndChip(api); api.save(); render();
      }
      function moveSpot(from, to) {
        if (slot.round || from === to) return;
        var n = from === 'ante' ? (slot.ante || 0) : (from === 'sixCard' ? (slot.sixCard || 0) : (slot.pairPlus || 0));
        if (!n) return;
        removeSpot(from);
        placeSpot(to, n);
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

      F.$('stage').innerHTML = F.chrome('THREE CARD POKER');
      render();
      if (slot.handpay) F.openHandpay(api, slot, render);
      return {
        handleAct: function (act, el) {
          if (act === 'chip') { slot.chip = +el.dataset.cents; render(); return true; }
          if (act === 't-ante') { placeSpot('ante', slot.chip); return true; }
          if (act === 't-pp') { placeSpot('pairPlus', slot.chip); return true; }
          if (act === 't-spot') { placeSpot(el.dataset.id, slot.chip); return true; }
          if (act === 't-clear') { slot.ante = 0; slot.pairPlus = 0; slot.sixCard = 0; render(); return true; }
          if (act === 't-deal') { deal(); return true; }
          if (act === 't-play') { play(); return true; }
          if (act === 't-fold') { fold(); return true; }
          if (act === 't-side-info') {
            api.openSheet('<h2>SIDE BETS</h2>'
              + '<h3>ANTE BONUS · UP TO 5:1</h3><p>Pays on your three cards even if you fold. Straight 1:1. Three of a Kind 4:1. Straight Flush 5:1.</p>'
              + '<h3>PAIR PLUS · UP TO 40:1</h3><p>Independent of the dealer. Pair 1:1. Flush 4:1. Straight 6:1. Three of a Kind 30:1. Straight Flush 40:1.</p>'
              + '<h3>6-CARD BONUS · UP TO 1,000:1</h3><p>Best 5-card poker hand from your 3 cards plus the dealer’s 3. Three of a Kind 5:1. Straight 10:1. Flush 15:1. Full House 25:1. Four of a Kind 50:1. Straight Flush 200:1. Royal Flush 1,000:1.</p>'
              + '<div class="acts"><button type="button" class="btn ghost" data-act="close">Close</button></div>');
            return true;
          }
          if (act === 'help') {
            api.openSheet('<h2>THREE CARD POKER</h2><p>Ante and Play against the dealer. Play matches the ante. Dealer needs Queen-high to qualify. Ante bonus pays Straight 1:1, Three of a Kind 4:1, Straight Flush 5:1 even if you fold. Pair Plus is independent: Pair 1:1, Flush 4:1, Straight 6:1, Three of a Kind 30:1, Straight Flush 40:1. 6-Card Bonus uses your three cards plus the dealer three: Three of a Kind 5:1, Straight 10:1, Flush 15:1, Full House 25:1, Four of a Kind 50:1, Straight Flush 200:1, Royal Flush 1,000:1.</p>' + F.helpFoot(api));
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
