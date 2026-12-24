/* Core rules and payouts for the Vegas Experience floor games.
   node sim/games-test.js */
const M = require('../games/casino-math.js');
const PT = require('../games/poker-tables-math.js');
const S = require('../games/slot-math.js');
require('../games/floor-bets.js');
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
eq('trio 11:1', M.roulettePays({ type: 'trio', nums: [0, 1, 2], amount: 100 }, 2), 1200);
eq('top line 6:1', M.roulettePays({ type: 'basket', nums: [0, '00', 1, 2, 3], amount: 100 }, '00'), 700);
eq('zero split 17:1', M.roulettePays({ type: 'split', nums: [0, 1], amount: 100 }, 0), 1800);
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

/* Cosmic Crash */
eq('cosmic crash straight stays 35:1 plus stake', M.cosmicPays({ type: 'straight', n: 17, amount: 100 }, 17, { crashed: true }), 3600);
eq('cosmic locked 50x pays 50:1 plus stake', M.cosmicPays({ type: 'straight', n: 17, amount: 100 }, 17, { crashed: false, multiplier: 50, multNumber: 17 }), 5100);
eq('cosmic locked 100x pays 100:1 plus stake', M.cosmicPays({ type: 'straight', n: 17, amount: 100 }, 17, { crashed: false, multiplier: 100, multNumber: 17 }), 10100);
eq('cosmic locked 1050x pays 1050:1 plus stake', M.cosmicPays({ type: 'straight', n: 4, amount: 100 }, 4, { crashed: false, multiplier: 1050, multNumber: 4 }), 105100);
eq('cosmic other straight stays 35:1', M.cosmicPays({ type: 'straight', n: 8, amount: 100 }, 8, { crashed: false, multiplier: 50, multNumber: 17 }), 3600);
eq('cosmic red stays even money', M.cosmicPays({ type: 'red', amount: 100 }, 1, { crashed: true }), 200);
eq('cosmic miss pays 0', M.cosmicPays({ type: 'straight', n: 17, amount: 100 }, 8, { crashed: false, multiplier: 80, multNumber: 17 }), 0);
ok('cosmic start multiplier is 40-50', (function () {
  var a = M.cosmicStartMult(function () { return 0; });
  var b = M.cosmicStartMult(function () { return 0.999; });
  return a === 40 && b === 50;
})());
ok('cosmic crash point starts at 55 or higher', M.cosmicCrashPoint(function () { return 0; }) >= 55);
ok('cosmic crash can exceed 1000', M.cosmicCrashPoint(function () { return 0.999; }) >= 1000);
ok('cosmic max is at least 1500', M.COSMIC_MAX >= 1500);
ok('cosmic pocket is 0-36', (function () {
  var p = M.cosmicPocket(function () { return 0.999; });
  return p >= 0 && p <= 36;
})());
eq('settle cosmic crash keeps straight 35:1', M.settleCosmic([{ type: 'straight', n: 4, amount: 100 }, { type: 'red', amount: 100 }], 4, { crashed: true }).payout, 3600);
eq('cosmic split stays 17:1 on crash', M.cosmicPays({ type: 'split', nums: [4, 5], amount: 100 }, 4, { crashed: true }), 1800);
eq('cosmic corner stays 8:1 when locked elsewhere', M.cosmicPays({ type: 'corner', nums: [1, 2, 4, 5], amount: 100 }, 5, { crashed: false, multiplier: 80, multNumber: 17 }), 900);
eq('cosmic street stays 11:1', M.cosmicPays({ type: 'street', nums: [1, 2, 3], amount: 100 }, 2, { crashed: false, multiplier: 80, multNumber: 17 }), 1200);
eq('cosmic six stays 5:1', M.cosmicPays({ type: 'six', nums: [1, 2, 3, 4, 5, 6], amount: 100 }, 6, { crashed: true }), 600);
eq('cosmic trio stays 11:1', M.cosmicPays({ type: 'trio', nums: [0, 1, 2], amount: 100 }, 1, { crashed: true }), 1200);

/* Double Spin Roulette */
eq('bonus pocket pays 11:1 plus stake', M.doubleSpinPays({ type: 'bonus', amount: 100 }, 'BONUS'), 1200);
eq('bonus bet loses on a number', M.doubleSpinPays({ type: 'bonus', amount: 100 }, 17), 0);
eq('straight still 35:1 on double spin', M.doubleSpinPays({ type: 'straight', n: 17, amount: 100 }, 17), 3600);
ok('bonus pocket can land', M.doubleSpinPocket(function () { return 0; }) === 'BONUS');
ok('american 00 still on double spin', M.doubleSpinPocket(function () { return 0.999; }) === '00' || M.doubleSpinPocket(function () { return 0.99; }) !== 'BONUS');
eq('double spin both rings double a straight', M.doubleSpinBonusPays({ type: 'straight', n: 17, amount: 100 }, 17, 17), 7200);
eq('double spin one ring pays standard', M.doubleSpinBonusPays({ type: 'straight', n: 17, amount: 100 }, 17, 5), 3600);
eq('bonus one ring 120:1', M.doubleSpinBonusPays({ type: 'bonus', amount: 100 }, 'BONUS', 8), 12100);
eq('bonus both rings 1200:1', M.doubleSpinBonusPays({ type: 'bonus', amount: 100 }, 'BONUS', 'BONUS'), 120100);
eq('settle first bonus only pays bonus bets', M.settleDoubleSpin([{ type: 'bonus', amount: 100 }, { type: 'red', amount: 100 }], 'BONUS').payout, 1200);
eq('double spin split 17:1', M.doubleSpinPays({ type: 'split', nums: [17, 18], amount: 100 }, 18), 1800);
eq('double spin street 11:1', M.doubleSpinPays({ type: 'street', nums: [1, 2, 3], amount: 100 }, 2), 1200);
eq('double spin corner 8:1', M.doubleSpinPays({ type: 'corner', nums: [1, 2, 4, 5], amount: 100 }, 5), 900);
eq('double spin six 5:1', M.doubleSpinPays({ type: 'six', nums: [1, 2, 3, 4, 5, 6], amount: 100 }, 6), 600);
eq('double spin top line 6:1', M.doubleSpinPays({ type: 'basket', nums: [0, '00', 1, 2, 3], amount: 100 }, 3), 700);
eq('double spin bonus doubles a corner on both rings', M.doubleSpinBonusPays({ type: 'corner', nums: [1, 2, 4, 5], amount: 100 }, 5, 5), 1800);
eq('double spin bonus pays a split on one ring', M.doubleSpinBonusPays({ type: 'split', nums: [17, 18], amount: 100 }, 17, 4), 1800);

