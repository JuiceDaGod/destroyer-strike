/* IGT Game King-style Multi-Hand Video Poker.
   Deal → Hold → Draw always reveals face-up cards. The remaining 47-card
   decks live on the saved round so a remount cannot blank the hand. */
(function () {
  var M = window.CasinoMath;
  var F = window.VEFloor;
  var DENOMS = [1, 5, 25, 100, 500];
  var HANDS = M.VP_HANDS || [1, 3, 5, 10, 25, 50, 100];
  var NAMES = {
    job: 'Jacks or Better 9/6',
    bonus: 'Bonus Poker 8/5',
    ddb: 'Double Double Bonus 9/6',
    deuces: 'Deuces Wild NSUD'
  };
  var ORDER = ['job', 'bonus', 'ddb', 'deuces'];
  var LABELS = {
    royal: 'Royal Flush', fourDeuces: 'Four Deuces', wildRoyal: 'Wild Royal', five: 'Five of a Kind',
    straightFlush: 'Straight Flush', fourAcesKicker: 'Four Aces + 2/3/4', fourLowKicker: 'Four 2s-4s + A-4',
    fourAces: 'Four Aces', fourLow: 'Four 2s-4s', four: 'Four of a Kind',
    full: 'Full House', flush: 'Flush', straight: 'Straight', three: 'Three of a Kind',
    twoPair: 'Two Pair', jacks: 'Jacks or Better', none: 'No Win'
  };

  function copyCard(c) { return c ? { r: c.r, s: c.s } : null; }
  function copyHand(cards) { return (cards || []).map(copyCard); }
  function cardKey(c) { return c ? (c.r + ':' + c.s) : ''; }
  function faceUp(c) { return !!(c && c.r && c.s != null); }

  VE.register({
    id: 'video-poker',
    name: 'Multi-Hand Video Poker',
    note: 'Game King · 1–100 Play',
    available: true,
    order: 26,
    section: 'poker',
    fresh: function () {
      return F.freshBase({
        denom: 25, coins: 5, variant: 'job', hands: 1, ux: false,
        held: [0, 0, 0, 0, 0], cards: [], dealt: [], grid: [], lastHands: [],
        uxNext: [], zoom: 1, phase: 'ready', lastHand: '', tallyText: ''
      });
    },
    normalize: function (st) {
      return F.normalizeBase(st, function (s) {
        s.denom = DENOMS.indexOf(s.denom) === -1 ? 25 : s.denom;
        s.coins = Math.max(1, Math.min(5, s.coins || 5));
        s.variant = NAMES[s.variant] ? s.variant : 'job';
        s.hands = HANDS.indexOf(s.hands) === -1 ? 1 : s.hands;
        s.ux = !!s.ux;
        s.held = Array.isArray(s.held) && s.held.length === 5 ? s.held : [0, 0, 0, 0, 0];
        s.cards = Array.isArray(s.cards) ? s.cards : [];
        s.dealt = Array.isArray(s.dealt) ? s.dealt : [];
        s.grid = Array.isArray(s.grid) ? s.grid : [];
        s.lastHands = Array.isArray(s.lastHands) ? s.lastHands : [];
        s.uxNext = Array.isArray(s.uxNext) ? s.uxNext : [];
        s.zoom = s.zoom || 1;
        s.phase = s.round ? 'hold' : (s.phase === 'result' ? 'result' : 'ready');
        if (s.round && s.dealt.length === 5) {
          s.cards = copyHand(s.dealt);
          if (!s.grid.length) {
            s.grid = [];
            for (var i = 0; i < s.hands; i++) s.grid.push(copyHand(s.dealt));
          }
        }
      });
    },
    mount: function (api) {
      var slot = api.gs();
      var busy = false;

      function canLeave() { return !slot.round && !slot.handpay && !busy; }
      function unitBet() { return slot.denom * slot.coins * (slot.ux ? 2 : 1); }
      function betCents() { return unitBet() * slot.hands; }
      function holding() { return !!(slot.round && slot.round.phase === 'hold'); }

      function payKeys() {
        var v = slot.variant;
        if (v === 'deuces') return ['royal', 'fourDeuces', 'wildRoyal', 'five', 'straightFlush', 'four', 'full', 'flush', 'straight', 'three'];
        if (v === 'bonus') return ['royal', 'straightFlush', 'fourAces', 'fourLow', 'four', 'full', 'flush', 'straight', 'three', 'twoPair', 'jacks'];
        if (v === 'ddb') return ['royal', 'straightFlush', 'fourAcesKicker', 'fourLowKicker', 'fourAces', 'fourLow', 'four', 'full', 'flush', 'straight', 'three', 'twoPair', 'jacks'];
        return ['royal', 'straightFlush', 'four', 'full', 'flush', 'straight', 'three', 'twoPair', 'jacks'];
      }

      function dealtWin() {
        if (!holding() || slot.cards.length !== 5) return '';
        return M.evaluateVideoPoker(slot.variant, slot.cards);
      }

      function payRows() {
        var v = slot.variant;
        var live = slot.lastHand || dealtWin();
        return '<table class="vp-pay" id="vpPay"><tr><th>HAND</th>' + [1, 2, 3, 4, 5].map(function (c) {
          return '<th>' + c + '</th>';
        }).join('') + '</tr>' + payKeys().map(function (k) {
          var hit = live === k ? ' class="hit"' : '';
          return '<tr' + hit + ' data-pay="' + k + '"><td>' + (LABELS[k] || k) + '</td>' + [1, 2, 3, 4, 5].map(function (c) {
            return '<td>' + M.videoPokerCredits(v, k, c) + '</td>';
          }).join('') + '</tr>';
        }).join('') + '</table>';
      }

      function cardFace(c, extra) {
        if (!faceUp(c)) {
          return '<div class="pcard back lg' + (extra ? ' ' + extra : '') + '" data-face="back" aria-hidden="true"><i class="pc-crest"></i></div>';
        }
        var red = M.isRed(c) ? ' red' : '';
        return '<div class="pcard lg' + red + (extra ? ' ' + extra : '') + '" data-face="up" data-rank="' + c.r + '" data-suit="' + c.s + '">'
          + '<span class="pc-corner tl"><b>' + M.rankLabel(c) + '</b><i>' + M.suitLabel(c) + '</i></span>'
          + '<span class="pc-pip">' + M.suitLabel(c) + '</span>'
          + '<span class="pc-corner br"><b>' + M.rankLabel(c) + '</b><i>' + M.suitLabel(c) + '</i></span>'
          + '</div>';
      }

      function miniCard(c, held) {
        if (!faceUp(c)) return '<i class="vp-mini back" data-face="back"></i>';
        var red = M.isRed(c) ? ' red' : '';
        return '<i class="vp-mini' + red + (held ? ' held' : '') + '" data-face="up" data-rank="' + c.r + '" data-suit="' + c.s + '">'
          + M.rankLabel(c) + M.suitLabel(c) + '</i>';
      }

      function mirrorGrid() {
        slot.grid = [];
        for (var h = 0; h < slot.hands; h++) slot.grid.push(copyHand(slot.cards));
      }

      function gridHtml() {
        if (slot.hands === 1) return '';
        var compact = slot.hands <= 10;
        var html = '<div class="vp-multi' + (compact ? ' compact' : ' dense') + '" id="vpGrid" style="--vp-zoom:' + (slot.zoom || 1) + '">';
        var rows = slot.grid.length ? slot.grid : [];
        for (var i = 0; i < slot.hands; i++) {
          var cards = rows[i] || slot.cards;
          var res = slot.lastHands[i];
          var win = res && res.hand && res.hand !== 'none';
          html += '<div class="vp-hand' + (win ? ' win' : '') + '" data-vp-hand="' + i + '"><span>HAND ' + (i + 1)
            + (slot.ux && slot.uxNext[i] > 1 ? ' · ' + slot.uxNext[i] + '×' : '')
            + '</span><div class="vp-mini-row">';
          for (var k = 0; k < 5; k++) html += miniCard(cards[k], holding() && slot.held[k]);
          html += '</div>' + (res ? '<em>' + (LABELS[res.hand] || 'No Win') + (res.win ? ' ' + api.money(res.win) : '') + '</em>' : '') + '</div>';
        }
        html += '</div>';
        if (slot.hands >= 25) {
          html += '<div class="game-acts"><button type="button" class="btn" data-act="vp-zoom-out">ZOOM −</button>'
            + '<button type="button" class="btn" data-act="vp-zoom-in">ZOOM +</button></div>';
        }
        if (slot.tallyText) html += '<div class="vp-tally" id="vpTally">' + slot.tallyText + '</div>';
        return html;
      }

      function baseHtml() {
        var html = '<div class="hand-lab">BASE HAND' + (slot.lastHand && slot.lastHand !== 'none' ? ' · ' + LABELS[slot.lastHand] : '') + '</div>';
        html += '<div class="vp-base" id="vpBase">';
        for (var i = 0; i < 5; i++) {
          var held = !!slot.held[i];
          html += '<div class="vp-slot" data-vp-slot="' + i + '">'
            + '<button type="button" class="vp-card" data-act="vp-hold" data-i="' + i + '" aria-label="Hold card ' + (i + 1) + '">'
            + cardFace(slot.cards[i], held ? 'held' : '')
            + (held ? '<span class="held-banner">HELD</span>' : '')
            + '</button>'
            + '<button type="button" class="vp-hold-btn' + (held ? ' on' : '') + '" data-act="vp-hold" data-i="' + i + '">'
            + (held ? 'HELD' : 'HOLD') + '</button>'
            + '</div>';
        }
        html += '</div>';
        return html;
      }

      function body() {
        var html = '<div class="floor-status" id="floorStatus"></div>';
        html += gridHtml();
        html += baseHtml();
        html += payRows();
        html += '<div class="rules-strip">' + slot.hands + '-Play · ' + NAMES[slot.variant]
          + (slot.ux ? ' · Ultimate X ON · 2× bet' : '')
          + ' · Tap a card or HOLD · DRAW reveals every hand</div>';
        html += '<div class="game-acts vp-select">'
          + '<button type="button" class="btn" data-act="vp-var">' + NAMES[slot.variant] + '</button>'
          + '<button type="button" class="btn" data-act="vp-hands">' + slot.hands + ' HAND' + (slot.hands === 1 ? '' : 'S') + '</button>'
          + '<button type="button" class="btn" data-act="vp-den">' + api.money(slot.denom) + '</button>'
          + '<button type="button" class="btn" data-act="vp-coin">BET ' + slot.coins + '</button>'
          + '<button type="button" class="btn' + (slot.ux ? ' gold' : '') + '" data-act="vp-ux">ULTIMATE X ' + (slot.ux ? 'ON' : 'OFF') + '</button>'
          + '</div>';
        html += '<div class="bet-spot on"><span class="spot-lab">WAGER · ' + api.money(betCents()) + '</span>' + F.betChip(betCents()) + '</div>';
        return html;
      }

      function actions() {
        var draw = holding();
        return '<div class="felt-acts">'
          + '<button type="button" class="btn gold" data-act="vp-deal" id="vpDeal">' + (draw ? 'DRAW' : 'DEAL') + '</button>'
          + '<button type="button" class="btn" data-act="vp-max">MAX BET</button>'
          + '</div>';
      }

      function render() {
        var bodyEl = F.$('floorBody');
        if (!bodyEl) return;
        F.paintMeters(api, slot, holding() ? 0 : betCents(), slot.lastWin);
        bodyEl.className = 'floor-body navy vp-cab card-table';
        bodyEl.setAttribute('data-vp-phase', holding() ? 'hold' : (slot.phase || 'ready'));
        bodyEl.innerHTML = body();
        F.setActions(actions());
        var st = F.$('floorStatus');
        if (st) {
          if (holding()) st.textContent = 'HOLD CARDS, THEN DRAW';
          else if (slot.tallyText) st.textContent = slot.tallyText;
          else st.textContent = slot.machine < betCents() ? 'INSERT MONEY' : 'DEAL';
        }
      }

      function clampWager() {
        var unit = slot.denom * (slot.ux ? 2 : 1);
        var n = slot.hands;
        while (n > 1 && unit * slot.coins * n > slot.machine) n = HANDS[HANDS.indexOf(n) - 1] || 1;
        slot.hands = n;
        slot.coins = M.clampStep(slot.coins, 5, unit * slot.hands, slot.machine) || 1;
      }

      function deal() {
        if (busy || slot.handpay) return;
        if (holding()) { draw(); return; }
        clampWager();
        var wager = betCents();
        var msg = F.takeBet(api, slot, wager);
        if (msg) { api.toast(msg); return; }
        var shoe = M.makeShoe(1);
        var cards = [M.draw(shoe), M.draw(shoe), M.draw(shoe), M.draw(shoe), M.draw(shoe)];
        slot.dealt = copyHand(cards);
        slot.cards = copyHand(cards);
        slot.held = [0, 0, 0, 0, 0];
        slot.lastHands = [];
        slot.lastHand = '';
        slot.tallyText = '';
        slot.phase = 'hold';
        slot.round = {
          phase: 'hold',
          dealt: copyHand(cards),
          remain: M.remainingDeck(cards),
          wagered: wager
        };
        mirrorGrid();
        F.sndCard(api);
        api.save();
        render();
      }

      function draw() {
        if (!holding() || busy) return;
        busy = true;
        var dealt = copyHand(slot.round.dealt && slot.round.dealt.length === 5 ? slot.round.dealt : slot.dealt);
        if (dealt.length !== 5 || dealt.some(function (c) { return !faceUp(c); })) {
          busy = false;
          api.toast('Deal a hand first');
          return;
        }
        slot.held = slot.held.map(function (h) { return h ? 1 : 0; });
        slot.grid = M.dealMultiHand(dealt, slot.held, slot.hands);
        slot.cards = copyHand(slot.grid[0]);
        slot.dealt = dealt;
        var settled = M.settleMultiHand(slot.variant, slot.grid, slot.coins, slot.denom, {
          uxOn: slot.ux,
          ultimateX: slot.uxNext
        });
        slot.lastHands = settled.results;
        slot.lastHand = settled.results[0] ? settled.results[0].hand : 'none';
        if (slot.ux) slot.uxNext = settled.results.map(function (r) { return r.nextMult; });
        var parts = [];
        Object.keys(settled.tally).forEach(function (k) {
          parts.push(settled.tally[k] + '× ' + (LABELS[k] || k));
        });
        slot.tallyText = (parts.length ? parts.join(' · ') : 'No winning hands') + ' · Total ' + api.money(settled.payout);
        var wagered = slot.round.wagered || betCents();
        slot.round = null;
        slot.phase = 'result';
        F.sndCard(api);
        api.save();
        render();
        busy = false;
        var pay = settled.payout;
        var title = pay > 0 ? ('PAID ' + api.money(pay)) : 'NO WIN — HOUSE WINS';
        F.finishRound(api, slot, {
          payout: pay,
          wagered: wagered,
          title: title,
          detail: slot.tallyText,
          note: slot.hands + '-Play ' + (LABELS[slot.lastHand] || 'No win')
        }, render);
      }

      function prepareCashOut() { if (holding()) draw(); }

      function toggleHold(i) {
        if (!holding() || i < 0 || i > 4) return;
        slot.held[i] = slot.held[i] ? 0 : 1;
        mirrorGrid();
        api.sndClick();
        api.save();
        render();
      }

      F.$('stage').innerHTML = F.chrome('MULTI-HAND VIDEO POKER');
      if (holding() && slot.dealt.length === 5) {
        slot.cards = copyHand(slot.dealt);
        if (!slot.grid.length) mirrorGrid();
      }
      render();
      if (slot.handpay) F.openHandpay(api, slot, render);

      return {
        handleAct: function (act, el) {
          if (act === 'vp-hold') { toggleHold(+el.dataset.i); return true; }
          if (act === 'vp-deal') { deal(); return true; }
          if (act === 'vp-var') {
            if (holding()) return true;
            slot.variant = ORDER[(ORDER.indexOf(slot.variant) + 1) % ORDER.length];
            api.save(); render(); return true;
          }
          if (act === 'vp-hands') {
            if (holding()) return true;
            slot.hands = HANDS[(HANDS.indexOf(slot.hands) + 1) % HANDS.length];
            clampWager();
            api.save(); render(); return true;
          }
          if (act === 'vp-den') {
            if (holding()) return true;
            slot.denom = DENOMS[(DENOMS.indexOf(slot.denom) + 1) % DENOMS.length];
            clampWager();
            api.save(); render(); return true;
          }
          if (act === 'vp-coin') {
            if (holding()) return true;
            slot.coins = slot.coins === 5 ? 1 : slot.coins + 1;
            clampWager();
            api.save(); render(); return true;
          }
          if (act === 'vp-ux') {
            if (holding()) return true;
            slot.ux = !slot.ux;
            clampWager();
            api.save(); render(); return true;
          }
          if (act === 'vp-zoom-in') { slot.zoom = Math.min(1.6, (slot.zoom || 1) + 0.15); render(); return true; }
          if (act === 'vp-zoom-out') { slot.zoom = Math.max(0.7, (slot.zoom || 1) - 0.15); render(); return true; }
          if (act === 'vp-max') {
            if (!holding()) { slot.coins = 5; clampWager(); deal(); }
            return true;
          }
          if (act === 'help') {
            api.openSheet('<h2>MULTI-HAND VIDEO POKER</h2><p>Game King cabinet. DEAL five cards, tap cards or HOLD, then DRAW. Held cards stay. Unheld cards are replaced and revealed face-up on the base hand and every extra hand. Each extra hand draws from its own remaining 47-card deck. Play 1, 3, 5, 10, 25, 50, or 100 hands. Jacks or Better 9/6, Bonus Poker 8/5, Double Double Bonus 9/6, Deuces Wild Full Pay NSUD. Ultimate X doubles the bet and awards next-hand multipliers up to 12×. Denominations 1¢ through $5. One to five coins. Royal flush at 5 coins pays 4,000 credits per hand.</p>' + F.helpFoot(api));
            return true;
          }
          if (act === 'hp-credit') { F.payHand(api, slot, 'credit', render); return true; }
          if (act === 'hp-ticket') { F.payHand(api, slot, 'ticket', render); return true; }
          if (act === 'hp-cash') { F.payHand(api, slot, 'cash', render); return true; }
          if (act === 'cash') { prepareCashOut(); return false; }
          if (act === 'result-ok') { slot.phase = 'ready'; return false; }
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
