/* Shared blackjack table. Classic and Free Bet register through this mount. */
(function () {
  var M = window.CasinoMath;
  var F = window.VEFloor;

  function mountTable(api, cfg) {
    var slot = api.gs();
    var busy = false;
    var shoe = [];

    function ensureShoe() {
      if (!shoe.length || shoe.length < 40) shoe = M.makeShoe(6);
    }
    function dealCard() { ensureShoe(); return M.draw(shoe); }
    function setStatus(msg) { var el = F.$('floorStatus'); if (el) el.textContent = msg; }
    function canLeave() { return !slot.round && !slot.handpay && !busy; }

    function html() {
      return F.chrome(cfg.title)
        .replace('id="floorBody"', 'id="floorBody" class="floor-body"');
    }

    function body() {
      var r = slot.round;
      var show = r || slot.lastShow;
      var dealer = show ? show.dealer : [];
      var hide = r && r.phase !== 'settle' && r.phase !== 'dealer';
      var hands = show ? show.hands : [];
      var html = '<div class="floor-status" id="floorStatus"></div>'
        + '<div class="rules-strip">' + cfg.rules + '</div>';
      var stage = '<div class="card-hands"><div class="card-hand"><div class="hand-lab">DEALER' + (show && dealer.length ? ' · ' + (hide ? M.bjValue([dealer[0]]).total + ' +' : M.bjValue(dealer).total) : '') + '</div>'
        + '<div class="hand-row" id="dealerHand">';
      if (!show) stage += F.cardHtml(null, 'lg') + F.cardHtml(null, 'lg');
      else {
        stage += F.cardHtml(dealer[0], 'lg');
        stage += hide ? F.cardHtml(null, 'lg') : dealer.slice(1).map(function (c) { return F.cardHtml(c, 'lg'); }).join('');
      }
      stage += '</div></div>';
      if (r && r.push22) stage += '<div class="callout">PUSH 22</div>';
      hands.forEach(function (h, i) {
        var v = M.bjValue(h.cards);
        stage += '<div class="card-hand"><div class="hand-lab">HAND ' + (i + 1) + ' · ' + v.total + (h.freeSplit ? ' <span class="lammer">FREE BET</span>' : '') + (h.freeDouble ? ' <span class="lammer">FREE DOUBLE</span>' : '') + (r && r.active === i && r.phase === 'play' ? ' · PLAYING' : '') + '</div>';
        stage += '<div class="hand-row">' + h.cards.map(function (c) { return F.cardHtml(c, 'lg'); }).join('') + '</div></div>';
      });
      if (!show) {
        stage += '<div class="card-hand"><div class="hand-lab">PLAYER</div><div class="hand-row">' + F.cardHtml(null, 'lg') + F.cardHtml(null, 'lg') + '</div></div>';
      }
      stage += '</div>';
      var wager = r ? r.wagered : (slot.pendingBet || 0);
      var sides = slot.sides || {};
      var panel = '<div class="bet-spot bj-spot' + (wager ? ' on' : '') + '" data-act="bj-spot" data-id="main" data-dnd-spot="main" data-dnd-label="PLAYER BET"><span class="spot-lab">PLAYER BET · 3:2 · TABLE $5–$500</span>' + F.betChip(r ? r.bet : (slot.pendingBet || 0), 'main') + '</div>'
        + '<div class="side-row"><div class="game-acts">'
        + F.spotBtn('bj-spot', 'perfect', 'PERFECT PAIRS · UP TO 25:1', r ? (r.perfect || 0) : (sides.perfect || 0))
        + F.spotBtn('bj-spot', 'plus3', '21+3 · UP TO 100:1', r ? (r.plus3 || 0) : (sides.plus3 || 0))
        + (cfg.freeBet ? F.spotBtn('bj-spot', 'pot', 'POT OF GOLD · UP TO 1,000:1', r ? (r.pot || 0) : (sides.pot || 0)) : '')
        + '</div><button type="button" class="side-info" data-act="bj-side-info" aria-label="Side bets info">i</button></div>';
      if (r && r.phase === 'insurance') {
        panel += '<div class="game-acts"><button type="button" class="btn gold" data-act="bj-ins">INSURANCE</button>'
          + '<button type="button" class="btn" data-act="bj-noins">NO INSURANCE</button></div>';
      }
      html += F.splitPlay(stage, panel);
      return html;
    }

    function actions() {
      var r = slot.round;
      return F.rackHtml(slot.chip)
        + '<div class="felt-acts">'
        + '<button type="button" class="btn" data-act="bj-clear"' + (r ? ' disabled' : '') + '>CLEAR</button>'
        + '<button type="button" class="btn" data-act="bj-rebet"' + (r ? ' disabled' : '') + '>REBET</button>'
        + '<button type="button" class="btn gold" data-act="bj-deal"' + (r ? ' disabled' : '') + '>DEAL</button>'
        + '<button type="button" class="btn" data-act="bj-hit"' + (!(r && r.phase === 'play') ? ' disabled' : '') + '>HIT</button>'
        + '<button type="button" class="btn" data-act="bj-stand"' + (!(r && r.phase === 'play') ? ' disabled' : '') + '>STAND</button>'
        + '<button type="button" class="btn" data-act="bj-double"' + (!canDouble() ? ' disabled' : '') + '>DOUBLE</button>'
        + '<button type="button" class="btn" data-act="bj-split"' + (!canSplit() ? ' disabled' : '') + '>SPLIT</button>'
        + '<button type="button" class="btn" data-act="bj-ins"' + (!(r && r.phase === 'insurance') ? ' disabled' : '') + '>INSURE</button>'
        + '</div>';
    }

    function active() {
      var r = slot.round;
      return r && r.hands[r.active];
    }
    function canDouble() {
      var r = slot.round, h = active();
      if (!r || r.phase !== 'play' || !h || h.done || h.cards.length !== 2) return false;
      if (cfg.freeBet && M.canFreeDouble(h.cards)) return true;
      return slot.machine >= r.bet;
    }
    function canSplit() {
      var r = slot.round, h = active();
      if (!r || r.phase !== 'play' || !h || h.cards.length !== 2 || !M.isPair(h.cards)) return false;
      if (r.hands.length >= cfg.maxHands) return false;
      if (cfg.freeBet && M.canFreeSplit(h.cards)) return true;
      return slot.machine >= r.bet;
    }

    function render() {
      if (!F.$('floorBody')) return;
      var sideNow = slot.sides || {};
      F.paintMeters(api, slot, slot.round ? slot.round.wagered : ((slot.pendingBet || 0) + (sideNow.perfect || 0) + (sideNow.plus3 || 0) + (sideNow.pot || 0)), slot.lastWin);
      F.$('floorBody').className = 'floor-body card-table';
      F.$('floorBody').innerHTML = body();
      F.setActions(actions());
      bindTable();
      if (slot.handpay) setStatus('HAND PAY');
      else if (!slot.round) setStatus(slot.machine < 500 ? 'INSERT MONEY' : 'PLACE A BET');
      else if (slot.round.phase === 'insurance') setStatus('INSURANCE?');
      else if (slot.round.phase === 'play') setStatus('HIT, STAND, DOUBLE, OR SPLIT');
      else setStatus(slot.round.message || 'DEALING');
    }

    function finishIfReady() {
      var r = slot.round;
      if (!r) return;
      var next = r.hands.findIndex(function (h) { return !h.done; });
      if (next !== -1) { r.active = next; api.save(); render(); return; }
      playDealer();
    }

    function playDealer() {
      var r = slot.round;
      r.phase = 'dealer';
      busy = true;
      render();
      var step = function () {
        if (!slot.round) { busy = false; return; }
        if (M.dealerShouldHit(r.dealer, true) && !r.hands.every(function (h) { return M.bjValue(h.cards).bust || (M.isBlackjack(h.cards) && !h.fromSplit); })) {
          r.dealer.push(dealCard());
          F.sndCard(api);
          api.save();
          render();
          api.wait(F.pace(api, 'deal')).then(step);
          return;
        }
        settleRound();
      };
      api.wait(F.pace(api, 'reveal')).then(step);
    }

    function settleRound() {
      var r = slot.round;
      var dv = M.bjValue(r.dealer);
      r.push22 = !!(cfg.freeBet && dv.total === 22);
      r.phase = 'settle';
      var payout = 0;
      var notes = [];
      if (r.insurance) {
        if (M.isBlackjack(r.dealer)) { payout += r.insurance * 3; notes.push('Insurance'); }
      }
      r.hands.forEach(function (h) {
        var s = M.settleBjHand(h.cards, r.dealer, {
          bet: r.bet, doubled: h.doubled, freeDouble: h.freeDouble, freeSplit: h.freeSplit,
          fromSplit: h.fromSplit, push22: cfg.freeBet
        });
        h.result = s;
        payout += s.payout;
        notes.push(s.note);
      });
      if (r.perfect) {
        var pp = M.perfectPairsPay(r.hands[0].cards);
        if (pp) { payout += r.perfect + r.perfect * pp; notes.push('Perfect Pairs ' + pp + ':1'); }
      }
      if (r.plus3) {
        var t3 = M.twentyOnePlusThree(r.hands[0].cards, r.dealer[0]);
        if (t3) { payout += r.plus3 + r.plus3 * t3; notes.push('21+3 ' + t3 + ':1'); }
      }
      if (r.pot) {
        var pg = M.potOfGoldPay(r.lammers || 0);
        if (pg) { payout += r.pot + r.pot * pg; notes.push('Pot of Gold ' + pg + ':1'); }
      }
      r.message = notes.join(' · ');
      slot.lastShow = { dealer: r.dealer.slice(), hands: r.hands.map(function (h) { return { cards: h.cards.slice(), freeSplit: h.freeSplit, freeDouble: h.freeDouble }; }) };
      slot.round = null;
      slot.lastBet = r.bet;
      busy = false;
      var wagered = r.wagered || r.bet;
      var title;
      if (payout > wagered) title = (r.hands.some(function (h) { return M.isBlackjack(h.cards) && !h.fromSplit; }) ? 'BLACKJACK — PAID ' : 'PAID ') + api.money(payout);
      else if (payout === wagered) title = 'PUSH — BET RETURNED';
      else title = payout > 0 ? 'PAID ' + api.money(payout) : 'DEALER WINS';
      F.finishRound(api, slot, {
        payout: payout,
        wagered: wagered,
        title: title,
        detail: (r.push22 ? 'PUSH 22 · ' : '') + r.message + ' · Dealer ' + dv.total + (r.insurance ? ' · Insurance ' + api.money(r.insurance) : ''),
        note: cfg.title + ' ' + api.money(payout)
      }, render);
      setStatus((r.push22 ? 'PUSH 22 · ' : '') + r.message + ' · ' + api.money(payout));
    }

    function afterDeal() {
      var r = slot.round;
      if (r.dealer[0].r === 1 && !cfg.freeBet) {
        r.phase = 'insurance';
        api.save(); render();
        return;
      }
      peekOrPlay();
    }
    function peekOrPlay() {
      var r = slot.round;
      if (M.isBlackjack(r.dealer) || r.hands.every(function (h) { return M.isBlackjack(h.cards); })) {
        r.hands.forEach(function (h) { h.done = true; });
        settleRound();
        return;
      }
      r.hands.forEach(function (h) { if (M.isBlackjack(h.cards)) h.done = true; });
      r.phase = 'play';
      r.active = r.hands.findIndex(function (h) { return !h.done; });
      if (r.active < 0) { settleRound(); return; }
      api.save(); render();
    }

    function prepareCashOut() {
      var r = slot.round;
      if (!r || busy && r.phase === 'deal') {
        if (!r) return;
      }
      if (!slot.round) return;
      r = slot.round;
      r.hands.forEach(function (h) { h.done = true; });
      while (M.dealerShouldHit(r.dealer, true) && !r.hands.every(function (h) { return M.bjValue(h.cards).bust; })) {
        r.dealer.push(dealCard());
      }
      busy = false;
      settleRound();
    }

    function sideBag() {
      slot.sides = slot.sides || { perfect: 0, plus3: 0, pot: 0 };
      return slot.sides;
    }
    function spotAmt(id) {
      if (id === 'main') return slot.pendingBet || 0;
      return sideBag()[id] || 0;
    }
    function pendingTotal() {
      var sides = slot.sides || {};
      return (slot.pendingBet || 0) + (sides.perfect || 0) + (sides.plus3 || 0) + (sides.pot || 0);
    }
    function placeSpot(id, cents) {
      if (slot.round) return;
      cents = cents || slot.chip;
      var spotMax = id === 'main' ? 50000 : F.SPOT_MAX;
      var add = F.clampAdd(cents, slot.machine - pendingTotal(), spotMax, spotAmt(id), F.TABLE_MAX, pendingTotal());
      if (!add) return;
      if (id === 'main') slot.pendingBet = (slot.pendingBet || 0) + add;
      else sideBag()[id] = (sideBag()[id] || 0) + add;
      F.sndChip(api); api.save(); render();
    }
    function removeSpot(id) {
      if (slot.round) return;
      if (id === 'main') slot.pendingBet = 0;
      else sideBag()[id] = 0;
      F.sndChip(api); api.save(); render();
    }
    function moveSpot(from, to) {
      if (slot.round || from === to) return;
      var n = spotAmt(from);
      if (!n) return;
      if (from === 'main') slot.pendingBet = 0; else sideBag()[from] = 0;
      if (to === 'main') slot.pendingBet = (slot.pendingBet || 0) + n; else sideBag()[to] = (sideBag()[to] || 0) + n;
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

    function deal() {
      if (slot.round || slot.handpay || busy) return;
      var bet = slot.pendingBet | 0;
      var sides = slot.sides || {};
      if (bet < 500) { api.toast('Minimum bet is $5.00'); return; }
      if (bet > 50000) { api.toast('Maximum bet is $500.00'); return; }
      var sideWager = (sides.perfect || 0) + (sides.plus3 || 0) + (sides.pot || 0);
      var msg = F.takeBet(api, slot, bet + sideWager);
      if (msg) { api.toast(msg); return; }
      busy = true;
      ensureShoe();
      slot.round = {
        bet: bet, wagered: bet + sideWager, insurance: 0, phase: 'deal', active: 0, push22: false, lammers: 0,
        perfect: sides.perfect || 0, plus3: sides.plus3 || 0, pot: sides.pot || 0,
        dealer: [], hands: [{ cards: [], done: false, doubled: false, freeDouble: false, freeSplit: false, fromSplit: false }]
      };
      api.save();
      render();
      var r = slot.round;
      var seq = [
        function () { r.hands[0].cards.push(dealCard()); },
        function () { r.dealer.push(dealCard()); },
        function () { r.hands[0].cards.push(dealCard()); },
        function () { r.dealer.push(dealCard()); }
      ];
      var i = 0;
      var tick = function () {
        if (!slot.round) { busy = false; return; }
        if (i < seq.length) {
          seq[i++]();
          F.sndCard(api);
          api.save(); render();
          api.wait(F.pace(api, 'deal')).then(tick);
          return;
        }
        busy = false;
        afterDeal();
      };
      tick();
    }

    function hit() {
      var r = slot.round, h = active();
      if (!r || r.phase !== 'play' || !h || busy) return;
      h.cards.push(dealCard());
      F.sndCard(api);
      if (M.bjValue(h.cards).total >= 21) h.done = true;
      api.save(); render();
      if (h.done) finishIfReady();
    }
    function stand() {
      var h = active();
      if (!slot.round || slot.round.phase !== 'play' || !h) return;
      h.done = true;
      api.save();
      finishIfReady();
    }
    function dbl() {
      var r = slot.round, h = active();
      if (!canDouble()) return;
      var free = cfg.freeBet && M.canFreeDouble(h.cards);
      if (!free) {
        var msg = F.takeBet(api, slot, r.bet);
        if (msg) { api.toast(msg); return; }
        r.wagered += r.bet;
      }
      h.doubled = true;
      h.freeDouble = free;
      if (free) r.lammers = (r.lammers || 0) + 1;
      h.cards.push(dealCard());
      h.done = true;
      F.sndCard(api);
      api.save(); render();
      finishIfReady();
    }
    function split() {
      var r = slot.round, h = active();
      if (!canSplit()) return;
      var free = cfg.freeBet && M.canFreeSplit(h.cards);
      if (!free) {
        var msg = F.takeBet(api, slot, r.bet);
        if (msg) { api.toast(msg); return; }
        r.wagered += r.bet;
      }
      var moved = h.cards.pop();
      h.fromSplit = true;
      if (free) r.lammers = (r.lammers || 0) + 1;
      var nh = { cards: [moved], done: false, doubled: false, freeDouble: false, freeSplit: free, fromSplit: true };
      h.cards.push(dealCard());
      nh.cards.push(dealCard());
      if (h.cards[0].r === 1) { h.done = true; nh.done = true; }
      r.hands.splice(r.active + 1, 0, nh);
      F.sndCard(api);
      api.save(); render();
      if (h.done) finishIfReady();
    }

    F.$('stage').innerHTML = html();
    render();
    if (slot.handpay) F.openHandpay(api, slot, render);

    return {
      handleAct: function (act, el) {
        if (act === 'chip') { slot.chip = +el.dataset.cents; F.sndChip(api); api.save(); render(); return true; }
        if (act === 'bj-spot') { placeSpot(el.dataset.id, slot.chip); return true; }
        if (act === 'bj-clear') { slot.pendingBet = 0; slot.sides = { perfect: 0, plus3: 0, pot: 0 }; api.save(); render(); return true; }
        if (act === 'bj-rebet') { slot.pendingBet = 0; placeSpot('main', slot.lastBet || 500); return true; }
        if (act === 'bj-deal') { deal(); return true; }
        if (act === 'bj-hit') { hit(); return true; }
        if (act === 'bj-stand') { stand(); return true; }
        if (act === 'bj-double') { dbl(); return true; }
        if (act === 'bj-split') { split(); return true; }
        if (act === 'bj-ins') {
          var r = slot.round;
          if (!r || r.phase !== 'insurance') return true;
          var half = Math.floor(r.bet / 2);
          var msg = F.takeBet(api, slot, half);
          if (msg) { api.toast(msg); return true; }
          r.insurance = half; r.wagered += half;
          peekOrPlay(); return true;
        }
        if (act === 'bj-noins') { if (slot.round && slot.round.phase === 'insurance') peekOrPlay(); return true; }
        if (act === 'bj-side-info') {
          api.openSheet('<h2>SIDE BETS</h2>'
            + '<h3>PERFECT PAIRS · UP TO 25:1</h3><p>Wins when your first two cards are a pair. Mixed pair 6:1. Colored pair 12:1. Perfect pair, same rank and suit, 25:1.</p>'
            + '<h3>21+3 · UP TO 100:1</h3><p>Uses your first two cards plus the dealer upcard. Flush 5:1. Straight 10:1. Three of a kind 30:1. Straight flush 40:1. Suited three of a kind 100:1.</p>'
            + (cfg.freeBet ? '<h3>POT OF GOLD · UP TO 1,000:1</h3><p>Pays from the Free Bet gold lammers earned this round. 1 lammer 3:1. 2 lammers 12:1. 3 lammers 30:1. 4 lammers 60:1. 5 lammers 100:1. 6 lammers 300:1. 7 or more lammers 1,000:1.</p>' : '')
            + '<div class="acts"><button type="button" class="btn ghost" data-act="close">Close</button></div>');
          return true;
        }
        if (act === 'help') {
          api.openSheet('<h2>' + cfg.title.toUpperCase() + '</h2><p>' + cfg.help + '</p>' + F.helpFoot(api));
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
        shutdown: function () {
        if (window.VEChipDnd) VEChipDnd.clear();
        var stage = F.$('stage');
        if (stage) stage.innerHTML = '';
      }
    };
  }

  window.VEBlackjack = { mountTable: mountTable };
})();
