(function () {
  var M = window.CasinoMath;
  var F = window.VEFloor;
  var LETTERS = 'BINGO';

  VE.register({
    id: 'bingo',
    name: 'Bingo',
    note: '1–4 cards · 75-ball draw',
    available: true,
    order: 28,
    fresh: function () { return F.freshBase({ cardsN: 1, stake: 100, cards: [] }); },
    normalize: function (st) { return F.normalizeBase(st, function (s) { s.cardsN = Math.max(1, Math.min(4, s.cardsN || 1)); s.stake = s.stake || 100; s.cards = s.cards || []; }); },
    mount: function (api) {
      var slot = api.gs();
      var busy = false;
      function canLeave() { return !slot.round && !slot.handpay && !busy; }
      function wager() { return slot.cardsN * slot.stake; }
      function letter(n) { return LETTERS[Math.min(4, Math.floor((n - 1) / 15))] + n; }

      function cardHtml(card, marks) {
        var html = '<div class="bingo-card"><b>B</b><b>I</b><b>N</b><b>G</b><b>O</b>';
        for (var r = 0; r < 5; r++) for (var c = 0; c < 5; c++) {
          var daub = marks && marks[r][c];
          html += '<span class="' + (daub ? 'daub' : '') + '">' + (card[r][c] === 0 ? '★' : card[r][c]) + '</span>';
        }
        return html + '</div>';
      }
      function body() {
        var html = '<div class="floor-status" id="floorStatus"></div>';
        html += '<div class="rules-strip">Line 2× · Four corners 6× · X 20× · Blackout 100× · Faster hits pay extra</div>';
        var stage = '<div class="caller" id="caller">' + (slot.shown || []).slice(-12).map(function (n) { return '<i class="rnum green">' + letter(n) + '</i>'; }).join('') + '</div>'
          + '<div class="bingo-wrap">';
        (slot.cards.length ? slot.cards : []).forEach(function (card, i) {
          stage += cardHtml(card, slot.marks && slot.marks[i]);
        });
        stage += '</div>';
        var panel = '<div class="bet-spot on"><span class="spot-lab">' + slot.cardsN + ' CARD' + (slot.cardsN > 1 ? 'S' : '') + ' · ' + api.money(wager()) + '</span>' + F.betChip(wager()) + '</div>';
        html += F.splitPlay(stage, panel);
        return html;
      }
      function actions() {
        return '<div class="game-acts">'
          + '<button type="button" class="btn" data-act="b-n">' + slot.cardsN + ' CARD' + (slot.cardsN > 1 ? 'S' : '') + '</button>'
          + '<button type="button" class="btn" data-act="b-stake">' + api.money(slot.stake) + ' / CARD</button>'
          + '<button type="button" class="btn gold" data-act="b-play">PLAY</button>'
          + '</div>';
      }
      function render() {
        if (!F.$('floorBody')) return;
        F.paintMeters(api, slot, wager(), slot.lastWin);
        F.$('floorBody').className = 'floor-body navy';
        F.$('floorBody').innerHTML = body();
        F.setActions(actions());
        var st = F.$('floorStatus');
        if (st) st.textContent = slot.round ? 'CALLING' : 'PLAY ' + slot.cardsN + ' CARD' + (slot.cardsN > 1 ? 'S' : '');
      }
      function prepareCashOut() {
        if (!slot.round) return;
        var drawn = slot.shown && slot.shown.length ? slot.shown : M.drawBingo();
        if (!slot.shown || slot.shown.length < 75) slot.shown = drawn.length === 75 ? drawn : slot.shown;
        var pay = 0;
        (slot.cards || []).forEach(function (card) {
          var best = M.bestBingo(card, slot.shown || []);
          if (best) pay += M.bingoPay(best.pattern, best.balls, slot.stake);
        });
        slot.round = null;
        busy = false;
        F.settle(api, slot, pay, 'Bingo cash out');
        render();
      }

      function play() {
        if (busy || slot.round || slot.handpay) return;
        var msg = F.takeBet(api, slot, wager());
        if (msg) { api.toast(msg); return; }
        busy = true;
        slot.cards = [];
        for (var i = 0; i < slot.cardsN; i++) slot.cards.push(M.bingoCard());
        var drawn = M.drawBingo();
        slot.round = { phase: 'draw' };
        slot.shown = [];
        slot.marks = slot.cards.map(function (c) { return M.bingoDaub(c, {}); });
        api.save(); render();
        var idx = 0;
        var step = function () {
          if (!slot.round) return;
          if (idx < 75) {
            slot.shown.push(drawn[idx++]);
            var set = {};
            slot.shown.forEach(function (n) { set[n] = 1; });
            slot.marks = slot.cards.map(function (c) { return M.bingoDaub(c, set); });
            api.sndTick();
            render();
            var done = slot.cards.every(function (c) {
              var p = M.bingoPatterns(M.bingoDaub(c, set));
              return p.blackout;
            });
            if (!done && idx < 75) { api.wait(F.pace(api, 'bingo')).then(step); return; }
          }
          var pay = 0;
          var notes = [];
          slot.cards.forEach(function (card) {
            var best = M.bestBingo(card, slot.shown);
            if (best) {
              var p = M.bingoPay(best.pattern, best.balls, slot.stake);
              pay += p;
              notes.push(best.pattern + ' in ' + best.balls);
            }
          });
          slot.round = null;
          busy = false;
          F.finishRound(api, slot, {
            payout: pay,
            wagered: wager(),
            title: pay > 0 ? 'BINGO — PAID ' + api.money(pay) : 'NO BINGO — HOUSE WINS',
            detail: (notes.join(' · ') || 'No winning pattern'),
            note: notes.join(', ') || 'No bingo'
          }, render);
          var st = F.$('floorStatus');
          if (st) st.textContent = (notes.join(' · ') || 'NO BINGO') + ' · ' + api.money(pay);
        };
        step();
      }

      F.$('stage').innerHTML = F.chrome('BINGO');
      if (!slot.cards.length) {
        slot.cards = [M.bingoCard()];
      }
      render();
      if (slot.handpay) F.openHandpay(api, slot, render);
      return {
        handleAct: function (act) {
          if (act === 'b-n') { if (!slot.round) { slot.cardsN = M.clampStep(slot.cardsN === 4 ? 1 : slot.cardsN + 1, 4, slot.stake, slot.machine) || 1; slot.cards = []; for (var i = 0; i < slot.cardsN; i++) slot.cards.push(M.bingoCard()); api.save(); render(); } return true; }
          if (act === 'b-stake') { if (!slot.round) { var nextStake = slot.stake === 100 ? 500 : slot.stake === 500 ? 1000 : 100; if (nextStake * slot.cardsN > slot.machine) nextStake = slot.stake; slot.stake = nextStake; api.save(); render(); } return true; }
          if (act === 'b-play') { play(); return true; }
          if (act === 'help') {
            api.openSheet('<h2>BINGO</h2><p>Play 1 to 4 cards. 75-ball draw with auto-daub. Best pattern on each card pays: single line, four corners, X, or blackout. Hitting the pattern in fewer balls raises the multiplier.</p>' + F.helpFoot(api));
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
