"""HTTP routes."""

import asyncio
import tempfile
import time
from pathlib import Path

from fastapi import APIRouter, File, HTTPException, UploadFile, Query

from app.models.schemas import AnalyzeResponse, TranscriptSegment
from app.services.acoustic import analyze_acoustic
from app.services.fusion import build_acoustic_summary
from app.services.scoring import score_fused
from app.services.transcription import transcribe

router = APIRouter()

DISCLAIMER = (
    "Demo prototype only. Not a medical device. Not for diagnosis, triage, or treatment decisions."
)


@router.get("/health")
def health() -> dict:
    return {"ok": True}


@router.post("/analyze", response_model=AnalyzeResponse)
async def analyze(
    file: UploadFile = File(...),
    language: str | None = Query(None, description="Optional ISO language code, e.g. en"),
    model_size: str = Query("tiny", description="Whisper model: tiny, base, small, ..."),
) -> AnalyzeResponse:
    if not file.filename:
        raise HTTPException(status_code=400, detail="No filename")

    suffix = Path(file.filename).suffix.lower() or ".wav"
    if suffix not in {".wav", ".flac", ".mp3", ".ogg", ".m4a", ".webm"}:
        raise HTTPException(
            status_code=400,
            detail="Unsupported audio type; try wav, flac, mp3, ogg, m4a, webm",
        )

    started = time.perf_counter()
    data = await file.read()
    if len(data) < 256:
        raise HTTPException(status_code=400, detail="Audio file too small")

    with tempfile.NamedTemporaryFile(delete=False, suffix=suffix) as tmp:
        tmp.write(data)
        tmp_path = Path(tmp.name)

    try:
        lang = language if language else None

        def run_asr() -> object:
            return transcribe(tmp_path, model_size=model_size, language=lang)

        def run_acoustic() -> object:
            return analyze_acoustic(tmp_path)

        asr_result, acoustic_result = await asyncio.gather(
            asyncio.to_thread(run_asr),
            asyncio.to_thread(run_acoustic),
        )

        segments = acoustic_result.segments
        events = acoustic_result.events
        acoustic_summary = build_acoustic_summary(segments, events)
        fused = score_fused(asr_result.text, acoustic_summary)

        duration = max(acoustic_result.duration_seconds, asr_result.duration)
        processing_ms = (time.perf_counter() - started) * 1000.0

        ts_segs = [
            TranscriptSegment(start=a, end=b, text=c) for a, b, c in asr_result.segments
        ]

        return AnalyzeResponse(
            transcript=asr_result.text,
            transcript_segments=ts_segs,
            segments=segments,
            acoustic_events=events,
            acoustic_summary=acoustic_summary,
            fused_summary=fused,
            duration_seconds=float(duration),
            processing_ms=float(round(processing_ms, 2)),
            model_size=model_size,
            disclaimer=DISCLAIMER,
        )
    finally:
        try:
            tmp_path.unlink(missing_ok=True)
        except OSError:
            pass
