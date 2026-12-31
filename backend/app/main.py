
import sys
from pathlib import Path
from contextlib import asynccontextmanager

# Add project root, backend directory, and app directory to sys.path
BASE_DIR = Path(__file__).resolve().parent
ROOT_DIR = BASE_DIR.parent
PROJECT_ROOT = ROOT_DIR.parent

for _p in (str(PROJECT_ROOT), str(ROOT_DIR), str(BASE_DIR)):
    if _p not in sys.path:
        sys.path.insert(0, _p)

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from fastapi.responses import FileResponse, Response

from backend.app.database.connection import init_db
from backend.app.api.endpoints.datasets import router as datasets_router
from backend.app.api.endpoints.ai_chat import router as chat_router
from backend.app.api.endpoints.reports import router as reports_router
from backend.app.api.endpoints.analytics import router as analytics_router
from backend.app.api.endpoints.currency import router as currency_router
from backend.app.api.endpoints.auth import router as auth_router
from backend.app.core.config import HOST, PORT


# Initialize database when application starts
@asynccontextmanager
async def lifespan(app: FastAPI):
    init_db()
    yield


app = FastAPI(
    title="RetailIQ – AI-Powered Retail Sales Analyzer API",
    description="Full-stack retail intelligence platform for sales analysis and RAG QA",
    version="1.0.0",
    lifespan=lifespan
)


# CORS configuration
app.add_middleware(
    CORSMiddleware,
    allow_origin_regex=r"^https?://.*$",
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
    expose_headers=["*"],
)


# Register routers
app.include_router(datasets_router, prefix="/api")
app.include_router(chat_router, prefix="/api")
app.include_router(reports_router, prefix="/api")
app.include_router(analytics_router, prefix="/api")
app.include_router(auth_router, prefix="/api")
app.include_router(currency_router, prefix="/api/currency", tags=["currency"])


# Root endpoint
@app.get("/")
def root():
    return {
        "service": "RetailIQ API",
        "status": "online",
        "docs": "/docs",
        "endpoints": [
            "/api/datasets",
            "/api/datasets/upload",
            "/api/chat/ask",
            "/api/reports/{id}/export"
        ]
    }


# Health check
@app.get("/health")
def health():
    return {
        "status": "healthy",
        "service": "RetailIQ API"
    }


# Static files configuration
static_dir = BASE_DIR / "static"
static_dir.mkdir(parents=True, exist_ok=True)

app.mount(
    "/static",
    StaticFiles(directory=str(static_dir)),
    name="static"
)


# Favicon
@app.get("/favicon.ico")
async def favicon():
    favicon_path = static_dir / "favicon.ico"

    if favicon_path.is_file():
        return FileResponse(favicon_path)

    return Response(status_code=204)


# Run application
if __name__ == "__main__":
    import uvicorn

    # Explicitly configure reload directories and exclude database and cache files
    # to prevent spurious reload interruptions on Windows
    app_target = "backend.app.main:app" if (ROOT_DIR / "backend").exists() else "main:app"
    uvicorn.run(
        app_target,
        host=HOST,
        port=PORT,
        reload=True,
        reload_dirs=[str(BASE_DIR)],
        reload_excludes=[
            "*.db",
            "*.db-*",
            "*.sqlite*",
            "chroma_data/**",
            "data/**",
            "reports/**",
            "*.log",
            "__pycache__/**",
            "venv/**",
            ".venv/**"
        ]
    )
