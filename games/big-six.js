(function () {
  var M = window.CasinoMath;
  var F = window.VEFloor;
  var SPOTS = [
    { id: 1, label: '$1  1:1' },
    { id: 2, label: '$2  2:1' },
    { id: 5, label: '$5  5:1' },
    { id: 10, label: '$10  10:1' },
    { id: 20, label: '$20  20:1' },
    { id: 'joker', label: 'JOKER 40:1' },
    { id: 'logo', label: 'VEGAS STAR 40:1' }
  ];

  VE.register({
    id: 'big-six',
    name: 'Big Six',
    note: 'Money wheel · Joker 40:1',
    available: true,
    order: 30,
    fresh: function () { return F.freshBase({ bets: {}, lastBets: {} }); },
    normalize: function (st) { return F.normalizeBase(st, function (s) { s.bets = s.bets || {}; }); },
    mount: function (api) {
      var slot = api.gs();
      var busy = false;
      function canLeave() { return !slot.round && !slot.handpay && !busy; }
      function total() {
        return SPOTS.reduce(function (a, s) { return a + (slot.bets[s.id] || 0); }, 0);
      }
      function stopLabel(v) {
        if (v === 'joker') return 'JOKER';
        if (v === 'logo') return 'STAR';
        return '$' + v;
      }
      function stopFill(v) {
        if (v === 1) return '#1f9a42';
        if (v === 2) return '#1d5aaa';
        if (v === 5) return '#c42838';
        if (v === 10) return '#7a2aaa';
        if (v === 20) return '#e0a020';
        if (v === 'joker') return '#1a1208';
        return '#f0d060';
      }
      function wheelHtml() {
        var stops = M.BIG_SIX;
        var n = stops.length;
        var slice = 360 / n;
        var rot = slot.wheelRot || 0;
        var html = '<div class="six-scene">';
        html += '<div class="six-flapper" aria-hidden="true"></div>';
        html += '<div class="sixwheel' + (slot.round ? ' spinning' : '') + '" id="sixwheel" data-stops="' + n + '" style="transform:rotate(' + rot + 'deg)">';
        html += '<svg class="six-svg" viewBox="0 0 200 200" aria-hidden="true">';
        html += '<circle cx="100" cy="100" r="98" fill="#3a2410"/>';
        for (var i = 0; i < n; i++) {
          var a0 = (i * slice - 90) * Math.PI / 180;
          var a1 = ((i + 1) * slice - 90) * Math.PI / 180;
          var x0 = 100 + Math.cos(a0) * 90;
          var y0 = 100 + Math.sin(a0) * 90;
          var x1 = 100 + Math.cos(a1) * 90;
          var y1 = 100 + Math.sin(a1) * 90;
          html += '<path d="M100 100 L' + x0.toFixed(2) + ' ' + y0.toFixed(2) + ' A90 90 0 0 1 ' + x1.toFixed(2) + ' ' + y1.toFixed(2) + ' Z" fill="' + stopFill(stops[i]) + '" stroke="#ffe7a0" stroke-width="0.6"/>';
          var mid = ((i + 0.5) * slice - 90) * Math.PI / 180;
          var tx = 100 + Math.cos(mid) * 68;
          var ty = 100 + Math.sin(mid) * 68;
          var ink = (stops[i] === 20 || stops[i] === 'logo') ? '#1a1004' : '#fffef8';
          html += '<text x="' + tx.toFixed(2) + '" y="' + ty.toFixed(2) + '" fill="' + ink + '" font-size="7" font-weight="900" text-anchor="middle" dominant-baseline="middle" transform="rotate(' + ((i + 0.5) * slice) + ' ' + tx.toFixed(2) + ' ' + ty.toFixed(2) + ')">' + stopLabel(stops[i]) + '</text>';
          var px = 100 + Math.cos(a0) * 94;
          var py = 100 + Math.sin(a0) * 94;
          html += '<circle cx="' + px.toFixed(2) + '" cy="' + py.toFixed(2) + '" r="2.1" fill="#e8c56a" stroke="#8a6410" stroke-width="0.6"/>';
        }
        html += '<circle cx="100" cy="100" r="28" fill="#1a0c10" stroke="#e0b44a" stroke-width="3"/>';
        html += '<text x="100" y="104" text-anchor="middle" font-size="11" font-weight="900" fill="#ffe7a0">BIG 6</text>';
        html += '</svg></div></div>';
        return html;
      }
      function body() {
        var html = '<div class="floor-status" id="floorStatus"></div>';
        html += '<div class="rules-strip">54 stops · $1×24 · $2×15 · $5×7 · $10×4 · $20×2 · Joker · Vegas Star</div>';
        html += wheelHtml();
        html += '<div class="hand-lab" id="sixLand">' + (slot.lastLand != null ? String(M.BIG_SIX[slot.lastLand]).toUpperCase() : 'SPIN THE WHEEL') + '</div>';
        html += '<div class="game-acts six-spots">' + SPOTS.map(function (s) {
          return F.spotBtn('six-spot', s.id, s.label, slot.bets[s.id] || 0);
        }).join('') + '</div>';
        return html;
      }
      function actions() {
        return F.rackHtml(slot.chip)
          + '<div class="felt-acts"><button type="button" class="btn" data-act="six-clear">CLEAR</button>'
          + '<button type="button" class="btn" data-act="six-rebet">REBET</button>'
          + '<button type="button" class="btn gold" data-act="six-spin">SPIN</button></div>';
      }
      function render() {
        if (!F.$('floorBody')) return;
        F.paintMeters(api, slot, total(), slot.lastWin);
        F.$('floorBody').className = 'floor-body felt-red';
        F.$('floorBody').innerHTML = body();
        F.setActions(actions());
        bindTable();
        var st = F.$('floorStatus');
        if (st) st.textContent = slot.round ? 'WHEEL SPINNING' : 'PLACE A BET';
      }
      function prepareCashOut() {
        if (!slot.round) return;
        var index = slot.round.index;
        var pay = 0;
        var locked = slot.lastBets || slot.bets;
        SPOTS.forEach(function (s) { pay += M.bigSixPay(s.id, index, locked[s.id] || 0); });
        slot.lastLand = index;
        slot.round = null;
        busy = false;
        F.settle(api, slot, pay, 'Big Six ' + M.BIG_SIX[index]);
        render();
      }

      function spin() {
        if (busy || slot.round || slot.handpay) return;
        var wager = total();
        if (wager < 100) { api.toast('Minimum bet is $1.00'); return; }
        var msg = F.takeBet(api, slot, wager);
        if (msg) { api.toast(msg); return; }
        busy = true;
        slot.lastBets = Object.assign({}, slot.bets);
        var index = M.spinBigSix();
        var slice = 360 / M.BIG_SIX.length;
        var turns = api.FAST ? 1 : 5;
        slot.wheelRot = (slot.wheelRot || 0) + turns * 360 + (360 - (index + 0.5) * slice) - ((slot.wheelRot || 0) % 360);
        slot.round = { index: index, wagered: wager };
        api.save(); render();
        var ticks = api.FAST ? 2 : 16;
        var i = 0;
        var spinMs = F.pace(api, 'wheel');
        var tick = function () {
          if (i++ < ticks) { F.sndWheel(api); api.wait(Math.round(spinMs / ticks)).then(tick); return; }
          var pay = 0;
          var locked = slot.lastBets || slot.bets;
          var wagered = slot.round && slot.round.wagered != null ? slot.round.wagered : total();
          SPOTS.forEach(function (s) { pay += M.bigSixPay(s.id, index, locked[s.id] || 0); });
          slot.lastLand = index;
          slot.round = null;
          busy = false;
          var land = String(M.BIG_SIX[index]).toUpperCase();
          F.finishRound(api, slot, {
            payout: pay,
            wagered: wagered,
            title: pay > wagered ? land + ' — PAID ' + api.money(pay) : (pay > 0 ? land + ' — ' + api.money(pay) : land + ' — HOUSE WINS'),
            detail: 'Wheel stopped on ' + land,
            note: 'Big Six ' + M.BIG_SIX[index]
          }, render);
          var st = F.$('floorStatus');
          if (st) st.textContent = land + ' · ' + api.money(pay);
        };
        tick();
      }

      function spotId(id) { return id === 'joker' || id === 'logo' || id === 'star' ? (id === 'star' ? 'logo' : id) : +id; }
      function placeSpot(id, cents) {
        if (slot.round) return;
        id = spotId(id);
        var add = F.clampAdd(cents || slot.chip, slot.machine - total(), F.SPOT_MAX, slot.bets[id] || 0, F.TABLE_MAX, total());
        if (!add) return;
        slot.bets[id] = (slot.bets[id] || 0) + add;
        F.sndChip(api); api.save(); render();
      }
      function removeSpot(id) {
        if (slot.round) return;
        slot.bets[spotId(id)] = 0;
        F.sndChip(api); api.save(); render();
      }
      function moveSpot(from, to) {
        if (slot.round) return;
        from = spotId(from); to = spotId(to);
        var n = slot.bets[from] || 0;
        if (!n || from === to) return;
        slot.bets[from] = 0;
        var fit = F.clampAdd(n, n, F.SPOT_MAX, slot.bets[to] || 0, F.TABLE_MAX, total());
        slot.bets[to] = (slot.bets[to] || 0) + fit;
        if (fit < n) slot.bets[from] = n - fit;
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

      F.$('stage').innerHTML = F.chrome('BIG SIX');
      render();
      if (slot.handpay) F.openHandpay(api, slot, render);
      return {
        handleAct: function (act, el) {
          if (act === 'chip') { slot.chip = +el.dataset.cents; render(); return true; }
          if (act === 'six-spot') { placeSpot(el.dataset.id, slot.chip); return true; }
          if (act === 'six-clear') { if (!slot.round) { slot.bets = {}; api.save(); render(); } return true; }
          if (act === 'six-rebet') {
            if (!slot.round) {
              slot.bets = {};
              var last = slot.lastBets || {};
              SPOTS.forEach(function (s) { if (last[s.id]) placeSpot(s.id, last[s.id]); });
              api.save(); render();
            }
            return true;
          }
          if (act === 'six-spin') { spin(); return true; }
          if (act === 'help') {
            api.openSheet('<h2>BIG SIX</h2><p>Classic money wheel with 54 stops. Bet $1, $2, $5, $10, $20, Joker, or Vegas Star. Matching spots pay 1:1 through 20:1. Joker and Vegas Star pay 40:1. Drag chips onto a spot, move a stack, or drag it off the felt to pick it up.</p>' + F.helpFoot(api));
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
