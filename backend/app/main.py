"""FastAPI entrypoint for Auralis demo backend."""

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.api.routes import router

app = FastAPI(
    title="Auralis",
    description="Healthcare audio intelligence demo API (non-clinical).",
    version="0.1.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:3000",
        "http://127.0.0.1:3000",
        "https://auralis-dusky-six.vercel.app",
        "https://auralis-lmki9mgz0-vishnurvt-projects.vercel.app",
        "https://auralis-git-main-vishnurvt-projects.vercel.app",
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(router)


@app.get("/")
def root() -> dict:
    return {"service": "auralis", "docs": "/docs"}
