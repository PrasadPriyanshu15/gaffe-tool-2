/* eslint-disable @typescript-eslint/no-explicit-any */

// Game Output Builder logic — grid-driven, schema-based output generation.
// Used by the H&S and Free Games sub-tools. Theme-agnostic (no UI here).

// ─── TYPES ───────────────────────────────────────────────────────────────────

export type Cell = {
  type: string;
  value?: number | string;
  multiplier?: number | string;
  label?: string;
  tags?: Record<string, string>;
};

export type CoinConfig = {
  name: string;
  color: string;
  hasValue?: boolean;
  hasMultiplier?: boolean;
};

export type PositionOrder = "horizontal" | "vertical";

export type FeatureConfig = {
  name: string;
  rows: number;
  cols: number;
  coins: CoinConfig[];
  positionOrder: PositionOrder;
  sequenceMode: SequenceMode;
  reelStopActiveValue: number;
  reelStopEmptyValue: number;
};

export type FeatureProfile = {
  name: string;
  rows: number;
  cols: number;
  coins: CoinConfig[];
  positionOrder: PositionOrder;
  sequenceMode: SequenceMode;
  reelStopActiveValue: number;
  reelStopEmptyValue: number;
  fields: SchemaField[];
  savedAt: number;
};

// ─── FEATURE PROFILE MEMORY (localStorage) ────────────────────────────────────

const PROFILES_KEY = "gaffe-tool:feature-profiles";

