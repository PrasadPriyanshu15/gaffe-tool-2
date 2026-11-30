"use client";

import { useEffect, useRef, useState } from "react";
import {
  Cell,
  CoinConfig,
  FeatureConfig,
  FeatureProfile,
  PositionOrder,
  SequenceMode,
  SchemaField,
  SchemaFieldType,
  PositionFormat,
  PrizePart,
  collectTagDefs,
  loadFeatureProfiles,
  saveFeatureProfile,
  deleteFeatureProfile,
  gridIndex,
  formatIndex,
  runSpin,
  generateFromSchema,
  lockedPositionsAfterSpin,
} from "@/lib/hsLogic";

// ─── CONSTANTS ─────────────────────────────────────────────────────────────────

export const COIN_EMOJI: Record<string, string> = {
  GOLD: "🟡",
  RED: "🔴",
  BLUE: "🔵",
  PURPLE: "🟣",
  "COLORED SCAT": "⭐",
};

export const ALL_COINS: CoinConfig[] = [
  { name: "RED", color: "red", hasMultiplier: true },
  { name: "GOLD", color: "gold", hasValue: true },
  { name: "BLUE", color: "blue" },
  { name: "PURPLE", color: "purple", hasValue: true },
  { name: "COLORED SCAT", color: "coloredScat", hasValue: true },
];

const FIELD_TYPES: SchemaFieldType[] = [
  "reelStops", "coin", "coinPrize", "multiplier", "dynamicKey", "static", "custom",
];

const POSITION_FORMATS: { value: PositionFormat; label: string }[] = [
  { value: "colRow", label: "[col, row]" },
  { value: "rowCol", label: "[row, col]" },
  { value: "flatIndexRowMajor", label: "Horizontal position" },
  { value: "flatIndex", label: "Vertical position" },
];

const FIELD_TYPE_LABELS: Record<SchemaFieldType, string> = {
  reelStops: "Reel Stop Positions",
  coin: "Coin Position",
  coinPrize: "Coin Prize (custom)",
  multiplier: "Multiplier Value",
  dynamicKey: "Keyed by Position (dynamic key)",
  static: "Static Value",
  custom: "Custom Expression",
};

// input/select style shared across the builder (light theme)
const inp =
  "bg-white border border-slate-300 text-slate-800 rounded outline-none focus:border-indigo-500";

// ─── GRID ────────────────────────────────────────────────────────────────────

type GridProps = {
  grid: Cell[][];
  setGrid: React.Dispatch<React.SetStateAction<Cell[][]>>;
  coins: CoinConfig[];
  positionOrder: PositionOrder;
  fields: SchemaField[];
  presetValues: string[];
};

// keep numbers numeric so the output stays unquoted; anything else is a custom text value
const parseCoinValue = (raw: string): number | string =>
  raw === "" || isNaN(Number(raw)) ? raw : Number(raw);

