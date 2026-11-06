"""FastAPI application factory."""
import logging
import time
import uuid
from contextlib import asynccontextmanager

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from . import models  # noqa: F401  (register tables)
from .config import get_settings
from .db import Base, get_engine, init_engine
from .routers import auth, ingest, insights, projects, traces
from .services import analysis  # noqa: F401  (register jobs)

log = logging.getLogger("agentscope")


def create_app() -> FastAPI:
    settings = get_settings()
    logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(name)s %(message)s")

    @asynccontextmanager
    async def lifespan(_: FastAPI):
        init_engine()
        if settings.auto_create_tables:
            Base.metadata.create_all(get_engine())
        yield

    app = FastAPI(
        title="AgentScope API",
        version="0.1.0",
        description="Observability for AI agents: traces, costs, loops, evals, replay.",
        lifespan=lifespan,
    )
    app.add_middleware(
        CORSMiddleware,
        allow_origins=settings.cors_origins,
        allow_methods=["*"],
        allow_headers=["*"],
        expose_headers=["X-Request-ID"],
    )

    @app.middleware("http")
    async def guard(request: Request, call_next):
        rid = request.headers.get("x-request-id") or uuid.uuid4().hex[:12]
        length = request.headers.get("content-length")
        if length and length.isdigit() and int(length) > settings.max_body_bytes:
            return JSONResponse({"detail": "Payload too large"}, status_code=413)
        start = time.perf_counter()
        try:
            response = await call_next(request)
        except Exception:
            log.exception("unhandled error rid=%s %s %s", rid, request.method, request.url.path)
            response = JSONResponse(
                {"detail": "Internal server error", "request_id": rid}, status_code=500
            )
        response.headers["X-Request-ID"] = rid
        log.info("%s %s -> %s %.1fms rid=%s", request.method, request.url.path,
                 response.status_code, (time.perf_counter() - start) * 1000, rid)
        return response

    @app.get("/healthz", tags=["meta"])
    def healthz():
        return {"status": "ok"}

    for r in (auth.router, projects.router, ingest.router, traces.router, insights.router):
        app.include_router(r)

    if settings.otel_enabled:
        from .telemetry import instrument

        instrument(app)
    return app


app = create_app()
