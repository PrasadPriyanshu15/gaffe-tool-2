"use client";

import { useMemo, useState } from "react";
import FileUpload from "@/components/FileUpload";
import GridControls from "@/components/GridControls";
import SlotGrid from "@/components/SlotGrid";
import PaylineEditor from "@/components/PaylineEditor";
import ResultsPanel from "@/components/ResultsPanel";
import GeneratedResult from "@/components/GeneratedResult";
import PatternWins from "@/components/PatternWins";
import VerifyReels from "@/components/VerifyReels";
import { GridConfig, ParsedReels, ReelSet, Payline, WinCombo, WinMode } from "@/lib/types";
import { defaultPatterns } from "@/lib/patterns";

/**
 * The reel-strip gaffe tool: upload a reel-strip JSON, configure the grid,
 * define paylines, and generate forced winning combinations. Self-contained
 * state so it can be mounted more than once (e.g. base game + free games).
 */
export default function ReelGaffeTool() {
  const [parsed, setParsed] = useState<ParsedReels | null>(null);
  const [allSets, setAllSets] = useState<ReelSet[]>([]);
  const [fileName, setFileName] = useState<string | null>(null);
  const [config, setConfig] = useState<GridConfig>({ rows: 3, offset: 1 });
  const [stops, setStops] = useState<number[]>([]);
  const [resultLabel, setResultLabel] = useState<string | null>(null);

  // Win mode: "oak" (Type 1, of-a-kind) or "pattern" (Type 2, fixed shaped lines).
  const [mode, setMode] = useState<WinMode>("oak");

  // Type 2 fixed line patterns (editable). Seeded from the built-in set on load.
  const [patterns, setPatterns] = useState<Payline[]>([]);
  const [activePatternId, setActivePatternId] = useState<string>("");

  // Whether Wild substitutes for symbols when generating/detecting win lines.
  const [useWild, setUseWild] = useState<boolean>(true);

  // Collapsible "Pre-generated combinations" section.
  const [combosOpen, setCombosOpen] = useState<boolean>(true);

  const numReels = parsed?.reels.length ?? 0;
  const clamp = (r: number) => Math.max(0, Math.min(r, config.rows - 1));

  const activePattern = useMemo(
    () => patterns.find((p) => p.id === activePatternId) ?? patterns[0] ?? null,
    [patterns, activePatternId]
  );

  // Win generation always lands the winning symbols on the fixed offset row.
  const offsetRows = useMemo(
    () => new Array(numReels).fill(clamp(config.offset)),
    [numReels, config.rows, config.offset]
  );

  // Rows the generator shapes stops along, and the grid overlay highlights.
  // Type 1 → straight offset row; Type 2 → the active pattern's shape.
  const generatorRows = useMemo(() => {
    if (mode === "pattern" && activePattern) {
      return Array.from({ length: numReels }, (_, i) => clamp(activePattern.rows[i] ?? config.offset));
    }
    return offsetRows;
  }, [mode, activePattern, numReels, config.rows, config.offset, offsetRows]);

  const resetPatterns = () => {
    const d = defaultPatterns(config.rows, numReels);
    setPatterns(d);
    setActivePatternId(d[0]?.id ?? "");
  };

  const handleLoaded = (p: ParsedReels, name: string) => {
    setParsed(p);
    setFileName(name);
    setStops(new Array(p.reels.length).fill(0));
    setResultLabel(null);
    const d = defaultPatterns(config.rows, p.reels.length);
    setPatterns(d);
    setActivePatternId(d[0]?.id ?? "");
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
    const line = mode === "pattern" && activePattern ? ` · ${activePattern.name}` : "";
    setResultLabel(`${combo.symbol} × ${combo.count}${wildTag}${line}`);
  };

  return (
    <div>
      <section className="mb-6">
        <FileUpload onLoaded={handleLoaded} onSets={setAllSets} loadedName={fileName} />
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
                mode={mode}
                setMode={setMode}
                numReels={numReels}
                rows={config.rows}
                offset={config.offset}
                patterns={patterns}
                setPatterns={setPatterns}
                activePatternId={activePatternId}
                setActivePatternId={setActivePatternId}
                resetPatterns={resetPatterns}
                reels={parsed.reels}
                stops={stops}
                useWild={useWild}
              />
            </div>

            {/* Reel grid */}
            <SlotGrid
              parsed={parsed}
              config={config}
              stops={stops}
              setStop={setStop}
              paylineRows={generatorRows}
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
                  {mode === "pattern" && !activePattern ? (
                    <p className="rounded bg-amber-50 px-3 py-2 text-xs text-amber-700">
                      Add or select a pattern above to generate wins along a line.
                    </p>
                  ) : (
                    <ResultsPanel
                      reels={parsed.reels}
                      payline={generatorRows}
                      offset={config.offset}
                      useWild={useWild}
                      onApply={applyCombo}
                      patternLabel={
                        mode === "pattern" && activePattern ? activePattern.name : undefined
                      }
                    />
                  )}
                </div>
              )}
            </div>
          </div>

          {/* Right: generated result + reel verifier (sticky) */}
          <div className="flex flex-col gap-6 lg:sticky lg:top-6 lg:self-start">
            <GeneratedResult stops={stops} label={resultLabel} />
            {mode === "pattern" && (
              <PatternWins
                reels={parsed.reels}
                stops={stops}
                patterns={patterns}
                offset={config.offset}
                rows={config.rows}
                useWild={useWild}
              />
            )}
            <VerifyReels sets={allSets} fallback={parsed} />
          </div>
        </div>
      )}
    </div>
  );
}
