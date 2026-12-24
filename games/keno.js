(function () {
  var M = window.CasinoMath;
  var F = window.VEFloor;
  var DENOMS = [100, 500, 1000];

  VE.register({
    id: 'keno',
    name: 'Keno',
    note: '80 spots · 20-ball draw',
    available: true,
    order: 27,
    fresh: function () { return F.freshBase({ picks: [], denom: 100, mult: 1, drawn: [] }); },
    normalize: function (st) { return F.normalizeBase(st, function (s) { s.picks = s.picks || []; s.drawn = s.drawn || []; s.denom = DENOMS.indexOf(s.denom) === -1 ? 100 : s.denom; s.mult = Math.max(1, Math.min(10, s.mult || 1)); }); },
    mount: function (api) {
      var slot = api.gs();
      var busy = false;
      function canLeave() { return !slot.round && !slot.handpay && !busy; }
      function bet() { return slot.denom * slot.mult; }

      function paytable() {
        var n = slot.picks.length;
        if (n < 2) return '<div class="rules-strip">Pick 2 to 10 spots to see the paytable.</div>';
        var row = M.KENO_PAY[n] || {};
        return '<div class="rules-strip">PICK ' + n + ' · ' + Object.keys(row).map(function (k) { return k + ' hits ' + row[k] + ' for 1'; }).join(' · ') + '</div>';
      }
      function body() {
        var drawn = {};
        (slot.shown || []).forEach(function (n) { drawn[n] = 1; });
        var html = '<div class="floor-status" id="floorStatus"></div>' + paytable();
        var stage = '<div class="keno-board">';
        for (var i = 1; i <= 80; i++) {
          var cls = (slot.picks.indexOf(i) !== -1 ? ' pick' : '') + (drawn[i] ? ' drawn' : '') + (drawn[i] && slot.picks.indexOf(i) !== -1 ? ' hit' : '');
          stage += '<button type="button" class="' + cls + '" data-act="k-spot" data-n="' + i + '">' + i + '</button>';
        }
        stage += '</div>';
        var panel = '<div class="bet-spot' + (slot.picks.length ? ' on' : '') + '"><span class="spot-lab">PICKS ' + slot.picks.length + ' · ' + api.money(bet()) + '</span>' + F.betChip(slot.picks.length ? bet() : 0) + '</div>';
        html += F.splitPlay(stage, panel);
        return html;
      }
      function actions() {
        return '<div class="game-acts">'
          + '<button type="button" class="btn" data-act="k-quick">QUICK PICK</button>'
          + '<button type="button" class="btn" data-act="k-clear">CLEAR</button>'
          + '<button type="button" class="btn" data-act="k-den">' + api.money(slot.denom) + '</button>'
          + '<button type="button" class="btn" data-act="k-mult">BET x' + slot.mult + '</button>'
          + '<button type="button" class="btn" data-act="k-max">MAX BET</button>'
          + '<button type="button" class="btn gold" data-act="k-play">PLAY</button>'
          + '</div>';
      }
      function render() {
        if (!F.$('floorBody')) return;
        F.paintMeters(api, slot, bet(), slot.lastWin);
        F.$('floorBody').className = 'floor-body keno';
        F.$('floorBody').innerHTML = body();
        F.setActions(actions());
        var st = F.$('floorStatus');
        if (st) st.textContent = slot.round ? 'DRAWING' : ('PICKS ' + slot.picks.length + ' · ' + api.money(bet()));
      }
      function prepareCashOut() {
        if (!slot.round) return;
        slot.shown = (slot.drawn || []).slice();
        var catches = M.kenoCatches(slot.picks, slot.shown);
        var pay = M.kenoPay(slot.picks.length, catches) * bet();
        slot.round = null;
        busy = false;
        F.settle(api, slot, pay, 'Keno ' + catches + ' catches');
        render();
      }

      function play() {
        if (busy || slot.round || slot.handpay) return;
        if (slot.picks.length < 2 || slot.picks.length > 10) { api.toast('Pick 2 to 10 spots'); return; }
        var msg = F.takeBet(api, slot, bet());
        if (msg) { api.toast(msg); return; }
        busy = true;
        slot.round = { phase: 'draw' };
        slot.shown = [];
        var drawn = M.drawKeno();
        slot.drawn = drawn;
        api.save(); render();
        var i = 0;
        var step = function () {
          if (!slot.round) return;
          if (i < drawn.length) {
            slot.shown.push(drawn[i++]);
            if (slot.picks.indexOf(drawn[i - 1]) !== -1) api.sndHit();
            else api.sndTick();
            render();
            api.wait(F.pace(api, 'keno')).then(step);
            return;
          }
          var catches = M.kenoCatches(slot.picks, drawn);
          var pay = M.kenoPay(slot.picks.length, catches) * bet();
          slot.round = null;
          busy = false;
          F.finishRound(api, slot, {
            payout: pay,
            wagered: bet(),
            title: pay > 0 ? catches + ' CATCHES — PAID ' + api.money(pay) : 'NO CATCHES — HOUSE WINS',
            detail: catches + ' catches on ' + slot.picks.length + ' spots · paytable ' + M.kenoPay(slot.picks.length, catches) + ' for 1',
            note: 'Keno ' + catches + ' catches'
          }, render);
          var st = F.$('floorStatus');
          if (st) st.textContent = catches + ' CATCHES · ' + api.money(pay);
        };
        step();
      }

      F.$('stage').innerHTML = F.chrome('KENO');
      render();
      if (slot.handpay) F.openHandpay(api, slot, render);
      return {
        handleAct: function (act, el) {
          if (act === 'k-spot') {
            if (slot.round) return true;
            var n = +el.dataset.n;
            var i = slot.picks.indexOf(n);
            if (i === -1) { if (slot.picks.length >= 10) { api.toast('Ten spots max'); return true; } slot.picks.push(n); }
            else slot.picks.splice(i, 1);
            api.sndClick(); api.save(); render(); return true;
          }
          if (act === 'k-quick') {
            if (slot.round) return true;
            var want = Math.max(2, slot.picks.length || 8);
            var bag = [];
            for (var k = 1; k <= 80; k++) bag.push(k);
            slot.picks = [];
            while (slot.picks.length < want) {
              var j = (Math.random() * bag.length) | 0;
              slot.picks.push(bag.splice(j, 1)[0]);
            }
            api.save(); render(); return true;
          }
          if (act === 'k-clear') { if (!slot.round) { slot.picks = []; slot.shown = []; api.save(); render(); } return true; }
          if (act === 'k-den') { if (!slot.round) { slot.denom = DENOMS[(DENOMS.indexOf(slot.denom) + 1) % DENOMS.length]; slot.mult = M.clampStep(slot.mult, 10, slot.denom, slot.machine) || 1; api.save(); render(); } return true; }
          if (act === 'k-mult') { if (!slot.round) { slot.mult = M.clampStep(slot.mult === 10 ? 1 : slot.mult + 1, 10, slot.denom, slot.machine) || 1; api.save(); render(); } return true; }
          if (act === 'k-max') {
            if (!slot.round) {
              slot.mult = M.clampStep(10, 10, slot.denom, slot.machine) || 1;
              api.save(); render();
            }
            return true;
          }
          if (act === 'k-play') { play(); return true; }
          if (act === 'help') {
            api.openSheet('<h2>KENO</h2><p>Classic 80-spot Vegas video keno. Pick 2 to 10 numbers. Twenty balls drop. The live paytable follows the selected spot count. Paytable 4 from common Strip video keno.</p>' + F.helpFoot(api));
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
