"use client";

import { useMemo } from "react";
import { Payline, STRAIGHT_PAYLINE_ID, WinMode } from "@/lib/types";
import { detectPatternWins } from "@/lib/patterns";

type Props = {
  mode: WinMode;
  setMode: (m: WinMode) => void;
  numReels: number;
  rows: number;
  offset: number;

  // Type 2 patterns
  patterns: Payline[];
  setPatterns: (p: Payline[]) => void;
  activePatternId: string;
  setActivePatternId: (id: string) => void;
  resetPatterns: () => void;

  // Detector inputs (live board state)
  reels: string[][];
  stops: number[];
  useWild: boolean;
};

/** A small clickable grid: one selected cell per reel column. */
function MiniGrid({
  rows,
  numReels,
  selected,
  editable,
  onSelect,
}: {
  rows: number;
  numReels: number;
  selected: number[];
  editable: boolean;
  onSelect?: (reel: number, row: number) => void;
}) {
  return (
    <div className="flex gap-1">
      {Array.from({ length: numReels }).map((_, r) => (
        <div key={r} className="flex flex-col gap-1">
          {Array.from({ length: rows }).map((_, k) => {
            const on = Math.min(selected[r] ?? 0, rows - 1) === k;
            return (
              <button
                key={k}
                type="button"
                disabled={!editable}
                onClick={() => editable && onSelect?.(r, k)}
                className={`h-5 w-5 rounded-sm border transition-colors ${
                  on ? "border-emerald-600 bg-emerald-500" : "border-slate-300 bg-white"
                } ${editable ? "hover:border-emerald-400" : "cursor-default"}`}
              />
            );
          })}
        </div>
      ))}
    </div>
  );
}

function ModeToggle({ mode, setMode }: { mode: WinMode; setMode: (m: WinMode) => void }) {
  const Btn = ({ value, label }: { value: WinMode; label: string }) => (
    <button
      type="button"
      onClick={() => setMode(value)}
      className={`rounded px-3 py-1 text-xs font-semibold transition-colors ${
        mode === value
          ? "bg-indigo-600 text-white"
          : "text-slate-600 hover:bg-slate-100"
      }`}
    >
      {label}
    </button>
  );
  return (
    <div className="flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 p-0.5">
      <Btn value="oak" label="Type 1 · Of-a-kind" />
      <Btn value="pattern" label="Type 2 · Patterns" />
    </div>
  );
}

