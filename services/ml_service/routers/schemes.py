"""
Government Schemes Router
BUG-022 fix: MongoDB-backed schemes with Selenium scraper to populate from govt websites
Enhanced with the AgriLink Eligibility Engine for Top 10 Central Schemes.
"""
from fastapi import APIRouter, Query, BackgroundTasks, Depends
from pydantic import BaseModel
from typing import Optional, List, Dict, Any
import asyncio, logging, os, json
from datetime import datetime, timedelta
from db import get_pool
from eligibility_engine import match_schemes
from auth import require_role

router = APIRouter()
logger = logging.getLogger("schemes")

# ── Models ────────────────────────────────────────────────────

class SchemeSearchRequest(BaseModel):
    state: Optional[str] = None
    farmCategory: Optional[str] = None     # small, marginal, medium, large
    landHoldingAcres: Optional[float] = None
    annualIncomeINR: Optional[float] = None
    cropType: Optional[str] = None
    castCategory: Optional[str] = None     # SC, ST, OBC, General
    gender: Optional[str] = None
    # Advanced fields from BPFIS_v5
    isIncomeTaxPayer: Optional[bool] = False
    isGovtEmployee: Optional[bool] = False
    hasLivestock: Optional[bool] = False
    farmingType: Optional[str] = "CONVENTIONAL"
    hasKCC: Optional[bool] = False
    hasAadhaarLinkedBank: Optional[bool] = False

# ── Search Endpoint ───────────────────────────────────────────

@router.post("/search")
async def search_schemes(req: SchemeSearchRequest, background_tasks: BackgroundTasks):
    pool = get_pool()
    
    clauses = ["1=1"]
    params = []
    
    if req.state:
        clauses.append(f"(state = ${len(params)+1} OR state IS NULL OR state = 'All')")
        params.append(req.state)
        
    if req.farmCategory:
        clauses.append(f"(eligibility->>'farmCategory' = ${len(params)+1} OR eligibility->>'farmCategory' IS NULL OR eligibility->>'farmCategory' = 'any')")
        params.append(req.farmCategory)

    if req.castCategory:
        clauses.append(f"(eligibility->>'castCategory' = ${len(params)+1} OR eligibility->>'castCategory' IS NULL OR eligibility->>'castCategory' = 'any' OR eligibility->>'castCategory' = 'all')")
        params.append(req.castCategory)

    if req.gender:
        clauses.append(f"(eligibility->>'gender' = ${len(params)+1} OR eligibility->>'gender' IS NULL OR eligibility->>'gender' = 'any' OR eligibility->>'gender' = 'all')")
        params.append(req.gender.lower())

    if req.landHoldingAcres is not None:
        clauses.append(f"(CAST(eligibility->>'maxLandAcres' AS FLOAT) >= ${len(params)+1} OR eligibility->>'maxLandAcres' IS NULL)")
        params.append(req.landHoldingAcres)

    # 1. Advanced Eligibility Engine (Hardcoded top 10 rules)
    eligibility_data = req.dict()
    matched_top_10 = match_schemes(eligibility_data)

    # 2. Database Search (Scraped schemes)
    where_clause = " AND ".join(clauses)
    query = f'SELECT name, "sourceUrl", state, ministry, "scrapedAt", eligibility FROM schemes WHERE {where_clause} LIMIT 50'
    
    async with pool.acquire() as conn:
        rows = await conn.fetch(query, *params)
        scraped_schemes = []
        for r in rows:
            d = dict(r)
            if d.get('eligibility') and isinstance(d['eligibility'], str):
                d['eligibility'] = json.loads(d['eligibility'])
            if d.get('scrapedAt'):
                d['scrapedAt'] = d['scrapedAt'].isoformat()
            scraped_schemes.append(d)
        
        # Merge Top 10 with Scraped
        combined = matched_top_10 + scraped_schemes
        
        last_scheme = await conn.fetchrow('SELECT "scrapedAt" FROM schemes ORDER BY "scrapedAt" DESC LIMIT 1')

    if not last_scheme or not last_scheme["scrapedAt"] or (datetime.utcnow() - last_scheme["scrapedAt"]) > timedelta(days=7):
        background_tasks.add_task(scrape_and_store_schemes)

    return {"success": True, "data": {"schemes": combined, "count": len(combined)}}


