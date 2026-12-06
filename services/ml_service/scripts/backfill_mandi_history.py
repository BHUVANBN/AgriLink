"""
Fill gaps in agmarknet_historical from data.gov.in's historical daily prices.

The daily refresh only sees *today*, so any day the service was down (or
before it was set up) stays empty. This walks a date range day by day and
skips days that already have rows, so it can be stopped and re-run.

    # inside the ml-service container (needs DATA_GOV_IN_API_KEY, DATABASE_URL_ML)
    python -I scripts/backfill_mandi_history.py                 # from the day after the last stored date
    python -I scripts/backfill_mandi_history.py --from 2026-03-21 --to 2026-12-06

The public sample key returns only 10 rows a page (~90 requests a day of
data); a personal key (free on data.gov.in) returns 1000, so it's far faster.
"""
import argparse
import asyncio
import os
import sys
from datetime import date, datetime, timedelta

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

import asyncpg  # noqa: E402
import httpx  # noqa: E402

from mandi_feed import fetch_day, parse_records, store_rows, _get_catalogue  # noqa: E402


def _day(s: str) -> date:
    return datetime.strptime(s, "%Y-%m-%d").date()


async def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--from", dest="start", type=_day)
    ap.add_argument("--to", dest="end", type=_day, default=date.today() - timedelta(days=1))
    args = ap.parse_args()

    api_key = os.getenv("DATA_GOV_IN_API_KEY")
    dsn = os.getenv("DATABASE_URL_ML") or os.getenv("DATABASE_URL")
    if not api_key or not dsn:
        sys.exit("DATA_GOV_IN_API_KEY and DATABASE_URL_ML must be set")

    pool = await asyncpg.create_pool(dsn, min_size=1, max_size=2)
    try:
        async with pool.acquire() as conn:
            have = {r["rep_date"] for r in await conn.fetch(
                "SELECT DISTINCT rep_date FROM agmarknet_historical WHERE rep_date BETWEEN $1 AND $2",
                args.start or date(2000, 1, 1), args.end,
            )}
            start = args.start
            if start is None:
                # Day after the last stored date before the range end
                last = await conn.fetchval(
                    "SELECT MAX(rep_date) FROM agmarknet_historical WHERE rep_date <= $1", args.end)
                start = (last + timedelta(days=1)) if last else args.end

        catalogue = _get_catalogue()
        headers = {"User-Agent": "AgriLink/1.0 (mandi price backfill)", "Accept": "application/json"}
        stored_total, failed = 0, []
        async with httpx.AsyncClient(timeout=httpx.Timeout(60, connect=15), headers=headers) as client:
            d = start
            while d <= args.end:
                if d in have:
                    d += timedelta(days=1)
                    continue
                records = await fetch_day(client, api_key, d)
                if records is None:
                    failed.append(d)
                    print(f"{d}: FAILED (will be retried on the next run)", flush=True)
                else:
                    rows, skipped = parse_records(records, catalogue)
                    await store_rows(pool, rows)
                    stored_total += len(rows)
                    print(f"{d}: {len(records)} raw rows, {len(rows)} stored, {skipped} unmatched", flush=True)
                d += timedelta(days=1)
        print(f"Done: {stored_total} rows stored from {start} to {args.end}; {len(failed)} day(s) failed", flush=True)
    finally:
        await pool.close()


if __name__ == "__main__":
    asyncio.run(main())
