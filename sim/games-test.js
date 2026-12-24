/* Core rules and payouts for the Vegas Experience floor games.
   node sim/games-test.js */
const M = require('../games/casino-math.js');
const D = require('../games/destroyer-math.js');

let failed = 0;
function ok(name, cond, detail) {
  if (cond) console.log('ok  ', name);
  else {
    failed++;
    console.error('FAIL', name, detail == null ? '' : detail);
  }
}
function eq(name, a, b) { ok(name, a === b, a + ' !== ' + b); }

function C(r, s) { return { r: r, s: s || 0 }; }

/* Blackjack */
eq('soft 17', M.bjValue([C(1), C(6)]).total, 17);
ok('soft 17 is soft', M.bjValue([C(1), C(6)]).soft);
eq('hard 17', M.bjValue([C(10), C(7)]).total, 17);
ok('blackjack', M.isBlackjack([C(1), C(13)]));
ok('H17 hits soft 17', M.dealerShouldHit([C(1), C(6)], true));
ok('S17 stands soft 17', !M.dealerShouldHit([C(1), C(6)], false));
ok('stands hard 17', !M.dealerShouldHit([C(10), C(7)], true));

const bjWin = M.settleBjHand([C(1), C(12)], [C(10), C(8)], { bet: 1000 });
eq('blackjack pays 3:2 plus stake', bjWin.payout, 2500);
eq('even money win returns 2x', M.settleBjHand([C(10), C(9)], [C(10), C(8)], { bet: 1000 }).payout, 2000);
eq('push returns stake', M.settleBjHand([C(10), C(8)], [C(9), C(9)], { bet: 1000 }).payout, 1000);
eq('player bust loses', M.settleBjHand([C(10), C(8), C(5)], [C(10), C(7)], { bet: 1000 }).payout, 0);

ok('free double hard 11', M.canFreeDouble([C(5), C(6)]));
ok('no free double soft 11', !M.canFreeDouble([C(1), C(10)]));
ok('free split 8s', M.canFreeSplit([C(8), C(8)]));
ok('no free split tens', !M.canFreeSplit([C(10), C(13)]));

const push22 = M.settleBjHand([C(10), C(8)], [C(10), C(6), C(6)], { bet: 1000, push22: true });
eq('Push 22 pushes a live 18', push22.payout, 1000);
eq('Push 22 still pays blackjack', M.settleBjHand([C(1), C(13)], [C(10), C(6), C(6)], { bet: 1000, push22: true }).payout, 2500);
eq('free double win pays double without extra stake', M.settleBjHand([C(5), C(6), C(9)], [C(10), C(8)], { bet: 1000, doubled: true, freeDouble: true }).payout, 3000);
eq('free split win pays even money with no stake back', M.settleBjHand([C(8), C(10)], [C(10), C(7)], { bet: 1000, freeSplit: true, fromSplit: true }).payout, 1000);

/* Baccarat tableau */
ok('banker draws 0-2 vs player third', M.bankerDraws(2, true, 8));
ok('banker 3 stands vs player 8', !M.bankerDraws(3, true, 8));
ok('banker 3 draws vs player 7', M.bankerDraws(3, true, 7));
ok('banker 4 draws vs 2-7', M.bankerDraws(4, true, 2) && !M.bankerDraws(4, true, 1));
ok('banker 5 draws vs 4-7', M.bankerDraws(5, true, 4) && !M.bankerDraws(5, true, 3));
ok('banker 6 draws vs 6-7', M.bankerDraws(6, true, 6) && !M.bankerDraws(6, true, 5));
ok('banker 7 stands', !M.bankerDraws(7, true, 6));
ok('banker draws to 5 if player stood', M.bankerDraws(5, false, null));
ok('banker stands 6 if player stood', !M.bankerDraws(6, false, null));

function shoeFor(seq) {
  return seq.slice().reverse();
}
const natural = M.dealBaccarat(shoeFor([C(4), C(9), C(5), C(2)]));
ok('player natural 9 stands', natural.player.length === 2 && natural.playerTotal === 9);

const pDraw = M.dealBaccarat(shoeFor([
  C(2), C(4), C(3), C(2), /* P B P B → player 5, banker 6 */
  C(3)                    /* player third = 3, banker 6 stands vs 3 */
]));
eq('player draws on 5', pDraw.player.length, 3);
eq('banker 6 stands vs player third 3', pDraw.banker.length, 2);

