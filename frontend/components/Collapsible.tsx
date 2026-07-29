"use client";

import { useState, type ReactNode } from "react";

export function Collapsible({
  title,
  children,
  defaultOpen = false,
}: {
  title: string;
  children: ReactNode;
  defaultOpen?: boolean;
}) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <details
      className="group rounded-2xl border border-zinc-200 bg-white shadow-sm open:pb-6 dark:border-zinc-800 dark:bg-zinc-900"
      open={open}
      onToggle={(e) => setOpen(e.currentTarget.open)}
    >
      <summary className="cursor-pointer list-none px-6 py-4 text-sm font-medium text-zinc-800 marker:content-none dark:text-zinc-200 [&::-webkit-details-marker]:hidden">
        <span className="inline-flex items-center gap-2">
          <span className="text-zinc-400 transition group-open:rotate-90">▸</span>
          {title}
        </span>
      </summary>
      <div className="border-t border-zinc-100 px-6 pt-4 dark:border-zinc-800">{children}</div>
    </details>
  );
}
