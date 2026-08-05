"use client";

import { GridConfig } from "@/lib/types";

type Props = {
  config: GridConfig;
  setConfig: (c: GridConfig) => void;
  reelCount: number;
};

export default function GridControls({ config, setConfig, reelCount }: Props) {
  const setRows = (rows: number) => {
    const r = Math.max(1, Math.min(rows, 20));
    // Keep offset within [0, rows-1]
    const offset = Math.min(config.offset, r - 1);
    setConfig({ rows: r, offset });
  };

  const setOffset = (offset: number) => {
    const o = Math.max(0, Math.min(offset, config.rows - 1));
    setConfig({ ...config, offset: o });
  };

  return (
    <div className="flex flex-wrap items-end gap-4">
      <label className="flex flex-col gap-1 text-xs font-medium text-slate-600">
        Rows
        <input
          type="number"
          min={1}
          max={20}
          value={config.rows}
          onChange={(e) => setRows(Number(e.target.value))}
          className="w-24 rounded border border-slate-300 px-2 py-1.5 text-sm text-slate-900 outline-none focus:border-indigo-500"
        />
      </label>

      <label className="flex flex-col gap-1 text-xs font-medium text-slate-600">
        Offset row (0–{config.rows - 1})
        <input
          type="number"
          min={0}
          max={config.rows - 1}
          value={config.offset}
          onChange={(e) => setOffset(Number(e.target.value))}
          className="w-24 rounded border border-slate-300 px-2 py-1.5 text-sm text-slate-900 outline-none focus:border-indigo-500"
        />
      </label>

      <div className="flex flex-col gap-1 text-xs font-medium text-slate-600">
        Columns (reels)
        <div className="w-24 rounded border border-slate-200 bg-slate-100 px-2 py-1.5 text-sm text-slate-500">
          {reelCount}
        </div>
      </div>

      <p className="pb-1.5 text-xs text-slate-500">
        The offset row is the payline — stop positions land here.
      </p>
    </div>
  );
}
