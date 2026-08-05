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
};

function ComboRow({
  combo,
  onApply,
}: {
  combo: WinCombo;
  onApply: (c: WinCombo) => void;
}) {
  const [copied, setCopied] = useState(false);

  const copy = () => {
    if (!combo.stops) return;
    navigator.clipboard.writeText(formatStops(combo.stops));
    setCopied(true);
    setTimeout(() => setCopied(false), 1200);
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
      {combo.available && combo.stops ? (
        <>
          <code className="flex-1 truncate rounded bg-slate-100 px-2 py-1 font-mono text-xs text-slate-700">
            [{combo.stops.join(",")}]
          </code>
          <button
            onClick={() => onApply(combo)}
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

export default function ResultsPanel({ reels, payline, offset, useWild, onApply }: Props) {
  const grouped = useMemo(
    () => generateCombos(reels, payline, offset, useWild),
    [reels, payline, offset, useWild]
  );

  const symbols = Object.keys(grouped);

  return (
    <div className="flex flex-col gap-2">
      <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-500">
        Per-symbol combinations
      </h3>
      {symbols.map((sym) => (
        <Section key={sym} title={sym} combos={grouped[sym]} onApply={onApply} />
      ))}
    </div>
  );
}
