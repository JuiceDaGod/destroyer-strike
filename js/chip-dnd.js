/* Universal pointer-event chip drag-and-drop for every table game. */
(function () {
  var THRESH = 8;
  var session = null;
  var api = { table: null, consumed: false };

  function moneyLabel(cents) {
    if (window.VERouletteUI) return window.VERouletteUI.moneyLabel(cents);
    cents = Math.round(Number(cents) || 0);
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
  function ensureGhost() {
    var ghost = document.getElementById('chipGhost');
    if (!ghost) {
      ghost = document.createElement('div');
      ghost.id = 'chipGhost';
      ghost.hidden = true;
      document.body.appendChild(ghost);
    }
    var call = document.getElementById('chipCallout');
    if (!call) {
      call = document.createElement('div');
      call.id = 'chipCallout';
      call.className = 'chip-callout';
      call.hidden = true;
      document.body.appendChild(call);
    }
    return { ghost: ghost, call: call };
  }
  function hideGhost() {
    var g = document.getElementById('chipGhost');
    var c = document.getElementById('chipCallout');
    if (g) g.hidden = true;
    if (c) c.hidden = true;
    document.querySelectorAll('.drop-hot, .preview').forEach(function (el) {
      el.classList.remove('drop-hot');
      el.classList.remove('preview');
    });
    if (window.VERouletteUI) {
      var felt = document.querySelector('.rfelt');
      if (felt) window.VERouletteUI.clearPreview(felt);
    }
  }
  function paintGhost(x, y, cents, label) {
    var ui = ensureGhost();
    ui.ghost.hidden = false;
    ui.ghost.className = 'chip-ghost chip ' + chipClass(cents);
    ui.ghost.innerHTML = '<span>' + moneyLabel(cents) + '</span>';
    ui.ghost.style.left = x + 'px';
    ui.ghost.style.top = (y - 42) + 'px';
    if (label) {
      ui.call.hidden = false;
      ui.call.textContent = label;
      ui.call.style.left = Math.min(window.innerWidth - 12, Math.max(12, x)) + 'px';
      ui.call.style.top = (y - 80) + 'px';
    } else ui.call.hidden = true;
  }

  function feltNow() { return document.querySelector('.rfelt'); }
  function spotNodes() {
    return Array.prototype.slice.call(document.querySelectorAll('[data-dnd-spot]'));
  }
  function spotAt(x, y) {
    var nodes = spotNodes();
    for (var i = 0; i < nodes.length; i++) {
      var r = nodes[i].getBoundingClientRect();
      if (x >= r.left && x <= r.right && y >= r.top && y <= r.bottom) {
        return {
          el: nodes[i],
          id: nodes[i].getAttribute('data-dnd-spot'),
          label: nodes[i].getAttribute('data-dnd-label') || ((nodes[i].querySelector('.spot-lab') || nodes[i]).textContent || '').trim()
        };
      }
    }
    return null;
  }
  function overFelt(x, y) {
    var felt = feltNow();
    if (felt) {
      var r = felt.getBoundingClientRect();
      if (x >= r.left && x <= r.right && y >= r.top && y <= r.bottom) return true;
    }
    var nodes = spotNodes();
    if (!nodes.length) return false;
    var box = null;
    nodes.forEach(function (el) {
      var r = el.getBoundingClientRect();
      if (!box) box = { left: r.left, top: r.top, right: r.right, bottom: r.bottom };
      else {
        box.left = Math.min(box.left, r.left);
        box.top = Math.min(box.top, r.top);
        box.right = Math.max(box.right, r.right);
        box.bottom = Math.max(box.bottom, r.bottom);
      }
    });
    return box && x >= box.left - 10 && x <= box.right + 10 && y >= box.top - 10 && y <= box.bottom + 10;
  }
  function overRackOrDock(x, y) {
    var nodes = document.querySelectorAll('.chip-rack, .action-bar, .floor-bank');
    for (var i = 0; i < nodes.length; i++) {
      var r = nodes[i].getBoundingClientRect();
      if (x >= r.left && x <= r.right && y >= r.top && y <= r.bottom) return true;
    }
    return false;
  }

  function previewAt(x, y) {
    var table = api.table;
    if (!table) return null;
    if (table.kind === 'roulette') {
      var felt = feltNow();
      var UI = window.VERouletteUI;
      if (!felt || !UI) return null;
      var bet = UI.hitTest(felt, x, y);
      UI.previewBet(felt, bet);
      return bet ? { bet: bet, id: UI.betKey(bet), label: UI.describeBet(bet) } : null;
    }
    document.querySelectorAll('.drop-hot').forEach(function (el) { el.classList.remove('drop-hot'); });
    var hit = spotAt(x, y);
    if (!hit) return null;
    hit.el.classList.add('drop-hot');
    var label = table.describe ? table.describe(hit.id, hit.label) : hit.label;
    return { id: hit.id, label: label };
  }

  function startSession(e, info) {
    session = {
      pointerId: e.pointerId,
      x0: e.clientX, y0: e.clientY,
      x: e.clientX, y: e.clientY,
      dragging: false,
      info: info
    };
    try { e.currentTarget && e.target.setPointerCapture(e.pointerId); } catch (err) {}
  }

  function onDown(e) {
    if (!api.table || (e.button && e.button !== 0)) return;
    if (api.table.canBet && !api.table.canBet()) return;
    var rack = e.target.closest && e.target.closest('.chip-rack .chip');
    if (rack) {
      startSession(e, { from: 'rack', cents: +rack.getAttribute('data-cents') });
      return;
    }
    var placed = e.target.closest && e.target.closest('.bet-chip');
    if (placed && (placed.closest('.rfelt') || placed.closest('[data-dnd-spot]') || placed.closest('.bj-spot'))) {
      var spot = placed.closest('[data-dnd-spot]');
      startSession(e, {
        from: 'placed',
        cents: +placed.getAttribute('data-chip') || 0,
        key: placed.getAttribute('data-bet-key') || (spot ? spot.getAttribute('data-dnd-spot') : ''),
        el: placed
      });
    }
  }

  function onMove(e) {
    if (!session || e.pointerId !== session.pointerId) return;
    session.x = e.clientX;
    session.y = e.clientY;
    var dx = session.x - session.x0;
    var dy = session.y - session.y0;
    if (!session.dragging && (dx * dx + dy * dy) >= THRESH * THRESH) {
      session.dragging = true;
      document.body.classList.add('chip-dragging');
    }
    if (!session.dragging) return;
    e.preventDefault();
    var prev = previewAt(session.x, session.y);
    paintGhost(session.x, session.y, session.info.cents, prev && prev.label);
  }

  function finishDrop() {
    var table = api.table;
    var info = session.info;
    var x = session.x, y = session.y;
    hideGhost();
    document.body.classList.remove('chip-dragging');
    if (!table) return;
    var prev = previewAt(x, y);
    hideGhost();
    if (table.kind === 'roulette') {
      if (info.from === 'rack') {
        if (prev && prev.bet) table.place(prev.bet, info.cents);
        return;
      }
      if (!overFelt(x, y) || overRackOrDock(x, y) || !prev || !prev.bet) {
        table.remove(info.key);
        return;
      }
      table.move(info.key, prev.bet);
      return;
    }
    if (info.from === 'rack') {
      if (prev && prev.id) table.place(prev.id, info.cents);
      return;
    }
    if (!prev || !prev.id || overRackOrDock(x, y) || !overFelt(x, y)) {
      table.remove(info.key);
      return;
    }
    table.move(info.key, prev.id);
  }

  function onUp(e) {
    if (!session || (e.pointerId != null && e.pointerId !== session.pointerId)) return false;
    var dragged = session.dragging;
    if (dragged) {
      e.preventDefault();
      api.consumed = true;
      finishDrop();
      session = null;
      return true;
    }
    var info = session.info;
    session = null;
    hideGhost();
    if (info.from === 'rack') return false;
    return false;
  }

  function onFeltTap(e) {
    if (!api.table) return;
    if (api.table.canBet && !api.table.canBet()) return;
    if (e.target.closest && e.target.closest('.bet-chip, .chip-rack, .action-bar, .floor-bank, .felt-acts, .pushroll')) return;
    if (api.table.kind === 'roulette') {
      var felt = e.target.closest && e.target.closest('.rfelt');
      if (!felt) return;
      var UI = window.VERouletteUI;
      if (!UI) return;
      var bet = UI.hitTest(felt, e.clientX, e.clientY);
      if (!bet) return;
      api.consumed = true;
      api.table.place(bet, api.table.chip ? api.table.chip() : 500);
    }
  }

  function bind() {
    if (api._bound) return;
    api._bound = true;
    document.addEventListener('pointerdown', onDown, true);
    document.addEventListener('pointermove', onMove, { capture: true, passive: false });
    document.addEventListener('pointerup', function (e) {
      if (session) { onUp(e); return; }
      onFeltTap(e);
    }, true);
    document.addEventListener('pointercancel', function () {
      session = null;
      hideGhost();
      document.body.classList.remove('chip-dragging');
    }, true);
  }

  api.register = function (table) { api.table = table; bind(); };
  api.clear = function () { api.table = null; hideGhost(); };
  api.takeConsumed = function () {
    var v = api.consumed;
    api.consumed = false;
    return v;
  };
  api.bind = bind;
  window.VEChipDnd = api;
  window.VEChipDrag = api;
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', bind);
  else bind();
})();
