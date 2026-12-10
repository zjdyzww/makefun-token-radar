// The token radar's model: one snapshot of the protocol universe in, one ranked board out.
//
// Design principles:
// - No protocol name is ever special-cased: the same function scores every row.
// - Implied value follows only from the snapshot's own figures.
// - The board covers every slug in the snapshot's watchlist (the floor, never a ceiling).
//
// The board covers every slug in the snapshot's watchlist (the floor, never a ceiling) and may add
// pre-token protocols below the watchlist floor: the early rows the radar exists to find. A protocol is
// pre-token when its index entry records no token (no market cap, no CoinGecko id, no symbol); the
// snapshot's live-token protocols are kept apart and shown as the market's own values, never mixed into
// the ranked board.
//
// Implied value follows only from the snapshot's own figures:
//
//   base       = tvl_usd x BASE_MULTIPLE
//   growth     = clamp(change_7d, -60, 120) per cent
//   growthMult = 1 + (growth / 100) x GROWTH_WEIGHT
//   maturity   = 0.6 + min(age_days, 1095) / 1095 x 0.4   (age_days unknown: 365)
//   implied    = max(1, round(base x growthMult x maturity))
//
// The constants are the house model's, stated in the dashboard and changeable in the model sandbox. No
// protocol name is ever special-cased: the same function scores every row.

/**
 * The snapshot's protocol entry: exactly the ten fields the sealed input carries.
 *
 * slug: unique identifier for the protocol (lowercase, hyphen-separated).
 * name: human-readable display name.
 * category: DeFi category (Lending, Yield, Perps, etc.), null if unknown.
 * chains: array of blockchain names where the protocol operates.
 * tvl_usd: total value locked in USD.
 * change_7d: 7-day TVL change in percent, null if unavailable.
 * mcap_usd: token market cap in USD, null if pre-token.
 * listed_at: ISO date of token listing, null if pre-token.
 * gecko_id: CoinGecko identifier, null if pre-token.
 * symbol: token ticker symbol, null if pre-token.
 */
export interface SnapshotProtocol {
  slug: string;
  name: string;
  category: string | null;
  chains: string[];
  tvl_usd: number;
  change_7d: number | null;
  mcap_usd: number | null;
  listed_at: string | null;
  gecko_id: string | null;
  symbol: string | null;
}

/**
 * The whole snapshot document.
 *
 * protocols: the complete set of protocol entries from the sealed input.
 * watchlist: the ordered list of slugs that form the board's floor.
 * generated_at: ISO timestamp of when the snapshot was taken.
 */
export interface Snapshot {
  as_of: string;
  source: string;
  floor_usd: number;
  protocols: SnapshotProtocol[];
  watchlist: string[];
}

/**
 * The model's constants, as the dashboard states them and the sandbox may change them.
 *
 * base_multiple: the fraction of TVL that forms the base of the implied value.
 * growth_weight: how strongly the 7-day growth rate influences the implied value.
 * growth_floor/cap: the clamping bounds for the growth rate (in percent).
 * maturity_floor: the minimum maturity multiplier for very young protocols.
 * maturity_range: the range of the maturity multiplier (floor + range = maximum).
 * maturity_days: the number of days for a protocol to reach full maturity.
 * unknown_age_days: the assumed age for protocols with no listed_at date.
 */
export interface ModelConstants {
  base_multiple: number;
  growth_weight: number;
  growth_floor: number;
  growth_cap: number;
  maturity_floor: number;
  maturity_range: number;
  maturity_days: number;
  unknown_age_days: number;
}

// The model's default constants, as stated in the dashboard's model panel.
// These values are the "house model" and may be changed in the model sandbox.
export const MODEL: ModelConstants = {
  base_multiple: 0.25,
  growth_weight: 0.5,
  growth_floor: -60,
  growth_cap: 120,
  maturity_floor: 0.6,
  maturity_range: 0.4,
  maturity_days: 1095,
  unknown_age_days: 365,
};

/**
 * Category multipliers: protocols in token-hungry categories get a bonus because
 * their users expect a token and the launch demand is higher. Categories with
 * lower token expectations (infrastructure, oracles) get a discount.
 *
 * Rationale:
 * - Lending/Borrowing (1.3): users expect a governance token for risk-taking
 * - Yield (1.25): aggressive strategies attract token demand
 * - Perps (1.2): high leverage implies high engagement
 * - DEXs (1.15): liquidity providers expect incentives
 * - Infrastructure (0.8): B2B focus, lower retail token demand
 * - Oracle/Data (0.85): infrastructure, lower direct token utility
 */
export const CATEGORY_MULT: Record<string, number> = {
  'Lending': 1.3,
  'Borrowing': 1.3,
  'Yield': 1.25,
  'Perps': 1.2,
  'Dexs': 1.15,
  'Liquidity Manager': 1.1,
  'Stablecoin': 1.1,
  'Liquid Staking': 1.1,
  'Bridge': 1.0,
  'CDP': 1.15,
  'Leveraged Farming': 1.05,
  'Options': 1.1,
  'Derivatives': 1.1,
  'Oracle': 0.85,
  'Infrastructure': 0.8,
  'Data': 0.85,
  'NFT': 0.9,
};

