"""
Daily mandi prices for Karnataka from data.gov.in (free).

The old api.agmarknet.gov.in endpoint was retired, so price history is now
kept up to date from the Open Government Data platform's
"Current Daily Price of Various Commodities from Various Markets (Mandi)"
dataset. It only carries the latest day, so this job runs daily and appends
to agmarknet_historical (seeded once from the bundled history with
scripts/import_agmarknet_to_postgres.py).

Free API key: https://data.gov.in → sign up → My Account → API key.
Set DATA_GOV_IN_API_KEY. Without it the job logs and does nothing.
"""
from __future__ import annotations

import json
import logging
import os
import re
from datetime import datetime
from typing import Optional

logger = logging.getLogger("mandi-feed")

RESOURCE_ID = os.getenv("DATA_GOV_IN_RESOURCE_ID", "9ef84268-d588-465a-a308-a864a43d0070")
API_URL = f"https://api.data.gov.in/resource/{RESOURCE_ID}"
STATE = "Karnataka"
PAGE_SIZE = 1000
MAX_PAGES = 300  # sample key: 10 rows/page

_BASE_DIR = os.path.dirname(os.path.abspath(__file__))


def _norm(name: str) -> str:
    s = (name or "").lower()
    s = re.sub(r"\bapmc\b|\bmarket\b|\byard\b", "", s)
    return re.sub(r"[^a-z0-9]", "", s)


class _Catalogue:
    """Maps data.gov.in names onto the Agmarknet IDs used in data.json."""

    def __init__(self, path: str):
        with open(path) as f:
            meta = json.load(f)
        self.commodities: dict[str, tuple[int, int, str]] = {}
        for gid, group in meta["groups"].items():
            for cid, cname in group["commodities"].items():
                self.commodities.setdefault(_norm(cname), (int(cid), int(gid), cname.strip()))
        self.districts: dict[str, tuple[int, str]] = {}
        self.markets: dict[str, tuple[int, int, str, str]] = {}  # norm market → (market_id, district_id, market, district)
        self.markets_by_district: dict[int, dict[str, tuple[int, str]]] = {}
        for did, d in meta["districts"].items():
            self.districts[_norm(d["name"])] = (int(did), d["name"])
            per = self.markets_by_district.setdefault(int(did), {})
            for mid, mname in d["markets"].items():
                per[_norm(mname)] = (int(mid), mname)
                self.markets.setdefault(_norm(mname), (int(mid), int(did), mname, d["name"]))

    def commodity(self, name: str):
        key = _norm(name)
        if not key:
            return None
        if key in self.commodities:
            return self.commodities[key]
        # "Ragi (Finger Millet)" vs "Ragi(Finger Millet)", "Tomato" vs "Tomato(Hybrid)" …
        for k, v in self.commodities.items():
            if k.startswith(key) or key.startswith(k):
                return v
        return None

    def market(self, district: str, market: str):
        mkey = _norm(market)
        if not mkey:
            return None
        d = self.districts.get(_norm(district))
        if d:
            per = self.markets_by_district.get(d[0], {})
            if mkey in per:
                mid, mname = per[mkey]
                return mid, d[0], mname, d[1]
            for k, (mid, mname) in per.items():
                if k.startswith(mkey) or mkey.startswith(k):
                    return mid, d[0], mname, d[1]
        # District spelt differently (e.g. Bangalore / Bengaluru): match market alone
        return self.markets.get(mkey)


_catalogue: Optional[_Catalogue] = None


def _get_catalogue() -> _Catalogue:
    global _catalogue
    if _catalogue is None:
        _catalogue = _Catalogue(os.path.join(_BASE_DIR, "data.json"))
    return _catalogue


def _field(rec: dict, name: str):
    # The dataset has used both snake_case and Title_Case keys over time
    for k, v in rec.items():
        if k.lower() == name:
            return v
    return None


def _price(v) -> Optional[float]:
    try:
        p = float(v)
        return p if p > 0 else None
    except (TypeError, ValueError):
        return None


async def _get_page(client, params: dict, attempts: int = 3, url: str = API_URL):
    """data.gov.in is slow and flaky; retry a page before giving up on it."""
    import asyncio

    for attempt in range(1, attempts + 1):
        try:
            res = await client.get(url, params=params)
            if res.status_code in (429, 500, 502, 503, 504):
                raise RuntimeError(f"HTTP {res.status_code}")
            res.raise_for_status()
            return res.json()
        except Exception as e:
            if attempt == attempts:
                logger.warning("Mandi feed page at offset %s failed: %s", params.get("offset"), e)
                return None
            await asyncio.sleep(2 * attempt)


