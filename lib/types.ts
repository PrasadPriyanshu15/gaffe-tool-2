// ─── Uploaded reel-strip file shape (matches main-reelstrips.json) ──────────

export type ReelStop = { name: string };

export type ReelStripDef = {
  name: string;
  stops: ReelStop[];
};

export type ReelStripFile = {
  reelStripDefinitions: ReelStripDef[];
};

// ─── Parsed model ───────────────────────────────────────────────────────────

export type ParsedReels = {
  /** Display names of each reel, e.g. ["Reel 1", ...] */
  reelNames: string[];
  /** reels[reelIndex] = ordered symbol names down the strip */
  reels: string[][];
};

// ─── Grid configuration ─────────────────────────────────────────────────────

export type GridConfig = {
  /** Number of visible rows in the grid window */
  rows: number;
  /** Which visible row (0-based) the stop position lands on */
  offset: number;
};

// ─── Paylines ───────────────────────────────────────────────────────────────

export type Payline = {
  id: string;
  name: string;
  /** Row index (0-based) selected on each reel — length = number of reels. */
  rows: number[];
};

/** Sentinel id for the built-in straight (offset-row) payline. */
export const STRAIGHT_PAYLINE_ID = "straight";

// ─── Generated win combination ──────────────────────────────────────────────

export type WinCombo = {
  /** Target symbol name (the winning symbol) */
  symbol: string;
  /** How many consecutive reels (from reel 1) form the line */
  count: number;
  /** How many of the winning reels are filled by a Wild (0 = pure symbol) */
  wildCount: number;
  /** Display label, e.g. "5 of a kind" or "5 of a kind (3 Ten + 2 Wild)" */
  label: string;
  /** True when a valid stop set exists for this combination */
  available: boolean;
  /** reelStopPositions — one strip index per reel (present when available) */
  stops?: number[];
  /** Why the combination could not be produced (present when unavailable) */
  reason?: string;
};
