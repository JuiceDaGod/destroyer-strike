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
      var answered = false;

      function deal() {
        hand = M.bjTrainerDeal(stats.filter || 'all');
        feedback = null;
        answered = false;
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

      function body() {
        var v = hand ? M.bjValue(hand.player) : { total: 0 };
        var stage = '<div class="floor-status" id="floorStatus">PRACTICE · NO MONEY</div>'
          + '<div class="rules-strip">6-deck · DAS · Late Surrender · ' + (stats.h17 ? 'Dealer hits soft 17' : 'Dealer stands soft 17') + '</div>'
          + '<div class="hand-lab">DEALER UPCARD</div><div class="hand-row">' + (hand ? F.cardHtml(hand.dealer, 'lg') : '') + F.cardHtml(null) + '</div>'
          + '<div class="hand-lab">YOU · ' + (v.soft ? 'SOFT ' : '') + v.total + (M.isPair(hand.player) ? ' · PAIR' : '') + '</div>'
          + '<div class="hand-row">' + hand.player.map(function (c) { return F.cardHtml(c, 'lg'); }).join('') + '</div>'
          + '<div class="trainer-acts">'
          + '<button type="button" class="btn" data-act="tr-hit"' + (answered ? ' disabled' : '') + '>HIT</button>'
          + '<button type="button" class="btn" data-act="tr-stand"' + (answered ? ' disabled' : '') + '>STAND</button>'
          + '<button type="button" class="btn" data-act="tr-double"' + (answered ? ' disabled' : '') + '>DOUBLE</button>'
          + '<button type="button" class="btn" data-act="tr-split"' + ((answered || !M.isPair(hand.player)) ? ' disabled' : '') + '>SPLIT</button>'
          + '<button type="button" class="btn" data-act="tr-surrender"' + (answered ? ' disabled' : '') + '>SURRENDER</button>'
          + '</div>';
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
          panel += '<div class="callout' + (feedback.ok ? '' : ' bad') + '"><strong>' + (feedback.ok ? 'BY THE BOOK' : 'NOT BY THE BOOK') + '</strong>'
            + '<em>Book play: ' + feedback.book.toUpperCase() + '</em><p>' + feedback.why + '</p></div>';
        } else {
          panel += '<p class="easy-tip">Choose the basic-strategy play. This trainer never touches pocket cash, machine credits, tickets, or the marker.</p>';
        }
        panel += '<button type="button" class="pushroll" data-act="tr-next">NEXT HAND</button>'
          + '<button type="button" class="btn gold" data-act="tr-chart">FULL BASIC STRATEGY CHART</button>';
        return F.splitPlay(stage, panel);
      }

      function render() {
        var bodyEl = F.$('floorBody');
        if (!bodyEl) return;
        api.paintWallet();
        api.paintMute();
        bodyEl.className = 'floor-body navy';
        if (!hand) deal();
        else bodyEl.innerHTML = body();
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

      function answer(choice) {
        if (!hand || answered) return;
        var book = M.bjTrainerAdvice(hand.player, hand.dealer, { h17: stats.h17, das: true, surrender: true });
        var ok = book.action === choice;
        answered = true;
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
        feedback = { ok: ok, book: book.action, why: book.why };
        saveStats(stats);
        render();
      }

      F.$('stage').innerHTML = F.chrome('BJ TRAINER');
      deal();
      return {
        handleAct: function (act, el) {
          if (act === 'tr-hit') { answer('hit'); return true; }
          if (act === 'tr-stand') { answer('stand'); return true; }
          if (act === 'tr-double') { answer('double'); return true; }
          if (act === 'tr-split') { answer('split'); return true; }
          if (act === 'tr-surrender') { answer('surrender'); return true; }
          if (act === 'tr-next') { deal(); return true; }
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
        canLeave: function () { return true; },
        prepareCashOut: function () {},
        render: render,
        shutdown: function () { var s = F.$('stage'); if (s) s.innerHTML = ''; }
      };
    }
  });
})();
