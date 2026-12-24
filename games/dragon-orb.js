(function () {
  var S = window.SlotMath;
  var M = window.CasinoMath;
  var F = window.VEFloor;
  var ART = window.VESlotArt;
  var DENOMS = [1, 5, 25, 100, 500];

  VE.register({
    id: 'dragon-orb',
    name: 'Dragon Orb Hold & Spin',
    note: 'Gold orbs · 3 respins · Grand',
    available: true,
    order: 41,
    section: 'slots',
    fresh: function () { return F.freshBase({ denom: 25, creditsBet: 25, grid: [] }); },
    normalize: function (st) {
      return F.normalizeBase(st, function (s) {
        s.denom = DENOMS.indexOf(s.denom) === -1 ? 25 : s.denom;
        s.creditsBet = Math.max(1, s.creditsBet || 25);
      });
    },
    mount: function (api) {
      var slot = api.gs();
      var busy = false;
      function canLeave() { return !slot.round && !slot.handpay && !busy; }
      function betCents() { return slot.denom * slot.creditsBet; }
      function cellArt(cell) {
        if (!cell) return ART.symbol('blank');
        if (cell.kind === 'cash' || cell.kind === 'MINI' || cell.kind === 'MINOR' || cell.kind === 'MAJOR') return ART.orb(cell);
        return ART.symbol(cell.kind);
      }
      function gridHtml(grid, locked) {
        var html = '<div class="slot-grid dragon">';
        for (var r = 0; r < 3; r++) for (var c = 0; c < 5; c++) {
          var cell = locked ? locked[r][c] : (grid && grid[r] ? grid[r][c] : null);
          var kind = cell ? cell.kind : 'blank';
          html += '<div class="slot-cell o-' + kind + (locked && locked[r][c] ? ' lock' : '') + '">' + cellArt(cell) + '</div>';
        }
        return html + '</div>';
      }
      function body() {
        var r = slot.round;
        var html = '<div class="floor-status" id="floorStatus"></div>';
        html += '<div class="jp-row"><span>MINI</span><span>MINOR</span><span>MAJOR</span><span>GRAND 500×</span></div>';
        var show = slot.grid;
        if (!show || !show.length) {
          show = [];
          for (var rr = 0; rr < 3; rr++) {
            show[rr] = [];
            for (var cc = 0; cc < 5; cc++) show[rr][cc] = { kind: (rr === 1 && cc === 2) ? 'pic' : 'low' };
          }
        }
        html += r && r.kind === 'hold' ? gridHtml(null, r.locked) : gridHtml(show);
        html += '<div class="rules-strip">6+ Gold Orbs lock Hold & Spin. Each new orb resets 3 respins. Fill all 15 for the Grand. 3 Gongs start free games with a giant center symbol.</div>';
        return html;
      }
      function actions() {
        var r = slot.round;
        var label = r && r.kind === 'hold' ? 'RESPIN ' + r.respins : r && r.kind === 'free' ? 'FREE GAME' : 'SPIN';
        return '<div class="slot-ctrl">'
          + '<button type="button" class="btn" data-act="slot-den">' + api.money(slot.denom) + '</button>'
          + '<button type="button" class="btn" data-act="slot-bet">BET ' + slot.creditsBet + '</button>'
          + '<button type="button" class="btn" data-act="slot-max">MAX BET</button>'
          + '<button type="button" class="btn gold slot-spin" data-act="slot-spin">' + label + '</button>'
          + '</div>';
      }
      function render() {
        if (!F.$('floorBody')) return;
        F.paintMeters(api, slot, betCents(), slot.lastWin);
        F.$('floorBody').className = 'floor-body slot-cab dragon-cab';
        F.$('floorBody').innerHTML = body();
        F.setActions(actions());
        var st = F.$('floorStatus');
        if (st) st.textContent = slot.round ? (slot.round.kind === 'hold' ? 'HOLD & SPIN' : 'FREE GAMES ' + slot.round.left) : 'SPIN';
      }
      function finish(payout, wagered, note) {
        slot.round = null; busy = false;
        F.finishRound(api, slot, { payout: payout, wagered: wagered, detail: note, note: note }, render);
      }
      function spin() {
        if (busy || slot.handpay) return;
        if (slot.round && slot.round.kind === 'hold') { respin(); return; }
        if (slot.round && slot.round.kind === 'free') { free(); return; }
        var msg = F.takeBet(api, slot, betCents());
        if (msg) { api.toast(msg); return; }
        var res = S.dragonSpin();
        slot.grid = res.grid;
        if (res.hold) {
          var hold = S.startHoldSpin(res.grid);
          slot.round = { kind: 'hold', locked: hold.locked, respins: 3, filled: hold.filled, credits: res.credits, wagered: betCents() };
          api.save(); render(); return;
        }
        if (res.free) {
          slot.round = { kind: 'free', left: 8, credits: res.credits, wagered: betCents() };
          api.save(); render(); return;
        }
        finish(res.credits * slot.denom, betCents(), res.credits ? 'Line win' : 'No win');
      }
      function respin() {
        var r = slot.round;
        var state = { locked: r.locked, respins: r.respins, filled: r.filled };
        var out = S.holdRespin(state);
        r.locked = state.locked; r.respins = state.respins; r.filled = state.filled;
        if (out.done) {
          var pay = S.holdPayout(state, slot.denom) + r.credits * slot.denom;
          finish(pay, r.wagered, out.grand ? 'GRAND JACKPOT' : 'Hold & Spin');
          return;
        }
        api.save(); render();
      }
      function free() {
        var r = slot.round;
        var out = S.dragonFreeSpin();
        slot.grid = out.grid;
        r.credits += out.credits;
        r.left -= 1;
        if (out.orbs >= 6) {
          var hold = S.startHoldSpin(out.grid);
          slot.round = { kind: 'hold', locked: hold.locked, respins: 3, filled: hold.filled, credits: r.credits, wagered: r.wagered };
          api.save(); render(); return;
        }
        if (r.left <= 0) { finish(r.credits * slot.denom, r.wagered, 'Free games'); return; }
        api.save(); render();
      }
      function prepareCashOut() {
        var guard = 0;
        while (slot.round && guard++ < 40) {
          if (slot.round.kind === 'hold') respin();
          else if (slot.round.kind === 'free') free();
          else break;
        }
      }

      F.$('stage').innerHTML = F.chrome('DRAGON ORB');
      render();
      if (slot.handpay) F.openHandpay(api, slot, render);
      return {
        handleAct: function (act) {
          if (act === 'slot-spin') { spin(); return true; }
          if (act === 'slot-den') {
            if (slot.round) return true;
            slot.denom = DENOMS[(DENOMS.indexOf(slot.denom) + 1) % DENOMS.length];
            slot.creditsBet = M.clampStep(slot.creditsBet, 50, slot.denom, slot.machine) || 1;
            api.save(); render(); return true;
          }
          if (act === 'slot-bet') {
            if (slot.round) return true;
            slot.creditsBet = slot.creditsBet >= 50 ? 1 : slot.creditsBet + 1;
            slot.creditsBet = M.clampStep(slot.creditsBet, 50, slot.denom, slot.machine) || 1;
            api.save(); render(); return true;
          }
          if (act === 'slot-max') {
            if (slot.round) return true;
            slot.creditsBet = M.clampStep(50, 50, slot.denom, slot.machine) || 1;
            api.save(); render(); return true;
          }
          if (act === 'help') {
            api.openSheet('<h2>DRAGON ORB HOLD & SPIN</h2><p>Gold orbs carry cash or Mini, Minor, and Major. Six orbs lock and start 3 respins. Every new orb resets the respins to 3. Filling all 15 positions awards the Grand. Three Gong scatters start free games with a giant 3×3 center symbol.</p>' + F.helpFoot(api));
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
