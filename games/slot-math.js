/* Three Vegas slot cabinets: Huff N' Mansion, Dragon Orb Hold & Spin, Triple 7s. */
(function (root, factory) {
  var api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root) root.SlotMath = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  function pick(list, rng) { return list[(rng() * list.length) | 0]; }
  function weighted(pairs, rng) {
    var total = 0;
    pairs.forEach(function (p) { total += p[1]; });
    var n = rng() * total;
    for (var i = 0; i < pairs.length; i++) {
      n -= pairs[i][1];
      if (n <= 0) return pairs[i][0];
    }
    return pairs[pairs.length - 1][0];
  }

  /* ---- Huff N' Mansion: 5x3, 243 ways ---- */
  var HUFF_SYMS = ['pig', 'tool', 'plan', 'wolf', 'hat', 'saw', 'straw', 'stick', 'brick'];
  var HUFF_PAY = {
    pig: [0, 0, 5, 20, 50],
    tool: [0, 0, 4, 15, 40],
    plan: [0, 0, 3, 10, 30],
    straw: [0, 0, 2, 6, 16],
    stick: [0, 0, 2, 5, 12],
    brick: [0, 0, 1, 4, 10],
    wolf: [0, 0, 10, 40, 100]
  };
  var HUFF_WEIGHTS = [
    ['pig', 8], ['tool', 10], ['plan', 12], ['straw', 16], ['stick', 16], ['brick', 18],
    ['wolf', 4], ['hat', 5], ['saw', 3]
  ];
  var JACKPOTS = { mini: 10, minor: 25, major: 100, grand: 500 };

  function huffGrid(rng) {
    rng = rng || Math.random;
    var grid = [];
    for (var r = 0; r < 3; r++) {
      grid[r] = [];
      for (var c = 0; c < 5; c++) grid[r][c] = weighted(HUFF_WEIGHTS, rng);
    }
    return grid;
  }
  function countSym(grid, name) {
    var n = 0;
    grid.forEach(function (row) { row.forEach(function (s) { if (s === name) n++; }); });
    return n;
  }
  function waysPay(grid, paytable) {
    var win = 0;
    var hits = [];
    Object.keys(paytable).forEach(function (sym) {
      var ways = 1, len = 0;
      for (var c = 0; c < 5; c++) {
        var n = 0;
        for (var r = 0; r < 3; r++) {
          var cell = grid[r][c];
          if (cell === sym || (cell === 'wolf' && sym !== 'wolf')) n++;
        }
        if (!n) break;
        ways *= n;
        len++;
      }
      if (len >= 3) {
        var pay = paytable[sym][len - 1] * ways;
        if (pay) { win += pay; hits.push({ sym: sym, len: len, ways: ways, pay: pay }); }
      }
    });
    return { credits: win, hits: hits };
  }
  function huffSpin(betCredits, rng, forced) {
    rng = rng || Math.random;
    var grid = forced || huffGrid(rng);
    var hats = countSym(grid, 'hat');
    var saws = countSym(grid, 'saw');
    var ways = waysPay(grid, HUFF_PAY);
    var bonus = hats >= 6 || saws >= 3;
    return {
      grid: grid, hats: hats, saws: saws, ways: ways,
      credits: ways.credits, bonus: bonus, triggerHats: hats
    };
  }
  function startHuffBonus(grid) {
    var frames = [];
    for (var r = 0; r < 3; r++) {
      frames[r] = [];
      for (var c = 0; c < 5; c++) frames[r][c] = grid[r][c] === 'hat' ? 1 : 0;
    }
    return { frames: frames, spins: 6, credits: 0 };
  }
  function huffFreeSpin(state, rng, forced) {
    rng = rng || Math.random;
    var grid = forced || huffGrid(rng);
    var hats = 0;
    for (var r = 0; r < 3; r++) for (var c = 0; c < 5; c++) {
      if (grid[r][c] !== 'hat') continue;
      hats++;
      if (state.frames[r][c] === 0) state.frames[r][c] = 1;
      else if (state.frames[r][c] === 1) state.frames[r][c] = 2;
      else if (state.frames[r][c] === 2) state.frames[r][c] = 3;
      else {
        var placed = false;
        for (var rr = 0; rr < 3 && !placed; rr++) for (var cc = 0; cc < 5 && !placed; cc++) {
          if (state.frames[rr][cc] === 0) { state.frames[rr][cc] = 1; placed = true; }
        }
        if (!placed) state.credits += 20;
      }
    }
    if (hats >= 3) state.spins += 1;
    state.spins -= 1;
    var ways = waysPay(grid, HUFF_PAY);
    state.credits += ways.credits;
    return { grid: grid, hats: hats, ways: ways, done: state.spins <= 0 };
  }
  function huffBlowdown(state, betCents, rng) {
    rng = rng || Math.random;
    var reveals = [];
    var credits = state.credits;
    var jackpot = 0;
    for (var r = 0; r < 3; r++) for (var c = 0; c < 5; c++) {
      var lv = state.frames[r][c];
      if (!lv) continue;
      var prize = 0, jp = '';
      if (lv === 1) prize = 2 + ((rng() * 6) | 0);
      else if (lv === 2) {
        if (rng() < 0.12) { jp = rng() < 0.5 ? 'mini' : 'minor'; prize = JACKPOTS[jp]; }
        else prize = 8 + ((rng() * 12) | 0);
      } else {
        var roll = rng();
        if (roll < 0.04) { jp = 'grand'; prize = JACKPOTS.grand; }
        else if (roll < 0.12) { jp = 'major'; prize = JACKPOTS.major; }
        else if (roll < 0.28) { jp = rng() < 0.5 ? 'minor' : 'mini'; prize = JACKPOTS[jp]; }
        else prize = 25 + ((rng() * 50) | 0);
      }
      credits += prize;
      if (jp) jackpot += prize;
      reveals.push({ r: r, c: c, level: lv, prize: prize, jackpot: jp });
    }
    return { reveals: reveals, credits: credits, payout: credits * betCents, jackpot: jackpot };
  }

  /* ---- Dragon Orb Hold & Spin ---- */
  var ORB_WEIGHTS = [
    ['blank', 42], ['orb', 10], ['gong', 4], ['pic', 18], ['low', 26]
  ];
  function orbValue(rng) {
    var roll = rng();
    if (roll < 0.04) return { kind: 'MAJOR', credits: 100 };
    if (roll < 0.12) return { kind: 'MINOR', credits: 25 };
    if (roll < 0.28) return { kind: 'MINI', credits: 10 };
    var cash = [1, 2, 3, 4, 5, 8, 10][(rng() * 7) | 0];
    return { kind: 'cash', credits: cash };
  }
  function dragonGrid(rng) {
    rng = rng || Math.random;
    var grid = [];
    for (var r = 0; r < 3; r++) {
      grid[r] = [];
      for (var c = 0; c < 5; c++) {
        var s = weighted(ORB_WEIGHTS, rng);
        grid[r][c] = s === 'orb' ? orbValue(rng) : { kind: s };
      }
    }
    return grid;
  }
  function countOrbs(grid) {
    var n = 0;
    grid.forEach(function (row) { row.forEach(function (cell) { if (cell && (cell.kind === 'cash' || cell.kind === 'MINI' || cell.kind === 'MINOR' || cell.kind === 'MAJOR')) n++; }); });
    return n;
  }
  function countGongs(grid) {
    var n = 0;
    grid.forEach(function (row) { row.forEach(function (cell) { if (cell && cell.kind === 'gong') n++; }); });
    return n;
  }
  function dragonLinePays(grid) {
    var credits = 0;
    for (var r = 0; r < 3; r++) {
      var first = grid[r][0].kind;
      if (first === 'pic' || first === 'low') {
        var len = 1;
        for (var c = 1; c < 5; c++) {
          if (grid[r][c].kind === first) len++;
          else break;
        }
        if (len >= 3) credits += (first === 'pic' ? 8 : 3) * (len - 2);
      }
    }
    return credits;
  }
  function dragonSpin(rng, forced) {
    rng = rng || Math.random;
    var grid = forced || dragonGrid(rng);
    var orbs = countOrbs(grid);
    var gongs = countGongs(grid);
    return {
      grid: grid, orbs: orbs, gongs: gongs,
      credits: dragonLinePays(grid),
      hold: orbs >= 6,
      free: gongs >= 3
    };
  }
  function startHoldSpin(grid) {
    var locked = [];
    for (var r = 0; r < 3; r++) {
      locked[r] = [];
      for (var c = 0; c < 5; c++) {
        var cell = grid[r][c];
        locked[r][c] = (cell.kind === 'cash' || cell.kind === 'MINI' || cell.kind === 'MINOR' || cell.kind === 'MAJOR') ? cell : null;
      }
    }
    return { locked: locked, respins: 3, filled: countOrbs(grid) };
  }
  function holdRespin(state, rng, forced) {
    rng = rng || Math.random;
    var landed = 0;
    for (var r = 0; r < 3; r++) for (var c = 0; c < 5; c++) {
      if (state.locked[r][c]) continue;
      var cell;
      if (forced) cell = forced[r][c];
      else cell = rng() < 0.18 ? orbValue(rng) : { kind: 'blank' };
      if (cell && (cell.kind === 'cash' || cell.kind === 'MINI' || cell.kind === 'MINOR' || cell.kind === 'MAJOR')) {
        state.locked[r][c] = cell;
        landed++;
      }
    }
    if (landed) state.respins = 3;
    else state.respins -= 1;
    state.filled = 0;
    for (var rr = 0; rr < 3; rr++) for (var cc = 0; cc < 5; cc++) if (state.locked[rr][cc]) state.filled++;
    var grand = state.filled === 15;
    return { landed: landed, done: grand || state.respins <= 0, grand: grand };
  }
  function holdPayout(state, betCredits) {
    var credits = 0;
    for (var r = 0; r < 3; r++) for (var c = 0; c < 5; c++) if (state.locked[r][c]) credits += state.locked[r][c].credits;
    if (state.filled === 15) credits += JACKPOTS.grand;
    return credits * betCredits;
  }
  function dragonFreeSpin(rng) {
    rng = rng || Math.random;
    var giant = weighted([['pic', 40], ['low', 35], ['orb', 15], ['gong', 10]], rng);
    var grid = dragonGrid(rng);
    for (var r = 0; r < 3; r++) for (var c = 1; c <= 3; c++) grid[r][c] = giant === 'orb' ? orbValue(rng) : { kind: giant };
    return { grid: grid, giant: giant, credits: dragonLinePays(grid) + (giant === 'pic' ? 20 : giant === 'low' ? 8 : 0), orbs: countOrbs(grid) };
  }

  /* ---- Vegas Triple 7s ---- */
  var T7 = ['cherry', 'bar', 'bar2', 'bar3', 'seven', 'wild2', 'wild3', 'wheel', 'blank'];
  var T7_W = [
    ['cherry', 14], ['bar', 12], ['bar2', 10], ['bar3', 8], ['seven', 6],
    ['wild2', 3], ['wild3', 2], ['wheel', 4], ['blank', 16]
  ];
  function t7Reel(rng) { return weighted(T7_W, rng); }
  function t7Spin(rng, forced) {
    rng = rng || Math.random;
    var reels = forced || [t7Reel(rng), t7Reel(rng), t7Reel(rng)];
    return { reels: reels, credits: t7Pay(reels), wheel: reels[2] === 'wheel' };
  }
  function isWild(s) { return s === 'wild2' || s === 'wild3'; }
  function wildMult(reels) {
    var m = 1;
    reels.forEach(function (s) { if (s === 'wild2') m *= 2; if (s === 'wild3') m *= 3; });
    return m;
  }
  function t7Pay(reels) {
    var a = reels[0], b = reels[1], c = reels[2];
    var cherries = reels.filter(function (s) { return s === 'cherry'; }).length;
    var pay = 0;
    if (cherries === 1) pay = 1;
    if (cherries === 2) pay = 4;
    if (cherries === 3) pay = 10;
    function same(sym) {
      return (a === sym || isWild(a)) && (b === sym || isWild(b)) && (c === sym || isWild(c));
    }
    if (same('seven')) pay = Math.max(pay, 50);
    else if (same('bar3')) pay = Math.max(pay, 25);
    else if (same('bar2')) pay = Math.max(pay, 15);
    else if (same('bar')) pay = Math.max(pay, 8);
    else if ((a === 'bar' || a === 'bar2' || a === 'bar3' || isWild(a))
      && (b === 'bar' || b === 'bar2' || b === 'bar3' || isWild(b))
      && (c === 'bar' || c === 'bar2' || c === 'bar3' || isWild(c))) pay = Math.max(pay, 5);
    if (pay >= 5) pay *= wildMult(reels);
    return pay;
  }
  var WHEEL_PAY = [2, 5, 8, 10, 15, 20, 25, 50, 100, 5, 10, 15];
  function t7Wheel(rng) {
    rng = rng || Math.random;
    var i = (rng() * WHEEL_PAY.length) | 0;
    return { index: i, credits: WHEEL_PAY[i] };
  }

  return {
    JACKPOTS: JACKPOTS,
    HUFF_PAY: HUFF_PAY, HUFF_SYMS: HUFF_SYMS,
    huffGrid: huffGrid, huffSpin: huffSpin, waysPay: waysPay, countSym: countSym,
    startHuffBonus: startHuffBonus, huffFreeSpin: huffFreeSpin, huffBlowdown: huffBlowdown,
    dragonGrid: dragonGrid, dragonSpin: dragonSpin, countOrbs: countOrbs, countGongs: countGongs,
    startHoldSpin: startHoldSpin, holdRespin: holdRespin, holdPayout: holdPayout, dragonFreeSpin: dragonFreeSpin,
    t7Spin: t7Spin, t7Pay: t7Pay, t7Wheel: t7Wheel, WHEEL_PAY: WHEEL_PAY, T7: T7
  };
});
