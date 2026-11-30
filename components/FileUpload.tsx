"use client";

import { useRef, useState } from "react";
import { parseReelFile } from "@/lib/reels";
import { ParsedReels, ReelSet } from "@/lib/types";

type Props = {
  onLoaded: (parsed: ParsedReels, fileName: string) => void;
  loadedName?: string | null;
};

export default function FileUpload({ onLoaded, loadedName }: Props) {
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
          Tip: name strips <code>mummy_reel1…</code>, <code>noMummy_reel1…</code> to define multiple selectable sets.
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
            Multiple reel sets found — choose which to use:
          </p>
          <div className="flex flex-wrap gap-2">
            {sets.map((s) => (
              <button
                key={s.name}
                type="button"
                onClick={() => fileName && load(s, fileName, true)}
                className={`rounded-full border px-3 py-1 text-xs font-medium transition-colors ${
                  activeSet === s.name
                    ? "border-indigo-500 bg-indigo-600 text-white"
                    : "border-slate-300 bg-white text-slate-700 hover:border-indigo-400"
                }`}
              >
                {s.name}
                <span className="ml-1 opacity-70">({s.reels.length} reels)</span>
              </button>
            ))}
          </div>
        </div>
      )}

      {error && (
        <p className="mt-2 rounded bg-red-50 px-3 py-2 text-xs text-red-600">{error}</p>
      )}
    </div>
  );
}
