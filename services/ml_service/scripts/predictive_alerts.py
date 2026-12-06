#!/usr/bin/env python3
"""
AgriLink Predictive Alerts Engine

Finds the biggest week-on-week mandi price jumps and sends farmers ONE
in-app digest (via the notification service's system.broadcast flow).
Runs daily from scheduler.py after the price refresh; can also be run by hand:
    python -I scripts/predictive_alerts.py
"""
import asyncio
import json
import logging
import os
import sys
import uuid
from datetime import datetime, timezone

import asyncpg
from aiokafka import AIOKafkaProducer

logger = logging.getLogger("predictive-alerts")

TOP_N = 5
MIN_JUMP = 0.10  # 10 %

VOLATILITY_QUERY = '''
    WITH recent AS (
        SELECT cmdt_name, market_name, AVG(modal_price) AS avg_price
        FROM agmarknet_historical
        WHERE rep_date >= CURRENT_DATE - INTERVAL '7 days'
        GROUP BY cmdt_name, market_name
    ),
    prior AS (
        SELECT cmdt_name, market_name, AVG(modal_price) AS avg_price
        FROM agmarknet_historical
        WHERE rep_date >= CURRENT_DATE - INTERVAL '14 days'
          AND rep_date < CURRENT_DATE - INTERVAL '7 days'
        GROUP BY cmdt_name, market_name
    )
    SELECT r.cmdt_name, r.market_name, r.avg_price AS current_avg, p.avg_price AS prior_avg,
           ((r.avg_price - p.avg_price) / p.avg_price) * 100 AS percent_change
    FROM recent r
    JOIN prior p ON r.cmdt_name = p.cmdt_name AND r.market_name = p.market_name
    WHERE p.avg_price > 0 AND ((r.avg_price - p.avg_price) / p.avg_price) > $1
    ORDER BY percent_change DESC
    LIMIT $2
'''


def build_digest(alerts) -> dict | None:
    if not alerts:
        return None
    lines = [
        f"• {a['cmdt_name']} at {a['market_name']}: up {a['percent_change']:.0f}% "
        f"(₹{a['prior_avg']:.0f} → ₹{a['current_avg']:.0f} per quintal)"
        for a in alerts
    ]
    return {
        "targetRole": "farmer",
        "subject": "Mandi prices rising this week",
        "body": "Biggest price rises in Karnataka markets over the last 7 days:\n" + "\n".join(lines),
        "priority": "normal",
    }


async def scan_and_alert(pool=None) -> int:
    """Returns how many price rises were reported."""
    own_pool = pool is None
    if own_pool:
        pool = await asyncpg.create_pool(os.getenv("DATABASE_URL_ML") or os.getenv("DATABASE_URL"))
    try:
        async with pool.acquire() as conn:
            alerts = await conn.fetch(VOLATILITY_QUERY, MIN_JUMP, TOP_N)
    finally:
        if own_pool:
            await pool.close()

    digest = build_digest(alerts)
    if not digest:
        logger.info("No significant price rises this week.")
        return 0

    producer = AIOKafkaProducer(bootstrap_servers=os.getenv("KAFKA_BROKERS", "localhost:9092"))
    await producer.start()
    try:
        event = {
            "eventId": str(uuid.uuid4()),
            "topic": "system.broadcast",
            "source": "ml-service",
            "timestamp": datetime.now(timezone.utc).isoformat(),
            "data": digest,
        }
        await producer.send_and_wait("system.broadcast", json.dumps(event).encode("utf-8"))
    finally:
        await producer.stop()
    logger.info("Price digest sent to farmers (%d markets)", len(alerts))
    return len(alerts)


if __name__ == "__main__":
    sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
    from dotenv import load_dotenv

    load_dotenv(os.path.join(os.path.dirname(__file__), "../../../.env"))
    logging.basicConfig(level=logging.INFO)
    asyncio.run(scan_and_alert())
