"""
Rules-based demo concern scoring. Not clinical guidance.
"""

from __future__ import annotations

import re
from typing import Literal

from app.models.schemas import AcousticSummary, FusedSummary

# Phrases that increase concern weight (case-insensitive)
TEXT_CUE_PATTERNS = [
    r"can'?t breathe",
    r"cannot breathe",
    r"chest pain",
    r"choking",
    r"help me",
    r"911",
    r"emergency",
    r"overdose",
    r"unconscious",
    r"not breathing",
    r"gasping",
    r"wheezing",
    r"severe pain",
    r"heart attack",
    r"stroke",
]

ConcernLevel = Literal["low", "moderate", "high"]


def _match_text_cues(transcript: str) -> list[str]:
    t = transcript.lower()
    found: list[str] = []
    for pat in TEXT_CUE_PATTERNS:
        if re.search(pat, t):
            found.append(f"Transcript matched pattern: {pat}")
    return found


def _audio_cues(acoustic: AcousticSummary, transcript_empty: bool) -> list[str]:
    cues: list[str] = []
    if acoustic.possible_respiratory_distress_signal:
        cues.append("Acoustic summary flagged possible respiratory distress (demo heuristic).")
    if acoustic.breath_like_segment_count >= 2:
        cues.append(f"Multiple breath-like segments ({acoustic.breath_like_segment_count}).")
    if acoustic.long_pause_count >= 1:
        cues.append(f"Long pauses detected ({acoustic.long_pause_count}).")
    if transcript_empty and acoustic.speech_to_pause_ratio < 0.3:
        cues.append("Little transcribed speech relative to silence.")
    return cues


def score_fused(
    transcript: str,
    acoustic: AcousticSummary,
) -> FusedSummary:
    text_cues = _match_text_cues(transcript)
    empty = len(transcript.strip()) < 3
    audio_cues = _audio_cues(acoustic, empty)

    score = 0
    score += min(4, len(text_cues) * 2)
    if acoustic.possible_respiratory_distress_signal:
        score += 2
    score += min(2, acoustic.breath_like_segment_count // 2)
    score += min(2, acoustic.long_pause_count)

    if score >= 5:
        level: ConcernLevel = "high"
    elif score >= 2:
        level = "moderate"
    else:
        level = "low"

    clinical_bullets: list[str] = []
    if text_cues:
        for c in text_cues[:5]:
            clinical_bullets.append(c.replace("Transcript matched pattern: ", "Demo keyword match: "))
    else:
        clinical_bullets.append("No demo keyword hits in transcript.")

    audio_bullets = audio_cues if audio_cues else ["No strong acoustic demo flags."]

    return FusedSummary(
        clinical_text_cues=clinical_bullets[:4],
        audio_cues=audio_bullets[:6],
        overall_concern_level=level,
    )
