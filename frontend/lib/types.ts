export type ConcernLevel = "low" | "moderate" | "high";

export interface TranscriptSegment {
  start: number;
  end: number;
  text: string;
}

export interface AcousticSegment {
  start: number;
  end: number;
  label: string;
  confidence: number;
}

export interface AcousticEvent {
  start: number;
  end: number;
  label: string;
  confidence: number;
}

export interface AcousticSummary {
  long_pause_count: number;
  breath_like_segment_count: number;
  speech_to_pause_ratio: number;
  possible_respiratory_distress_signal: boolean;
}

export interface FusedSummary {
  clinical_text_cues: string[];
  audio_cues: string[];
  overall_concern_level: ConcernLevel;
}

export interface AnalyzeResponse {
  transcript: string;
  transcript_segments: TranscriptSegment[];
  segments: AcousticSegment[];
  acoustic_events: AcousticEvent[];
  acoustic_summary: AcousticSummary;
  fused_summary: FusedSummary;
  duration_seconds: number;
  processing_ms: number;
  model_size: string;
  disclaimer: string;
}