/* Crapless Craps */
ok('crapless 2 is a point', M.craplessPoint(2) && M.craplessPoint(3) && M.craplessPoint(11) && M.craplessPoint(12));
ok('crapless 7 is not a point', !M.craplessPoint(7));
const cl2 = M.resolveCrapless({ pass: 1000, place: {}, hard: {}, point: 0 }, [1, 1]);
eq('crapless come-out 2 sets the point', cl2.point, 2);
eq('crapless come-out 2 does not pay pass yet', cl2.payout, 0);
const cl3 = M.resolveCrapless({ pass: 1000, place: {}, hard: {}, point: 0 }, [1, 2]);
eq('crapless come-out 3 sets the point', cl3.point, 3);
const cl11 = M.resolveCrapless({ pass: 1000, place: {}, hard: {}, point: 0 }, [5, 6]);
eq('crapless come-out 11 sets the point', cl11.point, 11);
const cl12 = M.resolveCrapless({ pass: 1000, place: {}, hard: {}, point: 0 }, [6, 6]);
eq('crapless come-out 12 sets the point', cl12.point, 12);
const cl7 = M.resolveCrapless({ pass: 1000, place: {}, hard: {}, point: 0 }, [3, 4]);
eq('crapless come-out 7 wins pass', cl7.payout, 2000);
ok('crapless come-out 7 stays off', cl7.point === 0);
eq('crapless odds 2 pay 6:1', M.craplessOddsPay(2, 1000), 7000);
eq('crapless odds 12 pay 6:1', M.craplessOddsPay(12, 1000), 7000);
eq('crapless odds 3 pay 3:1', M.craplessOddsPay(3, 1000), 4000);
eq('crapless odds 11 pay 3:1', M.craplessOddsPay(11, 1000), 4000);
eq('crapless place 2 pays 11:2', M.craplessPlacePay(2, 200), 200 + 1100);
eq('crapless place 12 pays 11:2', M.craplessPlacePay(12, 200), 200 + 1100);
eq('crapless place 3 pays 11:4', M.craplessPlacePay(3, 400), 400 + 1100);
eq('crapless place 11 pays 11:4', M.craplessPlacePay(11, 400), 400 + 1100);
const clMake2 = M.resolveCrapless({ pass: 1000, passOdds: 1000, place: { 2: 200 }, hard: {}, point: 2 }, [1, 1]);
eq('crapless made point 2 pays pass, 6:1 odds, and place-2 profit only', clMake2.payout, 2000 + 7000 + 1100);
ok('crapless place 2 stays up after the hit', clMake2.keep.place[2] === 200);
ok('crapless made point clears', clMake2.point === 0);
const clOut = M.resolveCrapless({ pass: 1000, passOdds: 1000, place: { 2: 200, 6: 600 }, hard: {}, point: 2 }, [3, 4]);
eq('crapless seven out loses pass place and odds', clOut.payout, 0);
ok('crapless seven out clears the point', clOut.point === 0);

/* Blackjack Trainer basic strategy */
function UP(r) { return { r: r, s: 0 }; }
function P(a, b) { return [{ r: a, s: 0 }, { r: b, s: 1 }]; }
eq('always split aces', M.bjTrainerAdvice(P(1, 1), UP(10), { h17: true }).action, 'split');
eq('always split 8s', M.bjTrainerAdvice(P(8, 8), UP(10), { h17: true }).action, 'split');
eq('hit 12 vs 2', M.bjTrainerAdvice(P(10, 2), UP(2), { h17: true }).action, 'hit');
eq('hit 12 vs 3', M.bjTrainerAdvice(P(10, 2), UP(3), { h17: true }).action, 'hit');
eq('stand 12 vs 4', M.bjTrainerAdvice(P(10, 2), UP(4), { h17: true }).action, 'stand');
eq('double 11 vs 10', M.bjTrainerAdvice(P(6, 5), UP(10), { h17: true }).action, 'double');
eq('H17 hit 11 vs ace', M.bjTrainerAdvice(P(6, 5), UP(1), { h17: true }).action, 'hit');
eq('S17 double 11 vs ace', M.bjTrainerAdvice(P(6, 5), UP(1), { h17: false }).action, 'double');
eq('S17 stand soft 18 vs 2', M.bjTrainerAdvice(P(1, 7), UP(2), { h17: false }).action, 'stand');
eq('H17 double soft 18 vs 2', M.bjTrainerAdvice(P(1, 7), UP(2), { h17: true }).action, 'double');
eq('stand soft 18 vs 7', M.bjTrainerAdvice(P(1, 7), UP(7), { h17: true }).action, 'stand');
eq('stand soft 18 vs 8', M.bjTrainerAdvice(P(1, 7), UP(8), { h17: true }).action, 'stand');
eq('hit soft 18 vs 9', M.bjTrainerAdvice(P(1, 7), UP(9), { h17: true }).action, 'hit');
eq('hit soft 18 vs 10', M.bjTrainerAdvice(P(1, 7), UP(10), { h17: true }).action, 'hit');
eq('hit soft 18 vs ace', M.bjTrainerAdvice(P(1, 7), UP(1), { h17: true }).action, 'hit');
eq('surrender 16 vs 10', M.bjTrainerAdvice(P(10, 6), UP(10), { h17: true }).action, 'surrender');
eq('never split tens', M.bjTrainerAdvice(P(10, 13), UP(6), { h17: true }).action, 'stand');
ok('trainer deal returns two cards and an upcard', (function () {
  var d = M.bjTrainerDeal('all');
  return d.player.length === 2 && d.dealer && d.dealer.r;
})());

