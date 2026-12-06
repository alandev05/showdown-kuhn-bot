// bot.js: a Kuhn poker bot for Showdown. It plays the game's Nash equilibrium, and adapts its
// calls with the Queen once it has seen how often the opponent bluffs.
//
// Kuhn poker has a known best strategy (Kuhn, 1950). Played by both seats, no opponent can
// beat it on average; against any bot that strays from it, it wins chips over time.
//
// The strategy has one free choice, ALPHA: how often to bluff with a Jack when acting first
// (anything from 0 to 1/3 is optimal). 1/3 also means always betting a King, which wins
// the most from opponents who call too much.
const ALPHA = 1 / 3;

/** true with probability p. */
function chance(p) {
  return Math.random() < p;
}

// ---------------------------------------------------------------------------------------------
// The adaptive part: how often does this opponent bet each card?
//
// We never see the opponent's card, but we see how often they bet while we hold each card.
// Holding the Queen, they have the Jack or the King, each half the time, so their bet rate then
// is (bet rate with J + bet rate with K) / 2. Holding the King or the Jack gives two more such
// equations, and the three together give their bet rate with each card.
//
// That tells us, when they bet into our Queen, how likely it is a Jack (a bluff). Calling pays
// off when it is a bluff more than a quarter of the time, so we call against bluffers and fold
// against bots that only bet the King. Only the last WINDOW sightings per card count, so the
// bot re-learns when a new opponent sits down. Until it has seen enough, it plays equilibrium.
// ---------------------------------------------------------------------------------------------
const WINDOW = 150;
const MIN_SIGHTINGS = 30;
const sightings = { J: [], Q: [], K: [] }; // per card we held: true = they bet, false = they checked
let checkedFirstWith = null; // the card we checked with as first to act, until we see their reply

function remember(card, theyBet) {
  const list = sightings[card];
  list.push(theyBet);
  if (list.length > WINDOW) {
    list.shift();
  }
}

/** The fraction of sightings with this card where they bet, or null while we have seen too little. */
function betRateWhileHolding(card) {
  const list = sightings[card];
  if (list.length < MIN_SIGHTINGS) {
    return null;
  }
  let bets = 0;
  for (const theyBet of list) {
    if (theyBet) {
      bets += 1;
    }
  }
  return bets / list.length;
}

function clamp01(x) {
  return Math.min(1, Math.max(0, x));
}

/** How likely a bet into our Queen is a bluff with the Jack, or null while we have seen too little. */
function chanceBetIsBluff() {
  const holdingJ = betRateWhileHolding("J"); // they hold Q or K
  const holdingQ = betRateWhileHolding("Q"); // they hold J or K
  const holdingK = betRateWhileHolding("K"); // they hold J or Q
  if (holdingJ === null || holdingQ === null || holdingK === null) {
    return null;
  }
  const betsWithJack = clamp01(holdingQ + holdingK - holdingJ);
  const betsWithKing = clamp01(holdingQ + holdingJ - holdingK);
  if (betsWithJack + betsWithKing === 0) {
    return null;
  }
  return betsWithJack / (betsWithJack + betsWithKing);
}

/** Facing a bet with the Queen: call against bluffers, fold against honest bettors. */
function queenCallChance(equilibriumChance) {
  const bluff = chanceBetIsBluff();
  if (bluff === null) {
    return equilibriumChance;
  }
  if (bluff > 0.3) {
    return 1; // calling wins more than it loses
  }
  if (bluff < 0.2) {
    return 0; // their bet is almost always the King
  }
  return equilibriumChance; // close to break-even: stay unexploitable
}

/** Record what the opponent just did, as far as this call to act() shows it. */
function observe(card, history) {
  // Last time we checked first. If they had bet, we'd now be facing "check,bet";
  // anything else means that hand ended with them checking behind.
  if (checkedFirstWith !== null) {
    if (history !== "check,bet") {
      remember(checkedFirstWith, false);
    }
    checkedFirstWith = null;
  }
  if (history === "bet" || history === "check,bet") {
    remember(card, true);
  }
  if (history === "check") {
    remember(card, false);
  }
}

/**
 * Showdown calls act(state) whenever it is this bot's turn.
 *   state.card     "J", "Q" or "K"
 *   state.history  the actions so far this hand, e.g. ["check", "bet"]
 *   state.position 0 if this bot acts first this hand, 1 if second
 * It must return one of the legal actions: "check" or "bet", or "call" or "fold" when facing a bet.
 */
export function act(state) {
  const card = state.card;
  const history = state.history.join(",");
  observe(card, history);

  // Acting first, nothing has happened yet.
  if (history === "") {
    let action = "check"; // Queen: betting only gets called by a King
    if (card === "K") {
      action = chance(3 * ALPHA) ? "bet" : "check"; // value bet
    }
    if (card === "J") {
      action = chance(ALPHA) ? "bet" : "check"; // bluff sometimes, so a bet never means "King"
    }
    if (action === "check") {
      checkedFirstWith = card; // see whether they bet, for the bet-rate estimates
    }
    return action;
  }

  // Second to act, and the first player checked.
  if (history === "check") {
    if (card === "K") {
      return "bet";
    }
    if (card === "J") {
      return chance(1 / 3) ? "bet" : "check"; // bluff a third of the time
    }
    return "check"; // Queen: wins at showdown more often than not, so take the free look
  }

  // Second to act, and the first player bet.
  if (history === "bet") {
    if (card === "K") {
      return "call";
    }
    if (card === "Q") {
      return chance(queenCallChance(1 / 3)) ? "call" : "fold";
    }
    return "fold"; // Jack loses to everything
  }

  // We checked first, then the other player bet.
  if (history === "check,bet") {
    if (card === "K") {
      return "call";
    }
    if (card === "Q") {
      return chance(queenCallChance(ALPHA + 1 / 3)) ? "call" : "fold";
    }
    return "fold";
  }

  // Not reachable in Kuhn poker; fold rather than make an illegal move.
  return "fold";
}
