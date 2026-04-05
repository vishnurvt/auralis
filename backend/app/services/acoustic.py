"""
Lightweight acoustic segmentation: windowed features + rule-based labels.

Inspired conceptually by InhaleSense (windowed features), BTS-E (segment-first),
and SpeechBreathingToolbox (time-bounded breath-like intervals).
"""

from __future__ import annotations

from dataclasses import dataclass
from pathlib import Path
from typing import Literal

import librosa
import numpy as np
from scipy.ndimage import median_filter

from app.models.schemas import AcousticEvent, Segment

# Tunable framing (single place)
SR = 16_000
FRAME_MS = 25
HOP_MS = 10
FRAME_LEN = int(SR * FRAME_MS / 1000)
HOP_LEN = int(SR * HOP_MS / 1000)

# Pause considered "long" for summary stats (seconds)
LONG_PAUSE_SEC = 0.45

# Cough-like burst: max duration (seconds), RMS spike vs local median
COUGH_MAX_DUR_SEC = 0.25
COUGH_RMS_RATIO = 4.0

Label = Literal["speech", "silence", "breath_like", "possible_cough"]


@dataclass
class AcousticAnalysisResult:
    segments: list[Segment]
    events: list[AcousticEvent]
    duration_seconds: float


def load_mono_16k(path: Path) -> tuple[np.ndarray, float]:
    y, _ = librosa.load(str(path), sr=SR, mono=True)
    dur = float(librosa.get_duration(y=y, sr=SR))
    return y.astype(np.float32), dur


def _frame_features(y: np.ndarray) -> tuple[np.ndarray, np.ndarray, np.ndarray, np.ndarray]:
    """Per-frame RMS, ZCR, spectral centroid (Hz), spectral flatness."""
    rms = librosa.feature.rms(y=y, frame_length=FRAME_LEN, hop_length=HOP_LEN)[0]
    zcr = librosa.feature.zero_crossing_rate(y, frame_length=FRAME_LEN, hop_length=HOP_LEN)[0]
    cent = librosa.feature.spectral_centroid(y=y, sr=SR, n_fft=FRAME_LEN, hop_length=HOP_LEN)[0]
    flat = librosa.feature.spectral_flatness(y=y, n_fft=FRAME_LEN, hop_length=HOP_LEN)[0]
    return rms, zcr, cent, flat


def _classify_frames(
    rms: np.ndarray,
    zcr: np.ndarray,
    cent: np.ndarray,
    flat: np.ndarray,
) -> tuple[np.ndarray, np.ndarray]:
    """
    Return per-frame label index (0=silence, 1=speech, 2=breath_like) and confidence [0,1].
    Uses soft scores; confidence = margin between best and second-best / normalized.
    """
    eps = 1e-10
    log_rms = np.log10(rms + eps)
    med = float(np.median(log_rms))
    # Adaptive noise floor: slightly above median of log energy
    silence_floor = med - 0.15

    n = len(rms)
    labels = np.zeros(n, dtype=np.int32)
    conf = np.zeros(n, dtype=np.float64)

    # Normalized features for scoring
    zcr_n = zcr / (np.percentile(zcr, 90) + eps)
    flat_n = flat / (np.percentile(flat, 90) + eps)
    cent_k = cent / 1000.0

    for i in range(n):
        lr = float(log_rms[i])
        z = float(zcr_n[i])
        f = float(flat_n[i])
        c = float(cent_k[i])

        # Three-class soft scores
        s_silence = 1.0 if lr < silence_floor else max(0.0, 1.0 - (lr - silence_floor) * 3.0)
        # Speech: higher ZCR and/or centroid in typical speech band (~0.2–3.5 kHz scaled)
        voiced = 1.0 if (0.15 < c < 4.0) else 0.4
        s_speech = (0.5 * min(1.0, z * 1.2) + 0.5 * voiced) * min(1.0, max(0.0, lr - silence_floor + 0.2) * 2.0)
        # Breath-like: airflow / noise: moderate energy, lower ZCR than fricatives, higher flatness
        s_breath = min(1.0, max(0.0, lr - silence_floor + 0.1) * 2.0) * (0.6 * min(1.0, f * 1.5) + 0.4 * (1.0 - min(1.0, z)))

        scores = np.array([s_silence, s_speech, s_breath], dtype=np.float64)
        order = np.argsort(scores)
        best = int(order[-1])
        second = float(scores[order[-2]])
        top = float(scores[best])
        margin = top - second
        labels[i] = best
        conf[i] = float(np.clip(margin / (top + 0.05), 0.0, 1.0))

    return labels, conf


