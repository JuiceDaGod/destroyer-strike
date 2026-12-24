(function () {
  var F = window.VEFloor;
  var M = window.CasinoMath;
  VE.register({
    id: 'bubble-craps',
    name: 'Bubble Craps',
    note: 'Interblock · Pass and Don\'t Pass',
    available: true,
    order: 25,
    fresh: function () {
      return F.freshBase({ tab: 'main', slip: M.emptyCrapsSlip(false), lastSlip: null, history: [], hardSince: { 4: 0, 6: 0, 8: 0, 10: 0 }, betLog: [] });
    },
    normalize: function (st) {
      return F.normalizeBase(st, function (s) {
        s.slip = Object.assign(M.emptyCrapsSlip(false), s.slip || {});
        s.slip.place = Object.assign(M.emptyCrapsSlip(false).place, s.slip.place || {});
        s.slip.buy = Object.assign(M.emptyCrapsSlip(false).buy, s.slip.buy || {});
        s.slip.lay = Object.assign(M.emptyCrapsSlip(false).lay, s.slip.lay || {});
        s.slip.hops = Object.assign(M.emptyCrapsSlip(false).hops, s.slip.hops || {});
        s.tab = s.tab === 'props' ? 'props' : 'main';
        s.history = s.history || [];
        s.hardSince = s.hardSince || { 4: 0, 6: 0, 8: 0, 10: 0 };
        s.betLog = s.betLog || [];
      });
    },
    mount: function (api) {
      return VECrapsTable.mount(api, {
        prefix: 'c',
        crapless: false,
        title: 'BUBBLE CRAPS',
        help: 'Interblock Bubble Craps. Pass Line, Don\'t Pass Bar, Come, Don\'t Come Bar, and odds. Place, Buy, and Lay cover 2, 3, 4, 5, 6, 8, 9, 10, 11, and 12. Place pays 11:2 on 2 and 12, 11:4 on 3 and 11, 9:5 on 4 and 10, 7:5 on 5 and 9, and 7:6 on 6 and 8. Buy and Lay pay true odds with 5% vig on the win. Field 2 pays 2:1 and Field 12 pays 3:1. Hardways, hop bets, horn, Lucky Roller Low and High at 30:1, and All at 150:1.'
      });
    }
  });
})();
