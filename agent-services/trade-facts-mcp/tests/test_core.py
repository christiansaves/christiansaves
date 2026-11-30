import json

import pytest

from trade_facts import core


def test_vat_simple():
    r = core.vat_rate("fr")
    assert r["total_rate"] == 20.0 and r["tax"] == "VAT"


def test_greece_el_alias():
    assert core.vat_rate("EL")["country"] == "GR"


def test_canada_requires_region():
    with pytest.raises(core.FactError):
        core.vat_rate("CA")


def test_quebec_split():
    r = core.compute_tax(100, "CA", "QC")
    assert r["total_rate"] == 14.975
    assert [t["amount"] for t in r["taxes"]] == [5.0, 9.98]
    assert r["gross"] == 114.98


def test_tax_inclusive():
    r = core.compute_tax(120, "FR", amount_includes_tax=True)
    assert r["net"] == 100.0 and r["total_tax"] == 20.0 and r["gross"] == 120.0


def test_us_unsupported_message():
    with pytest.raises(core.FactError, match="state"):
        core.vat_rate("US")


def test_business_days_christmas_france():
    # Fri 2026-12-25 is a holiday; Mon 21 -> Mon 28: 22,23,24,28 = 4
    r = core.business_days_between("2026-12-21", "2026-12-28", "FR")
    assert r["business_days"] == 4
    assert any(h["date"] == "2026-12-25" for h in r["holidays_in_range"])


def test_business_days_reverse_sign():
    assert core.business_days_between("2026-12-28", "2026-12-21", "FR")["business_days"] == -4


def test_add_business_days_quebec_subdivision():
    # 2026-06-24 (Wed) is Fete nationale in Quebec
    r = core.add_business_days("2026-06-23", 1, "CA", "QC")
    assert r["result"] == "2026-06-25"


def test_weekend_saudi():
    # Saudi weekend is Fri/Sat: Thu 2026-03-05 + 1 business day -> Sun 2026-03-08 unless holiday
    r = core.add_business_days("2026-03-05", 1, "SA")
    assert r["weekday"] not in ("Friday", "Saturday")


def test_iban_valid_and_invalid():
    assert core.validate_iban("GB82 WEST 1234 5698 7654 32")["valid"] is True
    assert core.validate_iban("GB82 WEST 1234 5698 7654 33")["reason"] == "checksum failed"
    assert core.validate_iban("FR76")["valid"] is False


def test_eu_vat_format_reject_without_network():
    called = []
    r = core.validate_eu_vat("DE12345", fetch=lambda *a: called.append(1))
    assert r["valid"] is False and not called


def test_eu_vat_vies_mocked():
    def fake(url, data, headers):
        assert json.loads(data) == {"countryCode": "FR", "vatNumber": "40303265045"}
        return json.dumps({"valid": True, "name": "ACME", "address": "Paris"}).encode()
    r = core.validate_eu_vat("FR 40 303 265 045", fetch=fake)
    assert r["valid"] is True and r["name"] == "ACME"


def test_eu_vat_vies_down():
    def boom(*a):
        raise TimeoutError
    r = core.validate_eu_vat("FR40303265045", fetch=boom)
    assert r["valid"] is None and r["format_valid"] is True


ECB = b"""<?xml version="1.0"?><gesmes:Envelope xmlns:gesmes="http://www.gesmes.org/xml/2002-08-01"
xmlns="http://www.ecb.int/vocabulary/2002-08-01/eurofxref"><Cube><Cube time="2026-11-27">
<Cube currency="USD" rate="1.0500"/><Cube currency="CAD" rate="1.5000"/></Cube></Cube></gesmes:Envelope>"""


def test_fx_cross_rate(monkeypatch):
    monkeypatch.setitem(core._FX_CACHE, "data", None)
    r = core.convert_currency(100, "USD", "CAD", fetch=lambda *a: ECB)
    assert r["result"] == 142.86 and r["as_of"] == "2026-11-27"
    with pytest.raises(core.FactError):
        core.convert_currency(1, "XYZ", "EUR", fetch=lambda *a: ECB)


def test_dataset_integrity():
    for cc, c in core.RATES["countries"].items():
        assert len(cc) == 2 and c["name"]
        if "regions" not in c:
            assert 0 <= c["standard"] < 30