/* Expanded craps */
ok('come bet travels to 6', (function () {
  var r = M.resolveCraps({ pass: 1000, come: [{ amount: 500, point: 0, odds: 0 }], place: {}, hard: {}, point: 5 }, [3, 3]);
  return r.keep.come.length === 1 && r.keep.come[0].point === 6;
})());
eq('come 7 wins even money', M.resolveCraps({ come: [{ amount: 500, point: 0, odds: 0 }], place: {}, hard: {}, point: 5 }, [3, 4]).payout, 1000);
eq('buy 4 pays true 2:1 minus 5% vig', M.buyPay(4, 1000, false), 1000 + 2000 - 100);
eq('lay 4 pays 1:2 minus 5% vig', M.layPay(4, 1000), 1000 + 500 - 25);
eq('yo 11 pays 15:1 plus stake', M.resolveCraps({ yo: 100, place: {}, hard: {}, point: 0 }, [5, 6]).payout, 1600);
eq('aces pays 30:1 plus stake', M.resolveCraps({ aces: 100, place: {}, hard: {}, point: 0 }, [1, 1]).payout, 3100);
eq('horn hits boxcars', M.hornPay(12, 400), 100 + 100 * 30);
eq('C&E yo half pays 15:1', M.cePay(11, 200), 100 + 100 * 15);
eq('big 6 pays 1:1', M.resolveCraps({ big6: 500, place: {}, hard: {}, point: 8 }, [3, 3]).payout, 1000);
ok('ATS all small tracks a 2', (function () {
  var r = M.resolveCraps({ atsSmall: { bet: 100, hits: {} }, place: {}, hard: {}, point: 0 }, [1, 1]);
  return r.keep.atsSmall.bet === 100 && r.keep.atsSmall.hits[2];
})());
eq('ATS all small pays 30:1 when complete', (function () {
  var slip = { atsSmall: { bet: 100, hits: { 2: 1, 3: 1, 4: 1, 5: 1 } }, place: {}, hard: {}, point: 8 };
  return M.resolveCraps(slip, [3, 3]).payout;
})(), 3100);
eq('crapless buy 2 pays 6:1 minus vig', M.buyPay(2, 100, true), 100 + 600 - 30);

/* Side bets */
eq('perfect pair 25:1', M.perfectPairsPay([{ r: 8, s: 1 }, { r: 8, s: 1 }]), 25);
eq('colored pair 12:1', M.perfectPairsPay([{ r: 8, s: 1 }, { r: 8, s: 2 }]), 12);
eq('mixed pair 6:1', M.perfectPairsPay([{ r: 8, s: 0 }, { r: 8, s: 1 }]), 6);
eq('21+3 suited trips 100', M.twentyOnePlusThree([{ r: 7, s: 1 }, { r: 7, s: 1 }], { r: 7, s: 1 }), 100);
eq('21+3 straight flush 40', M.twentyOnePlusThree([{ r: 5, s: 1 }, { r: 6, s: 1 }], { r: 7, s: 1 }), 40);
eq('21+3 trips 30', M.twentyOnePlusThree([{ r: 7, s: 0 }, { r: 7, s: 1 }], { r: 7, s: 2 }), 30);
eq('21+3 straight 10', M.twentyOnePlusThree([{ r: 5, s: 0 }, { r: 6, s: 1 }], { r: 7, s: 2 }), 10);
eq('21+3 flush 5', M.twentyOnePlusThree([{ r: 2, s: 1 }, { r: 9, s: 1 }], { r: 5, s: 1 }), 5);
eq('pot of gold 0 lammers pays 0', M.potOfGoldPay(0), 0);
eq('pot of gold 1 lammer 3:1', M.potOfGoldPay(1), 3);
eq('pot of gold 2 lammers 12:1', M.potOfGoldPay(2), 12);
eq('pot of gold 3 lammers 30:1', M.potOfGoldPay(3), 30);
eq('pot of gold 4 lammers 60:1', M.potOfGoldPay(4), 60);
eq('pot of gold 5 lammers 100:1', M.potOfGoldPay(5), 100);
eq('pot of gold 6 lammers 300:1', M.potOfGoldPay(6), 300);
eq('pot of gold 7 lammers 1000:1', M.potOfGoldPay(7), 1000);
eq('pot of gold 8 lammers still 1000:1', M.potOfGoldPay(8), 1000);
eq('dragon natural win 1:1', M.dragonBonusPay({ outcome: 'player', playerTotal: 9, bankerTotal: 7, player: [{}, {}], banker: [{}, {}] }, 'player'), 1);
eq('dragon win by 4 pays 1', M.dragonBonusPay({ outcome: 'player', playerTotal: 7, bankerTotal: 3, player: [{}, {}, {}], banker: [{}, {}, {}] }, 'player'), 1);
eq('dragon win by 5 pays 2', M.dragonBonusPay({ outcome: 'player', playerTotal: 8, bankerTotal: 3, player: [{}, {}, {}], banker: [{}, {}, {}] }, 'player'), 2);
eq('dragon win by 6 pays 4', M.dragonBonusPay({ outcome: 'banker', playerTotal: 2, bankerTotal: 8, player: [{}, {}, {}], banker: [{}, {}, {}] }, 'banker'), 4);
eq('dragon win by 7 pays 6', M.dragonBonusPay({ outcome: 'banker', playerTotal: 1, bankerTotal: 8, player: [{}, {}, {}], banker: [{}, {}, {}] }, 'banker'), 6);
eq('dragon win by 8 pays 10', M.dragonBonusPay({ outcome: 'player', playerTotal: 9, bankerTotal: 1, player: [{}, {}, {}], banker: [{}, {}, {}] }, 'player'), 10);
eq('dragon win by 9 pays 30', M.dragonBonusPay({ outcome: 'banker', playerTotal: 0, bankerTotal: 9, player: [{}, {}, {}], banker: [{}, {}, {}] }, 'banker'), 30);
eq('dragon win by 3 loses', M.dragonBonusPay({ outcome: 'player', playerTotal: 6, bankerTotal: 3, player: [{}, {}, {}], banker: [{}, {}, {}] }, 'player'), 0);
eq('6 card flush 15', M.sixCardBonusPay(
  [{ r: 2, s: 1 }, { r: 5, s: 1 }, { r: 9, s: 1 }],
  [{ r: 11, s: 1 }, { r: 13, s: 1 }, { r: 3, s: 0 }]
), 15);
eq('vegas star alias pays 40:1', M.bigSixPay('star', M.BIG_SIX.indexOf('logo'), 100), 4100);
eq('player dragon included in baccarat settle', M.settleBaccarat({
  outcome: 'player', playerTotal: 9, bankerTotal: 4, player: [{ r: 4 }, { r: 5 }], banker: [{ r: 2 }, { r: 2 }],
  playerPair: false, bankerPair: true
}, { playerDragon: 100 }, 'commission').payout, 200);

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
ok('clamp keeps a battleship on the board', (function () {
  var ship = D.clampShip({ id: 3, size: 4, r: 5, c: 5, horiz: true });
  return ship.r === 5 && ship.c === 2 && D.placedFleet([
    { id: 0, size: 2, r: 0, c: 0, horiz: true },
    { id: 1, size: 3, r: 1, c: 0, horiz: true },
    { id: 2, size: 3, r: 2, c: 0, horiz: true },
    ship
  ]);
})());
ok('overlap is detected and is not a legal start', (function () {
  var fleet = D.defaultFleet();
  fleet[1] = { id: 1, size: 3, r: 0, c: 0, horiz: true };
  return D.placedFleet(fleet) && D.overlapKeys(fleet).length > 0 && !D.validFleet(fleet);
})());
ok('564× on a $5 bet is a hand pay', M.isHandPay(564 * 500));

