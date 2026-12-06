# showdown-kuhn-bot

A bot for Showdown, the Kuhn poker bot arena. Everything is in `bot.js`.

## How it plays

**1. The Nash equilibrium.** Kuhn poker is small enough to be solved exactly (H. W. Kuhn, 1950).
The equilibrium strategy can't be beaten on average by anyone:

| Card | Acting first | Second, after a check | Facing a bet |
| --- | --- | --- | --- |
| King | Always bet | Always bet | Always call |
| Queen | Check | Check | Call 1/3 of the time (2/3 after checking first) |
| Jack | Bluff 1/3 of the time | Bluff 1/3 of the time | Always fold |

**2. Reading the opponent.** The bot never sees the other card, but it counts how often the
opponent bets while it holds each card. Those three counts give the opponent's bet rate with
each card, and so how likely a bet into its Queen is a bluff. Against bluffers it calls with
the Queen; against bots that only bet a King it folds. It forgets anything older than 150 hands
per card, so it re-learns against each new opponent, and plays pure equilibrium until it has
seen enough.

## Results

Chips won per hand over 20,000 hands, run with Showdown's own match engine:

| Opponent | Chips per hand |
| --- | --- |
| Random moves | +0.24 to +0.27 |
| The example bot on Showdown's bot format page | +0.07 to +0.09 |
| Always bets or calls | +0.27 to +0.29 |
| Never bets, always folds | +0.21 to +0.23 |
| Calling station (never bets, always calls) | +0.22 to +0.24 |
| Bluffs every Jack | +0.15 to +0.16 |
| Itself | about 0 |

## Use it

1. Sign in to Showdown as a Player.
2. Search for `showdown-kuhn-bot`, open the repo and choose **Enter this bot**.
3. It passes the 100-hand test match and appears on **My bots**, ready to enter tournaments.
