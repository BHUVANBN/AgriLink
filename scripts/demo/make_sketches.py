"""Draw a Bhoomi-style survey sketch (PNG) for every seeded farmer parcel.

    python3 make_sketches.py out/farmers.json out/sketches/

Each sketch is clearly marked SPECIMEN: it is demo data, not a land record.
"""
import json
import math
import os
import sys

from PIL import Image, ImageDraw, ImageFont

src, out_dir = sys.argv[1], sys.argv[2]
os.makedirs(out_dir, exist_ok=True)


def font(size, bold=False):
    for path in (
        f"/usr/share/fonts/truetype/dejavu/DejaVuSans{'-Bold' if bold else ''}.ttf",
        f"/usr/share/fonts/TTF/DejaVuSans{'-Bold' if bold else ''}.ttf",
    ):
        if os.path.exists(path):
            return ImageFont.truetype(path, size)
    return ImageFont.load_default()


def pts(boundary):
    return [(p["lat"], p["lng"]) if isinstance(p, dict) else (p[0], p[1]) for p in boundary]


for f in json.load(open(src)):
    ll = pts(f["landBoundary"])
    lat0 = sum(p[0] for p in ll) / len(ll)
    # metres east/north of the centroid
    m = [((lng - sum(p[1] for p in ll) / len(ll)) * 111320 * math.cos(math.radians(lat0)),
          (lat - lat0) * 111320) for lat, lng in ll]
    W, H = 1200, 1500
    img = Image.new("RGB", (W, H), "#fbfaf4")
    d = ImageDraw.Draw(img)
    d.rectangle([30, 30, W - 30, H - 30], outline="#1f2937", width=3)
    d.text((W / 2, 80), "GOVERNMENT OF KARNATAKA", font=font(30, True), fill="#111", anchor="mm")
    d.text((W / 2, 122), "Survey Settlement & Land Records — Survey Sketch (Tippan)", font=font(24), fill="#111", anchor="mm")
    rows = [
        ("District", "Mysuru"), ("Taluk", f["taluk"]), ("Hobli", f["hobli"]), ("Village", f["village"]),
        ("Survey No.", f["surveyNumber"]), ("Extent", f"{f['totalExtentRaw']}  ({f['totalExtentAcres']} acres)"),
    ]
    for i, (k, v) in enumerate(rows):
        y = 180 + i * 40
        d.text((90, y), f"{k}", font=font(24, True), fill="#111")
        d.text((330, y), f": {v}", font=font(24), fill="#111")

    # drawing area
    box = (120, 470, W - 120, H - 240)
    xs, ys = [p[0] for p in m], [p[1] for p in m]
    span = max(max(xs) - min(xs), max(ys) - min(ys))
    scale = min(box[2] - box[0], box[3] - box[1]) * 0.72 / span
    cx, cy = (box[0] + box[2]) / 2, (box[1] + box[3]) / 2
    poly = [(cx + x * scale, cy - y * scale) for x, y in m]
    d.polygon(poly, outline="#b91c1c", fill="#fdf2e9", width=5)
    for i, a in enumerate(poly):
        b = poly[(i + 1) % len(poly)]
        ma, mb = m[i], m[(i + 1) % len(m)]
        length = math.dist(ma, mb)
        mx, my = (a[0] + b[0]) / 2, (a[1] + b[1]) / 2
        ox, oy = mx - cx, my - cy
        n = math.hypot(ox, oy) or 1
        d.text((mx + ox / n * 46, my + oy / n * 46), f"{length:.1f} m", font=font(24), fill="#1e3a8a", anchor="mm")
        d.ellipse([a[0] - 7, a[1] - 7, a[0] + 7, a[1] + 7], fill="#b91c1c")
    survey = f["surveyNumber"]
    d.text((cx, cy), survey, font=font(56, True), fill="#7f1d1d", anchor="mm")
    base = survey.split("/")[0]
    try:
        b = int(base)
        for label, (x, y) in ((f"Sy.No. {b - 1}", (cx, box[1] - 10)), (f"Sy.No. {b + 1}", (box[2] - 20, cy)),
                              (f"Sy.No. {b + 7}", (cx, box[3] + 10)), ("Cart track", (box[0] + 40, cy))):
            d.text((x, y), label, font=font(22), fill="#555", anchor="mm")
    except ValueError:
        pass
    # north arrow + scale bar
    d.polygon([(W - 120, 470), (W - 136, 520), (W - 104, 520)], fill="#111")
    d.text((W - 120, 545), "N", font=font(26, True), fill="#111", anchor="mm")
    bar_m = 20 if span < 150 else 50
    d.line([(120, H - 190), (120 + bar_m * scale, H - 190)], fill="#111", width=5)
    d.text((120, H - 165), f"0          {bar_m} m", font=font(20), fill="#111")
    d.text((W / 2, H - 95), "SPECIMEN — AgriLink demo data, not a real land record", font=font(24, True), fill="#b91c1c", anchor="mm")
    path = os.path.join(out_dir, f"{f['userId']}.png")
    img.save(path)
    print(path)