@router.get("/all")
async def list_all_schemes(
    page: int = Query(1, ge=1),
    limit: int = Query(20, ge=1, le=100),
    state: Optional[str] = None,
):
    skip = (page - 1) * limit
    pool = get_pool()
    async with pool.acquire() as conn:
        if state:
            rows = await conn.fetch('SELECT * FROM schemes WHERE state = $1 OR state IS NULL LIMIT $2 OFFSET $3', state, limit, skip)
            total = await conn.fetchval('SELECT COUNT(*) FROM schemes WHERE state = $1 OR state IS NULL', state)
        else:
            rows = await conn.fetch('SELECT * FROM schemes LIMIT $1 OFFSET $2', limit, skip)
            total = await conn.fetchval('SELECT COUNT(*) FROM schemes')

    schemes = []
    for r in rows:
        d = dict(r)
        if d.get('eligibility') and isinstance(d['eligibility'], str):
            d['eligibility'] = json.loads(d['eligibility'])
        if d.get('scrapedAt'):
            d['scrapedAt'] = d['scrapedAt'].isoformat()
        schemes.append(d)

    return {
        "success": True,
        "data": {
            "schemes": schemes,
            "total": total,
            "page": page,
            "pages": (total + limit - 1) // limit,
        }
    }

# ── Admin Management ──────────────────────────────────────────

class SchemeCreateRequest(BaseModel):
    name: str
    description: Optional[str] = None
    benefit: Optional[str] = None
    ministry: Optional[str] = None
    sourceUrl: str
    state: Optional[str] = None
    eligibility: Optional[Dict[str, Any]] = {}

@router.post("/add", dependencies=[Depends(require_role("admin"))])
async def add_scheme(req: SchemeCreateRequest):
    pool = get_pool()
    async with pool.acquire() as conn:
        await conn.execute('''
            INSERT INTO schemes (name, description, benefit, ministry, "sourceUrl", state, "scrapedAt", eligibility)
            VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
            ON CONFLICT (name, "sourceUrl") DO UPDATE SET
                description = EXCLUDED.description,
                benefit = EXCLUDED.benefit,
                ministry = EXCLUDED.ministry,
                state = EXCLUDED.state,
                eligibility = EXCLUDED.eligibility
        ''', req.name, req.description, req.benefit, req.ministry, req.sourceUrl, req.state, datetime.utcnow(), json.dumps(req.eligibility))
    return {"success": True, "data": {"message": f"Scheme {req.name} added/updated successfully"}}

@router.delete("/delete", dependencies=[Depends(require_role("admin"))])
async def delete_scheme(name: str):
    pool = get_pool()
    async with pool.acquire() as conn:
        await conn.execute('DELETE FROM schemes WHERE name = $1', name)
    return {"success": True, "data": {"message": f"Scheme {name} deleted"}}

# ── Selenium Scraper ──────────────────────────────────────────

_scrape_lock = asyncio.Lock()
_last_scrape_attempt: Optional[datetime] = None