// Coin value editor: free-text input + a click-to-open dropdown of preset values.
function CoinValueInput({
  value,
  presetValues,
  onChange,
}: {
  value: number | string;
  presetValues: string[];
  onChange: (val: number | string) => void;
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const hasPresets = presetValues.length > 0;

  useEffect(() => {
    if (!open) return;
    const onDoc = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", onDoc);
    return () => document.removeEventListener("mousedown", onDoc);
  }, [open]);

  return (
    <div ref={ref} className="relative mt-0.5" onClick={(e) => e.stopPropagation()}>
      <div className="flex items-stretch">
        <input
          type="text"
          inputMode="text"
          value={value}
          placeholder="value"
          onChange={(e) => onChange(parseCoinValue(e.target.value))}
          className={`w-14 text-[10px] text-center px-1 ${inp} text-amber-700 ${
            hasPresets ? "rounded-r-none border-r-0" : ""
          }`}
        />
        {hasPresets && (
          <button
            type="button"
            title="Show preset values"
            onClick={() => setOpen((o) => !o)}
            className="px-1 flex items-center text-[9px] leading-none text-slate-500 hover:text-indigo-600 bg-white border border-slate-300 rounded-r"
          >
            ▾
          </button>
        )}
      </div>
      {open && hasPresets && (
        <div className="absolute z-30 left-0 top-full mt-0.5 min-w-[72px] max-h-40 overflow-y-auto bg-white border border-slate-300 rounded shadow-lg">
          {presetValues.map((v) => (
            <button
              key={v}
              type="button"
              onClick={() => {
                onChange(parseCoinValue(v));
                setOpen(false);
              }}
              className={`block w-full text-left text-[10px] px-2 py-1 hover:bg-indigo-50 ${
                String(value) === v ? "bg-indigo-50 text-indigo-700 font-semibold" : "text-amber-700"
              }`}
            >
              {v}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

function GenericGrid({ grid, setGrid, coins, positionOrder, fields, presetValues }: GridProps) {
  const handleClick = (i: number, j: number) => {
    setGrid((prev) => {
      const newGrid = prev.map((row) => row.map((cell) => ({ ...cell })));
      const current = newGrid[i][j];
      const index = coins.findIndex((c) => c.name === current.type);
      const next = coins[(index + 1) % coins.length];
      newGrid[i][j] = {
        type: next.name,
        value: next.hasValue ? 100 : undefined,
        multiplier: undefined,
        label: undefined,
        tags: current.tags,
      };
      return newGrid;
    });
  };

  const tagDefs = collectTagDefs(fields);
  const needsTextLabel = fields.some(
    (f) =>
      f.type === "coinPrize" &&
      (f.prizeTemplate ?? []).some((p) => p.kind === "prizeValue" && p.valueType === "text")
  );

  return (
    <div className="overflow-x-auto rounded-lg border border-slate-200 bg-slate-100 p-3">
      <div
        className="grid gap-2 justify-center"
        style={{ gridTemplateColumns: `repeat(${grid[0].length}, 84px)` }}
      >
        {grid.map((row, i) =>
          row.map((cell, j) => {
            const rows = grid.length;
            const cols = grid[0].length;
            const idx = gridIndex(i, j, rows, cols, positionOrder);
            const label = formatIndex(idx, rows * cols);
            return (
              <div
                key={`${i}-${j}`}
                onClick={() => handleClick(i, j)}
                className="w-[84px] min-h-[84px] bg-white hover:bg-slate-50 border border-slate-200 text-slate-800 rounded-lg flex flex-col items-center justify-center cursor-pointer transition-all duration-150 shadow-sm hover:border-indigo-300 select-none pb-1"
              >
                <div className="text-[9px] text-slate-400 leading-none">#{label}</div>
                <div className="text-[9px] text-slate-300 leading-none">({j},{i})</div>
                <div className="text-2xl mt-1 leading-none">{COIN_EMOJI[cell.type] ?? "▫"}</div>
                <div className="text-[9px] text-slate-500 mt-0.5">
                  {cell.type === "EMPTY" ? "" : cell.type}
                </div>

                {cell.value !== undefined && (
                  <CoinValueInput
                    value={cell.value}
                    presetValues={presetValues}
                    onChange={(val) => {
                      setGrid((prev) => {
                        const g = prev.map((r) => r.map((c) => ({ ...c })));
                        g[i][j].value = val;
                        return g;
                      });
                    }}
                  />
                )}

                {cell.type === "RED" && (
                  <input
                    type="text"
                    placeholder="x?"
                    value={cell.multiplier ?? ""}
                    onClick={(e) => e.stopPropagation()}
                    onChange={(e) => {
                      const val = e.target.value;
                      setGrid((prev) => {
                        const g = prev.map((r) => r.map((c) => ({ ...c })));
                        g[i][j].multiplier = val;
                        return g;
                      });
                    }}
                    className={`w-12 mt-0.5 text-[10px] text-center px-1 ${inp} text-red-600`}
                  />
                )}

                {cell.type !== "EMPTY" && needsTextLabel && (
                  <input
                    type="text"
                    placeholder="prize label"
                    value={cell.label ?? ""}
                    onClick={(e) => e.stopPropagation()}
                    onChange={(e) => {
                      const val = e.target.value;
                      setGrid((prev) => {
                        const g = prev.map((r) => r.map((c) => ({ ...c })));
                        g[i][j].label = val;
                        return g;
                      });
                    }}
                    className={`w-16 mt-0.5 text-[9px] text-center px-1 ${inp} text-cyan-700`}
                  />
                )}

                {cell.type !== "EMPTY" &&
                  tagDefs.map((tagDef) =>
                    tagDef.options && tagDef.options.length > 0 ? (
                      <select
                        key={tagDef.name}
                        value={cell.tags?.[tagDef.name] ?? ""}
                        onClick={(e) => e.stopPropagation()}
                        onChange={(e) => {
                          const val = e.target.value;
                          setGrid((prev) => {
                            const g = prev.map((r) => r.map((c) => ({ ...c, tags: { ...c.tags } })));
                            g[i][j].tags = { ...(g[i][j].tags ?? {}), [tagDef.name]: val };
                            return g;
                          });
                        }}
                        className={`w-16 mt-0.5 text-[9px] text-center px-0.5 ${inp} text-purple-700`}
                      >
                        <option value="">{tagDef.name}?</option>
                        {tagDef.options.map((opt) => (
                          <option key={opt} value={opt}>{opt}</option>
                        ))}
                      </select>
                    ) : (
                      <input
                        key={tagDef.name}
                        type="text"
                        placeholder={tagDef.name}
                        value={cell.tags?.[tagDef.name] ?? ""}
                        onClick={(e) => e.stopPropagation()}
                        onChange={(e) => {
                          const val = e.target.value;
                          setGrid((prev) => {
                            const g = prev.map((r) => r.map((c) => ({ ...c, tags: { ...c.tags } })));
                            g[i][j].tags = { ...(g[i][j].tags ?? {}), [tagDef.name]: val };
                            return g;
                          });
                        }}
                        className={`w-16 mt-0.5 text-[9px] text-center px-1 ${inp} text-purple-700`}
                      />
                    )
                  )}
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}

// ─── SUB-COMPONENTS ──────────────────────────────────────────────────────────

function PositionField({
  field,
  positionOrder,
  onChange,
}: {
  field: SchemaField;
  positionOrder: PositionOrder;
  onChange: (patch: Partial<SchemaField>) => void;
}) {
  const linkedFormat: PositionFormat =
    positionOrder === "horizontal" ? "flatIndexRowMajor" : "flatIndex";

  if (field.useGridOrder) {
    return (
      <button
        onClick={() => onChange({ useGridOrder: false })}
        title="Linked to the grid's Horizontal/Vertical selection — click to set manually"
        className="flex items-center gap-1 text-xs px-2 py-1 rounded border bg-cyan-50 border-cyan-300 text-cyan-700 capitalize"
      >
        🔗 {positionOrder}
      </button>
    );
  }

  return (
    <div className="flex items-center gap-1">
      <div className="flex items-center gap-1">
        <span className="text-slate-400 text-[10px]">pos</span>
        <select
          value={field.positionFormat ?? "colRow"}
          onChange={(e) => onChange({ positionFormat: e.target.value as PositionFormat })}
          className={`text-xs px-2 py-1 ${inp} text-cyan-700`}
        >
          {POSITION_FORMATS.map((f) => (
            <option key={f.value} value={f.value}>{f.label}</option>
          ))}
        </select>
      </div>
      <button
        onClick={() => onChange({ useGridOrder: true, positionFormat: linkedFormat })}
        title="Link to the grid's Horizontal/Vertical selection"
        className="text-slate-400 hover:text-cyan-600 text-xs px-1"
      >
        🔗
      </button>
    </div>
  );
}

const PRIZE_PART_KINDS: { value: PrizePart["kind"]; label: string }[] = [
  { value: "row", label: "Row" },
  { value: "col", label: "Col" },
  { value: "position", label: "Position (col,row / flat)" },
  { value: "flatPosition", label: "Flat Position (grid order)" },
  { value: "prizeValue", label: "Prize Value" },
  { value: "tag", label: "Tag" },
  { value: "static", label: "Static" },
];

function PrizePartRow({
  part,
  onChange,
  onRemove,
  onMove,
}: {
  part: PrizePart;
  onChange: (part: PrizePart) => void;
  onRemove: () => void;
  onMove: (dir: -1 | 1) => void;
}) {
  const handleKindChange = (kind: PrizePart["kind"]) => {
    switch (kind) {
      case "row": onChange({ kind: "row" }); break;
      case "col": onChange({ kind: "col" }); break;
      case "flatPosition": onChange({ kind: "flatPosition" }); break;
      case "position": onChange({ kind: "position", format: "colRow" }); break;
      case "prizeValue": onChange({ kind: "prizeValue", valueType: "number" }); break;
      case "tag": onChange({ kind: "tag", tagName: "", options: [] }); break;
      case "static": onChange({ kind: "static", value: "" }); break;
    }
  };

  return (
    <div className="flex items-center gap-1 flex-wrap bg-slate-50 border border-slate-200 rounded px-2 py-1">
      <select
        value={part.kind}
        onChange={(e) => handleKindChange(e.target.value as PrizePart["kind"])}
        className={`text-[10px] px-1.5 py-0.5 ${inp} text-indigo-700`}
      >
        {PRIZE_PART_KINDS.map((o) => (
          <option key={o.value} value={o.value}>{o.label}</option>
        ))}
      </select>

      {part.kind === "position" && (
        <select
          value={part.format}
          onChange={(e) => onChange({ ...part, format: e.target.value as PositionFormat })}
          className={`text-[10px] px-1.5 py-0.5 ${inp} text-indigo-700`}
        >
          {POSITION_FORMATS.map((f) => (
            <option key={f.value} value={f.value}>{f.label}</option>
          ))}
        </select>
      )}

      {part.kind === "prizeValue" && (
        <select
          value={part.valueType}
          onChange={(e) => onChange({ ...part, valueType: e.target.value as "number" | "text" })}
          className={`text-[10px] px-1.5 py-0.5 ${inp} text-emerald-700`}
        >
          <option value="number">number (cell value)</option>
          <option value="text">text label</option>
        </select>
      )}

      {part.kind === "tag" && (
        <>
          <input
            value={part.tagName}
            onChange={(e) => onChange({ ...part, tagName: e.target.value })}
            placeholder="tag name e.g. direction"
            className={`text-[10px] px-1.5 py-0.5 font-mono w-28 ${inp} text-cyan-700`}
          />
          <input
            value={(part.options ?? []).join(",")}
            onChange={(e) => onChange({ ...part, options: e.target.value.split(",") })}
            placeholder="options e.g. LEFT, RIGHT"
            className={`text-[10px] px-1.5 py-0.5 font-mono w-32 ${inp} text-cyan-700`}
          />
        </>
      )}

      {part.kind === "static" && (
        <input
          value={String(part.value)}
          onChange={(e) => {
            const raw = e.target.value;
            const val = raw !== "" && !isNaN(Number(raw)) ? Number(raw) : raw;
            onChange({ ...part, value: val });
          }}
          placeholder="value"
          className={`text-[10px] px-1.5 py-0.5 font-mono w-20 ${inp} text-purple-700`}
        />
      )}

      <div className="ml-auto flex items-center gap-1">
        <button onClick={() => onMove(-1)} className="text-slate-400 hover:text-slate-700 text-[10px] px-1">▲</button>
        <button onClick={() => onMove(1)} className="text-slate-400 hover:text-slate-700 text-[10px] px-1">▼</button>
        <button onClick={onRemove} className="text-red-500 hover:text-red-600 text-[10px] px-1 font-bold">✕</button>
      </div>
    </div>
  );
}

function Toggle({ label, value, onChange }: { label: string; value: boolean; onChange: (v: boolean) => void }) {
  return (
    <button
      onClick={() => onChange(!value)}
      className={`text-xs px-2 py-1 rounded border transition-colors ${
        value
          ? "bg-emerald-100 border-emerald-400 text-emerald-700"
          : "bg-white border-slate-300 text-slate-500 hover:border-slate-400"
      }`}
    >
      {label}
    </button>
  );
}

// ─── CONTROL PANEL ─────────────────────────────────────────────────────────────

type ControlPanelProps = {
  onCreate: (config: FeatureConfig) => void;
  fields: SchemaField[];
  setFields: React.Dispatch<React.SetStateAction<SchemaField[]>>;
};

function ControlPanel({ onCreate, fields, setFields }: ControlPanelProps) {
  const [mode, setMode] = useState<"new" | "saved">("new");
  const [profiles, setProfiles] = useState<FeatureProfile[]>([]);

  const [name, setName] = useState("");
  const [rows, setRows] = useState(4);
  const [cols, setCols] = useState(5);
  const [positionOrder, setPositionOrder] = useState<PositionOrder>("vertical");
  const [sequenceMode, setSequenceMode] = useState<SequenceMode>("full");
  const [reelStopActiveValue, setReelStopActiveValue] = useState(1);
  const [reelStopEmptyValue, setReelStopEmptyValue] = useState(0);
  const [selectedCoins, setSelectedCoins] = useState<CoinConfig[]>([]);

  useEffect(() => {
    setProfiles(loadFeatureProfiles());
  }, []);

  useEffect(() => {
    const linkedFormat: PositionFormat =
      positionOrder === "horizontal" ? "flatIndexRowMajor" : "flatIndex";
    setFields((prev) =>
      prev.some((f) => f.useGridOrder)
        ? prev.map((f) => (f.useGridOrder ? { ...f, positionFormat: linkedFormat } : f))
        : prev
    );
  }, [positionOrder, setFields]);

  const toggleCoin = (coin: CoinConfig) => {
    setSelectedCoins((prev) => {
      const exists = prev.find((c) => c.name === coin.name);
      return exists ? prev.filter((c) => c.name !== coin.name) : [...prev, coin];
    });
  };

  const normalizeReelStopsFields = (flds: SchemaField[], order: PositionOrder): SchemaField[] =>
    flds.map((f) =>
      f.type === "reelStops"
        ? { ...f, useGridOrder: true, positionFormat: order === "horizontal" ? "flatIndexRowMajor" : "flatIndex" }
        : f
    );

  const applyProfile = (p: FeatureProfile) => {
    setName(p.name);
    setRows(p.rows);
    setCols(p.cols);
    setPositionOrder(p.positionOrder);
    setSequenceMode(p.sequenceMode ?? "full");
    setReelStopActiveValue(p.reelStopActiveValue ?? 1);
    setReelStopEmptyValue(p.reelStopEmptyValue ?? 0);
    setSelectedCoins(p.coins);
    setFields(normalizeReelStopsFields(p.fields && p.fields.length > 0 ? p.fields : [], p.positionOrder));
    setMode("new");
  };

  const handleDeleteProfile = (n: string, e: React.MouseEvent) => {
    e.stopPropagation();
    setProfiles(deleteFeatureProfile(n));
  };

  const startNewFeature = () => {
    setName("");
    setRows(4);
    setCols(5);
    setPositionOrder("vertical");
    setSequenceMode("full");
    setReelStopActiveValue(1);
    setReelStopEmptyValue(0);
    setSelectedCoins([]);
    setFields([]);
    setMode("new");
  };

  const handleCreate = () => {
    if (selectedCoins.length === 0 || !name.trim()) return;

    const normalizedFields = normalizeReelStopsFields(fields, positionOrder);
    if (normalizedFields !== fields) setFields(normalizedFields);

    const profile: FeatureProfile = {
      name: name.trim(),
      rows, cols, positionOrder, sequenceMode,
      reelStopActiveValue, reelStopEmptyValue,
      coins: selectedCoins,
      fields: normalizedFields,
      savedAt: Date.now(),
    };
    setProfiles(saveFeatureProfile(profile));

    onCreate({
      name: profile.name,
      rows, cols, positionOrder, sequenceMode,
      reelStopActiveValue, reelStopEmptyValue,
      coins: [{ name: "EMPTY", color: "gray" }, ...selectedCoins],
    });
  };

  const previewSample = (order: PositionOrder) => {
    const sampleRows = 2, sampleCols = 3;
    const cells: string[] = [];
    for (let i = 0; i < sampleRows; i++)
      for (let j = 0; j < sampleCols; j++)
        cells.push(formatIndex(gridIndex(i, j, sampleRows, sampleCols, order), sampleRows * sampleCols));
    return order === "horizontal" ? `${cells[0]},${cells[1]},${cells[2]}…` : `${cells[0]},${cells[3]}…`;
  };

  const orderToFormat = (order: PositionOrder): PositionFormat =>
    order === "horizontal" ? "flatIndexRowMajor" : "flatIndex";

  const handleTypeChange = (index: number, type: SchemaFieldType) => {
    if (type === "reelStops") {
      updateField(index, { type, useGridOrder: true, positionFormat: orderToFormat(positionOrder) });
    } else if (type === "coinPrize") {
      updateField(index, { type, prizeTemplate: fields[index]?.prizeTemplate ?? [] });
    } else {
      updateField(index, { type });
    }
  };

  const addPrizePart = (fieldIndex: number) => {
    setFields((prev) => prev.map((f, i) =>
      i === fieldIndex ? { ...f, prizeTemplate: [...(f.prizeTemplate ?? []), { kind: "row" } as PrizePart] } : f
    ));
  };
  const setPrizePart = (fieldIndex: number, partIndex: number, part: PrizePart) => {
    setFields((prev) => prev.map((f, i) => {
      if (i !== fieldIndex) return f;
      const template = [...(f.prizeTemplate ?? [])];
      template[partIndex] = part;
      return { ...f, prizeTemplate: template };
    }));
  };
  const removePrizePart = (fieldIndex: number, partIndex: number) => {
    setFields((prev) => prev.map((f, i) =>
      i === fieldIndex ? { ...f, prizeTemplate: (f.prizeTemplate ?? []).filter((_, pi) => pi !== partIndex) } : f
    ));
  };
  const movePrizePart = (fieldIndex: number, partIndex: number, dir: -1 | 1) => {
    setFields((prev) => prev.map((f, i) => {
      if (i !== fieldIndex) return f;
      const template = [...(f.prizeTemplate ?? [])];
      const swap = partIndex + dir;
      if (swap < 0 || swap >= template.length) return f;
      [template[partIndex], template[swap]] = [template[swap], template[partIndex]];
      return { ...f, prizeTemplate: template };
    }));
  };
  const prizePartLabel = (part: PrizePart): string => {
    switch (part.kind) {
      case "row": return "row";
      case "col": return "col";
      case "flatPosition": return "pos";
      case "position":
        return part.format === "colRow" ? "col,row"
          : part.format === "rowCol" ? "row,col"
          : "pos";
      case "prizeValue": return part.valueType === "text" ? "prize" : "prize#";
      case "tag": return part.tagName || "tag";
      case "static": return String(part.value);
      default: return "?";
    }
  };

  const updateField = (index: number, patch: Partial<SchemaField>) =>
    setFields((prev) => prev.map((f, i) => (i === index ? { ...f, ...patch } : f)));
  const removeField = (index: number) =>
    setFields((prev) => prev.filter((_, i) => i !== index));
  const addField = () =>
    setFields((prev) => [...prev, {
      key: `parameter${prev.length + 1}`,
      type: "coin",
      coinType: selectedCoins[0]?.name ?? "",
      positionFormat: "colRow",
      includeValue: false,
    }]);
  const moveField = (index: number, dir: -1 | 1) =>
    setFields((prev) => {
      const arr = [...prev];
      const swap = index + dir;
      if (swap < 0 || swap >= arr.length) return arr;
      [arr[index], arr[swap]] = [arr[swap], arr[index]];
      return arr;
    });

  const btn = (active: boolean) =>
    `px-3 py-1.5 rounded-lg text-sm font-medium border transition-colors ${
      active
        ? "bg-indigo-600 border-indigo-500 text-white"
        : "bg-white border-slate-300 text-slate-600 hover:border-slate-400"
    }`;

  return (
    <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
      <div className="flex items-center gap-3">
        <div className="text-slate-700 font-bold text-sm tracking-widest uppercase">Configure Game</div>
        <div className="ml-auto flex gap-1 text-xs">
          <button onClick={startNewFeature} className={btn(mode === "new")}>New Feature</button>
          <button onClick={() => setMode("saved")} className={btn(mode === "saved")}>
            Saved ({profiles.length})
          </button>
        </div>
      </div>

      {mode === "saved" ? (
        <div className="space-y-2">
          {profiles.length === 0 ? (
            <div className="text-slate-400 text-xs text-center py-4">No saved features yet.</div>
          ) : (
            profiles.map((p) => (
              <button
                key={p.name}
                onClick={() => applyProfile(p)}
                className="w-full flex items-center gap-3 bg-slate-50 hover:bg-slate-100 border border-slate-200 hover:border-slate-400 rounded-lg px-3 py-2 text-left transition-colors"
              >
                <span className="text-slate-800 text-sm font-semibold flex-1 truncate">{p.name}</span>
                <span className="text-slate-500 text-xs">
                  {p.rows}×{p.cols} · {p.positionOrder} · {p.sequenceMode === "cascade" ? "active-only" : "full"} · {p.coins.map((c) => c.name).join(", ")} · {p.fields?.length ?? 0} params
                </span>
                <span
                  onClick={(e) => handleDeleteProfile(p.name, e)}
                  className="text-red-500 hover:text-red-600 text-xs font-bold px-1"
                  title="Delete"
                >
                  ✕
                </span>
              </button>
            ))
          )}
        </div>
      ) : (
        <>
          <div className="flex gap-4 items-center">
            <label className="text-slate-500 text-xs w-24">Feature name</label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Golden Coin Hold & Win"
              className={`flex-1 px-2 py-1 text-sm ${inp}`}
            />
          </div>

          <div className="flex gap-4 items-center">
            <label className="text-slate-500 text-xs">Rows</label>
            <input type="number" value={rows} min={1} max={10}
              onChange={(e) => setRows(Number(e.target.value))}
              className={`w-16 px-2 py-1 text-sm ${inp}`} />
            <label className="text-slate-500 text-xs">Cols</label>
            <input type="number" value={cols} min={1} max={10}
              onChange={(e) => setCols(Number(e.target.value))}
              className={`w-16 px-2 py-1 text-sm ${inp}`} />
          </div>

          <div>
            <div className="text-slate-500 text-xs mb-2">Index order (0-indexed)</div>
            <div className="flex gap-2">
              {(["horizontal", "vertical"] as PositionOrder[]).map((order) => (
                <button key={order} onClick={() => setPositionOrder(order)} className={btn(positionOrder === order) + " capitalize"}>
                  {order}
                  <span className="opacity-60 font-mono text-xs ml-2">{previewSample(order)}</span>
                </button>
              ))}
            </div>
          </div>

          <div>
            <div className="text-slate-500 text-xs mb-2">Reel stop sequencing</div>
            <div className="flex gap-2">
              <button onClick={() => setSequenceMode("full")} className={btn(sequenceMode === "full") + " text-left"}>
                Full Grid
                <div className="opacity-60 text-[10px] font-normal mt-0.5">Every spin lists all positions</div>
              </button>
              <button onClick={() => setSequenceMode("cascade")} className={btn(sequenceMode === "cascade") + " text-left"}>
                Active Only
                <div className="opacity-60 text-[10px] font-normal mt-0.5">Landed positions drop out of later spins</div>
              </button>
            </div>
          </div>

          <div>
            <div className="text-slate-500 text-xs mb-2">Reel stop values</div>
            <div className="flex items-center gap-4">
              <div className="flex items-center gap-2">
                <span className="text-slate-400 text-[10px]">landed</span>
                <input type="number" value={reelStopActiveValue}
                  onChange={(e) => setReelStopActiveValue(Number(e.target.value))}
                  className={`w-16 px-2 py-1 text-sm ${inp}`} />
              </div>
              <div className="flex items-center gap-2">
                <span className="text-slate-400 text-[10px]">empty</span>
                <input type="number" value={reelStopEmptyValue}
                  onChange={(e) => setReelStopEmptyValue(Number(e.target.value))}
                  className={`w-16 px-2 py-1 text-sm ${inp}`} />
              </div>
              <span className="text-slate-400 text-[10px]">used per-position in Reel Stop Positions output</span>
            </div>
          </div>

          <div>
            <div className="text-slate-500 text-xs mb-2">Symbols</div>
            <div className="flex gap-2 flex-wrap">
              {ALL_COINS.map((c) => {
                const selected = !!selectedCoins.find((sc) => sc.name === c.name);
                return (
                  <button key={c.name} onClick={() => toggleCoin(c)} className={btn(selected)}>
                    {COIN_EMOJI[c.name] ?? "•"} {c.name}
                  </button>
                );
              })}
            </div>
          </div>

          {/* PARAMETERS */}
          <div>
            <div className="flex items-center mb-2">
              <div className="text-slate-500 text-xs">Parameters</div>
              <span className="text-slate-400 text-[10px] ml-2">— what each spin will output</span>
            </div>

            <div className="space-y-2">
              {fields.map((field, index) => (
                <div key={index} className="bg-slate-50 border border-slate-200 rounded-lg p-3 space-y-2">
                  <div className="flex gap-2 items-center">
                    <input
                      value={field.key}
                      onChange={(e) => updateField(index, { key: e.target.value })}
                      placeholder="parameterName"
                      className={`flex-1 text-sm px-2 py-1 font-mono ${inp}`}
                    />
                    <select
                      value={field.type}
                      onChange={(e) => handleTypeChange(index, e.target.value as SchemaFieldType)}
                      className={`text-xs px-2 py-1 ${inp} text-indigo-700`}
                    >
                      {FIELD_TYPES.map((t) => (
                        <option key={t} value={t}>{FIELD_TYPE_LABELS[t]}</option>
                      ))}
                    </select>
                    <button onClick={() => moveField(index, -1)} className="text-slate-400 hover:text-slate-700 text-xs px-1">▲</button>
                    <button onClick={() => moveField(index, 1)} className="text-slate-400 hover:text-slate-700 text-xs px-1">▼</button>
                    <button onClick={() => removeField(index)} className="text-red-500 hover:text-red-600 text-xs px-1 font-bold">✕</button>
                  </div>

                  <div className="flex flex-wrap gap-2 items-center">
                    {field.type === "coin" && (
                      <>
                        <div className="flex items-center gap-1">
                          <span className="text-slate-400 text-[10px]">symbol</span>
                          <select value={field.coinType ?? ""}
                            onChange={(e) => updateField(index, { coinType: e.target.value })}
                            className={`text-xs px-2 py-1 ${inp} text-amber-700`}>
                            <option value="">any</option>
                            {selectedCoins.map((c) => <option key={c.name} value={c.name}>{c.name}</option>)}
                          </select>
                        </div>
                        <PositionField field={field} positionOrder={positionOrder} onChange={(patch) => updateField(index, patch)} />
                        <Toggle label="+ value" value={!!field.includeValue} onChange={(v) => updateField(index, { includeValue: v })} />
                        <Toggle label="+ label" value={!!field.includeLabel} onChange={(v) => updateField(index, { includeLabel: v })} />
                        {field.includeLabel && (
                          <input value={field.labelText ?? ""}
                            onChange={(e) => updateField(index, { labelText: e.target.value })}
                            placeholder="label text e.g. COIN"
                            className={`text-xs px-2 py-1 font-mono w-28 ${inp} text-cyan-700`} />
                        )}
                        {field.includeLabel && field.includeValue && (
                          <button
                            onClick={() => updateField(index, { labelOrder: field.labelOrder === "valueFirst" ? "labelFirst" : "valueFirst" })}
                            className="text-[10px] px-2 py-1 rounded border bg-white border-slate-300 text-slate-600 hover:border-cyan-400 font-mono whitespace-nowrap">
                            {field.labelOrder === "valueFirst" ? "value_label" : "label_value"}
                          </button>
                        )}
                      </>
                    )}

                    {field.type === "dynamicKey" && (
                      <>
                        <div className="flex items-center gap-1">
                          <span className="text-slate-400 text-[10px]">key prefix</span>
                          <input value={field.keyPrefix ?? ""}
                            onChange={(e) => updateField(index, { keyPrefix: e.target.value })}
                            placeholder="e.g. reelstripCOR"
                            className={`text-xs px-2 py-1 font-mono w-32 ${inp}`} />
                        </div>
                        <div className="flex items-center gap-1">
                          <span className="text-slate-400 text-[10px]">symbol</span>
                          <select value={field.coinType ?? ""}
                            onChange={(e) => updateField(index, { coinType: e.target.value })}
                            className={`text-xs px-2 py-1 ${inp} text-amber-700`}>
                            <option value="">any</option>
                            {selectedCoins.map((c) => <option key={c.name} value={c.name}>{c.name}</option>)}
                          </select>
                        </div>
                        <PositionField field={field} positionOrder={positionOrder} onChange={(patch) => updateField(index, patch)} />
                        <Toggle label="+ type" value={field.includeType !== false} onChange={(v) => updateField(index, { includeType: v })} />
                        <Toggle label="+ value" value={!!field.includeValue} onChange={(v) => updateField(index, { includeValue: v })} />
                        <Toggle label="+ label" value={!!field.includeLabel} onChange={(v) => updateField(index, { includeLabel: v })} />
                        {field.includeLabel && (
                          <input value={field.labelText ?? ""}
                            onChange={(e) => updateField(index, { labelText: e.target.value })}
                            placeholder="label text"
                            className={`text-xs px-2 py-1 font-mono w-28 ${inp} text-cyan-700`} />
                        )}
                      </>
                    )}

                    {field.type === "reelStops" && (
                      <span className="flex items-center gap-1 text-xs px-2 py-1 rounded border bg-cyan-50 border-cyan-300 text-cyan-700 capitalize">
                        🔗 {positionOrder} <span className="text-cyan-500">(grid index order)</span>
                      </span>
                    )}

                    {field.type === "multiplier" && (
                      <>
                        <PositionField field={field} positionOrder={positionOrder} onChange={(patch) => updateField(index, patch)} />
                        <Toggle label="+ multiplier val" value={!!field.includeMultiplier} onChange={(v) => updateField(index, { includeMultiplier: v })} />
                      </>
                    )}

                    {field.type === "static" && (
                      <div className="flex items-center gap-1 flex-1">
                        <span className="text-slate-400 text-[10px]">value</span>
                        <input value={String(field.staticValue ?? "")}
                          onChange={(e) => {
                            const raw = e.target.value;
                            const val = raw === "true" ? true : raw === "false" ? false : isNaN(Number(raw)) ? raw : raw === "" ? "" : Number(raw);
                            updateField(index, { staticValue: val });
                          }}
                          className={`flex-1 text-xs px-2 py-1 font-mono ${inp} text-emerald-700`}
                          placeholder="true / false / 42 / text" />
                      </div>
                    )}

                    {field.type === "custom" && (
                      <div className="flex items-center gap-1 flex-1">
                        <span className="text-slate-400 text-[10px]">expr</span>
                        <input value={field.customExpr ?? ""}
                          onChange={(e) => updateField(index, { customExpr: e.target.value })}
                          className={`flex-1 text-xs px-2 py-1 font-mono ${inp} text-purple-700`}
                          placeholder="grid.flat().filter(c=>c.type!=='EMPTY').length" />
                      </div>
                    )}
                  </div>

                  {field.type === "coinPrize" && (
                    <div className="space-y-1.5 pt-1">
                      <div className="flex items-center gap-1">
                        <span className="text-slate-400 text-[10px]">symbol</span>
                        <select value={field.coinType ?? ""}
                          onChange={(e) => updateField(index, { coinType: e.target.value })}
                          className={`text-xs px-2 py-1 ${inp} text-amber-700`}>
                          <option value="">any</option>
                          {selectedCoins.map((c) => <option key={c.name} value={c.name}>{c.name}</option>)}
                        </select>
                      </div>
                      {(field.prizeTemplate ?? []).map((part, pIndex) => (
                        <PrizePartRow key={pIndex} part={part}
                          onChange={(p) => setPrizePart(index, pIndex, p)}
                          onRemove={() => removePrizePart(index, pIndex)}
                          onMove={(dir) => movePrizePart(index, pIndex, dir)} />
                      ))}
                      <button onClick={() => addPrizePart(index)}
                        className="w-full border border-dashed border-slate-300 text-slate-500 hover:text-slate-700 hover:border-slate-400 text-[10px] py-1 rounded transition-colors">
                        + Add Part
                      </button>
                      <div className="text-slate-400 text-[10px] font-mono">
                        preview: [{(field.prizeTemplate ?? []).map(prizePartLabel).join(", ")}]
                      </div>
                    </div>
                  )}
                </div>
              ))}

              <button onClick={addField}
                className="w-full border border-dashed border-slate-300 text-slate-500 hover:text-slate-700 hover:border-slate-400 text-xs py-2 rounded-lg transition-colors">
                + Add Parameter
              </button>
            </div>
          </div>

          <button onClick={handleCreate}
            disabled={selectedCoins.length === 0 || !name.trim()}
            className="bg-indigo-600 hover:bg-indigo-500 disabled:opacity-40 disabled:cursor-not-allowed text-white px-5 py-2 rounded-lg text-sm font-semibold transition-colors">
            Save &amp; Create Grid
          </button>
        </>
      )}
    </div>
  );
}

// ─── OUTPUT PANEL ──────────────────────────────────────────────────────────────

function OutputPanel({ outputs, currentPreview }: { outputs: string[]; currentPreview: string }) {
  const [copied, setCopied] = useState(false);
  const handleCopyAll = async () => {
    if (outputs.length === 0) return;
    try {
      await navigator.clipboard.writeText(outputs.join("\n\n"));
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      /* ignore */
    }
  };

  return (
    <div className="flex flex-col h-full bg-white border border-slate-200 rounded-xl overflow-hidden">
      <div className="flex items-center justify-between border-b border-slate-200 px-3 py-2">
        <span className="text-xs font-bold uppercase tracking-widest text-slate-600">Result</span>
        <button onClick={handleCopyAll} disabled={outputs.length === 0}
          className="text-[11px] bg-slate-100 hover:bg-slate-200 disabled:opacity-40 disabled:cursor-not-allowed text-slate-600 px-2.5 py-1 rounded-md font-medium transition-colors">
          {copied ? "Copied ✓" : "Copy All"}
        </button>
      </div>

      <div className="border-b border-slate-200 px-3 py-2 bg-slate-50">
        <div className="text-[9px] text-slate-400 uppercase tracking-widest mb-1">Live preview</div>
        <pre className="text-[11px] text-emerald-700 font-mono overflow-x-auto whitespace-pre-wrap">
          {currentPreview || "—"}
        </pre>
      </div>

      <div className="flex-1 overflow-y-auto p-3">
        {outputs.length === 0 ? (
          <div className="text-slate-400 text-xs text-center mt-8">No spins yet</div>
        ) : (
          outputs.map((o, i) => (
            <pre key={i}
              className="text-[11px] text-emerald-800 font-mono whitespace-pre-wrap mb-6 pb-6 border-b border-slate-100 last:border-b-0 last:mb-0 last:pb-0">
              {o}
            </pre>
          ))
        )}
      </div>
    </div>
  );
}

// ─── TOP-LEVEL BUILDER ───────────────────────────────────────────────────────

export default function GameOutputBuilder() {
  const [config, setConfig] = useState<FeatureConfig | null>(null);
  const [grid, setGrid] = useState<Cell[][]>([]);
  const [outputs, setOutputs] = useState<string[]>([]);
  const [fields, setFields] = useState<SchemaField[]>([]);
  const [lockedPositions, setLockedPositions] = useState<Set<string>>(new Set());
  const [coinValues, setCoinValues] = useState("");

  const presetValues = coinValues
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);

  const livePreview =
    config && grid.length > 0
      ? generateFromSchema(grid, fields, {
          sequenceMode: config.sequenceMode,
          lockedPositions,
          activeValue: config.reelStopActiveValue,
          emptyValue: config.reelStopEmptyValue,
          positionOrder: config.positionOrder,
        }).text
      : "";

  const createGrid = (cfg: FeatureConfig) => {
    const emptyGrid = Array.from({ length: cfg.rows }, () =>
      Array.from({ length: cfg.cols }, () => ({ type: "EMPTY" }))
    );
    setConfig(cfg);
    setGrid(emptyGrid);
    setOutputs([]);
    setLockedPositions(new Set());
  };

  const handleReset = () => {
    setOutputs([]);
    setLockedPositions(new Set());
    if (config) {
      setGrid(
        Array.from({ length: config.rows }, () =>
          Array.from({ length: config.cols }, () => ({ type: "EMPTY" }))
        )
      );
    }
  };

  const handleSpin = () => {
    const newGrid = runSpin({ grid });
    setGrid(newGrid);
    if (config) {
      const { text } = generateFromSchema(newGrid, fields, {
        sequenceMode: config.sequenceMode,
        lockedPositions,
        activeValue: config.reelStopActiveValue,
        emptyValue: config.reelStopEmptyValue,
        positionOrder: config.positionOrder,
      });
      setOutputs((prev) => [...prev, text]);
      if (config.sequenceMode === "cascade") {
        setLockedPositions((prev) => lockedPositionsAfterSpin(newGrid, prev));
      }
    }
  };

  return (
    <div className="space-y-4">
      <ControlPanel onCreate={createGrid} fields={fields} setFields={setFields} />

      {config && grid.length > 0 && (
        <div className="flex flex-col lg:flex-row gap-5 items-start">
          <div className="flex-shrink-0">
            <div className="text-[10px] font-bold uppercase tracking-widest text-slate-400 mb-2">Grid</div>
            <div className="bg-white border border-slate-200 rounded-xl p-4">
              <div className="mb-3 flex items-center gap-2">
                <label className="text-[10px] font-semibold uppercase tracking-widest text-slate-400 whitespace-nowrap">
                  Coin values
                </label>
                <input
                  type="text"
                  value={coinValues}
                  onChange={(e) => setCoinValues(e.target.value)}
                  placeholder="Optional preset list, e.g. 10, 25, 50, 100, MINI, GRAND"
                  className={`flex-1 px-2 py-1 text-xs ${inp}`}
                />
              </div>
              <GenericGrid grid={grid} setGrid={setGrid} coins={config.coins} positionOrder={config.positionOrder} fields={fields} presetValues={presetValues} />
              <div className="mt-4 flex gap-3 items-center">
                <button onClick={handleSpin}
                  className="bg-indigo-600 hover:bg-indigo-500 text-white px-4 py-2 rounded-lg text-sm font-semibold transition-colors">
                  Spin
                </button>
                <button onClick={handleReset}
                  className="bg-slate-100 hover:bg-slate-200 text-slate-600 px-3 py-2 rounded-lg text-sm transition-colors">
                  Reset
                </button>
                <span className="text-slate-400 text-xs ml-auto">
                  {config.rows}×{config.cols} · {config.coins.filter((c) => c.name !== "EMPTY").map((c) => c.name).join(", ")}
                  {config.sequenceMode === "cascade" && (
                    <> · {config.rows * config.cols - lockedPositions.size} active</>
                  )}
                </span>
              </div>
            </div>
          </div>

          <div className="flex-1 min-w-[280px] w-full" style={{ height: "600px" }}>
            <div className="text-[10px] font-bold uppercase tracking-widest text-slate-400 mb-2">Output</div>
            <div className="h-full">
              <OutputPanel outputs={outputs} currentPreview={livePreview} />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
