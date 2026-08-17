import { WildPlacement, WinCombo } from "./types";
import { distinctSymbols, isScatter, isWild } from "./reels";

/** Every k-sized subset of `items`, as arrays preserving input order. */
function combinations<T>(items: T[], k: number): T[][] {
  if (k === 0) return [[]];
  if (k > items.length) return [];
  const [first, ...rest] = items;
  const withFirst = combinations(rest, k - 1).map((c) => [first, ...c]);
  const withoutFirst = combinations(rest, k);
  return [...withFirst, ...withoutFirst];
}

/** Does a reel-strip symbol satisfy the target symbol? Wild substitutes only when `useWild`. */
function matches(symbol: string, target: string, useWild: boolean): boolean {
  return symbol === target || (useWild && isWild(symbol));
}

/** First strip index whose symbol does NOT match the target (breaks the line). */
function firstNonMatchingIndex(reel: string[], target: string, useWild: boolean): number {
  return reel.findIndex((s) => !matches(s, target, useWild));
}

/**
 * Convert "strip index `idx` should appear on payline row `paylineRow`" into the
 * reelStopPositions value (the strip index that lands on the `offset` row).
 */
function stopForRowIndex(
  idx: number,
  paylineRow: number,
  offset: number,
  len: number
): number {
  return (((idx - (paylineRow - offset)) % len) + len) % len;
}

function labelFor(target: string, count: number, wildCount: number): string {
  if (wildCount === 0) return `${count} of a kind`;
  return `${count} of a kind (${count - wildCount} ${target} + ${wildCount} Wild)`;
}

/**
 * Build every wild-composition variant of an exact-N line for one symbol.
 *
 * Reel 1 (index 0) is always the literal symbol — wilds never land on reel 1.
 * Reels 1..count-1 are filled with the symbol or a Wild; we emit one variant per
 * feasible wild-count (0 = pure, up to as many wilds as the strips allow). Each
 * variant carries every valid *placement* of its wilds across the flexible reels
 * (reels that can show either the symbol or a wild), so the caller can pick which
 * reels hold the wild rather than always the last ones. The break reel (index
 * `count`, when count < numReels) and any trailing reels are set to a
 * non-matching symbol so the line is exactly `count` long.
 *
 * Wild substitution is disabled entirely when `useWild` is false or the target is
 * a Scatter (wilds never complete a scatter line).
 */
function buildCountVariants(
  reels: string[][],
  target: string,
  count: number,
  payline: number[],
  offset: number,
  useWild: boolean
): WinCombo[] {
  const numReels = reels.length;
  const allowWild = useWild && !isScatter(target);
  const wildSuffix = allowWild ? "/Wild" : "";

  const unavailable = (reason: string): WinCombo[] => [
    { symbol: target, count, wildCount: 0, label: labelFor(target, count, 0), available: false, reason },
  ];

  // Per winning reel: index of the literal symbol / of a usable wild (-1 if absent).
  const tIdx: number[] = [];
  const wIdx: number[] = [];
  for (let r = 0; r < count; r++) {
    tIdx[r] = reels[r].indexOf(target);
    wIdx[r] = allowWild ? reels[r].findIndex((s) => isWild(s)) : -1;
  }

  // Reel 1 must carry the literal symbol (no wild on reel 1).
  if (tIdx[0] === -1) return unavailable(`Reel 1 has no ${target}`);

  // Every winning reel must be able to show the symbol or a wild.
  for (let r = 0; r < count; r++) {
    if (tIdx[r] === -1 && wIdx[r] === -1) {
      return unavailable(`Reel ${r + 1} has no ${target}${wildSuffix}`);
    }
  }

  // Classify reels 2..count: which can only be wild, only symbol, or either.
  const forcedWild: number[] = [];
  const flexible: number[] = [];
  for (let r = 1; r < count; r++) {
    const canT = tIdx[r] !== -1;
    const canW = wIdx[r] !== -1;
    if (canW && !canT) forcedWild.push(r);
    else if (canT && canW) flexible.push(r);
    // canT only -> always the symbol; never a wild.
  }
  const minWild = forcedWild.length;
  const maxWild = forcedWild.length + flexible.length;

  // Break/trailing reels are the same for every variant — compute once.
  const tailStops: number[] = [];
  for (let r = count; r < numReels; r++) {
    const idx = firstNonMatchingIndex(reels[r], target, allowWild);
    if (idx === -1) {
      const what = r === count ? "break the line" : "avoid extending the line";
      return unavailable(`Reel ${r + 1} is all ${target}${wildSuffix} — cannot ${what}`);
    }
    tailStops[r] = stopForRowIndex(idx, payline[r], offset, reels[r].length);
  }

  // Build the stop set for one concrete choice of which reels are wild.
  const stopsForWildSet = (wildSet: Set<number>): number[] => {
    const stops = new Array<number>(numReels);
    stops[0] = stopForRowIndex(tIdx[0], payline[0], offset, reels[0].length);
    for (let r = 1; r < count; r++) {
      const idx = wildSet.has(r) ? wIdx[r] : tIdx[r];
      stops[r] = stopForRowIndex(idx, payline[r], offset, reels[r].length);
    }
    for (let r = count; r < numReels; r++) stops[r] = tailStops[r];
    return stops;
  };

  const variants: WinCombo[] = [];
  for (let w = minWild; w <= maxWild; w++) {
    // For this wild-count, enumerate every placement: the forced-wild reels plus
    // each way to pick the remaining wilds from the flexible reels. Order the
    // flexible reels rightmost-first so the default placement keeps the wilds at
    // the end of the line (the original behaviour).
    const flexRightFirst = flexible.slice().reverse();
    const placements: WildPlacement[] = combinations(flexRightFirst, w - minWild).map(
      (chosen) => {
        const wildSet = new Set<number>([...forcedWild, ...chosen]);
        return {
          wildReels: [...wildSet].sort((a, b) => a - b),
          stops: stopsForWildSet(wildSet),
        };
      }
    );

    variants.push({
      symbol: target,
      count,
      wildCount: w,
      label: labelFor(target, count, w),
      available: true,
      stops: placements[0].stops,
      placements,
    });

    if (!allowWild) break; // only the pure variant when wilds are off
  }

  return variants;
}

/**
 * Generate every N-of-a-kind combination (counts numReels..2) for every paying
 * symbol along the given payline, grouped by symbol.
 *
 * Wild is never a target on its own (it only substitutes). When `useWild` is on,
 * each count expands into its wild-composition variants (e.g. 5 Ten, 4 Ten + 1
 * Wild, …) for every feasible mix; Scatters never use wilds.
 */
export function generateCombos(
  reels: string[][],
  payline: number[],
  offset: number,
  useWild: boolean
): Record<string, WinCombo[]> {
  const numReels = reels.length;
  const symbols = distinctSymbols(reels).filter((s) => !isWild(s));
  const grouped: Record<string, WinCombo[]> = {};

  symbols.forEach((sym) => {
    const combos: WinCombo[] = [];
    for (let count = numReels; count >= 2; count--) {
      combos.push(...buildCountVariants(reels, sym, count, payline, offset, useWild));
    }
    grouped[sym] = combos;
  });

  return grouped;
}
