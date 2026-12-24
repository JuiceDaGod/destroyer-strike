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
  function chipHtml(cents) {
    if (!cents) return '';
    return '<i class="bet-chip ' + chipClass(cents) + '" data-chip="' + cents + '">' + moneyLabel(cents) + '</i>';
  }
  function pocketKey(n) { return String(n); }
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
  function insideAmt(bets, n) {
    return amountOn(bets, function (b) {
      return b.type !== 'straight' && b.type !== 'bonus' && covers(b, n) && (b.type === 'split' || b.type === 'street' || b.type === 'corner' || b.type === 'six');
    });
  }

  function spot(act, extra, cls, style, label, amt, more) {
    var on = amt ? ' on' : '';
    return '<button type="button" class="' + cls + on + '" data-act="' + act + '"' + extra + (style ? ' style="' + style + '"' : '') + '>'
      + '<span class="spot-lab">' + label + '</span>' + chipHtml(amt) + (more || '') + '</button>';
  }

  function feltHtml(opts) {
    var bets = opts.bets || [];
    var prefix = opts.prefix;
    var european = !!opts.european;
    var bonus = !!opts.bonus;
    var html = '<div class="rfelt' + (bonus ? ' ds' : '') + (european ? ' euro' : '') + '">';
    html += '<div class="rfelt-zero">';
    if (european) {
      html += spot(prefix + '-straight', ' data-n="0"', 'rz green' + (opts.multNumber === 0 ? ' cosmic-hit' : ''), '', '0', straightAmt(bets, 0) + insideAmt(bets, 0), (opts.multNumber === 0 && opts.multiplier) ? '<i class="cosmic-badge">' + Number(opts.multiplier).toFixed(1) + '×</i>' : '');
    } else {
      html += spot(prefix + '-straight', ' data-n="0"', 'rz green', '', '0', straightAmt(bets, 0) + insideAmt(bets, 0));
      html += spot(prefix + '-straight', ' data-n="00"', 'rz green', '', '00', straightAmt(bets, '00') + insideAmt(bets, '00'));
    }
    html += '</div>';
    if (bonus) {
      html += spot(prefix + '-bonus', '', 'bonus-spot', '', 'BONUS (11:1)', typeAmt(bets, 'bonus'));
    }
    html += '<div class="rfelt-grid">';
    for (var n = 1; n <= 36; n++) {
      var red = REDS[n];
      var amt = straightAmt(bets, n) + insideAmt(bets, n);
      var extra = '';
      if (opts.multNumber === n && opts.multiplier) {
        extra = '<i class="cosmic-badge">' + Number(opts.multiplier).toFixed(1) + '×</i>';
      }
      html += spot(prefix + '-straight', ' data-n="' + n + '"', 'rn ' + (red ? 'red' : 'black') + (opts.multNumber === n ? ' cosmic-hit' : ''), '', String(n), amt, extra);
    }
    html += '</div>';
    html += '<div class="rfelt-cols">';
    html += spot(prefix + '-col', ' data-n="1"', 'ro', '', '2:1', typeAmt(bets, 'column', 1));
    html += spot(prefix + '-col', ' data-n="2"', 'ro', '', '2:1', typeAmt(bets, 'column', 2));
    html += spot(prefix + '-col', ' data-n="3"', 'ro', '', '2:1', typeAmt(bets, 'column', 3));
    html += '</div>';
    html += '<div class="rfelt-doz">';
    html += spot(prefix + '-dozen', ' data-n="1"', 'ro', '', '1st 12', typeAmt(bets, 'dozen', 1));
    html += spot(prefix + '-dozen', ' data-n="2"', 'ro', '', '2nd 12', typeAmt(bets, 'dozen', 2));
    html += spot(prefix + '-dozen', ' data-n="3"', 'ro', '', '3rd 12', typeAmt(bets, 'dozen', 3));
    html += '</div>';
    html += '<div class="rfelt-even">';
    html += spot(prefix + '-out', ' data-id="low"', 'ro', '', '1–18', typeAmt(bets, 'low'));
    html += spot(prefix + '-out', ' data-id="even"', 'ro', '', 'EVEN', typeAmt(bets, 'even'));
    html += spot(prefix + '-out', ' data-id="red"', 'ro red-out', '', '<i class="dia red"></i> RED', typeAmt(bets, 'red'));
    html += spot(prefix + '-out', ' data-id="black"', 'ro black-out', '', '<i class="dia black"></i> BLACK', typeAmt(bets, 'black'));
    html += spot(prefix + '-out', ' data-id="odd"', 'ro', '', 'ODD', typeAmt(bets, 'odd'));
    html += spot(prefix + '-out', ' data-id="high"', 'ro', '', '19–36', typeAmt(bets, 'high'));
    html += '</div></div>';
    if (opts.modes) {
      html += '<div class="rfelt-modes">'
        + '<button type="button" class="btn' + (opts.mode === 'split' ? ' gold' : '') + '" data-act="' + prefix + '-mode" data-id="split">SPLIT</button>'
        + '<button type="button" class="btn' + (opts.mode === 'street' ? ' gold' : '') + '" data-act="' + prefix + '-mode" data-id="street">STREET</button>'
        + '<button type="button" class="btn' + (opts.mode === 'corner' ? ' gold' : '') + '" data-act="' + prefix + '-mode" data-id="corner">CORNER</button>'
        + '<button type="button" class="btn' + (opts.mode === 'six' ? ' gold' : '') + '" data-act="' + prefix + '-mode" data-id="six">SIX LINE</button>'
        + '</div>';
    }
    return html;
  }

  function pocketColor(p) {
    if (p === 'BONUS') return '#d4a017';
    if (p === 0 || p === '00' || p === '0') return '#0a7a32';
    return REDS[p] ? '#b01018' : '#161616';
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
      + '<radialGradient id="' + uid + 'bowl" cx="38%" cy="32%" r="70%"><stop offset="0%" stop-color="#8a5428"/><stop offset="55%" stop-color="#4a2810"/><stop offset="100%" stop-color="#1a0c06"/></radialGradient>'
      + '<linearGradient id="' + uid + 'brass" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#fff1b8"/><stop offset="45%" stop-color="#d4a03a"/><stop offset="100%" stop-color="#7a5410"/></linearGradient>'
      + '<radialGradient id="' + uid + 'hub" cx="40%" cy="35%" r="65%"><stop offset="0%" stop-color="#ffe7a0"/><stop offset="55%" stop-color="#c8962a"/><stop offset="100%" stop-color="#5a3a08"/></radialGradient>'
      + '</defs>';
    html += '<circle cx="100" cy="100" r="99" fill="url(#' + uid + 'bowl)"/>';
    html += '<circle cx="100" cy="100" r="95.5" fill="none" stroke="url(#' + uid + 'brass)" stroke-width="3.2"/>';
    html += '<circle cx="100" cy="100" r="93.2" fill="none" stroke="#ffe7a0" stroke-width="0.6" opacity=".55"/>';
    for (var led = 0; led < 24; led++) {
      var lp = polar(cx, cy, 96.6, led * 15);
      html += '<circle class="wheel-led" cx="' + lp[0].toFixed(2) + '" cy="' + lp[1].toFixed(2) + '" r="1.15" fill="#fff6c8"/>';
    }
    pockets.forEach(function (p, i) {
      var a0 = parts[i].a0, a1 = parts[i].a1;
      html += '<path d="' + wedge(cx, cy, 58, 91, a0, a1) + '" fill="' + pocketColor(p) + '" stroke="#f0d78a" stroke-width="0.4"/>';
      var mid = (a0 + a1) / 2;
      var pos = polar(cx, cy, 76, mid);
      var rot = mid;
      var label = String(p);
      var size = label === 'BONUS' ? 7.2 : (label.length > 1 ? 8.8 : 10.6);
      html += '<text class="wheel-num" x="' + pos[0].toFixed(2) + '" y="' + pos[1].toFixed(2) + '" transform="rotate(' + rot.toFixed(2) + ' ' + pos[0].toFixed(2) + ' ' + pos[1].toFixed(2) + ')" font-size="' + size + '">' + label + '</text>';
      var peg = polar(cx, cy, 54.5, a0);
      html += '<rect class="wheel-deflect" x="' + (peg[0] - 1.3).toFixed(2) + '" y="' + (peg[1] - 2.4).toFixed(2) + '" width="2.6" height="4.8" rx="0.6" transform="rotate(' + a0.toFixed(2) + ' ' + peg[0].toFixed(2) + ' ' + peg[1].toFixed(2) + ')" fill="url(#' + uid + 'brass)"/>';
    });
    html += '<circle cx="100" cy="100" r="52" fill="#1a1008" stroke="url(#' + uid + 'brass)" stroke-width="2.4"/>';
    for (var sp = 0; sp < 8; sp++) {
      var a = sp * 45;
      var s0 = polar(cx, cy, 24, a);
      var s1 = polar(cx, cy, 50, a);
      html += '<line x1="' + s0[0].toFixed(2) + '" y1="' + s0[1].toFixed(2) + '" x2="' + s1[0].toFixed(2) + '" y2="' + s1[1].toFixed(2) + '" stroke="#e0b44a" stroke-width="1.6" opacity=".85"/>';
    }
    html += '<circle cx="100" cy="100" r="23" fill="url(#' + uid + 'hub)" stroke="#fff1b8" stroke-width="1.2"/>';
    html += '<circle cx="100" cy="100" r="16" fill="#2a1808" stroke="#e0b44a" stroke-width="1"/>';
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
    if (opts.dual) {
      html += '<div class="vwheel outer numbered' + phaseSpin + '" id="' + (opts.outerId || 'dsOuter') + '">' + wheelSvg(opts.pockets, { hub: '' }) + '</div>';
      html += '<div class="vwheel inner numbered' + phaseSpin + '" id="' + (opts.innerId || 'dsInner') + '">' + wheelSvg(opts.pockets, { hub: '2X' }) + '</div>';
    } else {
      html += '<div class="vwheel numbered' + phaseSpin + '" id="' + (opts.id || 'vwheel') + '">' + wheelSvg(opts.pockets, { hub: opts.hub || 'VE' }) + '</div>';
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
    typeAmt: typeAmt
  };
})();
