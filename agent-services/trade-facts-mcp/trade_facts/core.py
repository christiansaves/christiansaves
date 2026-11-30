"""Core logic. Pure functions where possible; network calls are isolated and injectable."""
from __future__ import annotations

import json
import re
import time
import urllib.request
import xml.etree.ElementTree as ET
from datetime import date, timedelta
from decimal import ROUND_HALF_UP, Decimal
from importlib import resources
from typing import Callable

import holidays as _holidays

# ---------------------------------------------------------------- VAT / GST

def _load_rates() -> dict:
    with resources.files("trade_facts.data").joinpath("vat_rates.json").open(encoding="utf-8") as f:
        return json.load(f)


RATES = _load_rates()


class FactError(ValueError):
    """Raised for invalid input or unsupported coverage; message is agent-readable."""


def _money(x: Decimal) -> float:
    return float(x.quantize(Decimal("0.01"), rounding=ROUND_HALF_UP))


def vat_rate(country: str, region: str | None = None) -> dict:
    """Standard indirect-tax rate(s) for a country (and Canadian province)."""
    cc = country.strip().upper()
    if cc == "EL":
        cc = "GR"
    if cc in RATES["unsupported"]:
        raise FactError(f"{cc}: {RATES['unsupported'][cc]}")
    c = RATES["countries"].get(cc)
    if c is None:
        raise FactError(f"Country {cc} not covered. Covered: {', '.join(sorted(RATES['countries']))}")
    out = {"country": cc, "name": c["name"], "tax": c["tax"], "verified_on": RATES["_meta"]["verified_on"],
           "disclaimer": RATES["_meta"]["disclaimer"]}
    if "regions" in c:
        if not region:
            raise FactError(f"{cc} requires a region code: {', '.join(sorted(c['regions']))}")
        r = c["regions"].get(region.strip().upper())
        if r is None:
            raise FactError(f"Unknown region {region} for {cc}: {', '.join(sorted(c['regions']))}")
        comps = r["components"]
        out.update(region=region.upper(), region_name=r["name"], components=comps,
                   total_rate=float(sum(Decimal(str(x["rate"])) for x in comps)))
        if "history" in r:
            out["history"] = r["history"]
    else:
        out.update(components=[{"tax": c["tax"], "rate": c["standard"]}], total_rate=c["standard"])
        if "history" in c:
            out["history"] = c["history"]
    return out


def compute_tax(amount: float, country: str, region: str | None = None, amount_includes_tax: bool = False) -> dict:
    """Split an amount into net, each tax component and gross, rounded to cents."""
    info = vat_rate(country, region)
    a = Decimal(str(amount))
    if a < 0:
        raise FactError("amount must be >= 0")
    total = Decimal(str(info["total_rate"])) / 100
    net = a / (1 + total) if amount_includes_tax else a
    lines = [{"tax": c["tax"], "rate": c["rate"], "amount": _money(net * Decimal(str(c["rate"])) / 100)}
             for c in info["components"]]
    net_r = _money(net)
    tax_sum = round(sum(x["amount"] for x in lines), 2)
    gross = _money(a) if amount_includes_tax else round(net_r + tax_sum, 2)
    return {"country": info["country"], "region": info.get("region"), "net": net_r, "taxes": lines,
            "total_tax": tax_sum, "gross": gross, "total_rate": info["total_rate"],
            "verified_on": info["verified_on"], "disclaimer": info["disclaimer"]}


# ---------------------------------------------------------------- Business days

def _calendar(country: str, subdivision: str | None, years: range):
    try:
        return _holidays.country_holidays(country.upper(), subdiv=subdivision, years=years)
    except NotImplementedError as e:
        raise FactError(f"No holiday calendar for {country}") from e
    except Exception as e:  # invalid subdivision etc.
        raise FactError(str(e)) from e


def _is_business_day(d: date, cal) -> bool:
    weekend = getattr(cal, "weekend", None) or {5, 6}
    return d.weekday() not in weekend and d not in cal


def _parse(d: str) -> date:
    try:
        return date.fromisoformat(d)
    except ValueError as e:
        raise FactError(f"Bad date '{d}', expected YYYY-MM-DD") from e