async def _fetch_all(api_key: str) -> list[dict]:
    """
    Pages by the `total` the API reports. The public sample key caps every
    page at 10 rows whatever `limit` asks for, so page size can't be trusted.
    """
    import httpx

    records: list[dict] = []
    # data.gov.in's firewall stalls requests identifying as python-httpx
    headers = {"User-Agent": "AgriLink/1.0 (mandi price sync)", "Accept": "application/json"}
    async with httpx.AsyncClient(timeout=httpx.Timeout(45, connect=15), headers=headers) as client:
        for filt in ("filters[state.keyword]", "filters[state]"):
            records.clear()
            total = None
            for _ in range(MAX_PAGES):
                params = {
                    "api-key": api_key,
                    "format": "json",
                    "limit": PAGE_SIZE,
                    "offset": len(records),
                    filt: STATE,
                }
                body = await _get_page(client, params)
                if body is None:  # page kept failing: keep what we have
                    break
                batch = body.get("records") or []
                if total is None:
                    try:
                        total = int(body.get("total") or 0)
                    except (TypeError, ValueError):
                        total = 0
                records.extend(batch)
                if not batch or (total and len(records) >= total):
                    break
            if records:
                if total and len(records) < total:
                    logger.warning("Mandi feed: fetched %d of %d rows (page cap reached)", len(records), total)
                return records
    return records


def parse_records(records: list[dict], catalogue: _Catalogue) -> tuple[list[tuple], int]:
    """Aggregate raw rows (several varieties per market/day) into one modal price each."""
    buckets: dict[tuple, dict] = {}
    skipped = 0
    for rec in records:
        modal = _price(_field(rec, "modal_price"))
        date_s = _field(rec, "arrival_date")
        cmdt = catalogue.commodity(_field(rec, "commodity") or "")
        mkt = catalogue.market(_field(rec, "district") or "", _field(rec, "market") or "")
        if not (modal and date_s and cmdt and mkt):
            skipped += 1
            continue
        try:
            rep_date = datetime.strptime(date_s.strip(), "%d/%m/%Y").date()
        except ValueError:
            skipped += 1
            continue
        cmdt_id, group_id, cmdt_name = cmdt
        market_id, district_id, market_name, district_name = mkt
        key = (rep_date, cmdt_id, market_id)
        b = buckets.setdefault(key, {
            "meta": (rep_date, cmdt_name, cmdt_id, market_name, market_id, district_name, district_id, group_id),
            "prices": [],
        })
        b["prices"].append(modal)
    rows = [b["meta"] + (round(sum(b["prices"]) / len(b["prices"]), 2),) for b in buckets.values()]
    return rows, skipped


async def store_rows(pool, rows: list[tuple]) -> None:
    if not rows:
        return
    async with pool.acquire() as conn:
        await conn.executemany(
            """
            INSERT INTO agmarknet_historical
                (rep_date, cmdt_name, cmdt_id, market_name, market_id, district_name, district_id, group_id, modal_price)
            VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
            ON CONFLICT (rep_date, cmdt_id, district_id, market_id) DO UPDATE SET modal_price = EXCLUDED.modal_price
            """,
            rows,
        )


# The "current daily price" feed only holds today. Past days come from the
# variety-wise historical dataset, filterable by date (Title_Case field names).
HISTORY_RESOURCE_ID = os.getenv("DATA_GOV_IN_HISTORY_RESOURCE_ID", "35985678-0d79-46b4-9ed6-6f13308a1d24")


async def fetch_day(client, api_key: str, day) -> Optional[list[dict]]:
    """All Karnataka rows for one past date, or None if a page kept failing."""
    url = f"https://api.data.gov.in/resource/{HISTORY_RESOURCE_ID}"
    records: list[dict] = []
    total = None
    for _ in range(MAX_PAGES):
        params = {
            "api-key": api_key,
            "format": "json",
            "limit": PAGE_SIZE,
            "offset": len(records),
            "filters[State]": STATE,
            "filters[Arrival_Date]": day.strftime("%d/%m/%Y"),
        }
        body = await _get_page(client, params, url=url)
        if body is None:
            return None
        batch = body.get("records") or []
        if total is None:
            total = int(body.get("total") or 0)
        records.extend(batch)
        if not batch or len(records) >= total:
            break
    return records


async def refresh_mandi_prices(pool) -> dict:
    api_key = os.getenv("DATA_GOV_IN_API_KEY")
    if not api_key:
        logger.warning("DATA_GOV_IN_API_KEY not set — skipping daily mandi price refresh")
        return {"skipped": True, "reason": "DATA_GOV_IN_API_KEY not set"}

    records = await _fetch_all(api_key)
    rows, skipped = parse_records(records, _get_catalogue())
    await store_rows(pool, rows)
    logger.info("Mandi refresh: %d raw rows, %d stored, %d unmatched", len(records), len(rows), skipped)
    return {"fetched": len(records), "stored": len(rows), "unmatched": skipped}
