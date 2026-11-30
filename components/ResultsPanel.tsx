"use client";

import { useMemo, useState } from "react";
import { WinCombo } from "@/lib/types";
import { generateCombos } from "@/lib/winGenerator";
import { formatStops } from "./GeneratedResult";

type Props = {
  reels: string[][];
  payline: number[];
  offset: number;
  useWild: boolean;
  onApply: (combo: WinCombo) => void;
  /** When set (Type 2), the pattern line the generated stops are shaped along. */
  patternLabel?: string;
};

/** "R2, R3" for a set of 0-based wild reel indices. */
function placementLabel(wildReels: number[]): string {
  return wildReels.map((r) => `R${r + 1}`).join(", ");
}

function ComboRow({
  combo,
  onApply,
}: {
  combo: WinCombo;
  onApply: (c: WinCombo) => void;
}) {
  const [copied, setCopied] = useState(false);
  const [placementIdx, setPlacementIdx] = useState(0);

  const placements = combo.placements ?? [];
  // Guard against a stale index if the combo (and its placements) changes.
  const selected = placements[placementIdx] ?? placements[0];
  const stops = selected?.stops ?? combo.stops;
  // Only offer the picker when there's a real choice of where the wilds go.
  const showPicker = combo.wildCount > 0 && placements.length > 1;

  const copy = () => {
    if (!stops) return;
    navigator.clipboard.writeText(formatStops(stops));
    setCopied(true);
    setTimeout(() => setCopied(false), 1200);
  };

  const apply = () => {
    if (!stops) return;
    onApply({ ...combo, stops });
  };

  return (
    <div className="flex items-center gap-3 border-t border-slate-100 py-2 text-sm">
      <span className="w-56 shrink-0 font-medium text-slate-700">
        {combo.label}
        {combo.wildCount > 0 && (
          <span className="ml-1 rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-semibold text-amber-700">
            +{combo.wildCount}W
          </span>
        )}
      </span>
      {combo.available && stops ? (
        <>
          {showPicker && (
            <select
              value={placementIdx}
              onChange={(e) => {
                const idx = Number(e.target.value);
                setPlacementIdx(idx);
                const next = placements[idx];
                if (next) onApply({ ...combo, stops: next.stops });
              }}
              title="Which reels the Wild lands on"
              className="shrink-0 rounded border border-slate-300 bg-white px-2 py-1 font-mono text-xs text-slate-700"
            >
              {placements.map((p, i) => (
                <option key={p.wildReels.join(",")} value={i}>
                  Wild @ {placementLabel(p.wildReels)}
                </option>
              ))}
            </select>
          )}
          <code className="flex-1 truncate rounded bg-slate-100 px-2 py-1 font-mono text-xs text-slate-700">
            [{stops.join(",")}]
          </code>
          <button
            onClick={apply}
            className="rounded bg-indigo-600 px-3 py-1 text-xs font-semibold text-white hover:bg-indigo-500"
          >
            Apply
          </button>
          <button
            onClick={copy}
            className="rounded border border-slate-300 px-3 py-1 text-xs font-medium text-slate-600 hover:bg-slate-100"
          >
            {copied ? "Copied" : "Copy"}
          </button>
        </>
      ) : (
        <span className="flex-1 rounded bg-amber-50 px-2 py-1 text-xs italic text-amber-700">
          unavailable — {combo.reason}
        </span>
      )}
    </div>
  );
}

function Section({
  title,
  combos,
  onApply,
  defaultOpen = false,
  accent,
}: {
  title: string;
  combos: WinCombo[];
  onApply: (c: WinCombo) => void;
  defaultOpen?: boolean;
  accent?: string;
}) {
  const [open, setOpen] = useState(defaultOpen);
  const availCount = combos.filter((c) => c.available).length;

  return (
    <div className="rounded-lg border border-slate-200 bg-white">
      <button
        onClick={() => setOpen((o) => !o)}
        className="flex w-full items-center justify-between px-4 py-2.5 text-left"
      >
        <span className={`text-sm font-semibold ${accent ?? "text-slate-800"}`}>
          {title}
        </span>
        <span className="flex items-center gap-2 text-xs text-slate-500">
          <span>
            {availCount}/{combos.length} available
          </span>
          <span>{open ? "▲" : "▼"}</span>
        </span>
      </button>
      {open && (
        <div className="px-4 pb-2">
          {combos.map((c) => (
            <ComboRow
              key={`${c.symbol}-${c.count}-${c.wildCount}`}
              combo={c}
              onApply={onApply}
            />
          ))}
        </div>
      )}
    </div>
  );
}

export default function ResultsPanel({
  reels,
  payline,
  offset,
  useWild,
  onApply,
  patternLabel,
}: Props) {
  const grouped = useMemo(
    () => generateCombos(reels, payline, offset, useWild),
    [reels, payline, offset, useWild]
  );

  const symbols = Object.keys(grouped);

  return (
    <div className="flex flex-col gap-2">
      {patternLabel ? (
        <div className="rounded-md bg-indigo-50 px-3 py-2 text-xs font-medium text-indigo-700">
          Forcing wins along <span className="font-semibold">{patternLabel}</span> — pick a symbol
          and count to land it along that shape.
        </div>
      ) : (
        <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-500">
          Per-symbol combinations
        </h3>
      )}
      {symbols.map((sym) => (
        <Section key={sym} title={sym} combos={grouped[sym]} onApply={onApply} />
      ))}
    </div>
  );
}
