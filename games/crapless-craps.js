(function () {
  var M = window.CasinoMath;
  var F = window.VEFloor;
  var PLACES = [2, 3, 4, 5, 6, 8, 9, 10, 11, 12];
  var PLACE_LAB = { 2: '11:2', 3: '11:4', 4: '9:5', 5: '7:5', 6: '7:6', 8: '7:6', 9: '7:5', 10: '9:5', 11: '11:4', 12: '11:2' };

  VE.register({
    id: 'crapless-craps',
    name: 'Crapless Craps',
    note: 'Dome dice · never craps out',
    available: true,
    order: 25.5,
    fresh: function () {
      return F.freshBase({ slip: emptySlip(), lastSlip: null });
    },
    normalize: function (st) {
      return F.normalizeBase(st, function (s) { s.slip = s.slip || emptySlip(); });
    },
    mount: function (api) {
      var slot = api.gs();
      var busy = false;
      function canLeave() { return !slot.handpay && !busy; }
      function setStatus(msg) { var el = F.$('floorStatus'); if (el) el.textContent = msg; }
      function liveTotal(s) {
        s = s || slot.slip;
        return (s.pass || 0) + (s.passOdds || 0) + (s.field || 0) + (s.any7 || 0) + (s.anyCraps || 0)
          + PLACES.reduce(function (a, n) { return a + (s.place[n] || 0); }, 0)
          + [4, 6, 8, 10].reduce(function (a, n) { return a + (s.hard[n] || 0); }, 0);
      }

      function body() {
        var s = slot.slip;
        var html = '<div class="floor-status" id="floorStatus"></div>';
        html += '<div class="rules-strip">Come-out: only 7 wins Pass. 2, 3, 4, 5, 6, 8, 9, 10, 11, 12 all become the Point. No Don\'t Pass.</div>';
        var stage = '<div class="dome" id="dome"><i class="dome-shine" aria-hidden="true"></i>'
          + '<div class="die red" id="cd1" style="left:28%;top:38%">' + F.dieHtml(slot.lastDice ? slot.lastDice[0] : '?') + '</div>'
          + '<div class="die" id="cd2" style="left:58%;top:42%">' + F.dieHtml(slot.lastDice ? slot.lastDice[1] : '?') + '</div>'
          + '<button type="button" class="puck' + (s.point ? ' on' : '') + '" id="crapsPuck" aria-label="Puck ' + (s.point ? 'ON ' + s.point : 'OFF') + '">' + (s.point ? 'ON' : 'OFF') + (s.point ? '<small>' + s.point + '</small>' : '') + '</button></div>'
          + '<div class="hand-lab">PUCK ' + (s.point ? 'ON ' + s.point : 'OFF') + (slot.lastDice ? ' · LAST ' + slot.lastDice[0] + '+' + slot.lastDice[1] + '=' + (slot.lastDice[0] + slot.lastDice[1]) : '') + '</div>'
          + '<div class="rules-strip">Odds: 2/12 6:1 · 3/11 3:1 · 4/10 2:1 · 5/9 3:2 · 6/8 6:5</div>';
        var panel = '<div class="craps-grid">'
          + betBtn('pass', 'PASS LINE', s.pass)
          + betBtn('passOdds', 'PASS ODDS', s.passOdds)
          + betBtn('field', 'FIELD', s.field)
          + betBtn('any7', 'ANY 7  4:1', s.any7)
          + betBtn('anyCraps', 'ANY CRAPS 7:1', s.anyCraps)
          + PLACES.map(function (n) { return betBtn('p' + n, 'PLACE ' + n + '  ' + PLACE_LAB[n], s.place[n]); }).join('')
          + betBtn('h4', 'HARD 4  7:1', s.hard[4])
          + betBtn('h6', 'HARD 6  9:1', s.hard[6])
          + betBtn('h8', 'HARD 8  9:1', s.hard[8])
          + betBtn('h10', 'HARD 10  7:1', s.hard[10])
          + '</div>';
        html += F.splitPlay(stage, panel);
        return html;
      }
      function betBtn(id, label, amt) {
        return '<button type="button" class="bet-spot' + (amt ? ' on' : '') + '" data-act="cl-bet" data-id="' + id + '"><span class="spot-lab">' + label + '</span>' + F.betChip(amt) + '</button>';
      }
      function actions() {
        return F.rackHtml(slot.chip)
          + '<div class="felt-acts"><button type="button" class="btn" data-act="cl-clear">CLEAR BETS</button></div>'
          + '<button type="button" class="pushroll" data-act="cl-roll">PUSH TO ROLL</button>';
      }
      function render() {
        if (!F.$('floorBody')) return;
        var s = slot.slip;
        F.paintMeters(api, slot, liveTotal(s), slot.lastWin);
        F.$('floorBody').className = 'floor-body';
        F.$('floorBody').innerHTML = body();
        F.setActions(actions());
        if (slot.lastNote) setStatus(slot.lastNote);
        else setStatus(s.point ? 'POINT ' + s.point + ' · PUSH TO ROLL' : 'COME OUT · PUSH TO ROLL');
        if (slot.lastDice) {
          F.paintDie(F.$('cd1'), slot.lastDice[0]);
          F.paintDie(F.$('cd2'), slot.lastDice[1]);
        }
      }

      function add(id) {
        var s = slot.slip;
        var chip = slot.chip;
        if (id === 'pass' && s.point) { api.toast('Pass Line locks once the point is on'); return; }
        if (id === 'passOdds' && !(s.point && s.pass)) { api.toast('Pass odds sit behind a Pass Line bet after the point is on'); return; }
        var msg = F.takeBet(api, slot, chip);
        if (msg) { api.toast(msg); return; }
        if (/^p\d+$/.test(id)) s.place[+id.slice(1)] += chip;
        else if (/^h\d+$/.test(id)) s.hard[+id.slice(1)] += chip;
        else s[id] = (s[id] || 0) + chip;
        F.sndChip(api); api.save(); render();
      }

      function refundSlip() {
        var s = slot.slip;
        var refund = liveTotal(s);
        if (refund) slot.machine += refund;
        slot.slip = emptySlip();
        slot.round = null;
        busy = false;
        api.save();
      }

      function prepareCashOut() {
        refundSlip();
        render();
      }

      function roll() {
        if (busy || slot.handpay) return;
        var s = slot.slip;
        if (!liveTotal(s) && !s.point) { api.toast('Place a bet'); return; }
        busy = true;
        slot.round = { phase: 'roll' };
        render();
        var dice = M.rollDice();
        var d1 = F.$('cd1'), d2 = F.$('cd2');
        if (d1) d1.classList.add('rolling');
        if (d2) d2.classList.add('rolling');
        F.sndDice(api);
        api.wait(F.pace(api, 'dice')).then(function () {
          if (!slot.round) { busy = false; return; }
          slot.lastDice = dice;
          if (d1) { d1.classList.remove('rolling'); d1.classList.add('land'); F.paintDie(d1, dice[0]); d1.style.left = (22 + Math.random() * 18) + '%'; }
          if (d2) { d2.classList.remove('rolling'); d2.classList.add('land'); F.paintDie(d2, dice[1]); d2.style.left = (52 + Math.random() * 18) + '%'; }
          var result = M.resolveCrapless(s, dice);
          slot.slip = result.keep;
          slot.round = null;
          busy = false;
          var notes = result.notes.join(' · ') || 'No decision';
          var title = result.payout > 0 ? 'YOU WIN! +' + api.money(result.payout) : (result.total === 7 ? 'SEVEN OUT — HOUSE WINS' : ('ROLL ' + result.total + ' — ' + notes));
          F.finishRound(api, slot, {
            payout: result.payout,
            wagered: 0,
            title: title,
            detail: dice[0] + '+' + dice[1] + '=' + result.total + ' · ' + notes + ' · ' + api.money(result.payout),
            note: 'Crapless ' + result.total + ' ' + result.notes.join(', '),
            tone: result.payout > 0 ? 'win' : (result.keep.point ? 'push' : 'lose')
          }, render);
          slot.lastNote = dice[0] + '+' + dice[1] + '=' + result.total + ' · ' + notes;
        });
      }

      F.$('stage').innerHTML = F.chrome('CRAPLESS CRAPS');
      render();
      if (slot.handpay) F.openHandpay(api, slot, render);
      return {
        handleAct: function (act, el) {
          if (act === 'chip') { slot.chip = +el.dataset.cents; render(); return true; }
          if (act === 'cl-bet') { add(el.dataset.id); return true; }
          if (act === 'cl-roll') { roll(); return true; }
          if (act === 'cl-clear') {
            if (slot.slip.point) { api.toast('Finish the point first'); return true; }
            refundSlip(); render(); return true;
          }
          if (act === 'help') {
            api.openSheet('<h2>CRAPLESS CRAPS</h2><p>Same glass dome as Bubble Craps. Come-out 7 is the only immediate Pass winner. You never crap out: 2, 3, 4, 5, 6, 8, 9, 10, 11, and 12 all become the Point. There is no Don\'t Pass. Free odds behind Pass pay 6:1 on 2 or 12, 3:1 on 3 or 11, 2:1 on 4 or 10, 3:2 on 5 or 9, and 6:5 on 6 or 8. Place bets cover all ten points: 11:2 on 2 or 12, 11:4 on 3 or 11, 9:5 on 4 or 10, 7:5 on 5 or 9, 7:6 on 6 or 8. Field, hardways, Any 7, and Any Craps play as usual.</p>' + F.helpFoot(api));
            return true;
          }
          if (act === 'hp-credit') { F.payHand(api, slot, 'credit', render); return true; }
          if (act === 'hp-ticket') { F.payHand(api, slot, 'ticket', render); return true; }
          if (act === 'hp-cash') { F.payHand(api, slot, 'cash', render); return true; }
          if (act === 'cash') { prepareCashOut(); return false; }
          if (act === 'lobby') return false;
          return false;
        },
        canLeave: canLeave,
        prepareCashOut: prepareCashOut,
        render: render,
        shutdown: function () { var st = F.$('stage'); if (st) st.innerHTML = ''; }
      };
    }
  });

  function emptySlip() {
    return { pass: 0, passOdds: 0, place: { 2: 0, 3: 0, 4: 0, 5: 0, 6: 0, 8: 0, 9: 0, 10: 0, 11: 0, 12: 0 }, field: 0, hard: { 4: 0, 6: 0, 8: 0, 10: 0 }, any7: 0, anyCraps: 0, point: 0 };
  }
})();
