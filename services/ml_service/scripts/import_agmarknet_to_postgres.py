"""
One-time seed of agmarknet_historical from the bundled history
(data/full_agmarknet_data_with_ids.json, Karnataka 2022–2026, monthly,
district level). Safe to re-run: existing rows are left alone.

    python -I services/ml_service/scripts/import_agmarknet_to_postgres.py

Daily prices after that come from mandi_feed.py (scheduled in the service).
"""
import asyncio
import json
import os
import sys
from datetime import datetime

ML_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, ML_DIR)

from dotenv import load_dotenv  # noqa: E402

load_dotenv(os.path.join(ML_DIR, "../../.env"))

import db  # noqa: E402

DATA_FILE = os.path.join(ML_DIR, "data", "full_agmarknet_data_with_ids.json")
BATCH = 2000


def _num(v, cast=float, default=None):
    try:
        return cast(v)
    except (TypeError, ValueError):
        return default


def to_row(p: dict):
    try:
        rep_date = datetime.strptime(p["rep_date"], "%d-%m-%Y").date()
    except (KeyError, ValueError):
        return None
    price = _num(p.get("model_price_wt"))
    cmdt_id = _num(p.get("commodity_id"), int)
    district_id = _num(p.get("district_id"), int)
    if not price or price <= 0 or cmdt_id is None or district_id is None:
        return None
    return (
        rep_date,
        p.get("cmdt_name") or p.get("commodity"),
        cmdt_id,
        p.get("market_name") or p.get("market"),
        _num(p.get("market_id"), int, 0),  # 0 = district-level figure
        p.get("district_name") or p.get("district"),
        district_id,
        _num(p.get("group_id"), int),
        price,
        _num(p.get("cumm_arr") or p.get("arrival_wt")),
    )


async def import_data():
    if not (os.getenv("DATABASE_URL_ML") or os.getenv("DATABASE_URL")):
        sys.exit("DATABASE_URL_ML is not set")
    if not os.path.exists(DATA_FILE):
        sys.exit(f"Data file not found: {DATA_FILE}")

    await db.init_db()  # creates the table and its unique index
    pool = db.get_pool()

    with open(DATA_FILE) as f:
        data = json.load(f)
    rows = [r for r in map(to_row, data) if r]
    print(f"Loaded {len(data)} records, {len(rows)} usable. Inserting…")

    async with pool.acquire() as conn:
        for i in range(0, len(rows), BATCH):
            await conn.executemany(
                """
                INSERT INTO agmarknet_historical (
                    rep_date, cmdt_name, cmdt_id, market_name, market_id,
                    district_name, district_id, group_id, modal_price, arrival_qty
                )
                VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
                ON CONFLICT (rep_date, cmdt_id, district_id, market_id) DO NOTHING
                """,
                rows[i:i + BATCH],
            )
            print(f"  {min(i + BATCH, len(rows))}/{len(rows)}")
        total = await conn.fetchval("SELECT COUNT(*) FROM agmarknet_historical")
    print(f"Done. agmarknet_historical now has {total} rows.")
    await db.close_db()


if __name__ == "__main__":
    asyncio.run(import_data())
