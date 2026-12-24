/* Shared table chrome, cards, chips, settlement, and hand pay for floor games. */
(function () {
  var CHIPS = [100, 500, 2500, 10000, 50000];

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

  function cardHtml(c, extra) {
    if (!c) return '<div class="pcard back" aria-hidden="true"></div>';
    var M = window.CasinoMath;
    var red = M.isRed(c) ? ' red' : '';
    return '<div class="pcard' + red + (extra ? ' ' + extra : '') + '"><b>' + M.rankLabel(c) + '</b><i>' + M.suitLabel(c) + '</i></div>';
  }

  function chipHtml(cents, selected) {
    var label = cents >= 10000 ? ('$' + (cents / 100)) : (cents >= 100 ? ('$' + (cents / 100)) : (cents + '¢'));
    if (cents === 100) label = '$1';
    if (cents === 500) label = '$5';
    if (cents === 2500) label = '$25';
    if (cents === 10000) label = '$100';
    if (cents === 50000) label = '$500';
    return '<button type="button" class="chip c' + cents + (selected ? ' on' : '') + '" data-act="chip" data-cents="' + cents + '">' + label + '</button>';
  }

  function rackHtml(selected) {
    return '<div class="chip-rack">' + CHIPS.map(function (c) { return chipHtml(c, c === selected); }).join('') + '</div>';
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

  function freshBase(extra) {
    return Object.assign({ machine: 0, round: null, handpay: null, lastWin: 0, chip: 500 }, extra || {});
  }
  function normalizeBase(st, extra) {
    st = st || {};
    st.machine = num(st.machine);
    st.lastWin = num(st.lastWin);
    st.chip = CHIPS.indexOf(st.chip) === -1 ? 500 : st.chip;
    if (extra) extra(st);
    return st;
  }

  window.VEFloor = {
    CHIPS: CHIPS,
    $: $,
    chrome: chrome,
    splitPlay: splitPlay,
    cardHtml: cardHtml,
    rackHtml: rackHtml,
    paintMeters: paintMeters,
    sndCard: sndCard,
    sndChip: sndChip,
    sndWheel: sndWheel,
    sndDice: sndDice,
    helpFoot: helpFoot,
    openHandpay: openHandpay,
    payHand: payHand,
    settle: settle,
    takeBet: takeBet,
    freshBase: freshBase,
    normalizeBase: normalizeBase
  };
})();
