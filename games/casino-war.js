(function () {
  var M = window.CasinoMath;
  var F = window.VEFloor;

  VE.register({
    id: 'casino-war',
    name: 'Casino War',
    note: 'War or surrender · Tie 10:1',
    available: true,
    order: 31,
    fresh: function () { return F.freshBase({ ante: 0, tie: 0, lastAnte: 500 }); },
    normalize: function (st) { return F.normalizeBase(st); },
    mount: function (api) {
      var slot = api.gs();
      var busy = false;
      var shoe = [];
      function canLeave() { return !slot.round && !slot.handpay && !busy; }
      function dealCard() { if (shoe.length < 10) shoe = M.makeShoe(6); return M.draw(shoe); }

      function body() {
        var r = slot.round;
        var html = '<div class="floor-status" id="floorStatus"></div>';
        html += '<div class="rules-strip">Higher card wins 1:1 · Tie: Go to War or Surrender half · Tie bet 10:1 · Second tie pays 2× war</div>';
        var stage = '<div class="card-hands"><div class="card-hand"><div class="hand-lab">DEALER</div><div class="hand-row">' + F.cardHtml(r && r.dealer, 'lg') + (r && r.warD ? F.cardHtml(r.warD, 'lg') : '') + '</div></div>';
        stage += '<div class="card-hand"><div class="hand-lab">PLAYER</div><div class="hand-row">' + F.cardHtml(r && r.player, 'lg') + (r && r.warP ? F.cardHtml(r.warP, 'lg') : '') + '</div></div></div>';
        var panel = '<div class="side-row"><div class="game-acts">'
          + F.spotBtn('w-spot', 'ante', 'ANTE · 1:1', slot.ante || 0, 'war-spot')
          + F.spotBtn('w-spot', 'tie', 'TIE · 10:1', slot.tieBet || 0, 'war-spot')
          + '</div><button type="button" class="side-info" data-act="w-side-info" aria-label="Side bets info">i</button></div>';
        html += F.splitPlay(stage, panel);
        return html;
      }
      function actions() {
        var r = slot.round;
        var html = F.rackHtml(slot.chip)
          + '<div class="felt-acts">'
          + '<button type="button" class="btn" data-act="w-ante">ANTE</button>'
          + '<button type="button" class="btn" data-act="w-tie">TIE BET</button>'
          + '<button type="button" class="btn" data-act="w-clear">CLEAR</button>'
          + '<button type="button" class="btn gold" data-act="w-deal">DEAL</button>'
          + '</div>';
        if (r && r.phase === 'war') {
          html += '<div class="game-acts"><button type="button" class="btn gold" data-act="w-war">GO TO WAR</button>'
            + '<button type="button" class="btn" data-act="w-surr">SURRENDER</button></div>';
        }
        return html;
      }
      function render() {
        if (!F.$('floorBody')) return;
        F.paintMeters(api, slot, (slot.ante || 0) + (slot.tieBet || 0), slot.lastWin);
        F.$('floorBody').className = 'floor-body card-table';
        F.$('floorBody').innerHTML = body();
        F.setActions(actions());
        bindTable();
        var st = F.$('floorStatus');
        if (st) st.textContent = slot.round && slot.round.phase === 'war' ? 'WAR OR SURRENDER' : 'PLACE ANTE';
      }
      function finish(payout, note, extraWager) {
        var wagered = (slot.round ? ((slot.round.ante || 0) + (slot.round.tie || 0) + (extraWager || 0)) : ((slot.ante || 0) + (slot.tieBet || 0)));
        slot.round = null;
        busy = false;
        var title = payout > wagered ? 'PAID ' + api.money(payout) : (payout === wagered && wagered ? 'PUSH — BET RETURNED' : (payout > 0 ? note + ' — PAID ' + api.money(payout) : 'HOUSE WINS'));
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
        var r = slot.round;
        if (!r) return;
        if (r.phase === 'war') surrender();
        else {
          var first = M.settleWar(r.player, r.dealer, { ante: r.ante, tie: r.tie });
          finish(first.payout, first.lines.join(' · '));
        }
      }

      function deal() {
        if (busy || slot.round || slot.handpay) return;
        var ante = slot.ante || 0;
        if (ante < 500) { api.toast('Minimum ante is $5.00'); return; }
        var wager = ante + (slot.tieBet || 0);
        var msg = F.takeBet(api, slot, wager);
        if (msg) { api.toast(msg); return; }
        busy = true;
        var player = dealCard(), dealer = dealCard();
        F.sndCard(api);
        var first = M.settleWar(player, dealer, { ante: ante, tie: slot.tieBet || 0 });
        slot.round = { player: player, dealer: dealer, ante: ante, tie: slot.tieBet || 0, phase: first.needWar ? 'war' : 'done', firstPay: first.payout };
        api.save(); render();
        if (!first.needWar) {
          api.wait(F.pace(api, 'reveal')).then(function () { finish(first.payout, first.lines.join(' · ')); });
        } else busy = false;
      }
      function goWar() {
        var r = slot.round;
        if (!r || r.phase !== 'war') return;
        var msg = F.takeBet(api, slot, r.ante);
        if (msg) { api.toast(msg); return; }
        dealCard(); dealCard(); dealCard();
        r.warP = dealCard();
        r.warD = dealCard();
        var s = M.settleWar(r.player, r.dealer, { ante: r.ante, tie: r.tie, war: r.ante }, r.warP, r.warD);
        finish(s.payout, s.lines.join(' · '), r.ante);
      }
      function surrender() {
        var r = slot.round;
        if (!r || r.phase !== 'war') return;
        var s = M.settleWar(r.player, r.dealer, { ante: r.ante, tie: r.tie, surrender: true }, { r: 1, s: 0 }, { r: 1, s: 1 });
        finish(s.payout, 'Surrender · half ante returned');
      }

      function placeSpot(id, cents) {
        if (slot.round) return;
        cents = cents || slot.chip;
        var table = (slot.ante || 0) + (slot.tieBet || 0);
        var current = id === 'ante' ? (slot.ante || 0) : (slot.tieBet || 0);
        var add = F.clampAdd(cents, slot.machine - table, F.SPOT_MAX, current, F.TABLE_MAX, table);
        if (!add) return;
        if (id === 'ante') slot.ante = (slot.ante || 0) + add;
        else slot.tieBet = (slot.tieBet || 0) + add;
        F.sndChip(api); api.save(); render();
      }
      function removeSpot(id) {
        if (slot.round) return;
        if (id === 'ante') slot.ante = 0; else slot.tieBet = 0;
        F.sndChip(api); api.save(); render();
      }
      function moveSpot(from, to) {
        if (slot.round || from === to) return;
        var n = from === 'ante' ? (slot.ante || 0) : (slot.tieBet || 0);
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

      F.$('stage').innerHTML = F.chrome('CASINO WAR');
      render();
      if (slot.handpay) F.openHandpay(api, slot, render);
      return {
        handleAct: function (act, el) {
          if (act === 'chip') { slot.chip = +el.dataset.cents; render(); return true; }
          if (act === 'w-ante') { placeSpot('ante', slot.chip); return true; }
          if (act === 'w-tie') { placeSpot('tie', slot.chip); return true; }
          if (act === 'w-spot') { placeSpot(el.dataset.id, slot.chip); return true; }
          if (act === 'w-clear') { slot.ante = 0; slot.tieBet = 0; render(); return true; }
          if (act === 'w-deal') { deal(); return true; }
          if (act === 'w-war') { goWar(); return true; }
          if (act === 'w-surr') { surrender(); return true; }
          if (act === 'w-side-info') {
            api.openSheet('<h2>SIDE BETS</h2>'
              + '<h3>TIE · 10:1</h3><p>Wins when your card and the dealer card have the same rank. Pays 10:1, whether you then go to war or surrender.</p>'
              + '<div class="acts"><button type="button" class="btn ghost" data-act="close">Close</button></div>');
            return true;
          }
          if (act === 'help') {
            api.openSheet('<h2>CASINO WAR</h2><p>One card each. Higher card wins even money. On a tie, Go to War by matching the ante: three cards burn, then one more card each. War win pays 1:1 on the war bet and pushes the original. A second tie pays a 2× bonus on the war bet. Surrender returns half the ante. Optional Tie bet pays 10:1.</p>' + F.helpFoot(api));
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
