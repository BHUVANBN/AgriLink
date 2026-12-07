"""SPECIMEN Aadhaar + RTC images for the on-camera registration demo.

    python3 make_kyc_docs.py out/kyc                 # Siddaraju (on-camera registration)
    python3 make_kyc_docs.py out/kyc-rangaswamy rangaswamy

Both are visibly marked SPECIMEN and are not real identity or land records.
"""
import os
import sys

from PIL import Image, ImageDraw, ImageFont, features

OUT = sys.argv[1]
os.makedirs(OUT, exist_ok=True)

PEOPLE = {"siddaraju": {
    "name": "Siddaraju K", "kannada": "ಸಿದ್ದರಾಜು ಕೆ", "dob": "21/05/1982", "gender": "MALE",
    "father": "Kempaiah", "village": "Bilikere", "hobli": "Bilikere", "taluk": "Hunsur",
    "district": "Mysuru", "pin": "571105", "survey": "118", "hissa": "2", "extent": "3 Acre 0 Gunta",
    "aadhaar_base": "29470185332", "owner": "Siddaraju K", "account": "214", "mutation": "MR 118/2015-16",
    "crops": [("2025-26", "Kharif", "Ragi", "2 Acre 0 Gunta"), ("2025-26", "Kharif", "Maize", "1 Acre 0 Gunta"), ("2024-25", "Rabi", "Horse gram", "3 Acre 0 Gunta")],
}, "rangaswamy": {
    "name": "Rangaswamy H", "kannada": "ರಂಗಸ್ವಾಮಿ ಎಚ್", "dob": "30/08/1977", "gender": "MALE",
    "father": "Honnaiah", "village": "Gavadagere", "hobli": "Gavadagere", "taluk": "Hunsur",
    "district": "Mysuru", "pin": "571105", "survey": "58", "hissa": "2", "extent": "2 Acre 20 Gunta",
    "aadhaar_base": "38162057491", "owner": "H. Rangaswamy S/O Honnaiah", "account": "97", "mutation": "MR 58/2012-13",
    "crops": [("2025-26", "Kharif", "Ragi", "1 Acre 20 Gunta"), ("2025-26", "Kharif", "Tobacco", "1 Acre 0 Gunta"), ("2024-25", "Kharif", "Ragi", "2 Acre 20 Gunta")],
}}
PERSON = PEOPLE[sys.argv[2] if len(sys.argv) > 2 else "siddaraju"]

D = [[0, 1, 2, 3, 4, 5, 6, 7, 8, 9], [1, 2, 3, 4, 0, 6, 7, 8, 9, 5], [2, 3, 4, 0, 1, 7, 8, 9, 5, 6],
     [3, 4, 0, 1, 2, 8, 9, 5, 6, 7], [4, 0, 1, 2, 3, 9, 5, 6, 7, 8], [5, 9, 8, 7, 6, 0, 4, 3, 2, 1],
     [6, 5, 9, 8, 7, 1, 0, 4, 3, 2], [7, 6, 5, 9, 8, 2, 1, 0, 4, 3], [8, 7, 6, 5, 9, 3, 2, 1, 0, 4],
     [9, 8, 7, 6, 5, 4, 3, 2, 1, 0]]
P = [[0, 1, 2, 3, 4, 5, 6, 7, 8, 9], [1, 5, 7, 6, 2, 8, 3, 0, 9, 4], [5, 8, 0, 3, 7, 9, 6, 1, 4, 2],
     [8, 9, 1, 6, 0, 4, 3, 5, 2, 7], [9, 4, 5, 3, 1, 2, 6, 8, 7, 0], [4, 2, 8, 6, 5, 7, 3, 9, 0, 1],
     [2, 7, 9, 3, 8, 0, 6, 4, 1, 5], [7, 0, 4, 6, 9, 1, 3, 2, 5, 8]]
INV = [0, 4, 3, 2, 1, 5, 6, 7, 8, 9]


def verhoeff_digit(num: str) -> str:
    c = 0
    for i, ch in enumerate(reversed(num)):
        c = D[c][P[(i + 1) % 8][int(ch)]]
    return str(INV[c])


base = PERSON["aadhaar_base"]  # 11 digits; check digit appended
AADHAAR = base + verhoeff_digit(base)


def font(size, bold=False, kannada=False):
    if kannada:
        return ImageFont.truetype(f"/usr/share/fonts/truetype/noto/NotoSansKannada-{'Bold' if bold else 'Regular'}.ttf", size)
    return ImageFont.truetype(f"/usr/share/fonts/truetype/dejavu/DejaVuSans{'-Bold' if bold else ''}.ttf", size)


def specimen(img):
    layer = Image.new("RGBA", img.size, (0, 0, 0, 0))
    d = ImageDraw.Draw(layer)
    d.text((img.size[0] / 2, img.size[1] / 2), "SPECIMEN", font=font(int(img.size[0] / 7), True), fill=(200, 30, 30, 55), anchor="mm")
    return Image.alpha_composite(img.convert("RGBA"), layer.rotate(18, center=(img.size[0] / 2, img.size[1] / 2))).convert("RGB")


