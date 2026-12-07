"""Title, chapter, architecture and closing cards for the README video (1920x1080 PNG).

    python3 make_cards.py            # -> out/cards/*.png
"""
import json
import os

from PIL import Image, ImageDraw, ImageFont

OUT = "out/cards"
os.makedirs(OUT, exist_ok=True)
W, H = 1920, 1080
CREAM, GREEN, ORANGE, INK, MUTED, LINE = "#f6f3ec", "#2d4a3e", "#c0662f", "#1f2a24", "#6b6f68", "#e3ddd0"
NOTO = "/usr/share/fonts/truetype/noto/"
serif = lambda s: ImageFont.truetype(NOTO + "NotoSerif-Bold.ttf", s)
sans = lambda s, b=False: ImageFont.truetype(NOTO + ("NotoSans-Bold.ttf" if b else "NotoSans-Regular.ttf"), s)
mono = lambda s: ImageFont.truetype(NOTO + "NotoSansMono-Regular.ttf", s)


SCRIPTS = [((0x0980, 0x09FF), "Bengali"), ((0x0B80, 0x0BFF), "Tamil"), ((0x0530, 0x058F), "Armenian"), ((0x0C80, 0x0CFF), "Kannada")]


def script_font(ch, size, bold):
    o = ord(ch)
    for (a, b), name in SCRIPTS:
        if a <= o <= b:
            return ImageFont.truetype(NOTO + f"NotoSans{name}-{'Bold' if bold else 'Regular'}.ttf", size)
    return sans(size, bold)


def runs_text(d, xy, text, size, bold=False, fill=INK):
    """Draw text switching fonts per script (Pillow has no font fallback)."""
    x, y = xy
    runs, cur, cf = [], "", None
    for ch in text:
        f = script_font(ch, size, bold) if not ch.isspace() and ch not in "-·()" else None
        key = f.path if f else (cf.path if cf else None)
        if cf is not None and key != cf.path:
            runs.append((cur, cf)); cur = ""
        cf = f or cf or sans(size, bold)
        cur += ch
    runs.append((cur, cf))
    for t, f in runs:
        d.text((x, y), t, font=f, fill=fill)
        x += d.textlength(t, font=f)


def canvas():
    im = Image.new("RGB", (W, H), CREAM)
    return im, ImageDraw.Draw(im)


def logo(d, x, y, s=1.0):
    r = int(44 * s)
    d.rounded_rectangle([x, y, x + 2 * r, y + 2 * r], radius=int(r * 0.6), fill=GREEN)
    d.text((x + r, y + r), "A", font=serif(int(52 * s)), fill="white", anchor="mm")
    d.text((x + 2 * r + int(22 * s), y + r), "AgriLink", font=serif(int(54 * s)), fill=INK, anchor="lm")


def kicker(d, x, y, text, color=ORANGE):
    d.text((x, y), text.upper(), font=sans(24, True), fill=color, spacing=6)


# ── Title ────────────────────────────────────────────────────
im, d = canvas()
logo(d, 160, 150, 1.2)
kicker(d, 160, 380, "Product walkthrough · Mysuru district, Karnataka")
d.text((160, 430), "One platform for the farm,", font=serif(84), fill=INK)
d.text((160, 535), "the market and the land.", font=serif(84), fill=GREEN)
d.text((160, 680), "Verified farmer onboarding · price forecasts · weather · government schemes", font=sans(32), fill=MUTED)
d.text((160, 728), "an input marketplace with group buying · land-pooling agreements on Polygon", font=sans(32), fill=MUTED)
d.line([(160, 880), (W - 160, 880)], fill=LINE, width=2)
d.text((160, 905), "All people, farms and businesses in this demo are fictional. Identity and land documents are SPECIMENs.", font=sans(24), fill=MUTED)
im.save(f"{OUT}/title.png")

# ── Chapters ─────────────────────────────────────────────────
CHAPTERS = [
    ("01", "Farmer onboarding", "Register, verify identity and land, get approved"),
    ("02", "Farm intelligence", "Land map, crop prices, weather and schemes"),
    ("03", "Input marketplace", "Shop, ask suppliers, pay, buy together"),
    ("04", "Land integration on Polygon", "Pool neighbouring land under a signed on-chain agreement"),
    ("05", "Supplier workspace", "Catalogue, fulfilment, inventory and customers"),
    ("06", "Admin console", "Verification, oversight and announcements"),
]
for num, title, sub in CHAPTERS:
    im, d = canvas()
    d.rectangle([0, 0, 24, H], fill=GREEN)
    d.text((160, 330), num, font=serif(150), fill=ORANGE)
    d.text((160, 540), title, font=serif(96), fill=INK)
    d.text((164, 680), sub, font=sans(38), fill=MUTED)
    logo(d, W - 420, H - 150, 0.7)
    im.save(f"{OUT}/chapter{num}.png")

# ── Architecture ─────────────────────────────────────────────
im, d = canvas()
kicker(d, 120, 70, "How it is built")
d.text((120, 105), "Architecture", font=serif(64), fill=INK)


def box(x, y, w, h, title, lines, fill="white", edge=LINE, tcolor=INK, small=False):
    d.rounded_rectangle([x, y, x + w, y + h], radius=22, fill=fill, outline=edge, width=3)
    pad = 20 if small else 26
    d.text((x + pad, y + 20), title, font=sans(25 if small else 28, True), fill=tcolor)
    for i, ln in enumerate(lines):
        d.text((x + pad, y + (62 if small else 66) + i * (30 if small else 34)), ln, font=sans(19 if small else 23), fill=MUTED if fill == "white" else "#dfe7e2")