def business_days_between(start: str, end: str, country: str, subdivision: str | None = None) -> dict:
    """Count business days in (start, end] — i.e. excluding start, including end."""
    s, e = _parse(start), _parse(end)
    sign = 1
    if e < s:
        s, e, sign = e, s, -1
    if (e - s).days > 3660:
        raise FactError("Range limited to 10 years")
    cal = _calendar(country, subdivision, range(s.year, e.year + 1))
    n, skipped = 0, []
    d = s
    while d < e:
        d += timedelta(days=1)
        if _is_business_day(d, cal):
            n += 1
        elif d in cal:
            skipped.append({"date": d.isoformat(), "holiday": cal.get(d)})
    return {"business_days": sign * n, "country": country.upper(), "subdivision": subdivision,
            "holidays_in_range": skipped, "convention": "excludes start date, includes end date"}


def add_business_days(start: str, days: int, country: str, subdivision: str | None = None) -> dict:
    """Date that is N business days after (or before, if negative) start."""
    if abs(days) > 2600:
        raise FactError("days limited to +/-2600")
    s = _parse(start)
    step = 1 if days >= 0 else -1
    cal = _calendar(country, subdivision, range(s.year - 11, s.year + 12))
    d, left = s, abs(days)
    while left:
        d += timedelta(days=step)
        if _is_business_day(d, cal):
            left -= 1
    return {"start": s.isoformat(), "days": days, "result": d.isoformat(), "weekday": d.strftime("%A"),
            "country": country.upper(), "subdivision": subdivision}


def holidays_in_year(country: str, year: int, subdivision: str | None = None) -> dict:
    cal = _calendar(country, subdivision, range(year, year + 1))
    return {"country": country.upper(), "subdivision": subdivision, "year": year,
            "holidays": [{"date": d.isoformat(), "name": n} for d, n in sorted(cal.items())]}


# ---------------------------------------------------------------- IBAN

IBAN_LENGTHS = {
    "AD": 24, "AE": 23, "AL": 28, "AT": 20, "AZ": 28, "BA": 20, "BE": 16, "BG": 22, "BH": 22, "BR": 29,
    "BY": 28, "CH": 21, "CR": 22, "CY": 28, "CZ": 24, "DE": 22, "DK": 18, "DO": 28, "EE": 20, "EG": 29,
    "ES": 24, "FI": 18, "FO": 18, "FR": 27, "GB": 22, "GE": 22, "GI": 23, "GL": 18, "GR": 27, "GT": 28,
    "HR": 21, "HU": 28, "IE": 22, "IL": 23, "IQ": 23, "IS": 26, "IT": 27, "JO": 30, "KW": 30, "KZ": 20,
    "LB": 28, "LC": 32, "LI": 21, "LT": 20, "LU": 20, "LV": 21, "MC": 27, "MD": 24, "ME": 22, "MK": 19,
    "MR": 27, "MT": 31, "MU": 30, "NL": 18, "NO": 15, "PK": 24, "PL": 28, "PS": 29, "PT": 25, "QA": 29,
    "RO": 24, "RS": 22, "SA": 24, "SC": 31, "SE": 24, "SI": 19, "SK": 24, "SM": 27, "ST": 25, "SV": 28,
    "TL": 23, "TN": 24, "TR": 26, "UA": 29, "VA": 22, "VG": 24, "XK": 20,
}


def validate_iban(iban: str) -> dict:
    s = re.sub(r"\s+", "", iban).upper()
    res = {"input": iban, "normalized": s, "valid": False}
    if not re.fullmatch(r"[A-Z]{2}\d{2}[A-Z0-9]+", s):
        return {**res, "reason": "bad format"}
    cc = s[:2]
    if cc not in IBAN_LENGTHS:
        return {**res, "reason": f"country {cc} does not use IBAN or is unknown"}
    if len(s) != IBAN_LENGTHS[cc]:
        return {**res, "reason": f"length {len(s)} != {IBAN_LENGTHS[cc]} for {cc}"}
    num = "".join(str(int(ch, 36)) for ch in s[4:] + s[:4])
    if int(num) % 97 != 1:
        return {**res, "reason": "checksum failed"}
    return {**res, "valid": True, "country": cc, "formatted": " ".join(s[i:i + 4] for i in range(0, len(s), 4)),
            "note": "Structural validation only; does not prove the account exists."}


# ---------------------------------------------------------------- Network-backed facts

Fetcher = Callable[[str, bytes | None, dict], bytes]