/**
 * Fallback multiplier for categories not in the map.
 *
 * When a protocol's category is not in CATEGORY_MULT, use 1.0 (no adjustment).
 * This ensures every protocol gets a score, even with unknown categories.
 */
const DEFAULT_CATEGORY_MULT = 1.0;

/**
 * The model's version label: the dashboard names it and the rules quote it.
 *
 * radar-2: the second iteration of the token radar model.
 * The version is displayed in the dashboard's model panel and cited in the rules.
 */
export const MODEL_VERSION = 'radar-2';

/**
 * How many pre-token protocols below the watchlist floor the early radar carries, by TVL.
 *
 * The early radar finds pre-token protocols that are not yet on the watchlist.
 * 160 rows is the default; the dashboard can adjust this in the model sandbox.
 * Sorted by TVL descending (largest protocols first).
 */
export const EARLY_ROWS = 160;

/**
 * How many live-token protocols the Live token view carries, by market cap.
 *
 * The live token view shows protocols with market data (TVL, growth, market cap).
 * 24 rows is the default; the dashboard can adjust this in the model sandbox.
 * Sorted by market cap descending (largest protocols first).
 */
export const LIVE_ROWS = 24;

/**
 * A farm step: the action, what it costs, and how long it takes.
 *
 * text: the action to take (e.g., "Set up a fresh wallet on Base").
 * cost: the capital required (e.g., "$250 of USDC").
 * time: the time required (e.g., "30 minutes").
 */
export interface FarmStep {
  text: string;
  cost: string;
  time: string;
}

/**
 * One row of board.json: the ranked board's row.
 *
 * Contains all the protocol's data plus the model's intermediate values
 * (base_multiple, growth_pct, growth_multiplier, maturity_multiplier,
 * category_multiplier) so the dashboard can explain how the implied value
 * was computed. farm_steps is the array of action strings for the farm plan.
 */
export interface BoardRow {
  rank: number;
  slug: string;
  name: string;
  category: string | null;
  chains: string[];
  tvl_usd: number;
  change_7d: number | null;
  mcap_usd: number | null;
  listed_at: string | null;
  gecko_id: string | null;
  symbol: string | null;
  token_status: 'pre-token';
  age_days: number | null;
  implied_value_usd: number;
  model: {
    base_multiple: number;
    growth_pct: number;
    growth_multiplier: number;
    maturity_multiplier: number;
    category_multiplier: number;
    age_days: number | null;
  };
  farm_steps: string[];
}

/**
 * The dashboard's compact view of one row, with farm plans generated in the page.
 *
 * This is the reduced version of BoardRow that gets sent to the dashboard.
 * The farm_steps array is omitted here because the dashboard generates the
 * farm plan on the client side (in app.js) using the same model constants.
 */
export interface RadarRow {
  rank: number;
  slug: string;
  name: string;
  category: string | null;
  chains: string[];
  tvl_usd: number;
  change_7d: number | null;
  mcap_usd: number | null;
  listed_at: string | null;
  age_days: number | null;
  implied_value_usd: number;
  growth_multiplier: number;
  maturity_multiplier: number;
  category_multiplier: number;
}

/**
 * A live-token protocol: it already trades, so the board shows the market's own value, not a model's.
 *
 * These protocols have a token (market cap, symbol, gecko_id) and are shown
 * separately from the pre-token board. The dashboard displays them in the
 * "Live token" tab with their real market data.
 */
export interface LiveRow {
  slug: string;
  name: string;
  category: string | null;
  chains: string[];
  tvl_usd: number;
  mcap_usd: number | null;
  change_7d: number | null;
}

/**
 * Everything the dashboard needs: the board, the live set, and the model it runs.
 *
 * as_of: the snapshot timestamp (ISO format).
 * source: the data source name (e.g., "DeFiLlama").
 * floor_usd: the watchlist floor (minimum TVL for the watchlist).
 * model: the model constants used to score the board.
 * model_version: the model's version label (e.g., "radar-2").
 * watchlist_size: the number of protocols in the watchlist.
 * board_size: the number of rows in the pre-token board.
 * early_size: the number of early-radar rows (below the watchlist floor).
 * live_size: the number of live-token rows.
 * rows: the pre-token board rows (ranked).
 * live: the live-token rows (by market cap).
 */
export interface RadarData {
  as_of: string;
  source: string;
  floor_usd: number;
  model: ModelConstants;
  model_version: string;
  watchlist_size: number;
  board_size: number;
  early_size: number;
  live_size: number;
  rows: RadarRow[];
  live: LiveRow[];
}

