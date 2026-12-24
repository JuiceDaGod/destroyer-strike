(function () {
  var M = window.CasinoMath;
  var F = window.VEFloor;
  var UI = window.VERouletteUI;

  VE.register({
    id: 'roulette',
    name: 'Roulette',
    note: 'American wheel · European toggle',
    available: true,
    order: 24,
    fresh: function () { return F.freshBase({ bets: [], history: [], european: false, undo: [] }); },
    normalize: function (st) { return F.normalizeBase(st, function (s) { s.bets = s.bets || []; s.history = s.history || []; s.undo = s.undo || []; }); },
    mount: function (api) {
      var slot = api.gs();
      var busy = false;
      function canLeave() { return !slot.round && !slot.handpay && !busy; }
      function total() { return (slot.bets || []).reduce(function (a, b) { return a + b.amount; }, 0); }
      function color(n) { return M.rouletteColor(n === '00' ? 37 : n); }
      function pockets() { return slot.european ? UI.EURO : UI.AMERICAN; }

      function hotcold() {
        var h = slot.history || [];
        var counts = {};
        h.forEach(function (p) { counts[p] = (counts[p] || 0) + 1; });
        var keys = Object.keys(counts).sort(function (a, b) { return counts[b] - counts[a]; });
        var hot = keys.slice(0, 4).join(' ') || '—';
        var cold = keys.slice(-4).reverse().join(' ') || '—';
        return '<div class="hotcold">' + h.slice(-12).map(function (p) {
          return '<i class="rnum ' + color(p) + '">' + p + '</i>';
        }).join('') + '</div><div class="rules-strip">HOT ' + hot + ' · COLD ' + cold + '</div>';
      }

      function body() {
        var html = '<div class="floor-status" id="floorStatus"></div>';
        var win = slot.lastPocket != null && !slot.round ? slot.lastPocket : '';
        var stage = UI.flatWheel({ id: 'rwheel', pockets: pockets(), spinning: !!slot.round, win: win })
          + '<div class="hand-lab">' + (slot.european ? 'EUROPEAN SINGLE ZERO' : 'AMERICAN DOUBLE ZERO') + '</div>'
          + hotcold();
        var panel = UI.feltHtml({
          bets: slot.round ? (slot.lastBets || slot.bets) : slot.bets,
          european: slot.european,
          prefix: 'r',
          modes: true,
          mode: slot.mode
        }) + '<div class="rules-strip">On the layout ' + api.money(total()) + ' · Straight 35:1 · Split 17:1 · Street 11:1 · Corner 8:1 · Six 5:1</div>';
        html += F.splitPlay(stage, panel);
        return html;
      }

      function actions() {
        return F.rackHtml(slot.chip)
          + '<div class="felt-acts">'
          + '<button type="button" class="btn" data-act="r-undo">UNDO</button>'
          + '<button type="button" class="btn" data-act="r-clear">CLEAR</button>'
          + '<button type="button" class="btn" data-act="r-repeat">REPEAT</button>'
          + '<button type="button" class="btn" data-act="r-double">2X</button>'
          + '</div>'
          + '<button type="button" class="pushroll" data-act="r-spin">SPIN</button>'
          + '<button type="button" class="btn" data-act="r-euro">' + (slot.european ? 'AMERICAN' : 'EUROPEAN') + '</button>';
      }

      function render() {
        if (!F.$('floorBody')) return;
        F.paintMeters(api, slot, total(), slot.lastWin);
        F.$('floorBody').className = 'floor-body felt-red';
        F.$('floorBody').innerHTML = body();
        F.setActions(actions());
        var st = F.$('floorStatus');
        if (st) st.textContent = slot.round ? 'NO MORE BETS' : (slot.machine < 100 ? 'INSERT MONEY' : 'PLACE YOUR BETS');
      }

      function addBet(bet) {
        slot.undo = slot.undo || [];
        slot.undo.push(JSON.parse(JSON.stringify(slot.bets)));
        slot.bets.push(bet);
        F.sndChip(api);
        api.save(); render();
      }

      function prepareCashOut() {
        if (!slot.round) return;
        var pocket = slot.round.pocket;
        var settled = M.settleRoulette(slot.lastBets || slot.bets, pocket);
        slot.history = (slot.history || []).concat([pocket]).slice(-40);
        slot.lastPocket = pocket;
        slot.bets = [];
        slot.round = null;
        busy = false;
        F.settle(api, slot, settled.payout, 'Roulette ' + pocket);
        render();
      }

      function spin() {
        if (busy || slot.round || slot.handpay) return;
        var wager = total();
        if (wager < 100) { api.toast('Minimum spin is $1.00'); return; }
        var msg = F.takeBet(api, slot, wager);
        if (msg) { api.toast(msg); return; }
        busy = true;
        slot.lastBets = JSON.parse(JSON.stringify(slot.bets));
        var pocket = M.roulettePocket(slot.european);
        slot.round = { pocket: pocket, wagered: wager };
        api.save(); render();
        var wheel = F.$('rwheel');
        var spinMs = F.pace(api, 'wheel');
        if (wheel && !api.FAST) wheel.animate([{ transform: 'rotate(0deg)' }, { transform: 'rotate(720deg)' }], { duration: spinMs, easing: 'cubic-bezier(.1,.7,.2,1)' });
        var ticks = api.FAST ? 1 : 12;
        var i = 0;
        var tick = function () {
          if (!slot.round) return;
          if (i++ < ticks) { F.sndWheel(api); api.wait(Math.round(spinMs / ticks)).then(tick); return; }
          var settled = M.settleRoulette(slot.bets, pocket);
          var wagered = slot.round.wagered;
          slot.history = (slot.history || []).concat([pocket]).slice(-40);
          slot.lastPocket = pocket;
          slot.bets = [];
          slot.round = null;
          busy = false;
          var col = color(pocket).toUpperCase();
          var title = settled.payout > wagered ? '#' + pocket + ' ' + col + ' — YOU WIN ' + api.money(settled.payout) : (settled.payout > 0 ? '#' + pocket + ' ' + col + ' — ' + api.money(settled.payout) + ' BACK' : '#' + pocket + ' ' + col + ' — HOUSE WINS');
          F.finishRound(api, slot, {
            payout: settled.payout,
            wagered: wagered,
            title: title,
            detail: 'Winning number ' + pocket + ' ' + col + ' · paid ' + api.money(settled.payout),
            note: 'Roulette ' + pocket
          }, render);
          var st = F.$('floorStatus');
          if (st) st.textContent = pocket + ' ' + col + ' · ' + api.money(settled.payout);
        };
        tick();
      }

      function insideFrom(n) {
        n = n === '00' ? 37 : +n;
        if (slot.mode === 'split') {
          var nums = [n];
          if (n >= 1 && n <= 36) {
            if (n % 3 !== 0) nums.push(n + 1);
            else if (n + 3 <= 36) nums.push(n + 3);
          } else nums = [0, 1];
          addBet({ type: 'split', nums: nums.map(function (x) { return x === 37 ? '00' : x; }), amount: slot.chip });
          return;
        }
        if (slot.mode === 'street' && n >= 1) {
          var start = n - ((n - 1) % 3);
          addBet({ type: 'street', nums: [start, start + 1, start + 2], amount: slot.chip });
          return;
        }
        if (slot.mode === 'corner' && n >= 1) {
          var a = n, b = n + 1, c = n + 3, d = n + 4;
          if (n % 3 === 0) { a = n - 1; b = n; c = n + 2; d = n + 3; }
          addBet({ type: 'corner', nums: [a, b, c, d].filter(function (x) { return x >= 1 && x <= 36; }), amount: slot.chip });
          return;
        }
        if (slot.mode === 'six' && n >= 1) {
          var s = n - ((n - 1) % 3);
          addBet({ type: 'six', nums: [s, s + 1, s + 2, s + 3, s + 4, s + 5].filter(function (x) { return x <= 36; }), amount: slot.chip });
          return;
        }
        addBet({ type: 'straight', n: n === 37 ? '00' : n, amount: slot.chip });
      }

      F.$('stage').innerHTML = F.chrome('ROULETTE');
      render();
      if (slot.handpay) F.openHandpay(api, slot, render);
      return {
        handleAct: function (act, el) {
          if (act === 'chip') { slot.chip = +el.dataset.cents; F.sndChip(api); render(); return true; }
          if (act === 'r-straight') { if (!slot.round) insideFrom(el.dataset.n); return true; }
          if (act === 'r-mode') { slot.mode = slot.mode === el.dataset.id ? '' : el.dataset.id; render(); return true; }
          if (act === 'r-out') { if (!slot.round) addBet({ type: el.dataset.id, amount: slot.chip }); return true; }
          if (act === 'r-dozen') { if (!slot.round) addBet({ type: 'dozen', n: +el.dataset.n, amount: slot.chip }); return true; }
          if (act === 'r-col') { if (!slot.round) addBet({ type: 'column', n: +el.dataset.n, amount: slot.chip }); return true; }
          if (act === 'r-clear') { slot.bets = []; slot.undo = []; api.save(); render(); return true; }
          if (act === 'r-undo') { if (slot.undo && slot.undo.length) slot.bets = slot.undo.pop(); api.save(); render(); return true; }
          if (act === 'r-double') { slot.bets = (slot.bets || []).map(function (b) { return Object.assign({}, b, { amount: b.amount * 2 }); }); api.save(); render(); return true; }
          if (act === 'r-repeat') { slot.bets = JSON.parse(JSON.stringify(slot.lastBets || [])); api.save(); render(); return true; }
          if (act === 'r-euro') { if (!slot.round) { slot.european = !slot.european; slot.bets = []; api.save(); render(); } return true; }
          if (act === 'r-spin') { spin(); return true; }
          if (act === 'help') {
            api.openSheet('<h2>ROULETTE</h2><p>American double-zero wheel by default, with a European single-zero toggle. Straight 35:1, split 17:1, street 11:1, corner 8:1, six-line 5:1. Even-money outside bets and 2:1 dozens/columns. Repeat, 2x, Undo, and Clear sit on the felt.</p>' + F.helpFoot(api));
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
