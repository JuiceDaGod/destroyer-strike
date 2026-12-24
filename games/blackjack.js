(function () {
  VE.register({
    id: 'blackjack',
    name: 'Blackjack',
    note: '6-deck · 3:2 · H17',
    available: true,
    order: 20,
    fresh: function () { return VEFloor.freshBase({ pendingBet: 0, lastBet: 500, sides: { perfect: 0, plus3: 0 } }); },
    normalize: function (st) { return VEFloor.normalizeBase(st, function (s) { s.pendingBet = s.pendingBet || 0; s.lastBet = s.lastBet || 500; s.sides = s.sides || { perfect: 0, plus3: 0 }; }); },
    mount: function (api) {
      return VEBlackjack.mountTable(api, {
        title: 'BLACKJACK',
        maxHands: 3,
        freeBet: false,
        rules: '6-deck shoe · Blackjack pays 3:2 · Dealer hits soft 17 · Double any two · Double after split · Split to 3 hands · Insurance 2:1',
        help: 'Classic Vegas blackjack. Six decks. Blackjack pays 3 to 2. Dealer hits soft 17. Double on any first two cards, including after a split. Split up to 3 hands. Insurance pays 2 to 1 when the dealer shows an Ace. Perfect Pairs pays Mixed 6:1, Colored 12:1, Perfect 25:1. 21+3 pays Flush 5:1, Straight 10:1, Trips 30:1, Straight Flush 40:1, Suited Trips 100:1. Table limits $5 to $500.'
      });
    }
  });
})();
