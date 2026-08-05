"use client";

import { useState } from "react";
import ReelGaffeTool from "@/components/ReelGaffeTool";
import GameOutputBuilder from "@/components/GameOutputBuilder";

type FeaturePanel = "hs" | "free" | null;

export default function Page() {
  // Which feature sub-tool panel is open (H&S / Free Games).
  const [featurePanel, setFeaturePanel] = useState<FeaturePanel>(null);

  return (
    <main className="mx-auto max-w-6xl px-6 py-8">
      <header className="mb-6">
        <h1 className="text-2xl font-semibold text-slate-900">Slot Gaffe Generator</h1>
        <p className="mt-1 text-sm text-slate-500">
          Upload reel strips, configure the grid, and generate forced winning combinations.
        </p>
      </header>

      {/* Base game */}
      <ReelGaffeTool />

      {/* Feature sub-tools */}
      <div className="mt-8 flex gap-3">
        {(["hs", "free"] as const).map((key) => {
          const label = key === "hs" ? "H&S" : "FREE GAMES";
          const active = featurePanel === key;
          return (
            <button
              key={key}
              onClick={() => setFeaturePanel(active ? null : key)}
              className={`flex-1 rounded-lg px-4 py-3 text-sm font-bold tracking-wide transition-colors ${
                active
                  ? "bg-indigo-600 text-white"
                  : "bg-white border border-slate-300 text-slate-700 hover:border-indigo-400"
              }`}
            >
              {label}
            </button>
          );
        })}
      </div>

      {featurePanel === "hs" && (
        <div className="mt-4 rounded-lg border border-slate-200 bg-slate-50 p-4">
          <h2 className="mb-3 text-sm font-bold uppercase tracking-widest text-slate-500">
            Hold &amp; Spin — Game Output Builder
          </h2>
          <GameOutputBuilder />
        </div>
      )}

      {featurePanel === "free" && (
        <div className="mt-4 rounded-lg border border-slate-200 bg-slate-50 p-4">
          <h2 className="mb-3 text-sm font-bold uppercase tracking-widest text-slate-500">
            Free Games — Reel Gaffe Tool
          </h2>
          <ReelGaffeTool />
        </div>
      )}
    </main>
  );
}
