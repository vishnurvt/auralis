import type { ConcernLevel } from "@/lib/types";

const styles: Record<ConcernLevel, string> = {
  low: "bg-emerald-100 text-emerald-900 ring-emerald-300 dark:bg-emerald-950 dark:text-emerald-200 dark:ring-emerald-800",
  moderate:
    "bg-amber-100 text-amber-950 ring-amber-300 dark:bg-amber-950 dark:text-amber-100 dark:ring-amber-800",
  high: "bg-rose-100 text-rose-950 ring-rose-300 dark:bg-rose-950 dark:text-rose-100 dark:ring-rose-800",
};

export function ConcernBadge({ level }: { level: ConcernLevel }) {
  return (
    <span
      className={`inline-flex items-center rounded-full px-3 py-1 text-xs font-semibold uppercase tracking-wide ring-1 ring-inset ${styles[level]}`}
    >
      Concern: {level}
    </span>
  );
}
