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
      return F.freshBase({ tab: 'main', slip: M.emptyCrapsSlip(true), lastSlip: null });
    },
    normalize: function (st) {
      return F.normalizeBase(st, function (s) {
        s.slip = Object.assign(M.emptyCrapsSlip(true), s.slip || {});
        s.tab = s.tab === 'props' ? 'props' : 'main';
      });
    },
    mount: function (api) {
      var slot = api.gs();
      var busy = false;
      function canLeave() { return !slot.handpay && !busy; }
      function setStatus(msg) { var el = F.$('floorStatus'); if (el) el.textContent = msg; }
      function comeAmt(list, point) {
        return (list || []).reduce(function (a, c) { return a + ((point == null ? !c.point : c.point === point) ? (c.amount || 0) : 0); }, 0);
      }
      function comeOddsAmt(list, point) {
        return (list || []).reduce(function (a, c) { return a + (c.point === point ? (c.odds || 0) : 0); }, 0);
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
        var panel = '<div class="felt-tabs">'
          + '<button type="button" class="btn' + (slot.tab !== 'props' ? ' gold' : '') + '" data-act="cl-tab" data-id="main">MAIN FELT</button>'
          + '<button type="button" class="btn' + (slot.tab === 'props' ? ' gold' : '') + '" data-act="cl-tab" data-id="props">PROPS & HARDWAYS</button>'
          + '</div>';
        panel += slot.tab === 'props' ? propsHtml(s) : mainHtml(s);
        html += F.splitPlay(stage, panel);
        return html;
      }
      function mainHtml(s) {
        var html = '<div class="craps-grid">'
          + betBtn('pass', 'PASS LINE', s.pass)
          + betBtn('come', 'COME', comeAmt(s.come))
          + betBtn('passOdds', 'PASS ODDS', s.passOdds)
          + betBtn('field', 'FIELD', s.field)
          + betBtn('big6', 'BIG 6  1:1', s.big6)
          + betBtn('big8', 'BIG 8  1:1', s.big8)
          + '</div><div class="hand-lab">PLACE · ALL 10 POINTS</div><div class="craps-grid">';
        PLACES.forEach(function (n) { html += betBtn('p' + n, 'PLACE ' + n + '  ' + PLACE_LAB[n], s.place[n]); });
        html += '</div><div class="hand-lab">BUY · TRUE ODDS · 5% VIG ON WIN</div><div class="craps-grid">';
        PLACES.forEach(function (n) { html += betBtn('b' + n, 'BUY ' + n, s.buy[n]); });
        html += '</div>';
        (s.come || []).filter(function (c) { return c.point; }).forEach(function (c) {
          html += '<div class="craps-grid">' + betBtn('comept' + c.point, 'COME ' + c.point, c.amount)
            + betBtn('comeodds' + c.point, 'COME ' + c.point + ' ODDS', c.odds) + '</div>';
        });
        return html;
      }
      function propsHtml(s) {
        return '<div class="craps-grid">'
          + betBtn('h4', 'HARD 4  7:1', s.hard[4])
          + betBtn('h6', 'HARD 6  9:1', s.hard[6])
          + betBtn('h8', 'HARD 8  9:1', s.hard[8])
          + betBtn('h10', 'HARD 10  7:1', s.hard[10])
          + betBtn('any7', 'ANY 7  4:1', s.any7)
          + betBtn('anyCraps', 'ANY CRAPS 7:1', s.anyCraps)
          + betBtn('ce', 'C & E', s.ce)
          + betBtn('horn', 'HORN', s.horn)
          + betBtn('whirl', 'WHIRL / WORLD', s.whirl)
          + betBtn('aces', 'ACES 2  30:1', s.aces)
          + betBtn('aceDeuce', 'ACE-DEUCE 3  15:1', s.aceDeuce)
          + betBtn('yo', 'YO 11  15:1', s.yo)
          + betBtn('boxcars', 'BOXCARS 12  30:1', s.boxcars)
          + betBtn('atsSmall', 'ALL SMALL  30:1', s.atsSmall && s.atsSmall.bet)
          + betBtn('atsTall', 'ALL TALL  30:1', s.atsTall && s.atsTall.bet)
          + betBtn('atsAll', 'MAKE \'EM ALL  150:1', s.atsAll && s.atsAll.bet)
          + '</div>';
      }
      function betBtn(id, label, amt) {
        return '<button type="button" class="bet-spot' + (amt ? ' on' : '') + '" data-act="cl-bet" data-id="' + id + '" data-dnd-spot="' + id + '" data-dnd-label="' + label + '"><span class="spot-lab">' + label + '</span>' + F.betChip(amt, id) + '</button>';
      }
      function actions() {
        return F.rackHtml(slot.chip)
          + '<div class="felt-acts"><button type="button" class="btn' + (slot.slip.working ? ' gold' : '') + '" data-act="cl-work">' + (slot.slip.working ? 'WORKING' : 'OFF COME-OUT') + '</button>'
          + '<button type="button" class="btn" data-act="cl-clear">CLEAR BETS</button></div>'
          + '<button type="button" class="pushroll" data-act="cl-roll">PUSH TO ROLL</button>';
      }
      function render() {
        if (!F.$('floorBody')) return;
        var s = slot.slip;
        F.paintMeters(api, slot, M.slipTotal(s, true), slot.lastWin);
        F.$('floorBody').className = 'floor-body';
        F.$('floorBody').innerHTML = body();
        F.setActions(actions());
        bindTable();
        if (slot.lastNote) setStatus(slot.lastNote);
        else setStatus(s.point ? 'POINT ' + s.point + ' · PUSH TO ROLL' : 'COME OUT · PUSH TO ROLL');
        if (slot.lastDice) {
          F.paintDie(F.$('cd1'), slot.lastDice[0]);
          F.paintDie(F.$('cd2'), slot.lastDice[1]);
        }
      }

      function lockedSpot(id) {
        if (id === 'pass' && slot.slip.point) return true;
        if (/^comept\d+$/.test(id)) return true;
        return false;
      }
      function spotAmount(id) {
        var s = slot.slip;
        if (id === 'come') return comeAmt(s.come);
        if (/^comept\d+$/.test(id)) return comeAmt(s.come, +id.slice(6));
        if (/^comeodds\d+$/.test(id)) return comeOddsAmt(s.come, +id.slice(8));
        if (/^p\d+$/.test(id)) return s.place[+id.slice(1)] || 0;
        if (/^b\d+$/.test(id)) return s.buy[+id.slice(1)] || 0;
        if (/^h\d+$/.test(id)) return s.hard[+id.slice(1)] || 0;
        if (id === 'atsSmall') return (s.atsSmall && s.atsSmall.bet) || 0;
        if (id === 'atsTall') return (s.atsTall && s.atsTall.bet) || 0;
        if (id === 'atsAll') return (s.atsAll && s.atsAll.bet) || 0;
        return s[id] || 0;
      }
      function addAmount(id, chip) {
        var s = slot.slip;
        if (id === 'pass' && s.point) { api.toast('Pass Line locks once the point is on'); return false; }
        if (id === 'come' && !s.point) { api.toast('Come bets open after the point is on'); return false; }
        if (id === 'passOdds' && !(s.point && s.pass)) { api.toast('Pass odds sit behind a Pass Line bet after the point is on'); return false; }
        if (/^comeodds\d+$/.test(id)) {
          var pt = +id.slice(8);
          var bet = (s.come || []).filter(function (c) { return c.point === pt; })[0];
          if (!bet) { api.toast('Come odds sit behind an established Come point'); return false; }
          bet.odds = (bet.odds || 0) + chip;
          return true;
        }
        if (/^comept\d+$/.test(id)) { api.toast('That Come bet is locked on its point'); return false; }
        if (id === 'come') { s.come = s.come || []; s.come.push({ amount: chip, point: 0, odds: 0 }); return true; }
        if (/^p\d+$/.test(id)) { s.place[+id.slice(1)] += chip; return true; }
        if (/^b\d+$/.test(id)) { s.buy[+id.slice(1)] += chip; return true; }
        if (/^h\d+$/.test(id)) { s.hard[+id.slice(1)] += chip; return true; }
        if (id === 'atsSmall') { s.atsSmall = s.atsSmall || { bet: 0, hits: {} }; s.atsSmall.bet += chip; return true; }
        if (id === 'atsTall') { s.atsTall = s.atsTall || { bet: 0, hits: {} }; s.atsTall.bet += chip; return true; }
        if (id === 'atsAll') { s.atsAll = s.atsAll || { bet: 0, hits: {} }; s.atsAll.bet += chip; return true; }
        s[id] = (s[id] || 0) + chip;
        return true;
      }
      function takeAmount(id) {
        var s = slot.slip;
        if (lockedSpot(id)) return 0;
        var n = spotAmount(id);
        if (!n) return 0;
        if (id === 'come') {
          s.come = (s.come || []).filter(function (c) { return !!c.point; });
          return n;
        }
        if (/^comeodds\d+$/.test(id)) {
          var pt = +id.slice(8);
          (s.come || []).forEach(function (c) { if (c.point === pt) c.odds = 0; });
          return n;
        }
        if (/^p\d+$/.test(id)) { s.place[+id.slice(1)] = 0; return n; }
        if (/^b\d+$/.test(id)) { s.buy[+id.slice(1)] = 0; return n; }
        if (/^h\d+$/.test(id)) { s.hard[+id.slice(1)] = 0; return n; }
        if (id === 'atsSmall') { s.atsSmall.bet = 0; return n; }
        if (id === 'atsTall') { s.atsTall.bet = 0; return n; }
        if (id === 'atsAll') { s.atsAll.bet = 0; return n; }
        s[id] = 0;
        return n;
      }
      function spotMax(id) {
        var s = slot.slip;
        if (id === 'passOdds') return M.passOddsMax(s.point, s.pass);
        if (/^comeodds\d+$/.test(id)) {
          var pt = +id.slice(8);
          var bet = (s.come || []).filter(function (c) { return c.point === pt; })[0];
          return bet ? M.passOddsMax(pt, bet.amount) : 0;
        }
        return F.SPOT_MAX;
      }
      function add(id, cents) {
        var chip = F.clampAdd(cents || slot.chip, slot.machine, spotMax(id), spotAmount(id), F.TABLE_MAX, M.slipTotal(slot.slip, true));
        if (!chip) { if (!spotMax(id)) addAmount(id, 0); return; }
        var msg = F.takeBet(api, slot, chip);
        if (msg) { api.toast(msg); return; }
        if (!addAmount(id, chip)) { slot.machine += chip; return; }
        F.sndChip(api); api.save(); render();
      }
      function removeSpot(id) {
        if (lockedSpot(id)) { api.toast('That contract bet is locked'); return; }
        var n = takeAmount(id);
        if (n) slot.machine += n;
        F.sndChip(api); api.save(); render();
      }
      function moveSpot(from, to) {
        if (from === to) return;
        if (lockedSpot(from)) { api.toast('That contract bet is locked'); return; }
        var n = takeAmount(from);
        if (!n) return;
        var fit = F.clampAdd(n, n, spotMax(to), spotAmount(to), F.TABLE_MAX, M.slipTotal(slot.slip, true));
        if (!fit || !addAmount(to, fit)) { addAmount(from, n); return; }
        if (fit < n) addAmount(from, n - fit);
        F.sndChip(api); api.save(); render();
      }
      function bindTable() {
        F.bindChips({
          kind: 'spots',
          canBet: function () { return !busy && !slot.handpay; },
          chip: function () { return slot.chip; },
          place: add,
          move: moveSpot,
          remove: removeSpot
        });
      }

      function refundSlip() {
        var refund = M.slipTotal(slot.slip, true);
        if (refund) slot.machine += refund;
        slot.slip = M.emptyCrapsSlip(true);
        slot.round = null;
        busy = false;
        api.save();
      }
      function prepareCashOut() { refundSlip(); render(); }

      function roll() {
        if (busy || slot.handpay) return;
        var s = slot.slip;
        if (!M.slipTotal(s, true) && !s.point) { api.toast('Place a bet'); return; }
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
          var title = result.payout > 0 ? 'ROLL ' + result.total + ' — PAID ' + api.money(result.payout) : (result.total === 7 ? 'SEVEN OUT — HOUSE WINS' : ('ROLL ' + result.total + ' — ' + notes));
          F.finishRound(api, slot, {
            payout: result.payout,
            wagered: 0,
            title: title,
            detail: dice[0] + '+' + dice[1] + '=' + result.total + ' · ' + notes + ' · Place and Buy winners pay profit only and keep the stake on the felt',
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
          if (act === 'cl-tab') { slot.tab = el.dataset.id; api.save(); render(); return true; }
          if (act === 'cl-roll') { roll(); return true; }
          if (act === 'cl-work') { slot.slip.working = !slot.slip.working; api.save(); render(); return true; }
          if (act === 'cl-clear') {
            if (slot.slip.point) { api.toast('Finish the point first'); return true; }
            refundSlip(); render(); return true;
          }
          if (act === 'help') {
            api.openSheet('<h2>CRAPLESS CRAPS</h2><p>Come-out 7 is the only immediate Pass winner. Every other total becomes the Point. Come bets and Come odds travel the same way. Place and Buy cover all ten points. Field, hardways, props, Big 6 & 8, and ATS play as on Bubble Craps. There is no Don\'t Pass, Don\'t Come, or Lay. Working / Off on come-out controls Place and Buy.</p>' + F.helpFoot(api));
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
        shutdown: function () { if (window.VEChipDnd) VEChipDnd.clear(); var st = F.$('stage'); if (st) st.innerHTML = ''; }
      };
    }
  });
})();
