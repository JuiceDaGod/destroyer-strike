(function () {
  var list = [];
  var map = Object.create(null);
  function register(mod) {
    if (!mod || !mod.id) return;
    var prev = map[mod.id];
    if (prev) {
      if (prev.available || !mod.available) return;
      list[list.indexOf(prev)] = mod;
      map[mod.id] = mod;
      return;
    }
    list.push(mod);
    map[mod.id] = mod;
  }
  window.VE = {
    register: register,
    all: function () {
      return list.slice().sort(function (a, b) { return (a.order || 0) - (b.order || 0); });
    },
    byId: function (id) { return map[id] || null; }
  };
})();
