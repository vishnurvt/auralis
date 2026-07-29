"use client";

import { AcousticTimeline } from "@/components/AcousticTimeline";
import type { AnalyzeResponse } from "@/lib/types";
import { labelParamedicUtterance, labelUtteranceRole } from "@/lib/workflow-heuristics";

type Mode = "dispatcher" | "paramedic";

export function AnalysisDetails({ result, mode }: { result: AnalyzeResponse; mode: Mode }) {
  return (
    <div className="space-y-6">
      <div>
        <h4 className="text-sm font-semibold text-zinc-900 dark:text-zinc-50">Transcript</h4>
        <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
          {mode === "dispatcher"
            ? "Segments labeled with a simple dispatcher vs caller heuristic (not diarization)."
            : "Segments labeled field-report vs other (keyword heuristic)."}
        </p>
        <p className="mt-4 whitespace-pre-wrap rounded-xl bg-zinc-50 p-4 text-sm leading-relaxed dark:bg-zinc-950/50">
          {result.transcript || "_(empty or low confidence)_"}
        </p>
        {result.transcript_segments.length > 0 && (
          <ul className="mt-4 max-h-48 space-y-2 overflow-y-auto text-xs text-zinc-600 dark:text-zinc-400">
            {result.transcript_segments.map((s, i) => {
              const role =
                mode === "dispatcher"
                  ? labelUtteranceRole(s.text)
                  : labelParamedicUtterance(s.text);
              const tag =
                mode === "dispatcher"
                  ? role === "dispatcher"
                    ? "[Dispatcher line]"
                    : "[Caller line]"
                  : role === "field_report"
                    ? "[Field report]"
                    : "[Other]";
              return (
                <li key={i}>
                  <span className="font-mono text-zinc-500">
                    {s.start.toFixed(1)}–{s.end.toFixed(1)}s
                  </span>{" "}
                  <span className="text-zinc-400">{tag}</span> {s.text}
                </li>
              );
            })}
          </ul>
        )}
      </div>

      <div>
        <h4 className="text-sm font-semibold text-zinc-900 dark:text-zinc-50">Acoustic timeline</h4>
        <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">Same pipeline output as /analyze.</p>
        <div className="mt-4">
          <AcousticTimeline
            duration={result.duration_seconds}
            segments={result.segments}
            events={result.acoustic_events}
          />
        </div>
        <div className="mt-4 overflow-x-auto">
          <table className="w-full min-w-[32rem] text-left text-xs">
            <thead>
              <tr className="border-b border-zinc-200 text-zinc-500 dark:border-zinc-700">
                <th className="py-2 pr-2">Start</th>
                <th className="py-2 pr-2">End</th>
                <th className="py-2 pr-2">Label</th>
                <th className="py-2">Confidence</th>
              </tr>
            </thead>
            <tbody>
              {result.segments.map((s, i) => (
                <tr key={i} className="border-b border-zinc-100 dark:border-zinc-800">
                  <td className="py-1.5 pr-2 font-mono">{s.start.toFixed(2)}</td>
                  <td className="py-1.5 pr-2 font-mono">{s.end.toFixed(2)}</td>
                  <td className="py-1.5 pr-2 capitalize">{s.label.replace(/_/g, " ")}</td>
                  <td className="py-1.5">{(s.confidence * 100).toFixed(0)}%</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {result.acoustic_events.length > 0 && (
          <div className="mt-4">
            <h5 className="text-sm font-medium text-zinc-700 dark:text-zinc-300">Events</h5>
            <ul className="mt-2 space-y-1 text-xs text-zinc-600 dark:text-zinc-400">
              {result.acoustic_events.map((e, i) => (
                <li key={i}>
                  {e.start.toFixed(2)}–{e.end.toFixed(2)}s — {e.label} ({(e.confidence * 100).toFixed(0)}%)
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </div>
  );
}
