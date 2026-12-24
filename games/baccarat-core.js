(function () {
  var M = window.CasinoMath;
  var F = window.VEFloor;

  function mountBaccarat(api, cfg) {
    var slot = api.gs();
    var busy = false;
    var shoe = [];

    function ensureShoe() { if (shoe.length < 16) shoe = M.makeShoe(8); }
    function canLeave() { return !slot.round && !slot.handpay && !busy; }
    function setStatus(msg) { var el = F.$('floorStatus'); if (el) el.textContent = msg; }

    function roads() {
      var hist = slot.history || [];
      var beads = hist.slice(-24).map(function (o) {
        return '<i class="bead ' + o + '">' + o.charAt(0).toUpperCase() + '</i>';
      }).join('');
      var cols = [], last = null, col = [];
      hist.forEach(function (o) {
        if (o === 'tie') { if (col.length) col[col.length - 1] += 'T'; return; }
        if (o !== last) { if (col.length) cols.push(col); col = [o]; last = o; }
        else col.push(o);
      });
      if (col.length) cols.push(col);
      var big = cols.slice(-12).map(function (c) {
        return '<div class="road-col">' + c.map(function (o) {
          var tie = /T/.test(o);
          var side = o.charAt(0) === 'p' || o.indexOf('player') === 0 ? 'player' : 'banker';
          if (o === 'player' || o.indexOf('player') === 0) side = 'player';
          if (o.indexOf('banker') === 0) side = 'banker';
          return '<i class="bead ' + side + '">' + (tie ? 'T' : '') + '</i>';
        }).join('') + '</div>';
      }).join('');
      return '<div class="hand-lab">BEAD PLATE</div><div class="roads">' + (beads || '<span class="rules-strip">No coups yet</span>') + '</div>'
        + '<div class="hand-lab">BIG ROAD</div><div class="roads">' + (big || '') + '</div>';
    }

    function body() {
      var r = slot.round;
      var b = slot.bets || {};
      var html = '<div class="floor-status" id="floorStatus"></div><div class="rules-strip">' + cfg.rules + '</div>';
      var stage = '<div class="hand-lab">PLAYER' + (r ? ' · ' + r.deal.playerTotal : '') + '</div><div class="hand-row">'
        + (r ? r.deal.player.map(function (c) { return F.cardHtml(c); }).join('') : F.cardHtml(null) + F.cardHtml(null)) + '</div>'
        + '<div class="hand-lab">BANKER' + (r ? ' · ' + r.deal.bankerTotal : '') + '</div><div class="hand-row">'
        + (r ? r.deal.banker.map(function (c) { return F.cardHtml(c); }).join('') : F.cardHtml(null) + F.cardHtml(null)) + '</div>'
        + roads();
      var panel = '<div class="game-acts">'
        + spot('player', 'PLAYER 1:1', b.player)
        + spot('banker', cfg.bankerLabel, b.banker)
        + spot('tie', 'TIE 8:1', b.tie)
        + spot('playerPair', 'P PAIR 11:1', b.playerPair)
        + spot('bankerPair', 'B PAIR 11:1', b.bankerPair)
        + spot('playerDragon', 'P DRAGON', b.playerDragon)
        + spot('bankerDragon', 'B DRAGON', b.bankerDragon)
        + (cfg.super6 ? spot('super6', 'SUPER 6 12:1', b.super6) : '')
        + '</div>';
      html += F.splitPlay(stage, panel);
      return html;
    }
    function spot(id, label, amt) {
      return F.spotBtn('bac-spot', id, label, amt);
    }
    function actions() {
      return F.rackHtml(slot.chip)
        + '<div class="felt-acts">'
        + '<button type="button" class="btn" data-act="bac-clear">CLEAR</button>'
        + '<button type="button" class="btn" data-act="bac-rebet">REBET</button>'
        + '<button type="button" class="btn gold" data-act="bac-deal">DEAL</button>'
        + '<button type="button" class="btn" data-act="help">RULES</button></div>';
    }
    function totalBet() {
      var b = slot.bets || {};
      return (b.player || 0) + (b.banker || 0) + (b.tie || 0) + (b.playerPair || 0) + (b.bankerPair || 0) + (b.super6 || 0) + (b.playerDragon || 0) + (b.bankerDragon || 0);
    }
    function render() {
      if (!F.$('floorBody')) return;
      F.paintMeters(api, slot, totalBet(), slot.lastWin);
      F.$('floorBody').className = 'floor-body';
      F.$('floorBody').innerHTML = body();
      F.setActions(actions());
      bindTable();
      setStatus(slot.round ? (slot.round.message || 'COUP') : (slot.machine < 500 ? 'INSERT MONEY' : 'PLACE BETS'));
    }

    function prepareCashOut() {
      if (!slot.round) return;
      var deal = slot.round.deal;
      var settled = M.settleBaccarat(deal, slot.lastBets || slot.bets, cfg.variant);
      slot.history = (slot.history || []).concat([deal.outcome]).slice(-60);
      slot.round = null;
      busy = false;
      F.settle(api, slot, settled.payout, deal.outcome);
      render();
    }

    function deal() {
      if (busy || slot.round || slot.handpay) return;
      var wager = totalBet();
      if (wager < 500) { api.toast('Minimum total bet is $5.00'); return; }
      var msg = F.takeBet(api, slot, wager);
      if (msg) { api.toast(msg); return; }
      busy = true;
      ensureShoe();
      var deal = M.dealBaccarat(shoe);
      slot.round = { deal: deal, wagered: wager, message: 'Dealing' };
      slot.lastBets = Object.assign({}, slot.bets);
      api.save(); render();
      api.wait(F.pace(api, 'deal')).then(function () {
        if (!slot.round) { busy = false; return; }
        var settled = M.settleBaccarat(deal, slot.lastBets || slot.bets, cfg.variant);
        slot.history = (slot.history || []).concat([deal.outcome]).slice(-60);
        var note = deal.outcome.toUpperCase() + ' ' + deal.playerTotal + '-' + deal.bankerTotal;
        slot.round.message = note;
        render();
        api.wait(F.pace(api, 'reveal')).then(function () {
          var wagered = slot.round ? slot.round.wagered : settled.wagered;
          slot.round = null;
          busy = false;
          var who = deal.outcome === 'tie' ? 'TIE' : (deal.outcome === 'player' ? 'PLAYER WINS' : 'BANKER WINS');
          var title = settled.payout > wagered ? who + ' — PAID ' + api.money(settled.payout) : (settled.payout === wagered && wagered ? 'PUSH — BET RETURNED' : (settled.payout > 0 ? who + ' — PAID ' + api.money(settled.payout) : 'HOUSE WINS'));
          F.finishRound(api, slot, {
            payout: settled.payout,
            wagered: wagered,
            title: title,
            detail: who + ' — Player ' + deal.playerTotal + ' vs Banker ' + deal.bankerTotal + (settled.lines && settled.lines.length ? ' · ' + settled.lines.join(' · ') : ''),
            note: note
          }, render);
          setStatus(note + ' · ' + api.money(settled.payout));
        });
      });
    }

    function placeSpot(id, cents) {
      if (slot.round) return;
      slot.bets = slot.bets || {};
      slot.bets[id] = (slot.bets[id] || 0) + (cents || slot.chip);
      F.sndChip(api); api.save(); render();
    }
    function removeSpot(id) {
      if (slot.round) return;
      slot.bets = slot.bets || {};
      slot.bets[id] = 0;
      F.sndChip(api); api.save(); render();
    }
    function moveSpot(from, to) {
      if (slot.round || from === to) return;
      slot.bets = slot.bets || {};
      var n = slot.bets[from] || 0;
      if (!n) return;
      slot.bets[from] = 0;
      slot.bets[to] = (slot.bets[to] || 0) + n;
      F.sndChip(api); api.save(); render();
    }
    function bindTable() {
      F.bindChips({
        kind: 'spots',
        canBet: function () { return !slot.round && !slot.handpay; },
        chip: function () { return slot.chip; },
        place: placeSpot,
        move: moveSpot,
        remove: removeSpot
      });
    }

    F.$('stage').innerHTML = F.chrome(cfg.title);
    render();
    if (slot.handpay) F.openHandpay(api, slot, render);
    return {
      handleAct: function (act, el) {
        if (act === 'chip') { slot.chip = +el.dataset.cents; F.sndChip(api); api.save(); render(); return true; }
        if (act === 'bac-spot') { placeSpot(el.dataset.id, slot.chip); return true; }
        if (act === 'bac-clear') { if (!slot.round) { slot.bets = {}; api.save(); render(); } return true; }
        if (act === 'bac-rebet') { if (!slot.round) { slot.bets = Object.assign({}, slot.lastBets || {}); api.save(); render(); } return true; }
        if (act === 'bac-deal') { deal(); return true; }
        if (act === 'help') { api.openSheet('<h2>' + cfg.title + '</h2><p>' + cfg.help + '</p>' + F.helpFoot(api)); return true; }
        if (act === 'hp-credit') { F.payHand(api, slot, 'credit', render); return true; }
        if (act === 'hp-ticket') { F.payHand(api, slot, 'ticket', render); return true; }
        if (act === 'hp-cash') { F.payHand(api, slot, 'cash', render); return true; }
        if (act === 'cash') { prepareCashOut(); return false; }
        return false;
      },
      canLeave: canLeave,
      prepareCashOut: prepareCashOut,
      render: render,
      shutdown: function () { if (window.VEChipDnd) VEChipDnd.clear(); var s = F.$('stage'); if (s) s.innerHTML = ''; }
    };
  }
  window.VEBaccarat = { mountBaccarat: mountBaccarat };
})();
