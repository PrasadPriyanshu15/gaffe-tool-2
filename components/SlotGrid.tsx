"use client";

import { GridConfig, ParsedReels } from "@/lib/types";
import { isWild, visibleIndex } from "@/lib/reels";

type Props = {
  parsed: ParsedReels;
  config: GridConfig;
  stops: number[];
  setStop: (reelIndex: number, stop: number) => void;
  /** Active payline: row (0-based) the line passes through on each reel. */
  paylineRows: number[];
};

function symbolClasses(symbol: string, highlighted: boolean): string {
  if (isWild(symbol)) {
    return highlighted
      ? "bg-amber-400 text-amber-950 border-amber-500"
      : "bg-amber-100 text-amber-800 border-amber-200";
  }
  if (symbol.toLowerCase().includes("scatter")) {
    return highlighted
      ? "bg-fuchsia-500 text-white border-fuchsia-600"
      : "bg-fuchsia-100 text-fuchsia-800 border-fuchsia-200";
  }
  return highlighted
    ? "bg-indigo-600 text-white border-indigo-700"
    : "bg-white text-slate-700 border-slate-200";
}

export default function SlotGrid({ parsed, config, stops, setStop, paylineRows }: Props) {
  const { reels, reelNames } = parsed;
  const { rows, offset } = config;

  return (
    <div className="overflow-x-auto rounded-lg border border-slate-200 bg-slate-100 p-3">
      <div className="flex gap-2">
        {reels.map((reel, r) => {
          const len = reel.length;
          const stop = stops[r] ?? 0;
          return (
            <div key={r} className="flex min-w-[120px] flex-col gap-1.5">
              <div className="text-center text-xs font-semibold text-slate-600">
                {reelNames[r]}
              </div>

              <div className="flex justify-center gap-1">
                <button
                  onClick={() => setStop(r, ((stop - 1) % len + len) % len)}
                  className="rounded bg-slate-200 px-2 text-xs text-slate-600 hover:bg-slate-300"
                  title="Move up"
                >
                  ▲
                </button>
                <button
                  onClick={() => setStop(r, (stop + 1) % len)}
                  className="rounded bg-slate-200 px-2 text-xs text-slate-600 hover:bg-slate-300"
                  title="Move down"
                >
                  ▼
                </button>
              </div>

              <div className="flex flex-col gap-1">
                {Array.from({ length: rows }).map((_, row) => {
                  const idx = visibleIndex(stop, offset, row, len);
                  const symbol = reel[idx];
                  const paylineRow = Math.min(paylineRows[r] ?? offset, rows - 1);
                  const highlighted = row === paylineRow;
                  return (
                    <div
                      key={row}
                      className={`flex items-center justify-between rounded border px-2 py-2 text-xs ${symbolClasses(
                        symbol,
                        highlighted
                      )}`}
                    >
                      <span className="font-medium">{symbol}</span>
                      <span className="opacity-60">#{idx}</span>
                    </div>
                  );
                })}
              </div>

              <div className="text-center text-[11px] text-slate-500">
                stop <span className="font-semibold text-slate-700">{stop}</span>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
