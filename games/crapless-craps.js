(function () {
  var F = window.VEFloor;
  var M = window.CasinoMath;
  VE.register({
    id: 'crapless-craps',
    name: 'Crapless Craps',
    note: 'Lucky Roller · never craps out',
    available: true,
    order: 25.5,
    fresh: function () {
      return F.freshBase({ tab: 'main', slip: M.emptyCrapsSlip(true), lastSlip: null, history: [], hardSince: { 4: 0, 6: 0, 8: 0, 10: 0 }, betLog: [] });
    },
    normalize: function (st) {
      return F.normalizeBase(st, function (s) {
        var empty = M.emptyCrapsSlip(true);
        s.slip = Object.assign(empty, s.slip || {});
        s.slip.place = Object.assign(empty.place, s.slip.place || {});
        s.slip.buy = Object.assign(empty.buy, s.slip.buy || {});
        s.slip.hops = Object.assign(empty.hops, s.slip.hops || {});
        s.tab = s.tab === 'props' ? 'props' : 'main';
        s.history = s.history || [];
        s.hardSince = s.hardSince || { 4: 0, 6: 0, 8: 0, 10: 0 };
        s.betLog = s.betLog || [];
      });
    },
    mount: function (api) {
      return VECrapsTable.mount(api, {
        prefix: 'cl',
        crapless: true,
        title: 'CRAPLESS CRAPS',
        help: 'Interblock Lucky Roller Crapless Craps. Come-out 7 is the only immediate Pass winner. Every other total becomes the point. No Don\'t Pass, Don\'t Come, or Lay. Buy sits above each number and Place sits below, covering 2 through 12 except 7. Place pays 11 to 2 on 2 and 12, 11 to 4 on 3 and 11, 9 to 5 on 4 and 10, 7 to 5 on 5 and 9, and 7 to 6 on 6 and 8. Field 2 and Field 12 pay double. Low Rolls and High Rolls pay 30 to 1. Roll \'Em All pays 155 to 1.'
      });
    }
  });
})();
