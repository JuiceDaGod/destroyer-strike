/* Shared casino rules for the Vegas Experience floor.
   Browser: window.CasinoMath. Node: module.exports. */
(function (root, factory) {
  var api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root) root.CasinoMath = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  var SUITS = ['♠', '♥', '♦', '♣'];
  var RANKS = ['', 'A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];
  var HAND_PAY = 200000;

  function card(r, s) { return { r: r, s: s }; }
  function rankLabel(c) { return RANKS[c.r] || String(c.r); }
  function suitLabel(c) { return SUITS[c.s] || ''; }
  function isRed(c) { return c.s === 1 || c.s === 2; }
  function pip(c) { return c.r === 1 ? 11 : Math.min(10, c.r); }
  function tenValue(c) { return c.r >= 10; }
  function sameRank(a, b) { return a.r === b.r; }

  function makeShoe(decks, rng) {
    rng = rng || Math.random;
    var shoe = [];
    for (var d = 0; d < decks; d++) {
      for (var s = 0; s < 4; s++) {
        for (var r = 1; r <= 13; r++) shoe.push(card(r, s));
      }
    }
    for (var i = shoe.length - 1; i > 0; i--) {
      var j = (rng() * (i + 1)) | 0;
      var t = shoe[i]; shoe[i] = shoe[j]; shoe[j] = t;
    }
    return shoe;
  }
  function draw(shoe) { return shoe.pop(); }

  function bjValue(cards) {
    var total = 0, aces = 0;
    for (var i = 0; i < cards.length; i++) {
      if (cards[i].r === 1) { aces++; total += 11; }
      else total += Math.min(10, cards[i].r);
    }
    while (total > 21 && aces) { total -= 10; aces--; }
    return { total: total, soft: aces > 0 && total <= 21, bust: total > 21 };
  }
  function isBlackjack(cards) {
    return cards.length === 2 && bjValue(cards).total === 21;
  }
  function isPair(cards) {
    return cards.length === 2 && cards[0].r === cards[1].r;
  }
  function hardTotal(cards) {
    var v = bjValue(cards);
    return v.soft ? v.total - 10 : v.total;
  }

  function dealerShouldHit(cards, hitSoft17) {
    var v = bjValue(cards);
    if (v.total < 17) return true;
    if (v.total > 17) return false;
    return !!(hitSoft17 && v.soft);
  }
  function playDealer(shoe, cards, hitSoft17) {
    var hand = cards.slice();
    while (dealerShouldHit(hand, hitSoft17)) hand.push(draw(shoe));
    return hand;
  }

  function canFreeDouble(cards) {
    if (cards.length !== 2) return false;
    var v = bjValue(cards);
    return !v.soft && (v.total === 9 || v.total === 10 || v.total === 11);
  }
  function canFreeSplit(cards) {
    return isPair(cards) && !tenValue(cards[0]);
  }

  /* Settle one blackjack hand. payout is chips returned to the player (stake + win). */
  function settleBjHand(player, dealer, opts) {
    opts = opts || {};
    var bet = opts.bet | 0;
    var doubled = !!opts.doubled;
    var freeDouble = !!opts.freeDouble;
    var freeSplit = !!opts.freeSplit;
    var fromSplit = !!opts.fromSplit;
    var stake = freeSplit ? 0 : (doubled && !freeDouble ? bet * 2 : bet);
    var pv = bjValue(player);
    var dv = bjValue(dealer);
    var pBj = !fromSplit && isBlackjack(player);
    var dBj = isBlackjack(dealer);
    var push22 = !!opts.push22 && dv.total === 22;

    if (pv.bust) return { result: 'lose', payout: 0, stake: stake, note: 'Bust' };
    if (pBj && dBj) return { result: 'push', payout: bet, stake: bet, note: 'Blackjack push' };
    if (pBj) return { result: 'blackjack', payout: bet + Math.floor(bet * 3 / 2), stake: bet, note: 'Blackjack 3:2' };
    if (dBj) return { result: 'lose', payout: 0, stake: stake, note: 'Dealer blackjack' };
    if (push22) return { result: 'push', payout: stake, stake: stake, note: 'Push 22' };
    if (dv.bust) {
      var winUnits = (doubled || freeDouble) ? 2 : 1;
      var winPay = freeSplit ? bet * winUnits : stake + bet * winUnits;
      return { result: 'win', payout: winPay, stake: stake, note: 'Dealer bust' };
    }
    if (pv.total > dv.total) {
      var u = (doubled || freeDouble) ? 2 : 1;
      var p = freeSplit ? bet * u : stake + bet * u;
      return { result: 'win', payout: p, stake: stake, note: 'Win' };
    }
    if (pv.total < dv.total) return { result: 'lose', payout: 0, stake: stake, note: 'Dealer wins' };
    return { result: 'push', payout: stake, stake: stake, note: 'Push' };
  }

  function baccaratValue(cards) {
    var t = 0;
    for (var i = 0; i < cards.length; i++) {
      var r = cards[i].r;
      t += r >= 10 ? 0 : r;
    }
    return t % 10;
  }
  function bankerDraws(bankerTotal, playerDrew, playerThird) {
    if (!playerDrew) return bankerTotal <= 5;
    if (bankerTotal <= 2) return true;
    if (bankerTotal === 3) return playerThird !== 8;
    if (bankerTotal === 4) return playerThird >= 2 && playerThird <= 7;
    if (bankerTotal === 5) return playerThird >= 4 && playerThird <= 7;
    if (bankerTotal === 6) return playerThird === 6 || playerThird === 7;
    return false;
  }
  function dealBaccarat(shoe) {
    var player = [draw(shoe)];
    var banker = [draw(shoe)];
    player.push(draw(shoe));
    banker.push(draw(shoe));
    var p = baccaratValue(player);
    var b = baccaratValue(banker);
    var natural = p >= 8 || b >= 8;
    var playerDrew = false;
    var playerThird = null;
    if (!natural) {
      if (p <= 5) {
        player.push(draw(shoe));
        playerDrew = true;
        playerThird = player[2].r >= 10 ? 0 : player[2].r;
        p = baccaratValue(player);
      }
      b = baccaratValue(banker);
      if (bankerDraws(b, playerDrew, playerThird)) {
        banker.push(draw(shoe));
        b = baccaratValue(banker);
      }
    }
    var outcome = p > b ? 'player' : b > p ? 'banker' : 'tie';
    return {
      player: player, banker: banker,
      playerTotal: baccaratValue(player), bankerTotal: baccaratValue(banker),
      outcome: outcome, natural: natural,
      playerPair: player[0].r === player[1].r,
      bankerPair: banker[0].r === banker[1].r
    };
  }
  function settleBaccarat(deal, bets, variant) {
    bets = bets || {};
    variant = variant || 'commission';
    var pay = 0;
    var lines = [];
    var playerBet = bets.player | 0;
    var bankerBet = bets.banker | 0;
    var tieBet = bets.tie | 0;
    var pp = bets.playerPair | 0;
    var bp = bets.bankerPair | 0;
    var super6 = bets.super6 | 0;

    if (deal.outcome === 'tie') {
      pay += playerBet + bankerBet;
      if (playerBet) lines.push('Player push');
      if (bankerBet) lines.push('Banker push');
      if (tieBet) { pay += tieBet + tieBet * 8; lines.push('Tie 8:1'); }
    } else if (deal.outcome === 'player') {
      if (playerBet) { pay += playerBet * 2; lines.push('Player 1:1'); }
      if (tieBet) lines.push('Tie lost');
    } else {
      if (bankerBet) {
        if (variant === 'super6' && deal.bankerTotal === 6) {
          pay += bankerBet + Math.floor(bankerBet / 2);
          lines.push('Banker 6 pays 1:2');
        } else if (variant === 'super6') {
          pay += bankerBet * 2;
          lines.push('Banker 1:1');
        } else {
          pay += bankerBet + Math.floor(bankerBet * 95 / 100);
          lines.push('Banker 0.95:1');
        }
      }
      if (tieBet) lines.push('Tie lost');
    }
    if (pp) {
      if (deal.playerPair) { pay += pp + pp * 11; lines.push('Player pair 11:1'); }
    }
    if (bp) {
      if (deal.bankerPair) { pay += bp + bp * 11; lines.push('Banker pair 11:1'); }
    }
    if (super6) {
      if (deal.outcome === 'banker' && deal.bankerTotal === 6) {
        pay += super6 + super6 * 12;
        lines.push('Super 6 12:1');
      }
    }
    var wagered = playerBet + bankerBet + tieBet + pp + bp + super6;
    return { payout: pay, wagered: wagered, lines: lines };
  }

  var REDS = { 1:1,3:1,5:1,7:1,9:1,12:1,14:1,16:1,18:1,19:1,21:1,23:1,25:1,27:1,30:1,32:1,34:1,36:1 };
  function rouletteColor(n) {
    if (n === 0 || n === '00' || n === 37) return 'green';
    return REDS[n] ? 'red' : 'black';
  }
  function roulettePocket(european, rng) {
    rng = rng || Math.random;
    if (european) return (rng() * 37) | 0;
    var n = (rng() * 38) | 0;
    return n === 37 ? '00' : n;
  }
  function pocketNum(p) { return p === '00' ? 37 : p | 0; }
  function roulettePays(bet, pocket) {
    var n = pocketNum(pocket);
    var zero = n === 0 || n === 37;
    var type = bet.type;
    var amt = bet.amount | 0;
    if (type === 'straight') return bet.n === pocket || pocketNum(bet.n) === n ? amt * 36 : 0;
    if (type === 'split') return bet.nums.indexOf(pocket) !== -1 || bet.nums.map(pocketNum).indexOf(n) !== -1 ? amt * 18 : 0;
    if (type === 'street') return !zero && bet.nums.indexOf(n) !== -1 ? amt * 12 : 0;
    if (type === 'trio') return bet.nums.indexOf(pocket) !== -1 || bet.nums.map(pocketNum).indexOf(n) !== -1 ? amt * 12 : 0;
    if (type === 'corner') return bet.nums.indexOf(pocket) !== -1 || bet.nums.map(pocketNum).indexOf(n) !== -1 ? amt * 9 : 0;
    if (type === 'basket' || type === 'five' || type === 'topline') return bet.nums.indexOf(pocket) !== -1 || bet.nums.map(pocketNum).indexOf(n) !== -1 ? amt * 7 : 0;
    if (type === 'six') return !zero && bet.nums.indexOf(n) !== -1 ? amt * 6 : 0;
    if (zero) return 0;
    if (type === 'red') return rouletteColor(n) === 'red' ? amt * 2 : 0;
    if (type === 'black') return rouletteColor(n) === 'black' ? amt * 2 : 0;
    if (type === 'even') return n % 2 === 0 ? amt * 2 : 0;
    if (type === 'odd') return n % 2 === 1 ? amt * 2 : 0;
    if (type === 'low') return n >= 1 && n <= 18 ? amt * 2 : 0;
    if (type === 'high') return n >= 19 && n <= 36 ? amt * 2 : 0;
    if (type === 'dozen') {
      var d = n <= 12 ? 1 : n <= 24 ? 2 : 3;
      return d === bet.n ? amt * 3 : 0;
    }
    if (type === 'column') {
      var col = n % 3 === 1 ? 1 : n % 3 === 2 ? 2 : 3;
      return col === bet.n ? amt * 3 : 0;
    }
    return 0;
  }
  function settleRoulette(bets, pocket) {
    var pay = 0, wagered = 0;
    (bets || []).forEach(function (b) {
      wagered += b.amount | 0;
      pay += roulettePays(b, pocket);
    });
    return { payout: pay, wagered: wagered };
  }

  function rollDice(rng) {
    rng = rng || Math.random;
    return [1 + ((rng() * 6) | 0), 1 + ((rng() * 6) | 0)];
  }
  function crapsPoint(total) {
    return total === 4 || total === 5 || total === 6 || total === 8 || total === 9 || total === 10;
  }
  function placePay(num, amount) {
    if (num === 4 || num === 10) return amount + Math.floor(amount * 9 / 5);
    if (num === 5 || num === 9) return amount + Math.floor(amount * 7 / 5);
    if (num === 6 || num === 8) return amount + Math.floor(amount * 7 / 6);
    if (num === 2 || num === 12) return amount + Math.floor(amount * 11 / 2);
    if (num === 3 || num === 11) return amount + Math.floor(amount * 11 / 4);
    return 0;
  }
  function oddsPay(point, amount, dont) {
    if (dont) {
      if (point === 4 || point === 10) return amount + Math.floor(amount / 2);
      if (point === 5 || point === 9) return amount + Math.floor(amount * 2 / 3);
      if (point === 6 || point === 8) return amount + Math.floor(amount * 5 / 6);
    } else {
      if (point === 4 || point === 10) return amount * 3;
      if (point === 5 || point === 9) return amount + Math.floor(amount * 3 / 2);
      if (point === 6 || point === 8) return amount + Math.floor(amount * 6 / 5);
    }
    return 0;
  }
  /* Resolve one craps roll against a bet slip. Returns { payout, keep, comeOut, point, notes }.
     keep is the remaining live bets after the roll. payout is chips returned this roll. */
  function resolveCraps(slip, dice) {
    slip = slip || {};
    var a = dice[0], b = dice[1], total = a + b;
    var point = slip.point || 0;
    var comeOut = !point;
    var pay = 0;
    var notes = [];
    var next = {
      pass: slip.pass | 0, dont: slip.dont | 0,
      passOdds: slip.passOdds | 0, dontOdds: slip.dontOdds | 0,
      place: Object.assign({ 4: 0, 5: 0, 6: 0, 8: 0, 9: 0, 10: 0 }, slip.place || {}),
      field: slip.field | 0,
      hard: Object.assign({ 4: 0, 6: 0, 8: 0, 10: 0 }, slip.hard || {}),
      any7: slip.any7 | 0, anyCraps: slip.anyCraps | 0,
      point: point
    };

    if (comeOut) {
      if (total === 7 || total === 11) {
        if (next.pass) { pay += next.pass * 2; notes.push('Pass wins'); next.pass = 0; }
        if (next.dont) { notes.push('Don\'t Pass loses'); next.dont = 0; }
      } else if (total === 2 || total === 3) {
        if (next.pass) { notes.push('Pass loses'); next.pass = 0; }
        if (next.dont) { pay += next.dont * 2; notes.push('Don\'t Pass wins'); next.dont = 0; }
      } else if (total === 12) {
        if (next.pass) { notes.push('Pass loses'); next.pass = 0; }
        if (next.dont) { pay += next.dont; notes.push('Don\'t Pass push on 12'); next.dont = 0; }
      } else if (crapsPoint(total)) {
        next.point = total;
        notes.push('Point ' + total);
      }
    } else {
      if (total === point) {
        if (next.pass) { pay += next.pass * 2; notes.push('Pass wins'); next.pass = 0; }
        if (next.passOdds) { pay += oddsPay(point, next.passOdds, false); notes.push('Pass odds'); next.passOdds = 0; }
        if (next.dont) { notes.push('Don\'t Pass loses'); next.dont = 0; }
        if (next.dontOdds) { notes.push('Don\'t odds lose'); next.dontOdds = 0; }
        next.point = 0;
      } else if (total === 7) {
        if (next.pass) { notes.push('Seven out'); next.pass = 0; }
        if (next.passOdds) { next.passOdds = 0; }
        if (next.dont) { pay += next.dont * 2; notes.push('Don\'t Pass wins'); next.dont = 0; }
        if (next.dontOdds) { pay += oddsPay(point, next.dontOdds, true); notes.push('Don\'t odds'); next.dontOdds = 0; }
        [4, 5, 6, 8, 9, 10].forEach(function (n) { next.place[n] = 0; });
        next.point = 0;
      }
      if (next.place[total]) {
        pay += placePay(total, next.place[total]);
        notes.push('Place ' + total);
      }
    }

    if (next.field) {
      if (total === 2) { pay += next.field * 3; notes.push('Field 2 pays 2:1'); }
      else if (total === 12) { pay += next.field * 4; notes.push('Field 12 pays 3:1'); }
      else if (total === 3 || total === 4 || total === 9 || total === 10 || total === 11) {
        pay += next.field * 2; notes.push('Field wins');
      }
      next.field = 0;
    }
    [4, 6, 8, 10].forEach(function (n) {
      if (!next.hard[n]) return;
      if (a === b && a + b === n) {
        var mult = (n === 4 || n === 10) ? 8 : 10;
        pay += next.hard[n] * mult;
        notes.push('Hard ' + n);
        next.hard[n] = 0;
      } else if (total === 7 || (total === n && a !== b)) {
        next.hard[n] = 0;
      }
    });
    if (next.any7) {
      if (total === 7) { pay += next.any7 * 5; notes.push('Any 7'); }
      next.any7 = 0;
    }
    if (next.anyCraps) {
      if (total === 2 || total === 3 || total === 12) { pay += next.anyCraps * 8; notes.push('Any craps'); }
      next.anyCraps = 0;
    }
    return { payout: pay, keep: next, comeOut: comeOut, point: next.point, total: total, notes: notes };
  }

  function vpCounts(cards) {
    var ranks = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0];
    var suits = [0, 0, 0, 0];
    cards.forEach(function (c) { ranks[c.r]++; suits[c.s]++; });
    return { ranks: ranks, suits: suits };
  }
  function isFlush(cards) {
    var s = cards[0].s;
    for (var i = 1; i < cards.length; i++) if (cards[i].s !== s) return false;
    return true;
  }
  function uniqueRanks(cards) {
    var seen = {}, out = [];
    cards.forEach(function (c) { if (!seen[c.r]) { seen[c.r] = 1; out.push(c.r); } });
    return out.sort(function (a, b) { return a - b; });
  }
  function isStraightRanks(ranks) {
    if (ranks.length !== 5) return false;
    if (ranks[0] === 1 && ranks[1] === 10 && ranks[2] === 11 && ranks[3] === 12 && ranks[4] === 13) return true;
    for (var i = 1; i < 5; i++) if (ranks[i] !== ranks[0] + i) return false;
    return true;
  }
  function isRoyal(cards) {
    if (!isFlush(cards)) return false;
    var r = uniqueRanks(cards);
    return r.length === 5 && r[0] === 1 && r[1] === 10 && r[2] === 11 && r[3] === 12 && r[4] === 13;
  }
  function evaluateJoB(cards) {
    var c = vpCounts(cards);
    var flush = isFlush(cards);
    var ranks = uniqueRanks(cards);
    var straight = isStraightRanks(ranks);
    var groups = [];
    for (var r = 1; r <= 13; r++) if (c.ranks[r]) groups.push({ r: r, n: c.ranks[r] });
    groups.sort(function (a, b) { return b.n - a.n || b.r - a.r; });
    if (flush && straight && isRoyal(cards)) return 'royal';
    if (flush && straight) return 'straightFlush';
    if (groups[0].n === 4) return 'four';
    if (groups[0].n === 3 && groups[1] && groups[1].n === 2) return 'full';
    if (flush) return 'flush';
    if (straight) return 'straight';
    if (groups[0].n === 3) return 'three';
    if (groups[0].n === 2 && groups[1] && groups[1].n === 2) return 'twoPair';
    if (groups[0].n === 2 && (groups[0].r === 1 || groups[0].r >= 11)) return 'jacks';
    return 'none';
  }
  function evaluateBonus(cards) {
    var base = evaluateJoB(cards);
    if (base !== 'four') return base;
    var c = vpCounts(cards);
    for (var r = 1; r <= 13; r++) if (c.ranks[r] === 4) {
      if (r === 1) return 'fourAces';
      if (r >= 2 && r <= 4) return 'fourLow';
      return 'four';
    }
    return base;
  }
  function evaluateDDB(cards) {
    var base = evaluateJoB(cards);
    if (base !== 'four') return base;
    var c = vpCounts(cards);
    var quad = 0, kicker = 0;
    for (var r = 1; r <= 13; r++) {
      if (c.ranks[r] === 4) quad = r;
      else if (c.ranks[r] === 1) kicker = r;
    }
    var kickerLow = kicker === 1 || (kicker >= 2 && kicker <= 4);
    if (quad === 1) return kicker >= 2 && kicker <= 4 ? 'fourAcesKicker' : 'fourAces';
    if (quad >= 2 && quad <= 4) return kickerLow ? 'fourLowKicker' : 'fourLow';
    return 'four';
  }
  function evaluateDeuces(cards) {
    var wild = 0;
    var rest = [];
    cards.forEach(function (c) { if (c.r === 2) wild++; else rest.push(c); });
    if (wild === 4) return 'fourDeuces';
    if (wild === 0) {
      if (isRoyal(cards)) return 'royal';
      var base = evaluateJoB(cards);
      if (base === 'straightFlush') return 'straightFlush';
      if (base === 'four') return 'four';
      if (base === 'full') return 'full';
      if (base === 'flush') return 'flush';
      if (base === 'straight') return 'straight';
      if (base === 'three') return 'three';
      return 'none';
    }
    var best = 'none';
    var order = ['royal', 'wildRoyal', 'five', 'straightFlush', 'four', 'full', 'flush', 'straight', 'three'];
    function rankOf(name) { var i = order.indexOf(name); return i < 0 ? 99 : i; }
    function consider(name) { if (rankOf(name) < rankOf(best)) best = name; }

    var suits = [0, 0, 0, 0];
    rest.forEach(function (c) { suits[c.s]++; });
    var flushSuit = -1;
    for (var s = 0; s < 4; s++) if (suits[s] + wild === 5) flushSuit = s;
    var flush = flushSuit !== -1;

    var ranks = uniqueRanks(rest);
    function canStraight() {
      var need = 5 - ranks.length;
      if (need > wild) return false;
      var candidates = [];
      var wheels = [[1, 10, 11, 12, 13]];
      for (var start = 1; start <= 10; start++) {
        var seq = [];
        for (var k = 0; k < 5; k++) seq.push(start + k === 14 ? 1 : start + k);
        wheels.push(seq);
      }
      for (var w = 0; w < wheels.length; w++) {
        var seq2 = wheels[w];
        var miss = 0, ok = true;
        for (var i = 0; i < ranks.length; i++) if (seq2.indexOf(ranks[i]) === -1) { ok = false; break; }
        if (!ok) continue;
        for (var j = 0; j < 5; j++) if (ranks.indexOf(seq2[j]) === -1) miss++;
        if (miss <= wild) return seq2;
      }
      return null;
    }
    var straightSeq = canStraight();
    var royalSeq = [1, 10, 11, 12, 13];
    var isWildRoyal = flush && straightSeq && royalSeq.every(function (r) { return straightSeq.indexOf(r) !== -1; });

    var counts = {};
    rest.forEach(function (c) { counts[c.r] = (counts[c.r] || 0) + 1; });
    var max = 0;
    Object.keys(counts).forEach(function (k) { if (counts[k] > max) max = counts[k]; });
    var ofAKind = max + wild;
    var pairs = 0;
    Object.keys(counts).forEach(function (k) { if (counts[k] >= 2) pairs++; });

    if (isWildRoyal && wild === 0) consider('royal');
    else if (isWildRoyal) consider('wildRoyal');
    if (ofAKind >= 5) consider('five');
    if (flush && straightSeq) consider('straightFlush');
    if (ofAKind >= 4) consider('four');
    if (ofAKind >= 3 && (pairs >= 1 || wild >= 1 && rest.length >= 3)) {
      var leftover = 5 - (max + Math.min(wild, 3 - max > 0 ? 3 - max : 0));
      if (ofAKind >= 3) {
        var used = Math.min(wild, Math.max(0, 3 - max));
        var leftWild = wild - used;
        var others = rest.length - max;
        if (leftWild + (others >= 2 ? 2 : others) >= 2 || (max === 3 && others === 2) || ofAKind >= 5) consider('full');
        if (max === 2 && wild >= 1 && others >= 2) consider('full');
        if (max === 3 && others === 2) consider('full');
        if (max === 2 && wild >= 2) consider('full');
        if (max === 1 && wild >= 2 && others >= 2) consider('full');
      }
    }
    if (flush) consider('flush');
    if (straightSeq) consider('straight');
    if (ofAKind >= 3) consider('three');
    return best;
  }

  var VP_PAY = {
    job: { royal: [250, 250, 250, 250, 4000], straightFlush: 50, four: 25, full: 9, flush: 6, straight: 4, three: 3, twoPair: 2, jacks: 1 },
    bonus: { royal: [250, 250, 250, 250, 4000], straightFlush: 50, fourAces: 80, fourLow: 40, four: 25, full: 8, flush: 5, straight: 4, three: 3, twoPair: 2, jacks: 1 },
    ddb: { royal: [250, 250, 250, 250, 4000], straightFlush: 50, fourAcesKicker: 400, fourLowKicker: 160, fourAces: 160, fourLow: 80, four: 50, full: 9, flush: 6, straight: 4, three: 3, twoPair: 1, jacks: 1 },
    deuces: { royal: [250, 250, 250, 250, 4000], fourDeuces: 200, wildRoyal: 25, five: 15, straightFlush: 9, four: 4, full: 4, flush: 3, straight: 2, three: 1 }
  };
  var VP_HANDS = [1, 3, 5, 10, 25, 50, 100];
  function videoPokerCredits(variant, hand, coins) {
    coins = Math.max(1, Math.min(5, coins | 0));
    var table = VP_PAY[variant] || VP_PAY.job;
    var row = table[hand];
    if (!row) return 0;
    if (hand === 'royal') return coins === 5 ? 4000 : 250 * coins;
    return row * coins;
  }
  function evaluateVideoPoker(variant, cards) {
    if (variant === 'deuces') return evaluateDeuces(cards);
    if (variant === 'bonus') return evaluateBonus(cards);
    if (variant === 'ddb') return evaluateDDB(cards);
    return evaluateJoB(cards);
  }
  function remainingDeck(dealt) {
    var used = {};
    (dealt || []).forEach(function (c) { used[c.r + ':' + c.s] = 1; });
    var deck = [];
    for (var s = 0; s < 4; s++) for (var r = 1; r <= 13; r++) if (!used[r + ':' + s]) deck.push(card(r, s));
    return deck;
  }
  function shuffleCopy(deck, rng) {
    rng = rng || Math.random;
    var shoe = deck.slice();
    for (var i = shoe.length - 1; i > 0; i--) {
      var j = (rng() * (i + 1)) | 0;
      var t = shoe[i]; shoe[i] = shoe[j]; shoe[j] = t;
    }
    return shoe;
  }
  function dealMultiHand(baseCards, held, nHands, rng) {
    nHands = VP_HANDS.indexOf(nHands) === -1 ? 1 : nHands;
    held = held || [0, 0, 0, 0, 0];
    var remain = remainingDeck(baseCards);
    var hands = [];
    for (var h = 0; h < nHands; h++) {
      var shoe = shuffleCopy(remain, rng);
      var cards = [];
      for (var i = 0; i < 5; i++) cards.push(held[i] ? { r: baseCards[i].r, s: baseCards[i].s } : shoe.pop());
      hands.push(cards);
    }
    return hands;
  }
  function ultimateXTable(variant, nHands) {
    var multi = (nHands | 0) >= 3;
    var ten = (nHands | 0) >= 10;
    if (variant === 'deuces') {
      return {
        royal: ten ? 4 : 2, fourDeuces: ten ? 4 : 2, wildRoyal: ten ? 4 : 2,
        five: multi ? 3 : 2, straightFlush: multi ? 12 : 11, four: 7, full: 5, flush: 5, straight: 3, three: 2
      };
    }
    if (variant === 'ddb') {
      return {
        royal: ten ? 4 : 2, straightFlush: ten ? 4 : 2, fourAcesKicker: ten ? 4 : 2, fourLowKicker: ten ? 4 : 2,
        fourAces: ten ? 4 : 2, fourLow: ten ? 4 : 2, four: multi ? 3 : 2, full: 12, flush: 10, straight: 8, three: 4, twoPair: 3, jacks: 2
      };
    }
    if (variant === 'bonus') {
      return { royal: 3, straightFlush: 3, fourAces: 3, fourLow: 3, four: 3, full: 12, flush: 10, straight: 7, three: 4, twoPair: 3, jacks: 2 };
    }
    return {
      royal: ten ? 7 : 2, straightFlush: ten ? 7 : 2, four: multi ? 3 : 2,
      full: 12, flush: multi ? 11 : 10, straight: 7, three: 4, twoPair: 3, jacks: 2
    };
  }
  function ultimateXMultiplier(variant, hand, nHands) {
    if (!hand || hand === 'none') return 1;
    var table = ultimateXTable(variant, nHands);
    return table[hand] || 1;
  }
  function settleMultiHand(variant, hands, coins, denom, opts) {
    opts = opts || {};
    var labels = {};
    var payout = 0;
    var results = [];
    var ux = opts.ultimateX || [];
    hands.forEach(function (cards, i) {
      var hand = evaluateVideoPoker(variant, cards);
      var credits = videoPokerCredits(variant, hand, coins);
      var mult = opts.uxOn ? (ux[i] || 1) : 1;
      var win = credits * denom * mult;
      payout += win;
      if (hand && hand !== 'none') labels[hand] = (labels[hand] || 0) + 1;
      results.push({ cards: cards, hand: hand, credits: credits, mult: mult, win: win, nextMult: opts.uxOn ? ultimateXMultiplier(variant, hand, hands.length) : 1 });
    });
    return { payout: payout, results: results, tally: labels };
  }

  var KENO_PAY = {
    2: { 2: 15 },
    3: { 2: 2, 3: 46 },
    4: { 2: 2, 3: 5, 4: 91 },
    5: { 3: 3, 4: 12, 5: 810 },
    6: { 3: 3, 4: 4, 5: 70, 6: 1600 },
    7: { 3: 1, 4: 2, 5: 21, 6: 400, 7: 7000 },
    8: { 4: 2, 5: 12, 6: 98, 7: 1652, 8: 10000 },
    9: { 4: 1, 5: 6, 6: 44, 7: 335, 8: 4700, 9: 10000 },
    10: { 5: 5, 6: 24, 7: 142, 8: 1000, 9: 4500, 10: 10000 }
  };
  function kenoPay(spots, catches) {
    var row = KENO_PAY[spots];
    if (!row) return 0;
    return row[catches] || 0;
  }
  function drawKeno(rng) {
    rng = rng || Math.random;
    var bag = [];
    for (var i = 1; i <= 80; i++) bag.push(i);
    for (var k = bag.length - 1; k > 0; k--) {
      var j = (rng() * (k + 1)) | 0;
      var t = bag[k]; bag[k] = bag[j]; bag[j] = t;
    }
    return bag.slice(0, 20);
  }
  function kenoCatches(picks, drawn) {
    var set = {};
    drawn.forEach(function (n) { set[n] = 1; });
    var n = 0;
    picks.forEach(function (p) { if (set[p]) n++; });
    return n;
  }

  function bingoCard(rng) {
    rng = rng || Math.random;
    var cols = [];
    for (var c = 0; c < 5; c++) {
      var pool = [];
      for (var n = c * 15 + 1; n <= c * 15 + 15; n++) pool.push(n);
      for (var i = pool.length - 1; i > 0; i--) {
        var j = (rng() * (i + 1)) | 0;
        var t = pool[i]; pool[i] = pool[j]; pool[j] = t;
      }
      cols.push(pool.slice(0, 5));
    }
    var grid = [];
    for (var r = 0; r < 5; r++) {
      var row = [];
      for (var k = 0; k < 5; k++) row.push(cols[k][r]);
      grid.push(row);
    }
    grid[2][2] = 0;
    return grid;
  }
  function drawBingo(rng) {
    rng = rng || Math.random;
    var bag = [];
    for (var i = 1; i <= 75; i++) bag.push(i);
    for (var k = bag.length - 1; k > 0; k--) {
      var j = (rng() * (k + 1)) | 0;
      var t = bag[k]; bag[k] = bag[j]; bag[j] = t;
    }
    return bag;
  }
  function bingoDaub(card, drawnSet) {
    var marks = [];
    for (var r = 0; r < 5; r++) {
      marks[r] = [];
      for (var c = 0; c < 5; c++) marks[r][c] = card[r][c] === 0 || !!drawnSet[card[r][c]];
    }
    return marks;
  }
  function bingoPatterns(marks) {
    var line = false, i, j, ok;
    for (i = 0; i < 5; i++) {
      ok = true; for (j = 0; j < 5; j++) if (!marks[i][j]) ok = false;
      if (ok) line = true;
      ok = true; for (j = 0; j < 5; j++) if (!marks[j][i]) ok = false;
      if (ok) line = true;
    }
    ok = true; for (i = 0; i < 5; i++) if (!marks[i][i]) ok = false;
    if (ok) line = true;
    ok = true; for (i = 0; i < 5; i++) if (!marks[i][4 - i]) ok = false;
    if (ok) line = true;
    var corners = marks[0][0] && marks[0][4] && marks[4][0] && marks[4][4];
    var x = true;
    for (i = 0; i < 5; i++) if (!marks[i][i] || !marks[i][4 - i]) x = false;
    var blackout = true;
    for (i = 0; i < 5; i++) for (j = 0; j < 5; j++) if (!marks[i][j]) blackout = false;
    return { line: line, corners: corners, x: x, blackout: blackout };
  }
  function bingoPay(pattern, balls, stake) {
    var base = 0;
    if (pattern === 'line') base = 2;
    else if (pattern === 'corners') base = 6;
    else if (pattern === 'x') base = 20;
    else if (pattern === 'blackout') base = 100;
    var bonus = 1;
    if (pattern === 'blackout') {
      if (balls <= 50) bonus = 4;
      else if (balls <= 55) bonus = 2;
    } else if (pattern === 'x') {
      if (balls <= 20) bonus = 3;
      else if (balls <= 30) bonus = 2;
    } else if (pattern === 'corners') {
      if (balls <= 10) bonus = 3;
      else if (balls <= 16) bonus = 2;
    } else if (pattern === 'line') {
      if (balls <= 8) bonus = 4;
      else if (balls <= 12) bonus = 2;
    }
    return stake * base * bonus;
  }
  function bestBingo(card, drawn) {
    var set = {};
    var best = null;
    for (var i = 0; i < drawn.length; i++) {
      set[drawn[i]] = 1;
      var marks = bingoDaub(card, set);
      var p = bingoPatterns(marks);
      var balls = i + 1;
      if (p.blackout) return { pattern: 'blackout', balls: balls, marks: marks };
      if (p.x && (!best || best.pattern !== 'x')) best = { pattern: 'x', balls: balls, marks: marks };
      else if (p.corners && !best) best = { pattern: 'corners', balls: balls, marks: marks };
      else if (p.line && !best) best = { pattern: 'line', balls: balls, marks: marks };
    }
    return best;
  }

  var BIG_SIX = [];
  (function () {
    var spec = [[1, 24], [2, 15], [5, 7], [10, 4], [20, 2], ['joker', 1], ['logo', 1]];
    spec.forEach(function (row) {
      for (var i = 0; i < row[1]; i++) BIG_SIX.push(row[0]);
    });
  })();
  function spinBigSix(rng) {
    rng = rng || Math.random;
    return (rng() * BIG_SIX.length) | 0;
  }
  function bigSixPay(spot, index, amount) {
    var land = BIG_SIX[index];
    if (String(land) !== String(spot)) return 0;
    if (spot === 'joker' || spot === 'logo') return amount + amount * 40;
    return amount + amount * Number(spot);
  }

  function warRank(c) { return c.r === 1 ? 14 : c.r; }
  function settleWar(player, dealer, bets, warCardP, warCardD) {
    bets = bets || {};
    var ante = bets.ante | 0;
    var tieBet = bets.tie | 0;
    var pay = 0;
    var lines = [];
    var pr = warRank(player), dr = warRank(dealer);
    if (tieBet) {
      if (pr === dr) { pay += tieBet + tieBet * 10; lines.push('Tie 10:1'); }
    }
    if (pr > dr) { pay += ante * 2; lines.push('Player wins'); return { payout: pay, result: 'win', lines: lines }; }
    if (pr < dr) { lines.push('Dealer wins'); return { payout: pay, result: 'lose', lines: lines }; }
    lines.push('Tie');
    if (!warCardP) return { payout: pay, result: 'tie', lines: lines, needWar: true };
    var wr = warRank(warCardP), wd = warRank(warCardD);
    var warBet = bets.war | 0;
    if (bets.surrender) {
      pay += Math.floor(ante / 2);
      lines.push('Surrender');
      return { payout: pay, result: 'surrender', lines: lines };
    }
    if (wr > wd) {
      pay += ante + warBet * 2;
      lines.push('War win');
      return { payout: pay, result: 'war-win', lines: lines };
    }
    if (wr < wd) {
      lines.push('War lose');
      return { payout: pay, result: 'war-lose', lines: lines };
    }
    pay += ante + warBet * 2 + warBet;
    lines.push('Second tie bonus');
    return { payout: pay, result: 'war-tie', lines: lines };
  }

  function threeKind(cards) {
    return cards[0].r === cards[1].r && cards[1].r === cards[2].r;
  }
  function threeFlush(cards) {
    return cards[0].s === cards[1].s && cards[1].s === cards[2].s;
  }
  function threeStraight(cards) {
    var r = cards.map(function (c) { return c.r === 1 ? 14 : c.r; }).sort(function (a, b) { return a - b; });
    if (r[0] === 2 && r[1] === 3 && (cards.some(function (c) { return c.r === 1; }))) {
      var hasA = cards.some(function (c) { return c.r === 1; });
      if (hasA && r[0] === 2 && r[1] === 3) return true;
    }
    var raw = cards.map(function (c) { return c.r; }).sort(function (a, b) { return a - b; });
    if (raw[0] === 1 && raw[1] === 12 && raw[2] === 13) return true;
    if (raw[0] === 1 && raw[1] === 2 && raw[2] === 3) return true;
    return raw[1] === raw[0] + 1 && raw[2] === raw[1] + 1;
  }
  function evalThree(cards) {
    var flush = threeFlush(cards);
    var straight = threeStraight(cards);
    var trips = threeKind(cards);
    var pair = cards[0].r === cards[1].r || cards[1].r === cards[2].r || cards[0].r === cards[2].r;
    if (flush && straight) return { name: 'straightFlush', rank: 6 };
    if (trips) return { name: 'trips', rank: 5 };
    if (straight) return { name: 'straight', rank: 4 };
    if (flush) return { name: 'flush', rank: 3 };
    if (pair) return { name: 'pair', rank: 2 };
    return { name: 'high', rank: 1 };
  }
  function threeHigh(cards) {
    return cards.map(function (c) { return c.r === 1 ? 14 : c.r; }).sort(function (a, b) { return b - a; });
  }
  function compareThree(a, b) {
    var ea = evalThree(a), eb = evalThree(b);
    if (ea.rank !== eb.rank) return ea.rank - eb.rank;
    if (ea.name === 'pair') {
      function pairRank(cards) {
        if (cards[0].r === cards[1].r) return cards[0].r === 1 ? 14 : cards[0].r;
        if (cards[1].r === cards[2].r) return cards[1].r === 1 ? 14 : cards[1].r;
        return cards[0].r === 1 ? 14 : cards[0].r;
      }
      var pa = pairRank(a), pb = pairRank(b);
      if (pa !== pb) return pa - pb;
    }
    var ha = threeHigh(a), hb = threeHigh(b);
    for (var i = 0; i < 3; i++) if (ha[i] !== hb[i]) return ha[i] - hb[i];
    return 0;
  }
  function dealerQualifies(cards) {
    var e = evalThree(cards);
    if (e.rank >= 2) return true;
    var hi = threeHigh(cards);
    return hi[0] >= 12;
  }
  function anteBonus(cards) {
    var e = evalThree(cards);
    if (e.name === 'straightFlush') return 5;
    if (e.name === 'trips') return 4;
    if (e.name === 'straight') return 1;
    return 0;
  }
  function pairPlusPay(cards) {
    var e = evalThree(cards);
    if (e.name === 'straightFlush') return 40;
    if (e.name === 'trips') return 30;
    if (e.name === 'straight') return 6;
    if (e.name === 'flush') return 4;
    if (e.name === 'pair') return 1;
    return 0;
  }
  function settleThreeCard(player, dealer, bets, played) {
    bets = bets || {};
    var ante = bets.ante | 0;
    var pairPlus = bets.pairPlus | 0;
    var pay = 0;
    var lines = [];
    var bonus = anteBonus(player);
    if (bonus) { pay += ante * bonus; lines.push('Ante bonus ' + bonus + ':1'); }
    if (pairPlus) {
      var pp = pairPlusPay(player);
      if (pp) { pay += pairPlus + pairPlus * pp; lines.push('Pair Plus ' + pp + ':1'); }
    }
    if (!played) {
      lines.push('Fold');
      return { payout: pay, lines: lines, folded: true };
    }
    var play = ante;
    if (!dealerQualifies(dealer)) {
      pay += ante * 2 + play;
      lines.push('Dealer does not qualify');
      return { payout: pay, lines: lines, qualify: false };
    }
    var cmp = compareThree(player, dealer);
    if (cmp > 0) { pay += ante * 2 + play * 2; lines.push('Player wins'); }
    else if (cmp < 0) { lines.push('Dealer wins'); }
    else { pay += ante + play; lines.push('Push'); }
    return { payout: pay, lines: lines, qualify: true, cmp: cmp };
  }

  function isHandPay(cents) { return (cents | 0) >= HAND_PAY; }

  var SPOT_MAX = 50000;
  var TABLE_MAX = 500000;
  function centsOf(v) {
    v = Math.round(Number(v) || 0);
    return v > 0 ? v : 0;
  }
  /* addAmount = min(requested, availableCredits, spotMax - currentSpot, tableMax - currentTable), floored at 0. */
  function clampAdd(requested, available, spotMax, currentSpot, tableMax, currentTable) {
    requested = centsOf(requested);
    available = centsOf(available);
    var spotRoom = spotMax == null ? requested : Math.max(0, centsOf(spotMax) - centsOf(currentSpot));
    var tableRoom = tableMax == null ? requested : Math.max(0, centsOf(tableMax) - centsOf(currentTable));
    return Math.max(0, Math.min(requested, available, spotRoom, tableRoom));
  }
  function oddsMultiple(point) {
    if (point === 4 || point === 10 || point === 2 || point === 12) return 3;
    if (point === 5 || point === 9 || point === 3 || point === 11) return 4;
    if (point === 6 || point === 8) return 5;
    return 0;
  }
  function passOddsMax(point, flat) {
    return centsOf(flat) * oddsMultiple(point);
  }
  function dontOddsMax(point, flat) {
    /* 3-4-5x: don't odds may be laid so the win equals that multiple. Pays 1:2 / 2:3 / 5:6, so the lay max is 6×. */
    return oddsMultiple(point) ? centsOf(flat) * 6 : 0;
  }
  function clampStep(requested, allowed, unit, credits) {
    unit = Math.max(1, centsOf(unit) || 1);
    credits = centsOf(credits);
    var maxByCredits = Math.floor(credits / unit);
    var cap = Math.min(allowed | 0, maxByCredits);
    if (cap < 1) return 0;
    requested = requested | 0;
    if (requested < 1) return 1;
    return Math.min(requested, cap);
  }

  function upRank(card) { return card.r === 1 ? 11 : Math.min(10, card.r); }
  function pairKey(cards) {
    if (!isPair(cards)) return 0;
    return cards[0].r === 1 ? 11 : Math.min(10, cards[0].r);
  }
  function advise(action, why) { return { action: action, why: why }; }

  /* 6-deck DAS late-surrender basic strategy. h17=true is Vegas H17. */
  function bjTrainerAdvice(player, dealerUp, opts) {
    opts = opts || {};
    var h17 = opts.h17 !== false;
    var das = opts.das !== false;
    var surrender = opts.surrender !== false;
    var up = upRank(dealerUp);
    var v = bjValue(player);
    var pair = pairKey(player);
    var canDouble = player.length === 2;
    var canSplit = player.length === 2 && pair;
    var canSur = surrender && player.length === 2;

    if (canSplit && pair === 11) {
      return advise('split', 'Always split aces. Two chances at 21 beat one soft 12.');
    }
    if (canSplit && pair === 8) {
      return advise('split', 'Always split 8-8. Hard 16 is the worst total; two starting 8s play much better.');
    }
    if (canSur && !v.soft && v.total === 17 && up === 11 && h17) {
      return advise('surrender', 'Hard 17 vs Ace is a late surrender on an H17 shoe. You lose half instead of playing a stiff total against the best upcard.');
    }
    if (canSur && !v.soft && v.total === 16 && (up === 9 || up === 10 || up === 11)) {
      return advise('surrender', 'Hard 16 vs 9, 10, or Ace loses too often. Surrender saves half the bet.');
    }
    if (canSur && !v.soft && v.total === 15 && (up === 10 || (h17 && up === 11))) {
      return advise('surrender', up === 10
        ? 'Hard 15 vs 10 is a late surrender. Hitting or standing both lose more than half the bet.'
        : 'Hard 15 vs Ace is a surrender on an H17 game.');
    }

    if (canSplit && pair === 10) return advise('stand', 'Never split tens. 20 is already a winning hand.');
    if (canSplit && pair === 9) {
      if (up === 7 || up === 10 || up === 11) return advise('stand', 'Stand 9-9 vs 7, 10, or Ace. 18 is strong enough, and splitting walks into dealer strength.');
      return advise('split', 'Split 9-9 vs 2-6, 8, or 9. You turn one 18 into two chances against a weaker upcard.');
    }
    if (canSplit && pair === 7) {
      if (up >= 2 && up <= 7) return advise('split', 'Split 7-7 vs 2-7. Two 7s beat one hard 14.');
      return advise('hit', 'Hit 7-7 vs 8-Ace. 14 is too weak to stand, and the dealer is too strong to split.');
    }
    if (canSplit && pair === 6) {
      if ((das && up >= 2 && up <= 6) || (!das && up >= 3 && up <= 6)) return advise('split', 'Split 6-6 vs a weak dealer upcard. Hard 12 is a hitting hand.');
      return advise('hit', 'Hit 6-6 when the dealer is not weak enough to split.');
    }
    if (canSplit && pair === 5) {
      /* treat as hard 10 */
    } else if (canSplit && pair === 4) {
      if (das && (up === 5 || up === 6)) return advise('split', 'Split 4-4 vs 5 or 6 when double after split is allowed.');
      return advise('hit', 'Hit 4-4. Hard 8 is too small to stand or double.');
    } else if (canSplit && (pair === 2 || pair === 3)) {
      if ((das && up >= 2 && up <= 7) || (!das && up >= 4 && up <= 7)) return advise('split', 'Split 2-2 and 3-3 vs 2-7 with DAS. You get more chances against a dealer who can bust.');
      return advise('hit', 'Hit 2-2 or 3-3 vs 8-Ace. The dealer is too strong to split.');
    }

    if (v.soft) {
      var soft = v.total;
      if (soft >= 20) return advise('stand', 'Soft 20 is already a monster. Stand.');
      if (soft === 19) {
        if (h17 && up === 6 && canDouble) return advise('double', 'Double soft 19 vs 6 on an H17 shoe. The dealer busts often enough to press.');
        return advise('stand', 'Stand soft 19. It is too strong to hit.');
      }
      if (soft === 18) {
        if (canDouble && ((h17 && up >= 2 && up <= 6) || (!h17 && up >= 3 && up <= 6))) {
          return advise('double', 'Double soft 18 vs a weak dealer upcard. You can still hit if the double is not available.');
        }
        if (up === 2 || up === 7 || up === 8) return advise('stand', 'Stand soft 18 vs 2, 7, or 8. 18 is good enough, and hitting often makes a worse total.');
        return advise('hit', 'Hit soft 18 vs 9, 10, or Ace. 18 is not enough against those upcards.');
      }
      if (soft === 17) {
        if (canDouble && up >= 3 && up <= 6) return advise('double', 'Double soft 17 vs 3-6. You cannot bust, and the dealer is vulnerable.');
        return advise('hit', 'Hit soft 17. Soft 17 is not a standing hand.');
      }
      if (soft === 16 || soft === 15) {
        if (canDouble && up >= 4 && up <= 6) return advise('double', 'Double soft 15 or 16 vs 4-6.');
        return advise('hit', 'Hit soft 15 or 16 unless the dealer shows 4-6.');
      }
      if (soft === 14 || soft === 13) {
        if (canDouble && up >= 5 && up <= 6) return advise('double', 'Double soft 13 or 14 vs 5-6.');
        return advise('hit', 'Hit soft 13 or 14. You still need more total.');
      }
      return advise('hit', 'Hit this soft hand. You cannot bust.');
    }

    var t = v.total;
    if (t >= 17) return advise('stand', 'Stand on hard 17 or more.');
    if (t >= 13 && t <= 16) {
      if (up >= 2 && up <= 6) return advise('stand', 'Stand hard ' + t + ' vs 2-6. Let the dealer draw to a bust.');
      return advise('hit', 'Hit hard ' + t + ' vs 7-Ace. Standing loses too often.');
    }
    if (t === 12) {
      if (up >= 4 && up <= 6) return advise('stand', 'Stand hard 12 vs 4-6. The dealer is most likely to bust.');
      return advise('hit', 'Hit 12 vs 2 or 3. The dealer is less likely to bust, so you need a better total.');
    }
    if (t === 11) {
      if (canDouble && (up !== 11 || !h17)) return advise('double', 'Double 11 vs 10. You have the best doubling total, and 10 is a common dealer upcard you can still beat.');
      if (canDouble && h17 && up === 11) return advise('hit', 'Hit 11 vs Ace on an H17 shoe. The Ace is too strong to double.');
      return advise('hit', 'Hit 11.');
    }
    if (t === 10) {
      if (canDouble && up >= 2 && up <= 9) return advise('double', 'Double 10 vs 2-9. You are likely to make 20.');
      return advise('hit', 'Hit 10 vs 10 or Ace.');
    }
    if (t === 9) {
      if (canDouble && up >= 3 && up <= 6) return advise('double', 'Double 9 vs 3-6.');
      return advise('hit', 'Hit 9 unless the dealer shows 3-6.');
    }
    return advise('hit', 'Hit hard 8 or less. You cannot bust and you need a better total.');
  }

  function bjTrainerDeal(filter, rng) {
    rng = rng || Math.random;
    var shoe = makeShoe(6, rng);
    for (var n = 0; n < 80; n++) {
      var player = [draw(shoe), draw(shoe)];
      var up = draw(shoe);
      var v = bjValue(player);
      var pair = isPair(player);
      if (filter === 'pairs' && !pair) continue;
      if (filter === 'soft' && (!v.soft || pair)) continue;
      if (filter === 'hard' && (v.soft || pair)) continue;
      return { player: player, dealer: up };
    }
    return { player: [draw(shoe), draw(shoe)], dealer: draw(shoe) };
  }

  /* Cosmic Crash: European 0–36 vertical wheel + rocket multiplier. */
  var COSMIC_MAX = 1500;
  function cosmicStartMult(rng) {
    rng = rng || Math.random;
    return 40 + Math.floor(Math.min(0.999, rng()) * 11);
  }
  function cosmicCrashPoint(rng) {
    rng = rng || Math.random;
    var r = Math.min(0.999999, rng());
    var raw;
    if (r < 0.70) raw = 55 + Math.pow(r / 0.70, 1.35) * 195;
    else if (r < 0.92) raw = 250 + ((r - 0.70) / 0.22) * 350;
    else if (r < 0.99) raw = 600 + ((r - 0.92) / 0.07) * 400;
    else raw = 1000 + ((r - 0.99) / 0.01) * 500;
    return Math.max(55, Math.min(COSMIC_MAX, Math.floor(raw)));
  }
  function cosmicPocket(rng) {
    rng = rng || Math.random;
    return (rng() * 37) | 0;
  }
  function cosmicAssignNumber(rng) {
    rng = rng || Math.random;
    return (rng() * 37) | 0;
  }
  function cosmicPays(bet, pocket, opts) {
    opts = opts || {};
    var amt = bet.amount | 0;
    var n = pocketNum(pocket);
    if (bet.type === 'straight') {
      var hit = bet.n === pocket || pocketNum(bet.n) === n;
      if (!hit) return 0;
      if (opts.multNumber != null && (opts.multNumber === pocket || pocketNum(opts.multNumber) === n)) {
        var m = Math.floor(Number(opts.multiplier));
        if (!Number.isFinite(m) || m < 40) m = 40;
        return amt + amt * m;
      }
      return amt * 36;
    }
    return roulettePays(bet, pocket);
  }
  function settleCosmic(bets, pocket, opts) {
    var pay = 0, wagered = 0;
    (bets || []).forEach(function (b) {
      wagered += b.amount | 0;
      pay += cosmicPays(b, pocket, opts);
    });
    return { payout: pay, wagered: wagered };
  }

  /* Double Spin Roulette: American 0/00/1–36 plus a 1.5-weight BONUS pocket. */
  var DOUBLE_SPIN_WEIGHT = 39.5;
  function doubleSpinPocket(rng) {
    rng = rng || Math.random;
    var x = rng() * DOUBLE_SPIN_WEIGHT;
    if (x < 1.5) return 'BONUS';
    var i = Math.min(37, Math.floor(x - 1.5));
    return i === 37 ? '00' : i;
  }
  function doubleSpinColor(p) {
    if (p === 'BONUS') return 'bonus';
    return rouletteColor(p);
  }
  function doubleSpinPays(bet, pocket) {
    var amt = bet.amount | 0;
    if (bet.type === 'bonus') return pocket === 'BONUS' ? amt + amt * 11 : 0;
    if (pocket === 'BONUS') return 0;
    return roulettePays(bet, pocket);
  }
  function settleDoubleSpin(bets, pocket) {
    var pay = 0, wagered = 0;
    (bets || []).forEach(function (b) {
      wagered += b.amount | 0;
      pay += doubleSpinPays(b, pocket);
    });
    return { payout: pay, wagered: wagered, bonus: pocket === 'BONUS' };
  }
  function doubleSpinBonusPays(bet, inner, outer) {
    var amt = bet.amount | 0;
    if (bet.type === 'bonus') {
      var iB = inner === 'BONUS';
      var oB = outer === 'BONUS';
      if (iB && oB) return amt + amt * 1200;
      if (iB || oB) return amt + amt * 120;
      return 0;
    }
    var innerPay = inner === 'BONUS' ? 0 : roulettePays(bet, inner);
    var outerPay = outer === 'BONUS' ? 0 : roulettePays(bet, outer);
    if (innerPay && outerPay) return innerPay * 2;
    return innerPay || outerPay;
  }
  function settleDoubleSpinBonus(bets, inner, outer) {
    var pay = 0, wagered = 0;
    (bets || []).forEach(function (b) {
      wagered += b.amount | 0;
      pay += doubleSpinBonusPays(b, inner, outer);
    });
    return { payout: pay, wagered: wagered, inner: inner, outer: outer };
  }

  /* Crapless Craps: only 7 wins the come-out. 2, 3, 11, and 12 become points. */
  var CRAPLESS_POINTS = [2, 3, 4, 5, 6, 8, 9, 10, 11, 12];
  function craplessPoint(total) {
    return CRAPLESS_POINTS.indexOf(total) !== -1;
  }
  function craplessPlacePay(num, amount) {
    if (num === 2 || num === 12) return amount + Math.floor(amount * 11 / 2);
    if (num === 3 || num === 11) return amount + Math.floor(amount * 11 / 4);
    return placePay(num, amount);
  }
  function craplessOddsPay(point, amount) {
    if (point === 2 || point === 12) return amount + amount * 6;
    if (point === 3 || point === 11) return amount + amount * 3;
    return oddsPay(point, amount, false);
  }
  function resolveCrapless(slip, dice) {
    slip = slip || {};
    var a = dice[0], b = dice[1], total = a + b;
    var point = slip.point || 0;
    var comeOut = !point;
    var pay = 0;
    var notes = [];
    var next = {
      pass: slip.pass | 0,
      passOdds: slip.passOdds | 0,
      place: Object.assign({ 2: 0, 3: 0, 4: 0, 5: 0, 6: 0, 8: 0, 9: 0, 10: 0, 11: 0, 12: 0 }, slip.place || {}),
      field: slip.field | 0,
      hard: Object.assign({ 4: 0, 6: 0, 8: 0, 10: 0 }, slip.hard || {}),
      any7: slip.any7 | 0, anyCraps: slip.anyCraps | 0,
      point: point
    };

    if (comeOut) {
      if (total === 7) {
        if (next.pass) { pay += next.pass * 2; notes.push('Pass wins'); next.pass = 0; }
        CRAPLESS_POINTS.forEach(function (n) { next.place[n] = 0; });
      } else if (craplessPoint(total)) {
        next.point = total;
        notes.push('Point ' + total);
      }
    } else {
      if (total === point) {
        if (next.pass) { pay += next.pass * 2; notes.push('Pass wins'); next.pass = 0; }
        if (next.passOdds) { pay += craplessOddsPay(point, next.passOdds); notes.push('Pass odds'); next.passOdds = 0; }
        next.point = 0;
      } else if (total === 7) {
        if (next.pass) { notes.push('Seven out'); next.pass = 0; }
        if (next.passOdds) { next.passOdds = 0; }
        CRAPLESS_POINTS.forEach(function (n) { next.place[n] = 0; });
        next.point = 0;
      }
    }

    if (next.place[total]) {
      pay += craplessPlacePay(total, next.place[total]);
      notes.push('Place ' + total);
    }

    if (next.field) {
      if (total === 2) { pay += next.field * 3; notes.push('Field 2 pays 2:1'); }
      else if (total === 12) { pay += next.field * 4; notes.push('Field 12 pays 3:1'); }
      else if (total === 3 || total === 4 || total === 9 || total === 10 || total === 11) {
        pay += next.field * 2; notes.push('Field wins');
      }
      next.field = 0;
    }
    [4, 6, 8, 10].forEach(function (n) {
      if (!next.hard[n]) return;
      if (a === b && a + b === n) {
        var mult = (n === 4 || n === 10) ? 8 : 10;
        pay += next.hard[n] * mult;
        notes.push('Hard ' + n);
        next.hard[n] = 0;
      } else if (total === 7 || (total === n && a !== b)) {
        next.hard[n] = 0;
      }
    });
    if (next.any7) {
      if (total === 7) { pay += next.any7 * 5; notes.push('Any 7'); }
      next.any7 = 0;
    }
    if (next.anyCraps) {
      if (total === 2 || total === 3 || total === 12) { pay += next.anyCraps * 8; notes.push('Any craps'); }
      next.anyCraps = 0;
    }
    return { payout: pay, keep: next, comeOut: comeOut, point: next.point, total: total, notes: notes };
  }

  return {
    SUITS: SUITS, RANKS: RANKS, HAND_PAY: HAND_PAY,
    card: card, rankLabel: rankLabel, suitLabel: suitLabel, isRed: isRed, pip: pip,
    tenValue: tenValue, makeShoe: makeShoe, draw: draw,
    bjValue: bjValue, isBlackjack: isBlackjack, isPair: isPair, hardTotal: hardTotal,
    dealerShouldHit: dealerShouldHit, playDealer: playDealer,
    canFreeDouble: canFreeDouble, canFreeSplit: canFreeSplit, settleBjHand: settleBjHand,
    baccaratValue: baccaratValue, bankerDraws: bankerDraws, dealBaccarat: dealBaccarat, settleBaccarat: settleBaccarat,
    rouletteColor: rouletteColor, roulettePocket: roulettePocket, roulettePays: roulettePays, settleRoulette: settleRoulette,
    rollDice: rollDice, crapsPoint: crapsPoint, placePay: placePay, oddsPay: oddsPay, resolveCraps: resolveCraps,
    evaluateJoB: evaluateJoB, evaluateBonus: evaluateBonus, evaluateDeuces: evaluateDeuces, evaluateDDB: evaluateDDB,
    evaluateVideoPoker: evaluateVideoPoker, videoPokerCredits: videoPokerCredits, VP_PAY: VP_PAY, VP_HANDS: VP_HANDS,
    remainingDeck: remainingDeck, dealMultiHand: dealMultiHand, settleMultiHand: settleMultiHand,
    ultimateXTable: ultimateXTable, ultimateXMultiplier: ultimateXMultiplier,
    KENO_PAY: KENO_PAY, kenoPay: kenoPay, drawKeno: drawKeno, kenoCatches: kenoCatches,
    bingoCard: bingoCard, drawBingo: drawBingo, bingoDaub: bingoDaub, bingoPatterns: bingoPatterns,
    bingoPay: bingoPay, bestBingo: bestBingo,
    BIG_SIX: BIG_SIX, spinBigSix: spinBigSix, bigSixPay: bigSixPay,
    warRank: warRank, settleWar: settleWar,
    evalThree: evalThree, compareThree: compareThree, dealerQualifies: dealerQualifies,
    anteBonus: anteBonus, pairPlusPay: pairPlusPay, settleThreeCard: settleThreeCard,
    isHandPay: isHandPay,
    SPOT_MAX: SPOT_MAX, TABLE_MAX: TABLE_MAX,
    clampAdd: clampAdd, oddsMultiple: oddsMultiple,
    passOddsMax: passOddsMax, dontOddsMax: dontOddsMax, clampStep: clampStep,
    COSMIC_MAX: COSMIC_MAX,
    cosmicStartMult: cosmicStartMult, cosmicCrashPoint: cosmicCrashPoint, cosmicPocket: cosmicPocket, cosmicAssignNumber: cosmicAssignNumber,
    cosmicPays: cosmicPays, settleCosmic: settleCosmic,
    DOUBLE_SPIN_WEIGHT: DOUBLE_SPIN_WEIGHT,
    doubleSpinPocket: doubleSpinPocket, doubleSpinColor: doubleSpinColor,
    doubleSpinPays: doubleSpinPays, settleDoubleSpin: settleDoubleSpin,
    doubleSpinBonusPays: doubleSpinBonusPays, settleDoubleSpinBonus: settleDoubleSpinBonus,
    CRAPLESS_POINTS: CRAPLESS_POINTS, craplessPoint: craplessPoint,
    craplessPlacePay: craplessPlacePay, craplessOddsPay: craplessOddsPay, resolveCrapless: resolveCrapless,
    bjTrainerAdvice: bjTrainerAdvice, bjTrainerDeal: bjTrainerDeal
  };
});
