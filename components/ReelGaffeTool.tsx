"use client";

import { useMemo, useState } from "react";
import FileUpload from "@/components/FileUpload";
import GridControls from "@/components/GridControls";
import SlotGrid from "@/components/SlotGrid";
import PaylineEditor from "@/components/PaylineEditor";
import ResultsPanel from "@/components/ResultsPanel";
import GeneratedResult from "@/components/GeneratedResult";
import VerifyReels from "@/components/VerifyReels";
import {
  GridConfig,
  ParsedReels,
  Payline,
  STRAIGHT_PAYLINE_ID,
  WinCombo,
} from "@/lib/types";

/**
 * The reel-strip gaffe tool: upload a reel-strip JSON, configure the grid,
 * define paylines, and generate forced winning combinations. Self-contained
 * state so it can be mounted more than once (e.g. base game + free games).
 */
export default function ReelGaffeTool() {
  const [parsed, setParsed] = useState<ParsedReels | null>(null);
  const [fileName, setFileName] = useState<string | null>(null);
  const [config, setConfig] = useState<GridConfig>({ rows: 3, offset: 1 });
  const [stops, setStops] = useState<number[]>([]);
  const [resultLabel, setResultLabel] = useState<string | null>(null);

  // Custom paylines (the straight/offset-row line is always implicit).
  const [customPaylines, setCustomPaylines] = useState<Payline[]>([]);
  const [activePaylineId, setActivePaylineId] = useState<string>(STRAIGHT_PAYLINE_ID);

  // Whether Wild substitutes for symbols when generating win lines.
  const [useWild, setUseWild] = useState<boolean>(true);

  // Collapsible "Pre-generated combinations" section.
  const [combosOpen, setCombosOpen] = useState<boolean>(true);

  const numReels = parsed?.reels.length ?? 0;

  // Active payline as a row-per-reel array, clamped to the current grid height.
  const activePaylineRows = useMemo(() => {
    const clamp = (r: number) => Math.max(0, Math.min(r, config.rows - 1));
    if (activePaylineId === STRAIGHT_PAYLINE_ID) {
      return new Array(numReels).fill(clamp(config.offset));
    }
    const p = customPaylines.find((x) => x.id === activePaylineId);
    if (!p) return new Array(numReels).fill(clamp(config.offset));
    return Array.from({ length: numReels }, (_, i) => clamp(p.rows[i] ?? config.offset));
  }, [activePaylineId, customPaylines, numReels, config.rows, config.offset]);

  const handleLoaded = (p: ParsedReels, name: string) => {
    setParsed(p);
    setFileName(name);
    setStops(new Array(p.reels.length).fill(0));
    setResultLabel(null);
    setCustomPaylines([]);
    setActivePaylineId(STRAIGHT_PAYLINE_ID);
  };

  const setStop = (reelIndex: number, stop: number) => {
    setStops((prev) => {
      const next = [...prev];
      next[reelIndex] = stop;
      return next;
    });
    setResultLabel(null);
  };

  const applyCombo = (combo: WinCombo) => {
    if (!combo.stops) return;
    setStops(combo.stops);
    const wildTag = combo.wildCount > 0 ? ` +${combo.wildCount}W` : "";
    setResultLabel(`${combo.symbol} × ${combo.count}${wildTag}`);
  };

  return (
    <div>
      <section className="mb-6">
        <FileUpload onLoaded={handleLoaded} loadedName={fileName} />
      </section>

      {!parsed ? (
        <p className="rounded-lg border border-dashed border-slate-300 bg-white px-6 py-10 text-center text-sm text-slate-400">
          Upload a reel-strip JSON to begin.
        </p>
      ) : (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-[1fr_380px]">
          {/* Left: controls, paylines, grid, combinations */}
          <div className="flex flex-col gap-4">
            <div className="flex flex-col gap-4 rounded-lg border border-slate-200 bg-white p-4">
              <GridControls
                config={config}
                setConfig={setConfig}
                reelCount={parsed.reels.length}
              />
              <label className="flex w-fit cursor-pointer items-center gap-2 text-sm text-slate-700">
                <input
                  type="checkbox"
                  checked={useWild}
                  onChange={(e) => setUseWild(e.target.checked)}
                  className="h-4 w-4 accent-amber-500"
                />
                Use Wild in win lines
                <span className="text-xs text-slate-400">
                  (wild substitutes to complete a line)
                </span>
              </label>
            </div>

            {/* Win paylines — above the reel grid */}
            <div className="rounded-lg border border-slate-200 bg-white p-4">
              <PaylineEditor
                numReels={numReels}
                reelNames={parsed.reelNames}
                rows={config.rows}
                offset={config.offset}
                customPaylines={customPaylines}
                setCustomPaylines={setCustomPaylines}
                activeId={activePaylineId}
                setActiveId={setActivePaylineId}
              />
            </div>

            {/* Reel grid */}
            <SlotGrid
              parsed={parsed}
              config={config}
              stops={stops}
              setStop={setStop}
              paylineRows={activePaylineRows}
            />

            {/* Pre-generated combinations — collapsible */}
            <div className="rounded-lg border border-slate-200 bg-white">
              <button
                onClick={() => setCombosOpen((o) => !o)}
                className="flex w-full items-center justify-between px-4 py-3 text-left"
              >
                <span className="text-sm font-semibold text-slate-700">
                  Pre-generated combinations
                </span>
                <span className="text-xs text-slate-400">{combosOpen ? "▲ Hide" : "▼ Show"}</span>
              </button>
              {combosOpen && (
                <div className="border-t border-slate-100 p-4">
                  <ResultsPanel
                    reels={parsed.reels}
                    payline={activePaylineRows}
                    offset={config.offset}
                    useWild={useWild}
                    onApply={applyCombo}
                  />
                </div>
              )}
            </div>
          </div>

          {/* Right: generated result + reel verifier (sticky) */}
          <div className="flex flex-col gap-6 lg:sticky lg:top-6 lg:self-start">
            <GeneratedResult stops={stops} label={resultLabel} />
            <VerifyReels reels={parsed.reels} reelNames={parsed.reelNames} />
          </div>
        </div>
      )}
    </div>
  );
}
