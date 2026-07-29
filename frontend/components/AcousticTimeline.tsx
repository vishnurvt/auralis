import type { AcousticEvent, AcousticSegment } from "@/lib/types";

const LABEL_COLORS: Record<string, string> = {
  speech: "bg-sky-500/90",
  silence: "bg-zinc-400/70 dark:bg-zinc-600",
  breath_like: "bg-teal-500/85",
  possible_cough: "bg-orange-500/90",
};

function barClass(label: string) {
  return LABEL_COLORS[label] ?? "bg-violet-500/80";
}

export function AcousticTimeline({
  duration,
  segments,
  events,
}: {
  duration: number;
  segments: AcousticSegment[];
  events: AcousticEvent[];
}) {
  const d = Math.max(duration, 0.01);
  return (
    <div className="space-y-3">
      <div className="relative h-8 w-full overflow-hidden rounded-lg bg-zinc-200/80 dark:bg-zinc-800">
        <div className="absolute inset-0 flex">
          {segments.map((s, i) => {
            const left = (s.start / d) * 100;
            const width = Math.max(((s.end - s.start) / d) * 100, 0.2);
            return (
              <div
                key={`${s.label}-${i}-${s.start}`}
                title={`${s.label} (${s.start.toFixed(2)}–${s.end.toFixed(2)}s, ${(s.confidence * 100).toFixed(0)}%)`}
                className={`absolute top-0 h-full ${barClass(s.label)}`}
                style={{ left: `${left}%`, width: `${width}%` }}
              />
            );
          })}
        </div>
        {events.map((e, i) => {
          const left = (e.start / d) * 100;
          const width = Math.max(((e.end - e.start) / d) * 100, 0.3);
          return (
            <div
              key={`evt-${i}`}
              className="pointer-events-none absolute top-0 h-full border-x-2 border-orange-200/90 dark:border-orange-400/50"
              style={{ left: `${left}%`, width: `${width}%` }}
            />
          );
        })}
      </div>
      <ul className="flex flex-wrap gap-3 text-xs text-zinc-600 dark:text-zinc-400">
        <li className="flex items-center gap-1.5">
          <span className="inline-block h-2.5 w-2.5 rounded-sm bg-sky-500" /> Speech
        </li>
        <li className="flex items-center gap-1.5">
          <span className="inline-block h-2.5 w-2.5 rounded-sm bg-zinc-400" /> Silence
        </li>
        <li className="flex items-center gap-1.5">
          <span className="inline-block h-2.5 w-2.5 rounded-sm bg-teal-500" /> Breath-like
        </li>
        <li className="flex items-center gap-1.5">
          <span className="inline-block h-2.5 w-2.5 rounded border border-orange-400" /> Event overlay
        </li>
      </ul>
    </div>
  );
}