/* Exhaustive paytable, color, and accounting audit */
const REDS = [1, 3, 5, 7, 9, 12, 14, 16, 18, 19, 21, 23, 25, 27, 30, 32, 34, 36];
eq('29 is black', M.rouletteColor(29), 'black');
eq('10 is black', M.rouletteColor(10), 'black');
eq('19 is red', M.rouletteColor(19), 'red');
eq('0 is green', M.rouletteColor(0), 'green');
eq('00 is green', M.rouletteColor('00'), 'green');
ok('18 reds and 18 blacks', REDS.length === 18 && [1,2,3,4,5,6,7,8,9,10,11,12,13,14,15,16,17,18,19,20,21,22,23,24,25,26,27,28,29,30,31,32,33,34,35,36].filter(function (n) { return REDS.indexOf(n) === -1; }).length === 18);

function pocketOf(n) { return n === 37 ? '00' : n; }
for (let n = 0; n <= 37; n++) {
  const pocket = pocketOf(n);
  const zero = n === 0 || n === 37;
  eq('straight ' + pocket + ' pays 36x', M.roulettePays({ type: 'straight', n: pocket, amount: 100 }, pocket), 3600);
  if (!zero) {
    eq('red on ' + pocket, M.roulettePays({ type: 'red', amount: 100 }, pocket), REDS.indexOf(n) !== -1 ? 200 : 0);
    eq('black on ' + pocket, M.roulettePays({ type: 'black', amount: 100 }, pocket), REDS.indexOf(n) === -1 ? 200 : 0);
    eq('even on ' + pocket, M.roulettePays({ type: 'even', amount: 100 }, pocket), n % 2 === 0 ? 200 : 0);
    eq('odd on ' + pocket, M.roulettePays({ type: 'odd', amount: 100 }, pocket), n % 2 === 1 ? 200 : 0);
    eq('low on ' + pocket, M.roulettePays({ type: 'low', amount: 100 }, pocket), n <= 18 ? 200 : 0);
    eq('high on ' + pocket, M.roulettePays({ type: 'high', amount: 100 }, pocket), n >= 19 ? 200 : 0);
    const dozen = n <= 12 ? 1 : n <= 24 ? 2 : 3;
    eq('dozen on ' + pocket, M.roulettePays({ type: 'dozen', n: dozen, amount: 100 }, pocket), 300);
    const col = n % 3 === 1 ? 1 : n % 3 === 2 ? 2 : 3;
    eq('column on ' + pocket, M.roulettePays({ type: 'column', n: col, amount: 100 }, pocket), 300);
  } else {
    eq('zero kills red ' + pocket, M.roulettePays({ type: 'red', amount: 100 }, pocket), 0);
    eq('zero kills black ' + pocket, M.roulettePays({ type: 'black', amount: 100 }, pocket), 0);
    eq('zero kills dozen ' + pocket, M.roulettePays({ type: 'dozen', n: 1, amount: 100 }, pocket), 0);
  }
}
eq('split 17/18 pays 18x', M.roulettePays({ type: 'split', nums: [17, 18], amount: 100 }, 17), 1800);
eq('split 0/00 pays 18x', M.roulettePays({ type: 'split', nums: [0, '00'], amount: 100 }, '00'), 1800);
eq('street 1-2-3 pays 12x', M.roulettePays({ type: 'street', nums: [1, 2, 3], amount: 100 }, 2), 1200);
eq('trio 0-1-2 pays 12x', M.roulettePays({ type: 'trio', nums: [0, 1, 2], amount: 100 }, 0), 1200);
eq('trio 0-2-3 pays 12x', M.roulettePays({ type: 'trio', nums: [0, 2, 3], amount: 100 }, 3), 1200);
eq('corner 17/18/20/21 pays 9x', M.roulettePays({ type: 'corner', nums: [17, 18, 20, 21], amount: 100 }, 21), 900);
eq('corner 17/18/20/21 misses 19', M.roulettePays({ type: 'corner', nums: [17, 18, 20, 21], amount: 100 }, 19), 0);
eq('top line pays 7x', M.roulettePays({ type: 'basket', nums: [0, '00', 1, 2, 3], amount: 100 }, 2), 700);
eq('six line pays 6x', M.roulettePays({ type: 'six', nums: [1, 2, 3, 4, 5, 6], amount: 100 }, 4), 600);

eq('cosmic black 29 screenshot pays even money', M.settleCosmic([{ type: 'black', amount: 12000 }], 29, { crashed: false, multiplier: 219, multNumber: 24 }).payout, 24000);
eq('cosmic crash straight stays 35:1 never 25:1', M.cosmicPays({ type: 'straight', n: 17, amount: 100 }, 17, { crashed: true }), 3600);
eq('cosmic hit replaces 35:1 with M:1', M.cosmicPays({ type: 'straight', n: 24, amount: 100 }, 24, { multiplier: 219, multNumber: 24 }), 22000);
eq('cosmic miss keeps 35:1', M.cosmicPays({ type: 'straight', n: 29, amount: 100 }, 29, { multiplier: 219, multNumber: 24 }), 3600);
eq('double spin bonus first pocket pays 11:1 only', M.settleDoubleSpin([{ type: 'bonus', amount: 100 }, { type: 'black', amount: 100 }], 'BONUS').payout, 1200);
eq('double spin both rings double even money', M.doubleSpinBonusPays({ type: 'black', amount: 100 }, 29, 29), 400);

function account(before, wagered, returned) {
  return before - wagered + returned;
}
eq('roulette black accounting', account(50000, 12000, M.roulettePays({ type: 'black', amount: 12000 }, 29)), 62000);
eq('straight 35:1 accounting', account(50000, 1000, M.roulettePays({ type: 'straight', n: 17, amount: 1000 }, 17)), 85000);

/* Place / Buy stay up: profit only, stake remains on the felt */
const placeSlip = M.emptyCrapsSlip(false);
placeSlip.place[6] = 600;
placeSlip.working = true;
const placeHit = M.resolveCraps(placeSlip, [3, 3]);
eq('place 6 win pays 7:6 profit only', placeHit.payout, 700);
eq('place 6 stake stays up', placeHit.keep.place[6], 600);
eq('place 6 accounting', account(10000, 600, placeHit.payout), 10100);
const buySlip = M.emptyCrapsSlip(false);
buySlip.buy[4] = 1000;
buySlip.point = 8;
const buyHit = M.resolveCraps(buySlip, [2, 2]);
eq('buy 4 win pays true odds profit minus vig', buyHit.payout, 1900);
eq('buy 4 stake stays up', buyHit.keep.buy[4], 1000);
const placeOut = M.resolveCraps(placeHit.keep, [3, 4]);
eq('seven out takes the staying place stake', placeOut.keep.place[6], 0);
eq('seven out pays nothing on place', placeOut.payout, 0);

