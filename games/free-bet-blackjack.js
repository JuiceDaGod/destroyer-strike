(function () {
  VE.register({
    id: 'free-bet-blackjack',
    name: 'Free Bet Blackjack',
    note: 'Free doubles, free splits, Push 22',
    available: true,
    order: 21,
    fresh: function () { return VEFloor.freshBase({ pendingBet: 0, lastBet: 500 }); },
    normalize: function (st) { return VEFloor.normalizeBase(st); },
    mount: function (api) {
      return VEBlackjack.mountTable(api, {
        title: 'FREE BET BLACKJACK',
        maxHands: 4,
        freeBet: true,
        rules: 'Geoff Hall rules · Free double hard 9/10/11 · Free split any pair except 10s · Push 22 · BJ 3:2 · Dealer hits soft 17',
        help: 'Authentic Free Bet Blackjack. Free double on a hard 9, 10, or 11 uses a gold FREE BET lammer and risks no extra money; a win pays the double. Free split on every pair except 10-value cards, also marked FREE BET. Free double is allowed after a free split. Paid doubles and splits remain available. If the dealer busts with exactly 22, remaining player hands push, except a natural blackjack which still wins. Blackjack pays 3 to 2. Dealer hits soft 17. Six decks.'
      });
    }
  });
})();
