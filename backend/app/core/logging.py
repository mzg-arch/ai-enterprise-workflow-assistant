"""Basic application logging.

Configures the standard library `logging` module once at startup. Every module
gets its logger with `logging.getLogger(__name__)`, so log lines show where
they came from (e.g. `app.main`). Structured/JSON logging can replace the
formatter later without touching call sites.
"""

import logging.config

from app.core.config import LogLevel

LOG_FORMAT = "%(asctime)s | %(levelname)-8s | %(name)s | %(message)s"


def configure_logging(level: LogLevel) -> None:
    logging.config.dictConfig(
        {
            "version": 1,
            # Keep loggers created by libraries (e.g. uvicorn) working.
            "disable_existing_loggers": False,
            "formatters": {"default": {"format": LOG_FORMAT}},
            "handlers": {
                "console": {
                    "class": "logging.StreamHandler",
                    "formatter": "default",
                    "stream": "ext://sys.stdout",
                }
            },
            "loggers": {
                "app": {"handlers": ["console"], "level": level, "propagate": False},
            },
        }
    )
