"""Speech-to-text via faster-whisper (swappable backend)."""

from dataclasses import dataclass
from pathlib import Path
from typing import Optional

from faster_whisper import WhisperModel

# Lazy singleton per model_size to avoid reloading on every request
_model_cache: dict[str, WhisperModel] = {}


@dataclass
class TranscriptResult:
    text: str
    segments: list[tuple[float, float, str]]  # start, end, text
    language: str
    duration: float


def _get_model(model_size: str) -> WhisperModel:
    if model_size not in _model_cache:
        # int8 is fast on CPU; use float16 on GPU if needed
        _model_cache[model_size] = WhisperModel(
            model_size,
            device="cpu",
            compute_type="int8",
        )
    return _model_cache[model_size]


def transcribe(
    audio_path: Path,
    *,
    model_size: str = "tiny",
    language: Optional[str] = None,
) -> TranscriptResult:
    """
    Transcribe audio file. Whisper reads the file directly.
    language: optional ISO code (e.g. 'en'); None = auto-detect.
    """
    model = _get_model(model_size)
    segments_iter, info = model.transcribe(
        str(audio_path),
        language=language,
        vad_filter=True,
    )
    parts: list[str] = []
    timed: list[tuple[float, float, str]] = []
    for seg in segments_iter:
        t = seg.text.strip()
        if t:
            parts.append(t)
            timed.append((seg.start, seg.end, t))
    text = " ".join(parts).strip()
    return TranscriptResult(
        text=text,
        segments=timed,
        language=info.language or "unknown",
        duration=float(info.duration),
    )
