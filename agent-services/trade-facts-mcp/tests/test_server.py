import asyncio

from trade_facts import billing
from trade_facts.server import mcp


def test_tools_listed():
    names = {t.name for t in asyncio.run(mcp.list_tools())}
    assert {"get_vat_rate", "calculate_tax", "count_business_days", "add_business_days", "list_public_holidays",
            "validate_iban", "check_eu_vat_number", "convert_currency"} <= names


def test_call_bills_only_on_success():
    before = billing.usage().get("get_vat_rate", 0)
    asyncio.run(mcp.call_tool("get_vat_rate", {"country": "DE"}))
    asyncio.run(mcp.call_tool("get_vat_rate", {"country": "ZZ"}))
    assert billing.usage()["get_vat_rate"] == before + 1
