"""
Crop Price Prediction Router — Standardized AI Core for AgriLink
"""
from fastapi import APIRouter, HTTPException, Depends
from pydantic import BaseModel
from typing import Optional, List
import logging, os, json
from datetime import datetime
import pandas as pd
from db import get_pool
from forecasting import forecast_prices
from auth import require_role
from mandi_feed import refresh_mandi_prices

router = APIRouter()
logger = logging.getLogger("predict")

# ── Models ────────────────────────────────────────────────────

class PricePoint(BaseModel):
    month: str
    predictedPrice: float
    minPrice: float
    maxPrice: float
    unit: str

class PredictResponse(BaseModel):
    success: bool
    cropName: str
    currentMarketPrice: Optional[float] = None
    forecast: List[PricePoint] = []
    trend: Optional[str] = None
    confidence: float = 0.0
    lastUpdated: Optional[str] = None
    error: Optional[str] = None

class PredictRequest(BaseModel):
    cropName: str
    commodity_id: str
    market_id: str
    forecastMonths: int = 4

BASE_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

# ── Logic ─────────────────────────────────────────────────────

# ── Logic ─────────────────────────────────────────────────────

M_NAMES = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec']

def generate_forecast(chronological_prices: list, months: int) -> list:
    """Deterministic damped-trend forecast (see forecasting.py)."""
    now = datetime.utcnow()
    out = []
    for p in forecast_prices(chronological_prices, months):
        idx = now.month - 1 + p["step"]
        out.append(PricePoint(
            month=f"{M_NAMES[idx % 12]} {now.year + idx // 12}",
            predictedPrice=p["predictedPrice"],
            minPrice=p["minPrice"],
            maxPrice=p["maxPrice"],
            unit="INR/quintal",
        ))
    return out

class HistoryRow(BaseModel):
    rep_date: str
    cmdt_name: Optional[str] = None
    market_name: Optional[str] = None
    model_price_wt: float


class HistoryResponse(BaseModel):
    success: bool
    historicalData: List[HistoryRow] = []
    forecast: List[PricePoint] = []
    basePrice: Optional[float] = None
    lastUpdated: Optional[str] = None
    error: Optional[str] = None


# ── Endpoints ────────────────────────────────────────────────────

@router.post("/refresh", dependencies=[Depends(require_role("admin"))])
async def refresh_prices():
    """Admin: pull today's mandi prices from data.gov.in now (normally daily at 19:30 IST)."""
    try:
        return {"success": True, "data": await refresh_mandi_prices(get_pool())}
    except Exception as e:
        logger.error(f"Manual mandi refresh failed: {e}")
        raise HTTPException(status_code=502, detail="data.gov.in request failed")


@router.get("/history", response_model=HistoryResponse)
async def price_history(commodity_id: int, district_id: int, market_id: Optional[int] = None, years: int = 3):
    """
    Monthly price history for a commodity in a district (or one market) from
    our own database — refreshed daily from data.gov.in by scheduler.py —
    plus a deterministic forecast on the monthly averages.
    """
    years = max(1, min(years, 5))
    try:
        pool = get_pool()
        async with pool.acquire() as conn:
            rows = await conn.fetch(
                """
                SELECT date_trunc('month', rep_date)::date AS month,
                       MAX(cmdt_name) AS cmdt_name,
                       CASE WHEN $3::int IS NULL THEN NULL ELSE MAX(market_name) END AS market_name,
                       AVG(modal_price) AS price,
                       MAX(rep_date) AS last_date
                FROM agmarknet_historical
                WHERE cmdt_id = $1 AND district_id = $2
                  AND ($3::int IS NULL OR market_id = $3)
                  AND rep_date >= CURRENT_DATE - make_interval(years => $4)
                  AND modal_price > 0
                GROUP BY 1
                ORDER BY 1
                """,
                commodity_id, district_id, market_id, years,
            )
    except Exception as e:
        logger.error(f"History query failed: {e}")
        return HistoryResponse(success=False, error="Price history is temporarily unavailable")

    if not rows:
        return HistoryResponse(success=False, error="No price records for this selection yet")

    series = [float(r["price"]) for r in rows]
    history = [
        HistoryRow(
            rep_date=r["month"].strftime("%Y-%m-%d"),
            cmdt_name=r["cmdt_name"],
            market_name=r["market_name"],
            model_price_wt=round(float(r["price"]), 2),
        )
        for r in rows
    ]
    return HistoryResponse(
        success=True,
        historicalData=history,
        forecast=generate_forecast(series, 4),
        basePrice=round(series[-1], 2),
        lastUpdated=max(r["last_date"] for r in rows).strftime("%Y-%m-%d"),
    )


@router.post("/crop-price", response_model=PredictResponse)
async def predict_crop_price(req: PredictRequest):
    """
    Analyzes historical local Postgres data to predict the next few months
    for a specific commodity-market combination.
    """
    try:
        pool = get_pool()
        
        # 1. Fetch records from PostgreSQL
        async with pool.acquire() as conn:
            records = await conn.fetch('''
                SELECT rep_date, modal_price 
                FROM agmarknet_historical 
                WHERE cmdt_id = $1 AND market_id = $2
                ORDER BY rep_date DESC
                LIMIT 100
            ''', int(req.commodity_id), int(req.market_id))

        if not records:
            return PredictResponse(success=False, cropName=req.cropName, error="Insufficient historical data for this market.")

        # 2. Process
        matches = [dict(r) for r in records]
        df = pd.DataFrame(matches)
        
        # Already sorted by rep_date DESC from SQL
        latest_row = df.iloc[0]
        latest_price = float(latest_row['modal_price'])
        last_date = latest_row['rep_date'].strftime('%Y-%m-%d')

        # 3. Forecast on chronological series (SQL returned newest first)
        chronological = df['modal_price'].astype(float).tolist()[::-1]
        forecast = generate_forecast(chronological, req.forecastMonths)
        trend_val = (forecast[-1].predictedPrice - latest_price) / latest_price if forecast and latest_price else 0.0

        return PredictResponse(
            success=True,
            cropName=req.cropName,
            currentMarketPrice=latest_price,
            forecast=forecast,
            trend="rising" if trend_val > 0 else "falling",
            confidence=round(min(0.95, 0.6 + (len(matches)/100)), 2),
            lastUpdated=last_date
        )

    except Exception as e:
        logger.error(f"Prediction Error: {e}")
        return PredictResponse(success=False, cropName=req.cropName, error=str(e))

@router.get("/metadata")
async def get_metadata():
    """Return unified data.json hierarchy for dropdowns."""
    try:
        path = os.path.join(BASE_DIR, "data.json")
        if not os.path.exists(path):
             path = os.path.join(BASE_DIR, "..", "data.json")
             
        with open(path, 'r') as f:
            return json.load(f)
    except Exception as e:
        return {"error": f"Metadata file not found: {str(e)}"}
