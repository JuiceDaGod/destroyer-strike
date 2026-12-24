/* Pit poker: 5-card ranking plus Ultimate Texas Hold'em, Mississippi Stud,
   Let It Ride, and Caribbean Stud settlement. */
(function (root, factory) {
  var api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root) root.PokerTablesMath = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  var HAND_NAMES = ['high', 'pair', 'twoPair', 'three', 'straight', 'flush', 'full', 'four', 'straightFlush', 'royal'];
  var LABELS = {
    high: 'High Card', pair: 'One Pair', twoPair: 'Two Pair', three: 'Three of a Kind',
    straight: 'Straight', flush: 'Flush', full: 'Full House', four: 'Four of a Kind',
    straightFlush: 'Straight Flush', royal: 'Royal Flush'
  };

  function rankVal(r) { return r === 1 ? 14 : r; }

  function evalFive(cards) {
    var ranks = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0];
    var suits = [0, 0, 0, 0];
    cards.forEach(function (c) { ranks[c.r]++; suits[c.s]++; });
    var flush = suits[0] === 5 || suits[1] === 5 || suits[2] === 5 || suits[3] === 5;
    var uniq = [];
    for (var r = 1; r <= 13; r++) if (ranks[r]) uniq.push(r);
    uniq.sort(function (a, b) { return rankVal(a) - rankVal(b); });
    var straight = false, straightHigh = 0;
    if (uniq.length === 5) {
      if (uniq[0] === 1 && uniq[1] === 10 && uniq[2] === 11 && uniq[3] === 12 && uniq[4] === 13) {
        straight = true; straightHigh = 14;
      } else if (uniq[0] === 1 && uniq[1] === 2 && uniq[2] === 3 && uniq[3] === 4 && uniq[4] === 5) {
        straight = true; straightHigh = 5;
      } else if (rankVal(uniq[4]) - rankVal(uniq[0]) === 4) {
        straight = true; straightHigh = rankVal(uniq[4]);
      }
    }
    var groups = [];
    for (var k = 1; k <= 13; k++) if (ranks[k]) groups.push({ r: k, n: ranks[k], v: rankVal(k) });
    groups.sort(function (a, b) { return b.n - a.n || b.v - a.v; });
    var name = 'high';
    var kickers = groups.map(function (g) { return g.v; });
    if (flush && straight && straightHigh === 14) { name = 'royal'; kickers = [14]; }
    else if (flush && straight) { name = 'straightFlush'; kickers = [straightHigh]; }
    else if (groups[0].n === 4) { name = 'four'; kickers = [groups[0].v, groups[1].v]; }
    else if (groups[0].n === 3 && groups[1] && groups[1].n === 2) { name = 'full'; kickers = [groups[0].v, groups[1].v]; }
    else if (flush) { name = 'flush'; kickers = cards.map(function (c) { return rankVal(c.r); }).sort(function (a, b) { return b - a; }); }
    else if (straight) { name = 'straight'; kickers = [straightHigh]; }
    else if (groups[0].n === 3) { name = 'three'; }
    else if (groups[0].n === 2 && groups[1] && groups[1].n === 2) { name = 'twoPair'; }
    else if (groups[0].n === 2) { name = 'pair'; }
    return {
      name: name,
      rank: HAND_NAMES.indexOf(name),
      kickers: kickers,
      pairRank: groups[0].n >= 2 ? groups[0].v : 0,
      label: LABELS[name]
    };
  }

  function compareFive(a, b) {
    var ea = a.rank != null ? a : evalFive(a);
    var eb = b.rank != null ? b : evalFive(b);
    if (ea.rank !== eb.rank) return ea.rank - eb.rank;
    var n = Math.max(ea.kickers.length, eb.kickers.length);
    for (var i = 0; i < n; i++) {
      var d = (ea.kickers[i] || 0) - (eb.kickers[i] || 0);
      if (d) return d;
    }
    return 0;
  }

  function bestFive(cards) {
    if (cards.length === 5) return evalFive(cards);
    var best = null;
    var idx = [];
    function rec(start) {
      if (idx.length === 5) {
        var hand = evalFive(idx.map(function (i) { return cards[i]; }));
        if (!best || compareFive(hand, best) > 0) best = hand;
        return;
      }
      for (var i = start; i < cards.length; i++) {
        idx.push(i);
        rec(i + 1);
        idx.pop();
      }
    }
    rec(0);
    return best;
  }

  function evalThree(cards) {
    var a = cards[0], b = cards[1], c = cards[2];
    var flush = a.s === b.s && b.s === c.s;
    var vals = [rankVal(a.r), rankVal(b.r), rankVal(c.r)].sort(function (x, y) { return x - y; });
    var trips = a.r === b.r && b.r === c.r;
    var pair = a.r === b.r || b.r === c.r || a.r === c.r;
    var straight = (vals[2] - vals[0] === 2 && vals[1] - vals[0] === 1)
      || (vals[0] === 2 && vals[1] === 3 && vals[2] === 14)
      || (vals[0] === 12 && vals[1] === 13 && vals[2] === 14);
    var miniRoyal = flush && ((a.r === 1 || a.r >= 12) && (b.r === 1 || b.r >= 12) && (c.r === 1 || c.r >= 12))
      && a.r !== b.r && b.r !== c.r && a.r !== c.r;
    var name = 'high';
    if (miniRoyal) name = 'miniRoyal';
    else if (flush && straight) name = 'straightFlush';
    else if (trips) name = 'three';
    else if (straight) name = 'straight';
    else if (flush) name = 'flush';
    else if (pair) name = 'pair';
    return { name: name, miniRoyal: miniRoyal };
  }

  var THREE_BONUS_LIR = { miniRoyal: 50, straightFlush: 40, three: 30, straight: 6, flush: 4, pair: 1 };
  var THREE_BONUS_MS = { miniRoyal: 50, straightFlush: 40, three: 30, straight: 6, flush: 3, pair: 1 };
  function threeCardBonusPay(cards, table) {
    var e = evalThree(cards);
    table = table || THREE_BONUS_LIR;
    if (e.miniRoyal && table.miniRoyal) return table.miniRoyal;
    return table[e.name] || 0;
  }

  /* Ultimate Texas Hold'em */
  var UTH_BLIND = { straight: 1, flush: 1.5, full: 3, four: 10, straightFlush: 50, royal: 500 };
  var UTH_TRIPS = { royal: 50, straightFlush: 40, four: 30, full: 9, flush: 7, straight: 4, three: 3 };
  function uthBlindPay(name) { return UTH_BLIND[name] || 0; }
  function uthTripsPay(name) { return UTH_TRIPS[name] || 0; }
  function dealerPairOrBetter(hand) { return hand.rank >= 1; }

  function settleUTH(player, dealer, community, bets, playMult) {
    bets = bets || {};
    var ante = bets.ante | 0, blind = bets.blind | 0, trips = bets.trips | 0;
    var play = (bets.play | 0) || (playMult ? ante * playMult : 0);
    var pHand = bestFive(player.concat(community));
    var dHand = bestFive(dealer.concat(community));
    var cmp = compareFive(pHand, dHand);
    var folded = !!bets.folded;
    var payout = 0;
    var lines = [];
    if (trips) {
      var tPay = uthTripsPay(pHand.name);
      if (tPay) { payout += trips + trips * tPay; lines.push('Trips ' + tPay + ':1'); }
    }
    if (folded) {
      lines.push('Folded');
      return { payout: payout, player: pHand, dealer: dHand, lines: lines, cmp: cmp };
    }
    if (cmp > 0) {
      if (dealerPairOrBetter(dHand)) { payout += ante * 2; lines.push('Ante wins'); }
      else { payout += ante; lines.push('Dealer no pair · Ante push'); }
      var bOdds = uthBlindPay(pHand.name);
      if (bOdds) { payout += blind + Math.round(blind * bOdds); lines.push('Blind ' + (bOdds === 1.5 ? '3:2' : bOdds + ':1')); }
      else { payout += blind; lines.push('Blind push'); }
      payout += play * 2;
      lines.push('Play wins');
    } else if (cmp === 0) {
      payout += ante + blind + play;
      lines.push('Push');
    } else {
      lines.push('Dealer wins');
    }
    return { payout: payout, player: pHand, dealer: dHand, lines: lines, cmp: cmp, play: play };
  }

  /* Mississippi Stud */
  var MS_PAY = {
    royal: 500, straightFlush: 100, four: 40, full: 10, flush: 6, straight: 4, three: 3, twoPair: 2
  };
  function msPayOdds(hand) {
    if (MS_PAY[hand.name] != null) return MS_PAY[hand.name];
    if (hand.name === 'pair') {
      if (hand.pairRank >= 11) return 1;
      if (hand.pairRank >= 6) return 0;
      return -1;
    }
    return -1;
  }
  function settleMississippi(player, community, bets) {
    bets = bets || {};
    var ante = bets.ante | 0;
    var third = bets.third | 0, fourth = bets.fourth | 0, fifth = bets.fifth | 0;
    var bonus = bets.bonus | 0;
    var folded = !!bets.folded;
    var payout = 0;
    var lines = [];
    if (bonus) {
      var bp = threeCardBonusPay(community, THREE_BONUS_MS);
      if (bp) { payout += bonus + bonus * bp; lines.push('3-Card Bonus ' + bp + ':1'); }
    }
    if (folded) {
      lines.push('Folded');
      return { payout: payout, lines: lines };
    }
    var hand = evalFive(player.concat(community));
    var odds = msPayOdds(hand);
    var stake = ante + third + fourth + fifth;
    if (odds > 0) { payout += stake + stake * odds; lines.push(hand.label + ' ' + odds + ':1'); }
    else if (odds === 0) { payout += stake; lines.push(hand.label + ' push'); }
    else lines.push(hand.label + ' loses');
    return { payout: payout, hand: hand, lines: lines, odds: odds };
  }

  /* Let It Ride */
  var LIR_PAY = { royal: 1000, straightFlush: 200, four: 50, full: 11, flush: 8, straight: 5, three: 3, twoPair: 2 };
  function lirPayOdds(hand) {
    if (LIR_PAY[hand.name] != null) return LIR_PAY[hand.name];
    if (hand.name === 'pair' && hand.pairRank >= 10) return 1;
    return 0;
  }
  function settleLetItRide(player, community, bets) {
    bets = bets || {};
    var spots = [bets.one | 0, bets.two | 0, bets.three | 0];
    var bonus = bets.bonus | 0;
    var payout = 0;
    var lines = [];
    if (bonus) {
      var bp = threeCardBonusPay(player, THREE_BONUS_LIR);
      if (bp) { payout += bonus + bonus * bp; lines.push('3-Card Bonus ' + bp + ':1'); }
    }
    var hand = evalFive(player.concat(community));
    var odds = lirPayOdds(hand);
    spots.forEach(function (amt, i) {
      if (!amt) return;
      if (odds) { payout += amt + amt * odds; }
    });
    if (odds) lines.push(hand.label + ' ' + odds + ':1');
    else lines.push(hand.label + ' loses');
    return { payout: payout, hand: hand, lines: lines, odds: odds };
  }

  /* Caribbean Stud */
  var CS_CALL = { pair: 1, twoPair: 2, three: 3, straight: 4, flush: 5, full: 7, four: 20, straightFlush: 50, royal: 100 };
  function caribbeanQualifies(cards) {
    var hand = evalFive(cards);
    if (hand.rank >= 1) return true;
    var hasA = cards.some(function (c) { return c.r === 1; });
    var hasK = cards.some(function (c) { return c.r === 13; });
    return hasA && hasK;
  }
  function settleCaribbean(player, dealer, bets, jackpot) {
    bets = bets || {};
    var ante = bets.ante | 0, call = bets.call | 0, prog = bets.prog | 0;
    var folded = !!bets.folded;
    var pHand = evalFive(player);
    var dHand = evalFive(dealer);
    var payout = 0;
    var lines = [];
    var jp = jackpot || 1000000;
    if (prog) {
      if (pHand.name === 'royal') { payout += jp; lines.push('Progressive royal'); }
      else if (pHand.name === 'straightFlush') { payout += Math.round(jp * 0.1); lines.push('Progressive SF 10%'); }
      else if (pHand.name === 'four') { payout += 50000; lines.push('Progressive four $500'); }
      else if (pHand.name === 'full') { payout += 10000; lines.push('Progressive full house $100'); }
      else if (pHand.name === 'flush') { payout += 5000; lines.push('Progressive flush $50'); }
    }
    if (folded) {
      lines.push('Folded');
      return { payout: payout, player: pHand, dealer: dHand, lines: lines };
    }
    if (!caribbeanQualifies(dealer)) {
      payout += ante * 2 + call;
      lines.push('Dealer does not qualify · Ante 1:1 · Call push');
      return { payout: payout, player: pHand, dealer: dHand, lines: lines, qualify: false };
    }
    var cmp = compareFive(pHand, dHand);
    if (cmp > 0) {
      payout += ante * 2;
      var odds = CS_CALL[pHand.name] || 1;
      payout += call + call * odds;
      lines.push('Call ' + odds + ':1');
    } else if (cmp === 0) {
      payout += ante + call;
      lines.push('Push');
    } else lines.push('Dealer wins');
    return { payout: payout, player: pHand, dealer: dHand, lines: lines, qualify: true, cmp: cmp };
  }

  return {
    HAND_NAMES: HAND_NAMES, LABELS: LABELS,
    evalFive: evalFive, compareFive: compareFive, bestFive: bestFive, evalThree: evalThree,
    threeCardBonusPay: threeCardBonusPay, THREE_BONUS_LIR: THREE_BONUS_LIR, THREE_BONUS_MS: THREE_BONUS_MS,
    UTH_BLIND: UTH_BLIND, UTH_TRIPS: UTH_TRIPS, uthBlindPay: uthBlindPay, uthTripsPay: uthTripsPay,
    dealerPairOrBetter: dealerPairOrBetter, settleUTH: settleUTH,
    MS_PAY: MS_PAY, msPayOdds: msPayOdds, settleMississippi: settleMississippi,
    LIR_PAY: LIR_PAY, lirPayOdds: lirPayOdds, settleLetItRide: settleLetItRide,
    CS_CALL: CS_CALL, caribbeanQualifies: caribbeanQualifies, settleCaribbean: settleCaribbean
  };
});
