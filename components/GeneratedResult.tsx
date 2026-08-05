"use client";

import { useState } from "react";

type Props = {
  stops: number[];
  label?: string | null;
};

export function formatStops(stops: number[]): string {
  return `[reelStopPositions: [${stops.join(",")}]]`;
}

export default function GeneratedResult({ stops, label }: Props) {
  const [copied, setCopied] = useState(false);
  const output = formatStops(stops);

  const copy = () => {
    navigator.clipboard.writeText(output);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  return (
    <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-4">
      <div className="mb-2 flex items-center justify-between">
        <h2 className="text-sm font-semibold text-emerald-800">Generated Result</h2>
        {label && (
          <span className="rounded bg-emerald-200 px-2 py-0.5 text-xs text-emerald-800">
            {label}
          </span>
        )}
      </div>
      <div className="rounded bg-slate-900 p-3">
        <pre className="whitespace-pre-wrap break-all font-mono text-sm text-emerald-400">
          {output}
        </pre>
      </div>
      <button
        onClick={copy}
        className={`mt-3 rounded-md px-4 py-1.5 text-sm font-semibold transition-colors ${
          copied
            ? "bg-emerald-500 text-white"
            : "bg-emerald-700 text-white hover:bg-emerald-600"
        }`}
      >
        {copied ? "Copied!" : "Copy"}
      </button>
    </div>
  );
}
