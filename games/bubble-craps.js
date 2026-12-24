(function () {
  var M = window.CasinoMath;
  var F = window.VEFloor;

  VE.register({
    id: 'bubble-craps',
    name: 'Bubble Craps',
    note: 'Dome dice · Easy Mode',
    available: true,
    order: 25,
    fresh: function () {
      return F.freshBase({
        easy: true, slip: emptySlip(), lastSlip: null
      });
    },
    normalize: function (st) {
      return F.normalizeBase(st, function (s) { s.slip = s.slip || emptySlip(); s.easy = s.easy !== false; });
    },
    mount: function (api) {
      var slot = api.gs();
      var busy = false;
      function canLeave() { return !slot.handpay && !busy && !(slot.slip && (slot.slip.point || liveLocked())); }
      function liveLocked() {
        var s = slot.slip || emptySlip();
        return !!(s.pass || s.dont || s.passOdds || s.dontOdds);
      }
      function setStatus(msg) { var el = F.$('floorStatus'); if (el) el.textContent = msg; }

      function body() {
        var s = slot.slip;
        var html = '<div class="floor-status" id="floorStatus"></div>';
        html += '<div class="rules-strip">Come-out 7/11 wins Pass · Point ON when 4 5 6 8 9 10 · Field 2 pays 2:1 · 12 pays 3:1</div>';
        var stage = '<div class="dome" id="dome"><i class="dome-shine" aria-hidden="true"></i>'
          + '<div class="die red" id="cd1" style="left:28%;top:38%">' + F.dieHtml(slot.lastDice ? slot.lastDice[0] : '?') + '</div>'
          + '<div class="die" id="cd2" style="left:58%;top:42%">' + F.dieHtml(slot.lastDice ? slot.lastDice[1] : '?') + '</div>'
          + '<button type="button" class="puck' + (s.point ? ' on' : '') + '" id="crapsPuck" aria-label="Puck ' + (s.point ? 'ON ' + s.point : 'OFF') + '">' + (s.point ? 'ON' : 'OFF') + (s.point ? '<small>' + s.point + '</small>' : '') + '</button></div>'
          + '<div class="hand-lab">PUCK ' + (s.point ? 'ON ' + s.point : 'OFF') + (slot.lastDice ? ' · LAST ' + slot.lastDice[0] + '+' + slot.lastDice[1] + '=' + (slot.lastDice[0] + slot.lastDice[1]) : '') + '</div>'
          + (slot.easy ? '<p class="easy-tip">Easy Mode lights Pass Line, Field, and Place 6 & 8. Pass wins on 7 or 11 come-out, then on the point before 7.</p>' : '');
        var panel = '<div class="craps-grid">'
          + betBtn('pass', 'PASS LINE', s.pass, slot.easy)
          + betBtn('dont', 'DON\'T PASS', s.dont, false)
          + betBtn('field', 'FIELD', s.field, slot.easy)
          + betBtn('passOdds', 'PASS ODDS', s.passOdds, false)
          + betBtn('dontOdds', 'DON\'T ODDS', s.dontOdds, false)
          + betBtn('any7', 'ANY 7  4:1', s.any7, false)
          + betBtn('anyCraps', 'ANY CRAPS 7:1', s.anyCraps, false)
          + betBtn('p4', 'PLACE 4  9:5', s.place[4], false)
          + betBtn('p5', 'PLACE 5  7:5', s.place[5], false)
          + betBtn('p6', 'PLACE 6  7:6', s.place[6], slot.easy)
          + betBtn('p8', 'PLACE 8  7:6', s.place[8], slot.easy)
          + betBtn('p9', 'PLACE 9  7:5', s.place[9], false)
          + betBtn('p10', 'PLACE 10  9:5', s.place[10], false)
          + betBtn('h4', 'HARD 4  7:1', s.hard[4], false)
          + betBtn('h6', 'HARD 6  9:1', s.hard[6], false)
          + betBtn('h8', 'HARD 8  9:1', s.hard[8], false)
          + betBtn('h10', 'HARD 10  7:1', s.hard[10], false)
          + '</div>';
        html += F.splitPlay(stage, panel);
        return html;
      }
      function betBtn(id, label, amt, lit) {
        return '<button type="button" class="bet-spot' + (lit || amt ? ' on' : '') + '" data-act="c-bet" data-id="' + id + '"><span class="spot-lab">' + label + '</span>' + F.betChip(amt) + '</button>';
      }
      function actions() {
        return F.rackHtml(slot.chip)
          + '<div class="felt-acts"><button type="button" class="btn' + (slot.easy ? ' gold' : '') + '" data-act="c-easy">EASY MODE</button>'
          + '<button type="button" class="btn" data-act="c-clear">CLEAR BETS</button></div>'
          + '<button type="button" class="pushroll" data-act="c-roll">PUSH TO ROLL</button>';
      }
      function render() {
        if (!F.$('floorBody')) return;
        var s = slot.slip;
        var live = (s.pass || 0) + (s.dont || 0) + (s.passOdds || 0) + (s.dontOdds || 0) + (s.field || 0) + (s.any7 || 0) + (s.anyCraps || 0)
          + [4, 5, 6, 8, 9, 10].reduce(function (a, n) { return a + (s.place[n] || 0); }, 0)
          + [4, 6, 8, 10].reduce(function (a, n) { return a + (s.hard[n] || 0); }, 0);
        F.paintMeters(api, slot, live, slot.lastWin);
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
        if ((id === 'pass' || id === 'dont') && s.point) { api.toast('Pass and Don\'t Pass lock once the point is on'); return; }
        if (id === 'passOdds' && !(s.point && s.pass)) { api.toast('Pass odds sit behind a Pass Line bet after the point is on'); return; }
        if (id === 'dontOdds' && !(s.point && s.dont)) { api.toast('Don\'t odds sit behind Don\'t Pass after the point is on'); return; }
        var msg = F.takeBet(api, slot, chip);
        if (msg) { api.toast(msg); return; }
        if (id.indexOf('p') === 0 && id.length === 2) s.place[+id.slice(1)] += chip;
        else if (id.indexOf('h') === 0) s.hard[+id.slice(1)] += chip;
        else s[id] = (s[id] || 0) + chip;
        F.sndChip(api); api.save(); render();
      }

      function prepareCashOut() {
        var s = slot.slip;
        var refund = (s.pass || 0) + (s.dont || 0) + (s.passOdds || 0) + (s.dontOdds || 0) + (s.field || 0) + (s.any7 || 0) + (s.anyCraps || 0)
          + [4, 5, 6, 8, 9, 10].reduce(function (a, n) { return a + (s.place[n] || 0); }, 0)
          + [4, 6, 8, 10].reduce(function (a, n) { return a + (s.hard[n] || 0); }, 0);
        if (refund) slot.machine += refund;
        slot.slip = emptySlip();
        slot.round = null;
        busy = false;
        api.save();
        render();
      }

      function roll() {
        if (busy || slot.handpay) return;
        var s = slot.slip;
        var live = (s.pass || 0) + (s.dont || 0) + (s.field || 0) + (s.any7 || 0) + (s.anyCraps || 0)
          + [4, 5, 6, 8, 9, 10].reduce(function (a, n) { return a + (s.place[n] || 0); }, 0)
          + [4, 6, 8, 10].reduce(function (a, n) { return a + (s.hard[n] || 0); }, 0);
        if (!live && !s.point) { api.toast('Place a bet'); return; }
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
          if (d1) { d1.classList.remove('rolling'); d1.classList.add('land'); F.paintDie(d1, dice[0]); d1.style.left = (22 + Math.random() * 18) + '%'; d1.style.top = (32 + Math.random() * 16) + '%'; }
          if (d2) { d2.classList.remove('rolling'); d2.classList.add('land'); F.paintDie(d2, dice[1]); d2.style.left = (52 + Math.random() * 18) + '%'; d2.style.top = (34 + Math.random() * 16) + '%'; }
          var beforeOdds = (s.passOdds || 0) + (s.dontOdds || 0);
          var result = M.resolveCraps(s, dice);
          slot.slip = result.keep;
          slot.round = null;
          busy = false;
          var notes = result.notes.join(' · ') || 'No decision';
          var title = result.payout > 0 ? 'YOU WIN! +' + api.money(result.payout) : (result.total === 7 && !result.keep.point ? 'SEVEN OUT — HOUSE WINS' : ('ROLL ' + result.total + ' — ' + notes));
          F.finishRound(api, slot, {
            payout: result.payout,
            wagered: 0,
            title: title,
            detail: dice[0] + '+' + dice[1] + '=' + result.total + ' · ' + notes + ' · ' + api.money(result.payout),
            note: 'Craps ' + result.total + ' ' + result.notes.join(', '),
            tone: result.payout > 0 ? 'win' : (result.keep.point ? 'push' : 'lose')
          }, render);
          slot.lastNote = dice[0] + '+' + dice[1] + '=' + result.total + ' · ' + notes;
        });
      }

      F.$('stage').innerHTML = F.chrome('BUBBLE CRAPS');
      render();
      if (slot.handpay) F.openHandpay(api, slot, render);
      return {
        handleAct: function (act, el) {
          if (act === 'chip') { slot.chip = +el.dataset.cents; render(); return true; }
          if (act === 'c-bet') { add(el.dataset.id); return true; }
          if (act === 'c-roll') { roll(); return true; }
          if (act === 'c-easy') { slot.easy = !slot.easy; api.save(); render(); return true; }
          if (act === 'c-clear') {
            if (slot.slip.point) { api.toast('Finish the point first'); return true; }
            var s = slot.slip;
            var refund = (s.pass || 0) + (s.dont || 0) + (s.field || 0) + (s.any7 || 0) + (s.anyCraps || 0)
              + [4, 5, 6, 8, 9, 10].reduce(function (a, n) { return a + (s.place[n] || 0); }, 0)
              + [4, 6, 8, 10].reduce(function (a, n) { return a + (s.hard[n] || 0); }, 0);
            slot.machine += refund;
            slot.slip = emptySlip();
            api.save(); render(); return true;
          }
          if (act === 'help') {
            api.openSheet('<h2>BUBBLE CRAPS</h2><p>Interblock-style dome with PUSH TO ROLL. Pass Line, Don\'t Pass, free odds, place bets at 9:5 / 7:5 / 7:6, Field with 2 paying 2:1 and 12 paying 3:1, hardways, Any 7, and Any Craps. Easy Mode highlights the beginner bets.</p>' + F.helpFoot(api));
            return true;
          }
          if (act === 'hp-credit') { F.payHand(api, slot, 'credit', render); return true; }
          if (act === 'hp-ticket') { F.payHand(api, slot, 'ticket', render); return true; }
          if (act === 'hp-cash') { F.payHand(api, slot, 'cash', render); return true; }
          if (act === 'cash') { prepareCashOut(); return false; }
          if (act === 'lobby') return false;
          return false;
        },
        canLeave: function () { return !slot.handpay && !busy; },
        prepareCashOut: prepareCashOut,
        render: render,
        shutdown: function () { var st = F.$('stage'); if (st) st.innerHTML = ''; }
      };
    }
  });

  function emptySlip() {
    return { pass: 0, dont: 0, passOdds: 0, dontOdds: 0, place: { 4: 0, 5: 0, 6: 0, 8: 0, 9: 0, 10: 0 }, field: 0, hard: { 4: 0, 6: 0, 8: 0, 10: 0 }, any7: 0, anyCraps: 0, point: 0 };
  }
})();
