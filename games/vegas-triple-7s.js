(function () {
  var S = window.SlotMath;
  var M = window.CasinoMath;
  var F = window.VEFloor;
  var DENOMS = [1, 5, 25, 100, 500];
  var LABEL = { cherry: 'CHERRY', bar: 'BAR', bar2: 'BAR BAR', bar3: 'BAR×3', seven: '7', wild2: '2× WILD', wild3: '3× WILD', wheel: 'WHEEL', blank: '—' };

  VE.register({
    id: 'vegas-triple-7s',
    name: 'Vegas Triple 7s',
    note: 'Classic 3-reel stepper · Bonus wheel',
    available: true,
    order: 42,
    section: 'slots',
    fresh: function () { return F.freshBase({ denom: 25, creditsBet: 3, reels: ['seven', 'seven', 'seven'] }); },
    normalize: function (st) {
      return F.normalizeBase(st, function (s) {
        s.denom = DENOMS.indexOf(s.denom) === -1 ? 25 : s.denom;
        s.creditsBet = Math.max(1, Math.min(5, s.creditsBet || 3));
        s.reels = s.reels || ['blank', 'blank', 'blank'];
      });
    },
    mount: function (api) {
      var slot = api.gs();
      var busy = false;
      function canLeave() { return !slot.round && !slot.handpay && !busy; }
      function betCents() { return slot.denom * slot.creditsBet; }
      function body() {
        var html = '<div class="floor-status" id="floorStatus"></div>';
        html += '<div class="stepper">' + slot.reels.map(function (s) { return '<div class="reel">' + (LABEL[s] || s) + '</div>'; }).join('') + '</div>';
        html += '<div class="rules-strip">Cherries pay 1 / 4 / 10. Bars and 7s pay left to right. Double and Triple wilds multiply. Wheel on reel 3 spins the bonus wheel.</div>';
        html += '<div class="game-acts"><button type="button" class="btn" data-act="slot-den">' + api.money(slot.denom) + '</button>'
          + '<button type="button" class="btn" data-act="slot-bet">BET ' + slot.creditsBet + '</button></div>';
        html += '<div class="bet-spot on"><span class="spot-lab">WAGER</span>' + F.betChip(betCents()) + '</div>';
        return html;
      }
      function actions() {
        return '<div class="felt-acts"><button type="button" class="btn gold" data-act="slot-spin">' + (slot.round ? 'SPIN WHEEL' : 'SPIN') + '</button></div>';
      }
      function render() {
        if (!F.$('floorBody')) return;
        F.paintMeters(api, slot, betCents(), slot.lastWin);
        F.$('floorBody').className = 'floor-body slot-cab t7-cab';
        F.$('floorBody').innerHTML = body();
        F.setActions(actions());
        var st = F.$('floorStatus');
        if (st) st.textContent = slot.round ? 'BONUS WHEEL' : 'SPIN';
      }
      function finish(payout, wagered, note) {
        slot.round = null; busy = false;
        F.finishRound(api, slot, { payout: payout, wagered: wagered, detail: note, note: note }, render);
      }
      function spin() {
        if (busy || slot.handpay) return;
        if (slot.round) {
          var w = S.t7Wheel();
          finish((slot.round.credits + w.credits) * slot.denom, slot.round.wagered, 'Wheel ' + w.credits + ' credits');
          return;
        }
        var msg = F.takeBet(api, slot, betCents());
        if (msg) { api.toast(msg); return; }
        var res = S.t7Spin();
        slot.reels = res.reels;
        if (res.wheel) {
          slot.round = { credits: res.credits * slot.creditsBet, wagered: betCents() };
          api.save(); render(); return;
        }
        finish(res.credits * slot.creditsBet * slot.denom, betCents(), res.credits ? 'Winner' : 'No win');
      }
      function prepareCashOut() { if (slot.round) spin(); }

      F.$('stage').innerHTML = F.chrome('VEGAS TRIPLE 7s');
      render();
      if (slot.handpay) F.openHandpay(api, slot, render);
      return {
        handleAct: function (act) {
          if (act === 'slot-spin') { spin(); return true; }
          if (act === 'slot-den') {
            if (slot.round) return true;
            slot.denom = DENOMS[(DENOMS.indexOf(slot.denom) + 1) % DENOMS.length];
            api.save(); render(); return true;
          }
          if (act === 'slot-bet') {
            if (slot.round) return true;
            slot.creditsBet = slot.creditsBet === 5 ? 1 : slot.creditsBet + 1;
            api.save(); render(); return true;
          }
          if (act === 'help') {
            api.openSheet('<h2>VEGAS TRIPLE 7s</h2><p>Classic 3-reel stepper. Cherries, bars, and 7s. Double wild 2× and Triple wild 3×. A Wheel on reel 3 awards a bonus wheel spin.</p>' + F.helpFoot(api));
            return true;
          }
          if (act === 'hp-credit') { F.payHand(api, slot, 'credit', render); return true; }
          if (act === 'hp-ticket') { F.payHand(api, slot, 'ticket', render); return true; }
          if (act === 'hp-cash') { F.payHand(api, slot, 'cash', render); return true; }
          if (act === 'cash') { prepareCashOut(); return false; }
          return false;
        },
        canLeave: canLeave, prepareCashOut: prepareCashOut, render: render,
        shutdown: function () { var s = F.$('stage'); if (s) s.innerHTML = ''; }
      };
    }
  });
})();