export default function PaylineEditor({
  mode,
  setMode,
  numReels,
  rows,
  offset,
  patterns,
  setPatterns,
  activePatternId,
  setActivePatternId,
  resetPatterns,
  reels,
  stops,
  useWild,
}: Props) {
  const straight: Payline = {
    id: STRAIGHT_PAYLINE_ID,
    name: "Straight (offset row)",
    rows: new Array(numReels).fill(offset),
  };

  const wins = useMemo(
    () =>
      mode === "pattern"
        ? detectPatternWins(reels, stops, patterns, offset, rows, useWild)
        : [],
    [mode, reels, stops, patterns, offset, rows, useWild]
  );
  const winByPattern = useMemo(() => {
    const m = new Map<string, (typeof wins)[number]>();
    wins.forEach((w) => m.set(w.patternId, w));
    return m;
  }, [wins]);

  const addPattern = () => {
    const id = `pat-${Date.now()}`;
    const n = patterns.length + 1;
    setPatterns([
      ...patterns,
      { id, name: `Line ${n}`, rows: new Array(numReels).fill(Math.min(offset, rows - 1)) },
    ]);
    setActivePatternId(id);
  };

  const updateCell = (id: string, reel: number, row: number) => {
    setPatterns(
      patterns.map((p) =>
        p.id === id ? { ...p, rows: p.rows.map((v, i) => (i === reel ? row : v)) } : p
      )
    );
  };

  const remove = (id: string) => {
    const next = patterns.filter((p) => p.id !== id);
    setPatterns(next);
    if (activePatternId === id) {
      setActivePatternId(next[0]?.id ?? "");
    }
  };

  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-sm font-semibold text-slate-700">Win paylines</h2>
        <ModeToggle mode={mode} setMode={setMode} />
      </div>

      {mode === "oak" ? (
        /* ── Type 1: of-a-kind on the straight offset line ────────────── */
        <>
          <p className="text-xs text-slate-500">
            Of-a-kind wins: matching symbols in adjacent reels from reel 1 (no fixed shape),
            landing on the straight offset row. Use the panel below the grid to generate them.
          </p>
          <div className="flex items-center gap-3 rounded-lg border border-slate-200 bg-white p-2">
            <span className="w-32 shrink-0 text-xs font-medium text-slate-700">
              {straight.name}
            </span>
            <MiniGrid rows={rows} numReels={numReels} selected={straight.rows} editable={false} />
          </div>
        </>
      ) : (
        /* ── Type 2: fixed shaped patterns ────────────────────────────── */
        <>
          <p className="text-xs text-slate-500">
            Fixed line patterns for this {rows}-row grid. Select a line, then use the panel below
            the grid to force a symbol along it. Detected wins on the current board are flagged
            with their line number. Click cells to edit a pattern.
          </p>

          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-slate-500">
              {patterns.length} pattern{patterns.length === 1 ? "" : "s"}
              {wins.length > 0 && (
                <span className="ml-2 rounded bg-emerald-100 px-1.5 py-0.5 font-semibold text-emerald-700">
                  {wins.length} winning now
                </span>
              )}
            </span>
            <div className="flex gap-2">
              <button
                onClick={resetPatterns}
                className="rounded border border-slate-300 px-2 py-1 text-xs font-medium text-slate-600 hover:bg-slate-100"
                title="Reload the built-in patterns for the current grid height"
              >
                Reset defaults
              </button>
              <button
                onClick={addPattern}
                className="rounded bg-indigo-600 px-3 py-1 text-xs font-semibold text-white hover:bg-indigo-500"
              >
                + Add pattern
              </button>
            </div>
          </div>

          {patterns.length === 0 ? (
            <p className="rounded-lg border border-dashed border-slate-300 bg-slate-50 px-4 py-6 text-center text-xs text-slate-400">
              No built-in patterns for a {rows}-row grid. Add your own, or set the grid to 3 or 4
              rows and press “Reset defaults”.
            </p>
          ) : (
            <div className="flex max-h-80 flex-col gap-2 overflow-y-auto pr-1">
              {patterns.map((p) => {
                const win = winByPattern.get(p.id);
                const active = activePatternId === p.id;
                return (
                  <div
                    key={p.id}
                    className={`flex items-center gap-3 rounded-lg border p-2 ${
                      active ? "border-emerald-400 bg-emerald-50" : "border-slate-200 bg-white"
                    }`}
                  >
                    <input
                      type="radio"
                      name="active-pattern"
                      checked={active}
                      onChange={() => setActivePatternId(p.id)}
                      className="accent-emerald-600"
                    />
                    <span className="w-16 shrink-0 text-xs font-medium text-slate-700">
                      {p.name}
                    </span>
                    <MiniGrid
                      rows={rows}
                      numReels={numReels}
                      selected={p.rows}
                      editable
                      onSelect={(reel, r) => updateCell(p.id, reel, r)}
                    />
                    {win ? (
                      <span className="ml-auto shrink-0 rounded bg-emerald-600 px-2 py-1 text-[11px] font-semibold text-white">
                        {win.symbol} × {win.count}
                        {win.wildCount > 0 ? ` (+${win.wildCount}W)` : ""}
                      </span>
                    ) : (
                      <span className="ml-auto" />
                    )}
                    <button
                      onClick={() => remove(p.id)}
                      className="shrink-0 rounded px-2 py-1 text-xs text-red-500 hover:bg-red-50"
                    >
                      Remove
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </>
      )}
    </div>
  );
}
