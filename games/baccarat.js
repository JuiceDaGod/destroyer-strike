(function () {
  VE.register({
    id: 'baccarat',
    name: 'Baccarat',
    note: 'Punto Banco · 8 decks',
    available: true,
    order: 22,
    fresh: function () { return VEFloor.freshBase({ bets: {}, lastBets: {}, history: [] }); },
    normalize: function (st) { return VEFloor.normalizeBase(st, function (s) { s.bets = s.bets || {}; s.history = s.history || []; }); },
    mount: function (api) {
      return VEBaccarat.mountBaccarat(api, {
        title: 'BACCARAT',
        variant: 'commission',
        bankerLabel: 'BANKER · 0.95:1',
        super6: false,
        rules: '8-deck Punto Banco · Player 1:1 · Banker 0.95:1 · Tie 8:1 · Pairs 11:1 · Tableau third-card rules',
        help: 'Classic Las Vegas Punto Banco with an 8-deck shoe. Player draws on 0–5 and stands on 6–7. Banker follows the standard tableau against the Player third card. Naturals 8 or 9 stand. Banker wins pay 0.95:1 after 5% commission. Tie pays 8:1. Player Pair and Banker Pair pay 11:1. Dragon Bonus pays a natural win 1:1 or a win by 4–9 points up to 30:1.'
      });
    }
  });
})();
