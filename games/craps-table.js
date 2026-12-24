/* Interblock-style Bubble Craps and Crapless Craps cabinets. */
(function () {
  var M = window.CasinoMath;
  var F = window.VEFloor;
  var NUMS = [2, 3, 4, 5, 6, 8, 9, 10, 11, 12];
  var NUM_LAB = { 2: '2', 3: '3', 4: '4', 5: '5', 6: 'SIX', 8: '8', 9: 'NINE', 10: '10', 11: '11', 12: '12' };
  var PLACE_LAB = { 2: '11 TO 2', 3: '11 TO 4', 4: '9 TO 5', 5: '7 TO 5', 6: '7 TO 6', 8: '7 TO 6', 9: '7 TO 5', 10: '9 TO 5', 11: '11 TO 4', 12: '11 TO 2' };
  var HARD_ORDER = [6, 10, 8, 4];
  var HARD_DICE = { 4: '2-2', 6: '3-3', 8: '4-4', 10: '5-5' };
  var HARD_ODDS = { 4: '7 TO 1', 6: '9 TO 1', 8: '9 TO 1', 10: '7 TO 1' };
  var HOPS = M.HOP_KEYS || [];

  function mount(api, cfg) {
    var slot = api.gs();
    var busy = false;
    var prefix = cfg.prefix;
    var crapless = !!cfg.crapless;

    function slip() { return slot.slip; }
    function comeAmt(list, point) {
      return (list || []).reduce(function (a, c) {
        return a + ((point == null ? !c.point : c.point === point) ? (c.amount || 0) : 0);
      }, 0);
    }
    function comeOddsAmt(list, point) {
      return (list || []).reduce(function (a, c) { return a + (c.point === point ? (c.odds || 0) : 0); }, 0);
    }
    function setStatus(msg) { var el = F.$('floorStatus'); if (el) el.textContent = msg; }
    function spot(id, label, amt, extra, noDnd) {
      return '<button type="button" class="bet-spot ib-spot' + (amt ? ' on' : '') + (extra ? ' ' + extra : '') + '" data-act="' + prefix + '-bet" data-id="' + id + '"' + (noDnd ? '' : ' data-dnd-spot="' + id + '"') + ' data-dnd-label="' + String(label).replace(/<[^>]+>/g, '').replace(/"/g, '') + '"><span class="spot-lab">' + label + '</span>' + F.betChip(amt, id) + '</button>';
    }
    function miniDie(n) {
      return '<span class="ib-mini">' + F.dieHtml(n) + '</span>';
    }
    function hopDice(key) {
      var p = key.split('-');
      return miniDie(+p[0]) + miniDie(+p[1]);
    }

    function luckyHtml(s) {
      function lights(nums, hits) {
        return nums.map(function (n) {
          return '<i class="ib-light' + (hits && hits[n] ? ' lit' : '') + '">' + n + '</i>';
        }).join('');
      }
      var allLab = crapless ? 'ROLL \'EM ALL · BET HERE · 155 TO 1' : 'ALL · BET HERE · 150 TO 1';
      return '<div class="ib-lucky">'
        + '<div class="ib-ats">' + spot('atsSmall', 'LOW ROLLS · BET HERE · 30 TO 1', s.atsSmall && s.atsSmall.bet, 'ib-ats-spot')
        + '<div class="ib-lights">' + lights([2, 3, 4, 5, 6], s.atsSmall && s.atsSmall.hits) + '</div></div>'
        + '<div class="ib-ats ib-ats-all">' + spot('atsAll', allLab, s.atsAll && s.atsAll.bet, 'ib-ats-spot')
        + '<div class="ib-lights">' + lights(NUMS, s.atsAll && s.atsAll.hits) + '</div></div>'
        + '<div class="ib-ats">' + spot('atsTall', 'HIGH ROLLS · BET HERE · 30 TO 1', s.atsTall && s.atsTall.bet, 'ib-ats-spot')
        + '<div class="ib-lights">' + lights([8, 9, 10, 11, 12], s.atsTall && s.atsTall.hits) + '</div></div>'
        + '<button type="button" class="ib-help" data-act="' + prefix + '-lucky" aria-label="Lucky Roller info">?</button>'
        + '</div>';
    }

    function hardHtml(s) {
      var since = slot.hardSince || {};
      return '<div class="ib-hard-grid">' + HARD_ORDER.map(function (n) {
        return '<div class="ib-hard">' + spot('h' + n, hopDice(HARD_DICE[n]) + '<b>' + HARD_ODDS[n] + '</b><small>#' + (since[n] || 0) + '</small>', s.hard[n], 'ib-hard-spot') + '</div>';
      }).join('') + '</div>';
    }
    function hopHtml(s) {
      return '<div class="ib-hop-grid">' + HOPS.map(function (key) {
        var hard = key.charAt(0) === key.charAt(2);
        return spot('hop-' + key, hopDice(key) + '<b>' + (hard ? '30 TO 1' : '15 TO 1') + '</b>', (s.hops && s.hops[key]) || 0, 'ib-hop-spot');
      }).join('') + '</div>';
    }
    function oneRollHtml(s) {
      return '<div class="hand-lab">ONE ROLL BETS</div>'
        + spot('any7', '4 TO 1 · SEVEN · 4 TO 1', s.any7, 'ib-wide')
        + '<div class="ib-horn">'
        + spot('aces', hopDice('1-1') + ' 30 TO 1', s.aces)
        + spot('aceDeuce', hopDice('1-2') + ' 15 TO 1', s.aceDeuce)
        + spot('horn', 'HORN BET', s.horn, 'ib-horn-mid')
        + spot('boxcars', hopDice('6-6') + ' 30 TO 1', s.boxcars)
        + spot('yo', hopDice('5-6') + ' 15 TO 1', s.yo)
        + '</div>'
        + spot('anyCraps', '7 TO 1 · ANY CRAPS · 7 TO 1', s.anyCraps, 'ib-wide');
    }
    function leftHtml(s) {
      var hopTab = slot.tab === 'props';
      var hardTotal = [4, 6, 8, 10].reduce(function (a, n) { return a + (s.hard[n] || 0); }, 0);
      var hopTotal = HOPS.reduce(function (a, k) { return a + ((s.hops && s.hops[k]) || 0); }, 0);
      return '<div class="ib-left">'
        + '<div class="felt-tabs">'
        + '<button type="button" class="btn' + (!hopTab ? ' gold' : '') + '" data-act="' + prefix + '-tab" data-id="main">HARDWAYS (' + api.money(hardTotal) + ')</button>'
        + '<button type="button" class="btn' + (hopTab ? ' gold' : '') + '" data-act="' + prefix + '-tab" data-id="props">HOP BETS (' + api.money(hopTotal) + ')</button>'
        + '</div>'
        + (hopTab ? hopHtml(s) : hardHtml(s))
        + oneRollHtml(s)
        + '</div>';
    }
    function centerHtml(s) {
      return '<div class="ib-center">'
        + '<div class="ib-circles">'
        + spot('anyCraps', 'C', s.anyCraps, 'ib-circle', true)
        + spot('ce', 'C&E', s.ce, 'ib-circle')
        + spot('yo', 'E', s.yo, 'ib-circle', true)
        + '</div>'
        + '<button type="button" class="btn' + (s.working ? ' gold' : '') + '" data-act="' + prefix + '-work">' + (s.working ? 'SET BETS ON' : 'SET BETS OFF') + '</button>'
        + '<button type="button" class="btn" data-act="' + prefix + '-press">PRESS</button>'
        + '<button type="button" class="btn" data-act="' + prefix + '-across">ACROSS</button>'
        + (crapless ? '' : '<button type="button" class="btn" data-act="' + prefix + '-inside">INSIDE</button><button type="button" class="btn" data-act="' + prefix + '-outside">OUTSIDE</button>')
        + '</div>';
    }
    function numbersHtml(s) {
      var html = '<div class="ib-numbers"><div class="ib-num-head"><span>PASS LINE POINT</span><b class="ib-puck' + (s.point ? ' on' : '') + '">' + (s.point ? 'ON ' + s.point : 'OFF') + '</b></div><div class="ib-num-row">';
      NUMS.forEach(function (n) {
        var come = comeAmt(s.come, n);
        var dont = comeAmt(s.dontCome, n);
        html += '<div class="ib-col">'
          + (crapless ? spot('b' + n, 'BUY', s.buy[n], 'ib-buy') : spot('l' + n, 'LAY', s.lay[n], 'ib-lay'))
          + '<div class="ib-num' + (s.point === n ? ' point' : '') + (n === 6 || n === 9 ? ' angled' : '') + '">' + NUM_LAB[n]
          + (come ? '<i class="ib-travel">C ' + api.money(come) + '</i>' : '')
          + (dont ? '<i class="ib-travel dc">DC ' + api.money(dont) + '</i>' : '')
          + (come ? spot('comeodds' + n, 'ODDS', comeOddsAmt(s.come, n), 'ib-odds') : '')
          + '</div>'
          + '<div class="ib-placebuy">'
          + spot('p' + n, PLACE_LAB[n], s.place[n], 'ib-place')
          + (crapless ? '' : spot('b' + n, 'BUY', s.buy[n], 'ib-buy'))
          + '</div></div>';
      });
      html += '</div>';
      if (!crapless) html += spot('dontCome', 'DON\'T COME BAR', comeAmt(s.dontCome), 'ib-wide');
      html += '</div>';
      return html;
    }
    function mainHtml(s) {
      var fieldLab = crapless
        ? 'FIELD · 2 PAYS DOUBLE · 3 · 4 · 9 · 10 · 11 · 12 PAYS DOUBLE'
        : 'FIELD · 2 PAYS 2:1 · 3 · 4 · 9 · 10 · 11 · 12 PAYS 3:1';
      var html = '<div class="ib-main">'
        + spot('come', 'COME', comeAmt(s.come), 'ib-come')
        + spot('field', fieldLab, s.field, 'ib-field')
        + (crapless ? '' : spot('dont', 'DON\'T PASS BAR', s.dont, 'ib-dont'))
        + spot('pass', 'PASS LINE', s.pass, 'ib-pass')
        + (s.point && s.pass ? spot('passOdds', 'PASS ODDS', s.passOdds, 'ib-wide') : '')
        + (!crapless && s.point && s.dont ? spot('dontOdds', 'DON\'T ODDS', s.dontOdds, 'ib-wide') : '')
        + (crapless ? '' : '<div class="ib-big">' + spot('big6', 'BIG 6 · 1:1', s.big6) + spot('big8', 'BIG 8 · 1:1', s.big8) + '</div>')
        + '</div>';
      return html;
    }
    function winHtml(s) {
      var prev = M.crapsWinPreview(s, crapless);
      return '<div class="ib-win"><div class="hand-lab">WIN</div>' + NUMS.concat([7]).sort(function (a, b) { return a - b; }).map(function (n) {
        var v = prev[n] || 0;
        return '<div class="ib-win-row' + (n === 7 ? ' seven' : '') + (v > 0 ? ' up' : (v < 0 ? ' down' : '')) + '"><span>' + n + '</span><b>' + (v > 0 ? '+' : '') + api.money(v) + '</b></div>';
      }).join('') + '</div>';
    }
    function historyHtml() {
      var rows = slot.history || [];
      if (!rows.length) return '<div class="ib-history"><span class="rules-strip">ROLL HISTORY</span></div>';
      return '<div class="ib-history">' + rows.slice(-14).map(function (r) {
        return '<span class="ib-roll' + (r.total === 7 ? ' seven' : '') + '">' + miniDie(r.a) + miniDie(r.b) + '<b>' + r.total + '</b></span>';
      }).join('') + '</div>';
    }
    function body() {
      var s = slip();
      return '<div class="floor-status" id="floorStatus"></div>'
        + '<div class="ib-craps' + (crapless ? ' crapless' : '') + '">'
        + luckyHtml(s)
        + '<div class="ib-board">'
        + leftHtml(s)
        + centerHtml(s)
        + '<div class="ib-right">' + numbersHtml(s) + mainHtml(s) + '</div>'
        + winHtml(s)
        + '</div>'
        + historyHtml()
        + '</div>';
    }
    function actions() {
      return F.rackHtml(slot.chip, F.CRAPS_CHIPS)
        + '<div class="felt-acts">'
        + '<button type="button" class="btn" data-act="' + prefix + '-undo">CLEAR LAST BET</button>'
        + '<button type="button" class="btn" data-act="' + prefix + '-double">DOUBLE BET</button>'
        + '<button type="button" class="btn" data-act="' + prefix + '-repeat">REPEAT LAST BET</button>'
        + '<button type="button" class="btn gold" data-act="' + prefix + '-roll">ROLL</button>'
        + '</div>';
    }
    function render() {
      if (!F.$('floorBody')) return;
      F.paintMeters(api, slot, M.slipTotal(slip(), crapless), slot.lastWin);
      F.$('floorBody').className = 'floor-body ib-felt';
      F.$('floorBody').innerHTML = body();
      F.setActions(actions());
      bindTable();
      var s = slip();
      if (slot.lastNote) setStatus(slot.lastNote);
      else setStatus(s.point ? 'POINT ' + s.point + ' · ROLL' : 'COME OUT · ROLL');
    }

    function lockedSpot(id) {
      var s = slip();
      if ((id === 'pass' || id === 'dont') && s.point) return true;
      if (/^comeodds\d+$/.test(id)) return false;
      return false;
    }
    function spotAmount(id) {
      var s = slip();
      if (id === 'come') return comeAmt(s.come);
      if (id === 'dontCome') return comeAmt(s.dontCome);
      if (/^comeodds\d+$/.test(id)) return comeOddsAmt(s.come, +id.slice(8));
      if (/^p\d+$/.test(id)) return s.place[+id.slice(1)] || 0;
      if (/^b\d+$/.test(id)) return s.buy[+id.slice(1)] || 0;
      if (/^l\d+$/.test(id)) return (s.lay && s.lay[+id.slice(1)]) || 0;
      if (/^h\d+$/.test(id)) return s.hard[+id.slice(1)] || 0;
      if (id.indexOf('hop-') === 0) return (s.hops && s.hops[id.slice(4)]) || 0;
      if (id === 'atsSmall') return (s.atsSmall && s.atsSmall.bet) || 0;
      if (id === 'atsTall') return (s.atsTall && s.atsTall.bet) || 0;
      if (id === 'atsAll') return (s.atsAll && s.atsAll.bet) || 0;
      return s[id] || 0;
    }
    function spotMax(id) {
      var s = slip();
      if (id === 'passOdds') return M.passOddsMax(s.point, s.pass);
      if (id === 'dontOdds') return M.dontOddsMax(s.point, s.dont);
      if (/^comeodds\d+$/.test(id)) {
        var pt = +id.slice(8);
        var bet = (s.come || []).filter(function (c) { return c.point === pt; })[0];
        return bet ? M.passOddsMax(pt, bet.amount) : 0;
      }
      return F.SPOT_MAX;
    }
    function addAmount(id, chip) {
      var s = slip();
      if ((id === 'pass' || id === 'dont') && s.point) { api.toast('Pass and Don\'t Pass lock once the point is on'); return false; }
      if (id === 'dont' && crapless) return false;
      if ((id === 'come' || id === 'dontCome') && !s.point) { api.toast('Come bets open after the point is on'); return false; }
      if (id === 'dontCome' && crapless) return false;
      if (id === 'passOdds' && !(s.point && s.pass)) { api.toast('Pass odds sit behind a Pass Line bet after the point is on'); return false; }
      if (id === 'dontOdds' && !(s.point && s.dont)) { api.toast('Don\'t odds sit behind Don\'t Pass after the point is on'); return false; }
      if (/^comeodds\d+$/.test(id)) {
        var pt = +id.slice(8);
        var bet = (s.come || []).filter(function (c) { return c.point === pt; })[0];
        if (!bet) { api.toast('Come odds sit behind an established Come point'); return false; }
        bet.odds = (bet.odds || 0) + chip;
        return true;
      }
      if (id === 'come') { s.come = s.come || []; s.come.push({ amount: chip, point: 0, odds: 0 }); return true; }
      if (id === 'dontCome') { s.dontCome = s.dontCome || []; s.dontCome.push({ amount: chip, point: 0, odds: 0 }); return true; }
      if (/^p\d+$/.test(id)) { s.place[+id.slice(1)] = (s.place[+id.slice(1)] || 0) + chip; return true; }
      if (/^b\d+$/.test(id)) { s.buy[+id.slice(1)] = (s.buy[+id.slice(1)] || 0) + chip; return true; }
      if (/^l\d+$/.test(id)) {
        if (crapless) return false;
        s.lay[+id.slice(1)] = (s.lay[+id.slice(1)] || 0) + chip;
        return true;
      }
      if (/^h\d+$/.test(id)) { s.hard[+id.slice(1)] = (s.hard[+id.slice(1)] || 0) + chip; return true; }
      if (id.indexOf('hop-') === 0) { s.hops = s.hops || {}; s.hops[id.slice(4)] = (s.hops[id.slice(4)] || 0) + chip; return true; }
      if (id === 'atsSmall') { s.atsSmall = s.atsSmall || { bet: 0, hits: {} }; s.atsSmall.bet += chip; return true; }
      if (id === 'atsTall') { s.atsTall = s.atsTall || { bet: 0, hits: {} }; s.atsTall.bet += chip; return true; }
      if (id === 'atsAll') { s.atsAll = s.atsAll || { bet: 0, hits: {} }; s.atsAll.bet += chip; return true; }
      s[id] = (s[id] || 0) + chip;
      return true;
    }
    function takeAmount(id) {
      var s = slip();
      if (lockedSpot(id)) return 0;
      var n = spotAmount(id);
      if (!n) return 0;
      if (id === 'come') {
        s.come = (s.come || []).filter(function (c) { return !!c.point; });
        return n;
      }
      if (id === 'dontCome') {
        s.dontCome = (s.dontCome || []).filter(function (c) { return !!c.point; });
        return n;
      }
      if (/^comeodds\d+$/.test(id)) {
        var pt = +id.slice(8);
        (s.come || []).forEach(function (c) { if (c.point === pt) c.odds = 0; });
        return n;
      }
      if (/^p\d+$/.test(id)) { s.place[+id.slice(1)] = 0; return n; }
      if (/^b\d+$/.test(id)) { s.buy[+id.slice(1)] = 0; return n; }
      if (/^l\d+$/.test(id)) { s.lay[+id.slice(1)] = 0; return n; }
      if (/^h\d+$/.test(id)) { s.hard[+id.slice(1)] = 0; return n; }
      if (id.indexOf('hop-') === 0) { s.hops[id.slice(4)] = 0; return n; }
      if (id === 'atsSmall') { s.atsSmall.bet = 0; return n; }
      if (id === 'atsTall') { s.atsTall.bet = 0; return n; }
      if (id === 'atsAll') { s.atsAll.bet = 0; return n; }
      s[id] = 0;
      return n;
    }
    function remember(id, amt) {
      slot.betLog = slot.betLog || [];
      slot.betLog.push({ id: id, amt: amt });
    }
    function add(id, cents) {
      if (busy || slot.handpay) return;
      var chip = F.clampAdd(cents || slot.chip, slot.machine, spotMax(id), spotAmount(id), F.TABLE_MAX, M.slipTotal(slip(), crapless));
      if (!chip) { if (!spotMax(id)) addAmount(id, 0); return; }
      var msg = F.takeBet(api, slot, chip);
      if (msg) { api.toast(msg); return; }
      if (!addAmount(id, chip)) { slot.machine += chip; return; }
      remember(id, chip);
      F.sndChip(api); api.save(); render();
    }
    function placeMany(ids) {
      ids.forEach(function (id) { add(id, slot.chip); });
    }
    function removeSpot(id) {
      if (lockedSpot(id)) { api.toast('That contract bet is locked'); return; }
      var n = takeAmount(id);
      if (n) slot.machine += n;
      F.sndChip(api); api.save(); render();
    }
    function moveSpot(from, to) {
      if (from === to || lockedSpot(from)) return;
      var n = takeAmount(from);
      if (!n) return;
      var fit = F.clampAdd(n, n, spotMax(to), spotAmount(to), F.TABLE_MAX, M.slipTotal(slip(), crapless));
      if (!fit || !addAmount(to, fit)) { addAmount(from, n); return; }
      if (fit < n) addAmount(from, n - fit);
      remember(to, fit);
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
      var refund = M.slipTotal(slip(), crapless);
      if (refund) slot.machine += refund;
      slot.slip = M.emptyCrapsSlip(crapless);
      slot.betLog = [];
      slot.round = null;
      busy = false;
      api.save();
    }
    function prepareCashOut() { refundSlip(); render(); }
    function undoLast() {
      var log = slot.betLog || [];
      var last = log.pop();
      if (!last) return;
      var have = spotAmount(last.id);
      var n = Math.min(have, last.amt);
      if (!n) return;
      if (last.id === 'come') {
        var left = n;
        slip().come = (slip().come || []).filter(function (c) {
          if (c.point || left <= 0) return true;
          var take = Math.min(c.amount, left);
          c.amount -= take; left -= take;
          return c.amount > 0;
        });
        slot.machine += n - left;
      } else {
        var taken = takeAmount(last.id);
        if (taken > n) addAmount(last.id, taken - n);
        slot.machine += Math.min(taken, n);
      }
      api.save(); render();
    }
    function doubleBets() {
      var ids = [];
      var s = slip();
      ['pass', 'dont', 'field', 'come', 'any7', 'anyCraps', 'ce', 'horn', 'yo', 'aces', 'aceDeuce', 'boxcars', 'big6', 'big8', 'atsSmall', 'atsTall', 'atsAll'].forEach(function (id) {
        if (spotAmount(id)) ids.push(id);
      });
      NUMS.forEach(function (n) {
        if (s.place[n]) ids.push('p' + n);
        if (s.buy[n]) ids.push('b' + n);
        if (!crapless && s.lay[n]) ids.push('l' + n);
      });
      [4, 6, 8, 10].forEach(function (n) { if (s.hard[n]) ids.push('h' + n); });
      HOPS.forEach(function (k) { if (s.hops && s.hops[k]) ids.push('hop-' + k); });
      ids.forEach(function (id) { add(id, spotAmount(id)); });
    }
    function repeatLast() {
      if (!slot.lastSlip) return;
      var saved = slot.lastSlip;
      slot.lastSlip = null;
      function put(id, amt) { if (amt) add(id, amt); }
      put('pass', saved.pass); put('dont', saved.dont); put('field', saved.field);
      put('any7', saved.any7); put('anyCraps', saved.anyCraps); put('ce', saved.ce); put('horn', saved.horn);
      put('yo', saved.yo); put('aces', saved.aces); put('aceDeuce', saved.aceDeuce); put('boxcars', saved.boxcars);
      put('big6', saved.big6); put('big8', saved.big8);
      put('atsSmall', saved.atsSmall && saved.atsSmall.bet);
      put('atsTall', saved.atsTall && saved.atsTall.bet);
      put('atsAll', saved.atsAll && saved.atsAll.bet);
      NUMS.forEach(function (n) {
        put('p' + n, saved.place && saved.place[n]);
        put('b' + n, saved.buy && saved.buy[n]);
        if (!crapless) put('l' + n, saved.lay && saved.lay[n]);
      });
      slot.lastSlip = saved;
    }
    function pressBets() {
      var s = slip();
      NUMS.forEach(function (n) {
        if (s.place[n]) add('p' + n, s.place[n]);
        if (s.buy[n]) add('b' + n, s.buy[n]);
      });
    }
    function noteHard(dice) {
      slot.hardSince = slot.hardSince || { 4: 0, 6: 0, 8: 0, 10: 0 };
      [4, 6, 8, 10].forEach(function (n) {
        if (dice[0] === dice[1] && dice[0] + dice[1] === n) slot.hardSince[n] = 0;
        else slot.hardSince[n] = (slot.hardSince[n] || 0) + 1;
      });
    }
    function roll() {
      if (busy || slot.handpay) return;
      var s = slip();
      if (!M.slipTotal(s, crapless) && !s.point) { api.toast('Place a bet'); return; }
      busy = true;
      slot.lastSlip = JSON.parse(JSON.stringify(s));
      slot.round = { phase: 'roll' };
      render();
      var dice = M.rollDice();
      F.sndDice(api);
      api.wait(F.pace(api, 'dice')).then(function () {
        if (!slot.round) { busy = false; return; }
        slot.lastDice = dice;
        slot.history = (slot.history || []).concat([{ a: dice[0], b: dice[1], total: dice[0] + dice[1] }]).slice(-24);
        noteHard(dice);
        var result = crapless ? M.resolveCrapless(s, dice) : M.resolveCraps(s, dice);
        slot.slip = result.keep;
        slot.betLog = [];
        slot.round = null;
        busy = false;
        var notes = result.notes.join(' · ') || 'No decision';
        var title = result.payout > 0 ? 'ROLL ' + result.total + ' — PAID ' + api.money(result.payout) : ('ROLL ' + result.total + ' — ' + notes);
        F.finishRound(api, slot, {
          payout: result.payout,
          wagered: 0,
          title: title,
          detail: dice[0] + '+' + dice[1] + '=' + result.total + ' · ' + notes,
          note: cfg.title + ' ' + result.total,
          tone: result.payout > 0 ? 'win' : (result.keep.point ? 'push' : 'lose')
        }, render);
        slot.lastNote = dice[0] + '+' + dice[1] + '=' + result.total + ' · ' + notes;
      });
    }

    F.$('stage').innerHTML = F.chrome(cfg.title);
    render();
    if (slot.handpay) F.openHandpay(api, slot, render);
    return {
      handleAct: function (act, el) {
        if (act === 'chip') { slot.chip = +el.dataset.cents; render(); return true; }
        if (act === prefix + '-bet') { add(el.dataset.id); return true; }
        if (act === prefix + '-tab') { slot.tab = el.dataset.id === 'props' ? 'props' : 'main'; api.save(); render(); return true; }
        if (act === prefix + '-roll') { roll(); return true; }
        if (act === prefix + '-work') { slot.slip.working = !slot.slip.working; api.save(); render(); return true; }
        if (act === prefix + '-press') { pressBets(); return true; }
        if (act === prefix + '-across') { placeMany(M.crapsAcrossNumbers(slip().point).map(function (n) { return 'p' + n; })); return true; }
        if (act === prefix + '-inside') { placeMany(['p5', 'p6', 'p8', 'p9']); return true; }
        if (act === prefix + '-outside') { placeMany(['p4', 'p5', 'p9', 'p10']); return true; }
        if (act === prefix + '-undo') { undoLast(); return true; }
        if (act === prefix + '-double') { doubleBets(); return true; }
        if (act === prefix + '-repeat') { repeatLast(); return true; }
        if (act === prefix + '-lucky') {
          api.openSheet('<h2>LUCKY ROLLER</h2><p>Low Rolls covers 2, 3, 4, 5, and 6. High Rolls covers 8, 9, 10, 11, and 12. Each pays 30 to 1 when every number in that group hits before a 7. '
            + (crapless ? 'Roll \'Em All pays 155 to 1 when all ten numbers hit before a 7.' : 'All pays 150 to 1 when all ten numbers hit before a 7.')
            + ' A 7 resets the tracker and loses the bonus bet.</p><div class="acts"><button type="button" class="btn ghost" data-act="close">Close</button></div>');
          return true;
        }
        if (act === 'help') {
          api.openSheet('<h2>' + cfg.title + '</h2><p>' + cfg.help + '</p>' + F.helpFoot(api));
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

  window.VECrapsTable = { mount: mount };
})();
