import type { AnalyzeResponse } from "./types";

const DEFAULT_API = "http://127.0.0.1:8000";

export function getApiBase(): string {
  if (typeof process !== "undefined" && process.env.NEXT_PUBLIC_API_URL) {
    return process.env.NEXT_PUBLIC_API_URL.replace(/\/$/, "");
  }
  return DEFAULT_API;
}

export async function analyzeAudio(
  file: File,
  options?: { modelSize?: string; language?: string }
): Promise<AnalyzeResponse> {
  const base = getApiBase();
  const form = new FormData();
  form.append("file", file);
  const params = new URLSearchParams();
  if (options?.modelSize) params.set("model_size", options.modelSize);
  if (options?.language) params.set("language", options.language);
  const q = params.toString();
  const url = `${base}/analyze${q ? `?${q}` : ""}`;
  const res = await fetch(url, { method: "POST", body: form });
  if (!res.ok) {
    const text = await res.text();
    throw new Error(text || `HTTP ${res.status}`);
  }
  return res.json() as Promise<AnalyzeResponse>;
}