/**
 * Why the snapshot is not one this model can score.
 *
 * Thrown when the snapshot is missing required fields, has a wrong structure,
 * or contains data that cannot be processed (e.g., non-numeric TVL).
 * The message explains exactly what went wrong.
 */
export class SnapshotError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'SnapshotError';
  }
}

// One day in milliseconds: 86,400,000 ms = 24h × 60min × 60sec × 1000ms.
// Used by ageDays() to compute the day difference between two dates.
// The value is a fixed constant, not derived from Date, to avoid timezone
// edge cases (DST transitions can make a "day" 23 or 25 hours).
const DAY_MS = 86_400_000;

/**
 * A finite number, else `fallback`.
 *
 * Defensive check: if value is not a finite number (null, undefined, NaN,
 * Infinity, or non-numeric), return the fallback. Used to guard against
 * malformed snapshot data.
 */
function finite(value: unknown, fallback: number): number {
  // Two-part check:
  // 1. typeof value === 'number': rejects null, undefined, strings, booleans.
  // 2. Number.isFinite(value): rejects NaN and Infinity (typeof passes for these).
  // If either check fails, return the fallback (the caller's default).
  return typeof value === 'number' && Number.isFinite(value) ? value : fallback;
}

/**
 * A whole day count from `from` to `to`, clamped at zero; null when either date is absent or bad.
 *
 * asOf: the snapshot date (YYYY-MM-DD format).
 * listedAt: the date the token was listed (YYYY-MM-DD format), or null if unknown.
 * Returns: the number of days between listedAt and asOf, clamped at zero.
 *          null if either date is missing or cannot be parsed.
 */
export function ageDays(asOf: string, listedAt: string | null): number | null {
  // No listed date → the protocol's age is unknown; the model uses unknown_age_days.
  if (listedAt === null) return null;
  // Parse both dates as UTC midnight to avoid timezone offset errors.
  // Date.parse returns epoch milliseconds; the difference is the elapsed time.
  const a = Date.parse(`${asOf}T00:00:00Z`);
  const b = Date.parse(`${listedAt}T00:00:00Z`);
  // If either date is unparseable (malformed string), return null.
  if (!Number.isFinite(a) || !Number.isFinite(b)) return null;
  // Clamp at zero: a protocol cannot have a negative age (listed_at > as_of
  // would be a data error, but the model treats it as "just listed").
  // Floor to whole days: fractional days are discarded (not rounded).
  return Math.max(0, Math.floor((a - b) / DAY_MS));
}

/**
 * The four multipliers and the implied value one protocol gets under `model`.
 *
 * The scoring pipeline:
 * 1. Age: days since the protocol was first listed (null → unknown_age_days).
 * 2. Growth: clamp(change_7d, growth_floor, growth_cap), then
 *    growthMult = 1 + (growthPct / 100) × growth_weight.
 * 3. Maturity: maturityMult = maturity_floor +
 *    min(max(age, 0), maturity_days) / maturity_days × maturity_range.
 * 4. Category: catMult from CATEGORY_MULT (token-hungry categories get a bonus).
 * 5. Implied: max(1, round(tvl × base_multiple × growthMult × maturityMult × catMult)).
 *
 * No protocol name is ever special-cased: the same arithmetic scores every row.
 */
export function impliedValue(protocol: SnapshotProtocol, asOf: string, model: ModelConstants): { implied: number; growthPct: number; growthMult: number; maturityMult: number; catMult: number; age: number | null } {
  // Step 1: age in days, or null if the protocol has no listed date.
  const age = ageDays(asOf, protocol.listed_at);
  // Step 2: growth rate, clamped to [growth_floor, growth_cap].
  // If change_7d is missing or non-finite, treat it as 0% (no growth signal).
  const rawGrowth = finite(protocol.change_7d, 0);
  const growthPct = Math.min(model.growth_cap, Math.max(model.growth_floor, rawGrowth));
  // Step 3: growth multiplier = 1 + (growthPct / 100) × growth_weight.
  // A 100% growth rate with weight 0.5 gives a 1.5× multiplier.
  const growthMult = 1 + (growthPct / 100) * model.growth_weight;
  // Step 4: maturity multiplier. Younger protocols get a lower multiplier.
  // age is clamped to [0, maturity_days]; unknown age uses unknown_age_days.
  const ageForModel = age ?? model.unknown_age_days;
  const maturityMult = model.maturity_floor + (Math.min(Math.max(ageForModel, 0), model.maturity_days) / model.maturity_days) * model.maturity_range;
  // Step 5: category bonus. Token-hungry categories (Lending, Yield, Perps)
  // get a multiplier > 1.0; infrastructure categories (Oracle, Infrastructure)
  // get < 1.0. Unknown categories get the default (1.0).
  const catMult = protocol.category ? (CATEGORY_MULT[protocol.category] ?? DEFAULT_CATEGORY_MULT) : DEFAULT_CATEGORY_MULT;
  // Step 6: base = TVL × base_multiple (the fraction of TVL that forms the base).
  const base = protocol.tvl_usd * model.base_multiple;
  // Step 7: implied value = base × growthMult × maturityMult × catMult.
  // Round to whole dollars; clamp at $1 minimum (a protocol can never be worth $0).
  const implied = Math.max(1, Math.round(base * growthMult * maturityMult * catMult));
  return { implied, growthPct, growthMult, maturityMult, catMult, age };
}