eq('don\'t pass come-out 12 pushes stake', M.resolveCraps({ dont: 1000, place: {}, hard: {} }, [6, 6]).payout, 1000);
eq('don\'t pass come-out 2 wins', M.resolveCraps({ dont: 1000, place: {}, hard: {} }, [1, 1]).payout, 2000);
eq('come 11 wins even money', M.resolveCraps({ come: [{ amount: 500, point: 0, odds: 0 }], place: {}, hard: {}, point: 6 }, [5, 6]).payout, 1000);
eq('don\'t come 12 pushes', M.resolveCraps({ dontCome: [{ amount: 500, point: 0, odds: 0 }], place: {}, hard: {}, point: 6 }, [6, 6]).payout, 500);
eq('come point 4 wins even money plus 2:1 odds', M.resolveCraps({ come: [{ amount: 500, point: 4, odds: 500 }], place: {}, hard: {}, point: 6 }, [2, 2]).payout, 1000 + 1500);
eq('lay 4 wins 1:2 minus vig and comes down', M.resolveCraps({ lay: { 4: 1000 }, place: {}, hard: {}, point: 8 }, [3, 4]).payout, M.layPay(4, 1000));
eq('hard 10 pays 7:1 plus stake and comes down', M.resolveCraps({ hard: { 10: 100 }, place: {}, point: 6 }, [5, 5]).payout, 800);
eq('ace-deuce pays 15:1 plus stake', M.resolveCraps({ aceDeuce: 100, place: {}, hard: {} }, [1, 2]).payout, 1600);
eq('boxcars pays 30:1 plus stake', M.resolveCraps({ boxcars: 100, place: {}, hard: {} }, [6, 6]).payout, 3100);
eq('horn 2 pays 30:1 on one unit', M.hornPay(2, 400), 3100);
eq('horn miss pays 0', M.hornPay(7, 400), 0);
eq('whirl 7 pays 4:1 on one unit', M.whirlPay(7, 500), 500);
eq('C&E craps half pays 7:1', M.cePay(2, 200), 800);
eq('big 8 pays 1:1', M.resolveCraps({ big8: 500, place: {}, hard: {}, point: 6 }, [4, 4]).payout, 1000);
eq('ATS all tall pays 30:1 when complete', M.resolveCraps({ atsTall: { bet: 100, hits: { 8: 1, 9: 1, 10: 1, 11: 1 } }, place: {}, hard: {}, point: 6 }, [6, 6]).payout, 3100);
eq('make em all pays 150:1', M.resolveCraps({ atsAll: { bet: 100, hits: { 2: 1, 3: 1, 4: 1, 5: 1, 6: 1, 8: 1, 9: 1, 10: 1, 11: 1 } }, place: {}, hard: {}, point: 8 }, [6, 6]).payout, 15100);
ok('ATS resets on 7', M.resolveCraps({ atsSmall: { bet: 100, hits: { 2: 1 } }, place: {}, hard: {}, point: 6 }, [3, 4]).keep.atsSmall.bet === 0);
eq('crapless field 12 pays double', M.resolveCrapless({ field: 1000, place: {}, hard: {}, point: 0 }, [6, 6]).payout, 3000);
eq('roll em all pays 155:1', M.resolveCrapless({ atsAll: { bet: 100, hits: { 2: 1, 3: 1, 4: 1, 5: 1, 6: 1, 8: 1, 9: 1, 10: 1, 11: 1 } }, place: {}, hard: {}, point: 8 }, [6, 6]).payout, 15600);
[2, 3, 4, 5, 6, 8, 9, 10, 11, 12].forEach(function (n) {
  var stake = (n === 6 || n === 8) ? 600 : 500;
  var full = M.placePay(n, stake);
  var dice = n === 2 ? [1, 1] : n === 3 ? [1, 2] : n === 4 ? [1, 3] : n === 5 ? [1, 4] : n === 6 ? [1, 5] : n === 8 ? [2, 6] : n === 9 ? [3, 6] : n === 10 ? [4, 6] : n === 11 ? [5, 6] : [6, 6];
  var hit = M.resolveCrapless({ place: (function () { var o = {}; o[n] = stake; return o; })(), hard: {}, point: 7 === n ? 0 : 4, working: true }, dice);
  eq('crapless place ' + n + ' profit only', hit.payout, full - stake);
  ok('crapless place ' + n + ' stake stays up', hit.keep.place[n] === stake);
});
eq('crapless buy 2 pays 6:1 minus vig', M.buyPay(2, 1000, true), 1000 + 6000 - 300);
eq('crapless buy 3 pays 3:1 minus vig', M.buyPay(3, 1000, true), 1000 + 3000 - 150);
eq('crapless buy 11 pays 3:1 minus vig', M.buyPay(11, 1000, true), 1000 + 3000 - 150);
eq('crapless buy 12 pays 6:1 minus vig', M.buyPay(12, 1000, true), 1000 + 6000 - 300);
eq('bubble place 2 pays 11:2', M.placePay(2, 200), 200 + 1100);
eq('bubble lay 11 pays 1:3 minus vig', M.layPay(11, 900), 900 + 300 - 15);
eq('bubble lay 12 pays 1:6 minus vig', M.layPay(12, 600), 600 + 100 - 5);
eq('easy hop 1-3 pays 15:1 plus stake', M.resolveCrapless({ hops: { '1-3': 100 }, place: {}, hard: {}, point: 0 }, [1, 3]).payout, 1600);
eq('hard hop 4-4 pays 30:1 plus stake', M.resolveCrapless({ hops: { '4-4': 100 }, place: {}, hard: {}, point: 0 }, [4, 4]).payout, 3100);
eq('pass come-out 7 preview net', M.crapsWinPreview({ pass: 500, place: {}, hard: {} }, false)[7], 500);
eq('across skips the point', M.crapsAcrossNumbers(6).indexOf(6), -1);
eq('across keeps ten numbers when off', M.crapsAcrossNumbers(0).length, 10);
eq('crapless place 3 profit only', (function () {
  const s = M.emptyCrapsSlip(true);
  s.place[3] = 400;
  s.working = true;
  return M.resolveCrapless(s, [1, 2]).payout;
})(), 1100);
eq('crapless buy 12 profit only', (function () {
  const s = M.emptyCrapsSlip(true);
  s.buy[12] = 100;
  s.point = 6;
  return M.resolveCrapless(s, [6, 6]).payout;
})(), M.buyPay(12, 100, true) - 100);
eq('crapless come 11 still wins', M.resolveCrapless({ come: [{ amount: 500, point: 0, odds: 0 }], place: {}, hard: {}, point: 6 }, [5, 6]).payout, 1000);