def _label_name(idx: int) -> str:
    return ("silence", "speech", "breath_like")[idx]


def _merge_segments(
    frame_labels: np.ndarray,
    frame_conf: np.ndarray,
    n_frames: int,
) -> list[Segment]:
    """Merge consecutive frames with the same class into segments."""
    if n_frames == 0:
        return []
    times = librosa.frames_to_time(np.arange(n_frames), sr=SR, hop_length=HOP_LEN)
    segs: list[Segment] = []
    cur = int(frame_labels[0])
    start_i = 0
    confs: list[float] = [float(frame_conf[0])]

    for i in range(1, n_frames):
        if int(frame_labels[i]) != cur:
            t0 = float(times[start_i])
            t1 = float(times[i - 1]) + FRAME_LEN / SR
            segs.append(
                Segment(
                    start=t0,
                    end=t1,
                    label=_label_name(cur),
                    confidence=float(np.mean(confs)),
                )
            )
            cur = int(frame_labels[i])
            start_i = i
            confs = [float(frame_conf[i])]
        else:
            confs.append(float(frame_conf[i]))
    t0 = float(times[start_i])
    t1 = float(times[-1]) + FRAME_LEN / SR
    segs.append(
        Segment(
            start=t0,
            end=t1,
            label=_label_name(cur),
            confidence=float(np.mean(confs)),
        )
    )
    return segs


def _detect_cough_bursts(rms: np.ndarray) -> list[AcousticEvent]:
    """
    Heuristic: short high-RMS bursts vs local median. Demo-only; low confidence cap.
    """
    if len(rms) < 3:
        return []
    med = float(np.median(rms) + 1e-10)
    times = librosa.frames_to_time(np.arange(len(rms)), sr=SR, hop_length=HOP_LEN)
    max_frames = max(1, int(COUGH_MAX_DUR_SEC * SR / HOP_LEN))
    events: list[AcousticEvent] = []
    i = 0
    while i < len(rms):
        if rms[i] > COUGH_RMS_RATIO * med:
            j = i
            while j < len(rms) and j - i < max_frames and rms[j] > 2.0 * med:
                j += 1
            dur = float(times[min(j, len(times) - 1)] - times[i] + FRAME_LEN / SR)
            if dur <= COUGH_MAX_DUR_SEC * 1.2:
                conf = float(np.clip(0.35 + 0.2 * min(rms[i] / (COUGH_RMS_RATIO * med), 2.0), 0.0, 0.55))
                events.append(
                    AcousticEvent(
                        start=float(times[i]),
                        end=float(times[min(j - 1, len(times) - 1)]) + FRAME_LEN / SR,
                        label="possible_cough",
                        confidence=conf,
                    )
                )
            i = j if j > i else i + 1
        else:
            i += 1
    return events


def analyze_acoustic(audio_path: Path) -> AcousticAnalysisResult:
    y, duration = load_mono_16k(audio_path)
    if len(y) < FRAME_LEN:
        return AcousticAnalysisResult(
            segments=[
                Segment(start=0.0, end=max(duration, 0.01), label="silence", confidence=0.5)
            ],
            events=[],
            duration_seconds=duration,
        )

    rms, zcr, cent, flat = _frame_features(y)
    n = min(len(rms), len(zcr), len(cent), len(flat))
    rms, zcr, cent, flat = rms[:n], zcr[:n], cent[:n], flat[:n]

    labels, conf = _classify_frames(rms, zcr, cent, flat)
    # Short temporal median to reduce single-frame flicker (demo stability)
    labels = median_filter(labels.astype(np.float64), size=5).astype(np.int32)
    segments = _merge_segments(labels, conf, n)
    events = _detect_cough_bursts(rms)

    return AcousticAnalysisResult(segments=segments, events=events, duration_seconds=duration)
