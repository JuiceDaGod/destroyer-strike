# Vegas Experience

A play-money casino floor for one phone. Destroyer Strike is the open table. The other games are on the lobby as coming soon and share the same wallet: pocket cash, tickets, marker debt, and the ATM.

Play: https://juicedagod.github.io/destroyer-strike/

Nothing here is a real wager. Credits, tickets, and debt stay in this browser.

## Floor

The first screen asks how much cash is in your pocket. The lobby is next. Sit at Destroyer Strike and choose how much of that cash goes into the machine. Cash out prints a ticket or leaves the credits on that machine, then returns to the lobby.

A new game is a module that calls `VE.register` and is added to `index.html`. `games/destroyer-strike.js` is the pattern. Coming-soon tiles live in `js/upcoming.js`; registering the same id with `available: true` replaces the placeholder.

An installed copy reads the old `destroyer-strike-v1` save, copies pocket, tickets, debt, and Destroyer Strike credits into `vegas-experience-v1`, and leaves the old key in place.

## Destroyer Strike

One bet deals Patrol (2), Destroyer (3), Cruiser (3), and Battleship (4) onto a 6×6 sea. FIRE rolls a row and a column. You can see the fleet. The roll is the shot, the same way the cabinet dice worked before.

1. Each game starts with 4 free misses. A hit does not spend a miss, and it does not add a missile.
2. A splash, or any cell that was already shot or already hit, is a miss.
3. After the free misses you may buy up to 4 extra missiles, one at a time. A bought missile that hits lets you shoot again. A bought missile that misses is used up.
4. COLLECT takes the prize on the glass instead of buying. The lit button is the only offer. Nothing refills itself.

### Where the rules come from

The miss counter follows IGT's *Battleship: Search & Destroy* Sink the Fleet bonus: misses light the blue lamps and end the feature, hits do not. The [BankrollMob guide](https://www.bankrollmob.com/guides/slotmachines/battleship-igt) describes the bonus ending when all 8 blue lights are on. Casino City Times (4 Nov 2009), ["You've sunk my Battleship!"](https://www.casinocitytimes.com/news/article/youve-sunk-my-battleship-180271), says the score is totaled after 8 unsuccessful tries, and sinking the fleet is the top award (16,100 credits in that game).

Classic Hasbro Battleship does not give a bonus shot for a hit ([TheRuleBook](https://therulebook.com/board-games/battleship/)). The electronic Deluxe edition's Multi-Attack mode does; this game does not. A hit only keeps the current shot.

Namco's [Sink the Ship](https://legacydist.com/products/sink-the-ship/) redemption game pays its major prize for blowing up the whole fleet in one mission. No published extra-missile price list turned up for these games. The 4-missile cap and the dynamic price below are this floor's rules.

### Missile price

Dice pick a cell uniformly from the 36. Only the unhit ship cells are hits. Everything else, including a cell you already hit, is a miss. Because every cell is equally likely, the board state that matters is how many hits each ship already has.

Let `M(s)` be the paytable multiplier of state `s`. Let `E1(s)` be the expected multiplier after spending exactly one miss allowance from `s` (the missile fires until that one miss, and every hit along the way is kept). The extra prize on a bet `B` is:

```
fair = B × (E1(s) − M(s))
```

Later missiles are optional and are not prepaid. Each one is quoted again from the board the previous missile left. At a 7.5% hold the quoted price is above that missile's own extra prize, so a player who only buys a positive-edge missile declines the later ones. Their option value is zero. `games/destroyer-math.js` computes that option and adds it; with this hold it adds nothing.

```
raw = fair / 0.925
```

`raw` is rounded to the nearest cent. If a multiple of the current denomination sits inside a 90–95% return for that same quote, the button uses the multiple closest to `raw`. That is the lit `BUY MISSILE $X` price. The purchase is a separate wager. It is not returned if you collect.

On a $1 bet at the 25¢ denomination the same formula prices three boards as:

| Board | Expected extra | Button |
| --- | --- | --- |
| One ship sunk, the rest untouched | 0.082× | $0.09 |
| Two ships that each need one more hit | 0.478× | $0.52 |
| Three sunk, battleship needs one hit | 13.222× | $14.25 |

### Paytable

Best award on each ship, then the fleet bonus. Clearing the fleet pays the four ship awards plus the fleet jackpot.

| Award | Multiplier |
| --- | --- |
| Patrol sunk | 6× |
| Destroyer or Cruiser, 2 hits | 3× |
| Destroyer or Cruiser sunk | 9× |
| Battleship, 2 hits | 2× |
| Battleship, 3 hits | 9× |
| Battleship sunk | 25× |
| Two ships sunk | +10× |
| Three ships sunk | +40× |
| All four sunk | +500× |

All four sunk is 6 + 9 + 9 + 25 + 500 = **549×**.

With four free misses the dice almost never clear the fleet (about 1 in 37 million base games). The 549× stays on the glass as the top award. The return comes from the 2-hit and sink pays. About 23% of base games win anything.

## Return

`node sim/rtp.js` runs the exact dynamic program and 1,000,000 Monte Carlo games. The script exits non-zero if the base game leaves 94–95% or a purchase stake leaves 90–95%.

| | Return |
| --- | --- |
| Base game, 4 free misses, exact | **94.656%** |
| Base game, 1,000,000 deals | 94.374% ± 0.230 |
| Extra missiles, priced at 92.5% before rounding | **92.4–92.8%** after rounding |

The purchase check buys every offered missile for a full game, at eight stakes from 40 credits at 1¢ through 8 credits at $5. Measured returns: 92.39%, 92.72%, 92.57% (the default 4 credits at 25¢), 92.73%, 92.57%, 92.49%, 92.69%, 92.75%.

## Wallet

Denominations are 1¢, 5¢, 25¢, $1, and $5. A prize of $2,000 or more on one game locks the machine for a hand pay: credits, a ticket, or cash to the pocket. The ATM dispenses any amount and records a $5.99 fee without taking it out of the cash. The marker covers up to $2,500 at 4%. The fee is recorded, and the principal is the debt. Ending a session keeps tickets, machine credits, and any unpaid marker.

The service worker cache is `vegas-experience-v3`, so an installed copy picks up this floor.