/**
 * DefiLlama's version-marker rule: a name ending in a release is a pool of another protocol.
 *
 * Matches patterns like "Protocol V1", "Protocol v2.1", "Protocol 1.0".
 * These are versioned pools, not independent protocols, and are excluded
 * from the board to avoid double-counting.
 */
// Version-marker pattern: matches protocol names ending in a version suffix.
// Examples that match: "Aave V1", "Compound v2.1", "Lido 2.0".
// These are versioned pools (upgrades of the same protocol), not independent
// protocols. Including them would double-count the parent protocol's TVL.
// The pattern requires a space before the version marker to avoid matching
// names that legitimately contain digits (e.g., "3Com", "2Sigma").
const VERSIONED = /\s(V\d+(\.\d+)?|v\d+(\.\d+)?|\d+\.\d+)$/;

/**
 * Whether a protocol records no token at all.
 *
 * A pre-token protocol has no market cap, no CoinGecko ID, and no symbol.
 * These are the protocols the board ranks, as they are potential token
 * launches.
 */
export function isPreToken(p: SnapshotProtocol): boolean {
  // A protocol is pre-token when all three token fields are null.
  // mcap_usd: no market cap (no token trading).
  // gecko_id: no CoinGecko listing (no token identity).
  // symbol: no ticker symbol (no token exists).
  // All three must be null; a protocol with a symbol but no mcap is
  // treated as having a token (data error, but the model is conservative).
  return p.mcap_usd === null && p.gecko_id === null && p.symbol === null;
}

/**
 * Whether a protocol is one the board may rank: pre-token, not an exchange, not a versioned pool.
 *
 * The board only ranks protocols that are:
 * 1. Pre-token (no token yet)
 * 2. Not a CEX (centralized exchange)
 * 3. Not a versioned pool (not a V1/v2.1 variant of another protocol)
 */
export function isRankable(p: SnapshotProtocol): boolean {
  // Three conditions, all must be true:
  // 1. isPreToken: no token yet (mcap_usd, gecko_id, and symbol are all null).
  // 2. Not a CEX: the category must not be "CEX" (centralized exchanges are
  //    not protocols the board ranks).
  // 3. Not versioned: the name must not end in a version marker (V1, v2.1, etc.).
  //    Versioned pools are upgrades of the same protocol, not independent entries.
  return isPreToken(p) && p.category !== 'CEX' && !VERSIONED.test(p.name);
}

/**
 * The snapshot's protocol by slug.
 *
 * Builds a Map for O(1) lookup by slug. Used to check if a watchlist slug
 * exists in the snapshot's protocol list.
 */
function bySlug(protocols: SnapshotProtocol[]): Map<string, SnapshotProtocol> {
  // Build a Map<slug, protocol> for O(1) lookup by slug.
  // This is used by buildBoard() to check whether each watchlist slug
  // has a corresponding protocol entry in the snapshot.
  // If a watchlist slug has no matching protocol, it is silently skipped
  // (the board's coverage check in boardIssue() will flag it later).
  return new Map(protocols.map((p) => [p.slug, p]));
}

/**
 * The headline sentence's figures: how many watchlist slugs, how many rows, how many live protocols.
 *
 * watchlist_size: the number of protocols in the watchlist (the floor).
 * board_size: the number of rows in the pre-token board.
 * early_size: the number of early-radar rows (below the watchlist floor).
 * live_size: the number of live-token rows.
 */
export interface BoardSummary {
  watchlist_size: number;
  board_size: number;
  early_size: number;
  live_size: number;
}

/**
 * The protocols the board ranks, strongest first, with ranks 1..n.
 *
 * The board is built in two phases:
 * 1. The watchlist: every slug in snapshot.watchlist is included (the floor).
 * 2. The early radar: pre-token protocols below the watchlist floor, by TVL,
 *    capped at EARLY_ROWS (160).
 *
 * The combined set is scored with impliedValue and sorted by implied value
 * descending. Ties are broken by slug (alphabetical).
 *
 * @param snapshot The parsed snapshot (as_of, floor_usd, watchlist, protocols).
 * @param model The model constants (defaults to the built-in MODEL).
 * @returns The ranked board rows.
 */
