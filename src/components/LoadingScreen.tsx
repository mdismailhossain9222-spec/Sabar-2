import { useEffect, useRef, useState } from "react";

type Asset = { kind: "image"; url: string; weight: number };

const ASSETS: Asset[] = [
  { kind: "image", url: "/logo.jpeg", weight: 10 },
  { kind: "image", url: "/videos/3-poster.jpg", weight: 10 },
  { kind: "image", url: "/the-black-swan-1.jpg", weight: 15 },
  { kind: "image", url: "/the-coco-1.jpg", weight: 15 },
  { kind: "image", url: "/the-espresso-1.jpg", weight: 15 },
  { kind: "image", url: "/the-eclat-1.jpg", weight: 15 },
];

const MIN_VISIBLE_MS = 700;
const HOLD_AT_100_MS = 350;
const FALLBACK_MS = 8000;

export default function LoadingScreen({ onComplete }: { onComplete: () => void }) {
  const [pct, setPct] = useState(0);
  const [fading, setFading] = useState(false);
  const onCompleteRef = useRef(onComplete);

  useEffect(() => {
    onCompleteRef.current = onComplete;
  }, [onComplete]);

  useEffect(() => {
    let cancelled = false;
    const fractions = ASSETS.map(() => 0);
    const shown = { value: 0 };
    const startedAt = performance.now();
    const cleanups: Array<() => void> = [];
    const timers: number[] = [];
    let rafId = 0;
    let exiting = false;

    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const setFraction = (i: number, v: number) => {
      const clamped = Math.max(0, Math.min(1, v));
      if (clamped > fractions[i]) fractions[i] = clamped;
    };

    ASSETS.forEach((asset, i) => {
      if (asset.kind === "image") {
        const img = new Image();
        const done = () => setFraction(i, 1);
        img.addEventListener("load", done, { once: true });
        img.addEventListener("error", done, { once: true });
        img.src = asset.url;
        cleanups.push(() => {
          img.removeEventListener("load", done);
          img.removeEventListener("error", done);
        });
      } else {
        const controller = new AbortController();
        fetch(asset.url, { signal: controller.signal, cache: "force-cache" })
          .then(async (res) => {
            if (!res.ok || !res.body) { setFraction(i, 1); return; }
            const total = Number(res.headers.get("content-length") || 0);
            const reader = res.body.getReader();
            let read = 0;
            for (;;) {
              const { done, value } = await reader.read();
              if (done) break;
              if (cancelled) { controller.abort(); return; }
              read += value?.length ?? 0;
              setFraction(i, total > 0 ? Math.min(1, read / total) : 0);
            }
            setFraction(i, 1);
          })
          .catch(() => setFraction(i, 1));
        cleanups.push(() => controller.abort());
      }
    });

    timers.push(
      window.setTimeout(() => {
        for (let i = 0; i < fractions.length; i += 1) fractions[i] = 1;
      }, FALLBACK_MS)
    );

    const exit = () => {
      if (exiting || cancelled) return;
      exiting = true;
      setPct(100);
      timers.push(
        window.setTimeout(() => {
          if (cancelled) return;
          setFading(true);
          timers.push(
            window.setTimeout(() => {
              if (!cancelled) onCompleteRef.current();
            }, 700)
          );
        }, HOLD_AT_100_MS)
      );
    };

    const tick = () => {
      if (cancelled || exiting) return;
      const raw = fractions.reduce((sum, f, i) => sum + f * ASSETS[i].weight, 0);
      const allDone = fractions.every((f) => f >= 1);
      const target = allDone ? 100 : Math.min(99, raw);
      const diff = target - shown.value;
      if (diff > 0) {
        shown.value = Math.min(target, shown.value + Math.max(0.35, diff * 0.15));
      }
      const display = Math.min(100, Math.floor(shown.value));
      setPct((prev) => (display > prev ? display : prev));
      const minOk = performance.now() - startedAt >= MIN_VISIBLE_MS;
      if (allDone && minOk && shown.value >= 99.4) {
        exit();
        return;
      }
      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);

    return () => {
      cancelled = true;
      cancelAnimationFrame(rafId);
      timers.forEach((t) => clearTimeout(t));
      cleanups.forEach((fn) => fn());
      document.body.style.overflow = prevOverflow;
    };
  }, []);

  return (
    <div
      className="fixed inset-0 z-[999] flex flex-col items-center justify-center bg-[#4A0E17] transition-opacity duration-700 ease-out motion-reduce:duration-200"
      style={{ opacity: fading ? 0 : 1 }}
      role="status"
      aria-live="polite"
      aria-label="Loading"
    >
      <div className="w-full max-w-xs px-8 text-center">
        <img src="/logo.png" alt="Sabr by Simran" className="h-[110px] w-auto object-contain mx-auto" draggable={false} />
        <div className="mt-8">
          <div className="relative h-px w-full overflow-hidden bg-[#FAF5EF]/15">
            <div
              className="absolute inset-y-0 left-0 bg-[#E87272] transition-[width] duration-300 ease-out"
              style={{ width: `${pct}%` }}
            />
          </div>
          <p className="mt-4 text-[10px] font-medium tracking-[0.3em] text-[#FAF5EF]/60 tabular-nums">
            {pct}%
          </p>
        </div>
      </div>
    </div>
  );
}