export function loadFeatureProfiles(): FeatureProfile[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(PROFILES_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveFeatureProfile(profile: FeatureProfile): FeatureProfile[] {
  const existing = loadFeatureProfiles().filter((p) => p.name !== profile.name);
  const updated = [profile, ...existing].sort((a, b) => b.savedAt - a.savedAt);
  if (typeof window !== "undefined") {
    window.localStorage.setItem(PROFILES_KEY, JSON.stringify(updated));
  }
  return updated;
}

export function deleteFeatureProfile(name: string): FeatureProfile[] {
  const updated = loadFeatureProfiles().filter((p) => p.name !== name);
  if (typeof window !== "undefined") {
    window.localStorage.setItem(PROFILES_KEY, JSON.stringify(updated));
  }
  return updated;
}

// ─── GRID INDEX LABELING ──────────────────────────────────────────────────────

export function gridIndex(
  row: number,
  col: number,
  rows: number,
  cols: number,
  order: PositionOrder
): number {
  return order === "horizontal" ? row * cols + col : col * rows + row;
}

export function formatIndex(index: number, totalCells: number): string {
  const width = Math.max(2, String(Math.max(totalCells - 1, 0)).length);
  return String(index).padStart(width, "0");
}

// ─── POSITION FORMAT ───────────────────────────────────────────────────────────

export type PositionFormat =
  | "colRow"
  | "rowCol"
  | "flatIndex"
  | "flatIndexRowMajor";

export type SchemaFieldType =
  | "reelStops"
  | "coin"
  | "multiplier"
  | "coinPrize"
  | "dynamicKey"
  | "static"
  | "custom";

export type PrizePart =
  | { kind: "row" }
  | { kind: "col" }
  | { kind: "flatPosition" }
  | { kind: "position"; format: PositionFormat }
  | { kind: "prizeValue"; valueType: "number" | "text" }
  | { kind: "tag"; tagName: string; options?: string[] }
  | { kind: "static"; value: string | number };

export type SchemaField = {
  key: string;
  type: SchemaFieldType;
  coinType?: string;
  keyPrefix?: string;
  includeType?: boolean;
  positionFormat?: PositionFormat;
  includeValue?: boolean;
  includeMultiplier?: boolean;
  includeLabel?: boolean;
  labelText?: string;
  labelOrder?: "labelFirst" | "valueFirst";
  staticValue?: any;
  customExpr?: string;
  useGridOrder?: boolean;
  prizeTemplate?: PrizePart[];
};

export type OutputEntry = {
  spin: number;
  fields: Record<string, any>;
  raw: string;
};

export type SequenceMode = "full" | "cascade";

// ─── POSITION HELPERS ──────────────────────────────────────────────────────────

export function cellKey(row: number, col: number): string {
  return `${row},${col}`;
}

export function lockedPositionsAfterSpin(
  grid: Cell[][],
  prevLocked: Set<string>
): Set<string> {
  const next = new Set(prevLocked);
  for (let i = 0; i < grid.length; i++)
    for (let j = 0; j < (grid[i]?.length ?? 0); j++)
      if (grid[i][j].type !== "EMPTY") next.add(cellKey(i, j));
  return next;
}

export type ExtractContext = {
  sequenceMode?: SequenceMode;
  lockedPositions?: Set<string>;
  activeValue?: number;
  emptyValue?: number;
  positionOrder?: PositionOrder;
};

export function collectTagDefs(
  fields: SchemaField[]
): { name: string; options?: string[] }[] {
  const byName = new Map<string, string[] | undefined>();
  for (const f of fields) {
    if (f.type !== "coinPrize") continue;
    for (const part of f.prizeTemplate ?? []) {
      if (part.kind === "tag" && part.tagName.trim()) {
        const existing = byName.get(part.tagName) ?? [];
        const cleaned = (part.options ?? []).map((o) => o.trim()).filter(Boolean);
        byName.set(part.tagName, [...new Set([...existing, ...cleaned])]);
      }
    }
  }
  return [...byName.entries()].map(([name, options]) => ({ name, options }));
}

export function formatPosition(
  col: number,
  row: number,
  rows: number,
  cols: number,
  format: PositionFormat
): number | number[] {
  switch (format) {
    case "colRow":            return [col, row];
    case "rowCol":            return [row, col];
    case "flatIndex":         return col * rows + row;
    case "flatIndexRowMajor": return row * cols + col;
    default:                  return [col, row];
  }
}

// ─── FIELD EXTRACTION ──────────────────────────────────────────────────────────

export function extractField(
  grid: Cell[][],
  field: SchemaField,
  context: ExtractContext = {}
): any {
  const rows = grid.length;
  const cols = grid[0]?.length ?? 0;
  const posFormat = field.positionFormat ?? "colRow";

  // In cascade mode, coins held from earlier spins were already reported in the
  // spin they landed on — skip them so each spin only emits its newly-landed coins
  // (consistent with how reelStops omits locked positions).
  const cascade = context.sequenceMode === "cascade";
  const locked = context.lockedPositions ?? new Set<string>();
  const isHeld = (i: number, j: number) => cascade && locked.has(cellKey(i, j));

  switch (field.type) {
    case "reelStops": {
      const horizontal = posFormat === "flatIndexRowMajor";
      const cellsInOrder: [number, number][] = [];
      if (horizontal) {
        for (let i = 0; i < rows; i++)
          for (let j = 0; j < cols; j++) cellsInOrder.push([i, j]);
      } else {
        for (let j = 0; j < cols; j++)
          for (let i = 0; i < rows; i++) cellsInOrder.push([i, j]);
      }

      const activeValue = context.activeValue ?? 1;
      const emptyValue = context.emptyValue ?? 0;

      if (context.sequenceMode === "cascade") {
        const locked = context.lockedPositions ?? new Set<string>();
        const stops: number[] = [];
        for (const [i, j] of cellsInOrder) {
          if (locked.has(cellKey(i, j))) continue;
          stops.push(grid[i][j].type !== "EMPTY" ? activeValue : emptyValue);
        }
        return stops;
      }

      return cellsInOrder.map(([i, j]) =>
        grid[i][j].type !== "EMPTY" ? activeValue : emptyValue
      );
    }

    case "coin": {
      const arr: any[] = [];
      for (let j = 0; j < cols; j++) {
        for (let i = 0; i < rows; i++) {
          const cell = grid[i][j];
          if (!field.coinType || cell.type === field.coinType) {
            if (cell.type === "EMPTY") continue;
            if (isHeld(i, j)) continue;
            const pos = formatPosition(j, i, rows, cols, posFormat);
            const entry: any[] = Array.isArray(pos) ? [...pos] : [pos];

            const hasValue = !!field.includeValue && cell.value !== undefined;
            const hasLabel = !!field.includeLabel && !!field.labelText;

            if (hasValue && hasLabel) {
              const combined =
                field.labelOrder === "valueFirst"
                  ? `${cell.value}_${field.labelText}`
                  : `${field.labelText}_${cell.value}`;
              entry.push(combined);
            } else if (hasValue) {
              entry.push(cell.value);
            } else if (hasLabel) {
              entry.push(field.labelText);
            }

            arr.push(entry.length === 1 ? entry[0] : entry);
          }
        }
      }
      return arr;
    }

    case "dynamicKey": {
      const map: Record<string, any[]> = {};
      const prefix = field.keyPrefix?.trim() || field.key;

      for (let j = 0; j < cols; j++) {
        for (let i = 0; i < rows; i++) {
          const cell = grid[i][j];
          if (cell.type === "EMPTY") continue;
          if (isHeld(i, j)) continue;
          if (field.coinType && cell.type !== field.coinType) continue;

          const pos = formatPosition(j, i, rows, cols, posFormat);
          const posStr = Array.isArray(pos) ? pos.join("_") : String(pos);
          const key = `${prefix}_${posStr}`;

          const entry: any[] = [];
          if (field.includeType !== false) entry.push(cell.type);
          if (field.includeValue && cell.value !== undefined) entry.push(cell.value);
          if (field.includeLabel && field.labelText) entry.push(field.labelText);

          map[key] = entry;
        }
      }
      return map;
    }

    case "multiplier": {
      const arr: any[] = [];
      for (let j = 0; j < cols; j++) {
        for (let i = 0; i < rows; i++) {
          const cell = grid[i][j];
          if (isHeld(i, j)) continue;
          if (cell.multiplier !== undefined && cell.multiplier !== "") {
            const pos = formatPosition(j, i, rows, cols, posFormat);
            const entry: any[] = Array.isArray(pos) ? [...pos] : [pos];
            if (field.includeMultiplier) entry.push(cell.multiplier);
            arr.push(entry.length === 1 ? entry[0] : entry);
          }
        }
      }
      return arr;
    }

    case "coinPrize": {
      const template = field.prizeTemplate ?? [];
      const horizontal = context.positionOrder === "horizontal";
      const arr: any[] = [];

      const walk: [number, number][] = [];
      if (horizontal) {
        for (let i = 0; i < rows; i++) for (let j = 0; j < cols; j++) walk.push([i, j]);
      } else {
        for (let j = 0; j < cols; j++) for (let i = 0; i < rows; i++) walk.push([i, j]);
      }

      for (const [i, j] of walk) {
        const cell = grid[i][j];
        if (cell.type === "EMPTY") continue;
        if (isHeld(i, j)) continue;
        if (field.coinType && cell.type !== field.coinType) continue;

        const entry = template.flatMap((part): any[] => {
          switch (part.kind) {
            case "row": return [i];
            case "col": return [j];
            case "flatPosition": return [horizontal ? i * cols + j : j * rows + i];
            case "position": {
              const pos = formatPosition(j, i, rows, cols, part.format);
              return Array.isArray(pos) ? pos : [pos];
            }
            case "prizeValue":
              return [part.valueType === "text" ? cell.label ?? "" : cell.value ?? 0];
            case "tag": return [cell.tags?.[part.tagName] ?? ""];
            case "static": return [part.value];
            default: return [];
          }
        });

        // Skip coins whose entry has nothing meaningful (e.g. only an unselected tag),
        // so unset parts don't emit empty results like [[]].
        const meaningful = entry.some((v) => v !== "" && v !== null && v !== undefined);
        if (!meaningful) continue;

        arr.push(entry);
      }
      return arr;
    }

    case "static":
      return field.staticValue ?? null;

    case "custom": {
      try {
        // eslint-disable-next-line no-new-func
        return new Function("grid", "rows", "cols", `return (${field.customExpr})`)(
          grid,
          rows,
          cols
        );
      } catch {
        return "ERROR";
      }
    }

    default:
      return null;
  }
}

// ─── SCHEMA → OUTPUT STRING ────────────────────────────────────────────────────

function stringifyNoQuotes(v: any): string {
  if (Array.isArray(v)) return `[${v.map(stringifyNoQuotes).join(",")}]`;
  if (typeof v === "string") return v;
  if (v === null || v === undefined) return "null";
  if (typeof v === "object") {
    return `{${Object.entries(v)
      .map(([k, val]) => `${k}:${stringifyNoQuotes(val)}`)
      .join(",")}}`;
  }
  return JSON.stringify(v);
}

export function generateFromSchema(
  grid: Cell[][],
  fields: SchemaField[],
  context: ExtractContext = {}
): { data: Record<string, any>; text: string } {
  const data: Record<string, any> = {};
  for (const field of fields) {
    const value = extractField(grid, field, context);

    if (field.type === "dynamicKey") {
      if (value && typeof value === "object") {
        for (const [k, v] of Object.entries(value)) data[k] = v;
      }
      continue;
    }

    if (Array.isArray(value) && value.length === 0) continue;
    data[field.key] = value;
  }

  const text = `[${Object.entries(data)
    .map(([k, v]) => `${k}:${stringifyNoQuotes(v)}`)
    .join(",\n")}]`;

  return { data, text };
}

// ─── SPIN ENGINE ───────────────────────────────────────────────────────────────

export function runSpin({ grid }: { grid: Cell[][] }): Cell[][] {
  return grid.map((row) => row.map((cell) => ({ ...cell })));
}

// ─── DEFAULT SCHEMA ────────────────────────────────────────────────────────────

export const DEFAULT_FIELDS: SchemaField[] = [
  { key: "reelStopPositions", type: "reelStops", positionFormat: "colRow" },
  { key: "goldCoin", type: "coin", coinType: "GOLD", positionFormat: "colRow", includeValue: true },
  { key: "redCoin", type: "coin", coinType: "RED", positionFormat: "colRow", includeValue: false },
  { key: "multiplierValue", type: "multiplier", positionFormat: "colRow", includeMultiplier: true },
  { key: "additionalFeatureTriggered", type: "static", staticValue: false },
];
