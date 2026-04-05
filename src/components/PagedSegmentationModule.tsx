"use client";

import gsap from "gsap";
import { RefreshCw } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";

const FRAME_COUNT = 16;
const GRID_COLS = 4;
const PAGE_SIZE = 4;
const SEGMENTS = [
  { id: 0, name: "Code", color: "purple", logicalUnits: 10 },
  { id: 1, name: "Data", color: "violet", logicalUnits: 8 },
  { id: 2, name: "Stack", color: "fuchsia", logicalUnits: 6 },
] as const;

type PageMap = { segId: number; pageInSeg: number; frame: number };

type Props = { showToast: (msg: string) => void };

export function PagedSegmentationModule({ showToast }: Props) {
  const [steps, setSteps] = useState<string[]>([
    "Step 1: Three logical segments are shown. Click a segment to page it and place its pages into physical frames.",
  ]);
  const [paged, setPaged] = useState<Record<number, boolean>>({});
  const [pageMaps, setPageMaps] = useState<PageMap[]>([]);
  const [frames, setFrames] = useState<(PageMap | null)[]>(() =>
    Array(FRAME_COUNT).fill(null),
  );
  const [animating, setAnimating] = useState(false);
  const [selectedSeg, setSelectedSeg] = useState<number | null>(null);

  const arenaRef = useRef<HTMLDivElement>(null);
  const pageElsRef = useRef<(HTMLDivElement | null)[]>([]);
  const frameElsRef = useRef<(HTMLDivElement | null)[]>([]);

  const pushStep = useCallback((s: string) => {
    setSteps((prev) => [...prev.slice(-19), s]);
  }, []);

  const freeFrames = frames.map((f, i) => (f === null ? i : -1)).filter((i) => i >= 0);

  const reset = useCallback(() => {
    gsap.killTweensOf(pageElsRef.current.filter(Boolean));
    pageElsRef.current.forEach((el) => {
      if (el) gsap.set(el, { clearProps: "all" });
    });
    setPaged({});
    setPageMaps([]);
    setFrames(Array(FRAME_COUNT).fill(null));
    setAnimating(false);
    setSelectedSeg(null);
    setSteps([
      "Reset complete. Segments are logical only until you page each one into frames.",
    ]);
  }, []);

  const pageSegment = useCallback(
    (segId: number) => {
      if (animating) return;
      if (paged[segId]) {
        showToast("This segment is already paged into physical memory.");
        return;
      }

      const seg = SEGMENTS.find((s) => s.id === segId);
      if (!seg) return;

      const numPages = Math.ceil(seg.logicalUnits / PAGE_SIZE);
      if (numPages > freeFrames.length) {
        showToast("Not enough free frames to hold this segment’s pages.");
        return;
      }

      setAnimating(true);
      setSelectedSeg(segId);
      gsap.killTweensOf(pageElsRef.current.filter(Boolean));
      pageElsRef.current.forEach((el) => {
        if (el) gsap.set(el, { clearProps: "all" });
      });

      const shuffled = [...freeFrames].sort(() => Math.random() - 0.5);
      const picks = shuffled.slice(0, numPages);

      const newMaps: PageMap[] = [];
      const nextFrames = [...frames];
      for (let p = 0; p < numPages; p++) {
        const fi = picks[p];
        newMaps.push({ segId, pageInSeg: p, frame: fi });
        nextFrames[fi] = { segId, pageInSeg: p, frame: fi };
      }

      setFrames(nextFrames);
      setPageMaps((prev) => [...prev, ...newMaps]);
      setPaged((prev) => ({ ...prev, [segId]: true }));

      pushStep(
        `Paged segment "${seg.name}": ${numPages} page(s) of size ${PAGE_SIZE} → frames ${picks.join(", ")}.`,
      );
      pushStep(
        "Segment table entry for this segment points to its own page table base; page table entries map to frames (not direct base/limit in physical RAM).",
      );

      requestAnimationFrame(() => {
        requestAnimationFrame(() => {
          const tl = gsap.timeline({
            onComplete: () => {
              pageElsRef.current.slice(0, numPages).forEach((el) => {
                if (el) gsap.set(el, { opacity: 0, pointerEvents: "none" });
              });
              setAnimating(false);
              setSelectedSeg(null);
            },
            defaults: { ease: "power3.out" },
          });

          for (let p = 0; p < numPages; p++) {
            const el = pageElsRef.current[p];
            const target = frameElsRef.current[picks[p]];
            if (!el || !target) continue;
            const start = el.getBoundingClientRect();
            const end = target.getBoundingClientRect();
            const dx = end.left + end.width / 2 - (start.left + start.width / 2);
            const dy = end.top + end.height / 2 - (start.top + start.height / 2);
            const sx = end.width / start.width;
            const sy = end.height / start.height;
            gsap.set(el, { x: 0, y: 0, scale: 1, opacity: 1 });
            tl.to(
              el,
              { x: dx, y: dy, scale: Math.min(sx, sy), duration: 0.85 },
              p * 0.08,
            );
          }
        });
      });
    },
    [animating, frames, freeFrames, paged, pushStep, showToast],
  );

  useEffect(() => {
    return () => {
      const els = [...pageElsRef.current].filter(Boolean);
      gsap.killTweensOf(els);
    };
  }, []);

  const allPaged = SEGMENTS.every((s) => paged[s.id]);
  const memoryFull = freeFrames.length === 0;

  return (
    <div className="grid gap-6 lg:grid-cols-2 lg:gap-8">
      <section className="flex flex-col rounded-xl border border-[#1e2a36] bg-[#12181f] p-5">
        <h2 className="text-sm font-semibold uppercase tracking-wider text-fuchsia-400">
          Theory & steps
        </h2>
        <div className="mt-3 space-y-3 text-sm leading-relaxed text-slate-300">
          <p>
            <strong className="text-white">Paged segmentation</strong> combines both
            ideas: the logical space is divided into{" "}
            <strong className="text-purple-300">segments</strong> (structure-aware),
            but each segment is stored as{" "}
            <strong className="text-cyan-300">pages</strong> in physical memory.
          </p>
          <p>
            The <strong className="text-white">segment table</strong> maps segment
            number → descriptor. Instead of a direct base/limit in physical memory,
            the descriptor holds the <em>base of that segment&apos;s page table</em>{" "}
            (and length). The <strong className="text-cyan-300">page table</strong>{" "}
            for that segment then maps page → frame.
          </p>
        </div>
        <div className="mt-4 rounded-lg border border-[#1e2a36] bg-[#0a0e14] p-3">
          <p className="text-xs font-medium text-slate-500">Step log</p>
          <ul className="mt-2 max-h-48 space-y-1.5 overflow-y-auto text-xs text-slate-400">
            {steps.map((s, i) => (
              <li key={i} className="border-l-2 border-fuchsia-500/40 pl-2">
                {s}
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section className="flex flex-col rounded-xl border border-[#1e2a36] bg-[#12181f] p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-sm font-semibold uppercase tracking-wider text-fuchsia-400">
            3-step pipeline
          </h2>
          <button
            type="button"
            onClick={reset}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#1e2a36] px-3 py-1.5 text-xs font-medium text-slate-300 hover:bg-[#1e2a36]"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Reset
          </button>
        </div>

        <div ref={arenaRef} className="mt-4 space-y-6">
          <div>
            <p className="text-xs font-semibold text-slate-400">
              Step 1 — Logical: segments (variable size)
            </p>
            <div className="mt-2 flex flex-wrap gap-2">
              {SEGMENTS.map((s) => {
                const done = !!paged[s.id];
                const active = selectedSeg === s.id;
                const border =
                  s.color === "purple"
                    ? "border-purple-400/70"
                    : s.color === "violet"
                      ? "border-violet-400/70"
                      : "border-fuchsia-400/70";
                return (
                  <button
                    key={s.id}
                    type="button"
                    disabled={done || animating || memoryFull}
                    onClick={() => pageSegment(s.id)}
                    className={`rounded-lg border-2 px-4 py-3 text-left text-sm transition ${
                      done
                        ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-200"
                        : `${border} bg-[#0a0e14] text-slate-200 hover:brightness-110`
                    } ${active ? "ring-2 ring-fuchsia-400/50" : ""} disabled:cursor-not-allowed disabled:opacity-40`}
                  >
                    <span className="font-semibold">{s.name}</span>
                    <span className="mt-1 block text-xs text-slate-500">
                      {s.logicalUnits} logical units
                      {done ? " · paged" : " · click to page"}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {selectedSeg !== null && SEGMENTS.find((s) => s.id === selectedSeg) && (
            <div>
              <p className="text-xs font-semibold text-slate-400">
                Step 2 — Pages for &quot;
                {SEGMENTS.find((s) => s.id === selectedSeg)!.name}&quot;
              </p>
              <div className="mt-2 flex flex-wrap gap-2">
                    {Array.from(
                      {
                        length: Math.ceil(
                          SEGMENTS.find((s) => s.id === selectedSeg)!.logicalUnits /
                            PAGE_SIZE,
                        ),
                      },
                      (_, p) => (
                        <div
                          key={`${selectedSeg}-p${p}`}
                          ref={(el) => {
                            pageElsRef.current[p] = el;
                          }}
                      className="flex h-12 w-14 items-center justify-center rounded-md border-2 border-cyan-400/70 bg-cyan-500/20 font-mono text-xs text-cyan-200"
                    >
                      p{p}
                    </div>
                  ),
                )}
              </div>
            </div>
          )}

          <div>
            <p className="text-xs font-semibold text-slate-400">
              Step 3 — Physical: frames ({FRAME_COUNT} total)
            </p>
            <div
              className="mt-2 grid max-w-md gap-1.5"
              style={{
                gridTemplateColumns: `repeat(${GRID_COLS}, minmax(0, 1fr))`,
              }}
            >
              {Array.from({ length: FRAME_COUNT }, (_, i) => {
                const occ = frames[i];
                return (
                  <div
                    key={i}
                    ref={(el) => {
                      frameElsRef.current[i] = el;
                    }}
                    className={`flex aspect-square flex-col items-center justify-center rounded-md border text-[10px] font-mono ${
                      occ
                        ? "border-cyan-500/50 bg-cyan-500/15 text-cyan-100"
                        : "border-[#1e2a36] bg-[#151c24] text-slate-600"
                    }`}
                  >
                    f{i}
                    {occ && (
                      <span className="text-[9px] opacity-90">
                        S{occ.segId}·p{occ.pageInSeg}
                      </span>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        <div className="mt-4 space-y-3 rounded-lg border border-[#1e2a36] bg-[#0a0e14] p-3">
          <p className="text-xs font-medium text-slate-500">
            Segment table → page table (conceptual)
          </p>
          <div className="overflow-x-auto text-xs">
            <table className="w-full border-collapse text-left">
              <thead>
                <tr className="text-slate-500">
                  <th className="border-b border-[#1e2a36] py-1 pr-3">Seg</th>
                  <th className="border-b border-[#1e2a36] py-1 pr-3">Name</th>
                  <th className="border-b border-[#1e2a36] py-1 pr-3">
                    Page table base (idx)
                  </th>
                  <th className="border-b border-[#1e2a36] py-1">Status</th>
                </tr>
              </thead>
              <tbody className="font-mono text-purple-200/90">
                {SEGMENTS.map((s) => (
                  <tr key={s.id} className="border-b border-[#1e2a36]/60">
                    <td className="py-1.5 pr-3">{s.id}</td>
                    <td className="py-1.5 pr-3">{s.name}</td>
                    <td className="py-1.5 pr-3 text-cyan-200/80">
                      {paged[s.id] ? `PT${s.id} @ row ${s.id}` : "—"}
                    </td>
                    <td className="py-1.5 text-slate-400">
                      {paged[s.id] ? "page table active" : "not paged"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <p className="text-xs font-medium text-slate-500">Per-segment page tables</p>
          {SEGMENTS.map((s) => {
            const rows = pageMaps.filter((m) => m.segId === s.id);
            if (rows.length === 0) return null;
            return (
              <div key={s.id} className="rounded border border-[#1e2a36] p-2">
                <p className="mb-1 text-[10px] font-medium text-cyan-400/90">
                  PT{s.id} ({s.name})
                </p>
                <table className="w-full text-left font-mono text-[10px] text-cyan-100/90">
                  <thead>
                    <tr className="text-slate-500">
                      <th className="pr-2">Page</th>
                      <th>Frame</th>
                    </tr>
                  </thead>
                  <tbody>
                    {rows
                      .sort((a, b) => a.pageInSeg - b.pageInSeg)
                      .map((r) => (
                        <tr key={r.pageInSeg}>
                          <td className="pr-2">{r.pageInSeg}</td>
                          <td>{r.frame}</td>
                        </tr>
                      ))}
                  </tbody>
                </table>
              </div>
            );
          })}
          {!pageMaps.length && (
            <p className="text-xs text-slate-600">No page tables yet.</p>
          )}
        </div>

        {allPaged && (
          <p className="mt-3 text-xs text-emerald-400/90">
            All segments are paged. Reset to run the pipeline again.
          </p>
        )}
      </section>
    </div>
  );
}