const bDraw = M.dealBaccarat(shoeFor([
  C(2), C(4), C(3), C(2),
  C(6), /* player third 6 */
  C(1)  /* banker draws */
]));
eq('banker 6 draws vs player third 6', bDraw.banker.length, 3);

const comm = M.settleBaccarat({ outcome: 'banker', bankerTotal: 8, playerPair: false, bankerPair: false }, { banker: 1000 }, 'commission');
eq('commission banker pays 0.95 plus stake', comm.payout, 1950);
const s6 = M.settleBaccarat({ outcome: 'banker', bankerTotal: 6, playerPair: false, bankerPair: false }, { banker: 1000 }, 'super6');
eq('Super 6 banker 6 pays 1:2 plus stake', s6.payout, 1500);
const s6side = M.settleBaccarat({ outcome: 'banker', bankerTotal: 6, playerPair: false, bankerPair: false }, { super6: 1000 }, 'super6');
eq('Super 6 side bet 12:1 plus stake', s6side.payout, 13000);
eq('tie pays 8:1 plus stake', M.settleBaccarat({ outcome: 'tie', bankerTotal: 5, playerPair: false, bankerPair: false }, { tie: 1000, player: 1000, banker: 1000 }, 'commission').payout, 1000 + 1000 + 9000);
eq('player pair 11:1', M.settleBaccarat({ outcome: 'player', bankerTotal: 3, playerPair: true, bankerPair: false }, { playerPair: 1000 }, 'commission').payout, 12000);

/* Roulette */
eq('straight 35:1 returns 36x', M.roulettePays({ type: 'straight', n: 17, amount: 100 }, 17), 3600);
eq('split 17:1', M.roulettePays({ type: 'split', nums: [17, 18], amount: 100 }, 18), 1800);
eq('street 11:1', M.roulettePays({ type: 'street', nums: [1, 2, 3], amount: 100 }, 2), 1200);
eq('corner 8:1', M.roulettePays({ type: 'corner', nums: [1, 2, 4, 5], amount: 100 }, 5), 900);
eq('six line 5:1', M.roulettePays({ type: 'six', nums: [1, 2, 3, 4, 5, 6], amount: 100 }, 6), 600);
eq('red even money', M.roulettePays({ type: 'red', amount: 100 }, 1), 200);
eq('zero kills even money', M.roulettePays({ type: 'red', amount: 100 }, 0), 0);
eq('dozen 2:1', M.roulettePays({ type: 'dozen', n: 2, amount: 100 }, 15), 300);
ok('american pocket can be 00', (function () {
  for (var i = 0; i < 400; i++) if (M.roulettePocket(false, function () { return 37 / 38; }) === '00') return true;
  return M.roulettePocket(false, function () { return 0.999; }) === '00';
})());
eq('european pocket max 36', M.roulettePocket(true, function () { return 0.999; }), 36);

/* Craps */
const come7 = M.resolveCraps({ pass: 1000, dont: 0, place: {}, hard: {}, point: 0 }, [3, 4]);
eq('pass wins come-out 7', come7.payout, 2000);
ok('come-out 7 stays off', come7.point === 0);
const come4 = M.resolveCraps({ pass: 1000, place: { 4: 0, 5: 0, 6: 0, 8: 0, 9: 0, 10: 0 }, hard: { 4: 0, 6: 0, 8: 0, 10: 0 }, point: 0 }, [1, 3]);
eq('point established on 4', come4.point, 4);
eq('place 6 pays 7:6', M.placePay(6, 600), 600 + 700);
eq('place 5 pays 7:5', M.placePay(5, 500), 500 + 700);
eq('place 4 pays 9:5', M.placePay(4, 500), 500 + 900);
eq('pass odds 4 pay 2:1', M.oddsPay(4, 1000, false), 3000);
eq('pass odds 5 pay 3:2', M.oddsPay(5, 1000, false), 2500);
eq('pass odds 6 pay 6:5', M.oddsPay(6, 1000, false), 2200);
const field2 = M.resolveCraps({ field: 1000, place: {}, hard: {}, point: 0 }, [1, 1]);
eq('field 2 pays 2:1 plus stake', field2.payout, 3000);
const field12 = M.resolveCraps({ field: 1000, place: {}, hard: {}, point: 0 }, [6, 6]);
eq('field 12 pays 3:1 plus stake', field12.payout, 4000);
const hard4 = M.resolveCraps({ hard: { 4: 1000, 6: 0, 8: 0, 10: 0 }, place: {}, point: 6 }, [2, 2]);
eq('hard 4 pays 7:1 plus stake', hard4.payout, 8000);
const any7 = M.resolveCraps({ any7: 1000, place: {}, hard: {}, point: 0 }, [3, 4]);
eq('any 7 pays 4:1 plus stake', any7.payout, 5000);
const craps = M.resolveCraps({ anyCraps: 1000, place: {}, hard: {}, point: 0 }, [1, 1]);
eq('any craps pays 7:1 plus stake', craps.payout, 8000);
const sevenOut = M.resolveCraps({ pass: 1000, dont: 1000, place: { 6: 600 }, hard: {}, point: 6 }, [3, 4]);
eq('seven out pays don\'t pass', sevenOut.payout, 2000);
ok('seven out clears the point', sevenOut.point === 0);

