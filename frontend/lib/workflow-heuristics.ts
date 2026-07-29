import type { AnalyzeResponse, ConcernLevel } from "./types";

export type CallerRole = "patient" | "bystander" | "unknown";

/** Heuristic: who is speaking on the call (not diarization). */
export function inferCallerRole(transcript: string): CallerRole {
  const t = transcript.trim();
  if (t.length < 6) return "unknown";
  const lower = t.toLowerCase();

  const bystander =
    /\b(my (friend|wife|husband|son|daughter|dad|mom|neighbor|partner|brother|sister|kid)|he'?s |she'?s |they'?re |someone |calling for |next to me|found (him|her)|saw (him|her)|this guy|this woman|the patient)\b/.test(
      lower
    );

  const patient =
    /\b(i'?m |i am |i can'?t |i cannot |i need |i feel |i have |help me|my chest|my head|i'?ve been)\b/.test(
      lower
    );

  if (bystander && !patient) return "bystander";
  if (patient && !bystander) return "patient";
  if (bystander && patient) return "bystander";
  if (patient) return "patient";
  return "unknown";
}

const DISPATCHER_CUE =
  /\b(911|dispatch|what'?s your (location|address|name)|where are you|stay on the line|help is on the way|units|ambulance is|cross street|callback|phone number)\b/i;

export function labelUtteranceRole(text: string): "dispatcher" | "caller" {
  return DISPATCHER_CUE.test(text) ? "dispatcher" : "caller";
}

const PARAMEDIC_FIELD =
  /\b(patient|vital|gcs|spo2|s?bp|eta|en route|on scene|bgl|rhythm|airway|stroke|cardiac|trauma|exam|complaint|history|medication|allerg)\b/i;

export function labelParamedicUtterance(text: string): "field_report" | "other" {
  return PARAMEDIC_FIELD.test(text) ? "field_report" : "other";
}

export function shortTranscriptSnippet(transcript: string, max = 220): string {
  const t = transcript.replace(/\s+/g, " ").trim();
  if (!t) return "_(No clear speech in transcript)_";
  if (t.length <= max) return t;
  return `${t.slice(0, max).trim()}…`;
}

export function extractMainIssue(res: AnalyzeResponse): string {
  const cues = res.fused_summary.clinical_text_cues;
  const hit = cues.find((c) => !c.startsWith("No demo keyword"));
  if (hit) return hit.replace(/^Demo keyword match:\s*/i, "").trim();
  const t = res.transcript.toLowerCase();
  if (/\b(breath|choke|pain|chest|bleed|unconscious|overdose|stroke|attack)\b/.test(t)) {
    const m = res.transcript.match(/\b.{0,80}(breath|choke|pain|chest|bleed|unconscious|overdose|stroke|attack).{0,80}\b/i);
    if (m) return m[0].trim();
  }
  return "Not specified from transcript (demo).";
}

export function buildEmsHandoffLine(res: AnalyzeResponse, role: CallerRole): string {
  const issue = extractMainIssue(res);
  const concern = res.fused_summary.overall_concern_level;
  const who =
    role === "patient" ? "Caller appears to be the patient." : role === "bystander" ? "Caller appears to be a bystander." : "Caller role unclear.";
  return `${who} Issue (text heuristic): ${issue}. Demo concern level: ${concern}.`;
}

/** Scene-level audio framing when caller is not the patient. */
export function dispatcherAcousticNarration(res: AnalyzeResponse, role: CallerRole): string[] {
  if (role === "patient") {
    return res.fused_summary.audio_cues;
  }
  const a = res.acoustic_summary;
  const lines: string[] = [
    "Acoustic cues are treated as channel/scene audio only—not direct evidence of the caller’s own breathing or distress.",
  ];
  lines.push(
    `Channel stats: long pauses ${a.long_pause_count}, breath-like segments ${a.breath_like_segment_count}, speech/silence ratio ${a.speech_to_pause_ratio}.`
  );
  if (a.possible_respiratory_distress_signal) {
    lines.push(
      "Heuristic distress pattern in the recording may reflect background or the patient nearby—not attributed to the caller as patient."
    );
  }
  return lines;
}

export function fieldSummaryFromTranscript(transcript: string): string {
  const parts = transcript
    .split(/(?<=[.!?])\s+/)
    .map((s) => s.trim())
    .filter(Boolean);
  const field = parts.filter((p) => PARAMEDIC_FIELD.test(p));
  const text = field.length ? field.join(" ") : transcript.trim();
  if (!text) return "_(No paramedic-style field language detected—showing full transcript in details.)_";
  return shortTranscriptSnippet(text, 400);
}

export type PatientStatusLines = {
  breathing: string | null;
  condition: string | null;
  issues: string | null;
  eta: string | null;
};

export function extractPatientStatus(transcript: string): PatientStatusLines {
  const t = transcript;
  const lower = t.toLowerCase();

  let breathing: string | null = null;
  if (/\b(not breathing|non[- ]?breathing|agonal|gasping|labored breath|wheez|respirations)\b/i.test(t)) {
    const m = t.match(/\b.{0,60}(not breathing|non[- ]?breathing|agonal|gasping|labored breath|wheez|respirations).{0,60}\b/i);
    breathing = m ? m[0].trim() : "Breathing issue mentioned (demo parse).";
  } else if (/\b(breathing|respirations?\s+(are|is))\b/i.test(lower)) {
    const m = t.match(/\b.{0,60}(breathing|respirations?).{0,60}\b/i);
    breathing = m ? m[0].trim() : null;
  }

  let condition: string | null = null;
  if (/\b(conscious|unconscious|alert|oriented|gcs|pupils)\b/i.test(lower)) {
    const m = t.match(/\b.{0,80}(conscious|unconscious|alert|oriented|gcs|pupils).{0,80}\b/i);
    condition = m ? m[0].trim() : null;
  }

  let issues: string | null = null;
  if (/\b(pain|bleed|trauma|stroke|cardiac|seiz|allerg|overdose|hypo|hyper)\b/i.test(lower)) {
    const m = t.match(/\b.{0,100}(pain|bleed|trauma|stroke|cardiac|seiz|allerg|overdose|hypo|hyper).{0,100}\b/i);
    issues = m ? m[0].trim() : null;
  }

  let eta: string | null = null;
  const etaM = t.match(/\beta\b\s*[:\s]*([0-9]{1,3}\s*(min|minutes?|m\b)|[0-9]{1,2}:[0-9]{2}|\w+)/i);
  if (etaM) eta = `ETA (text): ${etaM[0].trim()}`;

  return { breathing, condition, issues, eta };
}

export function buildHospitalHandoffSummary(
  fieldSummary: string,
  status: PatientStatusLines
): string {
  const bits = [shortTranscriptSnippet(fieldSummary, 300)];
  const st = [status.breathing, status.condition, status.issues, status.eta].filter(Boolean);
  if (st.length) bits.push(`Patient status (parsed): ${st.join(" · ")}`);
  return bits.join(" ");
}

export function hospitalWhatToExpect(
  dispatcherRes: AnalyzeResponse | null,
  paramedicRes: AnalyzeResponse | null,
  dispRole: CallerRole | null
): string[] {
  const lines: string[] = [];
  if (dispatcherRes) {
    const role = dispRole ?? inferCallerRole(dispatcherRes.transcript);
    lines.push(
      `Intake: ${shortTranscriptSnippet(dispatcherRes.transcript, 160)} (${role === "patient" ? "caller likely patient" : role === "bystander" ? "caller likely bystander" : "caller role unclear"}).`
    );
    lines.push(`Intake concern (demo): ${dispatcherRes.fused_summary.overall_concern_level}.`);
  } else {
    lines.push("No dispatcher-stage analysis in this session yet.");
  }
  if (paramedicRes) {
    lines.push(`Field: ${fieldSummaryFromTranscript(paramedicRes.transcript)}`);
    const s = extractPatientStatus(paramedicRes.transcript);
    const st = [s.breathing, s.condition, s.issues, s.eta].filter(Boolean);
    if (st.length) lines.push(`Parsed status cues: ${st.join(" · ")}`);
  } else {
    lines.push("No paramedic-stage analysis in this session yet.");
  }
  return lines;
}

export function hospitalPrepSuggestions(
  dispatcherRes: AnalyzeResponse | null,
  paramedicRes: AnalyzeResponse | null
): string[] {
  const suggestions = new Set<string>();
  const texts = [dispatcherRes?.transcript ?? "", paramedicRes?.transcript ?? ""].join(" ").toLowerCase();
  const concern: ConcernLevel | null =
    dispatcherRes && paramedicRes
      ? rankConcern(dispatcherRes.fused_summary.overall_concern_level, paramedicRes.fused_summary.overall_concern_level)
      : dispatcherRes?.fused_summary.overall_concern_level ?? paramedicRes?.fused_summary.overall_concern_level ?? null;

  if (/\b(breath|gasp|wheez|airway|choke|respirat)\b/.test(texts) || paramedicRes?.acoustic_summary.possible_respiratory_distress_signal) {
    suggestions.add("Have airway adjuncts and suction available (demo suggestion).");
  }
  if (/\b(chest pain|cardiac|heart attack|mi\b|stemi)\b/.test(texts)) {
    suggestions.add("Consider cardiac monitoring and 12-lead readiness (demo).");
  }
  if (/\b(stroke|cva|facial droop|slurred|fast)\b/.test(texts)) {
    suggestions.add("Stroke pathway / neuro assessment readiness (demo).");
  }
  if (/\b(bleed|trauma|gsw|stab)\b/.test(texts)) {
    suggestions.add("Hemorrhage control supplies and trauma bay awareness (demo).");
  }
  if (concern === "high") {
    suggestions.add("Expedite bed assignment and notify charge (demo).");
  } else if (concern === "moderate") {
    suggestions.add("Standard triage with reassessment on arrival (demo).");
  }
  if (suggestions.size === 0) {
    suggestions.add("Default: standard triage and monitoring until field handoff clarifies (demo).");
  }
  return [...suggestions];
}

function rankConcern(a: ConcernLevel, b: ConcernLevel): ConcernLevel {
  const order: ConcernLevel[] = ["low", "moderate", "high"];
  return order[Math.max(order.indexOf(a), order.indexOf(b))];
}