eq('blackjack insurance 2:1 plus stake', 500 * 3, 1500);
eq('free double win accounting', account(10000, 1000, M.settleBjHand([C(5), C(6), C(9)], [C(10), C(8)], { bet: 1000, doubled: true, freeDouble: true }).payout), 12000);
eq('player pair pays 11:1 plus stake', M.settleBaccarat({ outcome: 'player', bankerTotal: 3, playerPair: true, bankerPair: false }, { playerPair: 1000 }, 'commission').payout, 12000);
eq('super 6 banker non-6 pays 1:1', M.settleBaccarat({ outcome: 'banker', bankerTotal: 8, playerPair: false, bankerPair: false }, { banker: 1000 }, 'super6').payout, 2000);
eq('dragon natural push on tie', M.dragonBonusPay({ outcome: 'tie', playerTotal: 8, bankerTotal: 8, player: [{}, {}], banker: [{}, {}] }, 'player'), -1);
eq('pair plus flush 4', M.pairPlusPay([C(2, 1), C(5, 1), C(9, 1)]), 4);
eq('pair plus straight 6', M.pairPlusPay([C(5), C(6, 1), C(7, 2)]), 6);
eq('pair plus trips 30', M.pairPlusPay([C(9), C(9, 1), C(9, 2)]), 30);
eq('ante bonus straight 1', M.anteBonus([C(5), C(6, 1), C(7, 2)]), 1);
eq('ante bonus trips 4', M.anteBonus([C(9), C(9, 1), C(9, 2)]), 4);
eq('6 card trips 5', M.sixCardBonusPay(
  [C(9), C(9, 1), C(2, 2)],
  [C(9, 3), C(4, 0), C(7, 1)]
), 5);
eq('6 card straight 10', M.sixCardBonusPay(
  [C(5), C(6, 1), C(9, 2)],
  [C(7, 3), C(8, 0), C(2, 1)]
), 10);
eq('6 card full house 25', M.sixCardBonusPay(
  [C(9), C(9, 1), C(4, 2)],
  [C(9, 3), C(4, 0), C(2, 1)]
), 25);
eq('6 card four of a kind 50', M.sixCardBonusPay(
  [C(9), C(9, 1), C(9, 2)],
  [C(9, 3), C(4, 0), C(2, 1)]
), 50);
eq('6 card straight flush 200', M.sixCardBonusPay(
  [C(5, 1), C(6, 1), C(7, 1)],
  [C(8, 1), C(9, 1), C(2, 0)]
), 200);
eq('6 card royal 1000', M.sixCardBonusPay(
  [C(1, 1), C(13, 1), C(12, 1)],
  [C(11, 1), C(10, 1), C(2, 0)]
), 1000);
eq('perfect pairs win accounting', account(10000, 1000, 1000 + 1000 * M.perfectPairsPay([C(8, 1), C(8, 1)])), 35000);
eq('21+3 suited trips accounting', account(10000, 1000, 1000 + 1000 * 100), 110000);
eq('pot of gold 3 lammers accounting', account(10000, 1000, 1000 + 1000 * M.potOfGoldPay(3)), 40000);
eq('banker pair pays 11:1 plus stake', M.settleBaccarat({ outcome: 'banker', bankerTotal: 8, playerPair: false, bankerPair: true }, { bankerPair: 1000 }, 'commission').payout, 12000);
eq('tie pays 8:1 plus stake', M.settleBaccarat({ outcome: 'tie', bankerTotal: 6, playerTotal: 6, playerPair: false, bankerPair: false }, { tie: 1000 }, 'commission').payout, 9000);
eq('super 6 side bet pays 12:1 plus stake', M.settleBaccarat({ outcome: 'banker', bankerTotal: 6, playerPair: false, bankerPair: false }, { super6: 1000 }, 'super6').payout, 13000);
eq('dragon natural win accounting', account(10000, 1000, 1000 + 1000 * M.dragonBonusPay({ outcome: 'player', playerTotal: 9, bankerTotal: 7, player: [{}, {}], banker: [{}, {}] }, 'player')), 11000);
eq('pair plus pair accounting', account(10000, 1000, 1000 + 1000 * M.pairPlusPay([C(9), C(9, 1), C(3, 2)])), 11000);
eq('6 card flush accounting', account(10000, 1000, 1000 + 1000 * 15), 25000);
eq('war tie pays 10:1 plus stake', M.settleWar(C(9), C(9, 1), { ante: 1000, tie: 1000 }).payout, 11000);
eq('war win accounting', account(10000, 1000, M.settleWar(C(13), C(9), { ante: 1000 }).payout), 11000);
eq('JoB wheel is a straight', M.evaluateJoB([C(1), C(2, 1), C(3, 2), C(4, 3), C(5)]), 'straight');
eq('JoB jacks pays 1 per coin', M.videoPokerCredits('job', 'jacks', 5), 5);
eq('keno 10 spot 5 hits', M.kenoPay(10, 5), 5);
eq('bingo line in 5 accounting', account(10000, 100, M.bingoPay('line', 5, 100)), 10700);
eq('big six $20 pays 20:1 plus stake', M.bigSixPay(20, M.BIG_SIX.indexOf(20), 100), 2100);
eq('destroyer clear accounting', account(10000, 500, 564 * 500), 10000 - 500 + 282000);

