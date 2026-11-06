"""Background jobs. Redis list queue in production, inline execution when Redis is absent."""
import json
import logging
from collections.abc import Callable
from typing import Any

from .config import get_settings

log = logging.getLogger("agentscope.queue")
QUEUE_KEY = "agentscope:jobs"

Handler = Callable[[dict[str, Any]], None]
HANDLERS: dict[str, Handler] = {}


def job(name: str):
    def deco(fn: Handler) -> Handler:
        HANDLERS[name] = fn
        return fn

    return deco


def run_job(name: str, payload: dict[str, Any]) -> None:
    handler = HANDLERS.get(name)
    if handler is None:
        log.error("unknown job %s", name)
        return
    try:
        handler(payload)
    except Exception:  # a failing job must never break the caller
        log.exception("job %s failed", name)


class InlineQueue:
    def enqueue(self, name: str, payload: dict[str, Any]) -> None:
        run_job(name, payload)


class RedisQueue:
    def __init__(self, client):
        self.client = client

    def enqueue(self, name: str, payload: dict[str, Any]) -> None:
        try:
            self.client.rpush(QUEUE_KEY, json.dumps({"job": name, "payload": payload}))
        except Exception:
            log.exception("redis unavailable, running job inline")
            run_job(name, payload)

    def work_once(self, timeout: int = 5) -> bool:
        item = self.client.blpop(QUEUE_KEY, timeout=timeout)
        if not item:
            return False
        data = json.loads(item[1])
        run_job(data["job"], data["payload"])
        return True


_queue: InlineQueue | RedisQueue | None = None


def get_queue() -> InlineQueue | RedisQueue:
    global _queue
    if _queue is None:
        url = get_settings().redis_url
        if url:
            import redis

            _queue = RedisQueue(redis.Redis.from_url(url, decode_responses=True))
        else:
            _queue = InlineQueue()
    return _queue


def set_queue(q: InlineQueue | RedisQueue | None) -> None:
    global _queue
    _queue = q
