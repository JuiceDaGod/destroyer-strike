/* Shared roulette felt, chips, and numbered wheels for the three wheel games. */
(function () {
  var REDS = { 1: 1, 3: 1, 5: 1, 7: 1, 9: 1, 12: 1, 14: 1, 16: 1, 18: 1, 19: 1, 21: 1, 23: 1, 25: 1, 27: 1, 30: 1, 32: 1, 34: 1, 36: 1 };
  var EURO = [0, 32, 15, 19, 4, 21, 2, 25, 17, 34, 6, 27, 13, 36, 11, 30, 8, 23, 10, 5, 24, 16, 33, 1, 20, 14, 31, 9, 22, 18, 29, 7, 28, 12, 35, 3, 26];
  var AMERICAN = [0, 28, 9, 26, 30, 11, 7, 20, 32, 17, 5, 22, 34, 15, 3, 24, 36, 13, 1, '00', 27, 10, 25, 29, 12, 8, 19, 31, 18, 6, 21, 33, 16, 4, 23, 35, 14, 2];
  var DOUBLE = [0, 28, 9, 26, 30, 11, 7, 20, 32, 17, 5, 22, 34, 15, 3, 24, 36, 13, 1, '00', 27, 10, 25, 29, 12, 8, 19, 31, 18, 6, 21, 33, 16, 4, 23, 35, 14, 2, 'BONUS'];

  function moneyLabel(cents) {
    cents = Math.round(Number(cents) || 0);
    if (cents <= 0) return '';
    if (cents % 100 === 0) return '$' + (cents / 100);
    return '$' + (cents / 100).toFixed(2);
  }
  function chipClass(cents) {
    if (cents >= 50000) return 'c50000';
    if (cents >= 10000) return 'c10000';
    if (cents >= 2500) return 'c2500';
    if (cents >= 500) return 'c500';
    return 'c100';
  }
  function chipHtml(cents, extra) {
    if (!cents) return '';
    return '<i class="bet-chip placed ' + chipClass(cents) + '" data-chip="' + cents + '"' + (extra || '') + '>' + moneyLabel(cents) + '</i>';
  }
  function pocketKey(n) { return String(n); }
  function numVal(n) { return n === '00' ? 37 : +n; }
  function sortNums(nums) {
    return (nums || []).slice().sort(function (a, b) { return numVal(a) - numVal(b); });
  }
  function sameNum(a, b) { return pocketKey(a) === pocketKey(b); }
  function covers(bet, n) {
    if (!bet) return false;
    var key = pocketKey(n);
    if (bet.type === 'straight') return pocketKey(bet.n) === key;
    if (bet.nums && bet.nums.length) {
      return bet.nums.some(function (x) { return pocketKey(x) === key; });
    }
    var v = n === '00' ? 37 : +n;
    if (!v && n !== 0 && n !== '0') return false;
    if (bet.type === 'red') return !!REDS[v];
    if (bet.type === 'black') return v >= 1 && v <= 36 && !REDS[v];
    if (bet.type === 'even') return v >= 1 && v <= 36 && v % 2 === 0;
    if (bet.type === 'odd') return v >= 1 && v <= 36 && v % 2 === 1;
    if (bet.type === 'low') return v >= 1 && v <= 18;
    if (bet.type === 'high') return v >= 19 && v <= 36;
    if (bet.type === 'dozen') return v >= (bet.n - 1) * 12 + 1 && v <= bet.n * 12;
    if (bet.type === 'column') return v >= 1 && v <= 36 && ((v - 1) % 3) + 1 === bet.n;
    if (bet.type === 'bonus') return key === 'BONUS';
    return false;
  }
  function amountOn(bets, match) {
    return (bets || []).reduce(function (a, b) { return a + (match(b) ? (b.amount || 0) : 0); }, 0);
  }
  function straightAmt(bets, n) {
    return amountOn(bets, function (b) { return b.type === 'straight' && pocketKey(b.n) === pocketKey(n); });
  }
  function typeAmt(bets, type, n) {
    return amountOn(bets, function (b) {
      if (b.type !== type) return false;
      if (n == null) return true;
      return +b.n === +n;
    });
  }
  function betKey(bet) {
    if (!bet) return '';
    if (bet.type === 'straight') return 'straight:' + pocketKey(bet.n);
    if (bet.type === 'dozen' || bet.type === 'column') return bet.type + ':' + bet.n;
    if (bet.nums && bet.nums.length) return bet.type + ':' + sortNums(bet.nums).map(pocketKey).join('-');
    return bet.type;
  }
  function sameBet(a, b) { return betKey(a) === betKey(b); }
  function stacked(bets) {
    var map = {};
    var order = [];
    (bets || []).forEach(function (b) {
      var key = betKey(b);
      if (!map[key]) {
        map[key] = { type: b.type, n: b.n, nums: b.nums ? sortNums(b.nums) : undefined, amount: 0, key: key };
        order.push(key);
      }
      map[key].amount += b.amount || 0;
    });
    return order.map(function (k) { return map[k]; });
  }
  function joinNums(nums, sep) {
    return sortNums(nums).map(pocketKey).join(sep || '·');
  }
  function describeBet(bet) {
    if (!bet) return '';
    var t = bet.type;
    if (t === 'straight') return 'STRAIGHT ' + pocketKey(bet.n) + ' (35:1)';
    if (t === 'split') return 'SPLIT ' + joinNums(bet.nums) + ' (17:1)';
    if (t === 'street') return 'STREET ' + joinNums(bet.nums) + ' (11:1)';
    if (t === 'trio') return 'TRIO ' + joinNums(bet.nums) + ' (11:1)';
    if (t === 'corner') return 'CORNER ' + joinNums(bet.nums) + ' (8:1)';
    if (t === 'basket' || t === 'five' || t === 'topline') return 'TOP LINE ' + joinNums(bet.nums) + ' (6:1)';
    if (t === 'six') return 'SIX-LINE ' + pocketKey(sortNums(bet.nums)[0]) + '–' + pocketKey(sortNums(bet.nums)[5]) + ' (5:1)';
    if (t === 'dozen') return (bet.n === 1 ? '1ST 12' : bet.n === 2 ? '2ND 12' : '3RD 12') + ' (2:1)';
    if (t === 'column') return 'COLUMN ' + bet.n + ' (2:1)';
    if (t === 'low') return '1–18 (1:1)';
    if (t === 'high') return '19–36 (1:1)';
    if (t === 'even') return 'EVEN (1:1)';
    if (t === 'odd') return 'ODD (1:1)';
    if (t === 'red') return 'RED (1:1)';
    if (t === 'black') return 'BLACK (1:1)';
    if (t === 'bonus') return 'BONUS (11:1)';
    return String(t).toUpperCase();
  }
  function coveredPockets(bet) {
    var out = [];
    if (!bet) return out;
    if (bet.type === 'straight') return [bet.n];
    if (bet.nums) return bet.nums.slice();
    if (bet.type === 'bonus') return ['BONUS'];
    var n;
    for (n = 0; n <= 36; n++) if (covers(bet, n)) out.push(n);
    if (covers(bet, '00')) out.push('00');
    return out;
  }

  function spot(act, extra, cls, style, label, on, more) {
    return '<button type="button" class="' + cls + (on ? ' on' : '') + '" data-act="' + act + '"' + extra + (style ? ' style="' + style + '"' : '') + '>'
      + '<span class="spot-lab">' + label + '</span>' + (more || '') + '</button>';
  }

  function feltHtml(opts) {
    var bets = opts.bets || [];
    var prefix = opts.prefix;
    var european = !!opts.european;
    var bonus = !!opts.bonus;
    var html = '<div class="rfelt' + (bonus ? ' ds' : '') + (european ? ' euro' : '') + '" data-rfelt="1" data-euro="' + (european ? '1' : '0') + '" data-bonus="' + (bonus ? '1' : '0') + '" data-prefix="' + prefix + '">';
    if (bonus) {
      html += spot(prefix + '-bonus', ' data-out="bonus"', 'bonus-spot', '', 'BONUS (11:1)', typeAmt(bets, 'bonus'));
    }
    html += '<div class="rfelt-board">';
    html += '<div class="rfelt-zero">';
    if (european) {
      html += spot(prefix + '-straight', ' data-n="0" data-num="0"', 'rz green' + (opts.multNumber === 0 ? ' cosmic-hit' : ''), '', '0', straightAmt(bets, 0), (opts.multNumber === 0 && opts.multiplier) ? '<i class="cosmic-badge">' + Math.floor(Number(opts.multiplier)).toLocaleString('en-US') + '×</i>' : '');
    } else {
      html += spot(prefix + '-straight', ' data-n="00" data-num="00"', 'rz green', '', '00', straightAmt(bets, '00'));
      html += spot(prefix + '-straight', ' data-n="0" data-num="0"', 'rz green', '', '0', straightAmt(bets, 0));
    }
    html += '</div>';
    html += '<div class="rfelt-grid">';
    for (var n = 1; n <= 36; n++) {
      var red = REDS[n];
      var extra = '';
      var col = Math.floor((n - 1) / 3) + 1;
      var row = 3 - ((n - 1) % 3);
      if (opts.multNumber === n && opts.multiplier) {
        extra = '<i class="cosmic-badge">' + Math.floor(Number(opts.multiplier)).toLocaleString('en-US') + '×</i>';
      }
      html += spot(prefix + '-straight', ' data-n="' + n + '" data-num="' + n + '"', 'rn ' + (red ? 'red' : 'black') + (opts.multNumber === n ? ' cosmic-hit' : ''), 'grid-column:' + col + ';grid-row:' + row, String(n), straightAmt(bets, n), extra);
    }
    html += '</div>';
    html += '<div class="rfelt-cols">';
    html += spot(prefix + '-col', ' data-n="3" data-out="column"', 'ro', '', '2:1', typeAmt(bets, 'column', 3));
    html += spot(prefix + '-col', ' data-n="2" data-out="column"', 'ro', '', '2:1', typeAmt(bets, 'column', 2));
    html += spot(prefix + '-col', ' data-n="1" data-out="column"', 'ro', '', '2:1', typeAmt(bets, 'column', 1));
    html += '</div>';
    html += '<div class="rfelt-gutter" data-gutter="1" aria-hidden="true"></div>';
    html += '<div class="rfelt-chips" data-chips="1"></div>';
    html += '</div>';
    html += '<div class="rfelt-doz">';
    html += spot(prefix + '-dozen', ' data-n="1" data-out="dozen"', 'ro', '', '1st 12', typeAmt(bets, 'dozen', 1));
    html += spot(prefix + '-dozen', ' data-n="2" data-out="dozen"', 'ro', '', '2nd 12', typeAmt(bets, 'dozen', 2));
    html += spot(prefix + '-dozen', ' data-n="3" data-out="dozen"', 'ro', '', '3rd 12', typeAmt(bets, 'dozen', 3));
    html += '</div>';
    html += '<div class="rfelt-even">';
    html += spot(prefix + '-out', ' data-id="low" data-out="low"', 'ro', '', '1–18', typeAmt(bets, 'low'));
    html += spot(prefix + '-out', ' data-id="even" data-out="even"', 'ro', '', 'EVEN', typeAmt(bets, 'even'));
    html += spot(prefix + '-out', ' data-id="red" data-out="red"', 'ro red-out', '', '<i class="dia red"></i> RED', typeAmt(bets, 'red'));
    html += spot(prefix + '-out', ' data-id="black" data-out="black"', 'ro black-out', '', '<i class="dia black"></i> BLACK', typeAmt(bets, 'black'));
    html += spot(prefix + '-out', ' data-id="odd" data-out="odd"', 'ro', '', 'ODD', typeAmt(bets, 'odd'));
    html += spot(prefix + '-out', ' data-id="high" data-out="high"', 'ro', '', '19–36', typeAmt(bets, 'high'));
    html += '</div></div>';
    html += '<div class="rules-strip">Tap a number, line, or corner · drag a chip from the rack</div>';
    return html;
  }

  function cellMap(felt) {
    var map = {};
    felt.querySelectorAll('[data-num]').forEach(function (el) {
      map[el.getAttribute('data-num')] = el;
    });
    return map;
  }
  function rectOf(el) { return el ? el.getBoundingClientRect() : null; }
  function contains(r, x, y, pad) {
    if (!r) return false;
    pad = pad || 0;
    return x >= r.left - pad && x <= r.right + pad && y >= r.top - pad && y <= r.bottom + pad;
  }
  function dist(ax, ay, bx, by) {
    var dx = ax - bx, dy = ay - by;
    return Math.sqrt(dx * dx + dy * dy);
  }
  function edgeBand(size) {
    return Math.max(6, Math.min(14, size * 0.3));
  }

  function outsideBetFromEl(el) {
    if (!el) return null;
    var out = el.getAttribute('data-out');
    if (!out) return null;
    if (out === 'dozen') return { type: 'dozen', n: +el.getAttribute('data-n') };
    if (out === 'column') return { type: 'column', n: +el.getAttribute('data-n') };
    if (out === 'bonus') return { type: 'bonus' };
    return { type: out };
  }

  function hitOutside(felt, x, y) {
    var nodes = felt.querySelectorAll('[data-out]');
    for (var i = 0; i < nodes.length; i++) {
      if (contains(rectOf(nodes[i]), x, y, 1)) return outsideBetFromEl(nodes[i]);
    }
    return null;
  }

  function streetBet(row) {
    var a = row * 3 + 1;
    return { type: 'street', nums: [a, a + 1, a + 2] };
  }
  function sixBet(row) {
    var a = row * 3 + 1;
    return { type: 'six', nums: [a, a + 1, a + 2, a + 3, a + 4, a + 5] };
  }
  function cornerBet(n) {
    return { type: 'corner', nums: sortNums([n, n + 1, n + 3, n + 4]) };
  }
  function splitBet(a, b) {
    return { type: 'split', nums: sortNums([a, b]) };
  }

  function hitGutter(felt, x, y, cells) {
    var gutter = felt.querySelector('[data-gutter]');
    var gr = rectOf(gutter);
    if (!gr || y < gr.top - 8 || y > gr.bottom + 6 || x < gr.left - 4 || x > gr.right + 4) return null;
    var best = null;
    var bestD = 1e9;
    var col;
    for (col = 0; col < 12; col++) {
      var cell = cells[String(col * 3 + 1)];
      var r = rectOf(cell);
      if (!r) continue;
      var cx = (r.left + r.right) / 2;
      var d = Math.abs(x - cx);
      if (d < bestD) { bestD = d; best = { col: col, r: r }; }
    }
    if (!best) return null;
    var band = edgeBand(best.r.width);
    if (best.col < 11) {
      var next = rectOf(cells[String((best.col + 1) * 3 + 1)]);
      if (next) {
        var boundary = (best.r.right + next.left) / 2;
        if (Math.abs(x - boundary) <= band) return sixBet(best.col);
      }
    }
    if (x >= best.r.left - 3 && x <= best.r.right + 3) return streetBet(best.col);
    return null;
  }

  function hitZero(felt, x, y, cells, european) {
    var z0 = rectOf(cells['0']);
    var z00 = rectOf(cells['00']);
    var n1 = rectOf(cells['1']);
    var n2 = rectOf(cells['2']);
    var n3 = rectOf(cells['3']);
    if (!z0 || !n1) return null;
    var band = edgeBand(Math.min(z0.height, n1.height));

    var joinX = (Math.max(z0.right, z00 ? z00.right : z0.right) + n1.left) / 2;
    if (!european && z00) {
      var splitY = (z00.bottom + z0.top) / 2;
      var midY = n2 ? (n2.top + n2.bottom) / 2 : (n1.top + n3.bottom) / 2;
      if (Math.abs(x - joinX) <= band + 4 && Math.abs(y - midY) <= Math.max(band + 6, (n2 ? n2.height : 28) * 0.34)) {
        return { type: 'basket', nums: [0, '00', 1, 2, 3] };
      }
      if (Math.abs(y - splitY) <= band && x >= Math.min(z0.left, z00.left) && x <= Math.max(z0.right, z00.right) - 1) {
        return splitBet(0, '00');
      }
      if (Math.abs(x - joinX) <= band + 4) {
        if (n3 && y >= n3.top - 2 && y <= (n3.bottom + (n2 ? n2.top : n3.bottom)) / 2 + 2) return splitBet('00', 3);
        if (n2 && n3 && Math.abs(y - (n3.bottom + n2.top) / 2) <= band + 2) return splitBet('00', 2);
        if (n1 && n2 && Math.abs(y - (n2.bottom + n1.top) / 2) <= band + 2) return splitBet(0, 2);
        if (n1 && y >= (n2 ? (n2.bottom + n1.top) / 2 : n1.top) && y <= n1.bottom + 2) return splitBet(0, 1);
      }
    } else {
      if (Math.abs(x - joinX) <= band + 4) {
        var c32 = n2 && n3 ? (n3.bottom + n2.top) / 2 : n3.bottom;
        var c21 = n1 && n2 ? (n2.bottom + n1.top) / 2 : n1.top;
        if (Math.abs(y - c32) <= band + 3) return { type: 'trio', nums: [0, 2, 3] };
        if (Math.abs(y - c21) <= band + 3) return { type: 'trio', nums: [0, 1, 2] };
        if (n3 && y >= n3.top - 2 && y < c32) return splitBet(0, 3);
        if (n2 && y >= c32 && y < c21) return splitBet(0, 2);
        if (n1 && y >= c21 && y <= n1.bottom + 2) return splitBet(0, 1);
      }
    }
    if (contains(z0, x, y, 0)) return { type: 'straight', n: 0 };
    if (z00 && contains(z00, x, y, 0)) return { type: 'straight', n: '00' };
    return null;
  }

  function nearbyNumbers(x, y, cells) {
    var found = [];
    for (var n = 1; n <= 36; n++) {
      var r = rectOf(cells[String(n)]);
      if (contains(r, x, y, 4)) found.push({ n: n, r: r });
    }
    return found;
  }
  function hitNumber(x, y, cells) {
    var near = nearbyNumbers(x, y, cells);
    if (near.length >= 4) {
      var nums = near.map(function (c) { return c.n; }).sort(function (a, b) { return a - b; });
      var base = nums[0];
      if (base >= 1 && base <= 32 && (base - 1) % 3 !== 2) return cornerBet(base);
    }
    if (near.length === 2) return splitBet(near[0].n, near[1].n);
    if (near.length === 3) {
      var a = near[0].n, b = near[1].n, c = near[2].n;
      if (Math.abs(a - b) === 1 || Math.abs(b - c) === 1) return splitBet(near[0].n, near[near.length - 1].n);
    }
    var n;
    var hit = null;
    for (n = 1; n <= 36; n++) {
      var r = rectOf(cells[String(n)]);
      if (contains(r, x, y, 0)) { hit = { n: n, r: r }; break; }
    }
    if (!hit && near.length === 1) hit = near[0];
    if (!hit) return null;
    var r = hit.r;
    var bandX = edgeBand(r.width);
    var bandY = edgeBand(r.height);
    var nearL = x - r.left <= bandX;
    var nearR = r.right - x <= bandX;
    var nearT = y - r.top <= bandY;
    var nearB = r.bottom - y <= bandY;
    var col = Math.floor((hit.n - 1) / 3);
    var canLeft = col > 0;
    var canRight = col < 11;
    var canUp = hit.n % 3 !== 0;
    var canDown = hit.n % 3 !== 1;
    var horiz = (nearR && canRight) || (nearL && canLeft);
    var vert = (nearT && canUp) || (nearB && canDown);

    if (horiz && vert) {
      var leftNum = nearL && canLeft ? hit.n - 3 : hit.n;
      var lower = nearB && canDown ? leftNum - 1 : leftNum;
      return cornerBet(lower);
    }
    if (nearR && canRight) return splitBet(hit.n, hit.n + 3);
    if (nearL && canLeft) return splitBet(hit.n - 3, hit.n);
    if (nearT && canUp) return splitBet(hit.n, hit.n + 1);
    if (nearB && canDown) return splitBet(hit.n - 1, hit.n);
    return { type: 'straight', n: hit.n };
  }

  function hitTest(felt, x, y) {
    if (!felt) return null;
    var outside = hitOutside(felt, x, y);
    if (outside) return outside;
    var cells = cellMap(felt);
    var european = felt.getAttribute('data-euro') === '1';
    var gutter = hitGutter(felt, x, y, cells);
    if (gutter) return gutter;
    var zero = hitZero(felt, x, y, cells, european);
    if (zero && zero.type !== 'straight') return zero;
    var num = hitNumber(x, y, cells);
    if (num) return num;
    if (zero) return zero;
    return null;
  }

  function anchorFor(felt, bet, cells) {
    cells = cells || cellMap(felt);
    var board = felt.querySelector('.rfelt-board') || felt;
    var br = board.getBoundingClientRect();
    function mid(el) {
      var r = rectOf(el);
      return r ? { x: (r.left + r.right) / 2, y: (r.top + r.bottom) / 2 } : null;
    }
    function rel(pt) {
      if (!pt) return null;
      return { left: pt.x - br.left, top: pt.y - br.top };
    }
    if (bet.type === 'straight') {
      var c = cells[pocketKey(bet.n)];
      return rel(mid(c));
    }
    if (bet.type === 'split' && bet.nums) {
      var a = cells[pocketKey(bet.nums[0])];
      var b = cells[pocketKey(bet.nums[1])];
      var ra = rectOf(a), rb = rectOf(b);
      if (ra && rb) return rel({ x: (ra.left + ra.right + rb.left + rb.right) / 4, y: (ra.top + ra.bottom + rb.top + rb.bottom) / 4 });
    }
    if ((bet.type === 'street' || bet.type === 'six' || bet.type === 'trio' || bet.type === 'basket') && bet.nums) {
      if (bet.type === 'street' || bet.type === 'six') {
        var gutter = felt.querySelector('[data-gutter]');
        var gr = rectOf(gutter);
        var first = cells[pocketKey(sortNums(bet.nums)[0])];
        var last = cells[pocketKey(sortNums(bet.nums)[bet.nums.length - 1])];
        var rf = rectOf(first), rl = rectOf(last);
        if (gr && rf && rl) {
          var six = bet.type === 'six';
          var x = six ? (rf.right + rl.left) / 2 : (rf.left + rf.right) / 2;
          if (six && rl.left < rf.left) x = (rl.right + rf.left) / 2;
          return rel({ x: x, y: (gr.top + gr.bottom) / 2 });
        }
      }
      var pts = bet.nums.map(function (n) { return mid(cells[pocketKey(n)]); }).filter(Boolean);
      if (pts.length) {
        return rel({
          x: pts.reduce(function (s, p) { return s + p.x; }, 0) / pts.length,
          y: pts.reduce(function (s, p) { return s + p.y; }, 0) / pts.length
        });
      }
    }
    if (bet.type === 'corner' && bet.nums) {
      var rs = bet.nums.map(function (n) { return rectOf(cells[pocketKey(n)]); }).filter(Boolean);
      if (rs.length === 4) {
        return rel({
          x: (Math.max(rs[0].left, rs[1].left, rs[2].left, rs[3].left) + Math.min(rs[0].right, rs[1].right, rs[2].right, rs[3].right)) / 2,
          y: (Math.max(rs[0].top, rs[1].top, rs[2].top, rs[3].top) + Math.min(rs[0].bottom, rs[1].bottom, rs[2].bottom, rs[3].bottom)) / 2
        });
      }
    }
    var outSel = null;
    if (bet.type === 'dozen') outSel = '[data-out="dozen"][data-n="' + bet.n + '"]';
    else if (bet.type === 'column') outSel = '[data-out="column"][data-n="' + bet.n + '"]';
    else if (bet.type === 'bonus') outSel = '[data-out="bonus"]';
    else if (['low', 'high', 'even', 'odd', 'red', 'black'].indexOf(bet.type) !== -1) outSel = '[data-out="' + bet.type + '"]';
    if (outSel) {
      var oel = felt.querySelector(outSel);
      var or = rectOf(oel);
      var fr = felt.getBoundingClientRect();
      if (or) return { left: (or.left + or.right) / 2 - fr.left, top: (or.top + or.bottom) / 2 - fr.top, felt: true };
    }
    return null;
  }

  function paintChips(root, bets) {
    var felt = root && root.classList && root.classList.contains('rfelt') ? root : (root && root.querySelector ? root.querySelector('.rfelt') : null);
    if (!felt) return;
    felt.querySelectorAll('.bet-chip.placed').forEach(function (el) { el.remove(); });
    var layer = felt.querySelector('.rfelt-chips');
    if (!layer) return;
    layer.innerHTML = '';
    var cells = cellMap(felt);
    stacked(bets).forEach(function (bet) {
      var pos = anchorFor(felt, bet, cells);
      if (!pos) return;
      var chip = document.createElement('i');
      chip.className = 'bet-chip placed ' + chipClass(bet.amount);
      chip.setAttribute('data-chip', String(bet.amount));
      chip.setAttribute('data-bet-key', bet.key);
      chip.setAttribute('data-bet-type', bet.type);
      chip.textContent = moneyLabel(bet.amount);
      if (pos.felt) {
        chip.style.left = pos.left + 'px';
        chip.style.top = pos.top + 'px';
        felt.appendChild(chip);
      } else {
        chip.style.left = pos.left + 'px';
        chip.style.top = pos.top + 'px';
        layer.appendChild(chip);
      }
    });
    felt.querySelectorAll('button.on').forEach(function (btn) {
      var n = btn.getAttribute('data-num');
      var out = btn.getAttribute('data-out');
      var keep = false;
      (bets || []).forEach(function (b) {
        if (n != null && b.type === 'straight' && pocketKey(b.n) === n) keep = true;
        if (out === 'bonus' && b.type === 'bonus') keep = true;
        if (out === 'dozen' && b.type === 'dozen' && +b.n === +btn.getAttribute('data-n')) keep = true;
        if (out === 'column' && b.type === 'column' && +b.n === +btn.getAttribute('data-n')) keep = true;
        if (out && b.type === out) keep = true;
      });
      btn.classList.toggle('on', keep);
    });
  }

  function clearPreview(felt) {
    if (!felt) return;
    felt.querySelectorAll('.preview').forEach(function (el) { el.classList.remove('preview'); });
  }
  function previewBet(felt, bet) {
    clearPreview(felt);
    if (!felt || !bet) return;
    coveredPockets(bet).forEach(function (n) {
      var el = felt.querySelector('[data-num="' + pocketKey(n) + '"]');
      if (el) el.classList.add('preview');
    });
    if (bet.type === 'bonus') {
      var b = felt.querySelector('[data-out="bonus"]');
      if (b) b.classList.add('preview');
    }
    var outSel = null;
    if (bet.type === 'dozen') outSel = '[data-out="dozen"][data-n="' + bet.n + '"]';
    else if (bet.type === 'column') outSel = '[data-out="column"][data-n="' + bet.n + '"]';
    else if (['low', 'high', 'even', 'odd', 'red', 'black'].indexOf(bet.type) !== -1) outSel = '[data-out="' + bet.type + '"]';
    if (outSel) {
      var o = felt.querySelector(outSel);
      if (o) o.classList.add('preview');
    }
  }

  function pointForBet(felt, spec) {
    var cells = cellMap(felt);
    function mid(n) {
      var r = rectOf(cells[String(n)]);
      return r ? { x: (r.left + r.right) / 2, y: (r.top + r.bottom) / 2 } : null;
    }
    if (spec.type === 'straight') return mid(spec.n);
    if (spec.type === 'split') {
      var a = rectOf(cells[pocketKey(spec.nums[0])]);
      var b = rectOf(cells[pocketKey(spec.nums[1])]);
      if (a && b) return { x: (a.left + a.right + b.left + b.right) / 4, y: (a.top + a.bottom + b.top + b.bottom) / 4 };
    }
    if (spec.type === 'corner') {
      var rs = spec.nums.map(function (n) { return rectOf(cells[pocketKey(n)]); }).filter(Boolean);
      if (rs.length === 4) {
        return {
          x: (Math.max(rs[0].left, rs[1].left, rs[2].left, rs[3].left) + Math.min(rs[0].right, rs[1].right, rs[2].right, rs[3].right)) / 2,
          y: (Math.max(rs[0].top, rs[1].top, rs[2].top, rs[3].top) + Math.min(rs[0].bottom, rs[1].bottom, rs[2].bottom, rs[3].bottom)) / 2
        };
      }
    }
    if (spec.type === 'street' || spec.type === 'six') {
      var gutter = rectOf(felt.querySelector('[data-gutter]'));
      var first = rectOf(cells[pocketKey(sortNums(spec.nums)[0])]);
      var last = rectOf(cells[pocketKey(sortNums(spec.nums)[spec.nums.length - 1])]);
      if (gutter && first && last) {
        var six = spec.type === 'six';
        var x = six ? (Math.min(first.right, last.right) + Math.max(first.left, last.left)) / 2 : (first.left + first.right) / 2;
        if (six) x = (first.left < last.left ? first.right + last.left : last.right + first.left) / 2;
        return { x: x, y: (gutter.top + gutter.bottom) / 2 };
      }
    }
    if (spec.type === 'basket') {
      var z = rectOf(cells['0']);
      var z00 = rectOf(cells['00']);
      var n2 = rectOf(cells['2']);
      if (z && n2) {
        var zeroRight = Math.max(z.right, z00 ? z00.right : z.right);
        return { x: (zeroRight + n2.left) / 2, y: (n2.top + n2.bottom) / 2 };
      }
    }
    if (spec.type === 'trio' && spec.nums) {
      var trio = sortNums(spec.nums);
      var za = rectOf(cells['0']);
      var lo = rectOf(cells[String(trio[1])]);
      var hi = rectOf(cells[String(trio[2])]);
      if (za && lo && hi) return { x: (za.right + lo.left) / 2, y: (Math.min(lo.bottom, hi.bottom) + Math.max(lo.top, hi.top)) / 2 };
    }
    return null;
  }

  function pocketColor(p) {
    if (p === 'BONUS') return '#d4a017';
    if (p === 0 || p === '00' || p === '0') return '#00c978';
    return REDS[p] ? '#e0143c' : '#0b1630';
  }
  function polar(cx, cy, r, deg) {
    var a = (deg - 90) * Math.PI / 180;
    return [cx + r * Math.cos(a), cy + r * Math.sin(a)];
  }
  function wedge(cx, cy, r0, r1, a0, a1) {
    var p0 = polar(cx, cy, r1, a0);
    var p1 = polar(cx, cy, r1, a1);
    var p2 = polar(cx, cy, r0, a1);
    var p3 = polar(cx, cy, r0, a0);
    var large = (a1 - a0) > 180 ? 1 : 0;
    return 'M' + p0[0].toFixed(2) + ' ' + p0[1].toFixed(2)
      + ' A' + r1 + ' ' + r1 + ' 0 ' + large + ' 1 ' + p1[0].toFixed(2) + ' ' + p1[1].toFixed(2)
      + ' L' + p2[0].toFixed(2) + ' ' + p2[1].toFixed(2)
      + ' A' + r0 + ' ' + r0 + ' 0 ' + large + ' 0 ' + p3[0].toFixed(2) + ' ' + p3[1].toFixed(2)
      + ' Z';
  }
  function spans(pockets) {
    var bonus = pockets.indexOf('BONUS') !== -1;
    var n = pockets.length;
    if (!bonus) {
      var step = 360 / n;
      return pockets.map(function (_, i) { return { a0: i * step, a1: (i + 1) * step }; });
    }
    var unit = 360 / (n - 1 + 1.5);
    var used = 0;
    return pockets.map(function (p) {
      var span = p === 'BONUS' ? unit * 1.5 : unit;
      var a0 = used;
      used += span;
      return { a0: a0, a1: used };
    });
  }
  function wheelSvg(pockets, opts) {
    opts = opts || {};
    var cx = 100, cy = 100;
    var parts = spans(pockets);
    var uid = 'w' + String(opts.hub || 've').replace(/\W/g, '') + pockets.length;
    var html = '<svg class="wheel-svg" viewBox="0 0 200 200" aria-hidden="true">';
    html += '<defs>'
      + '<radialGradient id="' + uid + 'bowl" cx="38%" cy="32%" r="70%"><stop offset="0%" stop-color="#3a1a78"/><stop offset="55%" stop-color="#160c38"/><stop offset="100%" stop-color="#070414"/></radialGradient>'
      + '<linearGradient id="' + uid + 'brass" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#7af6ff"/><stop offset="45%" stop-color="#c46bff"/><stop offset="100%" stop-color="#ff4fd8"/></linearGradient>'
      + '<radialGradient id="' + uid + 'hub" cx="40%" cy="35%" r="65%"><stop offset="0%" stop-color="#d8fbff"/><stop offset="55%" stop-color="#6a4cff"/><stop offset="100%" stop-color="#1a0a40"/></radialGradient>'
      + '</defs>';
    html += '<circle cx="100" cy="100" r="99" fill="url(#' + uid + 'bowl)"/>';
    html += '<circle cx="100" cy="100" r="95.5" fill="none" stroke="url(#' + uid + 'brass)" stroke-width="3.2"/>';
    html += '<circle cx="100" cy="100" r="93.2" fill="none" stroke="#ffe7a0" stroke-width="0.6" opacity=".55"/>';
    for (var led = 0; led < 24; led++) {
      var lp = polar(cx, cy, 96.6, led * 15);
      html += '<circle class="wheel-led" cx="' + lp[0].toFixed(2) + '" cy="' + lp[1].toFixed(2) + '" r="1.25" fill="' + (led % 3 === 0 ? '#7af6ff' : led % 3 === 1 ? '#ff4fd8' : '#c46bff') + '"/>';
    }
    pockets.forEach(function (p, i) {
      var a0 = parts[i].a0, a1 = parts[i].a1;
      html += '<path d="' + wedge(cx, cy, 58, 91, a0, a1) + '" fill="' + pocketColor(p) + '" stroke="#9ef6ff" stroke-width="0.35"/>';
      var mid = (a0 + a1) / 2;
      var pos = polar(cx, cy, 76, mid);
      var rot = mid;
      var label = String(p);
      var size = label === 'BONUS' ? 7.2 : (label.length > 1 ? 8.8 : 10.6);
      html += '<text class="wheel-num" x="' + pos[0].toFixed(2) + '" y="' + pos[1].toFixed(2) + '" transform="rotate(' + rot.toFixed(2) + ' ' + pos[0].toFixed(2) + ' ' + pos[1].toFixed(2) + ')" font-size="' + size + '">' + label + '</text>';
      var peg = polar(cx, cy, 54.5, a0);
      html += '<rect class="wheel-deflect" x="' + (peg[0] - 1.3).toFixed(2) + '" y="' + (peg[1] - 2.4).toFixed(2) + '" width="2.6" height="4.8" rx="0.6" transform="rotate(' + a0.toFixed(2) + ' ' + peg[0].toFixed(2) + ' ' + peg[1].toFixed(2) + ')" fill="url(#' + uid + 'brass)"/>';
    });
    html += '<circle cx="100" cy="100" r="52" fill="#0a0820" stroke="url(#' + uid + 'brass)" stroke-width="2.4"/>';
    for (var sp = 0; sp < 8; sp++) {
      var a = sp * 45;
      var s0 = polar(cx, cy, 24, a);
      var s1 = polar(cx, cy, 50, a);
      html += '<line x1="' + s0[0].toFixed(2) + '" y1="' + s0[1].toFixed(2) + '" x2="' + s1[0].toFixed(2) + '" y2="' + s1[1].toFixed(2) + '" stroke="#7af6ff" stroke-width="1.4" opacity=".8"/>';
    }
    html += '<circle cx="100" cy="100" r="23" fill="url(#' + uid + 'hub)" stroke="#fff1b8" stroke-width="1.2"/>';
    html += '<circle cx="100" cy="100" r="16" fill="#12082c" stroke="#ff4fd8" stroke-width="1"/>';
    html += '<text class="wheel-hub" x="100" y="104">' + (opts.hub || 'VE') + '</text>';
    html += '</svg>';
    return html;
  }

  function calloutHtml(win) {
    if (win == null || win === '') return '<div class="wheel-call" hidden></div>';
    return '<div class="wheel-call">' + win + '</div>';
  }

  function flatWheel(opts) {
    var pockets = opts.pockets;
    var spin = opts.spinning ? ' spinning' : '';
    return '<div class="rwheel-wrap">'
      + '<div class="rwheel-pointer" aria-hidden="true"></div>'
      + '<div class="rwheel numbered' + spin + '" id="' + (opts.id || 'rwheel') + '">' + wheelSvg(pockets, { hub: opts.hub }) + '<i class="rball' + (opts.spinning ? ' live' : '') + '" id="' + (opts.ballId || 'rball') + '"></i></div>'
      + calloutHtml(opts.win)
      + '</div>';
  }

  function verticalWheel(opts) {
    var phaseSpin = opts.spinning ? ' spinning' : '';
    var html = '<div class="vwheel-scene' + (opts.dual ? ' dual' : '') + '">';
    if (opts.rocket) html += '<i class="wheel-rocket" aria-hidden="true"></i>';
    if (opts.dual) {
      html += '<div class="vwheel outer numbered' + phaseSpin + '" id="' + (opts.outerId || 'dsOuter') + '">' + wheelSvg(opts.pockets, { hub: '' }) + '</div>';
      html += '<div class="vwheel inner numbered' + phaseSpin + '" id="' + (opts.innerId || 'dsInner') + '">' + wheelSvg(opts.pockets, { hub: '2X' }) + '</div>';
    } else {
      html += '<div class="vwheel numbered' + phaseSpin + '" id="' + (opts.id || 'vwheel') + '">' + wheelSvg(opts.pockets, { hub: opts.hub || 'VE' }) + '</div>';
    }
    if (opts.pegs && !opts.dual) {
      html += '<div class="plinko wheel-pegs" id="' + (opts.plinkoId || 'plinko') + '">';
      for (var r = 0; r < 5; r++) {
        html += '<div class="plinko-row">';
        var cols = r % 2 ? 6 : 5;
        for (var c = 0; c < cols; c++) html += '<i class="peg"></i>';
        html += '</div>';
      }
      html += '<i class="dropball" id="' + (opts.ballId || 'ball') + '" hidden></i></div>';
    }
    html += '<i class="vpointer"></i>' + calloutHtml(opts.win) + '</div>';
    return html;
  }

  window.VERouletteUI = {
    REDS: REDS,
    EURO: EURO,
    AMERICAN: AMERICAN,
    DOUBLE: DOUBLE,
    chipHtml: chipHtml,
    moneyLabel: moneyLabel,
    feltHtml: feltHtml,
    flatWheel: flatWheel,
    verticalWheel: verticalWheel,
    wheelSvg: wheelSvg,
    straightAmt: straightAmt,
    typeAmt: typeAmt,
    covers: covers,
    betKey: betKey,
    sameBet: sameBet,
    stacked: stacked,
    describeBet: describeBet,
    coveredPockets: coveredPockets,
    hitTest: hitTest,
    paintChips: paintChips,
    previewBet: previewBet,
    clearPreview: clearPreview,
    pointForBet: pointForBet,
    sortNums: sortNums,
    amountForKey: function (bets, key) {
      return (bets || []).reduce(function (a, b) { return a + (betKey(b) === key ? (b.amount || 0) : 0); }, 0);
    },
    removeKey: function (bets, key) {
      return (bets || []).filter(function (b) { return betKey(b) !== key; });
    },
    betFromKey: function (bets, key) {
      var found = null;
      (bets || []).forEach(function (b) { if (betKey(b) === key) found = b; });
      return found;
    }
  };
})();
