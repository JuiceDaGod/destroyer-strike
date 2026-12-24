(function () {
  VE.register({
    id: 'no-commission-baccarat',
    name: 'No-Commission Baccarat',
    note: 'Super 6 · Banker 1:1',
    available: true,
    order: 23,
    fresh: function () { return VEFloor.freshBase({ bets: {}, lastBets: {}, history: [] }); },
    normalize: function (st) { return VEFloor.normalizeBase(st, function (s) { s.bets = s.bets || {}; s.history = s.history || []; }); },
    mount: function (api) {
      return VEBaccarat.mountBaccarat(api, {
        title: 'SUPER 6 BACCARAT',
        variant: 'super6',
        bankerLabel: 'BANKER · 1:1',
        super6: true,
        rules: 'Super 6 · Banker pays 1:1 except Banker 6 pays 1:2 · Optional Super 6 side bet 12:1 · Same 8-deck tableau',
        help: 'Authentic Las Vegas Super 6 / no-commission baccarat. Same 8-deck Punto Banco drawing rules. Banker wins pay even money, except a Banker win with a total of 6 pays 1 to 2. Super 6 pays 12 to 1 when Banker wins with 6. Player 1:1, Tie 8:1, pairs 11:1. Dragon Bonus pays a natural win 1:1 or a win by 4–9 points up to 30:1.'
      });
    }
  });
})();
