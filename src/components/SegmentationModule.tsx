"use client";

import gsap from "gsap";
import { RefreshCw, Trash2 } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";

const MEM_UNITS = 100;
const SEG_HEIGHT_PX = 400;

type Seg = { id: number; start: number; size: number };

function getGaps(segs: Seg[]): { start: number; end: number }[] {
  const sorted = [...segs].sort((a, b) => a.start - b.start);
  const gaps: { start: number; end: number }[] = [];
  let cur = 0;
  for (const s of sorted) {
    if (s.start > cur) gaps.push({ start: cur, end: s.start });
    cur = Math.max(cur, s.start + s.size);
  }
  if (cur < MEM_UNITS) gaps.push({ start: cur, end: MEM_UNITS });
  return gaps;
}

function totalFree(gaps: { start: number; end: number }[]) {
  return gaps.reduce((a, g) => a + (g.end - g.start), 0);
}

function firstFitStart(
  gaps: { start: number; end: number }[],
  need: number,
): number | null {
  for (const g of gaps) {
    if (g.end - g.start >= need) return g.start;
  }
  return null;
}

type Props = { showToast: (msg: string) => void };

export function SegmentationModule({ showToast }: Props) {
  const [segs, setSegs] = useState<Seg[]>([]);
  const nextIdRef = useRef(1);
  const [slider, setSlider] = useState(18);
  const [steps, setSteps] = useState<string[]>([
    "Allocate segments with the slider. Remove segments from the middle to carve holes, then try a size that fits total free space but no single hole.",
  ]);
  const [gapHighlight, setGapHighlight] = useState(false);
  const [flash, setFlash] = useState(false);
  const segRefs = useRef<Map<number, HTMLElement>>(new Map());
  const lastAddedId = useRef<number | null>(null);

  const pushStep = useCallback((s: string) => {
    setSteps((prev) => [...prev.slice(-19), s]);
  }, []);

  const reset = useCallback(() => {
    setSegs([]);
    nextIdRef.current = 1;
    setGapHighlight(false);
    setFlash(false);
    lastAddedId.current = null;
    setSteps([
      "Simulation reset. Build segments and experiment with external fragmentation.",
    ]);
  }, []);

  const gaps = getGaps(segs);
  const freeTotal = totalFree(gaps);

  const allocate = useCallback(() => {
    const need = slider;
    if (need <= 0) return;
    if (need > freeTotal) {
      showToast("Not enough total free memory for this segment.");
      return;
    }

    const fit = firstFitStart(gaps, need);
    if (fit !== null) {
      const id = nextIdRef.current++;
      lastAddedId.current = id;
      setSegs((prev) => [...prev, { id, start: fit, size: need }]);
      pushStep(
        `Allocated segment #${id}: base ${fit}, limit ${need} (first fit at offset ${fit}).`,
      );
      return;
    }

    pushStep(
      `Rejected size ${need}: total free is ${freeTotal}, but no single contiguous hole is large enough — external fragmentation.`,
    );
    setGapHighlight(true);
    setFlash(true);
    setTimeout(() => {
      setGapHighlight(false);
      setFlash(false);
    }, 2200);
  }, [gaps, freeTotal, pushStep, showToast, slider]);

  useEffect(() => {
    const id = lastAddedId.current;
    if (id === null) return;
    const el = segRefs.current.get(id);
    lastAddedId.current = null;
    if (!el) return;
    gsap.fromTo(
      el,
      { y: -48, opacity: 0.3 },
      { y: 0, opacity: 1, duration: 0.75, ease: "power3.out" },
    );
  }, [segs]);

  const remove = useCallback(
    (id: number) => {
      setSegs((prev) => prev.filter((s) => s.id !== id));
      pushStep(`Deallocated segment #${id}. Free holes may now be non-contiguous.`);
    },
    [pushStep],
  );

  const usedUnits = MEM_UNITS - freeTotal;
  const memoryFull = freeTotal <= 0;

  return (
    <div className="grid gap-6 lg:grid-cols-2 lg:gap-8">
      <section className="flex flex-col rounded-xl border border-[#1e2a36] bg-[#12181f] p-5">
        <h2 className="text-sm font-semibold uppercase tracking-wider text-purple-400">
          Theory & steps
        </h2>
        <div className="mt-3 space-y-3 text-sm leading-relaxed text-slate-300">
          <p>
            <strong className="text-white">Segmentation</strong> maps variable-size
            logical regions (code, stack, data) to contiguous physical ranges. Each
            entry stores a <strong className="text-purple-300">base</strong> and{" "}
            <strong className="text-purple-300">limit</strong>.
          </p>
          <p>
            There is <strong className="text-emerald-300">no internal fragmentation</strong>{" "}
            inside a segment (the block matches the logical unit).{" "}
            <strong className="text-red-300">External fragmentation</strong> appears
            when free memory is split into small holes: total free space may suffice,
            yet no <em>single</em> hole can satisfy a new contiguous request.
          </p>
        </div>
        <div className="mt-4 rounded-lg border border-[#1e2a36] bg-[#0a0e14] p-3">
          <p className="text-xs font-medium text-slate-500">Step log</p>
          <ul className="mt-2 max-h-48 space-y-1.5 overflow-y-auto text-xs text-slate-400">
            {steps.map((s, i) => (
              <li key={i} className="border-l-2 border-purple-500/40 pl-2">
                {s}
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section className="flex flex-col rounded-xl border border-[#1e2a36] bg-[#12181f] p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-sm font-semibold uppercase tracking-wider text-purple-400">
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
          </div>
        </div>

        <div className="mt-4 flex flex-col gap-4 sm:flex-row sm:items-end">
          <div className="flex-1">
            <label className="text-xs text-slate-500">
              Segment size (units): <span className="text-purple-300">{slider}</span>{" "}
              / {MEM_UNITS} memory
            </label>
            <input
              type="range"
              min={4}
              max={35}
              value={slider}
              onChange={(e) => setSlider(Number(e.target.value))}
              className="mt-1 w-full accent-purple-500"
            />
          </div>
          <button
            type="button"
            disabled={memoryFull}
            onClick={allocate}
            className="rounded-lg bg-purple-600 px-4 py-2 text-xs font-semibold text-white hover:bg-purple-500 disabled:cursor-not-allowed disabled:opacity-40"
          >
            Allocate segment
          </button>
        </div>
        <p className="mt-2 text-xs text-slate-500">
          Free (total): {freeTotal} units · Used: {usedUnits} · Try deallocating
          middle segments, then allocate ~{Math.min(slider + 5, freeTotal)} when holes
          are scattered.
        </p>

        <div
          className={`relative mt-4 flex justify-center gap-8 ${flash ? "animate-flash-external rounded-xl" : ""}`}
        >
          <div className="flex flex-col items-center">
            <p className="mb-2 text-xs font-medium text-slate-500">
              Physical memory (contiguous)
            </p>
            <div
              className="relative w-24 overflow-hidden rounded-lg border-2 border-purple-500/40 bg-[#0a0e14]"
              style={{ height: SEG_HEIGHT_PX }}
            >
              {gaps.map((g, i) => {
                const h = ((g.end - g.start) / MEM_UNITS) * SEG_HEIGHT_PX;
                const top = (g.start / MEM_UNITS) * SEG_HEIGHT_PX;
                const label = gapHighlight ? "External fragmentation" : "";
                return (
                  <div
                    key={`gap-${i}`}
                    className={`absolute left-1 right-1 rounded-sm border border-dashed transition-colors ${
                      gapHighlight
                        ? "border-red-400/80 bg-red-500/25"
                        : "border-transparent bg-[#151c24]/80"
                    }`}
                    style={{ top, height: Math.max(h, 2) }}
                    title={`Free hole ${g.start}–${g.end}`}
                  >
                    {gapHighlight && h > 18 && (
                      <span className="absolute left-0 right-0 top-1 text-center text-[8px] font-medium leading-none text-red-300">
                        {label}
                      </span>
                    )}
                  </div>
                );
              })}

              {segs.map((s) => {
                const h = (s.size / MEM_UNITS) * SEG_HEIGHT_PX;
                const top = (s.start / MEM_UNITS) * SEG_HEIGHT_PX;
                return (
                  <button
                    key={s.id}
                    type="button"
                    ref={(el) => {
                      if (el) segRefs.current.set(s.id, el);
                      else segRefs.current.delete(s.id);
                    }}
                    onClick={() => remove(s.id)}
                    className="absolute left-1 right-1 flex cursor-pointer flex-col items-center justify-center rounded-md border border-purple-400/60 bg-purple-500/35 text-[10px] font-mono text-purple-100 transition hover:bg-purple-500/50"
                    style={{ top, height: Math.max(h, 8) }}
                    title="Click to deallocate"
                  >
                    <span>Seg #{s.id}</span>
                    <span className="opacity-80">{s.size}u</span>
                  </button>
                );
              })}
            </div>
            <p className="mt-2 max-w-[10rem] text-center text-[10px] text-slate-500">
              Click a purple block to deallocate (creates holes for the demo).
            </p>
          </div>

          <div className="min-w-0 flex-1">
            <p className="text-xs font-medium text-slate-500">Segment table</p>
            {segs.length === 0 ? (
              <p className="mt-2 text-xs text-slate-600">No segments</p>
            ) : (
              <ul className="mt-2 max-h-[320px] space-y-2 overflow-y-auto text-xs">
                {[...segs]
                  .sort((a, b) => a.start - b.start)
                  .map((s) => (
                    <li
                      key={s.id}
                      className="flex items-center justify-between gap-2 rounded-lg border border-[#1e2a36] bg-[#0a0e14] px-3 py-2 font-mono text-purple-200"
                    >
                      <span>
                        #{s.id} · base {s.start} · limit {s.size}
                      </span>
                      <button
                        type="button"
                        onClick={() => remove(s.id)}
                        className="inline-flex shrink-0 items-center gap-1 rounded border border-red-500/40 px-2 py-1 text-[10px] text-red-300 hover:bg-red-500/10"
                      >
                        <Trash2 className="h-3 w-3" />
                        Deallocate
                      </button>
                    </li>
                  ))}
              </ul>
            )}
          </div>
        </div>
      </section>
    </div>
  );
}
