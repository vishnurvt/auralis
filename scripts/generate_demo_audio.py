"""Generate synthetic demo WAVs (no network). Run from repo root: python scripts/generate_demo_audio.py"""

from pathlib import Path

import numpy as np
import soundfile as sf

SR = 16_000
ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "samples" / "demo"


def write(name: str, y: np.ndarray) -> None:
    OUT.mkdir(parents=True, exist_ok=True)
    sf.write(str(OUT / name), y.astype(np.float32), SR, subtype="PCM_16")


def main() -> None:
    # Steady "speech-like" energy: voiced-like tone + short gaps
    t = np.linspace(0, 8.0, int(SR * 8), endpoint=False)
    y_calm = np.zeros_like(t)
    for start, end in [(0, 1.2), (1.5, 2.8), (3.0, 4.5), (5.0, 6.2), (6.5, 7.5)]:
        mask = (t >= start) & (t < end)
        y_calm[mask] = 0.12 * np.sin(2 * np.pi * 180 * t[mask])
        y_calm[mask] += 0.04 * np.sin(2 * np.pi * 370 * t[mask])
    write("demo_calm_speech.wav", y_calm)

    # Breath-heavy: broadband noise chunks vs silence
    rng = np.random.default_rng(7)
    y_breath = np.zeros(int(SR * 7))
    chunks = [(0.2, 1.1), (1.4, 2.3), (2.8, 3.9), (4.2, 5.0), (5.3, 6.2)]
    for a, b in chunks:
        i0, i1 = int(a * SR), int(b * SR)
        y_breath[i0:i1] = rng.standard_normal(i1 - i0).astype(np.float32) * 0.06
    write("demo_breath_heavy.wav", y_breath)

    # Short bursts (cough-like RMS spikes) + low background
    y_cough = rng.standard_normal(int(SR * 5)).astype(np.float32) * 0.004
    for center in [1.0, 2.8]:
        c = int(center * SR)
        w = int(0.08 * SR)
        burst = rng.standard_normal(2 * w).astype(np.float32)
        burst *= np.hanning(2 * w).astype(np.float32) * 0.85
        y_cough[c - w : c + w] += burst
    write("demo_cough_bursts.wav", y_cough)

    print("Wrote:", OUT)


if __name__ == "__main__":
    main()
