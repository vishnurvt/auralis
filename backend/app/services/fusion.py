"""Fuse ASR output with acoustic segments into summaries."""

from app.models.schemas import AcousticEvent, AcousticSummary, Segment


def build_acoustic_summary(
    segments: list[Segment],
    events: list[AcousticEvent],
    *,
    long_pause_threshold_sec: float = 0.45,
) -> AcousticSummary:
    speech_dur = sum(s.end - s.start for s in segments if s.label == "speech")
    silence_dur = sum(s.end - s.start for s in segments if s.label == "silence")
    breath_count = sum(1 for s in segments if s.label == "breath_like")
    long_pauses = sum(
        1 for s in segments if s.label == "silence" and (s.end - s.start) >= long_pause_threshold_sec
    )

    if silence_dur > 1e-6:
        ratio = speech_dur / silence_dur
    else:
        ratio = speech_dur if speech_dur > 0 else 0.0

    # Demo heuristic: many breath-like segments, long pauses, or cough events
    distress = (
        breath_count >= 3
        or long_pauses >= 2
        or len([e for e in events if e.label == "possible_cough"]) >= 2
        or (breath_count >= 2 and long_pauses >= 1)
    )

    return AcousticSummary(
        long_pause_count=long_pauses,
        breath_like_segment_count=breath_count,
        speech_to_pause_ratio=float(round(ratio, 3)),
        possible_respiratory_distress_signal=distress,
    )