def _scrape_sources() -> list:
    """Blocking Selenium work — run in a worker thread."""
    from bs4 import BeautifulSoup
    from urllib.parse import urljoin
    import time
    from browser import chrome

    sources = [
        {"url": "https://pmkisan.gov.in/", "state": None, "ministry": "Ministry of Agriculture"},
        # agricoop.nic.in was retired; the ministry is now at agriwelfare.gov.in
        {"url": "https://agriwelfare.gov.in/offerings/schemes-services", "state": None, "ministry": "Ministry of Agriculture & Farmers Welfare"},
        {"url": "https://raitamitra.karnataka.gov.in/", "state": "Karnataka", "ministry": "Karnataka Agriculture Dept"},
    ]
    # Hindi too: agriwelfare.gov.in serves some list entries untranslated
    keywords = ['scheme', 'yojana', 'mission', 'krishi', 'ಗೌರವ', 'योजना', 'मिशन']
    found: dict = {}
    with chrome(wait_seconds=5) as driver:
        for source in sources:
            try:
                driver.get(source["url"])
                # Some portals (agriwelfare.gov.in) render their lists with
                # JavaScript after load: wait (up to ~10 s) until the number of
                # scheme links stops growing, so we don't read a half-built list
                prev = -1
                for _ in range(20):
                    soup = BeautifulSoup(driver.page_source, 'lxml')
                    n = sum(1 for a in soup.find_all('a') if any(k in a.get_text(strip=True).lower() for k in keywords))
                    if n and n == prev:
                        break
                    prev = n
                    time.sleep(1)
                for link in soup.find_all('a', href=True):
                    text = link.get_text(strip=True)
                    if len(text) < 10 or len(text) > 200:
                        continue
                    low = text.lower()
                    href = link['href']
                    # Skip page furniture: duplicate "View more" buttons, external-site
                    # notices ("opens in new window"), and in-page anchors (#About)
                    if href.startswith('#') or '#' in href and href.split('#')[0] in ('', '/'):
                        continue
                    if low.startswith('view more') or text.startswith('अधिक देखें') or 'opens external' in low or 'ಹೊಸ ವಿಂಡೋ' in text:
                        continue
                    if any(k.lower() in low for k in keywords):
                        full_url = urljoin(source["url"], href)
                        if full_url.rstrip('/') == source["url"].rstrip('/'):
                            continue  # the page's own nav link
                        # One entry per page; prefer the English name if both appear
                        prev_entry = found.get(full_url)
                        if prev_entry and prev_entry["name"].isascii() and not text.isascii():
                            continue
                        found[full_url] = {
                            "name": text,
                            "sourceUrl": full_url,
                            "state": source["state"],
                            "ministry": source["ministry"],
                            "scrapedAt": datetime.utcnow(),
                            "eligibility": json.dumps({}),
                        }
            except Exception as e:
                logger.error(f"Error scraping {source['url']}: {e}")
    return list(found.values())


async def scrape_and_store_schemes():
    """
    Refresh scraped schemes. At most one scrape at a time per process, and
    no more than one attempt every 6 hours even if it fails (portals are
    often down), so search traffic can't spawn a browser per request.
    """
    global _last_scrape_attempt
    if _scrape_lock.locked():
        return
    if _last_scrape_attempt and datetime.utcnow() - _last_scrape_attempt < timedelta(hours=6):
        return
    async with _scrape_lock:
        _last_scrape_attempt = datetime.utcnow()
        try:
            schemes_to_store = await asyncio.to_thread(_scrape_sources)
        except Exception as e:
            logger.error(f"Scheme scrape error: {e}")
            return
        if not schemes_to_store:
            return
        pool = get_pool()
        async with pool.acquire() as conn:
            for s in schemes_to_store:
                await conn.execute('''
                    INSERT INTO schemes (name, "sourceUrl", state, ministry, "scrapedAt", eligibility)
                    VALUES ($1, $2, $3, $4, $5, $6)
                    ON CONFLICT (name, "sourceUrl") DO UPDATE SET
                        state = EXCLUDED.state,
                        ministry = EXCLUDED.ministry,
                        "scrapedAt" = EXCLUDED."scrapedAt"
                ''', s["name"], s["sourceUrl"], s["state"], s["ministry"], s["scrapedAt"], s["eligibility"])
        logger.info(f"Stored {len(schemes_to_store)} schemes")
