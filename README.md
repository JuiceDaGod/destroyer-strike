# Vegas Experience

A play-money casino floor for one phone. Destroyer Strike, blackjack, baccarat, roulette, Cosmic Crash, Double Spin Roulette, Bubble Craps, Crapless Craps, video poker, keno, bingo, and the other floor games share the same wallet: pocket cash, tickets, marker debt, and the ATM.

Play: https://juicedagod.github.io/destroyer-strike/

Nothing here is a real wager. Credits, tickets, and debt stay in this browser.

## Floor

The first screen asks how much cash is in your pocket. The lobby is next. Sit at Destroyer Strike and choose how much of that cash goes into the machine. Cash out prints a ticket or leaves the credits on that machine, then returns to the lobby.

A new game is a module that calls `VE.register` and is added to `index.html`. `games/destroyer-strike.js` is the pattern. Floor games share `games/casino-math.js` and `js/floor.js`. Coming-soon tiles live in `js/upcoming.js`; registering the same id with `available: true` replaces the placeholder.

An installed copy reads the old `destroyer-strike-v1` save, copies pocket, tickets, debt, and Destroyer Strike credits into `vegas-experience-v1`, and leaves the old key in place.

## Destroyer Strike

This cabinet follows Interblock **Destroyer: Naval Strike**. Place one 2-square Patrol, two 3-square ships (Cruiser and Submarine), and one 4-square Battleship on a 6×6 sea. Ships may touch. While you rearrange, a ship may overlap another; overlapping squares light up and Play stays locked until the fleet sits cleanly. Randomize places a legal fleet in one tap, and the layout stays for the next battle.

FIRE rolls two dice in a clear tube: a red die lettered A–F and a white die numbered 1–6. RAPID empties the rack. The same square can roll more than once.

1. The bet is spent and 4 missiles load.
2. A hit on a fresh ship square marks it and reloads that missile.
3. Open water, or a square already hit, spends one missile.
4. When the rack is empty you may collect, or buy up to 4 extra missiles one at a time. A bought hit still reloads the rack.

Cash Out stays available during setup, during a battle, and while a missile is offered. A battle in progress is collected first.

### Paytable

Higher line on each ship replaces the lower. Fleet bonuses sit on top.

| Ship | 2 hits | 3 hits | Sunk |
| --- | --- | --- | --- |
| Patrol (2) | 3× sunk | | |
| Cruiser or Submarine (3) | 3× | 10× sunk | |
| Battleship (4) | 3× | 4× | 40× |

Two ships sunk +51×, three +251×, all four +501×. Clearing the fleet pays 3 + 10 + 10 + 40 + 501 = **564×**.

### Missile price

Every roll is one of 36 squares. Only unhit ship squares are hits. The extra prize of one missile is the expected multiplier after that missile, counting the free reloads a hit chains, minus the multiplier already on the glass.

```
raw = fair / 0.88
```

That is the real machine's bought-missile price: about 1.136 times the missile's own value, an 88% return. Later missiles are quoted again from the board they face. At this hold a player who only buys a positive-edge missile declines them, so the option value is zero.

## Return

`node sim/rtp.js` runs the exact dynamic program and 1,000,000 Monte Carlo battles. The script exits non-zero if the paytable is not 564×, the base game leaves 94.3–94.5%, or a purchase stake leaves 85–91%.

| | Return |
| --- | --- |
| Base game, 4 missiles, exact | **94.399%** |
| Extra missiles, priced at 88% before rounding | about **88%** after rounding |

## Wallet

Denominations are 1¢, 5¢, 25¢, $1, and $5. A prize of $2,000 or more on one game locks the machine for a hand pay: credits, a ticket, or cash to the pocket. The ATM dispenses any amount and records a $5.99 fee without taking it out of the cash. The marker covers up to $2,500 at 4%. The fee is recorded, and the principal is the debt. Ending a session keeps tickets, machine credits, and any unpaid marker.

The service worker cache is `vegas-experience-v17`, so an installed copy picks up this floor. Bet taps, chip drops, 2X, and REPEAT clamp to the credits and table limits that actually fit. Card tables show larger cards, betting spots sit above the chip rack, and each side bet prints its odds with an info button for the full paytable. Roulette, Cosmic Crash, and Double Spin use a neon horizontal table with 0 and 00 on the left, numbers in three rows, and 2:1 boxes on the right.

Multi-Hand Video Poker plays 1 to 100 hands. DEAL shows five face-up cards, HOLD keeps them, and DRAW reveals replacements on every hand from that hand's own 47-card deck. Ultimate Texas Hold'em, Mississippi Stud, Let It Ride, and Caribbean Stud sit with the other poker tables. The SLOTS section holds Huff N' Mansion, Dragon Orb Hold & Spin, and Vegas Triple 7s.

`node sim/games-test.js` checks every table-game paytable, Multi-Hand Video Poker decks and Ultimate X, pit-poker settlement, slot bonus rules, roulette color and inside-bet map, Cosmic Crash lock-in versus crash-before-lock 35:1, Double Spin bonus 11:1, Place/Buy stay-up profit, Crapless Craps points on 2/3/11/12, Blackjack Trainer basic strategy, credit accounting, and the $2,000 hand-pay threshold.

`node sim/ui-audit.js` opens the lobby and every game at phone and tablet sizes, checks scrolling, chips, and that a round can finish.

Blackjack Trainer is a practice tile. It never touches pocket cash, machine credits, tickets, or the marker.

## Android

`android/sync-www.sh` copies the web floor into the Android WebView assets. `android/sign-release.sh` builds a signed `VegasExperience.apk` for phones and tablets (`versionCode` 5, `versionName` 1.2.0) with the permanent keystore `android/app/vegas-experience.keystore`, so a later APK updates in place. The GitHub workflow `.github/workflows/build-apk.yml` rebuilds that same signed APK on push or tag. The lobby **Update App** button downloads the latest GitHub release APK. The installed app plays offline, keeps the WebView alive across rotation, allows native vertical scrolling, and uses the Back button to return from a game to the lobby.
