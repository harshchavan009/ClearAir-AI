"""Background ingestion & alert scheduler running safely inside FastAPI lifespan."""

from __future__ import annotations

import asyncio
from contextlib import suppress
from typing import Optional

from app.config import get_settings
from app.database import SessionLocal
from app.services.alerts import evaluate_saved_locations_job


class IngestionScheduler:
    def __init__(self) -> None:
        self._task: Optional[asyncio.Task] = None
        self._stop_event: Optional[asyncio.Event] = None

    async def _run_loop(self) -> None:
        interval_sec = max(60, get_settings().ingestion_interval_minutes * 60)
        assert self._stop_event is not None
        while not self._stop_event.is_set():
            try:
                await evaluate_saved_locations_job(SessionLocal)
            except Exception:
                pass
            try:
                await asyncio.wait_for(self._stop_event.wait(), timeout=interval_sec)
            except asyncio.TimeoutError:
                continue

    def start(self) -> None:
        if self._task is None:
            self._stop_event = asyncio.Event()
            self._task = asyncio.create_task(self._run_loop())

    async def stop(self) -> None:
        if self._stop_event is not None:
            self._stop_event.set()
        if self._task is not None:
            self._task.cancel()
            with suppress(asyncio.CancelledError):
                await self._task
            self._task = None
            self._stop_event = None


scheduler = IngestionScheduler()
