"use client";

import { useCallback, useEffect, useState } from "react";
import { analyzeAudio } from "@/lib/api";
import type { AnalyzeResponse } from "@/lib/types";

export function useAnalyzeStage() {
  const [file, setFile] = useState<File | null>(null);
  const [objectUrl, setObjectUrl] = useState<string | null>(null);
  const [result, setResult] = useState<AnalyzeResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!file) {
      setObjectUrl((prev) => {
        if (prev) URL.revokeObjectURL(prev);
        return null;
      });
      return;
    }
    const url = URL.createObjectURL(file);
    setObjectUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  const runAnalyze = useCallback(async (f: File) => {
    setLoading(true);
    setError(null);
    setResult(null);
    try {
      const res = await analyzeAudio(f, { modelSize: "tiny" });
      setResult(res);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setLoading(false);
    }
  }, []);

  const onDrop = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault();
      const f = e.dataTransfer.files[0];
      if (f) {
        setFile(f);
        void runAnalyze(f);
      }
    },
    [runAnalyze]
  );

  const onFileInput = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const f = e.target.files?.[0];
      if (f) {
        setFile(f);
        void runAnalyze(f);
      }
    },
    [runAnalyze]
  );

  const loadDemo = useCallback(
    async (path: string, name: string) => {
      setError(null);
      setResult(null);
      try {
        const r = await fetch(path);
        if (!r.ok) throw new Error(`Failed to load ${path}`);
        const blob = await r.blob();
        const ext = path.split(".").pop() ?? "wav";
        const f = new File([blob], `${name}.${ext}`, { type: blob.type || "audio/wav" });
        setFile(f);
        await runAnalyze(f);
      } catch (e) {
        setError(e instanceof Error ? e.message : String(e));
      }
    },
    [runAnalyze]
  );

  return {
    file,
    objectUrl,
    result,
    loading,
    error,
    setFile,
    onDrop,
    onFileInput,
    loadDemo,
  };
}