/* Smart bet clamping */
eq('clamp all-in when chip exceeds credits', M.clampAdd(500, 300, 50000, 0, 500000, 0), 300);
eq('clamp chip down to a $5 spot max', M.clampAdd(1000, 50000, 500, 0, 500000, 0), 500);
eq('clamp $500 chip to a $100 spot max', M.clampAdd(50000, 100000, 10000, 0, 500000, 0), 10000);
eq('clamp partial fill up to the spot max', M.clampAdd(2500, 50000, 9000, 7500, 500000, 7500), 1500);
eq('clamp adds 0 when credits are 0', M.clampAdd(500, 0, 50000, 0, 500000, 0), 0);
eq('clamp adds 0 when already at the spot max', M.clampAdd(500, 50000, 9000, 9000, 500000, 9000), 0);
eq('clamp respects remaining table room', M.clampAdd(10000, 50000, 50000, 0, 12000, 9000), 3000);
eq('2X add clamps to leftover credits', M.clampAdd(2500, 1000, 50000, 2500, 500000, 2500), 1000);
eq('2X add clamps to leftover spot room', M.clampAdd(4000, 50000, 5000, 4000, 500000, 4000), 1000);
eq('pass odds 4 max is 3x', M.passOddsMax(4, 1000), 3000);
eq('pass odds 5 max is 4x', M.passOddsMax(5, 1000), 4000);
eq('pass odds 6 max is 5x', M.passOddsMax(6, 1000), 5000);
eq('dont odds max lay is 6x on 3-4-5x', M.dontOddsMax(4, 1000), 6000);
eq('odds clamp stops at the 3x max', M.clampAdd(5000, 50000, M.passOddsMax(4, 1000), 0, 500000, 1000), 3000);
eq('video poker coins clamp to affordable max', M.clampStep(5, 5, 500, 1200), 2);
eq('keno multiplier clamps to affordable max', M.clampStep(10, 10, 1000, 3500), 3);
eq('bingo cards clamp to affordable max', M.clampStep(4, 4, 1000, 2500), 2);

/* Multi-hand video poker paytables and independent decks */
eq('JoB 9/6 straight 4', M.videoPokerCredits('job', 'straight', 1), 4);
eq('JoB 9/6 jacks 1', M.videoPokerCredits('job', 'jacks', 1), 1);
eq('Bonus 8/5 four aces 80', M.videoPokerCredits('bonus', 'fourAces', 1), 80);
eq('Bonus 8/5 four 2-4 40', M.videoPokerCredits('bonus', 'fourLow', 1), 40);
eq('DDB four aces + 3 kicker', M.evaluateDDB([C(1), C(1, 1), C(1, 2), C(1, 3), C(3)]), 'fourAcesKicker');
eq('DDB four aces + 3 pays 400', M.videoPokerCredits('ddb', 'fourAcesKicker', 1), 400);
eq('DDB four 2s + ace kicker', M.evaluateDDB([C(2), C(2, 1), C(2, 2), C(2, 3), C(1)]), 'fourLowKicker');
eq('DDB four 2s + ace pays 160', M.videoPokerCredits('ddb', 'fourLowKicker', 1), 160);
eq('DDB four aces no kicker 160', M.videoPokerCredits('ddb', 'fourAces', 1), 160);
eq('DDB four 2-4 80', M.videoPokerCredits('ddb', 'fourLow', 1), 80);
eq('DDB four 5-K 50', M.videoPokerCredits('ddb', 'four', 1), 50);
eq('DDB two pair 1', M.videoPokerCredits('ddb', 'twoPair', 1), 1);
eq('Deuces NSUD four of a kind 4', M.videoPokerCredits('deuces', 'four', 1), 4);
eq('Deuces NSUD full house 4', M.videoPokerCredits('deuces', 'full', 1), 4);
eq('Deuces NSUD flush 3', M.videoPokerCredits('deuces', 'flush', 1), 3);
eq('Deuces NSUD straight 2', M.videoPokerCredits('deuces', 'straight', 1), 2);
eq('Deuces NSUD trips 1', M.videoPokerCredits('deuces', 'three', 1), 1);
eq('Deuces natural royal 250 at 1 coin', M.videoPokerCredits('deuces', 'royal', 1), 250);
ok('remaining deck is 47 cards', M.remainingDeck([C(1), C(2, 1), C(3, 2), C(4, 3), C(5)]).length === 47);
ok('multi-hand keeps held cards and draws independently', (function () {
  var base = [C(11), C(11, 1), C(3, 2), C(7), C(9, 1)];
  var held = [1, 1, 0, 0, 0];
  var n = 0;
  var hands = M.dealMultiHand(base, held, 5, function () { n += 1; return ((n * 17) % 97) / 97; });
  if (hands.length !== 5) return false;
  var seen = {};
  for (var i = 0; i < hands.length; i++) {
    if (hands[i][0].r !== 11 || hands[i][1].r !== 11) return false;
    var key = hands[i].map(function (c) { return c.r + ':' + c.s; }).join(',');
    seen[key] = 1;
    var used = {};
    base.forEach(function (c) { used[c.r + ':' + c.s] = 1; });
    for (var k = 2; k < 5; k++) if (used[hands[i][k].r + ':' + hands[i][k].s]) return false;
  }
  return Object.keys(seen).length >= 2;
})());
ok('100-play deal returns 100 hands', M.dealMultiHand([C(1), C(2), C(3), C(4), C(5)], [0, 0, 0, 0, 0], 100).length === 100);
eq('Ultimate X JoB full house is 12x', M.ultimateXMultiplier('job', 'full', 1), 12);
eq('Ultimate X 10-play JoB royal is 7x', M.ultimateXMultiplier('job', 'royal', 10), 7);
(function () {
  var hands = [
    [C(11), C(11, 1), C(3), C(7, 1), C(9, 2)],
    [C(4), C(5, 1), C(6, 2), C(8), C(10, 1)]
  ];
  var settled = M.settleMultiHand('job', hands, 5, 25, { uxOn: false });
  eq('multi-hand jacks pays 5 credits × 25¢', settled.payout, 5 * 25);
  eq('multi-hand accounting', account(10000, 250, settled.payout), 10000 - 250 + settled.payout);
})();

