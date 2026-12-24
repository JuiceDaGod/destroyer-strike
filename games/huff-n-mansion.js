(function () {
  var S = window.SlotMath;
  var M = window.CasinoMath;
  var F = window.VEFloor;
  var ART = window.VESlotArt;
  var DENOMS = [1, 5, 25, 100, 500];

  VE.register({
    id: 'huff-n-mansion',
    name: "Huff N' Mansion",
    note: '243 ways · Hard-Hat free spins',
    available: true,
    order: 40,
    section: 'slots',
    fresh: function () { return F.freshBase({ denom: 25, creditsBet: 25, grid: [], meters: { mini: 2500, minor: 6250, major: 25000, grand: 125000 } }); },
    normalize: function (st) {
      return F.normalizeBase(st, function (s) {
        s.denom = DENOMS.indexOf(s.denom) === -1 ? 25 : s.denom;
        s.creditsBet = Math.max(1, s.creditsBet || 25);
        s.meters = s.meters || { mini: 2500, minor: 6250, major: 25000, grand: 125000 };
      });
    },
    mount: function (api) {
      var slot = api.gs();
      var busy = false;
      function canLeave() { return !slot.round && !slot.handpay && !busy; }
      function betCents() { return slot.denom * slot.creditsBet; }
      function cell(sym) { return '<div class="slot-cell s-' + sym + '">' + ART.symbol(sym) + '</div>'; }
      function gridHtml(grid) {
        grid = grid || slot.grid;
        if (!grid || !grid.length) {
          grid = [['brick', 'straw', 'pig', 'tool', 'plan'], ['hat', 'wolf', 'stick', 'saw', 'brick'], ['plan', 'tool', 'pig', 'straw', 'stick']];
        }
        return '<div class="slot-grid huff">' + grid.map(function (row) { return row.map(cell).join(''); }).join('') + '</div>';
      }
      function meters() {
        var m = slot.meters;
        return '<div class="jp-row"><span>MINI ' + api.money(m.mini) + '</span><span>MINOR ' + api.money(m.minor) + '</span><span>MAJOR ' + api.money(m.major) + '</span><span>GRAND ' + api.money(m.grand) + '</span></div>';
      }
      function body() {
        var r = slot.round;
        var html = '<div class="floor-status" id="floorStatus"></div>' + meters();
        html += gridHtml(r && r.grid ? r.grid : slot.grid);
        if (r && r.frames) {
          html += '<div class="frame-row">' + r.frames.map(function (row) {
            return row.map(function (lv) { return '<i class="frame lv' + lv + '">' + (lv === 1 ? 'STRAW' : lv === 2 ? 'STICK' : lv === 3 ? 'BRICK' : '') + '</i>'; }).join('');
          }).join('') + '</div>';
        }
        html += '<div class="rules-strip">6+ Hard Hats or 3 Buzz Saws start the Mansion Free Spins. Wolf is wild. 243 ways.</div>';
        return html;
      }
      function actions() {
        var r = slot.round;
        var label = r && r.kind === 'free' ? 'FREE SPIN' : r && r.kind === 'blow' ? 'BLOW DOWN' : 'SPIN';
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
        F.$('floorBody').className = 'floor-body slot-cab huff-cab';
        F.$('floorBody').innerHTML = body();
        F.setActions(actions());
        var st = F.$('floorStatus');
        if (st) st.textContent = slot.round ? (slot.round.kind === 'blow' ? 'WOLF BLOWS THE HOUSES DOWN' : 'FREE SPINS ' + slot.round.spins) : 'SPIN';
      }
      function finish(payout, wagered, note) {
        slot.round = null; busy = false;
        F.finishRound(api, slot, { payout: payout, wagered: wagered, detail: note, note: note }, render);
      }
      function bumpMeters() {
        slot.meters.mini += Math.max(1, Math.round(betCents() * 0.02));
        slot.meters.minor += Math.max(1, Math.round(betCents() * 0.03));
        slot.meters.major += Math.max(1, Math.round(betCents() * 0.04));
        slot.meters.grand += Math.max(1, Math.round(betCents() * 0.05));
      }
      function spin() {
        if (busy || slot.handpay) return;
        if (slot.round && slot.round.kind === 'free') { freeSpin(); return; }
        if (slot.round && slot.round.kind === 'blow') { blow(); return; }
        var msg = F.takeBet(api, slot, betCents());
        if (msg) { api.toast(msg); return; }
        bumpMeters();
        var res = S.huffSpin(slot.creditsBet);
        slot.grid = res.grid;
        var pay = res.credits * slot.denom;
        if (res.bonus) {
          var bonus = S.startHuffBonus(res.grid);
          slot.round = { kind: 'free', grid: res.grid, frames: bonus.frames, spins: bonus.spins, credits: res.credits, wagered: betCents() };
          api.save(); render();
          return;
        }
        finish(pay, betCents(), res.ways.hits.length ? res.ways.hits.map(function (h) { return h.sym + ' ' + h.len; }).join(' · ') : 'No line');
      }
      function freeSpin() {
        var r = slot.round;
        var state = { frames: r.frames, spins: r.spins, credits: r.credits };
        var out = S.huffFreeSpin(state);
        r.grid = out.grid; r.frames = state.frames; r.spins = state.spins; r.credits = state.credits;
        slot.grid = out.grid;
        if (out.done) { r.kind = 'blow'; }
        api.save(); render();
      }
      function blow() {
        var r = slot.round;
        var out = S.huffBlowdown({ frames: r.frames, credits: r.credits }, slot.denom);
        finish(out.payout, r.wagered, 'Mansion bonus ' + api.money(out.payout));
      }
      function prepareCashOut() {
        while (slot.round) {
          if (slot.round.kind === 'free') freeSpin();
          else if (slot.round.kind === 'blow') { blow(); break; }
          else break;
        }
      }

      F.$('stage').innerHTML = F.chrome("HUFF N' MANSION");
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
            api.openSheet('<h2>HUFF N\' MANSION</h2><p>5×3, 243 ways. Hard Hats and Buzz Saws trigger free spins. Hats build Straw, Stick, then Brick mansion frames. After the last free spin the Wolf blows every house down for credit prizes or Mini, Minor, Major, and Grand jackpots.</p>' + F.helpFoot(api));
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
