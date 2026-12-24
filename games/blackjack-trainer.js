(function () {
  var M = window.CasinoMath;
  var F = window.VEFloor;
  var KEY = 'vegas-bj-trainer-v1';
  var FILTERS = [
    { id: 'all', label: 'ALL HANDS' },
    { id: 'hard', label: 'HARD TOTALS' },
    { id: 'soft', label: 'SOFT HANDS' },
    { id: 'pairs', label: 'PAIRS' }
  ];
  var MOVE = { hit: 'Hit', stand: 'Stand', double: 'Double', split: 'Split', surrender: 'Surrender' };

  function loadStats() {
    try {
      var raw = JSON.parse(localStorage.getItem(KEY) || 'null');
      if (raw && typeof raw === 'object') return raw;
    } catch (e) {}
    return { hands: 0, correct: 0, streak: 0, best: 0, h17: true, filter: 'all' };
  }
  function saveStats(st) {
    try { localStorage.setItem(KEY, JSON.stringify(st)); } catch (e) {}
  }
  function accuracy(st) {
    if (!st.hands) return '—';
    return Math.round(st.correct * 1000 / st.hands) / 10 + '%';
  }

  VE.register({
    id: 'blackjack-trainer',
    name: 'Blackjack Trainer',
    note: 'Basic strategy · practice only',
    available: true,
    practice: true,
    order: 19,
    fresh: function () { return { practice: true }; },
    normalize: function (st) { return st || { practice: true }; },
    mount: function (api) {
      var stats = loadStats();
      var hand = null;
      var feedback = null;
      var busy = false;

      function draw() {
        if (!hand.shoe.length) hand.shoe = M.makeShoe(6);
        return M.draw(hand.shoe);
      }
      function current() {
        return hand && hand.hands[hand.active];
      }
      function playing() {
        return hand && hand.phase === 'play' && !busy;
      }
      function canDouble() {
        var h = current();
        return playing() && h && !h.done && h.cards.length === 2;
      }
      function canSplit() {
        var h = current();
        return playing() && h && !h.done && h.cards.length === 2 && M.isPair(h.cards) && hand.hands.length < 4;
      }
      function canSurrender() {
        var h = current();
        return playing() && h && !h.fromSplit && hand.hands.length === 1 && h.cards.length === 2;
      }

      function deal() {
        busy = false;
        var start = null;
        var shoe = null;
        var hole = null;
        for (var n = 0; n < 60; n++) {
          start = M.bjTrainerDeal(stats.filter || 'all');
          shoe = M.makeShoe(6);
          hole = M.draw(shoe);
          if (M.isBlackjack(start.player)) continue;
          if ((start.dealer.r === 1 || M.bjValue([start.dealer]).total === 10) && M.isBlackjack([start.dealer, hole])) continue;
          break;
        }
        hand = {
          shoe: shoe,
          dealer: [start.dealer, hole],
          holeHidden: true,
          hands: [{ cards: start.player.slice(), done: false, doubled: false, fromSplit: false, surrendered: false, result: null }],
          active: 0,
          phase: 'play',
          decisions: [],
          outcome: null
        };
        feedback = null;
        render();
      }

      function chartHtml() {
        var ups = ['2', '3', '4', '5', '6', '7', '8', '9', '10', 'A'];
        function cell(action) {
          var cls = action === 'H' ? 'h' : action === 'S' ? 's' : action === 'D' ? 'd' : action === 'P' ? 'p' : 'r';
          return '<td class="' + cls + '">' + action + '</td>';
        }
        function row(label, player, pair) {
          return '<tr><th>' + label + '</th>' + ups.map(function (u) {
            var up = { r: u === 'A' ? 1 : (u === '10' ? 10 : +u), s: 0 };
            var cards = pair
              ? [{ r: player, s: 0 }, { r: player, s: 1 }]
              : player;
            var adv = M.bjTrainerAdvice(cards, up, { h17: stats.h17, das: true, surrender: true });
            var letter = { hit: 'H', stand: 'S', double: 'D', split: 'P', surrender: 'R' }[adv.action];
            return cell(letter);
          }).join('') + '</tr>';
        }
        var hard = '';
        for (var t = 8; t <= 17; t++) {
          var cards = t <= 11 ? [{ r: t - 2, s: 0 }, { r: 2, s: 1 }] : [{ r: 10, s: 0 }, { r: t - 10, s: 1 }];
          hard += row(String(t), cards);
        }
        var soft = '';
        for (var a = 2; a <= 9; a++) {
          soft += row('A,' + a, [{ r: 1, s: 0 }, { r: a, s: 1 }]);
        }
        var pairs = '';
        [1, 2, 3, 4, 5, 6, 7, 8, 9, 10].forEach(function (p) {
          pairs += row(p === 1 ? 'A,A' : (p + ',' + p), p, true);
        });
        var head = '<tr><th></th>' + ups.map(function (u) { return '<th>' + u + '</th>'; }).join('') + '</tr>';
        return '<h3>HARD</h3><table class="bj-chart">' + head + hard + '</table>'
          + '<h3>SOFT</h3><table class="bj-chart">' + head + soft + '</table>'
          + '<h3>PAIRS</h3><table class="bj-chart">' + head + pairs + '</table>'
          + '<p class="hint">H hit · S stand · D double · P split · R surrender. Chart follows the current ' + (stats.h17 ? 'H17' : 'S17') + ' toggle, 6-deck, DAS, late surrender.</p>';
      }

      function dealerCardsHtml() {
        if (!hand) return '';
        var html = F.cardHtml(hand.dealer[0], 'lg');
        if (hand.holeHidden) html += F.cardHtml(null, 'lg');
        else html += hand.dealer.slice(1).map(function (c) { return F.cardHtml(c, 'lg'); }).join('');
        return html;
      }
      function dealerLabel() {
        if (!hand) return 'DEALER';
        if (hand.holeHidden) return 'DEALER · ' + M.bjValue([hand.dealer[0]]).total + ' +';
        var v = M.bjValue(hand.dealer);
        return 'DEALER · ' + v.total + (v.bust ? ' BUST' : '');
      }
      function handLabel(h, i) {
        var v = M.bjValue(h.cards);
        var lab = (hand.hands.length > 1 ? 'HAND ' + (i + 1) : 'YOU') + ' · ' + (v.soft ? 'SOFT ' : '') + v.total;
        if (M.isPair(h.cards)) lab += ' · PAIR';
        if (v.bust) lab += ' · BUST';
        if (h.surrendered) lab += ' · SURRENDERED';
        if (hand.phase === 'play' && hand.active === i && !h.done) lab += ' · PLAYING';
        if (h.result) lab += ' · ' + h.result;
        return lab;
      }

      function recapHtml() {
        if (!hand || !hand.decisions.length) return '';
        return '<ol class="tr-recap">' + hand.decisions.map(function (d) {
          return '<li>' + (d.ok ? 'BY THE BOOK ✓' : 'NOT BY THE BOOK') + ' · you chose ' + MOVE[d.choice]
            + (d.ok ? '' : ' · book says ' + MOVE[d.book]) + '</li>';
        }).join('') + '</ol>';
      }

      function body() {
        var stage = '<div class="floor-status" id="floorStatus">PRACTICE · NO MONEY</div>'
          + '<div class="rules-strip">6-deck · DAS · Late Surrender · ' + (stats.h17 ? 'Dealer hits soft 17' : 'Dealer stands soft 17') + '</div>'
          + '<div class="card-hands"><div class="card-hand"><div class="hand-lab">' + dealerLabel() + '</div><div class="hand-row">' + dealerCardsHtml() + '</div></div>';
        (hand ? hand.hands : []).forEach(function (h, i) {
          stage += '<div class="card-hand"><div class="hand-lab">' + handLabel(h, i) + '</div>'
            + '<div class="hand-row">' + h.cards.map(function (c) { return F.cardHtml(c, 'lg'); }).join('') + '</div></div>';
        });
        stage += '</div>';
        var panel = '<div class="trainer-pills">' + FILTERS.map(function (f) {
          return '<button type="button" class="btn' + (stats.filter === f.id ? ' gold' : '') + '" data-act="tr-filter" data-id="' + f.id + '">' + f.label + '</button>';
        }).join('') + '</div>'
          + '<div class="felt-acts"><button type="button" class="btn' + (stats.h17 ? ' gold' : '') + '" data-act="tr-h17">VEGAS H17</button>'
          + '<button type="button" class="btn' + (!stats.h17 ? ' gold' : '') + '" data-act="tr-s17">S17</button></div>'
          + '<div class="trainer-stats">'
          + '<div><span>ACCURACY</span><b>' + accuracy(stats) + '</b></div>'
          + '<div><span>STREAK</span><b>' + stats.streak + '</b></div>'
          + '<div><span>BEST</span><b>' + stats.best + '</b></div>'
          + '<div><span>HANDS</span><b>' + stats.hands + '</b></div>'
          + '</div>';
        if (feedback) {
          panel += '<div class="callout' + (feedback.ok ? '' : ' bad') + '" id="trCoach"><strong>'
            + (feedback.ok ? 'BY THE BOOK ✓' : 'NOT BY THE BOOK — Basic Strategy says ' + MOVE[feedback.book])
            + '</strong><p>' + (feedback.ok ? feedback.why : ('because ' + feedback.why)) + '</p></div>';
        } else {
          panel += '<p class="easy-tip">Play the hand out. Every Hit, Stand, Double, Split, or Surrender is graded, then the cards keep coming. This trainer never touches pocket cash, machine credits, tickets, or the marker.</p>';
        }
        if (hand && hand.outcome) {
          panel += '<div class="tr-result ' + hand.outcome.tone + '" id="trResult"><strong>' + hand.outcome.title + '</strong><p>' + hand.outcome.detail + '</p>' + recapHtml() + '</div>';
        }
        panel += '<button type="button" class="btn gold" data-act="tr-chart">FULL BASIC STRATEGY CHART</button>';
        return F.splitPlay(stage, panel);
      }

      function actions() {
        var live = playing();
        return '<div class="trainer-acts">'
          + '<button type="button" class="btn" data-act="tr-hit"' + (live ? '' : ' disabled') + '>HIT</button>'
          + '<button type="button" class="btn" data-act="tr-stand"' + (live ? '' : ' disabled') + '>STAND</button>'
          + '<button type="button" class="btn" data-act="tr-double"' + (canDouble() ? '' : ' disabled') + '>DOUBLE</button>'
          + '<button type="button" class="btn" data-act="tr-split"' + (canSplit() ? '' : ' disabled') + '>SPLIT</button>'
          + '<button type="button" class="btn" data-act="tr-surrender"' + (canSurrender() ? '' : ' disabled') + '>SURRENDER</button>'
          + '</div>'
          + '<button type="button" class="pushroll" data-act="tr-next"' + (hand && hand.phase === 'done' ? '' : ' disabled') + '>NEXT HAND</button>';
      }

      function setStatus(msg) {
        var el = F.$('floorStatus');
        if (el) el.textContent = msg;
      }

      function render() {
        var bodyEl = F.$('floorBody');
        if (!bodyEl) return;
        api.paintWallet();
        api.paintMute();
        bodyEl.className = 'floor-body navy card-table';
        if (!hand) deal();
        else {
          bodyEl.innerHTML = body();
          F.setActions(actions());
          if (hand.phase === 'done' && hand.outcome) setStatus(hand.outcome.title + ' · PRACTICE');
          else if (hand.phase === 'dealer') setStatus('DEALER DRAWS · ' + (stats.h17 ? 'H17' : 'S17'));
          else setStatus('PRACTICE · NO MONEY');
        }
        var bank = document.querySelector('.floor-bank');
        if (bank) {
          bank.innerHTML = '<button type="button" class="btn ghost" data-act="help">RULES</button>'
            + '<button type="button" class="btn gold" data-act="tr-chart">CHART</button>'
            + '<button type="button" class="btn" data-act="lobby">LOBBY</button>';
        }
        var meters = document.querySelector('.meters');
        if (meters) meters.innerHTML = '<div><span>MODE</span><b>PRACTICE</b><small>no money</small></div>'
          + '<div><span>ACCURACY</span><b>' + accuracy(stats) + '</b><small>by the book</small></div>'
          + '<div><span>STREAK</span><b>' + stats.streak + '</b><small>best ' + stats.best + '</small></div>';
      }

      function grade(choice) {
        var h = current();
        var book = M.bjTrainerAdvice(h.cards, hand.dealer[0], {
          h17: stats.h17,
          das: true,
          surrender: canSurrender()
        });
        var ok = book.action === choice;
        stats.hands++;
        if (ok) {
          stats.correct++;
          stats.streak++;
          if (stats.streak > stats.best) stats.best = stats.streak;
          api.sndHit();
        } else {
          stats.streak = 0;
          api.sndMiss();
        }
        feedback = { ok: ok, book: book.action, why: book.why, choice: choice };
        hand.decisions.push({ choice: choice, book: book.action, ok: ok, why: book.why });
        saveStats(stats);
      }

      function nextHandOrDealer() {
        var next = hand.hands.findIndex(function (h) { return !h.done; });
        if (next !== -1) {
          hand.active = next;
          busy = false;
          render();
          return;
        }
        finishDealer();
      }

      function settleHands() {
        var lines = [];
        var wins = 0, losses = 0, pushes = 0, busts = 0, surr = 0;
        hand.hands.forEach(function (h, i) {
          var label = hand.hands.length > 1 ? 'Hand ' + (i + 1) + ' ' : '';
          if (h.surrendered) {
            h.result = 'SURRENDERED';
            surr++;
            lines.push(label + 'SURRENDERED');
            return;
          }
          var s = M.settleBjHand(h.cards, hand.dealer, {
            bet: 1, doubled: h.doubled, fromSplit: h.fromSplit
          });
          if (M.bjValue(h.cards).bust) {
            h.result = 'BUST';
            busts++;
            losses++;
            lines.push(label + 'BUST');
          } else if (s.result === 'win' || s.result === 'blackjack') {
            h.result = 'YOU WIN';
            wins++;
            lines.push(label + 'YOU WIN');
          } else if (s.result === 'push') {
            h.result = 'PUSH';
            pushes++;
            lines.push(label + 'PUSH');
          } else {
            h.result = 'DEALER WINS';
            losses++;
            lines.push(label + 'DEALER WINS');
          }
        });
        var title = 'DEALER WINS';
        var tone = 'lose';
        if (surr && hand.hands.length === 1) { title = 'SURRENDERED'; tone = 'lose'; }
        else if (busts === hand.hands.length) { title = 'BUST'; tone = 'lose'; }
        else if (wins && !losses && !pushes) { title = 'YOU WIN'; tone = 'win'; }
        else if (pushes && !wins && !losses) { title = 'PUSH'; tone = 'push'; }
        else if (wins && losses) { title = 'SPLIT RESULT'; tone = 'push'; }
        else if (wins) { title = 'YOU WIN'; tone = 'win'; }
        hand.outcome = {
          title: title,
          tone: tone,
          detail: lines.join(' · ') + ' · Dealer ' + M.bjValue(hand.dealer).total
        };
        hand.phase = 'done';
        hand.holeHidden = false;
        busy = false;
        render();
      }

      function finishDealer() {
        hand.phase = 'dealer';
        hand.holeHidden = false;
        busy = true;
        render();
        var allDoneEarly = hand.hands.every(function (h) {
          return h.surrendered || M.bjValue(h.cards).bust;
        });
        if (allDoneEarly) {
          api.wait(F.pace(api, 'reveal')).then(settleHands);
          return;
        }
        var step = function () {
          if (!hand || hand.phase !== 'dealer') return;
          if (M.dealerShouldHit(hand.dealer, stats.h17)) {
            hand.dealer.push(draw());
            F.sndCard(api);
            render();
            api.wait(F.pace(api, 'deal')).then(step);
            return;
          }
          settleHands();
        };
        api.wait(F.pace(api, 'reveal')).then(step);
      }

      function afterCard(h) {
        var v = M.bjValue(h.cards);
        if (v.bust || v.total === 21 || h.doubled) h.done = true;
        if (h.done) nextHandOrDealer();
        else { busy = false; render(); }
      }

      function actHit() {
        if (!playing()) return;
        grade('hit');
        var h = current();
        h.cards.push(draw());
        F.sndCard(api);
        busy = true;
        render();
        api.wait(F.pace(api, 'deal')).then(function () { afterCard(h); });
      }
      function actStand() {
        if (!playing()) return;
        grade('stand');
        current().done = true;
        nextHandOrDealer();
      }
      function actDouble() {
        if (!canDouble()) return;
        grade('double');
        var h = current();
        h.doubled = true;
        h.cards.push(draw());
        F.sndCard(api);
        busy = true;
        render();
        api.wait(F.pace(api, 'deal')).then(function () { afterCard(h); });
      }
      function actSplit() {
        if (!canSplit()) return;
        grade('split');
        var h = current();
        var aces = h.cards[0].r === 1;
        var a = { cards: [h.cards[0], draw()], done: false, doubled: false, fromSplit: true, surrendered: false, result: null };
        var b = { cards: [h.cards[1], draw()], done: false, doubled: false, fromSplit: true, surrendered: false, result: null };
        if (aces || M.bjValue(a.cards).total === 21) a.done = true;
        if (aces || M.bjValue(b.cards).total === 21) b.done = true;
        hand.hands.splice(hand.active, 1, a, b);
        F.sndCard(api);
        nextHandOrDealer();
      }
      function actSurrender() {
        if (!canSurrender()) return;
        grade('surrender');
        var h = current();
        h.surrendered = true;
        h.done = true;
        hand.holeHidden = false;
        hand.outcome = null;
        finishDealer();
      }

      F.$('stage').innerHTML = F.chrome('BJ TRAINER');
      deal();
      return {
        handleAct: function (act, el) {
          if (act === 'tr-hit') { actHit(); return true; }
          if (act === 'tr-stand') { actStand(); return true; }
          if (act === 'tr-double') { actDouble(); return true; }
          if (act === 'tr-split') { actSplit(); return true; }
          if (act === 'tr-surrender') { actSurrender(); return true; }
          if (act === 'tr-next') { if (hand && hand.phase === 'done') deal(); return true; }
          if (act === 'tr-filter') { stats.filter = el.dataset.id; saveStats(stats); deal(); return true; }
          if (act === 'tr-h17') { stats.h17 = true; saveStats(stats); render(); return true; }
          if (act === 'tr-s17') { stats.h17 = false; saveStats(stats); render(); return true; }
          if (act === 'tr-chart' || act === 'help') {
            api.openSheet('<h2>BASIC STRATEGY</h2>' + chartHtml() + '<div class="acts"><button type="button" class="btn ghost" data-act="close">Close</button></div>');
            return true;
          }
          if (act === 'cash' || act === 'bill') { api.toast('Practice mode has no wallet'); return true; }
          if (act === 'lobby') return false;
          return false;
        },
        canLeave: function () { return !busy; },
        prepareCashOut: function () {},
        render: render,
        shutdown: function () { var s = F.$('stage'); if (s) s.innerHTML = ''; }
      };
    }
  });
})();