# ── Aadhaar (front) ──────────────────────────────────────────
W, H = 1400, 880
a = Image.new("RGB", (W, H), "white")
d = ImageDraw.Draw(a)
d.rectangle([0, 0, W, 110], fill="#f7a823")
d.rectangle([0, 110, W, 130], fill="#138808")
d.text((W / 2, 55), "GOVERNMENT OF INDIA", font=font(46, True), fill="#111", anchor="mm")
d.rounded_rectangle([70, 190, 390, 590], radius=18, fill="#e5e7eb", outline="#9ca3af", width=3)
d.ellipse([160, 240, 300, 380], fill="#9ca3af")
d.rounded_rectangle([130, 400, 330, 560], radius=60, fill="#9ca3af")
y = 210
if features.check("raqm"):
    d.text((450, y), PERSON["kannada"], font=font(44, kannada=True), fill="#111"); y += 70
d.text((450, y), PERSON["name"], font=font(48, True), fill="#111"); y += 80
d.text((450, y), f"DOB: {PERSON['dob']}", font=font(40), fill="#111"); y += 70
d.text((450, y), PERSON["gender"], font=font(40), fill="#111")
num = f"{AADHAAR[:4]} {AADHAAR[4:8]} {AADHAAR[8:]}"
d.text((W / 2, 700), num, font=font(72, True), fill="#111", anchor="mm")
d.rectangle([0, H - 90, W, H], fill="#fde2e2")
d.text((W / 2, H - 45), "SPECIMEN — AgriLink demo document, not a real Aadhaar", font=font(34, True), fill="#b91c1c", anchor="mm")
specimen(a).save(os.path.join(OUT, "aadhaar.png"))

# ── RTC / Pahani ─────────────────────────────────────────────
W, H = 1700, 2200
r = Image.new("RGB", (W, H), "#fffdf6")
d = ImageDraw.Draw(r)
d.rectangle([40, 40, W - 40, H - 40], outline="#111", width=3)
d.text((W / 2, 110), "GOVERNMENT OF KARNATAKA — BHOOMI", font=font(44, True), fill="#111", anchor="mm")
d.text((W / 2, 170), "RECORD OF RIGHTS, TENANCY AND CROPS (RTC) — FORM 16", font=font(34, True), fill="#111", anchor="mm")
rows = [
    ("District", PERSON["district"]), ("Taluk", PERSON["taluk"]), ("Hobli", PERSON["hobli"]),
    ("Village", PERSON["village"]), ("Survey Number", PERSON["survey"]), ("Hissa Number", PERSON["hissa"]),
    ("Total Extent", PERSON["extent"]), ("Phut Kharab (A)", "0 Acre 0 Gunta"), ("Phut Kharab (B)", "0 Acre 0 Gunta"),
    ("Land Revenue (Rs.)", "%.2f" % (12.5 * float(PERSON["extent"].split()[0]) + 12.5 * float(PERSON["extent"].split()[2]) / 40)), ("Soil Type", "Red loamy"), ("Valid From", "2019-20"),
]
y = 260
for k, v in rows:
    d.rectangle([90, y, W - 90, y + 70], outline="#444", width=2)
    d.line([(620, y), (620, y + 70)], fill="#444", width=2)
    d.text((115, y + 35), k, font=font(32, True), fill="#111", anchor="lm")
    d.text((650, y + 35), v, font=font(32), fill="#111", anchor="lm")
    y += 70
y += 50
d.text((90, y), "OWNERSHIP DETAILS (Column 9)", font=font(34, True), fill="#111"); y += 60
for k, v in (("Owner Name", PERSON["owner"]), ("Father's Name", PERSON["father"]), ("Extent Held", PERSON["extent"]),
             ("Khatha / Account No.", PERSON["account"]), ("Mutation No.", PERSON["mutation"])):
    d.rectangle([90, y, W - 90, y + 70], outline="#444", width=2)
    d.line([(620, y), (620, y + 70)], fill="#444", width=2)
    d.text((115, y + 35), k, font=font(32, True), fill="#111", anchor="lm")
    d.text((650, y + 35), v, font=font(32), fill="#111", anchor="lm")
    y += 70
y += 50
d.text((90, y), "CULTIVATION DETAILS (Column 12)", font=font(34, True), fill="#111"); y += 60
cols = [90, 400, 720, 1150, W - 90]
for i, row in enumerate([("Year", "Season", "Crop", "Extent"), *PERSON["crops"]]):
    for j in range(4):
        d.rectangle([cols[j], y, cols[j + 1], y + 70], outline="#444", width=2)
        d.text((cols[j] + 20, y + 35), row[j], font=font(32, i == 0), fill="#111", anchor="lm")
    y += 70
d.text((W / 2, H - 110), "SPECIMEN — AgriLink demo document, not a real land record", font=font(36, True), fill="#b91c1c", anchor="mm")
specimen(r).save(os.path.join(OUT, "rtc.png"))
print("aadhaar", AADHAAR[:4], "…", "raqm" if features.check("raqm") else "no-raqm")
