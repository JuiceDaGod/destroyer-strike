/* Tiles for games that are not on the floor yet. A future game replaces one of
   these by registering the same id with available: true from its own module. */
(function () {
  var soon = [
    ['blackjack', 'Blackjack', ''],
    ['free-bet-blackjack', 'Free Bet Blackjack', 'Free splits and doubles'],
    ['baccarat', 'Baccarat', ''],
    ['no-commission-baccarat', 'No-Commission Baccarat', ''],
    ['roulette', 'Roulette', ''],
    ['bubble-craps', 'Bubble Craps', ''],
    ['video-poker', 'Video Poker', ''],
    ['keno', 'Keno', ''],
    ['bingo', 'Bingo', '']
  ];
  soon.forEach(function (row, i) {
    VE.register({
      id: row[0],
      name: row[1],
      note: row[2],
      available: false,
      order: 20 + i
    });
  });
})();