/* Video poker */
eq('JoB royal max', M.videoPokerCredits('job', 'royal', 5), 4000);
eq('JoB royal 1 coin', M.videoPokerCredits('job', 'royal', 1), 250);
eq('JoB full house 9/6', M.videoPokerCredits('job', 'full', 1), 9);
eq('JoB flush 9/6', M.videoPokerCredits('job', 'flush', 1), 6);
eq('Bonus full house 8/5', M.videoPokerCredits('bonus', 'full', 1), 8);
eq('Bonus flush 8/5', M.videoPokerCredits('bonus', 'flush', 1), 5);
eq('Deuces four deuces', M.videoPokerCredits('deuces', 'fourDeuces', 1), 200);
ok('JoB jacks', M.evaluateJoB([C(11), C(11, 1), C(3), C(7, 1), C(9, 2)]) === 'jacks');
ok('JoB two pair', M.evaluateJoB([C(11), C(11, 1), C(3), C(3, 1), C(9, 2)]) === 'twoPair');
ok('royal', M.evaluateJoB([C(1), C(10), C(11), C(12), C(13)]) === 'royal');
ok('deuces wild royal', M.evaluateDeuces([C(2), C(10), C(11), C(12), C(13)]) === 'wildRoyal');
ok('four deuces', M.evaluateDeuces([C(2), C(2, 1), C(2, 2), C(2, 3), C(13)]) === 'fourDeuces');
ok('bonus four aces', M.evaluateBonus([C(1), C(1, 1), C(1, 2), C(1, 3), C(9)]) === 'fourAces');
ok('$5 royal is a hand pay', M.isHandPay(4000 * 500));

/* Keno */
eq('pick 2 two hits', M.kenoPay(2, 2), 15);
eq('pick 10 ten hits', M.kenoPay(10, 10), 10000);
eq('pick 8 miss', M.kenoPay(8, 3), 0);
ok('keno draw is 20 unique', (function () {
  const d = M.drawKeno();
  return d.length === 20 && new Set(d).size === 20 && d.every(function (n) { return n >= 1 && n <= 80; });
})());
eq('keno catches', M.kenoCatches([1, 2, 3], [2, 9, 3, 40]), 2);
ok('$1 pick-10 jackpot is a hand pay at $20 stake? 10000*2000', M.kenoPay(10, 10) * 2000 >= M.HAND_PAY);

/* Bingo */
const card = [
  [1, 16, 31, 46, 61],
  [2, 17, 32, 47, 62],
  [3, 18, 0, 48, 63],
  [4, 19, 34, 49, 64],
  [5, 20, 35, 50, 65]
];
const lineDraw = [1, 16, 31, 46, 61];
const bestLine = M.bestBingo(card, lineDraw);
ok('bingo line', bestLine && bestLine.pattern === 'line' && bestLine.balls === 5);
ok('line in 5 pays bonus', M.bingoPay('line', 5, 100) === 100 * 2 * 4);
ok('corners pay', M.bingoPay('corners', 20, 100) === 600);
ok('x pay', M.bingoPay('x', 40, 100) === 2000);
ok('blackout pay', M.bingoPay('blackout', 60, 100) === 10000);
ok('bingo card free center', M.bingoCard()[2][2] === 0);
ok('75 ball bag', M.drawBingo().length === 75);

/* Big Six */
eq('wheel has 54 stops', M.BIG_SIX.length, 54);
eq('24 ones', M.BIG_SIX.filter(function (x) { return x === 1; }).length, 24);
eq('$1 hit pays 1:1', M.bigSixPay(1, M.BIG_SIX.indexOf(1), 1000), 2000);
eq('joker 40:1', M.bigSixPay('joker', M.BIG_SIX.indexOf('joker'), 1000), 41000);
eq('logo miss pays 0', M.bigSixPay('logo', M.BIG_SIX.indexOf(1), 1000), 0);
ok('joker $50 is a hand pay', M.isHandPay(M.bigSixPay('joker', M.BIG_SIX.indexOf('joker'), 5000)));

