"""Pydantic models for the analyze API."""

from typing import Literal

from pydantic import BaseModel, Field


class TranscriptSegment(BaseModel):
    """ASR segment with approximate timing (from Whisper)."""

    start: float
    end: float
    text: str


class Segment(BaseModel):
    """Merged acoustic segment (speech / silence / breath-like / cough heuristic)."""

    start: float
    end: float
    label: str
    confidence: float = Field(ge=0.0, le=1.0)


class AcousticEvent(BaseModel):
    """Short-lived acoustic event (e.g. possible cough burst)."""

    start: float
    end: float
    label: str
    confidence: float = Field(ge=0.0, le=1.0)


class AcousticSummary(BaseModel):
    long_pause_count: int
    breath_like_segment_count: int
    speech_to_pause_ratio: float
    possible_respiratory_distress_signal: bool


class FusedSummary(BaseModel):
    clinical_text_cues: list[str]
    audio_cues: list[str]
    overall_concern_level: Literal["low", "moderate", "high"]


class AnalyzeResponse(BaseModel):
    transcript: str
    transcript_segments: list[TranscriptSegment] = []
    segments: list[Segment]
    acoustic_events: list[AcousticEvent] = []
    acoustic_summary: AcousticSummary
    fused_summary: FusedSummary
    duration_seconds: float
    processing_ms: float
    model_size: str
    disclaimer: str
