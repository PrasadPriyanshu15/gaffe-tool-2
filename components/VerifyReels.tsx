"use client";

import { useState } from "react";

import { ParsedReels, ReelSet } from "@/lib/types";

type Props = {
  /** Every reel set in the loaded file (A, B, C…). */
  sets: ReelSet[];
  /** The currently loaded set, used when `sets` is empty. */
  fallback: ParsedReels;
};

/** Split pasted text into symbol names (one per line or comma), trimmed, no blanks. */
function parseSymbols(raw: string): string[] {
  return raw
    .split(/[\n,]+/)
    .map((s) => s.trim())
    .filter((s) => s.length > 0);
}

const SYMBOL_ALIASES: Record<string, string> = {
  nine: "9",
  ten: "10",
  j: "jack",
  q: "queen",
  k: "king",
  a: "ace",
  scat: "scatter",
  sc: "scatter",
  wld: "wild",
};

/** Canonical form: case/separator-insensitive, with common aliases unified. */
function canonSymbol(s: string): string {
  const k = s.trim().toLowerCase().replace(/[\s_\-.]+/g, "");
  return SYMBOL_ALIASES[k] ?? k;
}

type ColStatus =
  | { kind: "empty" }
  | { kind: "match"; total: number }
  | { kind: "mismatch"; detail: string };

/** Compare a pasted strip against the real reel (case-insensitive, order-sensitive). */
function statusFor(pasted: string, actual: string[]): ColStatus {
  const got = parseSymbols(pasted);
  if (got.length === 0) return { kind: "empty" };

  if (got.length !== actual.length) {
    return {
      kind: "mismatch",
      detail: `${got.length} pasted vs ${actual.length} in reel`,
    };
  }
  const eq = (a: string, b: string) => canonSymbol(a) === canonSymbol(b);
  const diff = got.findIndex((s, i) => !eq(s, actual[i]));
  if (diff !== -1) {
    return {
      kind: "mismatch",
      detail: `row ${diff + 1}: "${got[diff]}" ≠ "${actual[diff]}"`,
    };
  }
  return { kind: "match", total: actual.length };
}

function StatusBadge({ status }: { status: ColStatus }) {
  if (status.kind === "match") {
    return (
      <span
        title={`All ${status.total} symbols match`}
        className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-emerald-500 text-xs font-bold text-white"
      >
        ✓
      </span>
    );
  }
  if (status.kind === "mismatch") {
    return (
      <span
        title={status.detail}
        className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-rose-500 text-xs font-bold text-white"
      >
        ✗
      </span>
    );
  }
  return (
    <span
      title="Paste this reel's symbols to verify"
      className="inline-flex h-5 w-5 items-center justify-center rounded-full border border-slate-300 text-xs text-slate-300"
    >
      –
    </span>
  );
}

export default function VerifyReels({ sets, fallback }: Props) {
  const [setName, setSetName] = useState<string>("");
  const chosen = sets.find((s) => s.name === setName) ?? sets[0] ?? null;
  const { reels, reelNames } = chosen ?? fallback;
  const [inputs, setInputs] = useState<string[]>(() => reels.map(() => ""));

  // Keep the inputs array in sync if a different file (with more/fewer reels) loads.
  if (inputs.length !== reels.length) {
    setInputs(reels.map((_, i) => inputs[i] ?? ""));
  }

  const setInput = (i: number, value: string) =>
    setInputs((prev) => {
      const next = [...prev];
      next[i] = value;
      return next;
    });

  const statuses = reels.map((reel, i) => statusFor(inputs[i] ?? "", reel));
  const touched = statuses.some((s) => s.kind !== "empty");
  const allMatch = touched && statuses.every((s) => s.kind === "match");

  return (
    <div className="rounded-lg border border-slate-200 bg-white p-4">
      <div className="mb-3 flex items-center justify-between">
        <h2 className="text-sm font-semibold text-slate-800">Verify</h2>
        {sets.length > 1 && (
          <select
            value={chosen?.name ?? ""}
            onChange={(e) => {
              setSetName(e.target.value);
              setInputs(reels.map(() => ""));
            }}
            className="rounded border border-slate-300 bg-white px-2 py-0.5 text-xs text-slate-700 outline-none focus:border-indigo-400"
          >
            {sets.map((s) => (
              <option key={s.name} value={s.name}>
                Set {s.name}
              </option>
            ))}
          </select>
        )}
        {touched && (
          <span
            className={`rounded px-2 py-0.5 text-xs font-semibold ${
              allMatch
                ? "bg-emerald-100 text-emerald-700"
                : "bg-rose-100 text-rose-700"
            }`}
          >
            {allMatch ? "All reels match" : "Mismatch"}
          </span>
        )}
      </div>
      <p className="mb-3 text-xs text-slate-400">
        Paste each reel&apos;s symbol names (one per line or comma-separated) to
        check them against the loaded strips.
      </p>

      <div className="flex gap-2 overflow-x-auto">
        {reels.map((_, i) => (
          <div key={i} className="flex min-w-[84px] flex-1 flex-col gap-1">
            <div className="flex items-center justify-between gap-1">
              <span
                className="truncate text-xs font-medium text-slate-600"
                title={reelNames[i]}
              >
                {reelNames[i] ?? `Reel ${i + 1}`}
              </span>
              <StatusBadge status={statuses[i]} />
            </div>
            <textarea
              value={inputs[i] ?? ""}
              onChange={(e) => setInput(i, e.target.value)}
              rows={8}
              spellCheck={false}
              placeholder="Symbol&#10;names…"
              className={`w-full resize-y rounded border px-2 py-1 font-mono text-[11px] leading-tight text-slate-700 outline-none focus:border-indigo-400 ${
                statuses[i].kind === "match"
                  ? "border-emerald-300 bg-emerald-50"
                  : statuses[i].kind === "mismatch"
                    ? "border-rose-300 bg-rose-50"
                    : "border-slate-300 bg-white"
              }`}
            />
            {statuses[i].kind === "mismatch" && (
              <span className="text-[10px] leading-tight text-rose-600">
                {(statuses[i] as { detail: string }).detail}
              </span>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