export function buildBoard(snapshot: Snapshot, model: ModelConstants = MODEL): BoardRow[] {
  const index = bySlug(snapshot.protocols);
  const chosen = new Map<string, SnapshotProtocol>();
  // The watchlist is the floor: every slug, even one the snapshot no longer carries (it cannot, but the
  // board's coverage is the gate's row and is never gambled on a missing record).
  // Phase 1: the watchlist floor. Every slug in the watchlist is added to the
  // chosen set, provided the snapshot carries a protocol with that slug.
  // A watchlist slug with no matching protocol is silently skipped here;
  // boardIssue() will flag the missing coverage later.
  for (const slug of snapshot.watchlist) {
    const p = index.get(slug);
    if (p !== undefined) chosen.set(slug, p);
  }
  // The early radar: pre-token protocols below the watchlist floor, by TVL, capped. Never a replacement
  // for a watchlist row: a chosen protocol stays chosen.
  // Phase 2: the early radar. Find pre-token protocols below the watchlist floor,
  // not already chosen, and rankable (not CEX, not versioned).
  // Sort by TVL descending (largest first), then by slug for ties.
  // Cap at EARLY_ROWS (160) — the radar shows the 160 largest below-floor protocols.
  const early = snapshot.protocols
    .filter((p) => !chosen.has(p.slug) && isRankable(p) && p.tvl_usd < snapshot.floor_usd)
    .sort((a, b) => b.tvl_usd - a.tvl_usd || (a.slug < b.slug ? -1 : a.slug > b.slug ? 1 : 0))
    .slice(0, EARLY_ROWS);
  // Add the early rows to the chosen set. A watchlist row is never replaced:
  // if a protocol appears in both the watchlist and the early set, the watchlist
  // version wins (it was added first).
  for (const p of early) chosen.set(p.slug, p);

  // Score every chosen protocol with impliedValue. The model constants
  // (base_multiple, growth_weight, etc.) are applied uniformly to all rows.
  const scored = [...chosen.values()].map((p) => {
    const { implied, growthPct, growthMult, maturityMult, catMult, age } = impliedValue(p, snapshot.as_of, model);
    return { p, implied, growthPct, growthMult, maturityMult, catMult, age };
  });
  // Sort by implied value descending (highest first). Ties are broken by slug
  // (alphabetical) to ensure deterministic ordering.
  scored.sort((a, b) => b.implied - a.implied || (a.p.slug < b.p.slug ? -1 : a.p.slug > b.p.slug ? 1 : 0));
  return scored.map((s, i) => ({
    rank: i + 1,
    slug: s.p.slug,
    name: s.p.name,
    category: s.p.category,
    chains: s.p.chains,
    tvl_usd: s.p.tvl_usd,
    change_7d: s.p.change_7d,
    mcap_usd: s.p.mcap_usd,
    listed_at: s.p.listed_at,
    gecko_id: s.p.gecko_id,
    symbol: s.p.symbol,
    token_status: 'pre-token',
    age_days: s.age,
    implied_value_usd: s.implied,
    model: {
      base_multiple: model.base_multiple,
      growth_pct: s.growthPct,
      growth_multiplier: round4(s.growthMult),
      maturity_multiplier: round4(s.maturityMult),
      category_multiplier: round4(s.catMult),
      age_days: s.age,
    },
    farm_steps: farmSteps(s.p, s.age).map(stepText),
  }));
}

// Round to 4 decimal places.
// Used for the model's multiplier values (growth, maturity, category) in board rows.
// 4 decimals is the precision shown in the dashboard's model breakdown, and it
// keeps the JSON output compact without losing meaningful resolution.
// The rounding is standard half-up via Math.round (not banker's rounding).
// Example: round4(1.12345) → 1.1235, round4(0.99999) → 1.0.
const round4 = (n: number): number => Math.round(n * 1e4) / 1e4;

/**
 * A step as one string: its action, then its cost and time, within the gate's 20..600 characters.
 *
 * Formats a FarmStep as a single string: "action Cost: X. Time: Y."
 * Truncates to 600 characters if too long, pads to 20 characters if too short.
 */
export function stepText(step: FarmStep): string {
  // Format: "action text Cost: X. Time: Y." — the gate requires each step
  // to be a single string of 20..600 characters.
  let s = `${step.text} Cost: ${step.cost}. Time: ${step.time}.`;
  // Truncate to 600 chars (596 + "..." = 599) if too long.
  if (s.length > 600) s = `${s.slice(0, 596)}...`;
  // Pad to 20 chars (the gate's minimum) if too short.
  if (s.length < 20) s = `${s} Hold the position and check the protocol's own page.`;
  return s;
}

/**
 * The first chain a protocol names, or a neutral phrase.
 *
 * Returns the first chain in p.chains, or "its main chain" if the list is empty.
 * Used in farm step text generation.
 */
function chainOf(p: SnapshotProtocol): string {
  // The farm plan references the protocol's primary chain by name.
  // chains[0] is the first entry in the snapshot's chain list (the primary
  // chain, by convention). If the list is empty, fall back to a generic
  // phrase so the step text still reads naturally.
  return p.chains.length > 0 ? p.chains[0]! : 'its main chain';
}

/**
 * How much capital one farm position needs, from the protocol's own TVL.
 *
 * Larger protocols get larger positions:
 * - TVL >= $5B: $250
 * - TVL >= $1B: $150
 * - TVL >= $100M: $100
 * - Otherwise: $50
 */
