"""Independent tests for the acoustic branch (no ASR)."""

import tempfile
from pathlib import Path

import numpy as np
import soundfile as sf

from app.services.acoustic import SR, analyze_acoustic


def _write_wav(path: Path, y: np.ndarray) -> None:
    sf.write(str(path), y, SR, subtype="PCM_16")


def test_mostly_silence_is_silence_dominant():
    y = np.random.randn(SR * 2).astype(np.float32) * 0.002
    with tempfile.NamedTemporaryFile(suffix=".wav", delete=False) as f:
        p = Path(f.name)
    try:
        _write_wav(p, y)
        r = analyze_acoustic(p)
        silence_dur = sum(s.end - s.start for s in r.segments if s.label == "silence")
        assert silence_dur / r.duration_seconds > 0.45
    finally:
        p.unlink(missing_ok=True)


def test_tonal_signal_has_speech_or_non_silence():
    t = np.linspace(0, 1.5, int(SR * 1.5), endpoint=False)
    y = 0.3 * np.sin(2 * np.pi * 220 * t).astype(np.float32)
    with tempfile.NamedTemporaryFile(suffix=".wav", delete=False) as f:
        p = Path(f.name)
    try:
        _write_wav(p, y)
        r = analyze_acoustic(p)
        non_silence = sum(s.end - s.start for s in r.segments if s.label != "silence")
        assert non_silence > 0.2
    finally:
        p.unlink(missing_ok=True)


def test_broadband_noise_has_segments():
    rng = np.random.default_rng(42)
    y = rng.standard_normal(int(SR * 1.0)).astype(np.float32) * 0.08
    with tempfile.NamedTemporaryFile(suffix=".wav", delete=False) as f:
        p = Path(f.name)
    try:
        _write_wav(p, y)
        r = analyze_acoustic(p)
        assert len(r.segments) >= 1
        assert r.duration_seconds > 0.9
    finally:
        p.unlink(missing_ok=True)
