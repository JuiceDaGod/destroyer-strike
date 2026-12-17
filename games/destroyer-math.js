/* Destroyer Strike rules and missile pricing.
   Works in the browser (window.DSMath) and in Node (module.exports). */
(function (root, factory) {
  var api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root) root.DSMath = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  var SIZES = [2, 3, 3, 4];
  var NAMES = ['Patrol', 'Destroyer', 'Cruiser', 'Battleship'];
  var CELLS = 36;
  var FREE_MISSES = 4;
  var MAX_EXTRAS = 4;
  /* Each bought missile is priced so its own expected extra prize is 92.5% of the price. */
  var PURCHASE_RTP = 0.925;
  var PAY = { p2: 6, d2: 3, d3: 9, b2: 2, b3: 9, b4: 25, f2: 10, f3: 40, f4: 500 };

  function score(h) {
    var mult = 0;
    var sunk = 0;
    var lines = [];
    if (h[0] >= 2) { mult += PAY.p2; sunk++; lines.push('Patrol sunk ' + PAY.p2 + '×'); }
    if (h[1] >= 3) { mult += PAY.d3; sunk++; lines.push('Destroyer sunk ' + PAY.d3 + '×'); }
    else if (h[1] >= 2) { mult += PAY.d2; lines.push('Destroyer 2 hits ' + PAY.d2 + '×'); }
    if (h[2] >= 3) { mult += PAY.d3; sunk++; lines.push('Cruiser sunk ' + PAY.d3 + '×'); }
    else if (h[2] >= 2) { mult += PAY.d2; lines.push('Cruiser 2 hits ' + PAY.d2 + '×'); }
    if (h[3] >= 4) { mult += PAY.b4; sunk++; lines.push('Battleship sunk ' + PAY.b4 + '×'); }
    else if (h[3] >= 3) { mult += PAY.b3; lines.push('Battleship 3 hits ' + PAY.b3 + '×'); }
    else if (h[3] >= 2) { mult += PAY.b2; lines.push('Battleship 2 hits ' + PAY.b2 + '×'); }
    if (sunk >= 2) {
      var add = sunk === 2 ? PAY.f2 : sunk === 3 ? PAY.f3 : PAY.f4;
      mult += add;
      lines.push((sunk === 4 ? 'Fleet jackpot ' : 'Fleet ' + sunk + ' sunk ') + add + '×');
    }
    return { mult: mult, sunk: sunk, lines: lines, jackpot: sunk === 4 };
  }

  function clampHits(h) {
    return [
      Math.max(0, Math.min(SIZES[0], h[0] | 0)),
      Math.max(0, Math.min(SIZES[1], h[1] | 0)),
      Math.max(0, Math.min(SIZES[2], h[2] | 0)),
      Math.max(0, Math.min(SIZES[3], h[3] | 0))
    ];
  }
  function indexOf(h) {
    return h[0] + 3 * h[1] + 12 * h[2] + 48 * h[3];
  }
  function unpack(i) {
    return [i % 3, ((i / 3) | 0) % 4, ((i / 12) | 0) % 4, (i / 48) | 0];
  }

  var N = 240;
  var multOf = new Float64Array(N);
  for (var i = 0; i < N; i++) multOf[i] = score(unpack(i)).mult;
  var order = [];
  for (var s = 0; s < N; s++) order.push(s);
  order.sort(function (a, b) {
    var A = unpack(a), B = unpack(b);
    return (B[0] + B[1] + B[2] + B[3]) - (A[0] + A[1] + A[2] + A[3]);
  });

  /* ev[m][state] = expected multiplier after spending exactly m miss allowances, then stopping. */
  var ev = [multOf];
  for (var m = 1; m <= FREE_MISSES + MAX_EXTRAS; m++) {
    var cur = new Float64Array(N);
    for (var oi = 0; oi < order.length; oi++) {
      var st = order[oi];
      var h = unpack(st);
      var fresh = 0;
      for (var si = 0; si < 4; si++) fresh += SIZES[si] - h[si];
      if (fresh <= 0) { cur[st] = multOf[st]; continue; }
      var e = ((CELLS - fresh) / CELLS) * ev[m - 1][st];
      for (var sj = 0; sj < 4; sj++) {
        var rem = SIZES[sj] - h[sj];
        if (rem <= 0) continue;
        var nh = [h[0], h[1], h[2], h[3]];
        nh[sj]++;
        e += (rem / CELLS) * cur[indexOf(nh)];
      }
      cur[st] = e;
    }
    ev.push(cur);
  }

  function oneExtra(hits) {
    var h = clampHits(hits);
    var st = indexOf(h);
    return ev[1][st] - ev[0][st];
  }

  /* Net multiplier of up to `left` later purchases for a player who buys a missile
     only when its extra prize exceeds the price. At this hold the price is above
     the extra prize, so the player declines and the option is worth nothing.
     Later missiles are quoted again from the board they actually face. */
  function optionNet(hits, left) {
    if (left <= 0) return 0;
    var extra = oneExtra(hits);
    if (!(extra > 0)) return 0;
    var later = optionNet(hits, left - 1);
    var price = (extra + later) / PURCHASE_RTP;
    if (extra + later <= price) return 0;
    return extra + later - price;
  }

  function quote(hits, betCents, denomCents, extrasLeft) {
    var extra = oneExtra(hits);
    var left = Math.max(0, extrasLeft | 0);
    var later = left > 1 ? optionNet(hits, left - 1) : 0;
    var evMult = extra + later;
    var fair = evMult * betCents;
    if (!(fair > 0) || !(betCents > 0)) {
      return { cents: 0, evMult: evMult, fairCents: 0, alone: extra, option: later };
    }
    var raw = fair / PURCHASE_RTP;
    var cents = Math.max(1, Math.round(raw));
    var step = denomCents | 0;
    if (step > 1) {
      var lo = fair / 0.95;
      var hi = fair / 0.90;
      var best = 0;
      var bestDist = Infinity;
      var start = Math.ceil((lo - 1e-9) / step) * step;
      if (start < step) start = step;
      for (var c = start; c <= hi + 1e-6; c += step) {
        var dist = Math.abs(c - raw);
        if (dist < bestDist) { bestDist = dist; best = c; }
      }
      if (best > 0) cents = best;
    }
    return { cents: cents, evMult: evMult, fairCents: fair, alone: extra, option: later, raw: raw };
  }

  function dealFleet() {
    for (var attempt = 0; attempt < 40; attempt++) {
      var grid = [];
      for (var r = 0; r < 6; r++) {
        var row = [null, null, null, null, null, null];
        grid.push(row);
      }
      var ships = [];
      var okAll = true;
      for (var id = 0; id < 4; id++) {
        var size = SIZES[id];
        var placed = false;
        for (var t = 0; t < 80 && !placed; t++) {
          var horiz = Math.random() < 0.5;
          var r0 = (Math.random() * (horiz ? 6 : 7 - size)) | 0;
          var c0 = (Math.random() * (horiz ? 7 - size : 6)) | 0;
          var cells = [];
          var ok = true;
          for (var k = 0; k < size; k++) {
            var rr = horiz ? r0 : r0 + k;
            var cc = horiz ? c0 + k : c0;
            if (grid[rr][cc] !== null) { ok = false; break; }
            cells.push([rr, cc]);
          }
          if (!ok) continue;
          for (var n = 0; n < cells.length; n++) grid[cells[n][0]][cells[n][1]] = id;
          ships.push({ size: size, hits: 0 });
          placed = true;
        }
        if (!placed) { okAll = false; break; }
      }
      if (okAll) return { grid: grid, ships: ships };
    }
    var fallback = [];
    for (var y = 0; y < 6; y++) fallback.push([null, null, null, null, null, null]);
    var plan = [[0, 0, 0, 1], [1, 1, 0, 1], [2, 2, 0, 1], [3, 3, 0, 1]];
    for (var p = 0; p < plan.length; p++) {
      var idp = plan[p][0], rp = plan[p][1], cp = plan[p][2];
      for (var u = 0; u < SIZES[idp]; u++) fallback[rp][cp + u] = idp;
    }
    return {
      grid: fallback,
      ships: SIZES.map(function (size) { return { size: size, hits: 0 }; })
    };
  }

  return {
    SIZES: SIZES,
    NAMES: NAMES,
    CELLS: CELLS,
    FREE_MISSES: FREE_MISSES,
    MAX_EXTRAS: MAX_EXTRAS,
    PURCHASE_RTP: PURCHASE_RTP,
    PAY: PAY,
    score: score,
    oneExtra: oneExtra,
    optionNet: optionNet,
    quote: quote,
    dealFleet: dealFleet,
    clearMult: PAY.p2 + PAY.d3 + PAY.d3 + PAY.b4 + PAY.f4,
    baseEv: ev[FREE_MISSES][0]
  };
});