/* Casino War */
eq('war player wins', M.settleWar(C(13), C(9), { ante: 1000 }).payout, 2000);
eq('war dealer wins', M.settleWar(C(5), C(9), { ante: 1000 }).payout, 0);
ok('tie asks for war', M.settleWar(C(8), C(8, 1), { ante: 1000 }).needWar);
eq('tie side bet 10:1', M.settleWar(C(8), C(8, 1), { ante: 1000, tie: 1000 }).payout, 11000);
eq('surrender half', M.settleWar(C(8), C(8, 1), { ante: 1000, surrender: true }, C(2), C(3)).payout, 500);
eq('war win pays war 1:1 and pushes ante', M.settleWar(C(8), C(8, 1), { ante: 1000, war: 1000 }, C(13), C(4)).payout, 3000);
eq('second tie bonus', M.settleWar(C(8), C(8, 1), { ante: 1000, war: 1000 }, C(5), C(5, 1)).payout, 4000);

/* Three Card Poker */
ok('straight flush', M.evalThree([C(5), C(6), C(7)]).name === 'straightFlush');
ok('trips', M.evalThree([C(9), C(9, 1), C(9, 2)]).name === 'trips');
ok('A23 straight', M.evalThree([C(1), C(2, 1), C(3, 2)]).name === 'straight');
ok('QKA straight', M.evalThree([C(12), C(13, 1), C(1, 2)]).name === 'straight');
ok('dealer Q qualifies', M.dealerQualifies([C(12), C(4, 1), C(2, 2)]));
ok('dealer J does not', !M.dealerQualifies([C(11), C(4, 1), C(2, 2)]));
eq('ante bonus SF', M.anteBonus([C(5), C(6), C(7)]), 5);
eq('pair plus SF 40', M.pairPlusPay([C(5), C(6), C(7)]), 40);
eq('pair plus pair 1', M.pairPlusPay([C(9), C(9, 1), C(3, 2)]), 1);
const tcpWin = M.settleThreeCard([C(13), C(13, 1), C(4)], [C(12), C(8, 1), C(3, 2)], { ante: 1000, pairPlus: 1000 }, true);
ok('pair plus paid on a pair', tcpWin.payout >= 2000);
const tcpFold = M.settleThreeCard([C(5), C(6), C(7)], [C(2), C(3, 1), C(9, 2)], { ante: 1000 }, false);
eq('fold still pays ante bonus SF 5:1', tcpFold.payout, 5000);
const noQual = M.settleThreeCard([C(10), C(8, 1), C(3)], [C(11), C(7, 1), C(2, 2)], { ante: 1000 }, true);
eq('dealer no qualify pays ante and returns play', noQual.payout, 3000);

/* Hand pay threshold */
ok('hand pay at $2,000', M.isHandPay(200000));
ok('not a hand pay at $1,999.99', !M.isHandPay(199999));
ok('roulette $100 straight is a hand pay', M.isHandPay(M.roulettePays({ type: 'straight', n: 7, amount: 10000 }, 7)));
ok('keno 10-spot at $20 is a hand pay', M.isHandPay(M.kenoPay(10, 10) * 2000));
ok('video poker $5 royal is a hand pay', M.isHandPay(M.videoPokerCredits('job', 'royal', 5) * 500));

/* Destroyer: Naval Strike */
eq('destroyer clear pays 564', D.clearMult, 564);
eq('patrol sunk', D.score([2, 0, 0, 0]).mult, 3);
eq('cruiser 2 hits', D.score([0, 2, 0, 0]).mult, 3);
eq('cruiser sunk', D.score([0, 3, 0, 0]).mult, 10);
eq('battleship 3 hits', D.score([0, 0, 0, 3]).mult, 4);
eq('two ships sunk', D.score([2, 3, 0, 0]).mult, 3 + 10 + 51);
eq('fleet cleared', D.score([2, 3, 3, 4]).mult, 564);
ok('default fleet is legal', D.validFleet(D.defaultFleet()));
ok('random fleet is legal', D.validFleet(D.dealFleet().fleet));
ok('564× on a $5 bet is a hand pay', M.isHandPay(564 * 500));

if (failed) {
  console.error(failed + ' failed');
  process.exit(1);
}
console.log('OK');
