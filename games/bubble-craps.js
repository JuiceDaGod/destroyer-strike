(function () {
  var M = window.CasinoMath;
  var F = window.VEFloor;
  var PLACE = [4, 5, 6, 8, 9, 10];
  var PLACE_LAB = { 4: '9:5', 5: '7:5', 6: '7:6', 8: '7:6', 9: '7:5', 10: '9:5' };

  VE.register({
    id: 'bubble-craps',
    name: 'Bubble Craps',
    note: 'Dome dice · full Vegas felt',
    available: true,
    order: 25,
    fresh: function () {
      return F.freshBase({ easy: true, tab: 'main', slip: M.emptyCrapsSlip(false), lastSlip: null });
    },
    normalize: function (st) {
      return F.normalizeBase(st, function (s) {
        s.slip = Object.assign(M.emptyCrapsSlip(false), s.slip || {});
        s.easy = s.easy !== false;
        s.tab = s.tab === 'props' ? 'props' : 'main';
      });
    },
    mount: function (api) {
      var slot = api.gs();
      var busy = false;
      function canLeave() { return !slot.handpay && !busy && !(slot.slip && (slot.slip.point || liveLocked())); }
      function liveLocked() {
        var s = slot.slip || M.emptyCrapsSlip(false);
        return !!(s.pass || s.dont || s.passOdds || s.dontOdds || (s.come && s.come.length) || (s.dontCome && s.dontCome.length));
      }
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
        html += '<div class="rules-strip">Come-out 7/11 wins Pass · Point ON when 4 5 6 8 9 10 · Field 2 pays 2:1 · 12 pays 3:1</div>';
        var stage = '<div class="dome" id="dome"><i class="dome-shine" aria-hidden="true"></i>'
          + '<div class="die red" id="cd1" style="left:28%;top:38%">' + F.dieHtml(slot.lastDice ? slot.lastDice[0] : '?') + '</div>'
          + '<div class="die" id="cd2" style="left:58%;top:42%">' + F.dieHtml(slot.lastDice ? slot.lastDice[1] : '?') + '</div>'
          + '<button type="button" class="puck' + (s.point ? ' on' : '') + '" id="crapsPuck" aria-label="Puck ' + (s.point ? 'ON ' + s.point : 'OFF') + '">' + (s.point ? 'ON' : 'OFF') + (s.point ? '<small>' + s.point + '</small>' : '') + '</button></div>'
          + '<div class="hand-lab">PUCK ' + (s.point ? 'ON ' + s.point : 'OFF') + (slot.lastDice ? ' · LAST ' + slot.lastDice[0] + '+' + slot.lastDice[1] + '=' + (slot.lastDice[0] + slot.lastDice[1]) : '') + '</div>'
          + (slot.easy ? '<p class="easy-tip">Easy Mode lights Pass Line, Field, and Place 6 & 8.</p>' : '');
        var panel = '<div class="felt-tabs">'
          + '<button type="button" class="btn' + (slot.tab !== 'props' ? ' gold' : '') + '" data-act="c-tab" data-id="main">MAIN FELT</button>'
          + '<button type="button" class="btn' + (slot.tab === 'props' ? ' gold' : '') + '" data-act="c-tab" data-id="props">PROPS & HARDWAYS</button>'
          + '</div>';
        if (slot.tab === 'props') panel += propsHtml(s);
        else panel += mainHtml(s);
        html += F.splitPlay(stage, panel);
        return html;
      }
      function mainHtml(s) {
        var html = '<div class="craps-grid">'
          + betBtn('pass', 'PASS LINE', s.pass, slot.easy)
          + betBtn('dont', 'DON\'T PASS', s.dont, false)
          + betBtn('come', 'COME', comeAmt(s.come), false)
          + betBtn('dontCome', 'DON\'T COME', comeAmt(s.dontCome), false)
          + betBtn('passOdds', 'PASS ODDS', s.passOdds, false)
          + betBtn('dontOdds', 'DON\'T ODDS', s.dontOdds, false)
          + betBtn('field', 'FIELD', s.field, slot.easy)
          + betBtn('big6', 'BIG 6  1:1', s.big6, false)
          + betBtn('big8', 'BIG 8  1:1', s.big8, false)
          + '</div>';
        html += '<div class="hand-lab">PLACE</div><div class="craps-grid">';
        PLACE.forEach(function (n) { html += betBtn('p' + n, 'PLACE ' + n + '  ' + PLACE_LAB[n], s.place[n], slot.easy && (n === 6 || n === 8)); });
        html += '</div><div class="hand-lab">BUY · TRUE ODDS · 5% VIG ON WIN</div><div class="craps-grid">';
        PLACE.forEach(function (n) { html += betBtn('b' + n, 'BUY ' + n, s.buy[n], false); });
        html += '</div><div class="hand-lab">LAY · TRUE ODDS · 5% VIG ON WIN</div><div class="craps-grid">';
        PLACE.forEach(function (n) { html += betBtn('l' + n, 'LAY ' + n, s.lay[n], false); });
        html += '</div>';
        (s.come || []).filter(function (c) { return c.point; }).forEach(function (c) {
          html += '<div class="craps-grid">' + betBtn('comept' + c.point, 'COME ' + c.point, c.amount, true)
            + betBtn('comeodds' + c.point, 'COME ' + c.point + ' ODDS', c.odds, false) + '</div>';
        });
        (s.dontCome || []).filter(function (c) { return c.point; }).forEach(function (c) {
          html += '<div class="craps-grid">' + betBtn('dcpt' + c.point, 'DON\'T COME ' + c.point, c.amount, true)
            + betBtn('dcodds' + c.point, 'DC ' + c.point + ' ODDS', c.odds, false) + '</div>';
        });
        return html;
      }
      function propsHtml(s) {
        return '<div class="craps-grid">'
          + betBtn('h4', 'HARD 4  7:1', s.hard[4], false)
          + betBtn('h6', 'HARD 6  9:1', s.hard[6], false)
          + betBtn('h8', 'HARD 8  9:1', s.hard[8], false)
          + betBtn('h10', 'HARD 10  7:1', s.hard[10], false)
          + betBtn('any7', 'ANY 7  4:1', s.any7, false)
          + betBtn('anyCraps', 'ANY CRAPS 7:1', s.anyCraps, false)
          + betBtn('ce', 'C & E', s.ce, false)
          + betBtn('horn', 'HORN', s.horn, false)
          + betBtn('whirl', 'WHIRL / WORLD', s.whirl, false)
          + betBtn('aces', 'ACES 2  30:1', s.aces, false)
          + betBtn('aceDeuce', 'ACE-DEUCE 3  15:1', s.aceDeuce, false)
          + betBtn('yo', 'YO 11  15:1', s.yo, false)
          + betBtn('boxcars', 'BOXCARS 12  30:1', s.boxcars, false)
          + betBtn('atsSmall', 'ALL SMALL  30:1', s.atsSmall && s.atsSmall.bet, false)
          + betBtn('atsTall', 'ALL TALL  30:1', s.atsTall && s.atsTall.bet, false)
          + betBtn('atsAll', 'MAKE \'EM ALL  150:1', s.atsAll && s.atsAll.bet, false)
          + '</div>';
      }
      function betBtn(id, label, amt, lit) {
        return '<button type="button" class="bet-spot' + (lit || amt ? ' on' : '') + '" data-act="c-bet" data-id="' + id + '" data-dnd-spot="' + id + '" data-dnd-label="' + label + '"><span class="spot-lab">' + label + '</span>' + F.betChip(amt, id) + '</button>';
      }
      function actions() {
        return F.rackHtml(slot.chip)
          + '<div class="felt-acts"><button type="button" class="btn' + (slot.easy ? ' gold' : '') + '" data-act="c-easy">EASY MODE</button>'
          + '<button type="button" class="btn' + (slot.slip.working ? ' gold' : '') + '" data-act="c-work">' + (slot.slip.working ? 'WORKING' : 'OFF COME-OUT') + '</button>'
          + '<button type="button" class="btn" data-act="c-clear">CLEAR BETS</button></div>'
          + '<button type="button" class="pushroll" data-act="c-roll">PUSH TO ROLL</button>';
      }
      function render() {
        if (!F.$('floorBody')) return;
        var s = slot.slip;
        F.paintMeters(api, slot, M.slipTotal(s, false), slot.lastWin);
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
        var s = slot.slip;
        if ((id === 'pass' || id === 'dont') && s.point) return true;
        if (/^comept\d+$/.test(id) || /^dcpt\d+$/.test(id)) return true;
        return false;
      }
      function spotAmount(id) {
        var s = slot.slip;
        if (id === 'come') return comeAmt(s.come);
        if (id === 'dontCome') return comeAmt(s.dontCome);
        if (/^comept\d+$/.test(id)) return comeAmt(s.come, +id.slice(6));
        if (/^dcpt\d+$/.test(id)) return comeAmt(s.dontCome, +id.slice(4));
        if (/^comeodds\d+$/.test(id)) return comeOddsAmt(s.come, +id.slice(8));
        if (/^dcodds\d+$/.test(id)) return comeOddsAmt(s.dontCome, +id.slice(6));
        if (/^p\d+$/.test(id)) return s.place[+id.slice(1)] || 0;
        if (/^b\d+$/.test(id)) return s.buy[+id.slice(1)] || 0;
        if (/^l\d+$/.test(id)) return s.lay[+id.slice(1)] || 0;
        if (/^h\d+$/.test(id)) return s.hard[+id.slice(1)] || 0;
        if (id === 'atsSmall') return (s.atsSmall && s.atsSmall.bet) || 0;
        if (id === 'atsTall') return (s.atsTall && s.atsTall.bet) || 0;
        if (id === 'atsAll') return (s.atsAll && s.atsAll.bet) || 0;
        return s[id] || 0;
      }
      function addAmount(id, chip) {
        var s = slot.slip;
        if ((id === 'pass' || id === 'dont') && s.point) { api.toast('Pass and Don\'t Pass lock once the point is on'); return false; }
        if ((id === 'come' || id === 'dontCome') && !s.point) { api.toast('Come bets open after the point is on'); return false; }
        if (id === 'passOdds' && !(s.point && s.pass)) { api.toast('Pass odds sit behind a Pass Line bet after the point is on'); return false; }
        if (id === 'dontOdds' && !(s.point && s.dont)) { api.toast('Don\'t odds sit behind Don\'t Pass after the point is on'); return false; }
        if (/^comeodds\d+$/.test(id)) {
          var pt = +id.slice(8);
          var bet = (s.come || []).filter(function (c) { return c.point === pt; })[0];
          if (!bet) { api.toast('Come odds sit behind an established Come point'); return false; }
          bet.odds = (bet.odds || 0) + chip;
          return true;
        }
        if (/^dcodds\d+$/.test(id)) {
          var dpt = +id.slice(6);
          var dbet = (s.dontCome || []).filter(function (c) { return c.point === dpt; })[0];
          if (!dbet) { api.toast('Don\'t Come odds sit behind an established Don\'t Come point'); return false; }
          dbet.odds = (dbet.odds || 0) + chip;
          return true;
        }
        if (/^comept\d+$/.test(id) || /^dcpt\d+$/.test(id)) { api.toast('That Come bet is locked on its point'); return false; }
        if (id === 'come') { s.come = s.come || []; s.come.push({ amount: chip, point: 0, odds: 0 }); return true; }
        if (id === 'dontCome') { s.dontCome = s.dontCome || []; s.dontCome.push({ amount: chip, point: 0, odds: 0 }); return true; }
        if (/^p\d+$/.test(id)) { s.place[+id.slice(1)] += chip; return true; }
        if (/^b\d+$/.test(id)) { s.buy[+id.slice(1)] += chip; return true; }
        if (/^l\d+$/.test(id)) { s.lay[+id.slice(1)] += chip; return true; }
        if (/^h\d+$/.test(id)) { s.hard[+id.slice(1)] += chip; return true; }
        if (id === 'atsSmall') { s.atsSmall = s.atsSmall || { bet: 0, hits: {} }; s.atsSmall.bet += chip; return true; }
        if (id === 'atsTall') { s.atsTall = s.atsTall || { bet: 0, hits: {} }; s.atsTall.bet += chip; return true; }
        if (id === 'atsAll') { s.atsAll = s.atsAll || { bet: 0, hits: {} }; s.atsAll.bet += chip; return true; }
        s[id] = (s[id] || 0) + chip;
        return true;
      }
      function takeAmount(id, chip) {
        var s = slot.slip;
        if (lockedSpot(id)) return 0;
        var have = spotAmount(id);
        var n = Math.min(have, chip == null ? have : chip);
        if (!n) return 0;
        if (id === 'come') {
          var left = n;
          s.come = (s.come || []).filter(function (c) {
            if (c.point || left <= 0) return true;
            var take = Math.min(c.amount, left);
            c.amount -= take; left -= take;
            return c.amount > 0;
          });
          return n - left;
        }
        if (id === 'dontCome') {
          var left2 = n;
          s.dontCome = (s.dontCome || []).filter(function (c) {
            if (c.point || left2 <= 0) return true;
            var take = Math.min(c.amount, left2);
            c.amount -= take; left2 -= take;
            return c.amount > 0;
          });
          return n - left2;
        }
        if (/^comeodds\d+$/.test(id)) {
          var pt = +id.slice(8);
          (s.come || []).forEach(function (c) { if (c.point === pt) c.odds = Math.max(0, (c.odds || 0) - n); });
          return n;
        }
        if (/^dcodds\d+$/.test(id)) {
          var dpt = +id.slice(6);
          (s.dontCome || []).forEach(function (c) { if (c.point === dpt) c.odds = Math.max(0, (c.odds || 0) - n); });
          return n;
        }
        if (/^p\d+$/.test(id)) { s.place[+id.slice(1)] -= n; return n; }
        if (/^b\d+$/.test(id)) { s.buy[+id.slice(1)] -= n; return n; }
        if (/^l\d+$/.test(id)) { s.lay[+id.slice(1)] -= n; return n; }
        if (/^h\d+$/.test(id)) { s.hard[+id.slice(1)] -= n; return n; }
        if (id === 'atsSmall') { s.atsSmall.bet -= n; return n; }
        if (id === 'atsTall') { s.atsTall.bet -= n; return n; }
        if (id === 'atsAll') { s.atsAll.bet -= n; return n; }
        s[id] = (s[id] || 0) - n;
        return n;
      }
      function spotMax(id) {
        var s = slot.slip;
        if (id === 'passOdds') return M.passOddsMax(s.point, s.pass);
        if (id === 'dontOdds') return M.dontOddsMax(s.point, s.dont);
        if (/^comeodds\d+$/.test(id)) {
          var pt = +id.slice(8);
          var bet = (s.come || []).filter(function (c) { return c.point === pt; })[0];
          return bet ? M.passOddsMax(pt, bet.amount) : 0;
        }
        if (/^dcodds\d+$/.test(id)) {
          var dpt = +id.slice(6);
          var dbet = (s.dontCome || []).filter(function (c) { return c.point === dpt; })[0];
          return dbet ? M.dontOddsMax(dpt, dbet.amount) : 0;
        }
        return F.SPOT_MAX;
      }
      function add(id, cents) {
        var chip = F.clampAdd(cents || slot.chip, slot.machine, spotMax(id), spotAmount(id), F.TABLE_MAX, M.slipTotal(slot.slip, false));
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
        var fit = F.clampAdd(n, n, spotMax(to), spotAmount(to), F.TABLE_MAX, M.slipTotal(slot.slip, false));
        if (!fit || !addAmount(to, fit)) {
          addAmount(from, n);
          return;
        }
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
          remove: removeSpot,
          describe: function (id, label) { return label; }
        });
      }

      function refundSlip() {
        var refund = M.slipTotal(slot.slip, false);
        if (refund) slot.machine += refund;
        slot.slip = M.emptyCrapsSlip(false);
        slot.round = null;
        busy = false;
        api.save();
      }
      function prepareCashOut() { refundSlip(); render(); }

      function roll() {
        if (busy || slot.handpay) return;
        var s = slot.slip;
        if (!M.slipTotal(s, false) && !s.point) { api.toast('Place a bet'); return; }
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
          var result = M.resolveCraps(s, dice);
          slot.slip = result.keep;
          slot.round = null;
          busy = false;
          var notes = result.notes.join(' · ') || 'No decision';
          var title = result.payout > 0 ? 'ROLL ' + result.total + ' — PAID ' + api.money(result.payout) : (result.total === 7 && !result.keep.point ? 'SEVEN OUT — HOUSE WINS' : ('ROLL ' + result.total + ' — ' + notes));
          F.finishRound(api, slot, {
            payout: result.payout,
            wagered: 0,
            title: title,
            detail: dice[0] + '+' + dice[1] + '=' + result.total + ' · ' + notes + ' · Place and Buy winners pay profit only and keep the stake on the felt',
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
          if (act === 'c-tab') { slot.tab = el.dataset.id; api.save(); render(); return true; }
          if (act === 'c-roll') { roll(); return true; }
          if (act === 'c-easy') { slot.easy = !slot.easy; api.save(); render(); return true; }
          if (act === 'c-work') { slot.slip.working = !slot.slip.working; api.save(); render(); return true; }
          if (act === 'c-clear') {
            if (slot.slip.point) { api.toast('Finish the point first'); return true; }
            refundSlip(); render(); return true;
          }
          if (act === 'help') {
            api.openSheet('<h2>BUBBLE CRAPS</h2><p>Full Vegas / Interblock felt. Pass, Don\'t Pass, Come, Don\'t Come, and odds. Place, Buy, and Lay with a Working / Off on come-out toggle. Field, hardways, Any 7, Any Craps, C & E, Horn, Whirl, one-roll props, Big 6 & 8, and ATS All Small / All Tall / Make \'Em All. Buy and Lay pay true odds with 5% vig on the win. Drag chips from the rack, move a placed stack, or drag it off the felt to pick it up.</p>' + F.helpFoot(api));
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
        shutdown: function () { if (window.VEChipDnd) VEChipDnd.clear(); var st = F.$('stage'); if (st) st.innerHTML = ''; }
      };
    }
  });
})();
