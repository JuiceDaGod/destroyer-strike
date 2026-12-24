/* Shared table chrome, cards, chips, settlement, and hand pay for floor games. */
(function () {
  var CHIPS = [100, 500, 2500, 10000, 50000];
  var CRAPS_CHIPS = [100, 500, 1000, 2500, 5000, 10000, 50000, 100000];

  function $(id) { return document.getElementById(id); }
  function num(v) { return Number.isFinite(v) ? v : 0; }

  function splitPlay(stage, panel) {
    return '<div class="split-play"><div class="play-stage">' + stage + '</div><div class="play-panel">' + panel + '</div></div>';
  }

  function chrome(title) {
    return ''
      + '<div id="cabinet" class="floor-cab">'
      + '<div id="candle" aria-hidden="true"><i></i></div>'
      + '<header class="marquee">'
      + '<div class="bulbs"></div>'
      + '<button id="toLobby" type="button" data-act="lobby">LOBBY</button>'
      + '<h1>' + title + '</h1>'
      + '<button id="vol" type="button" data-act="mute" aria-label="Sound"></button>'
      + '</header>'
      + '<button id="wallet" type="button" data-act="wallet"></button>'
      + '<div class="floor-body" id="floorBody"></div>'
      + '<div class="action-bar" id="actionBar"></div>'
      + '<div class="meters">'
      + '<div><span>CREDITS</span><b id="mCred">$0.00</b><small id="mCredDol">on machine</small></div>'
      + '<div><span>BET</span><b id="mBet">$0.00</b><small id="mBetDol">this round</small></div>'
      + '<div><span>WIN</span><b id="mWin">$0.00</b><small id="mWinDol">last pay</small></div>'
      + '</div>'
      + '<div class="floor-bank">'
      + '<button type="button" class="btn bill" data-act="bill">BILL IN</button>'
      + '<button type="button" class="btn cash" data-act="cash">CASH OUT</button>'
      + '<button type="button" class="btn ghost" data-act="help">RULES</button>'
      + '</div></div>';
  }

  function setActions(html) {
    var bar = $('actionBar');
    if (bar) bar.innerHTML = html || '';
  }

  function moneyLabel(cents) {
    cents = Math.round(num(cents));
    if (cents <= 0) return '';
    if (cents % 100 === 0) return '$' + (cents / 100);
    return '$' + (cents / 100).toFixed(2);
  }
  function chipClass(cents) {
    if (cents >= 100000) return 'c100000';
    if (cents >= 50000) return 'c50000';
    if (cents >= 10000) return 'c10000';
    if (cents >= 5000) return 'c5000';
    if (cents >= 2500) return 'c2500';
    if (cents >= 1000) return 'c1000';
    if (cents >= 500) return 'c500';
    return 'c100';
  }
  function betChip(cents, key) {
    if (!cents) return '';
    return '<i class="bet-chip placed ' + chipClass(cents) + '" data-chip="' + cents + '"' + (key ? ' data-bet-key="' + key + '"' : '') + '>' + moneyLabel(cents) + '</i>';
  }
  function spotBtn(act, id, label, amt, extraClass) {
    return '<button type="button" class="bet-spot' + (amt ? ' on' : '') + (extraClass ? ' ' + extraClass : '') + '" data-act="' + act + '" data-id="' + id + '" data-dnd-spot="' + id + '" data-dnd-label="' + String(label).replace(/"/g, '') + '">'
      + '<span class="spot-lab">' + label + '</span>' + betChip(amt, id) + '</button>';
  }

  function cardHtml(c, extra) {
    if (!c) return '<div class="pcard back' + (extra ? ' ' + extra : '') + '" aria-hidden="true"><i class="pc-crest"></i></div>';
    var M = window.CasinoMath;
    var red = M.isRed(c) ? ' red' : '';
    var rank = M.rankLabel(c);
    var suit = M.suitLabel(c);
    return '<div class="pcard' + red + (extra ? ' ' + extra : '') + '">'
      + '<span class="pc-corner tl"><b>' + rank + '</b><i>' + suit + '</i></span>'
      + '<span class="pc-pip">' + suit + '</span>'
      + '<span class="pc-corner br"><b>' + rank + '</b><i>' + suit + '</i></span>'
      + '</div>';
  }

  function dieHtml(n, extra) {
    var face = n == null || n === '?' ? '?' : String(n);
    var pips = '';
    var map = {
      1: [5], 2: [1, 9], 3: [1, 5, 9], 4: [1, 3, 7, 9], 5: [1, 3, 5, 7, 9], 6: [1, 3, 4, 6, 7, 9]
    };
    if (map[n]) {
      pips = '<span class="pips" aria-hidden="true">' + [1, 2, 3, 4, 5, 6, 7, 8, 9].map(function (i) {
        return '<i class="' + (map[n].indexOf(i) !== -1 ? 'on' : '') + '"></i>';
      }).join('') + '</span>';
    }
    return '<span class="die-face' + (extra ? ' ' + extra : '') + '">' + pips + '<b>' + face + '</b></span>';
  }

  function paintDie(el, n) {
    if (!el) return;
    el.innerHTML = dieHtml(n);
    el.setAttribute('data-face', n == null ? '?' : String(n));
  }

  function chipHtml(cents, selected) {
    var label = cents >= 10000 ? ('$' + (cents / 100)) : (cents >= 100 ? ('$' + (cents / 100)) : (cents + '¢'));
    if (cents === 100) label = '$1';
    if (cents === 500) label = '$5';
    if (cents === 2500) label = '$25';
    if (cents === 10000) label = '$100';
    if (cents === 1000) label = '$10';
    if (cents === 5000) label = '$50';
    if (cents === 50000) label = '$500';
    if (cents === 100000) label = '$1,000';
    return '<button type="button" class="chip c' + cents + (selected ? ' on' : '') + '" data-act="chip" data-cents="' + cents + '"><span>' + label + '</span></button>';
  }

  function rackHtml(selected, list) {
    return '<div class="chip-rack">' + (list || CHIPS).map(function (c) { return chipHtml(c, c === selected); }).join('') + '</div>';
  }

  function paintMeters(api, slot, bet, win) {
    api.paintWallet();
    api.paintMute();
    if ($('mCred')) $('mCred').textContent = api.money(slot.machine);
    if ($('mBet')) $('mBet').textContent = api.money(bet || 0);
    if ($('mWin')) $('mWin').textContent = api.money(win || 0);
    var cab = $('cabinet');
    if (cab) cab.classList.toggle('alarm', !!slot.handpay);
    if ($('toLobby')) $('toLobby').disabled = !!slot.handpay;
    if ($('wallet')) $('wallet').disabled = !!slot.handpay;
  }

  function sndCard(api) { api.tone(720, 0.05, 'triangle', 0.04); api.tone(240, 0.04, 'square', 0.02); }
  function sndChip(api) { api.tone(980, 0.04, 'square', 0.035); }
  function sndWheel(api) { api.tone(180 + Math.random() * 40, 0.03, 'square', 0.03); }
  function sndDice(api) { api.tone(140, 0.06, 'square', 0.04); api.tone(90, 0.08, 'sawtooth', 0.03); }

  function helpFoot(api) {
    return '<h3>WALLET</h3><ul>'
      + '<li>BILL IN moves pocket cash onto this machine. CASH OUT prints a ticket. LOBBY leaves credits here or prints them.</li>'
      + '<li>Tickets insert back into the machine or redeem to pocket at the cashier.</li>'
      + '<li>A single payout of ' + api.money(api.HAND_PAY) + ' or more is a hand pay. The attendant credits it, prints a ticket, or pays your pocket.</li>'
      + '<li>The ATM adds pocket cash for a ' + api.money(api.ATM_FEE) + ' fee. The marker limit is ' + api.money(api.MARKER_LIMIT) + ' at 4%.</li>'
      + '<li>This is play money stored on this phone. Nothing here is a real wager.</li></ul>'
      + '<div class="acts"><button type="button" class="btn ghost" data-act="close">Close</button></div>';
  }

  function openHandpay(api, slot, render) {
    if (api.sheetKind() === 'handpay') return;
    api.stopBell();
    var hp = slot.handpay;
    api.openSheet('<div class="hp"><h2>HAND PAY</h2><p>CALL ATTENDANT</p><div class="hp-amt">' + api.money(hp.cents) + '</div>'
      + (hp.note ? '<p>' + hp.note + '</p>' : '')
      + '<div class="attendant">' + api.attendant() + '<p>That prize locks the machine. I can put it on the credit meter, print a ticket, or hand you the cash.</p></div>'
      + '<div class="acts"><button type="button" class="btn gold" data-act="hp-credit">Credit the machine</button>'
      + '<button type="button" class="btn" data-act="hp-ticket">Print a ticket</button>'
      + '<button type="button" class="btn" data-act="hp-cash">Pay cash to pocket</button></div></div>', { lock: true, kind: 'handpay' });
    api.startBell();
    if (render) render();
  }

  function payHand(api, slot, kind, render) {
    var hp = slot.handpay;
    if (!hp) return;
    var cents = hp.cents;
    if (kind === 'credit') {
      slot.machine += cents;
      api.log('hp-credit', cents, 'Hand pay to credits');
    } else if (kind === 'ticket') {
      var ticket = api.giveTicket(cents, 'handpay');
      api.log('hp-ticket', cents, ticket.id);
      api.sndPrint();
    } else {
      api.getS().pocket += cents;
      api.log('hp-cash', cents, 'Hand pay cash');
    }
    api.noteWin(cents);
    api.noteHandpay(cents);
    slot.handpay = null;
    api.stopBell();
    api.save();
    if (kind === 'ticket') {
      var last = api.getS().tickets[api.getS().tickets.length - 1];
      api.unlockSheet();
      api.replaceSheet('<h2>HAND PAY TICKET</h2>' + api.voucher(last) + '<div class="acts"><button type="button" class="btn gold" data-act="close">Done</button></div>');
      api.toast('Ticket printed');
      if (render) render();
      return;
    }
    api.unlockSheet();
    api.closeTop();
    api.toast(kind === 'credit' ? 'Paid to credits' : 'Cash to pocket');
    if (render) render();
  }

  function pace(api, kind) {
    if (api.FAST) return 12;
    if (kind === 'deal') return 420;
    if (kind === 'wheel') return 2200;
    if (kind === 'drop') return 2000;
    if (kind === 'dice') return 1200;
    if (kind === 'keno') return 140;
    if (kind === 'bingo') return 90;
    if (kind === 'reveal') return 480;
    return 400;
  }

  function announce(api, slot, info, render) {
    info = info || {};
    slot.resultOpen = true;
    var title = info.title || 'ROUND OVER';
    var detail = info.detail || '';
    var kind = info.tone || (info.payout > (info.wagered || 0) ? 'win' : (info.payout === (info.wagered || 0) && info.wagered ? 'push' : 'lose'));
    api.openSheet(
      '<div class="result-card ' + kind + '" id="resultCard">'
      + '<div class="result-kicker">ROUND RESULT</div>'
      + '<h2 id="resultTitle">' + title + '</h2>'
      + (detail ? '<p id="resultDetail">' + detail + '</p>' : '')
      + '<div class="acts"><button type="button" class="btn gold" data-act="result-ok" id="resultOk">CONTINUE</button></div>'
      + '</div>',
      { lock: true, kind: 'result' }
    );
    if (render) render();
  }

  function finishRound(api, slot, opts, render) {
    opts = opts || {};
    var payout = Math.max(0, Math.round(num(opts.payout)));
    var wagered = Math.max(0, Math.round(num(opts.wagered)));
    var kind = settle(api, slot, payout, opts.note || opts.detail || '');
    var title = opts.title;
    if (!title) {
      if (payout > wagered) title = 'YOU WIN! +' + api.money(payout);
      else if (wagered && payout === wagered) title = 'PUSH — BET RETURNED';
      else if (payout > 0) title = 'YOU WIN! +' + api.money(payout);
      else title = 'HOUSE WINS';
    }
    var net = payout - wagered;
    var mathLine = '';
    if (wagered > 0) {
      mathLine = 'Total bet ' + api.money(wagered)
        + ' · Total paid ' + api.money(payout)
        + ' · Net ' + (net > 0 ? '+' : '') + api.money(net);
    } else if (payout > 0) {
      mathLine = 'Paid to credits ' + api.money(payout);
    }
    var detail = opts.detail || '';
    if (mathLine && detail.indexOf('Total paid') === -1 && detail.indexOf('Paid to credits') === -1) {
      detail = detail ? (detail + ' · ' + mathLine) : mathLine;
    }
    announce(api, slot, {
      title: title,
      detail: detail,
      payout: payout,
      wagered: wagered,
      tone: opts.tone
    }, render);
    return kind;
  }

  function settle(api, slot, payout, note) {
    payout = Math.max(0, Math.round(num(payout)));
    api.noteRound(payout);
    slot.lastWin = payout;
    if (payout >= api.HAND_PAY) {
      slot.handpay = { cents: payout, note: note || '' };
      api.log('handpay', payout, note || '');
      api.save();
      return 'handpay';
    }
    slot.machine += payout;
    if (payout) api.noteWin(payout);
    api.log('round', payout, note || '');
    api.save();
    if (payout > 0) {
      if (payout >= 50000) api.sndBig();
      else api.sndCoin();
    }
    return 'paid';
  }

  function takeBet(api, slot, cents) {
    if (cents <= 0) return 'Place a bet.';
    if (slot.machine < cents) return 'Not enough credits.';
    slot.machine -= cents;
    api.addWager(cents);
    return '';
  }

  function clampAdd(requested, available, spotMax, currentSpot, tableMax, currentTable) {
    var M = window.CasinoMath;
    if (M && M.clampAdd) return M.clampAdd(requested, available, spotMax, currentSpot, tableMax, currentTable);
    requested = Math.max(0, Math.round(requested || 0));
    available = Math.max(0, Math.round(available || 0));
    return Math.max(0, Math.min(requested, available));
  }

  function freshBase(extra) {
    return Object.assign({ machine: 0, round: null, handpay: null, lastWin: 0, chip: 500 }, extra || {});
  }
  function normalizeBase(st, extra) {
    st = st || {};
    st.machine = num(st.machine);
    st.lastWin = num(st.lastWin);
    st.chip = CRAPS_CHIPS.indexOf(st.chip) === -1 ? 500 : st.chip;
    if (extra) extra(st);
    return st;
  }

  window.VEFloor = {
    CHIPS: CHIPS,
    CRAPS_CHIPS: CRAPS_CHIPS,
    $: $,
    chrome: chrome,
    setActions: setActions,
    betChip: betChip,
    spotBtn: spotBtn,
    splitPlay: splitPlay,
    cardHtml: cardHtml,
    dieHtml: dieHtml,
    paintDie: paintDie,
    rackHtml: rackHtml,
    bindChips: function (table) { if (window.VEChipDnd) window.VEChipDnd.register(table); },
    paintMeters: paintMeters,
    sndCard: sndCard,
    sndChip: sndChip,
    sndWheel: sndWheel,
    sndDice: sndDice,
    helpFoot: helpFoot,
    openHandpay: openHandpay,
    payHand: payHand,
    settle: settle,
    announce: announce,
    finishRound: finishRound,
    pace: pace,
    takeBet: takeBet,
    clampAdd: clampAdd,
    SPOT_MAX: 50000,
    TABLE_MAX: 500000,
    freshBase: freshBase,
    normalizeBase: normalizeBase
  };
})();
