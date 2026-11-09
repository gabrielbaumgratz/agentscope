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


class BodyLimit:
    """Pure-ASGI body size cap. Content-Length is checked up front; chunked bodies are counted
    as they stream in, so a client cannot bypass the limit by omitting the header."""

    def __init__(self, app, max_bytes):
        self.app, self.max_bytes = app, max_bytes

    async def _reject(self, send):
        body = b'{"detail":"Payload too large"}'
        await send({"type": "http.response.start", "status": 413,
                    "headers": [(b"content-type", b"application/json"), (b"content-length", str(len(body)).encode())]})
        await send({"type": "http.response.body", "body": body})

    async def __call__(self, scope, receive, send):
        if scope["type"] != "http":
            return await self.app(scope, receive, send)
        limit = self.max_bytes()
        length = dict(scope["headers"]).get(b"content-length")
        if length and length.isdigit() and int(length) > limit:
            return await self._reject(send)
        total, exceeded, answered = 0, False, False

        async def limited_receive():
            nonlocal total, exceeded
            msg = await receive()
            if msg["type"] == "http.request" and not exceeded:
                total += len(msg.get("body", b""))
                if total > limit:
                    # Stop feeding bytes. (Raising here would be turned into a 400 by FastAPI's
                    # body parsing.) The app sees an ended body; its reply is replaced below.
                    exceeded = True
                    return {"type": "http.request", "body": b"", "more_body": False}
            if exceeded:
                return {"type": "http.request", "body": b"", "more_body": False}
            return msg

        async def guarded_send(msg):
            nonlocal answered
            if not exceeded:
                return await send(msg)
            if not answered:
                answered = True
                await self._reject(send)  # one 413, whatever the app tried to answer

        await self.app(scope, limited_receive, guarded_send)


SECURITY_HEADERS = {
    "X-Content-Type-Options": "nosniff",
    "X-Frame-Options": "DENY",
    "Referrer-Policy": "no-referrer",
    "Permissions-Policy": "camera=(), microphone=(), geolocation=()",
}


def _secure(response, request: Request):
    for k, v in SECURITY_HEADERS.items():
        response.headers.setdefault(k, v)
    if request.url.path.startswith("/v1/"):
        response.headers["Cache-Control"] = "no-store"  # authenticated data must not be cached
    return response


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
        # NUL is never legitimate in a path/query and PostgreSQL rejects it (would be a 500)
        if "%00" in request.url.query.lower() or "%00" in request.scope.get("raw_path", b"").decode("latin-1").lower():
            return _secure(JSONResponse({"detail": "Invalid characters in request"}, status_code=400), request)
        start = time.perf_counter()
        try:
            response = await call_next(request)
        except Exception:
            log.exception("unhandled error rid=%s %s %s", rid, request.method, request.url.path)
            response = JSONResponse({"detail": "Internal server error", "request_id": rid}, status_code=500)
        response.headers["X-Request-ID"] = rid
        _secure(response, request)
        log.info("%s %s -> %s %.1fms rid=%s", request.method, request.url.path,
                 response.status_code, (time.perf_counter() - start) * 1000, rid)
        return response

    # Outermost: enforces the body cap on the bytes actually received (chunked uploads included).
    app.add_middleware(BodyLimit, max_bytes=lambda: settings.max_body_bytes)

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
