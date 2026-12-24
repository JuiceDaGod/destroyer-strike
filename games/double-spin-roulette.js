(function () {
  var M = window.CasinoMath;
  var F = window.VEFloor;
  var REDS = { 1:1,3:1,5:1,7:1,9:1,12:1,14:1,16:1,18:1,19:1,21:1,23:1,25:1,27:1,30:1,32:1,34:1,36:1 };
  var POCKETS = [0,28,9,26,30,11,7,20,32,17,5,22,34,15,3,24,36,13,1,'00',27,10,25,29,12,8,19,31,18,6,21,33,16,4,23,35,14,2,'BONUS'];

  VE.register({
    id: 'double-spin-roulette',
    name: 'Double Spin Roulette',
    note: 'Vertical wheel · bonus double spin',
    available: true,
    order: 24.4,
    fresh: function () { return F.freshBase({ bets: [], history: [], undo: [], lastBets: [] }); },
    normalize: function (st) {
      return F.normalizeBase(st, function (s) {
        s.bets = s.bets || []; s.history = s.history || []; s.undo = s.undo || []; s.lastBets = s.lastBets || [];
      });
    },
    mount: function (api) {
      var slot = api.gs();
      var busy = false;
      function canLeave() { return !slot.round && !slot.handpay && !busy; }
      function total() { return (slot.bets || []).reduce(function (a, b) { return a + b.amount; }, 0); }
      function color(n) { return M.doubleSpinColor(n); }

      function layout() {
        var html = '<div class="rlay ds-lay">';
        html += '<button type="button" class="z" data-act="ds-straight" data-n="0" style="background:#0a7a32">0</button>';
        html += '<button type="button" class="z" data-act="ds-straight" data-n="00" style="background:#0a7a32">00</button>';
        html += '<button type="button" class="bonus-spot' + (betAmt('bonus') ? ' on' : '') + '" data-act="ds-bonus">BONUS 11:1<br>' + api.money(betAmt('bonus')) + '</button>';
        for (var n = 1; n <= 36; n++) {
          if ((n - 1) % 3 === 0) html += '<span></span>';
          html += '<button type="button" data-act="ds-straight" data-n="' + n + '" style="background:' + (REDS[n] ? '#b01018' : '#1a1a1a') + '">' + n + '</button>';
        }
        html += '</div>';
        html += '<div class="game-acts">'
          + '<button type="button" class="btn" data-act="ds-out" data-id="red">RED</button>'
          + '<button type="button" class="btn" data-act="ds-out" data-id="black">BLACK</button>'
          + '<button type="button" class="btn" data-act="ds-out" data-id="even">EVEN</button>'
          + '<button type="button" class="btn" data-act="ds-out" data-id="odd">ODD</button>'
          + '<button type="button" class="btn" data-act="ds-out" data-id="low">1–18</button>'
          + '<button type="button" class="btn" data-act="ds-out" data-id="high">19–36</button>'
          + '<button type="button" class="btn" data-act="ds-dozen" data-n="1">1st 12</button>'
          + '<button type="button" class="btn" data-act="ds-dozen" data-n="2">2nd 12</button>'
          + '<button type="button" class="btn" data-act="ds-dozen" data-n="3">3rd 12</button>'
          + '<button type="button" class="btn" data-act="ds-col" data-n="1">COL 1</button>'
          + '<button type="button" class="btn" data-act="ds-col" data-n="2">COL 2</button>'
          + '<button type="button" class="btn" data-act="ds-col" data-n="3">COL 3</button>'
          + '</div>';
        html += '<div class="game-acts">'
          + '<button type="button" class="btn' + (slot.mode === 'split' ? ' gold' : '') + '" data-act="ds-mode" data-id="split">SPLIT 17:1</button>'
          + '<button type="button" class="btn' + (slot.mode === 'street' ? ' gold' : '') + '" data-act="ds-mode" data-id="street">STREET 11:1</button>'
          + '<button type="button" class="btn' + (slot.mode === 'corner' ? ' gold' : '') + '" data-act="ds-mode" data-id="corner">CORNER 8:1</button>'
          + '<button type="button" class="btn' + (slot.mode === 'six' ? ' gold' : '') + '" data-act="ds-mode" data-id="six">SIX LINE 5:1</button>'
          + '</div>';
        return html;
      }
      function betAmt(type) {
        return (slot.bets || []).reduce(function (a, b) { return a + (b.type === type ? b.amount : 0); }, 0);
      }

      function wheelPaint(doubleRing) {
        var step = 360 / POCKETS.length;
        var parts = POCKETS.map(function (p, i) {
          var col = p === 'BONUS' ? '#d4a017' : ((p === 0 || p === '00') ? '#0a7a32' : (REDS[p] ? '#b01018' : '#1a1a1a'));
          var span = p === 'BONUS' ? step * 1.5 : step * (POCKETS.length - 0.5) / (POCKETS.length - 1);
          return { col: col, span: span };
        });
        var used = 0;
        var stops = parts.map(function (p) {
          var a = used; used += p.span;
          return p.col + ' ' + a + 'deg ' + used + 'deg';
        });
        if (used < 360) stops.push('#1a1a1a ' + used + 'deg 360deg');
        return 'conic-gradient(' + stops.join(',') + ')';
      }

      function stageHtml() {
        var phase = slot.round && slot.round.phase;
        var html = '<div class="cosmic-stage">';
        html += '<div class="plinko" id="dsPlinko">';
        for (var r = 0; r < 5; r++) {
          html += '<div class="plinko-row">';
          var cols = r % 2 ? 6 : 5;
          for (var c = 0; c < cols; c++) html += '<i class="peg"></i>';
          html += '</div>';
        }
        html += '<i class="dropball" id="dsBall" hidden></i></div>';
        if (phase === 'bonus' || phase === 'bonus-land') {
          html += '<div class="vwheel-scene dual"><div class="vwheel outer spinning" id="dsOuter" style="background:' + wheelPaint(true) + '"></div>'
            + '<div class="vwheel inner spinning" id="dsInner" style="background:' + wheelPaint(true) + '"><b class="vhub">2X</b></div><i class="vpointer"></i></div>';
        } else {
          html += '<div class="vwheel-scene"><div class="vwheel' + (phase === 'drop' || phase === 'land' ? ' spinning' : '') + '" id="dsWheel" style="background:' + wheelPaint() + '"><b class="vhub">VE</b></div><i class="vpointer"></i></div>';
        }
        html += '</div>';
        return html;
      }

      function body() {
        var html = '<div class="floor-status" id="floorStatus"></div>';
        html += '<div class="rules-strip">American wheel plus a wide yellow BONUS pocket. BONUS pays 11:1 and awards a free double spin on two rings.</div>';
        var panel = F.rackHtml(slot.chip) + layout()
          + '<div class="felt-acts">'
          + '<button type="button" class="btn" data-act="ds-repeat">REPEAT</button>'
          + '<button type="button" class="btn" data-act="ds-double">2X</button>'
          + '<button type="button" class="btn" data-act="ds-undo">UNDO</button>'
          + '<button type="button" class="btn" data-act="ds-clear">CLEAR</button>'
          + '</div>';
        if (!slot.round) panel += '<button type="button" class="pushroll" data-act="ds-drop">DROP BALL</button>';
        else if (slot.round.phase === 'bonus') panel += '<button type="button" class="pushroll" data-act="ds-bonus-drop">DOUBLE SPIN</button>';
        panel += '<div class="rules-strip">On the layout ' + api.money(total()) + ' · Bonus pocket is 50% wider · Double hit pays double</div>';
        html += F.splitPlay(stageHtml(), panel);
        return html;
      }

      function render() {
        if (!F.$('floorBody')) return;
        F.paintMeters(api, slot, slot.round ? slot.round.wagered : total(), slot.lastWin);
        F.$('floorBody').className = 'floor-body felt-red';
        F.$('floorBody').innerHTML = body();
        var st = F.$('floorStatus');
        var phase = slot.round && slot.round.phase;
        if (st) {
          if (phase === 'bonus') st.textContent = 'BONUS · FREE DOUBLE SPIN';
          else if (phase === 'drop' || phase === 'land') st.textContent = 'BALL DROPPING';
          else st.textContent = slot.machine < 100 ? 'INSERT MONEY' : 'PLACE YOUR BETS';
        }
      }

      function addBet(bet) {
        if (slot.round) return;
        slot.undo = slot.undo || [];
        slot.undo.push(JSON.parse(JSON.stringify(slot.bets)));
        slot.bets.push(bet);
        F.sndChip(api);
        api.save(); render();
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

      function dropBall() {
        if (busy || slot.round || slot.handpay) return;
        var wager = total();
        if (wager < 100) { api.toast('Minimum spin is $1.00'); return; }
        var msg = F.takeBet(api, slot, wager);
        if (msg) { api.toast(msg); return; }
        busy = true;
        slot.lastBets = JSON.parse(JSON.stringify(slot.bets));
        var pocket = M.doubleSpinPocket();
        slot.round = { phase: 'land', pocket: pocket, wagered: wager, bonusPay: 0 };
        api.save(); render();
        var ball = F.$('dsBall');
        if (ball) ball.hidden = false;
        F.sndWheel(api);
        api.wait(api.FAST ? 20 : 900).then(function () {
          if (!slot.round) { busy = false; return; }
          afterFirst(pocket);
        });
      }

      function afterFirst(pocket) {
        slot.history = (slot.history || []).concat([pocket]).slice(-40);
        if (pocket === 'BONUS') {
          var bonusPay = 0;
          (slot.lastBets || []).forEach(function (b) { bonusPay += M.doubleSpinPays(b, 'BONUS'); });
          slot.round.phase = 'bonus';
          slot.round.bonusPay = bonusPay;
          api.sndBig();
          api.save();
          render();
          var st = F.$('floorStatus');
          if (st) st.textContent = 'BONUS · ' + api.money(bonusPay) + ' · FREE DOUBLE SPIN';
          if (api.FAST) bonusDrop();
          return;
        }
        finishRound(M.settleDoubleSpin(slot.lastBets || slot.bets, pocket).payout, 'Double Spin ' + pocket);
      }

      function bonusDrop() {
        if (!slot.round || slot.round.phase !== 'bonus') return;
        slot.round.phase = 'bonus-land';
        var inner = M.doubleSpinPocket();
        var outer = M.doubleSpinPocket();
        slot.round.inner = inner;
        slot.round.outer = outer;
        api.save(); render();
        F.sndWheel(api);
        api.wait(api.FAST ? 20 : 1000).then(function () {
          if (!slot.round) { busy = false; return; }
          var rest = (slot.lastBets || []).filter(function (b) { return b.type !== 'bonus'; });
          var bonusBets = (slot.lastBets || []).filter(function (b) { return b.type === 'bonus'; });
          var ring = M.settleDoubleSpinBonus(rest.concat(bonusBets), inner, outer);
          var pay = (slot.round.bonusPay || 0) + ring.payout;
          slot.history = (slot.history || []).concat([inner, outer]).slice(-40);
          finishRound(pay, 'Double Spin bonus ' + inner + '/' + outer);
        });
      }

      function finishRound(payout, note) {
        slot.bets = [];
        slot.round = null;
        busy = false;
        var kind = F.settle(api, slot, payout, note);
        render();
        var st = F.$('floorStatus');
        if (st) st.textContent = note + ' · ' + api.money(payout);
        if (kind === 'handpay') F.openHandpay(api, slot, render);
      }

      function prepareCashOut() {
        if (!slot.round) return;
        if (slot.round.phase === 'bonus' || slot.round.phase === 'bonus-land') {
          var inner = slot.round.inner != null ? slot.round.inner : M.doubleSpinPocket();
          var outer = slot.round.outer != null ? slot.round.outer : M.doubleSpinPocket();
          var rest = (slot.lastBets || []).filter(function (b) { return b.type !== 'bonus'; });
          var bonusBets = (slot.lastBets || []).filter(function (b) { return b.type === 'bonus'; });
          var ring = M.settleDoubleSpinBonus(rest.concat(bonusBets), inner, outer);
          finishRound((slot.round.bonusPay || 0) + ring.payout, 'Double Spin cash-out bonus');
          return;
        }
        var pocket = slot.round.pocket;
        if (pocket === 'BONUS') {
          var bonusPay = slot.round.bonusPay || 0;
          var inner2 = M.doubleSpinPocket();
          var outer2 = M.doubleSpinPocket();
          var rest2 = (slot.lastBets || []).filter(function (b) { return b.type !== 'bonus'; });
          var bonusBets2 = (slot.lastBets || []).filter(function (b) { return b.type === 'bonus'; });
          finishRound(bonusPay + M.settleDoubleSpinBonus(rest2.concat(bonusBets2), inner2, outer2).payout, 'Double Spin cash-out');
          return;
        }
        finishRound(M.settleDoubleSpin(slot.lastBets || slot.bets, pocket).payout, 'Double Spin ' + pocket);
      }

      F.$('stage').innerHTML = F.chrome('DOUBLE SPIN');
      render();
      if (slot.handpay) F.openHandpay(api, slot, render);
      return {
        handleAct: function (act, el) {
          if (act === 'chip') { slot.chip = +el.dataset.cents; F.sndChip(api); render(); return true; }
          if (act === 'ds-straight') { if (!slot.round) insideFrom(el.dataset.n); return true; }
          if (act === 'ds-bonus') { if (!slot.round) addBet({ type: 'bonus', amount: slot.chip }); return true; }
          if (act === 'ds-mode') { slot.mode = slot.mode === el.dataset.id ? '' : el.dataset.id; render(); return true; }
          if (act === 'ds-out') { if (!slot.round) addBet({ type: el.dataset.id, amount: slot.chip }); return true; }
          if (act === 'ds-dozen') { if (!slot.round) addBet({ type: 'dozen', n: +el.dataset.n, amount: slot.chip }); return true; }
          if (act === 'ds-col') { if (!slot.round) addBet({ type: 'column', n: +el.dataset.n, amount: slot.chip }); return true; }
          if (act === 'ds-clear') { if (!slot.round) { slot.bets = []; slot.undo = []; api.save(); render(); } return true; }
          if (act === 'ds-undo') { if (!slot.round && slot.undo && slot.undo.length) slot.bets = slot.undo.pop(); api.save(); render(); return true; }
          if (act === 'ds-double') { if (!slot.round) { slot.bets = (slot.bets || []).map(function (b) { return Object.assign({}, b, { amount: b.amount * 2 }); }); api.save(); render(); } return true; }
          if (act === 'ds-repeat') { if (!slot.round) { slot.bets = JSON.parse(JSON.stringify(slot.lastBets || [])); api.save(); render(); } return true; }
          if (act === 'ds-drop') { dropBall(); return true; }
          if (act === 'ds-bonus-drop') { bonusDrop(); return true; }
          if (act === 'help') {
            api.openSheet('<h2>DOUBLE SPIN ROULETTE</h2><p>Vertical gravity wheel with 0, 00, 1–36, and a yellow BONUS pocket that is 50% wider. DROP BALL sends the ball through the pegs. A regular pocket pays standard roulette odds. BONUS pays the Bonus bet 11:1 and keeps every bet standing for a free double spin on two concentric rings. One ring pays standard odds, both rings pay double. Bonus on one ring pays 120:1, both rings 1,200:1.</p>' + F.helpFoot(api));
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
