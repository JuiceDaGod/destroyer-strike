/* Base-game and extra-missile RTP for Destroyer: Naval Strike.
   node sim/rtp.js
   Exact dynamic program, then 1,000,000 Monte Carlo battles. */
const M = require('../games/destroyer-math.js');

const GAMES = 1000000;
const BETS = [
  { credits: 40, denom: 1, label: '40 cr at 1¢' },
  { credits: 8, denom: 5, label: '8 cr at 5¢' },
  { credits: 4, denom: 25, label: '4 cr at 25¢ (default)' },
  { credits: 20, denom: 25, label: '20 cr at 25¢' },
  { credits: 1, denom: 100, label: '1 cr at $1' },
  { credits: 10, denom: 100, label: '10 cr at $1' },
  { credits: 1, denom: 500, label: '1 cr at $5' },
  { credits: 8, denom: 500, label: '8 cr at $5' }
];

function spend(h) {
  for (;;) {
    let fresh = 0;
    for (let i = 0; i < 4; i++) fresh += M.SIZES[i] - h[i];
    if (fresh <= 0) return;
    const roll = Math.random() * M.CELLS;
    if (roll >= fresh) return;
    let acc = 0;
    for (let i = 0; i < 4; i++) {
      acc += M.SIZES[i] - h[i];
      if (roll < acc) { h[i]++; break; }
    }
  }
}

function playBase() {
  const h = [0, 0, 0, 0];
  for (let m = 0; m < M.FREE_MISSILES; m++) spend(h);
  return h;
}

const quiet = M.quote([0, 0, 0, 0], 100, 25, 4);
const rich = M.quote([0, 2, 2, 0], 100, 25, 4);
const chase = M.quote([2, 3, 3, 3], 100, 25, 4);
console.log('Paytable', JSON.stringify(M.PAY));
console.log('Clear-the-fleet', M.clearMult + '×');
console.log('Exact base RTP (4 missiles)', (M.baseEv * 100).toFixed(3) + '%');
console.log('Purchase target', (M.PURCHASE_RTP * 100).toFixed(1) + '%');
console.log('Option value of later missiles', M.optionNet([0, 2, 2, 0], 3));
console.log('Example on a $1 bet, 25¢ denom:');
console.log('  untouched board             ', (quiet.cents / 100).toFixed(2), 'ev', quiet.alone.toFixed(4));
console.log('  two ships need one more hit ', (rich.cents / 100).toFixed(2), 'ev', rich.alone.toFixed(4));
console.log('  three sunk, battleship needs one', (chase.cents / 100).toFixed(2), 'ev', chase.alone.toFixed(4));

if (M.clearMult !== 564) {
  console.error('Clearing the fleet must pay 564×.');
  process.exit(1);
}
if (M.PAY.p2 !== 3 || M.PAY.d3 !== 10 || M.PAY.b4 !== 40 || M.PAY.f4 !== 501) {
  console.error('Paytable does not match Destroyer: Naval Strike.');
  process.exit(1);
}
if (!(rich.cents > quiet.cents * 3)) {
  console.error('Price examples failed: a hot board should cost much more than a quiet board.');
  process.exit(1);
}
if (M.optionNet([0, 2, 2, 0], 3) !== 0) {
  console.error('Later-missile option should be worth nothing at this hold.');
  process.exit(1);
}
if (M.baseEv < 0.943 || M.baseEv > 0.945) {
  console.error('Exact base RTP is outside the 94.3–94.5% Naval Strike band.');
  process.exit(1);
}

let baseSum = 0;
let baseSq = 0;
let baseWins = 0;
let clears = 0;
const purchase = BETS.map(() => ({ paid: 0, won: 0, buys: 0 }));

for (let g = 0; g < GAMES; g++) {
  const h = playBase();
  const mult = M.score(h).mult;
  baseSum += mult;
  baseSq += mult * mult;
  if (mult > 0) baseWins++;
  if (M.score(h).jackpot) clears++;
  for (let b = 0; b < BETS.length; b++) {
    const stake = BETS[b];
    const betCents = stake.credits * stake.denom;
    const board = h.slice();
    for (let k = 0; k < M.MAX_EXTRAS; k++) {
      const q = M.quote(board, betCents, stake.denom, M.MAX_EXTRAS - k);
      if (!(q.cents > 0)) break;
      const before = M.score(board).mult;
      purchase[b].paid += q.cents;
      purchase[b].buys++;
      spend(board);
      purchase[b].won += (M.score(board).mult - before) * betCents;
    }
  }
}

const mcBase = baseSum / GAMES;
const variance = baseSq / GAMES - mcBase * mcBase;
const se = Math.sqrt(variance / GAMES);
console.log('');
console.log('Monte Carlo battles', GAMES.toLocaleString('en-US'));
console.log('Base RTP', (mcBase * 100).toFixed(3) + '%', '±', (se * 100).toFixed(3), 'win frequency', (baseWins / GAMES * 100).toFixed(2) + '%', 'fleet clears', clears);

let purchaseOk = true;
for (let b = 0; b < BETS.length; b++) {
  const rtp = purchase[b].won / purchase[b].paid;
  const flag = rtp < 0.85 || rtp > 0.91 ? ' OUT OF BAND' : '';
  if (flag) purchaseOk = false;
  console.log(
    'Purchase RTP', BETS[b].label,
    (rtp * 100).toFixed(2) + '%',
    'buys/game', (purchase[b].buys / GAMES).toFixed(2),
    flag
  );
}

if (!purchaseOk) {
  console.error('A purchase RTP fell outside 85-91%.');
  process.exit(1);
}
if (Math.abs(mcBase - M.baseEv) > Math.max(0.01, 4 * se)) {
  console.error('Monte Carlo base RTP disagrees with the exact value.');
  process.exit(1);
}
console.log('OK');