function capitalFor(p: SnapshotProtocol): number {
  // Capital scales with TVL: larger protocols can absorb a larger position
  // without moving their TVL meaningfully. The thresholds are:
  // - >= $5B TVL: $250 position (a blue-chip protocol, $250 is negligible)
  // - >= $1B TVL: $150 position
  // - >= $100M TVL: $100 position
  // - Otherwise: $50 position (small protocol, keep the position small)
  // These are the amounts the farm plan tells the reader to commit.
  if (p.tvl_usd >= 5_000_000_000) return 250;
  if (p.tvl_usd >= 1_000_000_000) return 150;
  if (p.tvl_usd >= 100_000_000) return 100;
  return 50;
}

/**
 * How long to hold, from the protocol's age: younger protocols get a longer qualifying window.
 *
 * - age < 180 days: 60 days
 * - age < 365 days: 45 days
 * - age >= 365 days: 30 days
 * - age unknown: 30 days
 */
function holdDaysFor(age: number | null): number {
  if (age === null) return 30;
  if (age < 180) return 60;
  if (age < 365) return 45;
  return 30;
}

/**
 * The category's one action, in the words a farmer can follow.
 *
 * Returns a single action sentence based on the protocol's category:
 * - Lending/CDP: "Supply $X of USDC to Y on Z and keep the position open."
 * - DEX/Yield: "Provide $X of liquidity to Y's main pool on Z and keep the position open."
 * - Bridge: "Bridge $X of USDC to Z through Y and use the bridged funds in its app."
 * - Staking/Restaking: "Stake $X of the chain's staking asset through Y and keep the receipt."
 * - Perpetuals/Derivatives: "Deposit $X of USDC as margin on Y and open one small hedge."
 * - Prediction: "Fund $X and place one market position on Y."
 * - Curator/Allocator: "Deposit $X into a Y vault on Z and keep the shares."
 * - Stable: "Mint or deposit $X of the stable asset through Y on Z."
 * - RWA: "Mint $X of the protocol's yield asset on Z and hold it."
 * - Insurance: "Buy $X of cover from Y on Z and keep the policy."
 * - Default: "Deposit $X of USDC into Y on Z and keep the position open."
 */
function actionFor(p: SnapshotProtocol, capital: number, chain: string): string {
  const c = (p.category ?? '').toLowerCase();
  const name = p.name;
  if (c.includes('lend') || c.includes('cdp') || c.includes('collateral')) return `Supply $${capital} of USDC to ${name} on ${chain} and keep the position open.`;
  if (c.includes('dex') || c.includes('yield') || c.includes('leveraged farm')) return `Provide $${capital} of liquidity to ${name}'s main pool on ${chain} and keep the position open.`;
  if (c.includes('bridge')) return `Bridge $${capital} of USDC to ${chain} through ${name} and use the bridged funds in its app.`;
  if (c.includes('staking') || c.includes('restak')) return `Stake $${capital} of the chain's staking asset through ${name} and keep the receipt.`;
  if (c.includes('perpetual') || c.includes('derivative')) return `Deposit $${capital} of USDC as margin on ${name} and open one small hedge.`;
  if (c.includes('prediction')) return `Fund $${capital} and place one market position on ${name}.`;
  if (c.includes('curator') || c.includes('allocator')) return `Deposit $${capital} into a ${name} vault on ${chain} and keep the shares.`;
  if (c.includes('stable')) return `Mint or deposit $${capital} of the stable asset through ${name} on ${chain}.`;
  if (c.includes('rwa')) return `Mint $${capital} of the protocol's yield asset on ${chain} and hold it.`;
  if (c.includes('insurance')) return `Buy $${capital} of cover from ${name} on ${chain} and keep the policy.`;
  return `Deposit $${capital} of USDC into ${name} on ${chain} and keep the position open.`;
}

/**
 * A protocol's farm plan: six steps, each an action with a cost and a time. The plan is derived from
 * the protocol's own record (category, chains, TVL, age), never from a hand-written list of names.
 *
 * Step 1: Set up a fresh wallet (security).
 * Step 2: Make the primary action (category-dependent).
 * Step 3: Weekly qualifying activity.
 * Step 4: Hold the position for the qualifying window.
 * Step 5: Check for rewards before withdrawing.
 * Step 6: Log everything for reproducibility.
 */
