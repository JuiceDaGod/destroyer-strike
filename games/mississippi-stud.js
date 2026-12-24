(function () {
  var P = window.PokerTablesMath;
  var M = window.CasinoMath;
  var F = window.VEFloor;

  VE.register({
    id: 'mississippi-stud',
    name: 'Mississippi Stud',
    note: '3rd / 4th / 5th Street · 1×–3×',
    available: true,
    order: 34,
    section: 'poker',
    fresh: function () { return F.freshBase({ ante: 0, bonus: 0 }); },
    normalize: function (st) { return F.normalizeBase(st); },
    mount: function (api) {
      var slot = api.gs();
      var busy = false;
      var shoe = [];
      function canLeave() { return !slot.round && !slot.handpay && !busy; }
      function dealCard() { if (shoe.length < 10) shoe = M.makeShoe(1); return M.draw(shoe); }
      function tableBet() { return (slot.ante || 0) + (slot.bonus || 0); }

      function body() {
        var r = slot.round;
        var html = '<div class="floor-status" id="floorStatus"></div>';
        html += '<div class="rules-strip">6s–10s push · Jacks or Better 1:1 · Two Pair 2:1 · Trips 3:1 · Straight 4:1 · Flush 6:1 · Full House 10:1 · Quads 40:1 · SF 100:1 · Royal 500:1</div>';
        html += '<div class="hand-lab">COMMUNITY</div><div class="hand-row">';
        for (var i = 0; i < 3; i++) html += F.cardHtml(r && i < r.shown ? r.community[i] : null, 'lg');
        html += '</div><div class="hand-lab">PLAYER</div><div class="hand-row">'
          + (r ? F.cardHtml(r.player[0], 'lg') + F.cardHtml(r.player[1], 'lg') : F.cardHtml(null, 'lg') + F.cardHtml(null, 'lg'))
          + '</div>';
        html += '<div class="side-row"><div class="game-acts">'
          + F.spotBtn('ms-spot', 'ante', 'ANTE', slot.ante || 0, 'tcp-spot')
          + F.spotBtn('ms-spot', 'bonus', '3-CARD BONUS · UP TO 50:1', slot.bonus || 0, 'tcp-spot')
          + '</div><button type="button" class="side-info" data-act="ms-info" aria-label="Side bets info">i</button></div>';
        return html;
      }
      function actions() {
        var r = slot.round;
        var html = F.rackHtml(slot.chip) + '<div class="felt-acts"><button type="button" class="btn" data-act="ms-clear">CLEAR</button>'
          + '<button type="button" class="btn gold" data-act="ms-deal">DEAL</button></div>';
        if (r && r.phase !== 'done') {
          html += '<div class="game-acts"><button type="button" class="btn gold" data-act="ms-raise" data-x="1">RAISE 1×</button>'
            + '<button type="button" class="btn gold" data-act="ms-raise" data-x="2">RAISE 2×</button>'
            + '<button type="button" class="btn gold" data-act="ms-raise" data-x="3">RAISE 3×</button>'
            + '<button type="button" class="btn" data-act="ms-fold">FOLD</button></div>';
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
        if (st) st.textContent = !r ? 'PLACE ANTE' : r.phase === 'third' ? '3RD STREET' : r.phase === 'fourth' ? '4TH STREET' : '5TH STREET';
      }
      function finish(folded) {
        var r = slot.round;
        r.shown = 3;
        var s = P.settleMississippi(r.player, r.community, { ante: r.ante, third: r.third, fourth: r.fourth, fifth: r.fifth, bonus: r.bonus, folded: folded });
        var wagered = r.ante + r.bonus + r.third + r.fourth + r.fifth;
        slot.round = null; busy = false;
        F.finishRound(api, slot, { payout: s.payout, wagered: wagered, detail: s.lines.join(' · '), note: s.lines.join(' · ') }, render);
      }
      function deal() {
        if (busy || slot.round || slot.handpay) return;
        if ((slot.ante || 0) < 500) { api.toast('Ante at least $5.00'); return; }
        var msg = F.takeBet(api, slot, tableBet());
        if (msg) { api.toast(msg); return; }
        shoe = M.makeShoe(1);
        slot.round = { player: [dealCard(), dealCard()], community: [dealCard(), dealCard(), dealCard()], ante: slot.ante, bonus: slot.bonus || 0, third: 0, fourth: 0, fifth: 0, shown: 0, phase: 'third' };
        F.sndCard(api); api.save(); render();
      }
      function raise(x) {
        var r = slot.round;
        if (!r) return;
        var add = r.ante * x;
        var msg = F.takeBet(api, slot, add);
        if (msg) { api.toast(msg); return; }
        if (r.phase === 'third') { r.third = add; r.shown = 1; r.phase = 'fourth'; }
        else if (r.phase === 'fourth') { r.fourth = add; r.shown = 2; r.phase = 'fifth'; }
        else { r.fifth = add; finish(false); return; }
        api.save(); render();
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
      function prepareCashOut() { if (slot.round) finish(true); }

      F.$('stage').innerHTML = F.chrome('MISSISSIPPI STUD');
      render();
      if (slot.handpay) F.openHandpay(api, slot, render);
      return {
        handleAct: function (act, el) {
          if (act === 'chip') { slot.chip = +el.dataset.cents; render(); return true; }
          if (act === 'ms-spot') { placeSpot(el.dataset.id, slot.chip); return true; }
          if (act === 'ms-clear') { slot.ante = 0; slot.bonus = 0; render(); return true; }
          if (act === 'ms-deal') { deal(); return true; }
          if (act === 'ms-raise') { raise(+el.dataset.x); return true; }
          if (act === 'ms-fold') { finish(true); return true; }
          if (act === 'ms-info') {
            api.openSheet('<h2>3-CARD BONUS</h2><p>Uses the three community cards. Mini Royal 50:1. Straight Flush 40:1. Three of a Kind 30:1. Straight 6:1. Flush 3:1. Pair 1:1.</p><div class="acts"><button type="button" class="btn ghost" data-act="close">Close</button></div>');
            return true;
          }
          if (act === 'help') {
            api.openSheet('<h2>MISSISSIPPI STUD</h2><p>Ante, then raise 1× to 3× or fold on 3rd, 4th, and 5th street. The paytable pays on every wager. Pair of 6s–10s pushes. Jacks or Better pays 1:1 up to Royal Flush 500:1.</p>' + F.helpFoot(api));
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
