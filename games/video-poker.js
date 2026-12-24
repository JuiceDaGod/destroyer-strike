(function () {
  var M = window.CasinoMath;
  var F = window.VEFloor;
  var DENOMS = [25, 100, 500];
  var NAMES = { job: 'Jacks or Better 9/6', bonus: 'Bonus Poker 8/5', deuces: 'Deuces Wild' };
  var LABELS = {
    royal: 'Royal Flush', fourDeuces: 'Four Deuces', wildRoyal: 'Wild Royal', five: 'Five of a Kind',
    straightFlush: 'Straight Flush', fourAces: 'Four Aces', fourLow: 'Four 2s-4s', four: 'Four of a Kind',
    full: 'Full House', flush: 'Flush', straight: 'Straight', three: 'Three of a Kind', twoPair: 'Two Pair', jacks: 'Jacks or Better'
  };

  VE.register({
    id: 'video-poker',
    name: 'Video Poker',
    note: 'Game King · JoB / Bonus / Deuces',
    available: true,
    order: 26,
    fresh: function () { return F.freshBase({ denom: 25, coins: 5, variant: 'job', held: [0, 0, 0, 0, 0], cards: [] }); },
    normalize: function (st) {
      return F.normalizeBase(st, function (s) {
        s.denom = DENOMS.indexOf(s.denom) === -1 ? 25 : s.denom;
        s.coins = Math.max(1, Math.min(5, s.coins || 5));
        s.variant = NAMES[s.variant] ? s.variant : 'job';
        s.held = s.held || [0, 0, 0, 0, 0];
        s.cards = s.cards || [];
      });
    },
    mount: function (api) {
      var slot = api.gs();
      var busy = false;
      var shoe = [];
      function canLeave() { return !slot.round && !slot.handpay && !busy; }
      function betCents() { return slot.denom * slot.coins; }

      function payRows() {
        var v = slot.variant;
        var keys = v === 'deuces'
          ? ['royal', 'fourDeuces', 'wildRoyal', 'five', 'straightFlush', 'four', 'full', 'flush', 'straight', 'three']
          : v === 'bonus'
            ? ['royal', 'straightFlush', 'fourAces', 'fourLow', 'four', 'full', 'flush', 'straight', 'three', 'twoPair', 'jacks']
            : ['royal', 'straightFlush', 'four', 'full', 'flush', 'straight', 'three', 'twoPair', 'jacks'];
        return '<table class="vp-pay"><tr><th>HAND</th>' + [1, 2, 3, 4, 5].map(function (c) { return '<th>' + c + '</th>'; }).join('') + '</tr>'
          + keys.map(function (k) {
            var hit = slot.lastHand === k ? ' class="hit"' : '';
            return '<tr' + hit + '><td>' + (LABELS[k] || k) + '</td>' + [1, 2, 3, 4, 5].map(function (c) {
              return '<td>' + M.videoPokerCredits(v, k, c) + '</td>';
            }).join('') + '</tr>';
          }).join('') + '</table>';
      }

      function body() {
        var html = '<div class="floor-status" id="floorStatus"></div>';
        var stage = payRows() + '<div class="hand-row">';
        for (var i = 0; i < 5; i++) {
          var c = slot.cards[i];
          stage += '<button type="button" class="vp-card" data-act="vp-hold" data-i="' + i + '">'
            + F.cardHtml(c, 'lg' + (slot.held[i] ? ' held' : ''))
            + (slot.held[i] ? '<span class="held-banner">HELD</span>' : '')
            + '</button>';
        }
        stage += '</div><div class="rules-strip">Royal Flush pays 4,000 credits at 5 coins · Tap a card to HOLD</div>';
        var panel = '<div class="game-acts">'
          + '<button type="button" class="btn" data-act="vp-var">'+ NAMES[slot.variant] + '</button>'
          + '<button type="button" class="btn" data-act="vp-den">' + api.money(slot.denom) + '</button>'
          + '<button type="button" class="btn" data-act="vp-coin">BET ' + slot.coins + '</button>'
          + '</div>'
          + '<div class="bet-spot' + (betCents() ? ' on' : '') + '"><span class="spot-lab">WAGER</span>' + F.betChip(betCents()) + '</div>';
        html += F.splitPlay(stage, panel);
        return html;
      }
      function actions() {
        return '<div class="felt-acts">'
          + '<button type="button" class="btn gold" data-act="vp-deal">' + (slot.round ? 'DRAW' : 'DEAL') + '</button>'
          + '<button type="button" class="btn" data-act="vp-max">MAX BET</button>'
          + '</div>';
      }
      function render() {
        if (!F.$('floorBody')) return;
        F.paintMeters(api, slot, betCents(), slot.lastWin);
        F.$('floorBody').className = 'floor-body navy vp-cab card-table';
        F.$('floorBody').innerHTML = body();
        F.setActions(actions());
        var st = F.$('floorStatus');
        if (st) st.textContent = slot.round ? 'HOLD AND DRAW' : (slot.machine < betCents() ? 'INSERT MONEY' : 'DEAL');
      }

      function prepareCashOut() {
        if (slot.round) draw();
      }

      function deal() {
        if (busy || slot.handpay) return;
        if (slot.round) { draw(); return; }
        var msg = F.takeBet(api, slot, betCents());
        if (msg) { api.toast(msg); return; }
        shoe = M.makeShoe(1);
        slot.cards = [M.draw(shoe), M.draw(shoe), M.draw(shoe), M.draw(shoe), M.draw(shoe)];
        slot.held = [0, 0, 0, 0, 0];
        slot.round = { phase: 'hold' };
        slot.lastHand = '';
        F.sndCard(api);
        api.save(); render();
      }
      function draw() {
        if (!slot.round || busy) return;
        busy = true;
        for (var i = 0; i < 5; i++) if (!slot.held[i]) slot.cards[i] = M.draw(shoe);
        F.sndCard(api);
        var hand = M.evaluateVideoPoker(slot.variant, slot.cards);
        var credits = M.videoPokerCredits(slot.variant, hand, slot.coins);
        var pay = credits * slot.denom;
        slot.lastHand = hand;
        slot.round = null;
        busy = false;
        var wagered = betCents();
        var title = pay > 0 ? ((LABELS[hand] || 'WIN').toUpperCase() + ' — PAID ' + api.money(pay)) : 'NO WIN — HOUSE WINS';
        F.finishRound(api, slot, {
          payout: pay,
          wagered: wagered,
          title: title,
          detail: (LABELS[hand] || 'No winning hand') + ' · ' + credits + ' credits × ' + api.money(slot.denom),
          note: (LABELS[hand] || 'No win') + ' ' + credits + ' cr'
        }, render);
        var st = F.$('floorStatus');
        if (st) st.textContent = (LABELS[hand] || 'NO WIN') + (pay ? ' · ' + api.money(pay) : '');
      }

      F.$('stage').innerHTML = F.chrome('VIDEO POKER');
      render();
      if (slot.handpay) F.openHandpay(api, slot, render);
      return {
        handleAct: function (act, el) {
          if (act === 'vp-hold') {
            if (!slot.round) return true;
            var i = +el.dataset.i;
            slot.held[i] = slot.held[i] ? 0 : 1;
            api.sndClick(); api.save(); render(); return true;
          }
          if (act === 'vp-deal') { deal(); return true; }
          if (act === 'vp-var') {
            if (slot.round) return true;
            slot.variant = slot.variant === 'job' ? 'bonus' : slot.variant === 'bonus' ? 'deuces' : 'job';
            api.save(); render(); return true;
          }
          if (act === 'vp-den') {
            if (slot.round) return true;
            slot.denom = DENOMS[(DENOMS.indexOf(slot.denom) + 1) % DENOMS.length];
            slot.coins = M.clampStep(slot.coins, 5, slot.denom, slot.machine) || 1;
            api.save(); render(); return true;
          }
          if (act === 'vp-coin') {
            if (slot.round) return true;
            var next = slot.coins === 5 ? 1 : slot.coins + 1;
            slot.coins = M.clampStep(next, 5, slot.denom, slot.machine) || 1;
            api.save(); render(); return true;
          }
          if (act === 'vp-max') { if (!slot.round) { slot.coins = M.clampStep(5, 5, slot.denom, slot.machine) || 1; deal(); } return true; }
          if (act === 'help') {
            api.openSheet('<h2>VIDEO POKER</h2><p>Game King cabinet. Jacks or Better 9/6, Bonus Poker 8/5, and Deuces Wild. Denominations 25¢, $1, and $5. One to five coins. A royal flush at max bet pays 4,000 credits.</p>' + F.helpFoot(api));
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
        shutdown: function () { var s = F.$('stage'); if (s) s.innerHTML = ''; }
      };
    }
  });
})();
