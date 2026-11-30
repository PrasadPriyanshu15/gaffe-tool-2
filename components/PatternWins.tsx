"use client";

import { useMemo } from "react";
import { Payline } from "@/lib/types";
import { detectPatternWins } from "@/lib/patterns";

type Props = {
  reels: string[][];
  stops: number[];
  patterns: Payline[];
  offset: number;
  rows: number;
  useWild: boolean;
};

/**
 * Live summary of every pattern win on the current board — the full combination
 * of simultaneous line wins (e.g. King on Line 4 + Queen on Line 6). Updates as
 * the reels are set manually, so you can verify what a hand-built board pays.
 */
export default function PatternWins({ reels, stops, patterns, offset, rows, useWild }: Props) {
  const wins = useMemo(
    () => detectPatternWins(reels, stops, patterns, offset, rows, useWild),
    [reels, stops, patterns, offset, rows, useWild]
  );

  // Group by symbol so repeated-symbol combinations read at a glance.
  const bySymbol = useMemo(() => {
    const m = new Map<string, typeof wins>();
    wins.forEach((w) => {
      if (!m.has(w.symbol)) m.set(w.symbol, []);
      m.get(w.symbol)!.push(w);
    });
    return [...m.entries()];
  }, [wins]);

  return (
    <div className="rounded-lg border border-slate-200 bg-white p-4">
      <div className="mb-2 flex items-center justify-between">
        <h2 className="text-sm font-semibold text-slate-800">Detected wins</h2>
        <span
          className={`rounded px-2 py-0.5 text-xs font-semibold ${
            wins.length > 0 ? "bg-emerald-100 text-emerald-700" : "bg-slate-100 text-slate-500"
          }`}
        >
          {wins.length} line{wins.length === 1 ? "" : "s"}
        </span>
      </div>

      {wins.length === 0 ? (
        <p className="text-xs text-slate-400">
          No pattern wins on the current board. Set the reels to form a line.
        </p>
      ) : (
        <div className="flex flex-col gap-3">
          {/* Every winning line, in line order */}
          <ul className="flex flex-col gap-1">
            {wins.map((w) => (
              <li
                key={w.patternId}
                className="flex items-center justify-between rounded bg-emerald-50 px-2 py-1 text-xs"
              >
                <span className="font-medium text-slate-700">{w.patternName}</span>
                <span className="font-semibold text-emerald-700">
                  {w.symbol} × {w.count}
                  {w.wildCount > 0 && (
                    <span className="ml-1 rounded bg-amber-100 px-1 py-0.5 text-[10px] text-amber-700">
                      +{w.wildCount}W
                    </span>
                  )}
                </span>
              </li>
            ))}
          </ul>

          {/* Combination view: which lines each symbol hit */}
          {bySymbol.length > 0 && (
            <div className="border-t border-slate-100 pt-2">
              <p className="mb-1 text-[11px] font-semibold uppercase tracking-wide text-slate-400">
                By symbol
              </p>
              <ul className="flex flex-col gap-1">
                {bySymbol.map(([symbol, symWins]) => (
                  <li key={symbol} className="text-xs text-slate-600">
                    <span className="font-semibold text-slate-800">{symbol}</span>
                    {" — "}
                    {symWins
                      .map((w) => `${w.patternName} (×${w.count})`)
                      .join(", ")}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
