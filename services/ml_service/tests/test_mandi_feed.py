import os, sys
from datetime import date
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from mandi_feed import _Catalogue, parse_records

CAT = _Catalogue(os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "data.json"))


def rec(**kw):
    base = {"state": "Karnataka", "district": "Bangalore", "market": "Bangalore",
            "commodity": "Ragi (Finger Millet)", "arrival_date": "05/12/2026", "modal_price": "3800"}
    base.update(kw)
    return base


def test_maps_names_to_agmarknet_ids():
    rows, skipped = parse_records([rec()], CAT)
    assert skipped == 0 and len(rows) == 1
    rep_date, cmdt_name, cmdt_id, market_name, market_id, _, district_id, group_id, price = rows[0]
    assert rep_date == date(2026, 12, 5)
    assert (cmdt_id, group_id, market_id, district_id) == (30, 1, 99, 243)
    assert price == 3800


def test_varieties_on_same_day_are_averaged():
    rows, _ = parse_records([rec(modal_price="3000"), rec(modal_price="4000")], CAT)
    assert len(rows) == 1 and rows[0][-1] == 3500


def test_title_case_keys_are_accepted():
    r = {k.title(): v for k, v in rec().items()}
    rows, skipped = parse_records([r], CAT)
    assert len(rows) == 1 and skipped == 0


def test_unknown_or_bad_rows_are_skipped():
    bad = [rec(commodity="Unobtainium"), rec(market="Nowhere Market", district="Atlantis"),
           rec(modal_price="0"), rec(arrival_date="2026-12-05"), rec(commodity="")]
    rows, skipped = parse_records(bad, CAT)
    assert rows == [] and skipped == len(bad)


if __name__ == "__main__":
    for name, fn in list(globals().items()):
        if name.startswith("test_"):
            fn()
            print("ok", name)