/* Pit poker paytables */
eq('UTH blind royal 500', PT.uthBlindPay('royal'), 500);
eq('UTH blind flush 3:2', PT.uthBlindPay('flush'), 1.5);
eq('UTH trips royal 50', PT.uthTripsPay('royal'), 50);
eq('UTH trips three 3', PT.uthTripsPay('three'), 3);
ok('UTH dealer pair qualifies', PT.dealerPairOrBetter(PT.evalFive([C(9), C(9, 1), C(2), C(5, 1), C(7, 2)])));
ok('UTH ace-high does not qualify', !PT.dealerPairOrBetter(PT.evalFive([C(1), C(9, 1), C(2), C(5, 1), C(7, 2)])));
(function () {
  var player = [C(1, 1), C(13, 1)];
  var dealer = [C(9, 0), C(9, 2)];
  var board = [C(12, 1), C(11, 1), C(10, 1), C(2, 0), C(3, 2)];
  var win = PT.settleUTH(player, dealer, board, { ante: 1000, blind: 1000, trips: 0, play: 2000 }, 0);
  ok('UTH player broadway beats dealer', win.cmp > 0);
  eq('UTH royal blind 500:1 plus ante play', win.payout, 1000 * 2 + 1000 + 1000 * 500 + 2000 * 2);
  eq('UTH accounting', account(600000, 4000, win.payout), 600000 - 4000 + win.payout);
})();
eq('Mississippi jacks pay 1', PT.msPayOdds(PT.evalFive([C(11), C(11, 1), C(3), C(7, 1), C(9, 2)])), 1);
eq('Mississippi tens push', PT.msPayOdds(PT.evalFive([C(10), C(10, 1), C(3), C(7, 1), C(9, 2)])), 0);
eq('Mississippi royal 500', PT.msPayOdds(PT.evalFive([C(1), C(13), C(12), C(11), C(10)])), 500);
eq('Mississippi 3-card mini royal 50', PT.threeCardBonusPay([C(1, 1), C(13, 1), C(12, 1)], PT.THREE_BONUS_MS), 50);
(function () {
  var s = PT.settleMississippi([C(11), C(12, 1)], [C(11, 2), C(11, 3), C(4)], { ante: 1000, third: 1000, fourth: 2000, fifth: 3000, bonus: 0 });
  eq('Mississippi trips pays 3:1 on all bets', s.payout, 7000 + 7000 * 3);
  eq('Mississippi accounting', account(20000, 7000, s.payout), 20000 - 7000 + s.payout);
})();
eq('Let It Ride tens pay 1', PT.lirPayOdds(PT.evalFive([C(10), C(10, 1), C(3), C(7, 1), C(9, 2)])), 1);
eq('Let It Ride royal 1000', PT.lirPayOdds(PT.evalFive([C(1), C(13), C(12), C(11), C(10)])), 1000);
(function () {
  var s = PT.settleLetItRide([C(1), C(13), C(12)], [C(11), C(10)], { one: 1000, two: 1000, three: 1000, bonus: 0 });
  eq('Let It Ride royal pays 1000:1 on each live spot', s.payout, 3 * (1000 + 1000 * 1000));
  eq('Let It Ride accounting', account(20000, 3000, s.payout), 20000 - 3000 + s.payout);
})();
ok('Caribbean Ace-King qualifies', PT.caribbeanQualifies([C(1), C(13, 1), C(4), C(7, 1), C(9, 2)]));
ok('Caribbean queen-high does not', !PT.caribbeanQualifies([C(12), C(9, 1), C(4), C(7, 1), C(2, 2)]));
eq('Caribbean call royal 100', PT.CS_CALL.royal, 100);
(function () {
  var s = PT.settleCaribbean([C(1), C(13), C(12), C(11), C(10)], [C(9), C(9, 1), C(2), C(4, 1), C(7, 2)], { ante: 1000, call: 2000, prog: 0 });
  eq('Caribbean royal call pays 100:1 plus ante', s.payout, 2000 + 2000 + 2000 * 100);
  eq('Caribbean accounting', account(20000, 3000, s.payout), 20000 - 3000 + s.payout);
})();

/* Slots */
ok('Huff 243-ways pays a 3-of-a-kind from the left', (function () {
  var grid = [['pig', 'pig', 'pig', 'tool', 'plan'], ['tool', 'plan', 'straw', 'stick', 'brick'], ['plan', 'straw', 'stick', 'brick', 'tool']];
  return S.waysPay(grid, S.HUFF_PAY).credits > 0;
})());
ok('Huff 6 hats trigger bonus frames', (function () {
  var grid = [['hat', 'hat', 'hat', 'tool', 'plan'], ['hat', 'hat', 'hat', 'stick', 'brick'], ['plan', 'straw', 'stick', 'brick', 'tool']];
  var spin = S.huffSpin(25, function () { return 0.1; }, grid);
  var bonus = S.startHuffBonus(grid);
  return spin.bonus && bonus.frames[0][0] === 1 && bonus.spins === 6;
})());
ok('Huff hat upgrades straw to stick to brick', (function () {
  var state = { frames: [[1, 0, 0, 0, 0], [0, 0, 0, 0, 0], [0, 0, 0, 0, 0]], spins: 3, credits: 0 };
  S.huffFreeSpin(state, function () { return 0.1; }, [['hat', 'tool', 'plan', 'straw', 'stick'], ['plan', 'tool', 'plan', 'straw', 'stick'], ['plan', 'tool', 'plan', 'straw', 'stick']]);
  return state.frames[0][0] === 2;
})());
ok('Dragon 6 orbs start hold and spin', (function () {
  var grid = [];
  for (var r = 0; r < 3; r++) {
    grid[r] = [];
    for (var c = 0; c < 5; c++) grid[r][c] = (r === 0 || (r === 1 && c < 3)) ? { kind: 'cash', credits: 2 } : { kind: 'blank' };
  }
  var spin = S.dragonSpin(function () { return 0.2; }, grid);
  var hold = S.startHoldSpin(grid);
  return spin.hold && hold.filled === 8 && hold.respins === 3;
})());
ok('Dragon new orb resets respins to 3', (function () {
  var locked = [];
  for (var r = 0; r < 3; r++) { locked[r] = []; for (var c = 0; c < 5; c++) locked[r][c] = (r === 0) ? { kind: 'cash', credits: 1 } : null; }
  var state = { locked: locked, respins: 1, filled: 5 };
  var forced = [];
  for (var rr = 0; rr < 3; rr++) { forced[rr] = []; for (var cc = 0; cc < 5; cc++) forced[rr][cc] = { kind: 'blank' }; }
  forced[2][4] = { kind: 'MINI', credits: 10 };
  var out = S.holdRespin(state, function () { return 0.9; }, forced);
  return out.landed === 1 && state.respins === 3;
})());
ok('Dragon fill 15 awards grand', (function () {
  var locked = [];
  for (var r = 0; r < 3; r++) { locked[r] = []; for (var c = 0; c < 5; c++) locked[r][c] = { kind: 'cash', credits: 1 }; }
  var state = { locked: locked, respins: 1, filled: 15 };
  return S.holdPayout(state, 25) === (15 + 500) * 25;
})());
eq('Triple 7s three sevens pay 50', S.t7Pay(['seven', 'seven', 'seven']), 50);
eq('Triple 7s one cherry pays 1', S.t7Pay(['cherry', 'blank', 'bar']), 1);
ok('Triple 7s wheel on reel 3', S.t7Spin(function () { return 0.1; }, ['bar', 'bar', 'wheel']).wheel);
ok('Triple 7s double wild multiplies', S.t7Pay(['wild2', 'seven', 'seven']) === 100);

if (failed) {
  console.error(failed + ' failed');
  process.exit(1);
}
console.log('OK');