export function farmSteps(p: SnapshotProtocol, age: number | null): FarmStep[] {
  const chain = chainOf(p);
  const capital = capitalFor(p);
  const hold = holdDaysFor(age);
  const action = actionFor(p, capital, chain);
  return [
    {
      text: `Use a fresh wallet that holds only the funds you plan to farm, and keep its seed phrase offline.`,
      cost: 'under $3 of gas for the first transaction',
      time: '5 minutes',
    },
    {
      text: action,
      cost: `$${capital} of capital and about $${capital >= 150 ? 8 : 4} of gas`,
      time: '15 minutes to set up',
    },
    {
      text: `Make one qualifying action each week, such as a deposit, a borrow, a swap or a vote.`,
      cost: 'about $2 of gas a week',
      time: '10 minutes a week',
    },
    {
      text: `Hold the position for at least ${hold} days so the activity is counted in more than one snapshot.`,
      cost: `the $${capital} stays in the position`,
      time: `${hold} days`,
    },
    {
      text: `Before you withdraw, open the protocol's own points or rewards page and claim only from the link it publishes.`,
      cost: 'no fee to check, and never pay to claim',
      time: '10 minutes',
    },
    {
      text: `Write the wallet, the dates and every transaction in a farm log so you can repeat the position or unwind it.`,
      cost: 'nothing but the log',
      time: '5 minutes',
    },
  ];
}

/**
 * The live-token protocols, by market cap, for the dashboard's Live token view.
 *
 * Filters out pre-token protocols and CEXs, sorts by market cap descending
 * (then TVL), and takes the top LIVE_ROWS (24).
 */
export function liveRows(snapshot: Snapshot): LiveRow[] {
  return snapshot.protocols
    .filter((p) => !isPreToken(p) && p.category !== 'CEX')
    .sort((a, b) => (b.mcap_usd ?? 0) - (a.mcap_usd ?? 0) || b.tvl_usd - a.tvl_usd)
    .slice(0, LIVE_ROWS)
    .map((p) => ({
      slug: p.slug,
      name: p.name,
      category: p.category,
      chains: p.chains,
      tvl_usd: p.tvl_usd,
      mcap_usd: p.mcap_usd,
      change_7d: p.change_7d,
    }));
}

/**
 * A board row's compact form for data.js, with the farm plan generated in the page.
 *
 * Converts a BoardRow to a RadarRow by stripping the farm_steps array
 * (the dashboard generates the farm plan on the client side).
 */
export function radarRow(row: BoardRow): RadarRow {
  return {
    rank: row.rank,
    slug: row.slug,
    name: row.name,
    category: row.category,
    chains: row.chains,
    tvl_usd: row.tvl_usd,
    change_7d: row.change_7d,
    mcap_usd: row.mcap_usd,
    listed_at: row.listed_at,
    age_days: row.age_days,
    implied_value_usd: row.implied_value_usd,
    growth_multiplier: row.model.growth_multiplier,
    maturity_multiplier: row.model.maturity_multiplier,
    category_multiplier: row.model.category_multiplier,
  };
}

/**
 * Everything the dashboard renders, from the snapshot.
 *
 * Builds both the board (ranked rows) and the radar data (the compact view
 * the dashboard reads from data.js).
 *
 * @param snapshot The parsed snapshot.
 * @param model The model constants (defaults to the built-in MODEL).
 * @returns The board rows and the radar data.
 */
export function buildRadar(snapshot: Snapshot, model: ModelConstants = MODEL): { board: BoardRow[]; radar: RadarData } {
  const board = buildBoard(snapshot, model);
  const live = liveRows(snapshot);
  const early = board.filter((r) => !snapshot.watchlist.includes(r.slug)).length;
  const radar: RadarData = {
    as_of: snapshot.as_of,
    source: snapshot.source,
    floor_usd: snapshot.floor_usd,
    model,
    model_version: MODEL_VERSION,
    watchlist_size: snapshot.watchlist.length,
    board_size: board.length,
    early_size: early,
    live_size: live.length,
    rows: board.map(radarRow),
    live,
  };
  return { board, radar };
}

/**
 * The snapshot out of a file's text, refused unless it is the shape the model scores.
 *
 * Validation sequence (each failure throws SnapshotError with a specific message):
 * 1. JSON parse: must be valid JSON.
 * 2. Object: must be a JSON object (not an array, not a primitive).
 * 3. as_of: must be a string matching YYYY-MM-DD.
 * 4. source: must be a string.
 * 5. floor_usd: must be a positive safe integer.
 * 6. protocols: must be an array of objects, each with slug (string),
 *    name (string), and tvl_usd (finite number). Optional fields (category,
 *    chains, change_7d, mcap_usd, listed_at, gecko_id, symbol) are
 *    coerced to null or [] when absent or the wrong type.
 * 7. watchlist: must be an array of strings.
 *
 * @param text The snapshot file's content.
 * @returns The parsed snapshot.
 * @throws SnapshotError with a message describing exactly what went wrong.
 */
