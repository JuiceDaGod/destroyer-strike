/* Expanded craps contracts and table-game side bets.
   Browser: patches window.CasinoMath. Node: module.exports after requiring casino-math. */
(function (root, factory) {
  var math = (typeof module === 'object' && module.exports)
    ? require('./casino-math.js')
    : root.CasinoMath;
  var api = factory(math);
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (math) {
    Object.keys(api).forEach(function (k) { math[k] = api[k]; });
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function (M) {
  var PLACE_STD = [4, 5, 6, 8, 9, 10];
  var PLACE_ALL = [2, 3, 4, 5, 6, 8, 9, 10, 11, 12];
  var HOP_KEYS = ['1-1', '1-2', '1-3', '1-4', '1-5', '1-6', '2-2', '2-3', '2-4', '2-5', '2-6', '3-3', '3-4', '3-5', '3-6', '4-4', '4-5', '4-6', '5-5', '5-6', '6-6'];
  var HARD = [4, 6, 8, 10];
  var SMALL = [2, 3, 4, 5, 6];
  var TALL = [8, 9, 10, 11, 12];

  function zeros(list) {
    var o = {};
    list.forEach(function (n) { o[n] = 0; });
    return o;
  }
  function copyMap(src, list) {
    return Object.assign(zeros(list), src || {});
  }
  function cloneCome(list) {
    return (list || []).map(function (c) {
      return { amount: c.amount | 0, point: c.point | 0, odds: c.odds | 0 };
    });
  }
  function atsState(src, nums) {
    src = src || {};
    var hits = {};
    nums.forEach(function (n) { hits[n] = !!(src.hits && src.hits[n]); });
    return { bet: src.bet | 0, hits: hits };
  }
  function hopKey(a, b) {
    a = a | 0; b = b | 0;
    return a < b ? a + '-' + b : b + '-' + a;
  }
  function copyHops(src) {
    var o = {};
    HOP_KEYS.forEach(function (k) { o[k] = (src && src[k]) | 0; });
    return o;
  }
  function hopPay(key, amount) {
    if (!amount) return 0;
    var parts = String(key).split('-');
    var hard = parts[0] === parts[1];
    return amount + amount * (hard ? 30 : 15);
  }

  function emptyCrapsSlip(crapless) {
    return {
      pass: 0, dont: 0, passOdds: 0, dontOdds: 0,
      come: [], dontCome: [],
      place: copyMap(null, PLACE_ALL),
      buy: copyMap(null, PLACE_ALL),
      lay: copyMap(null, PLACE_ALL),
      hops: copyHops(null),
      field: 0, hard: zeros(HARD),
      any7: 0, anyCraps: 0, ce: 0, horn: 0, whirl: 0,
      aces: 0, aceDeuce: 0, yo: 0, boxcars: 0,
      big6: 0, big8: 0,
      atsSmall: { bet: 0, hits: {} },
      atsTall: { bet: 0, hits: {} },
      atsAll: { bet: 0, hits: {} },
      working: true,
      point: 0
    };
  }

  function buyPay(num, amount, crapless) {
    var win = 0;
    if (num === 4 || num === 10) win = amount * 2;
    else if (num === 5 || num === 9) win = Math.floor(amount * 3 / 2);
    else if (num === 6 || num === 8) win = Math.floor(amount * 6 / 5);
    else if (num === 2 || num === 12) win = amount * 6;
    else if (num === 3 || num === 11) win = amount * 3;
    if (!win) return 0;
    return amount + win - Math.floor(win * 5 / 100);
  }
  function layPay(num, amount) {
    var win = 0;
    if (num === 4 || num === 10) win = Math.floor(amount / 2);
    else if (num === 5 || num === 9) win = Math.floor(amount * 2 / 3);
    else if (num === 6 || num === 8) win = Math.floor(amount * 5 / 6);
    else if (num === 3 || num === 11) win = Math.floor(amount / 3);
    else if (num === 2 || num === 12) win = Math.floor(amount / 6);
    if (!win) return 0;
    return amount + win - Math.floor(win * 5 / 100);
  }
  function hornShare(amount) {
    var unit = Math.floor(amount / 4);
    var rem = amount - unit * 4;
    return { 2: unit, 3: unit, 11: unit, 12: unit + rem };
  }
  function hornPay(total, amount) {
    if (!amount) return 0;
    var parts = hornShare(amount);
    var stake = parts[total] || 0;
    if (!stake) return 0;
    if (total === 2 || total === 12) return stake + stake * 30;
    if (total === 3 || total === 11) return stake + stake * 15;
    return 0;
  }
  function whirlPay(total, amount) {
    if (!amount) return 0;
    var unit = Math.floor(amount / 5);
    var rem = amount - unit * 5;
    var parts = { 2: unit, 3: unit, 7: unit, 11: unit, 12: unit + rem };
    var stake = parts[total] || 0;
    if (!stake) return 0;
    if (total === 2 || total === 12) return stake + stake * 30;
    if (total === 3 || total === 11) return stake + stake * 15;
    if (total === 7) return stake + stake * 4;
    return 0;
  }
  function cePay(total, amount) {
    if (!amount) return 0;
    var craps = Math.floor(amount / 2);
    var yo = amount - craps;
    if (total === 11) return yo + yo * 15;
    if (total === 2 || total === 3 || total === 12) return craps + craps * 7;
    return 0;
  }

  function resolveComeList(list, total, dont, notes, payRef) {
    var next = [];
    (list || []).forEach(function (bet) {
      var amt = bet.amount | 0;
      var odds = bet.odds | 0;
      var pt = bet.point | 0;
      if (!amt) return;
      if (!pt) {
        if (!dont) {
          if (total === 7 || total === 11) { payRef.pay += amt * 2; notes.push('Come wins'); return; }
          if (total === 2 || total === 3 || total === 12) { notes.push('Come loses'); return; }
          next.push({ amount: amt, point: total, odds: odds });
          notes.push('Come ' + total);
          return;
        }
        if (total === 7 || total === 11) { notes.push('Don\'t Come loses'); return; }
        if (total === 2 || total === 3) { payRef.pay += amt * 2; notes.push('Don\'t Come wins'); return; }
        if (total === 12) { payRef.pay += amt; notes.push('Don\'t Come push'); return; }
        next.push({ amount: amt, point: total, odds: odds });
        notes.push('Don\'t Come ' + total);
        return;
      }
      if (!dont) {
        if (total === pt) {
          payRef.pay += amt * 2;
          if (odds) payRef.pay += M.oddsPay(pt, odds, false);
          notes.push('Come ' + pt + ' wins');
          return;
        }
        if (total === 7) { notes.push('Come ' + pt + ' loses'); return; }
        next.push({ amount: amt, point: pt, odds: odds });
        return;
      }
      if (total === 7) {
        payRef.pay += amt * 2;
        if (odds) payRef.pay += M.oddsPay(pt, odds, true);
        notes.push('Don\'t Come ' + pt + ' wins');
        return;
      }
      if (total === pt) { notes.push('Don\'t Come ' + pt + ' loses'); return; }
      next.push({ amount: amt, point: pt, odds: odds });
    });
    return next;
  }

  function resolveAts(state, nums, total, notes, label, mult) {
    state = atsState(state, nums);
    if (!state.bet) return { bet: 0, hits: {} };
    if (total === 7) {
      notes.push(label + ' loses');
      return { bet: 0, hits: {} };
    }
    if (nums.indexOf(total) !== -1) state.hits[total] = true;
    var done = nums.every(function (n) { return state.hits[n]; });
    if (done) {
      notes.push(label + ' ' + mult + ':1');
      return { bet: 0, hits: {}, paid: state.bet + state.bet * mult };
    }
    return state;
  }

  function resolveFullCraps(slip, dice, crapless) {
    slip = slip || {};
    var a = dice[0], b = dice[1], total = a + b;
    var point = slip.point || 0;
    var comeOut = !point;
    var notes = [];
    var payRef = { pay: 0 };
    var places = PLACE_ALL;
    var next = emptyCrapsSlip(crapless);
    next.pass = slip.pass | 0;
    next.dont = crapless ? 0 : (slip.dont | 0);
    next.passOdds = slip.passOdds | 0;
    next.dontOdds = crapless ? 0 : (slip.dontOdds | 0);
    next.come = cloneCome(slip.come);
    next.dontCome = crapless ? [] : cloneCome(slip.dontCome);
    next.place = copyMap(slip.place, places);
    next.buy = copyMap(slip.buy, places);
    next.lay = crapless ? zeros(PLACE_ALL) : copyMap(slip.lay, PLACE_ALL);
    next.hops = copyHops(slip.hops);
    next.field = slip.field | 0;
    next.hard = copyMap(slip.hard, HARD);
    next.any7 = slip.any7 | 0;
    next.anyCraps = slip.anyCraps | 0;
    next.ce = slip.ce | 0;
    next.horn = slip.horn | 0;
    next.whirl = slip.whirl | 0;
    next.aces = slip.aces | 0;
    next.aceDeuce = slip.aceDeuce | 0;
    next.yo = slip.yo | 0;
    next.boxcars = slip.boxcars | 0;
    next.big6 = slip.big6 | 0;
    next.big8 = slip.big8 | 0;
    next.atsSmall = atsState(slip.atsSmall, SMALL);
    next.atsTall = atsState(slip.atsTall, TALL);
    next.atsAll = atsState(slip.atsAll, SMALL.concat(TALL));
    next.working = !!slip.working;
    next.point = point;

    var pointOn = !comeOut;
    var placeLive = pointOn || next.working;

    if (comeOut) {
      if (crapless) {
        if (total === 7) {
          if (next.pass) { payRef.pay += next.pass * 2; notes.push('Pass wins'); next.pass = 0; }
        } else if (M.craplessPoint(total)) {
          next.point = total;
          notes.push('Point ' + total);
        }
      } else if (total === 7 || total === 11) {
        if (next.pass) { payRef.pay += next.pass * 2; notes.push('Pass wins'); next.pass = 0; }
        if (next.dont) { notes.push('Don\'t Pass loses'); next.dont = 0; }
      } else if (total === 2 || total === 3) {
        if (next.pass) { notes.push('Pass loses'); next.pass = 0; }
        if (next.dont) { payRef.pay += next.dont * 2; notes.push('Don\'t Pass wins'); next.dont = 0; }
      } else if (total === 12) {
        if (next.pass) { notes.push('Pass loses'); next.pass = 0; }
        if (next.dont) { payRef.pay += next.dont; notes.push('Don\'t Pass push on 12'); next.dont = 0; }
      } else if (M.crapsPoint(total)) {
        next.point = total;
        notes.push('Point ' + total);
      }
    } else if (total === point) {
      if (next.pass) { payRef.pay += next.pass * 2; notes.push('Pass wins'); next.pass = 0; }
      if (next.passOdds) {
        payRef.pay += crapless ? M.craplessOddsPay(point, next.passOdds) : M.oddsPay(point, next.passOdds, false);
        notes.push('Pass odds');
        next.passOdds = 0;
      }
      if (next.dont) { notes.push('Don\'t Pass loses'); next.dont = 0; }
      if (next.dontOdds) { notes.push('Don\'t odds lose'); next.dontOdds = 0; }
      next.point = 0;
    } else if (total === 7) {
      if (next.pass) { notes.push('Seven out'); next.pass = 0; }
      next.passOdds = 0;
      if (next.dont) { payRef.pay += next.dont * 2; notes.push('Don\'t Pass wins'); next.dont = 0; }
      if (next.dontOdds) { payRef.pay += M.oddsPay(point, next.dontOdds, true); notes.push('Don\'t odds'); next.dontOdds = 0; }
      next.point = 0;
    }

    if (placeLive) {
      places.forEach(function (n) {
        if (total === 7) {
          next.place[n] = 0;
          next.buy[n] = 0;
        } else if (total === n) {
          if (next.place[n]) {
            /* Place stays up: stake remains on the felt, credits receive profit only. */
            var placeFull = M.placePay(n, next.place[n]);
            payRef.pay += Math.max(0, placeFull - next.place[n]);
            notes.push('Place ' + n + ' profit, stake stays up');
          }
          if (next.buy[n]) {
            /* Buy stays up: stake remains on the felt, credits receive true-odds profit minus 5% vig. */
            var buyFull = buyPay(n, next.buy[n], true);
            payRef.pay += Math.max(0, buyFull - next.buy[n]);
            notes.push('Buy ' + n + ' profit, stake stays up');
          }
        }
      });
      if (!crapless) {
        PLACE_ALL.forEach(function (n) {
          if (!next.lay[n]) return;
          if (total === 7) {
            payRef.pay += layPay(n, next.lay[n]);
            notes.push('Lay ' + n);
            next.lay[n] = 0;
          } else if (total === n) {
            next.lay[n] = 0;
          }
        });
      }
    }

    if (pointOn || comeOut) {
      next.come = resolveComeList(next.come, total, false, notes, payRef);
      if (!crapless) next.dontCome = resolveComeList(next.dontCome, total, true, notes, payRef);
    }

    if (next.field) {
      if (total === 2) { payRef.pay += next.field * 3; notes.push('Field 2 pays 2:1'); }
      else if (total === 12) {
        if (crapless) { payRef.pay += next.field * 3; notes.push('Field 12 pays 2:1'); }
        else { payRef.pay += next.field * 4; notes.push('Field 12 pays 3:1'); }
      }
      else if (total === 3 || total === 4 || total === 9 || total === 10 || total === 11) {
        payRef.pay += next.field * 2; notes.push('Field wins');
      }
      next.field = 0;
    }
    HARD.forEach(function (n) {
      if (!next.hard[n]) return;
      if (a === b && a + b === n) {
        payRef.pay += next.hard[n] * ((n === 4 || n === 10) ? 8 : 10);
        notes.push('Hard ' + n);
        next.hard[n] = 0;
      } else if (total === 7 || (total === n && a !== b)) {
        next.hard[n] = 0;
      }
    });
    if (next.any7) {
      if (total === 7) { payRef.pay += next.any7 * 5; notes.push('Any 7'); }
      next.any7 = 0;
    }
    if (next.anyCraps) {
      if (total === 2 || total === 3 || total === 12) { payRef.pay += next.anyCraps * 8; notes.push('Any craps'); }
      next.anyCraps = 0;
    }
    if (next.ce) { payRef.pay += cePay(total, next.ce); if (cePay(total, next.ce)) notes.push('C & E'); next.ce = 0; }
    if (next.horn) { payRef.pay += hornPay(total, next.horn); if (hornPay(total, next.horn)) notes.push('Horn'); next.horn = 0; }
    if (next.whirl) { payRef.pay += whirlPay(total, next.whirl); if (whirlPay(total, next.whirl)) notes.push('Whirl'); next.whirl = 0; }
    if (next.aces) { if (total === 2) { payRef.pay += next.aces * 31; notes.push('Aces 30:1'); } next.aces = 0; }
    if (next.aceDeuce) { if (total === 3) { payRef.pay += next.aceDeuce * 16; notes.push('Ace-Deuce 15:1'); } next.aceDeuce = 0; }
    if (next.yo) { if (total === 11) { payRef.pay += next.yo * 16; notes.push('Yo 15:1'); } next.yo = 0; }
    if (next.boxcars) { if (total === 12) { payRef.pay += next.boxcars * 31; notes.push('Boxcars 30:1'); } next.boxcars = 0; }
    var rolledHop = hopKey(a, b);
    HOP_KEYS.forEach(function (key) {
      var amt = next.hops[key] | 0;
      if (!amt) return;
      if (key === rolledHop) {
        payRef.pay += hopPay(key, amt);
        notes.push('Hop ' + key);
      }
      next.hops[key] = 0;
    });

    if (next.big6) {
      if (total === 6) { payRef.pay += next.big6 * 2; notes.push('Big 6'); next.big6 = 0; }
      else if (total === 7) next.big6 = 0;
    }
    if (next.big8) {
      if (total === 8) { payRef.pay += next.big8 * 2; notes.push('Big 8'); next.big8 = 0; }
      else if (total === 7) next.big8 = 0;
    }

    var small = resolveAts(next.atsSmall, SMALL, total, notes, 'All Small', 30);
    if (small.paid) payRef.pay += small.paid;
    next.atsSmall = { bet: small.bet, hits: small.hits };
    var tall = resolveAts(next.atsTall, TALL, total, notes, 'All Tall', 30);
    if (tall.paid) payRef.pay += tall.paid;
    next.atsTall = { bet: tall.bet, hits: tall.hits };
    var all = resolveAts(next.atsAll, SMALL.concat(TALL), total, notes, crapless ? 'Roll Em All' : 'Make Em All', crapless ? 155 : 150);
    if (all.paid) payRef.pay += all.paid;
    next.atsAll = { bet: all.bet, hits: all.hits };

    return { payout: payRef.pay, keep: next, comeOut: comeOut, point: next.point, total: total, notes: notes };
  }

  function dicePairs(total) {
    var pairs = [];
    for (var a = 1; a <= 6; a++) {
      var b = total - a;
      if (b >= 1 && b <= 6 && a <= b) pairs.push([a, b]);
    }
    return pairs;
  }
  function previewNet(slip, dice, crapless) {
    var before = slipTotal(slip, crapless);
    var result = resolveFullCraps(slip, dice, crapless);
    var after = slipTotal(result.keep, crapless);
    return result.payout - (before - after);
  }
  function crapsWinPreview(slip, crapless) {
    var out = {};
    for (var total = 2; total <= 12; total++) {
      var pairs = dicePairs(total);
      var easy = null;
      pairs.forEach(function (p) { if (!easy && p[0] !== p[1]) easy = p; });
      out[total] = previewNet(slip, easy || pairs[0], !!crapless);
    }
    return out;
  }
  function crapsAcrossNumbers(point) {
    return PLACE_ALL.filter(function (n) { return n !== (point | 0); });
  }

  function slipTotal(slip, crapless) {
    slip = slip || emptyCrapsSlip(crapless);
    var n = (slip.pass || 0) + (slip.dont || 0) + (slip.passOdds || 0) + (slip.dontOdds || 0)
      + (slip.field || 0) + (slip.any7 || 0) + (slip.anyCraps || 0) + (slip.ce || 0) + (slip.horn || 0)
      + (slip.whirl || 0) + (slip.aces || 0) + (slip.aceDeuce || 0) + (slip.yo || 0) + (slip.boxcars || 0)
      + (slip.big6 || 0) + (slip.big8 || 0)
      + ((slip.atsSmall && slip.atsSmall.bet) || 0) + ((slip.atsTall && slip.atsTall.bet) || 0) + ((slip.atsAll && slip.atsAll.bet) || 0);
    (slip.come || []).forEach(function (c) { n += (c.amount || 0) + (c.odds || 0); });
    (slip.dontCome || []).forEach(function (c) { n += (c.amount || 0) + (c.odds || 0); });
    PLACE_ALL.forEach(function (p) {
      n += (slip.place && slip.place[p]) || 0;
      n += (slip.buy && slip.buy[p]) || 0;
    });
    if (!crapless) PLACE_ALL.forEach(function (p) { n += (slip.lay && slip.lay[p]) || 0; });
    HOP_KEYS.forEach(function (k) { n += (slip.hops && slip.hops[k]) || 0; });
    HARD.forEach(function (p) { n += (slip.hard && slip.hard[p]) || 0; });
    return n;
  }

  function isRedSuit(c) { return c.s === 1 || c.s === 2; }
  function perfectPairsPay(cards) {
    if (!cards || cards.length < 2 || cards[0].r !== cards[1].r) return 0;
    if (cards[0].s === cards[1].s) return 25;
    if (isRedSuit(cards[0]) === isRedSuit(cards[1])) return 12;
    return 6;
  }
  function twentyOnePlusThree(player, dealerUp) {
    var cards = [player[0], player[1], dealerUp];
    var ranks = cards.map(function (c) { return c.r === 1 ? 14 : c.r; }).sort(function (a, b) { return a - b; });
    var flush = cards[0].s === cards[1].s && cards[1].s === cards[2].s;
    var trips = cards[0].r === cards[1].r && cards[1].r === cards[2].r;
    var straight = (ranks[2] - ranks[0] === 2 && ranks[1] - ranks[0] === 1)
      || (ranks[0] === 2 && ranks[1] === 3 && ranks[2] === 14)
      || (ranks[0] === 12 && ranks[1] === 13 && ranks[2] === 14);
    if (trips && flush) return 100;
    if (straight && flush) return 40;
    if (trips) return 30;
    if (straight) return 10;
    if (flush) return 5;
    return 0;
  }
  function potOfGoldPay(lammers) {
    var n = lammers | 0;
    if (n >= 7) return 1000;
    if (n === 6) return 300;
    if (n === 5) return 100;
    if (n === 4) return 60;
    if (n === 3) return 30;
    if (n === 2) return 12;
    if (n === 1) return 3;
    return 0;
  }
  function dragonBonusPay(deal, side) {
    var win = side === 'player' ? deal.outcome === 'player' : deal.outcome === 'banker';
    var mine = side === 'player' ? deal.playerTotal : deal.bankerTotal;
    var theirs = side === 'player' ? deal.bankerTotal : deal.playerTotal;
    var natural = deal.player.length === 2 && deal.banker.length === 2 && (deal.playerTotal >= 8 || deal.bankerTotal >= 8);
    if (deal.outcome === 'tie' && natural) return -1;
    if (!win) return 0;
    if (natural) return 1;
    var margin = mine - theirs;
    if (margin >= 9) return 30;
    if (margin === 8) return 10;
    if (margin === 7) return 6;
    if (margin === 6) return 4;
    if (margin === 5) return 2;
    if (margin === 4) return 1;
    return 0;
  }
  function sixCardBonusPay(player, dealer) {
    var cards = player.concat(dealer);
    var best = 'none';
    var rank = { royal: 9, straightFlush: 8, four: 7, full: 6, flush: 5, straight: 4, three: 3 };
    for (var skip = 0; skip < 6; skip++) {
      var five = cards.filter(function (_, i) { return i !== skip; });
      var name = M.evaluateJoB(five);
      if ((rank[name] || 0) > (rank[best] || 0)) best = name;
    }
    if (best === 'royal') return 1000;
    if (best === 'straightFlush') return 200;
    if (best === 'four') return 50;
    if (best === 'full') return 25;
    if (best === 'flush') return 15;
    if (best === 'straight') return 10;
    if (best === 'three') return 5;
    return 0;
  }

  var oldSettleBaccarat = M.settleBaccarat;
  function settleBaccarat(deal, bets, variant) {
    var base = oldSettleBaccarat(deal, bets, variant);
    bets = bets || {};
    var pd = bets.playerDragon | 0;
    var bd = bets.bankerDragon | 0;
    if (pd) {
      var p = dragonBonusPay(deal, 'player');
      if (p === -1) { base.payout += pd; base.lines.push('Player Dragon push'); }
      else if (p) { base.payout += pd + pd * p; base.lines.push('Player Dragon ' + p + ':1'); }
    }
    if (bd) {
      var b = dragonBonusPay(deal, 'banker');
      if (b === -1) { base.payout += bd; base.lines.push('Banker Dragon push'); }
      else if (b) { base.payout += bd + bd * b; base.lines.push('Banker Dragon ' + b + ':1'); }
    }
    base.wagered += pd + bd;
    return base;
  }

  var oldSettleThree = M.settleThreeCard;
  function settleThreeCard(player, dealer, bets, played) {
    var base = oldSettleThree(player, dealer, bets, played);
    var six = (bets && bets.sixCard) | 0;
    if (six) {
      var pay = sixCardBonusPay(player, dealer);
      if (pay) { base.payout += six + six * pay; base.lines.push('6-Card Bonus ' + pay + ':1'); }
    }
    return base;
  }

  var origBigSixPay = M.bigSixPay;

  return {
    PLACE_STD: PLACE_STD,
    PLACE_ALL: PLACE_ALL,
    emptyCrapsSlip: emptyCrapsSlip,
    buyPay: buyPay,
    layPay: layPay,
    hopKey: hopKey,
    hopPay: hopPay,
    HOP_KEYS: HOP_KEYS,
    crapsWinPreview: crapsWinPreview,
    crapsAcrossNumbers: crapsAcrossNumbers,
    hornPay: hornPay,
    whirlPay: whirlPay,
    cePay: cePay,
    slipTotal: slipTotal,
    resolveCraps: function (slip, dice) { return resolveFullCraps(slip, dice, false); },
    resolveCrapless: function (slip, dice) { return resolveFullCraps(slip, dice, true); },
    perfectPairsPay: perfectPairsPay,
    twentyOnePlusThree: twentyOnePlusThree,
    potOfGoldPay: potOfGoldPay,
    dragonBonusPay: dragonBonusPay,
    sixCardBonusPay: sixCardBonusPay,
    settleBaccarat: settleBaccarat,
    settleThreeCard: settleThreeCard,
    bigSixPay: function (spot, index, amount) {
      if (spot === 'star') spot = 'logo';
      return origBigSixPay(spot, index, amount);
    }
  };
});