def arrow(x1, y1, x2, y2):
    d.line([(x1, y1), (x2, y2)], fill=GREEN, width=4)
    import math
    a = math.atan2(y2 - y1, x2 - x1)
    for s in (-0.5, 0.5):
        d.line([(x2, y2), (x2 - 18 * math.cos(a + s), y2 - 18 * math.sin(a + s))], fill=GREEN, width=4)


box(120, 230, 440, 150, "Web app", ["Next.js 15 · React 19", "farmer · supplier · admin"], fill=GREEN, edge=GREEN, tcolor="white")
box(740, 230, 440, 150, "API gateway", ["nginx · one origin, cookie auth", "routes /api/* to services"])
arrow(560, 305, 740, 305)

services = [
    ("Auth", ["accounts, sessions", "admin, audit trail"]),
    ("Farmer", ["profiles, land", "KYC with OCR", "Tesseract + Groq"]),
    ("Supplier", ["catalogue, orders", "inventory", "group deals"]),
    ("Marketplace", ["cart, checkout", "Razorpay", "reviews, inquiries"]),
    ("Notification", ["in-app + email", "driven by events"]),
    ("ML (FastAPI)", ["price forecasts", "scheme matching", "sketch to map"]),
    ("Blockchain", ["agreement registry", "Polygon Amoy", "IPFS documents"]),
]
sx, sy, sw, sh, gap = 120, 470, 228, 170, 14
for i, (t, ls) in enumerate(services):
    x = sx + i * (sw + gap)
    box(x, sy, sw, sh, t, ls, small=True)
d.line([(sx + sw // 2, 425), (sx + 6 * (sw + gap) + sw // 2, 425)], fill=GREEN, width=4)
d.line([(960, 380), (960, 425)], fill=GREEN, width=4)  # gateway down to the service bus
for i in range(0, 7):
    arrow(sx + i * (sw + gap) + sw // 2, 425, sx + i * (sw + gap) + sw // 2, sy - 4)

infra = [
    ("Kafka", "services talk through events"),
    ("Postgres (Neon)", "one database per service"),
    ("Redis", "cache and rate limits"),
    ("Cloudinary", "product photos, private KYC files"),
]
d.text((120, 690), "SHARED INFRASTRUCTURE", font=sans(22, True), fill=ORANGE)
for i, (t, s) in enumerate(infra):
    x = 120 + i * 430
    d.rounded_rectangle([x, 730, x + 410, 820], radius=18, fill="#ece6d9")
    d.text((x + 22, 745), t, font=sans(26, True), fill=INK)
    d.text((x + 22, 782), s, font=sans(21), fill=MUTED)
d.text((120, 870), "EXTERNAL DATA AND SERVICES", font=sans(22, True), fill=ORANGE)
ext = "data.gov.in mandi prices  ·  Open-Meteo weather  ·  Razorpay (test mode)  ·  Pinata IPFS  ·  Polygon Amoy testnet  ·  Groq"
d.text((120, 910), ext, font=sans(26), fill=INK)
d.text((120, 990), "Everything runs on free tiers. Each service is its own Docker container; `make up` starts the whole stack.", font=sans(22), fill=MUTED)
im.save(f"{OUT}/architecture.png")

# ── Closing: stack + thanks ──────────────────────────────────
im, d = canvas()
logo(d, 160, 140, 1.1)
d.text((160, 330), "Thanks for watching.", font=serif(80), fill=INK)
d.text((160, 450), "Source, setup guide and documentation are in this repository.", font=sans(34), fill=MUTED)
stack = [("Frontend", "Next.js 15, React 19, Tailwind CSS"), ("Services", "Node.js, Fastify, Prisma, Kafka, Redis"),
         ("ML", "Python, FastAPI, scikit-learn, Tesseract, Groq"), ("Chain", "Solidity, Hardhat, ethers, Polygon Amoy, IPFS"),
         ("Data", "Neon Postgres, Cloudinary, data.gov.in, Open-Meteo"), ("Payments", "Razorpay (test mode)")]
for i, (k, v) in enumerate(stack):
    y = 560 + i * 58
    d.text((160, y), k.upper(), font=sans(22, True), fill=ORANGE)
    d.text((400, y - 4), v, font=sans(30), fill=INK)
d.text((160, H - 90), "Demo people and businesses are fictional. Product photos: Wikimedia Commons contributors (see next card and the README).", font=sans(22), fill=MUTED)
im.save(f"{OUT}/outro.png")

# ── Photo credits ────────────────────────────────────────────
meta = json.load(open("img/meta.json"))
items = meta if isinstance(meta, list) else list(meta.values())
im, d = canvas()
kicker(d, 120, 70, "Photo credits")
d.text((120, 105), "Product photos from Wikimedia Commons", font=serif(52), fill=INK)
col_w, y0, row = 840, 220, 34
for i, m in enumerate(items):
    c, r = divmod(i, (len(items) + 1) // 2)
    x, y = 120 + c * col_w, y0 + r * row * 2
    title = m["title"].removeprefix("File:")
    runs_text(d, (x, y), title[:62], 22, True, INK)
    runs_text(d, (x, y + row - 2), f'{m.get("artist", "unknown")[:48]} · {m.get("license", "")}', 20, False, MUTED)
d.text((120, H - 80), "Licensed under the Creative Commons licences shown. Full links are listed in the README.", font=sans(22), fill=MUTED)
im.save(f"{OUT}/credits.png")
print("cards:", sorted(os.listdir(OUT)))