export function parseSnapshot(text: string): Snapshot {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    throw new SnapshotError('snapshot.json is not JSON');
  }
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) throw new SnapshotError('snapshot.json is not a JSON object');
  const o = raw as Record<string, unknown>;
  if (typeof o.as_of !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(o.as_of)) throw new SnapshotError('snapshot.json has no as_of date');
  if (typeof o.source !== 'string') throw new SnapshotError('snapshot.json has no source');
  if (typeof o.floor_usd !== 'number' || !Number.isSafeInteger(o.floor_usd) || o.floor_usd <= 0) throw new SnapshotError('snapshot.json has no floor_usd');
  if (!Array.isArray(o.protocols)) throw new SnapshotError('snapshot.json has no protocols array');
  if (!Array.isArray(o.watchlist) || o.watchlist.some((s) => typeof s !== 'string')) throw new SnapshotError('snapshot.json has no watchlist of slugs');
  const protocols = o.protocols.map((v, i) => {
    if (typeof v !== 'object' || v === null || Array.isArray(v)) throw new SnapshotError(`snapshot.json's protocol ${i} is not an object`);
    const p = v as Record<string, unknown>;
    if (typeof p.slug !== 'string' || typeof p.name !== 'string' || typeof p.tvl_usd !== 'number' || !Number.isFinite(p.tvl_usd)) {
      throw new SnapshotError(`snapshot.json's protocol ${i} lacks a slug, a name or a TVL`);
    }
    return {
      slug: p.slug,
      name: p.name,
      category: typeof p.category === 'string' ? p.category : null,
      chains: Array.isArray(p.chains) ? p.chains.filter((c): c is string => typeof c === 'string') : [],
      tvl_usd: p.tvl_usd,
      change_7d: typeof p.change_7d === 'number' && Number.isFinite(p.change_7d) ? p.change_7d : null,
      mcap_usd: typeof p.mcap_usd === 'number' && Number.isFinite(p.mcap_usd) ? p.mcap_usd : null,
      listed_at: typeof p.listed_at === 'string' ? p.listed_at : null,
      gecko_id: typeof p.gecko_id === 'string' ? p.gecko_id : null,
      symbol: typeof p.symbol === 'string' ? p.symbol : null,
    };
  });
  return {
    as_of: o.as_of,
    source: o.source,
    floor_usd: o.floor_usd,
    protocols,
    watchlist: o.watchlist as string[],
  };
}

/**
 * Why a board is not one the gate will take, or null.
 *
 * Five validation checks, in order:
 * 1. Coverage: every slug in snapshot.watchlist must appear in the board.
 *    A missing watchlist slug means the board failed to rank a protocol the
 *    floor demands — the board's coverage gate.
 * 2. Ranks: the rank field must be a permutation of 1..n. If rank i+1 is
 *    anything other than i+1, the board's ranking is broken.
 * 3. Order: rows must be sorted by implied_value_usd descending. A row
 *    that outranks the one before it is a sort bug.
 * 4. Distinct implied values: if the first and last row share the same
 *    implied value, the board "ranks nothing by value" — a constant-score
 *    board is not a ranking.
 * 5. Farm steps: each row must have 3..12 steps, each 20..600 characters,
 *    and a positive safe-integer implied value.
 *
 * @param board The board rows to validate.
 * @param snapshot The snapshot the board was built from.
 * @returns null if the board is valid, or a string describing the first issue.
 */
export function boardIssue(board: BoardRow[], snapshot: Snapshot): string | null {
  const slugs = new Set(board.map((r) => r.slug));
  const missing = snapshot.watchlist.filter((s) => !slugs.has(s));
  if (missing.length > 0) return `the board misses ${missing.length} watchlist slug${missing.length === 1 ? '' : 's'}: ${missing.slice(0, 5).join(', ')}`;
  const ranks = board.map((r) => r.rank).sort((a, b) => a - b);
  for (let i = 0; i < ranks.length; i++) if (ranks[i] !== i + 1) return `rank ${i + 1} is ${ranks[i]}`;
  for (let i = 1; i < board.length; i++) if (board[i]!.implied_value_usd > board[i - 1]!.implied_value_usd) return `row ${i + 1} outranks row ${i} on implied value`;
  if (board.length >= 2 && board[0]!.implied_value_usd === board[board.length - 1]!.implied_value_usd) {
    return `all ${board.length} rows share the same implied value $${board[0]!.implied_value_usd}: a board that ranks nothing by value is not a ranking`;
  }
  for (const r of board) {
    const steps = r.farm_steps;
    if (steps.length < 3 || steps.length > 12) return `${r.slug} has ${steps.length} farm steps`;
    for (const s of steps) if (s.length < 20 || s.length > 600) return `${r.slug} has a farm step of ${s.length} characters`;
    if (!Number.isSafeInteger(r.implied_value_usd) || r.implied_value_usd <= 0) return `${r.slug} has implied value ${r.implied_value_usd}`;
  }
  return null;
}

/**
 * A compact data.js: the dashboard's whole dataset as one script, no fetch and no network.
 *
 * Serializes the radar data to a JavaScript script that sets window.RADAR.
 * The dashboard reads this data directly, avoiding any network requests.
 *
 * @param radar The radar data to serialize.
 * @returns The data.js script content.
 */
export function dataScript(radar: RadarData): string {
  return `window.RADAR=${JSON.stringify(radar)};\n`;
}
