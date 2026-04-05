"use client";

import { BookOpen, Cpu, Layers } from "lucide-react";
import { useState } from "react";
import { PagedSegmentationModule } from "./PagedSegmentationModule";
import { PagingModule } from "./PagingModule";
import { SegmentationModule } from "./SegmentationModule";
import { ToastProvider, useToast } from "./ToastContext";

export type ModuleId = "paging" | "segmentation" | "paged";

const nav: { id: ModuleId; label: string; icon: typeof Cpu }[] = [
  { id: "paging", label: "Paging", icon: Cpu },
  { id: "segmentation", label: "Segmentation", icon: Layers },
  { id: "paged", label: "Paged Segmentation", icon: BookOpen },
];

function MemorySimulatorInner() {
  const [mod, setMod] = useState<ModuleId>("paging");
  const showToast = useToast();

  return (
    <div className="min-h-screen bg-[#0a0e14] text-slate-200">
      <header className="sticky top-0 z-50 border-b border-[#1e2a36] bg-[#0a0e14]/95 backdrop-blur">
        <div className="mx-auto flex max-w-[1600px] flex-col gap-3 px-4 py-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-lg font-semibold tracking-tight text-white">
              OS Memory Management Lab
            </h1>
            <p className="text-xs text-slate-500">
              Interactive paging, segmentation, and hybrid mapping
            </p>
          </div>
          <nav className="flex flex-wrap gap-2" role="tablist">
            {nav.map(({ id, label, icon: Icon }) => (
              <button
                key={id}
                type="button"
                role="tab"
                aria-selected={mod === id}
                onClick={() => setMod(id)}
                className={`inline-flex items-center gap-2 rounded-lg border px-3 py-2 text-sm font-medium transition ${
                  mod === id
                    ? "border-cyan-500/50 bg-cyan-500/10 text-cyan-300"
                    : "border-[#1e2a36] bg-[#12181f] text-slate-400 hover:border-slate-600 hover:text-slate-200"
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" aria-hidden />
                {label}
              </button>
            ))}
          </nav>
        </div>
      </header>

      <main className="mx-auto max-w-[1600px] px-4 py-6">
        {mod === "paging" && <PagingModule showToast={showToast} />}
        {mod === "segmentation" && (
          <SegmentationModule showToast={showToast} />
        )}
        {mod === "paged" && <PagedSegmentationModule showToast={showToast} />}
      </main>
    </div>
  );
}

export function MemorySimulator() {
  return (
    <ToastProvider>
      <MemorySimulatorInner />
    </ToastProvider>
  );
}
