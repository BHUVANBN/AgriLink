"""
Background jobs, started from the ML service's lifespan (main.py).

  • 19:30 IST daily — pull today's Karnataka mandi prices from data.gov.in
  • right after     — send farmers a digest of the week's biggest price rises

Uvicorn runs several workers, each with its own scheduler, so every job
takes a short Valkey lock first and only one worker actually runs it.
ML_RUN_SCHEDULER=false turns the scheduler off entirely.
"""
import logging
import os

from apscheduler.schedulers.asyncio import AsyncIOScheduler
from apscheduler.triggers.cron import CronTrigger

from db import get_pool
from mandi_feed import refresh_mandi_prices
from scripts.predictive_alerts import scan_and_alert

logger = logging.getLogger("scheduler")


async def _acquire(job: str, ttl: int = 3 * 3600) -> bool:
    """One run per job per window across workers/replicas (Valkey SET NX)."""
    url = os.getenv("REDIS_URL")
    if not url:
        return True
    try:
        import redis.asyncio as aioredis

        client = aioredis.from_url(url)
        try:
            return bool(await client.set(f"ml:job:{job}", os.getpid(), nx=True, ex=ttl))
        finally:
            await client.aclose()
    except Exception as e:  # Valkey down: better to run than to never run
        logger.warning("Job lock unavailable (%s) — running %s anyway", e, job)
        return True


async def daily_prices_job():
    if not await _acquire("daily-prices"):
        logger.info("daily-prices already handled by another worker")
        return
    try:
        pool = get_pool()
    except Exception:
        logger.error("Database not initialised — skipping price jobs")
        return
    try:
        result = await refresh_mandi_prices(pool)
        logger.info("Mandi refresh finished: %s", result)
    except Exception as e:
        logger.error("Mandi refresh failed: %s", e)
    try:
        await scan_and_alert(pool)
    except Exception as e:
        logger.error("Price alert digest failed: %s", e)


def start_scheduler() -> AsyncIOScheduler | None:
    if os.getenv("ML_RUN_SCHEDULER", "true").lower() == "false":
        logger.info("Scheduler disabled (ML_RUN_SCHEDULER=false)")
        return None
    scheduler = AsyncIOScheduler(timezone="Asia/Kolkata")
    # data.gov.in publishes the day's arrivals through the afternoon
    scheduler.add_job(daily_prices_job, CronTrigger(hour=19, minute=30), id="daily-prices",
                      max_instances=1, coalesce=True, misfire_grace_time=3600)
    scheduler.start()
    logger.info("Scheduler started (daily mandi refresh 19:30 IST)")
    return scheduler
