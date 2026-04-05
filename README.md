# Auralis — Healthcare audio intelligence (demo MVP)

Lean full-stack prototype: **parallel** branches from the same upload — **transcript** (faster-whisper) and **acoustic segmentation** (windowed features + rules) — then **fusion** and a **demo-only** concern score. **Not a medical device**; for architecture and UX demonstration only.

## Architecture

```mermaid
flowchart LR
  subgraph input [Input]
    Audio[Audio_upload]
  end
  subgraph parallel [Parallel_branches]
    ASR[faster_whisper]
    Acoustic[window_features_rules]
  end
  subgraph fuse [Fusion]
    Merge[fusion_service]
    Score[rules_scorer]
  end
  Audio --> ASR
  Audio --> Acoustic
  ASR --> Merge
  Acoustic --> Merge
  Merge --> Score
  Score --> JSON[JSON_API]
```

## Repository layout

| Path | Role |
|------|------|
| `backend/` | FastAPI app, modular services |
| `frontend/` | Next.js (App Router) single-page demo |
| `samples/demo/` | Bundled demo clips (also copied to `frontend/public/demo/`) |
| `docs/sample_response.json` | Example API payload |
| `docs/acoustic_branch.md` | Acoustic pipeline explanation |
| `scripts/generate_demo_audio.py` | Regenerate synthetic WAV demos (no network) |

## Setup

### Backend

```bash
cd backend
python -m venv .venv
# Windows: .venv\Scripts\activate
# macOS/Linux: source .venv/bin/activate
pip install -r requirements.txt
uvicorn app.main:app --reload --host 127.0.0.1 --port 8000
```

Open `http://127.0.0.1:8000/docs` for Swagger.

**First run:** faster-whisper downloads the selected model (default query `model_size=tiny`).

### Frontend

```bash
cd frontend
npm install
npm run dev
```

Open `http://localhost:3000`. The UI calls the API at `http://127.0.0.1:8000` by default. Override with:

```bash
set NEXT_PUBLIC_API_URL=http://127.0.0.1:8000
npm run dev
```

### Tests (acoustic branch only)

```bash
cd backend
pytest
```

## API

- `GET /health` — `{ "ok": true }`
- `POST /analyze` — multipart field `file` (wav/mp3/flac/ogg/webm/m4a). Optional query: `model_size`, `language`.

Example response shape: see [docs/sample_response.json](docs/sample_response.json).

## Demo audio

| File | Description |
|------|-------------|
| `demo_emergency_script.mp3` | Spoken English phrase with triage keywords (generated offline; optional regen via `gTTS` — not required to run the app). |
| `demo_calm_speech.wav` | Synthetic dual-tone “speech-like” pattern + gaps |
| `demo_breath_heavy.wav` | Synthetic broadband noise chunks vs. silence |
| `demo_cough_bursts.wav` | Low noise floor + short high-energy bursts |

Regenerate synthetic WAVs:

```bash
python scripts/generate_demo_audio.py
```

Then copy `samples/demo/*` into `frontend/public/demo/` if you change them.

## Assumptions

- English-first ASR; other languages may work with Whisper but are untested here.
- 16 kHz mono internal pipeline for acoustics.
- No authentication, no PHI handling, no HIPAA posture — **local demo only**.

## Future work

- Optional cloud ASR backend behind the same `transcription` interface.
- Learned or calibrated breath/cough models; per-device normalization.
- Real triage integration, audit logging, and formal safety / regulatory path if ever productized.

## License

Prototype code for demonstration; third-party libraries under their respective licenses.
