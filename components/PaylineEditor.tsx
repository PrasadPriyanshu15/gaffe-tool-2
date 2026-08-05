"use client";

import { Payline, STRAIGHT_PAYLINE_ID } from "@/lib/types";

type Props = {
  numReels: number;
  reelNames: string[];
  rows: number;
  offset: number;
  customPaylines: Payline[];
  setCustomPaylines: (p: Payline[]) => void;
  activeId: string;
  setActiveId: (id: string) => void;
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
                  on
                    ? "border-emerald-600 bg-emerald-500"
                    : "border-slate-300 bg-white"
                } ${editable ? "hover:border-emerald-400" : "cursor-default"}`}
              />
            );
          })}
        </div>
      ))}
    </div>
  );
}

export default function PaylineEditor({
  numReels,
  rows,
  offset,
  customPaylines,
  setCustomPaylines,
  activeId,
  setActiveId,
}: Props) {
  const straight: Payline = {
    id: STRAIGHT_PAYLINE_ID,
    name: "Straight (offset row)",
    rows: new Array(numReels).fill(offset),
  };

  const addPayline = () => {
    const id = `line-${Date.now()}`;
    const n = customPaylines.length + 1;
    setCustomPaylines([
      ...customPaylines,
      { id, name: `Line ${n}`, rows: new Array(numReels).fill(offset) },
    ]);
    setActiveId(id);
  };

  const updateCell = (id: string, reel: number, row: number) => {
    setCustomPaylines(
      customPaylines.map((p) =>
        p.id === id
          ? { ...p, rows: p.rows.map((v, i) => (i === reel ? row : v)) }
          : p
      )
    );
  };

  const remove = (id: string) => {
    setCustomPaylines(customPaylines.filter((p) => p.id !== id));
    if (activeId === id) setActiveId(STRAIGHT_PAYLINE_ID);
  };

  const Row = ({ p, editable }: { p: Payline; editable: boolean }) => (
    <div
      className={`flex items-center gap-3 rounded-lg border p-2 ${
        activeId === p.id ? "border-emerald-400 bg-emerald-50" : "border-slate-200 bg-white"
      }`}
    >
      <input
        type="radio"
        name="active-payline"
        checked={activeId === p.id}
        onChange={() => setActiveId(p.id)}
        className="accent-emerald-600"
      />
      <span className="w-32 shrink-0 text-xs font-medium text-slate-700">{p.name}</span>
      <MiniGrid
        rows={rows}
        numReels={numReels}
        selected={p.rows}
        editable={editable}
        onSelect={(reel, r) => updateCell(p.id, reel, r)}
      />
      {editable && (
        <button
          onClick={() => remove(p.id)}
          className="ml-auto rounded px-2 py-1 text-xs text-red-500 hover:bg-red-50"
        >
          Remove
        </button>
      )}
    </div>
  );

  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center justify-between">
        <h2 className="text-sm font-semibold text-slate-700">Win paylines</h2>
        <button
          onClick={addPayline}
          className="rounded bg-indigo-600 px-3 py-1 text-xs font-semibold text-white hover:bg-indigo-500"
        >
          + Add custom payline
        </button>
      </div>
      <p className="text-xs text-slate-500">
        Select the active payline — N-of-a-kind results follow its pattern. Click a cell
        per reel to set a custom line (one row per reel).
      </p>

      <Row p={straight} editable={false} />
      {customPaylines.map((p) => (
        <Row key={p.id} p={p} editable />
      ))}
    </div>
  );
}
