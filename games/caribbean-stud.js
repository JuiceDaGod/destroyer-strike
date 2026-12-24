(function () {
  var P = window.PokerTablesMath;
  var M = window.CasinoMath;
  var F = window.VEFloor;

  VE.register({
    id: 'caribbean-stud',
    name: 'Caribbean Stud Poker',
    note: 'Ante · Call 2× · Ace-King',
    available: true,
    order: 36,
    section: 'poker',
    fresh: function () { return F.freshBase({ ante: 0, prog: 0, jackpot: 1000000 }); },
    normalize: function (st) { return F.normalizeBase(st, function (s) { s.jackpot = s.jackpot || 1000000; }); },
    mount: function (api) {
      var slot = api.gs();
      var busy = false;
      var shoe = [];
      function canLeave() { return !slot.round && !slot.handpay && !busy; }
      function dealCard() { if (shoe.length < 12) shoe = M.makeShoe(1); return M.draw(shoe); }
      function tableBet() { return (slot.ante || 0) + (slot.prog || 0); }

      function body() {
        var r = slot.round;
        var html = '<div class="floor-status" id="floorStatus"></div>';
        html += '<div class="rules-strip">Call pays Pair 1:1 · Two Pair 2:1 · Trips 3:1 · Straight 4:1 · Flush 5:1 · Full House 7:1 · Quads 20:1 · SF 50:1 · Royal 100:1 · Dealer qualifies Ace-King</div>';
        html += '<div class="jp-meter">PROGRESSIVE ' + api.money(slot.jackpot || 1000000) + '</div>';
        html += '<div class="hand-lab">DEALER</div><div class="hand-row">';
        if (r && r.showDealer) html += r.dealer.map(function (c) { return F.cardHtml(c, 'lg'); }).join('');
        else if (r) html += F.cardHtml(r.dealer[0], 'lg') + F.cardHtml(null, 'lg') + F.cardHtml(null, 'lg') + F.cardHtml(null, 'lg') + F.cardHtml(null, 'lg');
        else html += F.cardHtml(null, 'lg') + F.cardHtml(null, 'lg') + F.cardHtml(null, 'lg') + F.cardHtml(null, 'lg') + F.cardHtml(null, 'lg');
        html += '</div><div class="hand-lab">PLAYER</div><div class="hand-row">'
          + (r ? r.player.map(function (c) { return F.cardHtml(c, 'lg'); }).join('') : F.cardHtml(null, 'lg') + F.cardHtml(null, 'lg') + F.cardHtml(null, 'lg') + F.cardHtml(null, 'lg') + F.cardHtml(null, 'lg'))
          + '</div>';
        html += '<div class="side-row"><div class="game-acts">'
          + F.spotBtn('cs-spot', 'ante', 'ANTE · 1:1', slot.ante || 0, 'tcp-spot')
          + F.spotBtn('cs-spot', 'prog', 'PROGRESSIVE $1', slot.prog || 0, 'tcp-spot')
          + '</div><button type="button" class="side-info" data-act="cs-info" aria-label="Side bets info">i</button></div>';
        return html;
      }
      function actions() {
        var r = slot.round;
        var html = F.rackHtml(slot.chip) + '<div class="felt-acts"><button type="button" class="btn" data-act="cs-clear">CLEAR</button>'
          + '<button type="button" class="btn gold" data-act="cs-deal">DEAL</button></div>';
        if (r && r.phase === 'decide') {
          html += '<div class="game-acts"><button type="button" class="btn gold" data-act="cs-call">CALL 2×</button>'
            + '<button type="button" class="btn" data-act="cs-fold">FOLD</button></div>';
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
        if (st) st.textContent = slot.round ? 'CALL OR FOLD' : 'PLACE ANTE';
      }
      function finish(folded, callAmt) {
        var r = slot.round;
        r.showDealer = true;
        var s = P.settleCaribbean(r.player, r.dealer, { ante: r.ante, call: callAmt || 0, prog: r.prog, folded: folded }, slot.jackpot);
        if (r.prog) slot.jackpot = Math.max(1000000, (slot.jackpot || 1000000) + Math.round(r.prog * 0.7) - (s.player.name === 'royal' ? slot.jackpot : 0));
        var wagered = r.ante + r.prog + (callAmt || 0);
        slot.round = null; busy = false;
        F.finishRound(api, slot, { payout: s.payout, wagered: wagered, detail: s.lines.join(' · '), note: s.lines.join(' · ') }, render);
      }
      function deal() {
        if (busy || slot.round || slot.handpay) return;
        if ((slot.ante || 0) < 500) { api.toast('Ante at least $5.00'); return; }
        var msg = F.takeBet(api, slot, tableBet());
        if (msg) { api.toast(msg); return; }
        shoe = M.makeShoe(1);
        slot.round = { player: [dealCard(), dealCard(), dealCard(), dealCard(), dealCard()], dealer: [dealCard(), dealCard(), dealCard(), dealCard(), dealCard()], ante: slot.ante, prog: slot.prog || 0, phase: 'decide', showDealer: false };
        F.sndCard(api); api.save(); render();
      }
      function call() {
        var r = slot.round;
        if (!r) return;
        var add = r.ante * 2;
        var msg = F.takeBet(api, slot, add);
        if (msg) { api.toast(msg); return; }
        finish(false, add);
      }
      function placeSpot(id, cents) {
        if (slot.round) return;
        if (id === 'prog') cents = 100;
        var current = slot[id] || 0;
        var add = F.clampAdd(cents || slot.chip, slot.machine - tableBet(), id === 'prog' ? 100 : F.SPOT_MAX, current, F.TABLE_MAX, tableBet());
        if (!add) return;
        slot[id] = current + add;
        F.sndChip(api); api.save(); render();
      }
      function removeSpot(id) { if (slot.round) return; slot[id] = 0; render(); }
      function bindTable() {
        F.bindChips({ kind: 'spots', canBet: function () { return !slot.round && !slot.handpay; }, chip: function () { return slot.chip; }, place: placeSpot, move: function (a, b) { var n = slot[a] || 0; removeSpot(a); placeSpot(b, n); }, remove: removeSpot });
      }
      function prepareCashOut() { if (slot.round) finish(true, 0); }

      F.$('stage').innerHTML = F.chrome('CARIBBEAN STUD');
      render();
      if (slot.handpay) F.openHandpay(api, slot, render);
      return {
        handleAct: function (act, el) {
          if (act === 'chip') { slot.chip = +el.dataset.cents; render(); return true; }
          if (act === 'cs-spot') { placeSpot(el.dataset.id, slot.chip); return true; }
          if (act === 'cs-clear') { slot.ante = 0; slot.prog = 0; render(); return true; }
          if (act === 'cs-deal') { deal(); return true; }
          if (act === 'cs-call') { call(); return true; }
          if (act === 'cs-fold') { finish(true, 0); return true; }
          if (act === 'cs-info') {
            api.openSheet('<h2>PROGRESSIVE JACKPOT</h2><p>$1 side bet. Royal Flush wins 100% of the meter. Straight Flush wins 10%. Four of a Kind $500. Full House $100. Flush $50.</p><div class="acts"><button type="button" class="btn ghost" data-act="close">Close</button></div>');
            return true;
          }
          if (act === 'help') {
            api.openSheet('<h2>CARIBBEAN STUD</h2><p>Ante, then Call for twice the ante or Fold. Dealer qualifies with Ace-King or better. If the dealer does not qualify, Ante pays 1:1 and Call pushes. Call pays the Caribbean Stud paytable up to Royal Flush 100:1.</p>' + F.helpFoot(api));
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
