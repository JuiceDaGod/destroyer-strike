/* Destroyer: Naval Strike rules and missile pricing.
   Works in the browser (window.DSMath) and in Node (module.exports). */
(function (root, factory) {
  var api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root) root.DSMath = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  var SIZES = [2, 3, 3, 4];
  var NAMES = ['Patrol', 'Cruiser', 'Submarine', 'Battleship'];
  var CELLS = 36;
  var FREE_MISSILES = 4;
  var FREE_MISSES = FREE_MISSILES;
  var MAX_EXTRAS = 4;
  /* Bought missiles return about 88 cents on the dollar: price = EV / 0.88. */
  var PURCHASE_RTP = 0.88;
  var PAY = {
    p2: 3,
    d2: 3, d3: 10,
    b2: 3, b3: 4, b4: 40,
    f2: 51, f3: 251, f4: 501
  };

  function score(h) {
    var mult = 0;
    var sunk = 0;
    var lines = [];
    if (h[0] >= 2) { mult += PAY.p2; sunk++; lines.push('Patrol sunk ' + PAY.p2 + '×'); }
    if (h[1] >= 3) { mult += PAY.d3; sunk++; lines.push('Cruiser sunk ' + PAY.d3 + '×'); }
    else if (h[1] >= 2) { mult += PAY.d2; lines.push('Cruiser 2 hits ' + PAY.d2 + '×'); }
    if (h[2] >= 3) { mult += PAY.d3; sunk++; lines.push('Submarine sunk ' + PAY.d3 + '×'); }
    else if (h[2] >= 2) { mult += PAY.d2; lines.push('Submarine 2 hits ' + PAY.d2 + '×'); }
    if (h[3] >= 4) { mult += PAY.b4; sunk++; lines.push('Battleship sunk ' + PAY.b4 + '×'); }
    else if (h[3] >= 3) { mult += PAY.b3; lines.push('Battleship 3 hits ' + PAY.b3 + '×'); }
    else if (h[3] >= 2) { mult += PAY.b2; lines.push('Battleship 2 hits ' + PAY.b2 + '×'); }
    if (sunk >= 2) {
      var add = sunk === 2 ? PAY.f2 : sunk === 3 ? PAY.f3 : PAY.f4;
      mult += add;
      lines.push((sunk === 4 ? 'Fleet cleared ' : sunk + ' ships sunk ') + '+' + add + '×');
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

  /* ev[m][state] = expected multiplier after spending exactly m missiles
     (a fresh hit replaces the missile, so the rack stays put) then stopping. */
  var ev = [multOf];
  for (var m = 1; m <= FREE_MISSILES + MAX_EXTRAS; m++) {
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
      var lo = fair / 0.91;
      var hi = fair / 0.85;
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

  function emptyGrid() {
    var grid = [];
    for (var r = 0; r < 6; r++) grid.push([null, null, null, null, null, null]);
    return grid;
  }

  function shipCells(ship) {
    var cells = [];
    for (var k = 0; k < ship.size; k++) {
      cells.push(ship.horiz ? [ship.r, ship.c + k] : [ship.r + k, ship.c]);
    }
    return cells;
  }

  function fits(grid, ship, ignoreId) {
    var cells = shipCells(ship);
    for (var i = 0; i < cells.length; i++) {
      var r = cells[i][0], c = cells[i][1];
      if (r < 0 || c < 0 || r > 5 || c > 5) return false;
      var id = grid[r][c];
      if (id !== null && id !== ignoreId) return false;
    }
    return true;
  }

  function clampShip(ship) {
    var size = ship.size;
    var horiz = !!ship.horiz;
    var r = ship.r | 0;
    var c = ship.c | 0;
    if (horiz) {
      r = Math.max(0, Math.min(5, r));
      c = Math.max(0, Math.min(6 - size, c));
    } else {
      c = Math.max(0, Math.min(5, c));
      r = Math.max(0, Math.min(6 - size, r));
    }
    return { id: ship.id, size: size, r: r, c: c, horiz: horiz };
  }

  function occupancy(fleet) {
    var grid = [];
    for (var r = 0; r < 6; r++) grid.push([[], [], [], [], [], []]);
    (fleet || []).forEach(function (ship) {
      if (!ship) return;
      shipCells(ship).forEach(function (cell) {
        var rr = cell[0], cc = cell[1];
        if (rr >= 0 && cc >= 0 && rr < 6 && cc < 6) grid[rr][cc].push(ship.id);
      });
    });
    return grid;
  }

  function overlapKeys(fleet) {
    var keys = [];
    var grid = occupancy(fleet);
    for (var r = 0; r < 6; r++) for (var c = 0; c < 6; c++) {
      if (grid[r][c].length > 1) keys.push(r + ',' + c);
    }
    return keys;
  }

  function placedFleet(fleet) {
    if (!fleet || fleet.length !== 4) return false;
    for (var i = 0; i < 4; i++) {
      var ship = fleet[i];
      if (!ship || ship.id !== i || ship.size !== SIZES[i]) return false;
      var cells = shipCells(ship);
      for (var k = 0; k < cells.length; k++) {
        var r = cells[k][0], c = cells[k][1];
        if (r < 0 || c < 0 || r > 5 || c > 5) return false;
      }
    }
    return true;
  }

  function paintFleet(fleet) {
    var grid = emptyGrid();
    for (var i = 0; i < fleet.length; i++) {
      var cells = shipCells(fleet[i]);
      for (var k = 0; k < cells.length; k++) grid[cells[k][0]][cells[k][1]] = fleet[i].id;
    }
    return grid;
  }

  function defaultFleet() {
    return [
      { id: 0, size: 2, r: 0, c: 0, horiz: true },
      { id: 1, size: 3, r: 1, c: 0, horiz: true },
      { id: 2, size: 3, r: 2, c: 0, horiz: true },
      { id: 3, size: 4, r: 3, c: 0, horiz: true }
    ];
  }

  function fleetFromGrid(grid) {
    var fleet = [];
    for (var id = 0; id < 4; id++) {
      var cells = [];
      for (var r = 0; r < 6; r++) for (var c = 0; c < 6; c++) if (grid[r][c] === id) cells.push([r, c]);
      if (cells.length !== SIZES[id]) return null;
      cells.sort(function (a, b) { return a[0] - b[0] || a[1] - b[1]; });
      var horiz = cells[0][0] === cells[cells.length - 1][0];
      fleet.push({ id: id, size: SIZES[id], r: cells[0][0], c: cells[0][1], horiz: horiz });
    }
    return fleet;
  }

  function validFleet(fleet) {
    if (!fleet || fleet.length !== 4) return false;
    var grid = emptyGrid();
    for (var i = 0; i < 4; i++) {
      var ship = fleet[i];
      if (!ship || ship.id !== i || ship.size !== SIZES[i]) return false;
      if (!fits(grid, ship, null)) return false;
      var cells = shipCells(ship);
      for (var k = 0; k < cells.length; k++) grid[cells[k][0]][cells[k][1]] = ship.id;
    }
    return true;
  }

  function dealFleet() {
    for (var attempt = 0; attempt < 80; attempt++) {
      var fleet = [];
      var grid = emptyGrid();
      var okAll = true;
      for (var id = 0; id < 4; id++) {
        var size = SIZES[id];
        var placed = false;
        for (var t = 0; t < 80 && !placed; t++) {
          var ship = {
            id: id,
            size: size,
            horiz: Math.random() < 0.5,
            r: 0,
            c: 0
          };
          ship.r = (Math.random() * (ship.horiz ? 6 : 7 - size)) | 0;
          ship.c = (Math.random() * (ship.horiz ? 7 - size : 6)) | 0;
          if (!fits(grid, ship, null)) continue;
          var cells = shipCells(ship);
          for (var n = 0; n < cells.length; n++) grid[cells[n][0]][cells[n][1]] = id;
          fleet.push(ship);
          placed = true;
        }
        if (!placed) { okAll = false; break; }
      }
      if (okAll) {
        return {
          fleet: fleet,
          grid: grid,
          ships: SIZES.map(function (size) { return { size: size, hits: 0 }; })
        };
      }
    }
    var fallback = defaultFleet();
    return {
      fleet: fallback,
      grid: paintFleet(fallback),
      ships: SIZES.map(function (size) { return { size: size, hits: 0 }; })
    };
  }

  function rollDice(rng) {
    rng = rng || Math.random;
    return { r: (rng() * 6) | 0, c: (rng() * 6) | 0 };
  }

  return {
    SIZES: SIZES,
    NAMES: NAMES,
    CELLS: CELLS,
    FREE_MISSILES: FREE_MISSILES,
    FREE_MISSES: FREE_MISSES,
    MAX_EXTRAS: MAX_EXTRAS,
    PURCHASE_RTP: PURCHASE_RTP,
    PAY: PAY,
    score: score,
    oneExtra: oneExtra,
    optionNet: optionNet,
    quote: quote,
    emptyGrid: emptyGrid,
    shipCells: shipCells,
    fits: fits,
    paintFleet: paintFleet,
    clampShip: clampShip,
    occupancy: occupancy,
    overlapKeys: overlapKeys,
    placedFleet: placedFleet,
    defaultFleet: defaultFleet,
    fleetFromGrid: fleetFromGrid,
    validFleet: validFleet,
    dealFleet: dealFleet,
    rollDice: rollDice,
    clearMult: PAY.p2 + PAY.d3 + PAY.d3 + PAY.b4 + PAY.f4,
    baseEv: ev[FREE_MISSILES][0]
  };
});
