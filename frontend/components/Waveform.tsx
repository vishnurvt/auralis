"use client";

import { useEffect, useRef } from "react";
import WaveSurfer from "wavesurfer.js";

type Props = {
  url: string | null;
  height?: number;
};

export function Waveform({ url, height = 96 }: Props) {
  const containerRef = useRef<HTMLDivElement>(null);
  const wsRef = useRef<WaveSurfer | null>(null);

  useEffect(() => {
    const el = containerRef.current;
    if (!el || !url) return;

    const ws = WaveSurfer.create({
      container: el,
      height,
      waveColor: "#64748b",
      progressColor: "#0ea5e9",
      cursorColor: "#334155",
      barWidth: 2,
      barGap: 1,
      barRadius: 2,
      normalize: true,
    });
    ws.load(url);
    wsRef.current = ws;

    return () => {
      ws.destroy();
      wsRef.current = null;
    };
  }, [url, height]);

  if (!url) {
    return (
      <div
        className="flex w-full items-center justify-center rounded-xl border border-dashed border-zinc-300 bg-zinc-50 text-sm text-zinc-500 dark:border-zinc-700 dark:bg-zinc-900/50 dark:text-zinc-400"
        style={{ height }}
      >
        Upload or pick a demo clip to see the waveform
      </div>
    );
  }

  return <div ref={containerRef} className="w-full rounded-xl bg-zinc-100/80 p-2 dark:bg-zinc-900/60" />;
}
