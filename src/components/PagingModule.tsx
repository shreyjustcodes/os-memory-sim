"use client";

import gsap from "gsap";
import { RefreshCw, Sparkles } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";

const FRAME_COUNT = 16;
const PAGE_SIZE_UNITS = 3;
const GRID_COLS = 4;

export type PageTableRow = {
  processId: number;
  pageIndex: number;
  frameIndex: number;
  unitsUsedInPage: number;
  internalWasteInLast: number;
};

type FrameSlot = {
  processId: number;
  pageIndex: number;
  unitsUsedInPage: number;
  isLastPageOfProcess: boolean;
  wasteUnits: number;
} | null;

type Props = { showToast: (msg: string) => void };

export function PagingModule({ showToast }: Props) {
  const [steps, setSteps] = useState<string[]>([
    'Click "Generate Process" to add a random process (1–20 units). Frames fill up; reset anytime.',
  ]);
  const processIdRef = useRef(0);
  const [pageTable, setPageTable] = useState<PageTableRow[]>([]);
  const [assignedFrames, setAssignedFrames] = useState<FrameSlot[]>(() =>
    Array(FRAME_COUNT).fill(null),
  );
  const [animating, setAnimating] = useState(false);
  const [lastLogical, setLastLogical] = useState<{
    pid: number;
    units: number;
    numPages: number;
  } | null>(null);

  const arenaRef = useRef<HTMLDivElement>(null);
  const pageElsRef = useRef<(HTMLDivElement | null)[]>([]);
  const frameElsRef = useRef<(HTMLDivElement | null)[]>([]);

  const pushStep = useCallback((s: string) => {
    setSteps((prev) => [...prev.slice(-19), s]);
  }, []);

  const reset = useCallback(() => {
    gsap.killTweensOf(pageElsRef.current.filter(Boolean));
    pageElsRef.current.forEach((el) => {
      if (el) gsap.set(el, { clearProps: "all" });
    });
    processIdRef.current = 0;
    setPageTable([]);
    setAssignedFrames(Array(FRAME_COUNT).fill(null));
    setAnimating(false);
    setLastLogical(null);
    setSteps([
      "Simulation reset. Generate processes again to fill physical memory.",
    ]);
  }, []);

  const freeCount = assignedFrames.filter((f) => f === null).length;
  const memoryFull = freeCount === 0;

  const generateProcess = useCallback(() => {
    if (animating) return;
    const size = Math.floor(Math.random() * 20) + 1;
    const numPages = Math.ceil(size / PAGE_SIZE_UNITS);
    const freeIndices = assignedFrames
      .map((v, i) => (v === null ? i : -1))
      .filter((i) => i >= 0);

    if (numPages > freeIndices.length) {
      showToast(
        "Physical memory is full — not enough free frames for this process.",
      );
      return;
    }

    gsap.killTweensOf(pageElsRef.current.filter(Boolean));
    pageElsRef.current.forEach((el) => {
      if (el) gsap.set(el, { clearProps: "all" });
    });

    const newPid = ++processIdRef.current;
    setAnimating(true);
    setLastLogical({ pid: newPid, units: size, numPages });

    const wasteTotal = numPages * PAGE_SIZE_UNITS - size;

    pushStep(
      `Process #${newPid}: ${size} logical units → ${numPages} page(s) (page size ${PAGE_SIZE_UNITS}).`,
    );

    const shuffled = [...freeIndices].sort(() => Math.random() - 0.5);
    const picks = shuffled.slice(0, numPages);

    const rows: PageTableRow[] = [];
    const nextFrames: FrameSlot[] = [...assignedFrames];

    for (let p = 0; p < numPages; p++) {
      const globalUnitEnd = Math.min((p + 1) * PAGE_SIZE_UNITS, size);
      const globalUnitStart = p * PAGE_SIZE_UNITS;
      const used = globalUnitEnd - globalUnitStart;
      const isLast = p === numPages - 1;
      const wasteInFrame = isLast ? wasteTotal : 0;
      const fi = picks[p];
      rows.push({
        processId: newPid,
        pageIndex: p,
        frameIndex: fi,
        unitsUsedInPage: used,
        internalWasteInLast: wasteInFrame,
      });
      nextFrames[fi] = {
        processId: newPid,
        pageIndex: p,
        unitsUsedInPage: used,
        isLastPageOfProcess: isLast,
        wasteUnits: wasteInFrame,
      };
    }

    setPageTable((prev) => [...prev, ...rows]);
    setAssignedFrames(nextFrames);

    pushStep(
      `Mapped to frames: ${picks.join(", ")}. ${
        wasteTotal > 0
          ? `Last page wastes ${wasteTotal} unit(s) inside its frame (internal fragmentation).`
          : "No internal fragmentation on this process."
      }`,
    );

    requestAnimationFrame(() => {
      const arena = arenaRef.current;
      if (!arena) {
        setAnimating(false);
        return;
      }

      const tl = gsap.timeline({
        onComplete: () => {
          pageElsRef.current.slice(0, numPages).forEach((el) => {
            if (el) gsap.set(el, { opacity: 0, pointerEvents: "none" });
          });
          setAnimating(false);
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
          p * 0.09,
        );
      }
    });
  }, [animating, assignedFrames, pushStep, showToast]);

  useEffect(() => {
    return () => {
      const els = pageElsRef.current.filter(Boolean);
      gsap.killTweensOf(els);
    };
  }, []);

  const numPagesLatest = lastLogical?.numPages ?? 0;

  return (
    <div className="grid gap-6 lg:grid-cols-2 lg:gap-8">
      <section className="flex flex-col rounded-xl border border-[#1e2a36] bg-[#12181f] p-5">
        <h2 className="text-sm font-semibold uppercase tracking-wider text-cyan-400">
          Theory & steps
        </h2>
        <div className="mt-3 space-y-3 text-sm leading-relaxed text-slate-300">
          <p>
            In <strong className="text-white">paging</strong>, physical memory is
            divided into fixed-size <strong className="text-cyan-300">frames</strong>
            , and a process&apos;s logical memory into fixed-size{" "}
            <strong className="text-cyan-300">pages</strong>. The{" "}
            <strong className="text-white">page table</strong> maps each logical
            page to a physical frame; frames need not be adjacent.
          </p>
          <p>
            <strong className="text-emerald-300">No external fragmentation</strong>{" "}
            — any free frame can satisfy a page.{" "}
            <strong className="text-red-300">Internal fragmentation</strong> appears
            in the last page when the process size is not a multiple of the page
            size (wasted bytes inside the final frame).
          </p>
        </div>
        <div className="mt-4 rounded-lg border border-[#1e2a36] bg-[#0a0e14] p-3">
          <p className="text-xs font-medium text-slate-500">Step log</p>
          <ul className="mt-2 max-h-48 space-y-1.5 overflow-y-auto text-xs text-slate-400">
            {steps.map((s, i) => (
              <li key={i} className="border-l-2 border-cyan-500/40 pl-2">
                {s}
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section className="flex flex-col rounded-xl border border-[#1e2a36] bg-[#12181f] p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-sm font-semibold uppercase tracking-wider text-cyan-400">
            Interactive canvas
          </h2>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={reset}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#1e2a36] px-3 py-1.5 text-xs font-medium text-slate-300 hover:bg-[#1e2a36]"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Reset
            </button>
            <button
              type="button"
              disabled={animating || memoryFull}
              onClick={generateProcess}
              className="inline-flex items-center gap-1.5 rounded-lg bg-cyan-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-cyan-500 disabled:cursor-not-allowed disabled:opacity-40"
            >
              <Sparkles className="h-3.5 w-3.5" />
              Generate Process
            </button>
          </div>
        </div>

        <p className="mt-2 text-xs text-slate-500">
          Page size = {PAGE_SIZE_UNITS} units · {FRAME_COUNT} frames · each
          generate adds a process until RAM is full ({freeCount} free)
        </p>

        <div
          ref={arenaRef}
          className="relative mt-4 min-h-[380px] rounded-lg border border-[#1e2a36] bg-[#0a0e14] p-4"
        >
          <div className="mb-4">
            <p className="text-xs font-medium text-slate-500">
              Latest logical address space (animates into frames)
            </p>
            <div className="relative mt-2 flex min-h-[56px] flex-wrap items-center gap-2">
              {lastLogical === null ? (
                <span className="text-xs text-slate-600">
                  No process generated yet
                </span>
              ) : (
                <>
                  <div className="flex flex-wrap gap-2">
                    {Array.from({ length: numPagesLatest }, (_, p) => (
                      <div
                        key={`${lastLogical.pid}-${p}`}
                        ref={(el) => {
                          pageElsRef.current[p] = el;
                        }}
                        className="relative z-20 flex h-14 w-[4.5rem] shrink-0 items-center justify-center rounded-md border-2 border-cyan-400/70 bg-cyan-500/20 text-xs font-mono text-cyan-200"
                      >
                        P{p}
                      </div>
                    ))}
                  </div>
                  <span className="text-xs text-slate-500">
                    Proc #{lastLogical.pid} · {lastLogical.units} units
                  </span>
                </>
              )}
            </div>
          </div>

          <div>
            <p className="text-xs font-medium text-slate-500">Physical memory</p>
            <div
              className="mt-2 grid gap-1.5"
              style={{
                gridTemplateColumns: `repeat(${GRID_COLS}, minmax(0, 1fr))`,
              }}
            >
              {Array.from({ length: FRAME_COUNT }, (_, i) => {
                const occ = assignedFrames[i];
                const showFrag =
                  occ && occ.isLastPageOfProcess && occ.wasteUnits > 0;

                return (
                  <div
                    key={i}
                    ref={(el) => {
                      frameElsRef.current[i] = el;
                    }}
                    className={`relative flex aspect-square flex-col overflow-hidden rounded-md border text-xs font-mono ${
                      occ === null
                        ? "border-[#1e2a36] bg-[#151c24] text-slate-600"
                        : "border-cyan-500/50 text-cyan-100"
                    }`}
                  >
                    {occ && (
                      <div className="absolute inset-0 flex flex-col">
                        <div
                          className="w-full min-h-0 bg-cyan-500/30"
                          style={{ flex: occ.unitsUsedInPage }}
                        />
                        {occ.wasteUnits > 0 ? (
                          <div
                            className="w-full min-h-0 bg-red-500/45 ring-1 ring-inset ring-red-400/50"
                            style={{ flex: occ.wasteUnits }}
                          />
                        ) : null}
                      </div>
                    )}
                    <div className="relative z-10 flex flex-1 flex-col items-center justify-center">
                      <span>F{i}</span>
                      {occ !== null && (
                        <span className="text-[10px] opacity-90">
                          #{occ.processId}·P{occ.pageIndex}
                        </span>
                      )}
                    </div>
                    {showFrag && (
                      <div className="pointer-events-none absolute -right-2 top-1/2 z-20 w-24 -translate-y-1/2 translate-x-full">
                        <svg
                          viewBox="0 0 48 24"
                          className="h-6 w-full text-red-400"
                          aria-hidden
                        >
                          <path
                            d="M0 12h28l-6-5M28 12l-6 5"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="1.5"
                          />
                        </svg>
                        <p className="text-[9px] font-medium leading-tight text-red-300">
                          Internal fragmentation
                        </p>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        <div className="mt-4 rounded-lg border border-[#1e2a36] bg-[#0a0e14] p-3">
          <p className="text-xs font-medium text-slate-500">Page table(s)</p>
          {pageTable.length === 0 ? (
            <p className="mt-2 text-xs text-slate-600">Empty</p>
          ) : (
            <table className="mt-2 w-full text-left text-xs">
              <thead>
                <tr className="text-slate-500">
                  <th className="py-1 pr-2">Proc</th>
                  <th className="py-1 pr-2">Page</th>
                  <th className="py-1 pr-2">Frame</th>
                  <th className="py-1 pr-2">Used</th>
                  <th className="py-1">Waste (last)</th>
                </tr>
              </thead>
              <tbody className="font-mono text-cyan-200/90">
                {pageTable.map((r) => (
                  <tr
                    key={`${r.processId}-${r.pageIndex}`}
                    className="border-t border-[#1e2a36]"
                  >
                    <td className="py-1 pr-2">{r.processId}</td>
                    <td className="py-1 pr-2">{r.pageIndex}</td>
                    <td className="py-1 pr-2">{r.frameIndex}</td>
                    <td className="py-1 pr-2">{r.unitsUsedInPage}</td>
                    <td className="py-1 text-red-300/90">
                      {r.internalWasteInLast || "—"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </section>
    </div>
  );
}
