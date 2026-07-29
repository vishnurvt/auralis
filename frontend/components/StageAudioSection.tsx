"use client";

import { Waveform } from "@/components/Waveform";

const DEMOS = [
  { label: "Emergency script (MP3)", path: "/demo/demo_emergency_script.mp3" },
  { label: "Calm speech-like (synthetic)", path: "/demo/demo_calm_speech.wav" },
  { label: "Breath-heavy noise (synthetic)", path: "/demo/demo_breath_heavy.wav" },
  { label: "Cough-like bursts (synthetic)", path: "/demo/demo_cough_bursts.wav" },
] as const;

type Props = {
  title: string;
  subtitle: string;
  objectUrl: string | null;
  loading: boolean;
  error: string | null;
  onDrop: (e: React.DragEvent) => void;
  onFileInput: (e: React.ChangeEvent<HTMLInputElement>) => void;
  onLoadDemo: (path: string, name: string) => void;
};

export function StageAudioSection({
  title,
  subtitle,
  objectUrl,
  loading,
  error,
  onDrop,
  onFileInput,
  onLoadDemo,
}: Props) {
  return (
    <div
      onDragOver={(e) => e.preventDefault()}
      onDrop={onDrop}
      className="rounded-2xl border border-zinc-200 bg-white p-6 shadow-sm dark:border-zinc-800 dark:bg-zinc-900"
    >
      <h3 className="text-sm font-medium uppercase tracking-wide text-zinc-500 dark:text-zinc-400">{title}</h3>
      <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">{subtitle}</p>
      <div className="mt-4 flex flex-wrap items-center gap-3">
        <label className="inline-flex cursor-pointer items-center justify-center rounded-lg bg-sky-600 px-4 py-2 text-sm font-medium text-white shadow hover:bg-sky-500">
          Upload audio
          <input
            type="file"
            accept="audio/*,.wav,.mp3,.flac,.ogg,.webm"
            className="hidden"
            onChange={onFileInput}
          />
        </label>
        {loading && <span className="text-sm text-zinc-500">Processing…</span>}
        {error && <span className="text-sm text-rose-600 dark:text-rose-400">{error}</span>}
      </div>
      <div className="mt-4 flex flex-wrap gap-2">
        {DEMOS.map((d) => (
          <button
            key={d.path}
            type="button"
            onClick={() => void onLoadDemo(d.path, d.label.replace(/\s+/g, "_").toLowerCase())}
            className="rounded-lg border border-zinc-200 bg-zinc-50 px-3 py-1.5 text-xs font-medium text-zinc-700 hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200 dark:hover:bg-zinc-700"
          >
            {d.label}
          </button>
        ))}
      </div>
      <div className="mt-6 space-y-4">
        <Waveform url={objectUrl} />
        {objectUrl && (
          <audio controls className="w-full" src={objectUrl}>
            Your browser does not support audio playback.
          </audio>
        )}
      </div>
    </div>
  );
}
