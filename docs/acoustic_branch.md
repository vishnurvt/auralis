# Acoustic branch (how it works)

This prototype runs **in parallel** with the transcript branch. It does **not** use the text from Whisper to label audio frames—only the waveform.

## Pipeline

1. **Load** audio as mono **16 kHz** (`librosa`).
2. **Short-time analysis**: 25 ms frames, 10 ms hop (`FRAME_MS` / `HOP_MS` in `acoustic.py`).
3. **Per-frame features** (interpretable, lightweight):
   - **Log-RMS** — energy; drives silence vs. non-silence.
   - **Zero-crossing rate (ZCR)** — rough voicing / frication cue; speech tends to score higher than steady airflow-like noise.
   - **Spectral centroid** — “brightness”; helps separate noisy breath-like energy from more compact speech spectra.
   - **Spectral flatness** — noisiness; breath-like airflow often scores higher than strongly harmonic speech.
4. **Soft scores** for three classes (`silence`, `speech`, `breath_like`), pick argmax, derive **confidence** from margin vs. runner-up.
5. **Temporal median filter** (5 frames) to suppress single-frame label flicker—stabilizes the demo timeline.
6. **Merge** consecutive frames with the same label into `segments[]` with `start` / `end` in seconds.
7. **Cough / gasp heuristic** (optional, demo): short windows where RMS spikes sharply vs. the local median; emitted as `acoustic_events[]` with capped confidence and label `possible_cough`.

## Limitations (by design)

- Rule thresholds are **not** calibrated on clinical data.
- Single-channel clips, unknown microphones, and background noise will shift features.
- “Breath-like” is a **proxy** for moderate-energy, noisy, lower-ZCR intervals—not a physiological breath model.

## Reference inspiration (conceptual)

| Idea | Source (inspiration only) |
|------|---------------------------|
| Windowed feature vectors aligned to a time grid | InhaleSense preparation / feature mindset |
| Low-level **segment timeline** before any downstream “story” | BTS-E biosegment architecture (`wav2bio` + parallel path) |
| Breath-related intervals as **time-bounded** events | SpeechBreathingToolbox onset/offset mentality |

No code or weights were copied from these projects.
