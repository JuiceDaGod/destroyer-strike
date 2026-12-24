/* Inline SVG symbols for the Vegas slot cabinets. */
(function () {
  function svg(inner, label) {
    return '<svg class="slot-sym" viewBox="0 0 64 64" role="img" aria-label="' + label + '">' + inner + '</svg>';
  }
  var ART = {
    hat: svg('<ellipse cx="32" cy="46" rx="22" ry="6" fill="#c8962a"/><path d="M16 42c2-16 10-26 16-26s14 10 16 26" fill="#f0c43a" stroke="#8a6410" stroke-width="2"/><rect x="14" y="40" width="36" height="6" rx="2" fill="#ffe7a0"/>', 'Hard Hat'),
    saw: svg('<circle cx="32" cy="32" r="18" fill="#d8d0c4" stroke="#6a6258" stroke-width="2"/><circle cx="32" cy="32" r="6" fill="#3a3430"/><path d="M32 8l3 8h-6zm0 48l3-8h-6zM8 32l8 3v-6zm48 0l-8 3v-6zM14 14l7 5-4 4zm36 36l-7-5 4-4zM50 14l-5 7-4-4zM14 50l5-7 4 4z" fill="#ffe7a0"/>', 'Buzz Saw'),
    pig: svg('<ellipse cx="32" cy="36" rx="18" ry="14" fill="#f4a0b0"/><circle cx="32" cy="24" r="12" fill="#f7b8c4"/><circle cx="26" cy="23" r="2" fill="#1a1208"/><circle cx="38" cy="23" r="2" fill="#1a1208"/><ellipse cx="32" cy="30" rx="6" ry="4" fill="#e07088"/><circle cx="30" cy="30" r="1.2" fill="#1a1208"/><circle cx="34" cy="30" r="1.2" fill="#1a1208"/><path d="M18 20c-4-6 2-8 6-4M46 20c4-6-2-8-6-4" fill="#f4a0b0"/>', 'Pig'),
    wolf: svg('<path d="M12 40 L20 16 L28 28 L36 14 L44 28 L52 18 L50 42 Q32 54 14 42 Z" fill="#8a9098" stroke="#2a3038" stroke-width="2"/><circle cx="26" cy="34" r="2.2" fill="#ffe7a0"/><circle cx="38" cy="34" r="2.2" fill="#ffe7a0"/><path d="M28 42h8" stroke="#1a1208" stroke-width="2"/>', 'Wolf Wild'),
    tool: svg('<rect x="14" y="28" width="36" height="22" rx="3" fill="#c45a18"/><rect x="22" y="18" width="20" height="12" rx="2" fill="#e0b44a"/><rect x="28" y="34" width="8" height="10" fill="#ffe7a0"/>', 'Toolbox'),
    plan: svg('<rect x="14" y="12" width="36" height="40" rx="2" fill="#f4efe2" stroke="#1d4a8a" stroke-width="2"/><path d="M20 22h24M20 30h18M20 38h22" stroke="#1d4a8a" stroke-width="2"/><rect x="34" y="34" width="10" height="10" fill="none" stroke="#b01018" stroke-width="2"/>', 'Blueprint'),
    straw: svg('<path d="M12 46 L32 16 L52 46 Z" fill="#e6d08a" stroke="#8a6410" stroke-width="2"/><rect x="26" y="34" width="12" height="12" fill="#c8b070"/>', 'Straw House'),
    stick: svg('<path d="M12 46 L32 14 L52 46 Z" fill="#c8962a" stroke="#6a3e18" stroke-width="2"/><rect x="26" y="32" width="12" height="14" fill="#8a6410"/>', 'Stick House'),
    brick: svg('<path d="M10 46 L32 12 L54 46 Z" fill="#b01018" stroke="#6a1018" stroke-width="2"/><rect x="18" y="46" width="28" height="10" fill="#8a1824"/><rect x="28" y="38" width="8" height="8" fill="#ffe7a0"/>', 'Brick House'),
    mansion: svg('<path d="M8 48 L32 10 L56 48 Z" fill="#e0b44a" stroke="#8a6410" stroke-width="2"/><rect x="16" y="48" width="32" height="10" fill="#b01018"/><rect x="28" y="36" width="8" height="12" fill="#1a1208"/><rect x="20" y="40" width="6" height="6" fill="#7ad7ff"/><rect x="38" y="40" width="6" height="6" fill="#7ad7ff"/>', 'Brick Mansion'),
    gong: svg('<circle cx="32" cy="32" r="18" fill="#e0b44a" stroke="#8a6410" stroke-width="3"/><circle cx="32" cy="32" r="8" fill="#fff6c8"/><rect x="30" y="6" width="4" height="10" fill="#c8962a"/>', 'Gong'),
    pic: svg('<path d="M10 40c8-18 20-24 28-16 6-10 16-8 18 2 2 12-10 20-22 18-10 4-20 2-24-4z" fill="#d42a2a"/><circle cx="40" cy="26" r="2" fill="#ffe7a0"/><path d="M18 36c6 2 10 0 12-4" stroke="#ffe7a0" stroke-width="2" fill="none"/>', 'Dragon'),
    low: svg('<circle cx="32" cy="32" r="16" fill="#e0b44a" stroke="#8a6410" stroke-width="3"/><text x="32" y="37" text-anchor="middle" font-size="14" font-weight="900" fill="#1a1004">$</text>', 'Coin'),
    blank: svg('<circle cx="32" cy="32" r="6" fill="#3a3040"/>', 'Blank'),
    cherry: svg('<circle cx="24" cy="38" r="10" fill="#d01828"/><circle cx="40" cy="40" r="10" fill="#b01018"/><path d="M24 28c4-12 16-14 20-6" stroke="#2f9a4a" stroke-width="3" fill="none"/>', 'Cherry'),
    bar: svg('<rect x="10" y="22" width="44" height="20" rx="4" fill="#1a1208" stroke="#e0b44a" stroke-width="2"/><text x="32" y="37" text-anchor="middle" font-size="12" font-weight="900" fill="#ffe7a0">BAR</text>', 'Bar'),
    bar2: svg('<rect x="8" y="16" width="48" height="14" rx="3" fill="#1a1208" stroke="#e0b44a"/><rect x="8" y="34" width="48" height="14" rx="3" fill="#1a1208" stroke="#e0b44a"/><text x="32" y="27" text-anchor="middle" font-size="9" font-weight="900" fill="#ffe7a0">BAR</text><text x="32" y="45" text-anchor="middle" font-size="9" font-weight="900" fill="#ffe7a0">BAR</text>', 'Double Bar'),
    bar3: svg('<rect x="8" y="10" width="48" height="12" rx="3" fill="#1a1208" stroke="#e0b44a"/><rect x="8" y="26" width="48" height="12" rx="3" fill="#1a1208" stroke="#e0b44a"/><rect x="8" y="42" width="48" height="12" rx="3" fill="#1a1208" stroke="#e0b44a"/>', 'Triple Bar'),
    seven: svg('<text x="32" y="46" text-anchor="middle" font-size="40" font-weight="900" fill="#ff3a3a" stroke="#7a1010" stroke-width="1">7</text>', 'Seven'),
    wild2: svg('<rect x="8" y="14" width="48" height="36" rx="6" fill="#6a2a8a" stroke="#ffe7a0" stroke-width="2"/><text x="32" y="38" text-anchor="middle" font-size="16" font-weight="900" fill="#ffe7a0">2×</text>', 'Double Wild'),
    wild3: svg('<rect x="8" y="14" width="48" height="36" rx="6" fill="#8a1c2a" stroke="#ffe7a0" stroke-width="2"/><text x="32" y="38" text-anchor="middle" font-size="16" font-weight="900" fill="#ffe7a0">3×</text>', 'Triple Wild'),
    wheel: svg('<circle cx="32" cy="32" r="18" fill="#1a1008" stroke="#e0b44a" stroke-width="3"/><path d="M32 14v36M14 32h36M20 20l24 24M44 20L20 44" stroke="#ffe7a0" stroke-width="2"/>', 'Bonus Wheel')
  };

  function orb(cell) {
    var label = cell.kind === 'cash' ? ('$' + cell.credits) : cell.kind;
    var fill = cell.kind === 'MAJOR' ? '#ff4a2a' : cell.kind === 'MINOR' ? '#ff9a20' : cell.kind === 'MINI' ? '#ffe7a0' : '#f0c43a';
    return svg('<circle cx="32" cy="32" r="20" fill="' + fill + '" stroke="#fff6c8" stroke-width="3"/><circle cx="24" cy="24" r="5" fill="#fff" opacity=".55"/><text x="32" y="37" text-anchor="middle" font-size="' + (String(label).length > 4 ? 9 : 12) + '" font-weight="900" fill="#1a1004">' + label + '</text>', label);
  }

  window.VESlotArt = {
    symbol: function (name) { return ART[name] || ART.blank; },
    orb: orb
  };
})();
