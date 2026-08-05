"use client";

import { useRef, useState } from "react";
import { parseReelFile } from "@/lib/reels";
import { ParsedReels } from "@/lib/types";

type Props = {
  onLoaded: (parsed: ParsedReels, fileName: string) => void;
  loadedName?: string | null;
};

export default function FileUpload({ onLoaded, loadedName }: Props) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [error, setError] = useState<string | null>(null);
  const [dragging, setDragging] = useState(false);

  const handleFile = async (file: File) => {
    setError(null);
    try {
      const text = await file.text();
      const json = JSON.parse(text);
      const parsed = parseReelFile(json);
      onLoaded(parsed, file.name);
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
      {error && (
        <p className="mt-2 rounded bg-red-50 px-3 py-2 text-xs text-red-600">{error}</p>
      )}
    </div>
  );
}
