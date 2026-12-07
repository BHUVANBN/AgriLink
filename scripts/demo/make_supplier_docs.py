"""SPECIMEN business documents for the pending supplier (Raitha Mitra Agro Traders).

    python3 make_supplier_docs.py out/kyc-raithamitra
"""
import os
import sys

from PIL import Image, ImageDraw, ImageFont

OUT = sys.argv[1]
os.makedirs(OUT, exist_ok=True)
F = lambda s, b=False: ImageFont.truetype(f"/usr/share/fonts/truetype/dejavu/DejaVuSerif{'-Bold' if b else ''}.ttf", s)
S = lambda s, b=False: ImageFont.truetype(f"/usr/share/fonts/truetype/dejavu/DejaVuSans{'-Bold' if b else ''}.ttf", s)

BIZ = {"name": "Raitha Mitra Agro Traders", "owner": "Shankar Murthy", "gst": "29CQRPS1187M1Z2",
       "addr": "Bazaar Street, T. Narasipura, Mysuru District, Karnataka - 571124"}


def doc(fname, title, subtitle, rows, issuer, w=1400, h=1800, accent="#1e3a8a"):
    im = Image.new("RGB", (w, h), "#fffef8")
    d = ImageDraw.Draw(im)
    d.rectangle([30, 30, w - 30, h - 30], outline=accent, width=6)
    d.rectangle([48, 48, w - 48, h - 48], outline=accent, width=2)
    d.text((w / 2, 140), issuer, font=S(30, True), fill=accent, anchor="mm")
    d.text((w / 2, 230), title, font=F(54, True), fill="#111", anchor="mm")
    d.text((w / 2, 300), subtitle, font=S(28), fill="#444", anchor="mm")
    y = 420
    for k, v in rows:
        d.text((120, y), k, font=S(30, True), fill="#111")
        lines = [v[i:i + 42] for i in range(0, len(v), 42)]
        for j, ln in enumerate(lines):
            d.text((560, y + j * 42), ln, font=S(30), fill="#111")
        y += 60 + 42 * (len(lines) - 1) + 20
    d.ellipse([w - 420, h - 470, w - 160, h - 210], outline=accent, width=5)
    d.text((w - 290, h - 340), "SEAL", font=S(34, True), fill=accent, anchor="mm")
    d.line([(120, h - 260), (520, h - 260)], fill="#111", width=2)
    d.text((120, h - 240), "Authorised signatory", font=S(26), fill="#444")
    d.text((w / 2, h - 110), "SPECIMEN — AgriLink demo document", font=S(32, True), fill="#b91c1c", anchor="mm")
    layer = Image.new("RGBA", im.size, (0, 0, 0, 0))
    ImageDraw.Draw(layer).text((w / 2, h / 2), "SPECIMEN", font=S(int(w / 6), True), fill=(200, 30, 30, 50), anchor="mm")
    im = Image.alpha_composite(im.convert("RGBA"), layer.rotate(25, center=(w / 2, h / 2))).convert("RGB")
    im.save(os.path.join(OUT, fname))


doc("gst.png", "Certificate of Registration", "Form GST REG-06 — Goods and Services Tax",
    [("GSTIN", BIZ["gst"]), ("Legal name", BIZ["owner"]), ("Trade name", BIZ["name"]),
     ("Constitution", "Proprietorship"), ("Principal place", BIZ["addr"]), ("Date of liability", "01/07/2023"),
     ("Type of registration", "Regular")], "GOVERNMENT OF INDIA")
doc("trade.png", "Trade Licence", "Town Municipal Council, T. Narasipura",
    [("Licence No.", "TMC/TN/TL/2025-26/0418"), ("Name of trade", "Retail sale of fertilisers & pesticides"),
     ("Proprietor", BIZ["owner"]), ("Premises", BIZ["addr"]), ("Valid till", "31/03/2026")],
    "TOWN MUNICIPAL COUNCIL", accent="#065f46")
doc("business.png", "Fertiliser Dealer Authorisation", "Fertiliser (Control) Order, 1985 — Form A2",
    [("Authorisation No.", "MYS/TNP/FCO/2023/112"), ("Dealer", BIZ["name"]), ("Proprietor", BIZ["owner"]),
     ("Address", BIZ["addr"]), ("Category", "Retail"), ("Valid till", "14/08/2026")],
    "DEPARTMENT OF AGRICULTURE, KARNATAKA", accent="#7c2d12")
doc("ownerid.png", "Proof of Identity", "Owner identification",
    [("Name", BIZ["owner"]), ("Date of birth", "09/02/1984"), ("ID type", "Voter ID (EPIC)"),
     ("EPIC No.", "KRT4471092"), ("Address", BIZ["addr"])], "ELECTION COMMISSION OF INDIA", w=1400, h=1300, accent="#334155")
print("ok")
