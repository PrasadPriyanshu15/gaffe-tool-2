"use client";

import { useRef, useState } from "react";
import { parseReelFile } from "@/lib/reels";
import { ParsedReels, ReelSet } from "@/lib/types";

type Props = {
  onLoaded: (parsed: ParsedReels, fileName: string) => void;
  /** Called with every set found in the file (length 1 for a simple file). */
  onSets?: (sets: ReelSet[]) => void;
  loadedName?: string | null;
};

export default function FileUpload({ onLoaded, onSets, loadedName }: Props) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [error, setError] = useState<string | null>(null);
  const [dragging, setDragging] = useState(false);
  // When an uploaded file holds more than one named reel set, keep them around
  // so the user can switch which set is in use.
  const [sets, setSets] = useState<ReelSet[] | null>(null);
  const [fileName, setFileName] = useState<string | null>(null);
  const [activeSet, setActiveSet] = useState<string | null>(null);

  const load = (set: ReelSet, name: string, withSetLabel: boolean) => {
    setActiveSet(set.name);
    onLoaded(set, withSetLabel ? `${name} · ${set.name}` : name);
  };

  const handleFile = async (file: File) => {
    setError(null);
    try {
      const text = await file.text();
      const json = JSON.parse(text);
      const { sets } = parseReelFile(json);
      setFileName(file.name);
      onSets?.(sets);
      if (sets.length > 1) {
        setSets(sets);
        load(sets[0], file.name, true);
      } else {
        setSets(null);
        setActiveSet(null);
        load(sets[0], file.name, false);
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not read file.");
    }
  };

  return (
    <div>
      <div
        onClick={() => inputRef.current?.click()}
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          const f = e.dataTransfer.files?.[0];
          if (f) handleFile(f);
        }}
        className={`cursor-pointer rounded-lg border-2 border-dashed px-6 py-8 text-center transition-colors ${
          dragging
            ? "border-indigo-500 bg-indigo-50"
            : "border-slate-300 bg-white hover:border-indigo-400"
        }`}
      >
        <p className="text-sm font-medium text-slate-700">
          {loadedName ? (
            <>
              Loaded: <span className="text-indigo-600">{loadedName}</span>
            </>
          ) : (
            "Drop a reel-strip JSON here, or click to browse"
          )}
        </p>
        <p className="mt-1 text-xs text-slate-500">
          Format: {"{"} reelStripDefinitions: [{"{"} name, stops: [{"{"} name {"}"}] {"}"}] {"}"}
        </p>
        <p className="mt-0.5 text-xs text-slate-400">
          Tip: name strips <code>mummy_reel1…</code>, <code>noMummy_reel1…</code> or <code>Reel 1_A…</code>, <code>Reel 1_B…</code> to define multiple selectable sets.
        </p>
        <input
          ref={inputRef}
          type="file"
          accept="application/json,.json"
          className="hidden"
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) handleFile(f);
            e.target.value = "";
          }}
        />
      </div>

      {sets && sets.length > 1 && (
        <div className="mt-3 rounded-lg border border-slate-200 bg-white p-3">
          <p className="mb-2 text-xs font-medium text-slate-600">
            Multiple reel sets found (e.g. Reel 1_A…5_A, Reel 1_B…5_B) — choose which to use:
          </p>
          <select
            value={activeSet ?? ""}
            onChange={(e) => {
              const set = sets.find((x) => x.name === e.target.value);
              if (set && fileName) load(set, fileName, true);
            }}
            className="rounded border border-slate-300 bg-white px-2 py-1 text-sm text-slate-700 outline-none focus:border-indigo-400"
          >
            {sets.map((s) => (
              <option key={s.name} value={s.name}>
                {s.name} ({s.reels.length} reels)
              </option>
            ))}
          </select>
        </div>
      )}

      {error && (
        <p className="mt-2 rounded bg-red-50 px-3 py-2 text-xs text-red-600">{error}</p>
      )}
    </div>
  );
}