def _http(url: str, data: bytes | None = None, headers: dict | None = None) -> bytes:
    req = urllib.request.Request(url, data=data, headers={"User-Agent": "trade-facts-mcp/0.1", **(headers or {})})
    with urllib.request.urlopen(req, timeout=15) as r:
        return r.read()


EU_VAT_PATTERNS = {
    "AT": r"U\d{8}", "BE": r"[01]\d{9}", "BG": r"\d{9,10}", "CY": r"\d{8}[A-Z]", "CZ": r"\d{8,10}",
    "DE": r"\d{9}", "DK": r"\d{8}", "EE": r"\d{9}", "EL": r"\d{9}", "ES": r"[A-Z0-9]\d{7}[A-Z0-9]",
    "FI": r"\d{8}", "FR": r"[A-Z0-9]{2}\d{9}", "HR": r"\d{11}", "HU": r"\d{8}", "IE": r"\d[A-Z0-9+*]\d{5}[A-Z]{1,2}",
    "IT": r"\d{11}", "LT": r"\d{9}|\d{12}", "LU": r"\d{8}", "LV": r"\d{11}", "MT": r"\d{8}", "NL": r"\d{9}B\d{2}",
    "PL": r"\d{10}", "PT": r"\d{9}", "RO": r"\d{2,10}", "SE": r"\d{12}", "SI": r"\d{8}", "SK": r"\d{10}",
    "XI": r"\d{9}|\d{12}|GD\d{3}|HA\d{3}",
}


def validate_eu_vat(vat_number: str, fetch: Fetcher = _http) -> dict:
    s = re.sub(r"[\s.\-]", "", vat_number).upper()
    cc, num = s[:2], s[2:]
    if cc == "GR":
        cc = "EL"
    if cc not in EU_VAT_PATTERNS:
        raise FactError(f"Prefix {cc} is not an EU VAT prefix")
    fmt_ok = re.fullmatch(EU_VAT_PATTERNS[cc], num) is not None
    out = {"input": vat_number, "country_code": cc, "number": num, "format_valid": fmt_ok}
    if not fmt_ok:
        return {**out, "valid": False, "source": "format check"}
    try:
        body = json.dumps({"countryCode": cc, "vatNumber": num}).encode()
        raw = fetch("https://ec.europa.eu/taxation_customs/vies/rest-api/check-vat-number", body,
                    {"Content-Type": "application/json"})
        r = json.loads(raw)
        return {**out, "valid": bool(r.get("valid")), "name": r.get("name"), "address": r.get("address"),
                "request_date": r.get("requestDate"), "source": "EU VIES"}
    except Exception as e:  # VIES is frequently down for some member states
        return {**out, "valid": None, "source": "EU VIES unavailable", "error": type(e).__name__,
                "advice": "Format is valid; retry later for registry confirmation."}


_FX_CACHE: dict = {"t": 0.0, "data": None}
ECB_URL = "https://www.ecb.europa.eu/stats/eurofxref/eurofxref-daily.xml"


def _ecb_rates(fetch: Fetcher) -> tuple[str, dict[str, Decimal]]:
    if _FX_CACHE["data"] and time.time() - _FX_CACHE["t"] < 3600:
        return _FX_CACHE["data"]
    root = ET.fromstring(fetch(ECB_URL, None, {}))
    ns = {"e": "http://www.ecb.int/vocabulary/2002-08-01/eurofxref"}
    day = root.find(".//e:Cube[@time]", ns)
    if day is None:
        raise FactError("ECB feed format changed")
    rates = {c.get("currency"): Decimal(c.get("rate")) for c in day.findall("e:Cube", ns)}
    rates["EUR"] = Decimal(1)
    _FX_CACHE.update(t=time.time(), data=(day.get("time"), rates))
    return _FX_CACHE["data"]


def convert_currency(amount: float, from_currency: str, to_currency: str, fetch: Fetcher = _http) -> dict:
    as_of, rates = _ecb_rates(fetch)
    f, t = from_currency.upper(), to_currency.upper()
    for c in (f, t):
        if c not in rates:
            raise FactError(f"Currency {c} not in ECB reference set: {', '.join(sorted(rates))}")
    rate = rates[t] / rates[f]
    return {"amount": amount, "from": f, "to": t, "rate": float(rate.quantize(Decimal("0.000001"))),
            "result": _money(Decimal(str(amount)) * rate), "as_of": as_of,
            "source": "European Central Bank euro foreign exchange reference rates",
            "note": "Reference rates for information; not transaction rates."}
