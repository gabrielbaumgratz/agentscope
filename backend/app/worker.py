"""Background worker: `python -m app.worker` (requires AGENTSCOPE_REDIS_URL)."""
import logging
import signal

import redis

from . import models  # noqa: F401
from .config import get_settings
from .db import init_engine
from .queue import RedisQueue
from .services import analysis  # noqa: F401  (register jobs)

log = logging.getLogger("agentscope.worker")


def main() -> None:
    logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(name)s %(message)s")
    url = get_settings().redis_url
    if not url:
        raise SystemExit("AGENTSCOPE_REDIS_URL is not set; jobs already run inline.")
    init_engine()
    queue = RedisQueue(redis.Redis.from_url(url, decode_responses=True))
    running = True

    def stop(*_):
        nonlocal running
        running = False

    signal.signal(signal.SIGINT, stop)
    signal.signal(signal.SIGTERM, stop)
    log.info("worker started")
    while running:
        try:
            queue.work_once(timeout=2)
        except redis.RedisError:
            log.exception("redis error, retrying")
    log.info("worker stopped")


if __name__ == "__main__":
    main()
